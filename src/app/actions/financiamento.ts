"use server";

import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import {
  criarSimulacaoFinanciamento,
  listarSimulacoesFinanciamento,
  type SimulacaoFinanciamentoResumo,
} from "@/modules/financiamento/financiamento.service";
import type { EntradaSimulacaoMcmv } from "@/modules/financiamento/motor-mcmv";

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
  },
): Promise<Res<SimulacaoFinanciamentoResumo>> {
  try {
    const sessao = await exigirContexto(perfil);
    if (!dados.entradaCalculo.valorImovel || dados.entradaCalculo.valorImovel <= 0) {
      return { ok: false, erro: "Informe o valor do imóvel para salvar a simulação." };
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
    const lista = await listarSimulacoesFinanciamento({
      empresaId: sessao.empresaId,
      leadId: filtros.leadId,
      preCadastroId: filtros.preCadastroId,
    });
    return { ok: true, data: lista };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "Erro ao carregar simulações." };
  }
}
