import "server-only";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { despacharWhatsApp, type ConfigIntegracaoMapa } from "./integracoes.providers";
import { extrairAutomacoesWhatsApp, renderizarTemplateWhatsApp } from "./whatsapp-automacao.regras";

export type EventoAutomacaoWhatsApp = "BOAS_VINDAS_LEAD" | "AVISO_CORRETOR" | "ANIVERSARIO_CLIENTE";

export type ParamsAutomacaoWhatsApp = {
  empresaId: string;
  evento: EventoAutomacaoWhatsApp;
  telefone: string | null | undefined;
  leadId?: string | null;
  autorInteracaoId?: string | null;
  vars: { nome?: string | null; empresa?: string | null; corretor?: string | null; empreendimento?: string | null };
  textoCustomizado?: string;
};

/** Dispara uma automação de WhatsApp (fail-safe: nunca interrompe o fluxo principal). */
export async function dispararAutomacaoWhatsApp(params: ParamsAutomacaoWhatsApp): Promise<{ enviado: boolean; status?: string }> {
  try {
    const digitos = params.telefone?.replace(/\D/g, "") ?? "";
    if (digitos.length < 10) return { enviado: false };

    const cfg = await prisma.integracaoConfig.findUnique({
      where: { empresaId_tipo: { empresaId: params.empresaId, tipo: "WHATSAPP" } },
    });
    if (!cfg || !cfg.ativa) return { enviado: false };

    const mapa = (cfg.config && typeof cfg.config === "object" ? cfg.config : {}) as ConfigIntegracaoMapa;
    const auto = extrairAutomacoesWhatsApp(mapa);
    const habilitado =
      params.evento === "BOAS_VINDAS_LEAD"
        ? auto.autoBoasVindasLead
        : params.evento === "AVISO_CORRETOR"
          ? auto.autoAvisoCorretor
          : auto.autoAniversario;
    if (!habilitado) return { enviado: false };

    const texto =
      params.textoCustomizado?.trim() ||
      renderizarTemplateWhatsApp(
        params.evento === "ANIVERSARIO_CLIENTE" ? auto.templateAniversario : auto.templateBoasVindas,
        params.vars,
      );

    const res = await despacharWhatsApp({
      provedor: cfg.provedor,
      modoSimulacao: cfg.modoSimulacao,
      config: mapa,
      telefone: digitos,
      texto,
    });

    await prisma.integracaoLog.create({
      data: {
        empresaId: params.empresaId,
        tipo: "WHATSAPP",
        provedor: cfg.provedor,
        evento: `AUTO_${params.evento}`,
        entidade: params.leadId ? "Lead" : null,
        entidadeId: params.leadId ?? null,
        destino: digitos,
        status: res.status,
        detalhes: res.detalhes,
      },
    });

    if (res.ok && params.leadId && params.autorInteracaoId && params.evento !== "AVISO_CORRETOR") {
      await prisma.interacao.create({
        data: {
          empresaId: params.empresaId,
          leadId: params.leadId,
          tipo: "WHATSAPP",
          texto: `[Automação WhatsApp${cfg.modoSimulacao ? " · Simulação" : ""}] ${texto}`,
          usuarioId: params.autorInteracaoId,
        },
      });
    }

    return { enviado: res.ok, status: res.status };
  } catch {
    return { enviado: false, status: "ERRO" };
  }
}

/** Agenda envio assíncrono em segundo plano via after() (com fallback seguro fora de request). */
export function agendarAutomacaoWhatsApp(params: ParamsAutomacaoWhatsApp) {
  try {
    after(() => dispararAutomacaoWhatsApp(params));
  } catch {
    void dispararAutomacaoWhatsApp(params).catch(() => undefined);
  }
}
