import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { agendarAutomacaoWhatsApp } from "@/modules/integracoes/whatsapp-automacao.service";
import { recalcularScore } from "@/modules/leads/leads.service";
import { resolverPessoaCompativel } from "@/modules/leads/pessoa-resolver";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { extrairLeadDoPayload } from "./webhooks.parser";

const webhookSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do webhook."),
  origem: z.string().trim().min(2, "Informe a origem dos leads (ex.: Site, Meta Ads, Portal)."),
  empreendimentoId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().nullable()),
});

export async function listarWebhooks(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor gerencia webhooks.");
  const [webhooks, logs] = await Promise.all([
    prisma.webhookEntrada.findMany({
      where: { empresaId: ctx.empresaId },
      include: { empreendimento: { select: { id: true, nome: true } } },
      orderBy: [{ ativo: "desc" }, { criadoEm: "desc" }],
    }),
    prisma.webhookLog.findMany({
      where: { empresaId: ctx.empresaId },
      include: { webhook: { select: { nome: true, origem: true } } },
      orderBy: { criadoEm: "desc" },
      take: 25,
    }),
  ]);
  return { webhooks, logs };
}

export async function criarWebhook(ctx: Contexto, dados: unknown) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor cria webhooks.");
  const d = webhookSchema.parse(dados);
  if (d.empreendimentoId) {
    const emp = await prisma.empreendimento.findFirst({ where: { id: d.empreendimentoId, empresaId: ctx.empresaId } });
    if (!emp) throw new ErroNegocio("Empreendimento inválido.");
  }
  const token = randomBytes(20).toString("hex");
  return prisma.$transaction(async (tx) => {
    const w = await tx.webhookEntrada.create({
      data: {
        empresaId: ctx.empresaId,
        nome: d.nome,
        origem: d.origem,
        empreendimentoId: d.empreendimentoId ?? null,
        token,
      },
    });
    await registrarHistorico(tx, ctx, "WebhookEntrada", w.id, "criado", null, w.nome);
    return w;
  });
}

export async function alternarWebhook(ctx: Contexto, id: string, ativo: boolean) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor altera webhooks.");
  const atual = await prisma.webhookEntrada.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!atual) throw new ErroNegocio("Webhook não encontrado.");
  await prisma.$transaction(async (tx) => {
    await tx.webhookEntrada.update({ where: { id }, data: { ativo } });
    await registrarHistorico(tx, ctx, "WebhookEntrada", id, "ativo", String(atual.ativo), String(ativo));
  });
}

export async function excluirWebhook(ctx: Contexto, id: string) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor exclui webhooks.");
  const atual = await prisma.webhookEntrada.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!atual) throw new ErroNegocio("Webhook não encontrado.");
  await prisma.$transaction(async (tx) => {
    await tx.webhookEntrada.delete({ where: { id } });
    await registrarHistorico(tx, ctx, "WebhookEntrada", id, "excluído", atual.nome, null);
  });
}

