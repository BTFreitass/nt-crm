"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { escopoLead } from "@/lib/scope";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { PAINEIS } from "@/lib/paineis";

/** Item 15: Gera link público de pesquisa de satisfação (1 clique) para o cliente avaliar o atendimento. */
export async function gerarPesquisaAtendimentoAction(
  perfil: Perfil,
  leadId: string,
): Promise<Resultado<{ token: string }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const lead = await prisma.lead.findFirst({
      where: { AND: [escopoLead(ctx), { id: leadId }] },
      include: { pessoa: { select: { nome: true } } },
    });
    if (!lead) throw new ErroNegocio("Lead não encontrado.");

    const existente = await prisma.pesquisaAtendimento.findFirst({
      where: { empresaId: ctx.empresaId, leadId: lead.id },
      orderBy: { criadoEm: "desc" },
      select: { token: true },
    });
    if (existente) return existente;

    const token = randomBytes(12).toString("hex");
    await prisma.pesquisaAtendimento.create({
      data: {
        empresaId: ctx.empresaId,
        leadId: lead.id,
        corretorId: lead.corretorId ?? ctx.usuarioId,
        token,
        clienteNome: lead.pessoa.nome,
      },
    });
    return { token };
  });
}

/** Item 15 (público): Salva nota (1 a 5) e comentário opcional do cliente. */
export async function responderPesquisaAtendimentoAction(
  token: string,
  nota: number,
  comentario?: string,
): Promise<Resultado<{ ok: boolean }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "pesquisa_atendimento",
      rota: "/avaliar",
      limite: 10,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    const n = Math.max(1, Math.min(5, Math.round(nota)));
    const p = await prisma.pesquisaAtendimento.findUnique({ where: { token } });
    if (!p) throw new ErroNegocio("Pesquisa não encontrada.");

    await prisma.$transaction(async (tx) => {
      await tx.pesquisaAtendimento.update({
        where: { id: p.id },
        data: {
          nota: n,
          comentario: comentario?.trim().slice(0, 500) || null,
          respondidaEm: new Date(),
        },
      });
      await notificar(tx, {
        empresaId: p.empresaId,
        usuarioId: p.corretorId,
        titulo: `⭐ Avaliação recebida: ${n}/5 de ${p.clienteNome}`,
        texto: comentario?.trim() ? `"${comentario.trim()}"` : "Cliente avaliou seu atendimento!",
        link: `${PAINEIS.CORRETOR.rota}/leads/${p.leadId}`,
      });
    });

    revalidatePath(`/avaliar/${token}`);
    return { ok: true };
  });
}
