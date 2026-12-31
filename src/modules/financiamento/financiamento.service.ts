import crypto from "crypto";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import {
  calcularSimulacaoMcmv,
  validarPlanoEntradaMcmv,
  type EntradaSimulacaoMcmv,
  type PlanoEntradaMcmv,
} from "./motor-mcmv";

export type SimulacaoFinanciamentoResumo = {
  id: string;
  tokenPublico: string;
  clienteNome: string;
  clienteTelefone: string | null;
  empreendimentoNome: string | null;
  valorImovel: number;
  rendaFamiliar: number;
  entrada: number;
  fgts: number;
  subsidio: number;
  valorFinanciado: number;
  prazoMeses: number;
  taxaJurosAa: number;
  faixaMcmv: string;
  primeiraParcelaSac: number;
  parcelaPrice: number;
  planoEntrada: PlanoEntradaMcmv | null;
  visualizacoes: number;
  ultimaVisualizacaoEm: string | null;
  criadoEm: string;
};

type RegistroVisualizacao = {
  em: string;
  dispositivo?: string;
};

function lerPlanoEntrada(raw: unknown): PlanoEntradaMcmv | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Partial<PlanoEntradaMcmv>;
  if (typeof o.sinal !== "number" || typeof o.qtdMensais !== "number" || typeof o.valorMensal !== "number") return null;
  return {
    sinal: o.sinal,
    qtdMensais: o.qtdMensais,
    valorMensal: o.valorMensal,
    qtdIntermediarias: typeof o.qtdIntermediarias === "number" ? o.qtdIntermediarias : 0,
    valorIntermediaria: typeof o.valorIntermediaria === "number" ? o.valorIntermediaria : 0,
    chaves: typeof o.chaves === "number" ? o.chaves : 0,
  };
}

function serializar(row: {
  id: string;
  tokenPublico: string;
  clienteNome: string;
  clienteTelefone: string | null;
  empreendimentoNome: string | null;
  valorImovel: Prisma.Decimal;
  rendaFamiliar: Prisma.Decimal;
  entrada: Prisma.Decimal;
  fgts: Prisma.Decimal;
  subsidio: Prisma.Decimal;
  valorFinanciado: Prisma.Decimal;
  prazoMeses: number;
  taxaJurosAa: Prisma.Decimal;
  faixaMcmv: string;
  primeiraParcelaSac: Prisma.Decimal;
  parcelaPrice: Prisma.Decimal;
  planoEntrada?: Prisma.JsonValue | null;
  visualizacoes: number;
  ultimaVisualizacaoEm: Date | null;
  criadoEm: Date;
}): SimulacaoFinanciamentoResumo {
  return {
    id: row.id,
    tokenPublico: row.tokenPublico,
    clienteNome: row.clienteNome,
    clienteTelefone: row.clienteTelefone,
    empreendimentoNome: row.empreendimentoNome,
    valorImovel: Number(row.valorImovel),
    rendaFamiliar: Number(row.rendaFamiliar),
    entrada: Number(row.entrada),
    fgts: Number(row.fgts),
    subsidio: Number(row.subsidio),
    valorFinanciado: Number(row.valorFinanciado),
    prazoMeses: row.prazoMeses,
    taxaJurosAa: Number(row.taxaJurosAa),
    faixaMcmv: row.faixaMcmv,
    primeiraParcelaSac: Number(row.primeiraParcelaSac),
    parcelaPrice: Number(row.parcelaPrice),
    planoEntrada: lerPlanoEntrada(row.planoEntrada),
    visualizacoes: row.visualizacoes,
    ultimaVisualizacaoEm: row.ultimaVisualizacaoEm ? row.ultimaVisualizacaoEm.toISOString() : null,
    criadoEm: row.criadoEm.toISOString(),
  };
}

export async function criarSimulacaoFinanciamento(params: {
  empresaId: string;
  corretorId: string;
  leadId?: string | null;
  preCadastroId?: string | null;
  clienteNome: string;
  clienteTelefone?: string | null;
  empreendimentoNome?: string | null;
  entradaCalculo: EntradaSimulacaoMcmv;
  planoEntrada?: PlanoEntradaMcmv | null;
}): Promise<SimulacaoFinanciamentoResumo> {
  const res = calcularSimulacaoMcmv(params.entradaCalculo);
  const planoValidado = validarPlanoEntradaMcmv(res.entrada, params.planoEntrada);
  const tokenPublico = crypto.randomBytes(12).toString("hex");

  const criado = await prisma.simulacaoFinanciamento.create({
    data: {
      empresaId: params.empresaId,
      corretorId: params.corretorId,
      leadId: params.leadId ?? null,
      preCadastroId: params.preCadastroId ?? null,
      tokenPublico,
      clienteNome: params.clienteNome.trim() || "Cliente",
      clienteTelefone: params.clienteTelefone?.trim() || null,
      empreendimentoNome: params.empreendimentoNome?.trim() || null,
      valorImovel: params.entradaCalculo.valorImovel,
      rendaFamiliar: params.entradaCalculo.rendaFamiliar,
      entrada: res.entrada,
      fgts: res.fgts,
      subsidio: res.subsidio,
      valorFinanciado: res.valorFinanciado,
      prazoMeses: res.prazoMeses,
      taxaJurosAa: res.taxaJurosAa,
      faixaMcmv: res.faixaMcmv,
      primeiraParcelaSac: res.primeiraParcelaSac,
      parcelaPrice: res.parcelaPrice,
      planoEntrada: planoValidado ? (planoValidado as unknown as Prisma.InputJsonValue) : undefined,
      expiraEm: new Date(Date.now() + 30 * 86_400_000),
    },
  });

  return serializar(criado);
}

