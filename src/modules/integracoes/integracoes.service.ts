import "server-only";
import { z } from "zod";
import type { Prisma, TipoIntegracao } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { criptografarSegredo, descriptografarSegredo } from "@/lib/cripto";
import { ErroNegocio } from "@/lib/result";
import { validarUrlWebhookExternoComDns } from "@/lib/ssrf";
import { escopoLead, escopoReserva, type Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { recalcularScore } from "@/modules/leads/leads.service";
import {
  despacharAssinaturaEletronica,
  despacharWhatsApp,
  type ConfigIntegracaoMapa,
} from "./integracoes.providers";

const salvarIntegracaoSchema = z.object({
  tipo: z.enum(["WHATSAPP", "ASSINATURA_ELETRONICA"]),
  provedor: z.string().trim().min(2),
  ativa: z.boolean().default(true),
  modoSimulacao: z.boolean().default(true),
  baseUrl: z.string().trim().optional(),
  phoneNumberId: z.string().trim().optional(),
  instancia: z.string().trim().optional(),
  apiToken: z.string().trim().optional(),
  autoBoasVindasLead: z.boolean().optional(),
  autoAvisoCorretor: z.boolean().optional(),
  autoAniversario: z.boolean().optional(),
  templateBoasVindas: z.string().trim().max(600).optional(),
  templateAniversario: z.string().trim().max(600).optional(),
});

export async function listarIntegracoes(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor gerencia integrações.");
  const [configs, logs] = await Promise.all([
    prisma.integracaoConfig.findMany({ where: { empresaId: ctx.empresaId } }),
    prisma.integracaoLog.findMany({
      where: { empresaId: ctx.empresaId },
      orderBy: { criadoEm: "desc" },
      take: 25,
    }),
  ]);
  return {
    configs: configs.map((c) => {
      const cfg = (c.config && typeof c.config === "object" ? { ...(c.config as ConfigIntegracaoMapa) } : {}) as ConfigIntegracaoMapa;
      if (cfg.apiToken) cfg.apiToken = "••••••••";
      return { ...c, config: cfg };
    }),
    logs,
  };
}

export async function salvarIntegracao(ctx: Contexto, dados: unknown) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor configura integrações.");
  const d = salvarIntegracaoSchema.parse(dados);
  if (d.baseUrl) {
    const check = await validarUrlWebhookExternoComDns(d.baseUrl);
    if (!check.ok) throw new ErroNegocio(check.erro);
  }

  const atual = await prisma.integracaoConfig.findUnique({
    where: { empresaId_tipo: { empresaId: ctx.empresaId, tipo: d.tipo } },
  });
  const cfgAtual = (atual?.config && typeof atual.config === "object" ? atual.config : {}) as ConfigIntegracaoMapa;

  const tokenInformado = d.apiToken && d.apiToken !== "••••••••" ? criptografarSegredo(d.apiToken) : undefined;
  const tokenFinal = tokenInformado || (cfgAtual.apiToken ? criptografarSegredo(cfgAtual.apiToken) : undefined);

  const novaConfig: ConfigIntegracaoMapa = {
    baseUrl: d.baseUrl || cfgAtual.baseUrl || undefined,
    phoneNumberId: d.phoneNumberId || cfgAtual.phoneNumberId || undefined,
    instancia: d.instancia || cfgAtual.instancia || undefined,
    apiToken: tokenFinal,
    ...(d.tipo === "WHATSAPP"
      ? {
          autoBoasVindasLead:
            d.autoBoasVindasLead !== undefined ? String(d.autoBoasVindasLead) : cfgAtual.autoBoasVindasLead,
          autoAvisoCorretor:
            d.autoAvisoCorretor !== undefined ? String(d.autoAvisoCorretor) : cfgAtual.autoAvisoCorretor,
          autoAniversario:
            d.autoAniversario !== undefined ? String(d.autoAniversario) : cfgAtual.autoAniversario,
          templateBoasVindas:
            d.templateBoasVindas !== undefined ? d.templateBoasVindas : cfgAtual.templateBoasVindas,
          templateAniversario:
            d.templateAniversario !== undefined ? d.templateAniversario : cfgAtual.templateAniversario,
        }
      : {}),
  };

  return prisma.$transaction(async (tx) => {
    const salvo = await tx.integracaoConfig.upsert({
      where: { empresaId_tipo: { empresaId: ctx.empresaId, tipo: d.tipo } },
      create: {
        empresaId: ctx.empresaId,
        tipo: d.tipo,
        provedor: d.provedor,
        ativa: d.ativa,
        modoSimulacao: d.modoSimulacao,
        config: novaConfig as Prisma.InputJsonValue,
      },
      update: {
        provedor: d.provedor,
        ativa: d.ativa,
        modoSimulacao: d.modoSimulacao,
        config: novaConfig as Prisma.InputJsonValue,
      },
    });
    await registrarHistorico(tx, ctx, "IntegracaoConfig", salvo.id, d.tipo, atual?.provedor ?? null, `${d.provedor} (${d.modoSimulacao ? "simulação" : "produção"})`);
    return salvo;
  });
}

