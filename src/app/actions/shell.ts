"use server";

import { revalidatePath } from "next/cache";
import { auth, exigirContexto, signOut, unstable_update } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Perfil } from "@/generated/prisma/enums";
import { buscaGlobal, type ResultadoBusca } from "@/modules/busca/busca.service";
import { listarNotificacoes, marcarNotificacaoComoLida, marcarTodasComoLidas } from "@/modules/notificacoes/notificacoes.service";
import { executar, type Resultado } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import { redirect } from "next/navigation";

export async function buscarAction(perfil: Perfil, termo: string): Promise<Resultado<ResultadoBusca[]>> {
  return executar(async () => buscaGlobal(await exigirContexto(perfil), termo));
}

export async function carregarNotificacoesAction(perfil: Perfil): Promise<
  Resultado<{
    naoLidas: number;
    itens: { id: string; titulo: string; texto: string; link: string | null; lida: boolean; criadoEm: string }[];
  }>
> {
  return executar(async () => {
    const { itens, naoLidas } = await listarNotificacoes(await exigirContexto(perfil));
    return {
      naoLidas,
      itens: itens.map((n) => ({
        id: n.id,
        titulo: n.titulo,
        texto: n.texto,
        link: n.link,
        lida: n.lida,
        criadoEm: n.criadoEm.toISOString(),
      })),
    };
  });
}

export async function marcarNotificacoesLidasAction(perfil: Perfil): Promise<Resultado<undefined>> {
  return executar(async () => {
    await marcarTodasComoLidas(await exigirContexto(perfil));
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function marcarNotificacaoLidaAction(perfil: Perfil, id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    await marcarNotificacaoComoLida(await exigirContexto(perfil), id);
    return undefined;
  });
}

export async function escolherPainelAction(perfil: Perfil) {
  await exigirContexto(perfil);
  await unstable_update({ perfilAtivo: perfil } as never);
  redirect(PAINEIS[perfil].rota);
}

export async function sairAction() {
  const session = await auth();
  if (session?.user?.id) {
    await prisma.usuario
      .update({ where: { id: session.user.id }, data: { versaoSessao: { increment: 1 } } })
      .catch(() => {});
  }
  await signOut({ redirectTo: "/login" });
}
