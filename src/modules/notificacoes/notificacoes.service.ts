import "server-only";
import { prisma, type Tx } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";
import { agendarWebPush } from "./web-push.service";

/** Conta apenas as notificações não lidas (query leve usada em toda troca de tela no AppShell). */
export async function contarNotificacoesNaoLidas(ctx: Contexto) {
  return prisma.notificacao.count({
    where: { empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, lida: false },
  });
}

export async function listarNotificacoes(ctx: Contexto, limite = 15) {
  const [itens, naoLidas] = await Promise.all([
    prisma.notificacao.findMany({
      where: { empresaId: ctx.empresaId, usuarioId: ctx.usuarioId },
      orderBy: { criadoEm: "desc" },
      take: limite,
    }),
    prisma.notificacao.count({ where: { empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, lida: false } }),
  ]);
  return { itens, naoLidas };
}

export async function marcarTodasComoLidas(ctx: Contexto) {
  await prisma.notificacao.updateMany({
    where: { empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, lida: false },
    data: { lida: true },
  });
}

export async function marcarNotificacaoComoLida(ctx: Contexto, id: string) {
  await prisma.notificacao.updateMany({
    where: { id, empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, lida: false },
    data: { lida: true },
  });
}

export async function notificar(
  tx: Tx,
  dados: { empresaId: string; usuarioId: string; titulo: string; texto: string; link?: string },
) {
  await tx.notificacao.create({ data: dados });
  agendarWebPush(dados.empresaId, [
    { usuarioId: dados.usuarioId, title: dados.titulo, body: dados.texto, url: dados.link },
  ]);
}

/** Notifica gestores e coordenadores ativos da empresa (evitando duplicar para quem disparou ou já foi notificado). */
export async function notificarLideranca(
  tx: Tx,
  dados: {
    empresaId: string;
    excluirIds?: string[];
    titulo: string;
    texto: string;
    linkGestor?: string;
    linkCoordenador?: string;
  },
) {
  const excluir = new Set((dados.excluirIds ?? []).filter(Boolean));
  const lideres = await tx.usuario.findMany({
    where: {
      empresaId: dados.empresaId,
      ativo: true,
      perfis: { some: { perfil: { in: ["GESTOR", "COORDENADOR"] } } },
    },
    select: { id: true, perfis: { select: { perfil: true } } },
  });

  const registros = lideres
    .filter((u) => !excluir.has(u.id))
    .map((u) => {
      const ehGestor = u.perfis.some((p) => p.perfil === "GESTOR");
      return {
        empresaId: dados.empresaId,
        usuarioId: u.id,
        titulo: dados.titulo,
        texto: dados.texto,
        link: ehGestor ? dados.linkGestor : (dados.linkCoordenador ?? dados.linkGestor),
      };
    });

  if (registros.length > 0) {
    await tx.notificacao.createMany({ data: registros });
    agendarWebPush(
      dados.empresaId,
      registros.map((r) => ({ usuarioId: r.usuarioId, title: r.titulo, body: r.texto, url: r.link })),
    );
  }
}