/** Processa um POST recebido em /api/webhooks/leads/[token]. */
export async function processarWebhookLead(token: string, payload: unknown) {
  const webhook = await prisma.webhookEntrada.findUnique({
    where: { token },
    include: {
      empresa: { select: { ativa: true, nome: true } },
      empreendimento: { select: { nome: true } },
    },
  });
  if (!webhook || !webhook.ativo || !webhook.empresa.ativa) {
    return { ok: false as const, status: 404, erro: "Webhook não encontrado ou inativo." };
  }

  const parsed = extrairLeadDoPayload(payload);
  const jsonPayload = (payload && typeof payload === "object" ? payload : { bruto: String(payload) }) as Prisma.InputJsonValue;

  if (!parsed.ok) {
    await prisma.webhookLog.create({
      data: {
        empresaId: webhook.empresaId,
        webhookId: webhook.id,
        status: "ERRO",
        mensagem: parsed.erro,
        payload: jsonPayload,
      },
    });
    return { ok: false as const, status: 400, erro: parsed.erro };
  }

  const primeiraSituacao = await prisma.workflowSituacao.findFirst({
    where: { empresaId: webhook.empresaId, processo: "LEAD", ativa: true },
    orderBy: { ordem: "asc" },
  });
  if (!primeiraSituacao) {
    return { ok: false as const, status: 422, erro: "Workflow de leads não configurado na empresa." };
  }

  const d = parsed.data;
  const chaveLock = `wh-lead:${webhook.empresaId}:${d.cpf || d.telefone}`;
  const resultado = await prisma.$transaction(async (tx) => {
    // 5.9: Serializa entregas simultâneas para a mesma empresa + CPF/telefone evitando Pessoa/Lead duplicados.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${chaveLock}))`;

    let { pessoa } = await resolverPessoaCompativel(tx, webhook.empresaId, {
      cpf: d.cpf,
      telefone: d.telefone,
      email: d.email,
    });
    if (!pessoa) {
      pessoa = await tx.pessoa.create({
        data: {
          empresaId: webhook.empresaId,
          nome: d.nome,
          telefone: d.telefone,
          email: d.email,
          cpf: d.cpf,
        },
      });
    }

    // FUN-12 / Etapa 5.9: se a pessoa já tem lead ATIVO (nem cancelado nem venda concluída), registra interação sem duplicar
    const leadAtivo = await tx.lead.findFirst({
      where: { empresaId: webhook.empresaId, pessoaId: pessoa.id, situacao: { cancela: false, finaliza: false } },
      orderBy: { atualizadoEm: "desc" },
      include: { corretor: { select: { id: true, nome: true, imobiliariaId: true } } },
    });

    if (leadAtivo) {
      const autorId =
        leadAtivo.corretorId ??
        (
          await tx.usuario.findFirst({
            where: { empresaId: webhook.empresaId, ativo: true },
            select: { id: true },
            orderBy: { criadoEm: "asc" },
          })
        )?.id ??
        null;
      if (autorId) {
        await tx.interacao.create({
          data: {
            empresaId: webhook.empresaId,
            leadId: leadAtivo.id,
            tipo: "ANOTACAO",
            texto: `[Webhook ${webhook.nome}] Novo contato recebido (${webhook.origem})${d.mensagem ? `: ${d.mensagem}` : "."}`,
            usuarioId: autorId,
          },
        });
      }
      await recalcularScore(tx, leadAtivo.id);
      if (leadAtivo.corretorId) {
        await notificar(tx, {
          empresaId: webhook.empresaId,
          usuarioId: leadAtivo.corretorId,
          titulo: `Novo contato de lead ativo: ${pessoa.nome}`,
          texto: `${pessoa.nome} enviou novo interesse via ${webhook.origem}.`,
          link: `${PAINEIS.CORRETOR.rota}/leads/${leadAtivo.id}`,
        });
      }
      return {
        leadId: leadAtivo.id,
        corretorId: leadAtivo.corretorId,
        corretorNome: leadAtivo.corretor?.nome ?? null,
        pessoaNome: pessoa.nome,
        pessoaTelefone: d.telefone,
        filaNome: null,
        reativado: false,
      };
    }

    // Duplicidade inteligente: se a pessoa já tem lead perdido/cancelado, reativa em vez de criar outro.
    const leadPerdido = await tx.lead.findFirst({
      where: { empresaId: webhook.empresaId, pessoaId: pessoa.id, situacao: { cancela: true } },
      orderBy: { atualizadoEm: "desc" },
      select: { id: true, corretorId: true, imobiliariaId: true },
    });

    let corretorFinalId: string | null = null;
    let corretorFinalNome: string | null = null;
    let imobiliariaFinalId: string | null = null;
    let filaNome: string | null = null;

    if (leadPerdido?.corretorId) {
      const anterior = await tx.usuario.findFirst({
        where: { id: leadPerdido.corretorId, empresaId: webhook.empresaId, ativo: true },
        select: { id: true, nome: true, imobiliariaId: true },
      });
      if (anterior) {
        corretorFinalId = anterior.id;
        corretorFinalNome = anterior.nome;
        imobiliariaFinalId = anterior.imobiliariaId;
      }
    }
    if (!corretorFinalId) {
      const sorteio = await sortearCorretorNaTransacao(tx, webhook.empresaId, {
        empreendimentoId: webhook.empreendimentoId,
        origem: webhook.origem,
      });
      if (sorteio) {
        corretorFinalId = sorteio.corretorId;
        corretorFinalNome = sorteio.corretorNome;
        imobiliariaFinalId = sorteio.imobiliariaId;
        filaNome = sorteio.filaNome;
      }
    }

    const reativado = Boolean(leadPerdido);
    const vencimentoEm = primeiraSituacao.prazoHoras ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000) : null;
    const lead = leadPerdido
      ? await tx.lead.update({
          where: { id: leadPerdido.id },
          data: {
            situacaoId: primeiraSituacao.id,
            motivoPerda: null,
            corretorId: corretorFinalId,
            imobiliariaId: imobiliariaFinalId,
            empreendimentoId: webhook.empreendimentoId ?? undefined,
            midia: d.midia ?? undefined,
            vencimentoEm,
          },
        })
      : await tx.lead.create({
          data: {
            empresaId: webhook.empresaId,
            pessoaId: pessoa.id,
            empreendimentoId: webhook.empreendimentoId,
            corretorId: corretorFinalId,
            imobiliariaId: imobiliariaFinalId,
            situacaoId: primeiraSituacao.id,
            origem: webhook.origem,
            midia: d.midia,
            vencimentoEm,
          },
        });

    const autorInteracaoId =
      corretorFinalId ??
      (
        await tx.usuario.findFirst({
          where: { empresaId: webhook.empresaId, ativo: true },
          select: { id: true },
          orderBy: { criadoEm: "asc" },
        })
      )?.id ??
      null;
    if (autorInteracaoId) {
      await registrarHistorico(
        tx,
        { empresaId: webhook.empresaId, usuarioId: autorInteracaoId },
        "Lead",
        lead.id,
        reativado ? "reativado (webhook)" : "criado (webhook)",
        reativado ? "Perdido" : null,
        `${webhook.origem}${corretorFinalNome ? ` · ${corretorFinalNome}` : ""}`,
      );
    }

    if (autorInteracaoId && (d.mensagem || reativado)) {
      await tx.interacao.create({
        data: {
          empresaId: webhook.empresaId,
          leadId: lead.id,
          tipo: "ANOTACAO",
          texto: `${reativado ? "[🔥 LEAD REATIVADO] " : ""}[Webhook ${webhook.nome}] ${d.mensagem || `Lead voltou a entrar via ${webhook.origem}.`}`,
          usuarioId: autorInteracaoId,
        },
      });
    }

    await recalcularScore(tx, lead.id);

    await tx.webhookEntrada.update({
      where: { id: webhook.id },
      data: { recebidos: { increment: 1 }, ultimoRecebidoEm: new Date() },
    });

    await tx.webhookLog.create({
      data: {
        empresaId: webhook.empresaId,
        webhookId: webhook.id,
        status: "SUCESSO",
        leadId: lead.id,
        mensagem: `${reativado ? "Lead REATIVADO · " : ""}${
          corretorFinalNome ? `Atribuído a ${corretorFinalNome}${filaNome ? ` (${filaNome})` : ""}` : "Criado sem fila ativa"
        }`,
        payload: jsonPayload,
      },
    });

    if (corretorFinalId) {
      await notificar(tx, {
        empresaId: webhook.empresaId,
        usuarioId: corretorFinalId,
        titulo: reativado ? `🔥 Lead REATIVADO via ${webhook.origem}!` : `Novo lead via ${webhook.origem}`,
        texto: reativado
          ? `${pessoa.nome} voltou a demonstrar interesse pelo webhook "${webhook.nome}".`
          : `${pessoa.nome} chegou pelo webhook "${webhook.nome}".`,
        link: `${PAINEIS.CORRETOR.rota}/leads/${lead.id}`,
      });
    }
    if (reativado || !corretorFinalId) {
      await notificarLideranca(tx, {
        empresaId: webhook.empresaId,
        excluirIds: corretorFinalId ? [corretorFinalId] : [],
        titulo: reativado ? `🔥 Lead REATIVADO via ${webhook.origem}` : `Novo lead via ${webhook.origem} (sem corretor)`,
        texto: corretorFinalNome
          ? `${pessoa.nome} retornou pelo webhook "${webhook.nome}" e foi direcionado para ${corretorFinalNome}.`
          : `${pessoa.nome} chegou pelo webhook "${webhook.nome}" e aguarda atribuição.`,
        linkGestor: `${PAINEIS.GESTOR.rota}/leads/${lead.id}`,
        linkCoordenador: `${PAINEIS.COORDENADOR.rota}/leads/${lead.id}`,
      });
    }

    return { leadId: lead.id, corretor: corretorFinalNome, reativado, corretorId: corretorFinalId, pessoaNome: pessoa.nome, pessoaTelefone: pessoa.telefone };
  });

  let corretorTelefone: string | null = null;
  if (resultado.corretorId) {
    const corr = await prisma.usuario.findUnique({ where: { id: resultado.corretorId }, select: { telefone: true } });
    corretorTelefone = corr?.telefone ?? null;
  }

  agendarAutomacaoWhatsApp({
    empresaId: webhook.empresaId,
    evento: "BOAS_VINDAS_LEAD",
    telefone: resultado.pessoaTelefone,
    leadId: resultado.leadId,
    autorInteracaoId: resultado.corretorId,
    vars: {
      nome: resultado.pessoaNome,
      empresa: webhook.empresa.nome,
      corretor: resultado.corretor,
      empreendimento: webhook.empreendimento?.nome ?? null,
    },
  });
  if (corretorTelefone) {
    agendarAutomacaoWhatsApp({
      empresaId: webhook.empresaId,
      evento: "AVISO_CORRETOR",
      telefone: corretorTelefone,
      leadId: resultado.leadId,
      vars: { nome: resultado.corretor, empresa: webhook.empresa.nome },
      textoCustomizado: `${resultado.reativado ? "🔥 Lead REATIVADO" : "Novo lead"} via ${webhook.origem}: ${resultado.pessoaNome} (${resultado.pessoaTelefone}). Acesse o NT CRM para atender!`,
    });
  }

  return { ok: true as const, status: 201, leadId: resultado.leadId, corretor: resultado.corretor, reativado: resultado.reativado };
}
