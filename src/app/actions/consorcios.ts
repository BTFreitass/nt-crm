"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { dataHoraSP } from "@/lib/datas";
import { exigirPercentual, exigirValorMonetario } from "@/lib/numero";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { STATUS_CONSORCIO } from "@/modules/consorcios/calculadora-consorcio";
import { escopoConsorcio, exigirPerfilConsorcio, validarStatusConsorcio } from "@/modules/consorcios/consorcios.policy";

const STATUS_VALIDOS = new Set<string>(STATUS_CONSORCIO.map((s) => s.codigo));

const inteiro = (v: string | number, padrao: number) => {
  const n = typeof v === "number" ? v : Number(String(v).trim());
  return Number.isFinite(n) ? Math.round(n) : padrao;
};

export async function criarCotaConsorcioAction(
  perfil: Perfil,
  dados: {
    clienteNome: string;
    clienteTelefone?: string;
    administradora: string;
    grupo?: string;
    cota?: string;
    valorCarta: number | string;
    embutidoPct: number | string;
    taxaAdmPct: number | string;
    taxaAdesaoPct: number | string;
    modoAdesao: string;
    fundoReservaPct: number | string;
    seguroMensalPct: number | string;
    reducaoParcelaPct: number | string;
    assembleiasRealizadas: number | string;
    prazoRestante: number | string;
    mesContemplacaoSimulado: number | string;
    lanceLivreProprio: number | string;
    valorParcela: number | string;
    dataAssembleia?: string;
    status?: string;
    observacoes?: string;
  },
): Promise<Resultado<string>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilConsorcio(ctx.perfil);
    const clienteNome = dados.clienteNome.trim();
    const valorCarta = exigirValorMonetario(dados.valorCarta, "valor da carta de crédito");
    if (clienteNome.length < 2) throw new ErroNegocio("Informe o nome do cliente.");
    if (valorCarta <= 0) throw new ErroNegocio("Informe o valor da carta de crédito.");

    const dataAss = dados.dataAssembleia?.trim() ? dataHoraSP(dados.dataAssembleia.trim(), "10:00") : null;

    const criada = await prisma.consorcioCota.create({
      data: {
        empresaId: ctx.empresaId,
        corretorId: ctx.usuarioId,
        clienteNome,
        clienteTelefone: dados.clienteTelefone?.trim() || null,
        administradora: dados.administradora.trim() || "Embracon",
        grupo: dados.grupo?.trim() || null,
        cota: dados.cota?.trim() || null,
        valorCarta,
        embutidoPct: exigirPercentual(dados.embutidoPct, "percentual embutido", { permitirVazioComo: 0 }),
        taxaAdmPct: exigirPercentual(dados.taxaAdmPct, "taxa de administração", { permitirVazioComo: 0 }),
        taxaAdesaoPct: exigirPercentual(dados.taxaAdesaoPct, "taxa de adesão", { permitirVazioComo: 0 }),
        modoAdesao: dados.modoAdesao || "PRIMEIRA",
        fundoReservaPct: exigirPercentual(dados.fundoReservaPct, "fundo de reserva", { permitirVazioComo: 0 }),
        seguroMensalPct: exigirPercentual(dados.seguroMensalPct, "seguro mensal", { permitirVazioComo: 0 }),
        reducaoParcelaPct: exigirPercentual(dados.reducaoParcelaPct, "redução da parcela", { permitirVazioComo: 0 }),
        assembleiasRealizadas: Math.max(0, inteiro(dados.assembleiasRealizadas, 0)),
        prazoRestante: Math.max(1, inteiro(dados.prazoRestante, 120)),
        mesContemplacaoSimulado: Math.max(1, inteiro(dados.mesContemplacaoSimulado, 6)),
        lanceLivreProprio: Math.max(0, exigirValorMonetario(dados.lanceLivreProprio, "lance livre próprio", { permitirVazioComo: 0 })),
        valorParcela: Math.max(0, exigirValorMonetario(dados.valorParcela, "valor da parcela", { permitirVazioComo: 0 })),
        dataAssembleia: dataAss && !Number.isNaN(dataAss.getTime()) ? dataAss : null,
        status: dados.status && STATUS_VALIDOS.has(dados.status) ? dados.status : "SIMULACAO",
        observacoes: dados.observacoes?.trim() || null,
      },
    });

    revalidatePath(PAINEIS[perfil].rota, "layout");
    return criada.id;
  });
}

export async function atualizarStatusConsorcioAction(
  perfil: Perfil,
  id: string,
  status: string,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilConsorcio(ctx.perfil);
    validarStatusConsorcio(status);
    const cota = await prisma.consorcioCota.findFirst({ where: { AND: [escopoConsorcio(ctx), { id }] } });
    if (!cota) throw new ErroNegocio("Cota de consórcio não encontrada.");
    await prisma.$transaction(async (tx) => {
      await tx.consorcioCota.update({ where: { id: cota.id }, data: { status } });
      await registrarHistorico(tx, ctx, "ConsorcioCota", cota.id, "status", cota.status, status);
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function registrarLanceConsorcioAction(
  perfil: Perfil,
  id: string,
  lanceLivreProprio: number,
  dataAssembleia?: string,
): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilConsorcio(ctx.perfil);
    const cota = await prisma.consorcioCota.findFirst({ where: { AND: [escopoConsorcio(ctx), { id }] } });
    if (!cota) throw new ErroNegocio("Cota de consórcio não encontrada.");
    const dataAss = dataAssembleia?.trim() ? dataHoraSP(dataAssembleia.trim(), "10:00") : cota.dataAssembleia;
    const lance = Number.isFinite(lanceLivreProprio) ? Math.max(0, lanceLivreProprio) : 0;
    await prisma.$transaction(async (tx) => {
      await tx.consorcioCota.update({
        where: { id: cota.id },
        data: {
          lanceLivreProprio: lance,
          dataAssembleia: dataAss && !Number.isNaN(dataAss.getTime()) ? dataAss : null,
        },
      });
      await registrarHistorico(tx, ctx, "ConsorcioCota", cota.id, "lanceLivreProprio", String(cota.lanceLivreProprio), String(lance));
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}

export async function excluirCotaConsorcioAction(perfil: Perfil, id: string): Promise<Resultado<undefined>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    exigirPerfilConsorcio(ctx.perfil);
    const cota = await prisma.consorcioCota.findFirst({ where: { AND: [escopoConsorcio(ctx), { id }] } });
    if (!cota) throw new ErroNegocio("Cota de consórcio não encontrada.");
    await prisma.$transaction(async (tx) => {
      await tx.consorcioCota.delete({ where: { id: cota.id } });
      await registrarHistorico(tx, ctx, "ConsorcioCota", cota.id, "excluida", `${cota.clienteNome} · ${cota.administradora}`, null);
    });
    revalidatePath(PAINEIS[perfil].rota, "layout");
    return undefined;
  });
}
