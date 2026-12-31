"use server";

import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { escopoLead, escopoPreCadastro } from "@/lib/scope";
import {
  criarSimulacaoFinanciamento,
  listarSimulacoesFinanciamento,
  type SimulacaoFinanciamentoResumo,
} from "@/modules/financiamento/financiamento.service";
import type { EntradaSimulacaoMcmv, PlanoEntradaMcmv } from "@/modules/financiamento/motor-mcmv";

type Res<T> = { ok: true; data: T } | { ok: false; erro: string };

export async function criarSimulacaoFinanciamentoAction(
  perfil: Perfil,
  dados: {
    leadId?: string | null;
    preCadastroId?: string | null;
    clienteNome: string;
    clienteTelefone?: string | null;
    empreendimentoNome?: string | null;
    entradaCalculo: EntradaSimulacaoMcmv;
    planoEntrada?: PlanoEntradaMcmv | null;
  },
): Promise<Res<SimulacaoFinanciamentoResumo>> {
  try {
    const sessao = await exigirContexto(perfil);
    if (!dados.entradaCalculo.valorImovel || dados.entradaCalculo.valorImovel <= 0) {
      return { ok: false, erro: "Informe o valor do imóvel para salvar a simulação." };
    }
    if (dados.leadId) {
      const lead = await prisma.lead.findFirst({
        where: { AND: [escopoLead(sessao), { id: dados.leadId }] },
        select: { id: true },
      });
      if (!lead) return { ok: false, erro: "Lead não encontrado ou sem permissão." };
    }
    if (dados.preCadastroId) {
      const pc = await prisma.preCadastro.findFirst({
        where: { AND: [escopoPreCadastro(sessao), { id: dados.preCadastroId }] },
        select: { id: true },
      });
      if (!pc) return { ok: false, erro: "Pré-cadastro não encontrado ou sem permissão." };
    }
    const criado = await criarSimulacaoFinanciamento({
      empresaId: sessao.empresaId,
      corretorId: sessao.usuarioId,
      leadId: dados.leadId,
      preCadastroId: dados.preCadastroId,
      clienteNome: dados.clienteNome,
      clienteTelefone: dados.clienteTelefone,
      empreendimentoNome: dados.empreendimentoNome,
      entradaCalculo: dados.entradaCalculo,
      planoEntrada: dados.planoEntrada ?? null,
    });
    return { ok: true, data: criado };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Erro ao salvar simulação." };
  }
}

export async function listarSimulacoesFinanciamentoAction(
  perfil: Perfil,
  filtros: { leadId?: string | null; preCadastroId?: string | null },
): Promise<Res<SimulacaoFinanciamentoResumo[]>> {
  try {
    const sessao = await exigirContexto(perfil);
    if (filtros.leadId) {
      const lead = await prisma.lead.findFirst({
        where: { AND: [escopoLead(sessao), { id: filtros.leadId }] },
        select: { id: true },
      });
      if (!lead) return { ok: false, erro: "Lead não encontrado ou sem permissão." };
    }
    if (filtros.preCadastroId) {
      const pc = await prisma.preCadastro.findFirst({
        where: { AND: [escopoPreCadastro(sessao), { id: filtros.preCadastroId }] },
        select: { id: true },
      });
      if (!pc) return { ok: false, erro: "Pré-cadastro não encontrado ou sem permissão." };
    }
    const semFiltroEntidade = !filtros.leadId && !filtros.preCadastroId;
    const podeVerTodas =
      sessao.perfil === "GESTOR" ||
      (sessao.perfil === "COORDENADOR" && !sessao.imobiliariaId) ||
      Boolean(sessao.superAdmin);
    const lista = await listarSimulacoesFinanciamento({
      empresaId: sessao.empresaId,
      corretorId: semFiltroEntidade && !podeVerTodas ? sessao.usuarioId : undefined,
      leadId: filtros.leadId,
      preCadastroId: filtros.preCadastroId,
    });
    return { ok: true, data: lista };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Erro ao carregar simulações." };
  }
}