export async function listarSimulacoesFinanciamento(params: {
  empresaId: string;
  corretorId?: string;
  leadId?: string | null;
  preCadastroId?: string | null;
}): Promise<SimulacaoFinanciamentoResumo[]> {
  const filtros: Prisma.SimulacaoFinanciamentoWhereInput[] = [];
  if (params.preCadastroId) filtros.push({ preCadastroId: params.preCadastroId });
  if (params.leadId) filtros.push({ leadId: params.leadId });

  const linhas = await prisma.simulacaoFinanciamento.findMany({
    where: {
      empresaId: params.empresaId,
      ...(params.corretorId ? { corretorId: params.corretorId } : {}),
      ...(filtros.length > 0 ? { OR: filtros } : {}),
    },
    orderBy: { criadoEm: "desc" },
    take: 10,
  });

  return linhas.map(serializar);
}

export async function obterERegistrarAberturaPublica(token: string, dispositivo?: string) {
  const sim = await prisma.simulacaoFinanciamento.findUnique({
    where: { tokenPublico: token },
    include: {
      empresa: { select: { nome: true, corPrimaria: true, logoUrl: true } },
      corretor: { select: { id: true, nome: true, telefone: true } },
    },
  });
  if (!sim) return null;

  const agora = new Date();
  // Etapa 8.5: bloqueia links revogados ou expirados (links antigos com expiraEm=null seguem válidos até corte definido pelo gestor)
  if (sim.revogadoEm || (sim.expiraEm && sim.expiraEm < agora)) return null;
  const historicoAtual = Array.isArray(sim.historicoVisualizacoes)
    ? (sim.historicoVisualizacoes as RegistroVisualizacao[])
    : [];
  const novoHistorico: RegistroVisualizacao[] = [
    { em: agora.toISOString(), dispositivo: dispositivo?.slice(0, 120) },
    ...historicoAtual.slice(0, 29),
  ];

  // Evita flood de notificações se o cliente recarregar em menos de 3 minutos
  const ultima = sim.ultimaVisualizacaoEm ? sim.ultimaVisualizacaoEm.getTime() : 0;
  const deveNotificar = agora.getTime() - ultima > 3 * 60 * 1000;

  await prisma.simulacaoFinanciamento.update({
    where: { id: sim.id },
    data: {
      visualizacoes: { increment: 1 },
      ultimaVisualizacaoEm: agora,
      historicoVisualizacoes: novoHistorico as unknown as Prisma.InputJsonValue,
    },
  });

  if (deveNotificar) {
    const linkDestino = sim.preCadastroId
      ? `/corretor/pre-cadastros/${sim.preCadastroId}`
      : sim.leadId
        ? `/corretor/leads/${sim.leadId}`
        : "/corretor";
    await notificar(prisma, {
      empresaId: sim.empresaId,
      usuarioId: sim.corretorId,
      titulo: `👀 ${sim.clienteNome} abriu a simulação Caixa!`,
      texto: `O cliente visualizou a proposta ${sim.faixaMcmv} (${sim.empreendimentoNome ?? "Financiamento"}). Aproveite para chamar no WhatsApp agora!`,
      link: linkDestino,
    }).catch(() => null);
  }

  const s = serializar(sim);
  const pctRendaMenor =
    s.rendaFamiliar > 0
      ? Math.min(
          (s.primeiraParcelaSac / s.rendaFamiliar) * 100,
          (s.parcelaPrice / s.rendaFamiliar) * 100,
        )
      : null;

  // Etapa 8.5: não expõe rendaFamiliar nem telefone do cliente na resposta pública
  return {
    id: s.id,
    tokenPublico: s.tokenPublico,
    clienteNome: s.clienteNome,
    empreendimentoNome: s.empreendimentoNome,
    valorImovel: s.valorImovel,
    entrada: s.entrada,
    fgts: s.fgts,
    subsidio: s.subsidio,
    valorFinanciado: s.valorFinanciado,
    prazoMeses: s.prazoMeses,
    taxaJurosAa: s.taxaJurosAa,
    faixaMcmv: s.faixaMcmv,
    primeiraParcelaSac: s.primeiraParcelaSac,
    parcelaPrice: s.parcelaPrice,
    planoEntrada: s.planoEntrada,
    comprometimentoRendaPct: pctRendaMenor !== null ? Number(pctRendaMenor.toFixed(1)) : null,
    criadoEm: s.criadoEm,
    visualizacoes: sim.visualizacoes + 1,
    ultimaVisualizacaoEm: agora.toISOString(),
    empresaNome: sim.empresa.nome,
    empresaCor: sim.empresa.corPrimaria,
    corretorNome: sim.corretor.nome,
    corretorTelefone: sim.corretor.telefone,
  };
}
