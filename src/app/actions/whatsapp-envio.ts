"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { descriptografarSegredo } from "@/lib/cripto";
import { apenasDigitos } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { escopoLead } from "@/lib/scope";
import { despacharWhatsApp, type ConfigIntegracaoMapa } from "@/modules/integracoes/integracoes.providers";
import { fetchExternoSeguro, validarUrlWebhookExternoComDns } from "@/lib/ssrf";

/**
 * Envia mensagem WhatsApp real via integração configurada (Evolution API / Z-API / Cloud API)
 * ou retorna `modo: "web"` para abertura no WhatsApp Web.
 * - 7.4: `nomeModelo` vai apenas para o histórico interno, nunca no texto enviado ao cliente.
 * - 7.4: quando `apenasPrepararWeb` é true e o modo for `"web"`, não grava interação até o cliente confirmar abertura.
 * - 7.12: todas as validações lançam `ErroNegocio`.
 */
export async function enviarWhatsAppLeadAction(
  perfil: Perfil,
  leadId: string,
  mensagem: string,
  opts?: { nomeModelo?: string; apenasPrepararWeb?: boolean },
): Promise<Resultado<{ modo: "api" | "web"; waUrl?: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const texto = mensagem.trim();
    if (!texto) throw new ErroNegocio("Escreva uma mensagem antes de enviar.");

    const lead = await prisma.lead.findFirst({
      where: { id: leadId, ...escopoLead(ctx) },
      include: { pessoa: { select: { telefone: true } } },
    });
    if (!lead) throw new ErroNegocio("Lead não encontrado.");

    const fone = apenasDigitos(lead.pessoa.telefone);
    if (!fone) throw new ErroNegocio("Este lead não possui telefone cadastrado.");
    const numeroIntl = fone.startsWith("55") ? fone : `55${fone}`;

    const cfg = await prisma.integracaoConfig.findUnique({
      where: { empresaId_tipo: { empresaId: ctx.empresaId, tipo: "WHATSAPP" } },
    });

    const dadosCfg = (cfg?.config && typeof cfg.config === "object"
      ? { ...(cfg.config as Record<string, string | undefined>) }
      : {}) as Record<string, string | undefined>;
    if (dadosCfg.apiToken) dadosCfg.apiToken = descriptografarSegredo(dadosCfg.apiToken) ?? undefined;
    if (dadosCfg.apiKey) dadosCfg.apiKey = descriptografarSegredo(dadosCfg.apiKey) ?? undefined;
    if (dadosCfg.token) dadosCfg.token = descriptografarSegredo(dadosCfg.token) ?? undefined;

    const endpointLegado = dadosCfg.endpoint || dadosCfg.url || "";
    const apiKeyLegado = dadosCfg.apiKey || dadosCfg.token || dadosCfg.apiToken || "";

    let modo: "api" | "web" = "web";

    if (cfg?.ativa && !cfg.modoSimulacao) {
      // Usa provedor padrão (baseUrl/apiToken/instancia ou Meta Cloud) ou endpoint legado validado contra SSRF (SEG-23 + FUN-22)
      if (cfg.provedor === "META_CLOUD" || (cfg.provedor === "EVOLUTION" && dadosCfg.baseUrl)) {
        const res = await despacharWhatsApp({
          provedor: cfg.provedor,
          modoSimulacao: false,
          config: dadosCfg as ConfigIntegracaoMapa,
          telefone: numeroIntl,
          texto,
        });
        await prisma.integracaoLog.create({
          data: {
            empresaId: ctx.empresaId,
            tipo: "WHATSAPP",
            provedor: cfg.provedor,
            evento: "ENVIO_MENSAGEM",
            entidade: "Lead",
            entidadeId: lead.id,
            destino: numeroIntl,
            status: res.status,
            detalhes: res.detalhes,
          },
        });
        if (!res.ok) throw new ErroNegocio(res.detalhes);
        modo = "api";
      } else if (endpointLegado) {
        const check = await validarUrlWebhookExternoComDns(endpointLegado);
        if (!check.ok) throw new ErroNegocio(check.erro);
        const resp = await fetchExternoSeguro(check.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(apiKeyLegado ? { apikey: apiKeyLegado, Authorization: `Bearer ${apiKeyLegado}` } : {}),
          },
          body: JSON.stringify({
            number: numeroIntl,
            phone: numeroIntl,
            text: texto,
            message: texto,
          }),
        });
        await prisma.integracaoLog.create({
          data: {
            empresaId: ctx.empresaId,
            tipo: "WHATSAPP",
            provedor: cfg.provedor,
            evento: "ENVIO_MENSAGEM",
            entidade: "Lead",
            entidadeId: lead.id,
            destino: numeroIntl,
            status: resp.ok ? "SUCESSO" : "ERRO",
            detalhes: resp.ok ? "Enviado pela ficha do lead" : `HTTP ${resp.status}`,
          },
        });
        if (!resp.ok) {
          throw new ErroNegocio(`Falha ao enviar via API WhatsApp (${cfg.provedor}): HTTP ${resp.status}.`);
        }
        modo = "api";
      }
    }

    const prefixoModelo = opts?.nomeModelo?.trim() ? `[Template: ${opts.nomeModelo.trim()}] ` : "";
    const deveRegistrarAgora = modo === "api" || !opts?.apenasPrepararWeb;

    if (deveRegistrarAgora) {
      await prisma.interacao.create({
        data: {
          empresaId: ctx.empresaId,
          leadId: lead.id,
          usuarioId: ctx.usuarioId,
          tipo: "WHATSAPP",
          texto: modo === "api" ? `[API WhatsApp] ${prefixoModelo}${texto}` : `${prefixoModelo}${texto}`,
        },
      });
      revalidatePath(PAINEIS[perfil].rota, "layout");
    }

    return {
      modo,
      waUrl: modo === "web" ? `https://wa.me/${numeroIntl}?text=${encodeURIComponent(texto)}` : undefined,
    };
  });
}

/** 7.4: Registra a interação de WhatsApp Web apenas após confirmação de que a janela foi aberta. */
export async function registrarInteracaoWhatsAppWebAction(
  perfil: Perfil,
  leadId: string,
  mensagem: string,
  nomeModelo?: string,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const texto = mensagem.trim();
    if (!texto) throw new ErroNegocio("Mensagem vazia.");
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, ...escopoLead(ctx) },
      select: { id: true },
    });
    if (!lead) throw new ErroNegocio("Lead não encontrado.");
    const prefixo = nomeModelo?.trim() ? `[Template: ${nomeModelo.trim()}] ` : "";
    await prisma.interacao.create({
      data: {
        empresaId: ctx.empresaId,
        leadId: lead.id,
        usuarioId: ctx.usuarioId,
        tipo: "WHATSAPP",
        texto: `${prefixo}${texto}`,
      },
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}
