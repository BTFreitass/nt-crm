"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { inicioDoDia } from "@/lib/datas";
import { exigirPercentual, exigirValorMonetario } from "@/lib/numero";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { registrarHistorico } from "@/modules/historico/historico.service";
import {
  escopoLocacaoResolvido,
  exigirPerfilLocacao,
  validarPercentualReajuste,
  validarStatusLocacao,
} from "@/modules/locacoes/locacoes.policy";

export async function criarLocacaoAction(
  perfil: Perfil,
  dados: {
    imovelReferencia: string;
    proprietarioNome: string;
    inquilinoNome: string;
    inquilinoTelefone?: string;
    valorAluguel: string;
    taxaAdmPercentual: string;
    diaVencimento: string;
    indiceReajuste: string;
    inicioVigencia: string;
    fimVigencia: string;
    observacoes?: string;
  },
): Promise<Resultado<string>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilLocacao(ctx.perfil);
    const aluguel = exigirValorMonetario(dados.valorAluguel, "valor do aluguel");
    if (!dados.imovelReferencia.trim() || !dados.proprietarioNome.trim() || !dados.inquilinoNome.trim() || aluguel <= 0) {
      throw new ErroNegocio("Preencha imóvel, proprietário, inquilino e valor do aluguel.");
    }
    const taxaBruta = exigirPercentual(dados.taxaAdmPercentual, "taxa de administração", { permitirVazioComo: 0 });
    const taxa = Math.min(50, Math.max(0, taxaBruta));
    const diaNum = Number(String(dados.diaVencimento ?? "").trim());
    const dia = Math.min(28, Math.max(1, Number.isFinite(diaNum) && diaNum > 0 ? Math.round(diaNum) : 10));
    const inicio = inicioDoDia(dados.inicioVigencia);
    const fim = inicioDoDia(dados.fimVigencia);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) {
      throw new ErroNegocio("Informe datas válidas de início e fim da vigência.");
    }
    if (fim <= inicio) throw new ErroNegocio("O fim da vigência precisa ser depois do início.");

    const criado = await prisma.$transaction(async (tx) => {
      const c = await tx.contratoLocacao.create({
        data: {
          empresaId: ctx.empresaId,
          corretorId: ctx.usuarioId,
          imovelReferencia: dados.imovelReferencia.trim(),
          proprietarioNome: dados.proprietarioNome.trim(),
          inquilinoNome: dados.inquilinoNome.trim(),
          inquilinoTelefone: dados.inquilinoTelefone?.trim() || null,
          valorAluguel: aluguel,
          taxaAdmPercentual: taxa,
          diaVencimento: dia,
          indiceReajuste: dados.indiceReajuste || "IGP-M",
          inicioVigencia: inicio,
          fimVigencia: fim,
          observacoes: dados.observacoes?.trim() || null,
        },
      });
      await registrarHistorico(tx, ctx, "ContratoLocacao", c.id, "criado", null, `${c.imovelReferencia} · ${c.inquilinoNome}`);
      return c;
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return criado.id;
  });
}

export async function aplicarReajusteLocacaoAction(
  perfil: Perfil,
  id: string,
  percentual: number,
): Promise<Resultado<number>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilLocacao(ctx.perfil, "reajustar");
    validarPercentualReajuste(percentual);
    const escopo = await escopoLocacaoResolvido(ctx, prisma);
    const contrato = await prisma.contratoLocacao.findFirst({ where: { AND: [escopo, { id }] } });
    if (!contrato) throw new ErroNegocio("Contrato de locação não encontrado.");
    const novoValor = Number((Number(contrato.valorAluguel) * (1 + percentual / 100)).toFixed(2));
    await prisma.$transaction(async (tx) => {
      await tx.contratoLocacao.update({ where: { id: contrato.id }, data: { valorAluguel: novoValor } });
      await registrarHistorico(
        tx,
        ctx,
        "ContratoLocacao",
        contrato.id,
        `valorAluguel (reajuste ${percentual}%)`,
        String(contrato.valorAluguel),
        String(novoValor),
      );
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return novoValor;
  });
}

export async function atualizarStatusLocacaoAction(
  perfil: Perfil,
  id: string,
  campo: "vistoriaEntrada" | "vistoriaSaida" | "status",
  valor: string,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilLocacao(ctx.perfil);
    validarStatusLocacao(campo, valor);
    const escopo = await escopoLocacaoResolvido(ctx, prisma);
    const contrato = await prisma.contratoLocacao.findFirst({ where: { AND: [escopo, { id }] } });
    if (!contrato) throw new ErroNegocio("Contrato de locação não encontrado.");
    await prisma.$transaction(async (tx) => {
      await tx.contratoLocacao.update({ where: { id: contrato.id }, data: { [campo]: valor } });
      await registrarHistorico(tx, ctx, "ContratoLocacao", contrato.id, campo, contrato[campo], valor);
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}
