"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { parsePercentual, parseValorMonetario } from "@/lib/numero";
import {
  baixarLancamentoFinanceiro,
  criarLancamentoFinanceiro,
  criarSeguro,
  criarTreinamento,
  devolverChave,
  registrarRetiradaChave,
  salvarIndice,
} from "@/modules/operacional/operacional.service";

export async function retirarChaveAction(perfil: Perfil, fd: FormData) {
  const ctx = await exigirContexto(perfil);
  const res = await registrarRetiradaChave(ctx, {
    codigoChave: String(fd.get("codigoChave") ?? ""),
    imovelTitulo: String(fd.get("imovelTitulo") ?? ""),
    responsavelNome: String(fd.get("responsavelNome") ?? ""),
    finalidade: String(fd.get("finalidade") ?? "Visita"),
    previsaoDevolucao: String(fd.get("previsaoDevolucao") ?? "") || undefined,
    observacoes: String(fd.get("observacoes") ?? "") || undefined,
  });
  if (res.ok) {
    revalidatePath("/gestor/chaves");
    revalidatePath("/corretor/chaves");
  }
  return res;
}

export async function devolverChaveAction(perfil: Perfil, id: string) {
  const ctx = await exigirContexto(perfil);
  const res = await devolverChave(ctx, id);
  if (res.ok) {
    revalidatePath("/gestor/chaves");
    revalidatePath("/corretor/chaves");
  }
  return res;
}

export async function criarLancamentoAction(fd: FormData) {
  const ctx = await exigirContexto("GESTOR");
  const valor = parseValorMonetario(String(fd.get("valor") ?? ""));
  if (!Number.isFinite(valor)) return { ok: false as const, erro: "Valor inválido. Use formato 1.500,50 ou 1500.50." };
  const res = await criarLancamentoFinanceiro(ctx, {
    tipo: String(fd.get("tipo") ?? "DESPESA") as "RECEITA" | "DESPESA",
    categoria: String(fd.get("categoria") ?? ""),
    descricao: String(fd.get("descricao") ?? ""),
    valor,
    vencimento: String(fd.get("vencimento") ?? ""),
    contaBancaria: String(fd.get("contaBancaria") ?? "") || undefined,
  });
  if (res.ok) revalidatePath("/gestor/financeiro");
  return res;
}

export async function baixarLancamentoAction(id: string) {
  const ctx = await exigirContexto("GESTOR");
  const res = await baixarLancamentoFinanceiro(ctx, id);
  if (res.ok) revalidatePath("/gestor/financeiro");
  return res;
}

export async function salvarIndiceAction(fd: FormData) {
  const ctx = await exigirContexto("GESTOR");
  const percentual = parsePercentual(String(fd.get("percentual") ?? ""));
  if (!Number.isFinite(percentual)) return { ok: false as const, erro: "Percentual inválido." };
  const res = await salvarIndice(ctx, {
    sigla: String(fd.get("sigla") ?? "INCC") as "INCC" | "IPCA" | "IGPM",
    competencia: String(fd.get("competencia") ?? ""),
    percentual,
  });
  if (res.ok) revalidatePath("/gestor/indices");
  return res;
}

export async function criarSeguroAction(fd: FormData) {
  const ctx = await exigirContexto("GESTOR");
  const valorPremio = parseValorMonetario(String(fd.get("valorPremio") ?? ""));
  if (!Number.isFinite(valorPremio)) return { ok: false as const, erro: "Valor do prêmio inválido. Use formato 1.500,50 ou 1500.50." };
  const res = await criarSeguro(ctx, {
    tipo: String(fd.get("tipo") ?? "FIANCA") as "FIANCA" | "INCENDIO" | "HABITACIONAL",
    seguradora: String(fd.get("seguradora") ?? ""),
    apolice: String(fd.get("apolice") ?? "") || undefined,
    clienteNome: String(fd.get("clienteNome") ?? ""),
    imovelReferencia: String(fd.get("imovelReferencia") ?? ""),
    valorPremio,
    vigenciaInicio: String(fd.get("vigenciaInicio") ?? ""),
    vigenciaFim: String(fd.get("vigenciaFim") ?? ""),
    status: String(fd.get("status") ?? "ATIVO") as "COTACAO" | "ATIVO" | "RENOVAR" | "CANCELADO",
  });
  if (res.ok) revalidatePath("/gestor/seguros");
  return res;
}

export async function criarTreinamentoAction(fd: FormData) {
  const ctx = await exigirContexto("GESTOR");
  const res = await criarTreinamento(ctx, {
    titulo: String(fd.get("titulo") ?? ""),
    categoria: String(fd.get("categoria") ?? ""),
    urlVideo: String(fd.get("urlVideo") ?? ""),
    duracao: String(fd.get("duracao") ?? "") || undefined,
    descricao: String(fd.get("descricao") ?? "") || undefined,
  });
  if (res.ok) {
    revalidatePath("/gestor/treinamentos");
    revalidatePath("/corretor/treinamentos");
  }
  return res;
}
