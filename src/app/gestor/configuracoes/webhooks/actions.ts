"use server";

import { revalidatePath } from "next/cache";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { processarVencimentos, type ResultadoVencimentos } from "@/modules/automacoes/vencimentos.service";
import { processarAniversariosHoje } from "@/modules/automacoes/rotina-diaria.service";
import { alternarWebhook, criarWebhook, excluirWebhook, processarWebhookLead } from "@/modules/webhooks/webhooks.service";

const ROTA = "/gestor/configuracoes/webhooks";

export async function criarWebhookAction(dados: unknown): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const w = await criarWebhook(ctx, dados);
    revalidatePath(ROTA);
    return { id: w.id };
  });
}

export async function alternarWebhookAction(id: string, ativo: boolean): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    await alternarWebhook(ctx, id, ativo);
    revalidatePath(ROTA);
    return undefined;
  });
}

export async function excluirWebhookAction(id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    await excluirWebhook(ctx, id);
    revalidatePath(ROTA);
    return undefined;
  });
}

export async function executarVencimentosAction(): Promise<Resultado<ResultadoVencimentos & { aniversariantesNotificados: number }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const r = await processarVencimentos({ empresaId: ctx.empresaId, usuarioExecutorId: ctx.usuarioId });
    const { aniversariantesNotificados } = await processarAniversariosHoje({ empresaId: ctx.empresaId });
    revalidatePath(ROTA);
    return { ...r, aniversariantesNotificados };
  });
}

export async function testarWebhookAction(webhookId: string): Promise<Resultado<{ leadId?: string; mensagem: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const wh = await prisma.webhookEntrada.findFirst({
      where: { id: webhookId, empresaId: ctx.empresaId },
      select: { token: true, nome: true, ativo: true },
    });
    if (!wh) throw new ErroNegocio("Webhook não encontrado.");
    if (!wh.ativo) throw new ErroNegocio("Ative o webhook antes de enviar um lead de teste.");

    const sufixo = String(Date.now()).slice(-4);
    const res = await processarWebhookLead(wh.token, {
      nome: `Lead Teste (${wh.nome}) #${sufixo}`,
      telefone: `1199999${sufixo}`,
      email: `teste.${sufixo}@ntcrm.local`,
      observacoes: "Lead de teste enviado diretamente pelo painel de Webhooks do NT CRM.",
    });
    revalidatePath(ROTA);
    if (!res.ok) throw new ErroNegocio(res.erro);
    return {
      leadId: "leadId" in res ? String(res.leadId ?? "") : undefined,
      mensagem: `Lead de teste recebido com sucesso em "${wh.nome}"! Confira no Kanban de Leads e no log abaixo.`,
    };
  });
}