async function obterConfig(empresaId: string, tipo: TipoIntegracao) {
  const cfg = await prisma.integracaoConfig.findUnique({ where: { empresaId_tipo: { empresaId, tipo } } });
  const raw = (cfg?.config && typeof cfg.config === "object" ? { ...(cfg.config as ConfigIntegracaoMapa) } : {}) as ConfigIntegracaoMapa;
  if (raw.apiToken) raw.apiToken = descriptografarSegredo(raw.apiToken) ?? undefined;
  return {
    provedor: cfg?.provedor ?? "SIMULACAO",
    ativa: cfg?.ativa ?? true,
    modoSimulacao: cfg?.modoSimulacao ?? true,
    config: raw,
  };
}

export async function testarIntegracao(ctx: Contexto, tipo: TipoIntegracao, destino: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor testa integrações.");
  const cfg = await obterConfig(ctx.empresaId, tipo);

  if (tipo === "WHATSAPP") {
    const res = await despacharWhatsApp({
      provedor: cfg.provedor,
      modoSimulacao: cfg.modoSimulacao,
      config: cfg.config,
      telefone: destino || "79999990000",
      texto: "Teste de integração WhatsApp · NT CRM",
    });
    await prisma.integracaoLog.create({
      data: {
        empresaId: ctx.empresaId,
        tipo,
        provedor: cfg.provedor,
        evento: "TESTE_ENVIO",
        destino: destino || "79999990000",
        status: res.status,
        detalhes: res.detalhes,
      },
    });
    if (!res.ok) throw new ErroNegocio(res.detalhes);
    return res;
  }

  const res = await despacharAssinaturaEletronica({
    provedor: cfg.provedor,
    modoSimulacao: cfg.modoSimulacao,
    config: cfg.config,
    contratoId: "teste",
    titulo: "Contrato de teste · NT CRM",
    signatarioNome: "Signatário Teste",
    signatarioEmail: destino || "teste@ntcrm.com.br",
  });
  await prisma.integracaoLog.create({
    data: {
      empresaId: ctx.empresaId,
      tipo,
      provedor: cfg.provedor,
      evento: "TESTE_ENVELOPE",
      destino: destino || "teste@ntcrm.com.br",
      status: res.status,
      detalhes: res.detalhes,
    },
  });
  if (!res.ok) throw new ErroNegocio(res.detalhes);
  return res;
}

