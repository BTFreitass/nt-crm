"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { escopoReserva, type Contexto } from "@/lib/scope";
import { exigirLimiteIpAction } from "@/lib/protecao-ip";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";

/**
 * Aceite online de proposta comercial pelo comprador (página pública /proposta/[token]).
 * Grava auditoria no Histórico e notifica o corretor e os gestores da empresa.
 */
export async function aceitarPropostaOnlineAction(
  tokenOuId: string,
  nomeConfirmacao: string,
  observacao?: string,
): Promise<Resultado<{ aceitoEm: string }>> {
  return executar(async () => {
    await exigirLimiteIpAction({
      escopo: "aceitar_proposta",
      rota: "/proposta",
      limite: 15,
      janelaMs: 10 * 60_000,
      strikesParaBloqueio: 3,
      bloqueioMs: 15 * 60_000,
    });
    const nomeLimpo = nomeConfirmacao.trim();
    if (nomeLimpo.length < 3) {
      throw new ErroNegocio("Informe seu nome completo para confirmar o aceite.");
    }

    const incluir = {
      pessoa: { select: { nome: true } },
      situacao: { select: { cancela: true, finaliza: true } },
      unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: { select: { nome: true } } } } } } } },
    } as const;

    let reserva = await prisma.reserva.findUnique({
      where: { tokenPublico: tokenOuId },
      include: incluir,
    });
    if (!reserva) {
      const session = await auth();
      if (session?.user?.id && session.user.empresaId) {
        // Etapa 8.6: acesso por ID interno obriga escopoReserva do usuário autenticado
        const perfilEfetivo = session.user.perfilAtivo ?? session.user.perfis?.[0] ?? "CORRETOR";
        const ctxSessao: Contexto = {
          usuarioId: session.user.id,
          empresaId: session.user.empresaId,
          perfil: perfilEfetivo,
          imobiliariaId: session.user.imobiliariaId ?? null,
          correspondenteId: session.user.correspondenteId ?? null,
          superAdmin: Boolean(session.user.superAdmin),
        };
        reserva = await prisma.reserva.findFirst({
          where: { AND: [escopoReserva(ctxSessao), { id: tokenOuId }] },
          include: incluir,
        });
      }
    }
    if (!reserva) throw new ErroNegocio("Proposta não encontrada.");

    // Etapa 8.6: recusa aceite de proposta revogada, cancelada, inativa ou vencida
    if (reserva.linkPublicoRevogadoEm) {
      throw new ErroNegocio("Este link de proposta foi revogado. Solicite uma nova proposta ao seu corretor.");
    }
    if (!reserva.ativa || reserva.distratadaEm || reserva.situacao.cancela) {
      throw new ErroNegocio("Esta proposta não está mais ativa e não pode ser aceita.");
    }
    if (reserva.validadeAte < new Date()) {
      throw new ErroNegocio("Esta proposta está vencida. Solicite a renovação ao seu corretor.");
    }

    const jaAceita = await prisma.historico.findFirst({
      where: {
        empresaId: reserva.empresaId,
        entidade: "Reserva",
        entidadeId: reserva.id,
        campo: "aceite_online",
      },
      orderBy: { criadoEm: "desc" },
    });
    if (jaAceita) {
      return { aceitoEm: jaAceita.criadoEm.toISOString() };
    }

    const detalhe = observacao?.trim()
      ? `Aceita online por ${nomeLimpo} · Obs.: ${observacao.trim().slice(0, 300)}`
      : `Aceita online por ${nomeLimpo}`;

    const hist = await prisma.historico.create({
      data: {
        empresaId: reserva.empresaId,
        entidade: "Reserva",
        entidadeId: reserva.id,
        campo: "aceite_online",
        depois: detalhe,
      },
    });

    const gestores = await prisma.usuario.findMany({
      where: {
        empresaId: reserva.empresaId,
        ativo: true,
        perfis: { some: { perfil: "GESTOR" } },
      },
      select: { id: true },
    });
    const destinatarios = new Set<string>([reserva.corretorId, ...gestores.map((g) => g.id)]);
    const empNome = reserva.unidade.bloco.etapa.empreendimento.nome;

    await prisma.notificacao.createMany({
      data: Array.from(destinatarios).map((usuarioId) => ({
        empresaId: reserva.empresaId,
        usuarioId,
        titulo: `Proposta aceita online! · ${reserva.pessoa.nome}`,
        texto: `${nomeLimpo} aceitou a proposta de ${empNome} (${reserva.unidade.bloco.nome} · Un. ${reserva.unidade.numero}).`,
        link: `/gestor/reservas/${reserva.id}`,
      })),
    });

    revalidatePath(`/proposta/${reserva.id}`);
    return { aceitoEm: hist.criadoEm.toISOString() };
  });
}
