"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { escopoLead, escopoPreCadastro } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { transferirLead } from "@/modules/leads/leads.service";
import { ehEtapaBloqueadaParaCorretor, mensagemBloqueioCorretor } from "@/modules/workflow/bloqueio-corretor";
import { mover } from "@/modules/workflow/workflow.service";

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

export type FalhaAcaoMassa = { id: string; nome?: string; motivo: string };

/** Item 16 / Etapa 5.6: Ações em massa nos Leads respeitando mover() e transferirLead() individualmente e devolvendo resumo. */
export async function acaoEmMassaLeadsAction(
  perfil: Perfil,
  dados: {
    leadIds: string[];
    acao: "ETIQUETA" | "SITUACAO" | "CORRETOR";
    valor: string;
  },
): Promise<Resultado<{ atualizados: number; falhas: FalhaAcaoMassa[] }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const ids = Array.from(new Set(dados.leadIds.filter(Boolean))).slice(0, 100);
    if (ids.length === 0) throw new ErroNegocio("Selecione pelo menos um lead.");

    if (dados.acao === "SITUACAO") {
      const leadsInfo = await prisma.lead.findMany({
        where: { AND: [escopoLead(ctx), { id: { in: ids } }] },
        select: { id: true, pessoa: { select: { nome: true } } },
      });
      const nomes = new Map(leadsInfo.map((l) => [l.id, l.pessoa.nome]));
      let atualizados = 0;
      const falhas: FalhaAcaoMassa[] = [];

      for (const leadId of ids) {
        try {
          const r = await mover(ctx, "Lead", leadId, dados.valor);
          if (r.mudou) atualizados++;
        } catch (e) {
          falhas.push({
            id: leadId,
            nome: nomes.get(leadId),
            motivo: e instanceof Error ? e.message : "Não foi possível mover este lead.",
          });
        }
      }
      revalidatePath(PAINEIS[perfil].rota, "layout");
      return { atualizados, falhas };
    }

    if (dados.acao === "CORRETOR") {
      const leadsInfo = await prisma.lead.findMany({
        where: { AND: [escopoLead(ctx), { id: { in: ids } }] },
        select: { id: true, pessoa: { select: { nome: true } } },
      });
      const nomes = new Map(leadsInfo.map((l) => [l.id, l.pessoa.nome]));
      let atualizados = 0;
      const falhas: FalhaAcaoMassa[] = [];

      for (const leadId of ids) {
        try {
          await transferirLead(ctx, leadId, dados.valor);
          atualizados++;
        } catch (e) {
          falhas.push({
            id: leadId,
            nome: nomes.get(leadId),
            motivo: e instanceof Error ? e.message : "Não foi possível transferir este lead.",
          });
        }
      }
      revalidatePath(PAINEIS[perfil].rota, "layout");
      return { atualizados, falhas };
    }

    // ETIQUETA
    const tag = dados.valor.trim().slice(0, 32);
    if (!tag) throw new ErroNegocio("Informe a etiqueta.");
    const leads = await prisma.lead.findMany({
      where: { AND: [escopoLead(ctx), { id: { in: ids } }] },
      select: { id: true, tags: true, pessoa: { select: { nome: true } }, situacao: { select: { nome: true, finaliza: true, cancela: true } } },
    });
    const falhas: FalhaAcaoMassa[] = [];
    const alteraveis = leads.filter((l) => {
      if (ctx.perfil === "CORRETOR" && !ctx.superAdmin && ehEtapaBloqueadaParaCorretor(l.situacao)) {
        falhas.push({ id: l.id, nome: l.pessoa.nome, motivo: mensagemBloqueioCorretor(l.situacao.nome, "mexer") });
        return false;
      }
      return true;
    });
    if (alteraveis.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const l of alteraveis) {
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
    return { atualizados: alteraveis.length, falhas };
  });
}