/** Envia mensagem de WhatsApp para um lead e registra a interação automaticamente. */
export async function enviarWhatsAppLead(ctx: Contexto, leadId: string, texto: string) {
  const msg = texto.trim();
  if (msg.length < 2) throw new ErroNegocio("Digite a mensagem a enviar.");

  const lead = await prisma.lead.findFirst({
    where: { AND: [escopoLead(ctx), { id: leadId }] },
    include: { pessoa: { select: { nome: true, telefone: true } } },
  });
  if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
  if (!lead.pessoa.telefone) throw new ErroNegocio("Este lead não possui telefone cadastrado.");

  const cfg = await obterConfig(ctx.empresaId, "WHATSAPP");
  if (!cfg.ativa) throw new ErroNegocio("A integração com WhatsApp está desativada nas configurações.");

  const res = await despacharWhatsApp({
    provedor: cfg.provedor,
    modoSimulacao: cfg.modoSimulacao,
    config: cfg.config,
    telefone: lead.pessoa.telefone,
    texto: msg,
  });

  await prisma.$transaction(async (tx) => {
    await tx.integracaoLog.create({
      data: {
        empresaId: ctx.empresaId,
        tipo: "WHATSAPP",
        provedor: cfg.provedor,
        evento: "MENSAGEM_ENVIADA",
        entidade: "Lead",
        entidadeId: leadId,
        destino: lead.pessoa.telefone,
        status: res.status,
        detalhes: res.detalhes,
      },
    });
    if (res.ok) {
      await tx.interacao.create({
        data: {
          empresaId: ctx.empresaId,
          leadId,
          tipo: "WHATSAPP",
          texto: cfg.modoSimulacao ? `[WhatsApp · Simulação] ${msg}` : msg,
          usuarioId: ctx.usuarioId,
        },
      });
      await recalcularScore(tx, leadId);
    }
  });

  if (!res.ok) throw new ErroNegocio(res.detalhes);
  return res;
}

/** Envia um contrato para assinatura eletrônica (via provedor configurado ou simulação). */
export async function enviarContratoParaAssinatura(ctx: Contexto, contratoId: string) {
  const contrato = await prisma.contrato.findFirst({
    where: { id: contratoId, empresaId: ctx.empresaId, reserva: escopoReserva(ctx) },
    include: { reserva: { include: { pessoa: { select: { nome: true, email: true } } } } },
  });
  if (!contrato) throw new ErroNegocio("Contrato não encontrado ou sem permissão.");

  const cfg = await obterConfig(ctx.empresaId, "ASSINATURA_ELETRONICA");
  if (!cfg.ativa) throw new ErroNegocio("A integração de assinatura eletrônica está desativada nas configurações.");

  const res = await despacharAssinaturaEletronica({
    provedor: cfg.provedor,
    modoSimulacao: cfg.modoSimulacao,
    config: cfg.config,
    contratoId: contrato.id,
    titulo: contrato.titulo,
    signatarioNome: contrato.reserva.pessoa.nome,
    signatarioEmail: contrato.reserva.pessoa.email,
  });

  await prisma.$transaction(async (tx) => {
    await tx.integracaoLog.create({
      data: {
        empresaId: ctx.empresaId,
        tipo: "ASSINATURA_ELETRONICA",
        provedor: cfg.provedor,
        evento: "ENVELOPE_CRIADO",
        entidade: "Contrato",
        entidadeId: contrato.id,
        destino: contrato.reserva.pessoa.email ?? contrato.reserva.pessoa.nome,
        status: res.status,
        detalhes: res.detalhes,
      },
    });
    if (res.ok) {
      await tx.contrato.update({
        where: { id: contrato.id },
        data: {
          status: "ENVIADO",
          assinaturaProvedor: cfg.provedor,
          assinaturaExternaId: res.externaId ?? null,
          assinaturaUrl: res.urlAssinatura ?? null,
        },
      });
      await registrarHistorico(tx, ctx, "Reserva", contrato.reservaId, "assinatura eletrônica", contrato.status, `ENVIADO (${cfg.provedor})`);
    }
  });

  if (!res.ok) throw new ErroNegocio(res.detalhes);
  return res;
}
