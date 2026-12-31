"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { escopoLead, escopoPreCadastro, escopoUsuario } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { ehEtapaBloqueadaParaCorretor, mensagemBloqueioCorretor } from "@/modules/workflow/bloqueio-corretor";

/** Item 8: Atualiza etiquetas (tags) de um Lead ou Pré-cadastro. */
export async function atualizarEtiquetasAction(
  perfil: Perfil,
  entidade: "Lead" | "PreCadastro",
  id: string,
  etiquetas: string[],
): Promise<Resultado<string[]>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const limpas = Array.from(
      new Set(etiquetas.map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 32)),
    ).slice(0, 10);

    if (entidade === "Lead") {
      const lead = await prisma.lead.findFirst({
        where: { AND: [escopoLead(ctx), { id }] },
        select: { id: true, situacao: { select: { nome: true, finaliza: true, cancela: true } } },
      });
      if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
      if (ctx.perfil === "CORRETOR" && !ctx.superAdmin && ehEtapaBloqueadaParaCorretor(lead.situacao)) {
        throw new ErroNegocio(mensagemBloqueioCorretor(lead.situacao.nome, "mexer"));
      }
      await prisma.lead.update({
        where: { id: lead.id },
        data: { tags: limpas },
      });
    } else {
      const pc = await prisma.preCadastro.findFirst({
        where: { AND: [escopoPreCadastro(ctx), { id }] },
        select: { id: true, situacao: { select: { nome: true, finaliza: true, cancela: true } } },
      });
      if (!pc) throw new ErroNegocio("Pré-cadastro não encontrado ou sem permissão.");
      if (
        ctx.perfil === "CORRETOR" &&
        !ctx.superAdmin &&
        ehEtapaBloqueadaParaCorretor(pc.situacao, { incluirFinalizaCancela: true })
      ) {
        throw new ErroNegocio(mensagemBloqueioCorretor(pc.situacao.nome, "mexer"));
      }
      await prisma.preCadastro.update({
        where: { id: pc.id },
        data: { etiquetas: limpas },
      });
    }
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return limpas;
  });
}

/** Item 16: Ações em massa nos Leads (aplicar etiqueta, mover situação ou transferir corretor). */
export async function acaoEmMassaLeadsAction(
  perfil: Perfil,
  dados: {
    leadIds: string[];
    acao: "ETIQUETA" | "SITUACAO" | "CORRETOR";
    valor: string;
  },
): Promise<Resultado<{ atualizados: number }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const ids = Array.from(new Set(dados.leadIds.filter(Boolean))).slice(0, 100);
    if (ids.length === 0) throw new ErroNegocio("Selecione pelo menos um lead.");

    if (dados.acao === "SITUACAO") {
      const sit = await prisma.workflowSituacao.findFirst({
        where: { id: dados.valor, empresaId: ctx.empresaId, processo: "LEAD", ativa: true },
        select: { id: true, nome: true, finaliza: true, cancela: true },
      });
      if (!sit) throw new ErroNegocio("Situação inválida.");
      if (ctx.perfil === "CORRETOR" && !ctx.superAdmin && ehEtapaBloqueadaParaCorretor(sit)) {
        throw new ErroNegocio(mensagemBloqueioCorretor(sit.nome, "moverPara"));
      }
      const leadsAlvo = await prisma.lead.findMany({
        where: { AND: [escopoLead(ctx), { id: { in: ids } }] },
        select: { id: true, situacaoId: true, situacao: { select: { nome: true, finaliza: true, cancela: true } } },
      });
      if (ctx.perfil === "CORRETOR" && !ctx.superAdmin) {
        const bloqueado = leadsAlvo.find((l) => ehEtapaBloqueadaParaCorretor(l.situacao));
        if (bloqueado) {
          throw new ErroNegocio(mensagemBloqueioCorretor(bloqueado.situacao.nome, "mexer"));
        }
      }
      const alteraveis = leadsAlvo.filter((l) => l.situacaoId !== sit.id);
      if (alteraveis.length > 0) {
        await prisma.$transaction(async (tx) => {
          await tx.lead.updateMany({
            where: { id: { in: alteraveis.map((l) => l.id) }, empresaId: ctx.empresaId },
            data: { situacaoId: sit.id },
          });
          for (const l of alteraveis) {
            await registrarHistorico(tx, ctx, "Lead", l.id, "situacao", l.situacao.nome, sit.nome);
          }
        });
      }
      revalidatePath(PAINEIS[perfil].rota, "layout");
      return { atualizados: alteraveis.length };
    }

    if (dados.acao === "CORRETOR") {
      if (
        !ctx.superAdmin &&
        ctx.perfil !== "GESTOR" &&
        ctx.perfil !== "COORDENADOR" &&
        ctx.perfil !== "IMOBILIARIA"
      ) {
        throw new ErroNegocio("Somente Gestor, Coordenador ou Imobiliária podem transferir leads em massa.");
      }
      const destino = await prisma.usuario.findFirst({
        where: { AND: [escopoUsuario(ctx), { id: dados.valor, ativo: true }] },
        select: { id: true, nome: true, imobiliariaId: true },
      });
      if (!destino) {
        throw new ErroNegocio("Corretor de destino inválido, inativo ou fora do seu escopo.");
      }
      const leadsAlvo = await prisma.lead.findMany({
        where: { AND: [escopoLead(ctx), { id: { in: ids } }] },
        select: { id: true, corretorId: true, corretor: { select: { nome: true } } },
      });
      if (leadsAlvo.length > 0) {
        await prisma.$transaction(async (tx) => {
          await tx.lead.updateMany({
            where: { id: { in: leadsAlvo.map((l) => l.id) }, empresaId: ctx.empresaId },
            data: { corretorId: destino.id, imobiliariaId: destino.imobiliariaId },
          });
          for (const l of leadsAlvo) {
            await registrarHistorico(tx, ctx, "Lead", l.id, "corretor", l.corretor?.nome ?? null, destino.nome);
          }
        });
      }
      revalidatePath(PAINEIS[perfil].rota, "layout");
      return { atualizados: leadsAlvo.length };
    }

    // ETIQUETA
    const tag = dados.valor.trim().slice(0, 32);
    if (!tag) throw new ErroNegocio("Informe a etiqueta.");
    const leads = await prisma.lead.findMany({
      where: { AND: [escopoLead(ctx), { id: { in: ids } }] },
      select: { id: true, tags: true, situacao: { select: { nome: true, finaliza: true, cancela: true } } },
    });
    if (ctx.perfil === "CORRETOR" && !ctx.superAdmin) {
      const bloqueado = leads.find((l) => ehEtapaBloqueadaParaCorretor(l.situacao));
      if (bloqueado) {
        throw new ErroNegocio(mensagemBloqueioCorretor(bloqueado.situacao.nome, "mexer"));
      }
    }
    if (leads.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const l of leads) {
          const novas = Array.from(new Set([...l.tags, tag])).slice(0, 10);
          await tx.lead.update({
            where: { id: l.id },
            data: { tags: novas },
          });
          await registrarHistorico(tx, ctx, "Lead", l.id, "etiqueta", null, tag);
        }
      });
    }
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return { atualizados: leads.length };
  });
}
