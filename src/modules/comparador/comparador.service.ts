import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { notificar } from "@/modules/notificacoes/notificacoes.service";

export type ItemComparacao = {
  titulo: string;
  subtitulo: string;
  valorTotal: string;
  entrada: string;
  parcelaMensal: string;
  prazo: string;
  destaques: string[];
  recomendado?: boolean;
};

const criarComparadorSchema = z.object({
  leadId: z.string().optional().nullable(),
  clienteNome: z.string().trim().min(2),
  titulo: z.string().trim().min(2).max(120),
  tipo: z.enum(["IMOVEIS", "FINANCIAMENTO_X_CONSORCIO"]).default("FINANCIAMENTO_X_CONSORCIO"),
  itens: z
    .array(
      z.object({
        titulo: z.string().trim().min(1),
        subtitulo: z.string().trim().default(""),
        valorTotal: z.string().trim().min(1),
        entrada: z.string().trim().default("—"),
        parcelaMensal: z.string().trim().min(1),
        prazo: z.string().trim().default("—"),
        destaques: z.array(z.string().trim()).default([]),
        recomendado: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(3),
});

export async function criarComparadorProposta(ctx: Contexto, dados: unknown) {
  const d = criarComparadorSchema.parse(dados);
  const tokenPublico = randomBytes(12).toString("hex");
  const criado = await prisma.comparadorProposta.create({
    data: {
      empresaId: ctx.empresaId,
      corretorId: ctx.usuarioId,
      leadId: d.leadId ?? null,
      tokenPublico,
      titulo: d.titulo,
      clienteNome: d.clienteNome,
      tipo: d.tipo,
      itens: d.itens as unknown as Prisma.InputJsonValue,
      expiraEm: new Date(Date.now() + 30 * 86_400_000),
    },
    select: { id: true, tokenPublico: true },
  });
  return criado;
}

export async function obterComparadorPublico(token: string) {
  const comp = await prisma.comparadorProposta.findUnique({
    where: { tokenPublico: token },
  });
  if (!comp) return null;
  if (comp.revogadoEm || (comp.expiraEm && comp.expiraEm < new Date())) return null;

  const [empresa, corretor] = await Promise.all([
    prisma.empresa.findUnique({
      where: { id: comp.empresaId },
      select: { nome: true, logoUrl: true, corPrimaria: true },
    }),
    prisma.usuario.findUnique({
      where: { id: comp.corretorId },
      select: { nome: true, telefone: true, creci: true },
    }),
  ]);

  const visualizacoes = comp.visualizacoes + 1;
  await prisma.$transaction(async (tx) => {
    await tx.comparadorProposta.update({
      where: { id: comp.id },
      data: { visualizacoes, ultimaVisualizacaoEm: new Date() },
    });
    if (visualizacoes === 1 || visualizacoes % 3 === 0) {
      await notificar(tx, {
        empresaId: comp.empresaId,
        usuarioId: comp.corretorId,
        titulo: `👀 ${comp.clienteNome} abriu o comparador!`,
        texto: `Comparativo "${comp.titulo}" visualizado (${visualizacoes}x).`,
        link: comp.leadId ? `${PAINEIS.CORRETOR.rota}/leads/${comp.leadId}` : PAINEIS.CORRETOR.rota,
      });
    }
  });

  const itens = Array.isArray(comp.itens) ? (comp.itens as unknown as ItemComparacao[]) : [];
  return {
    ...comp,
    visualizacoes,
    itens,
    empresa,
    corretor,
  };
}
