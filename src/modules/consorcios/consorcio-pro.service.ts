import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { diaSP } from "@/lib/datas";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { exigirGestaoConsorcio } from "./consorcios.policy";
import { calcularSimulacaoPro, normalizarParametrosPro, type ParametrosSimulacaoPro } from "./motor-pro";

function escopoSimulacao(ctx: Contexto): Prisma.SimulacaoConsorcioWhereInput {
  if (ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || ctx.perfil === "IMOBILIARIA" || ctx.superAdmin) {
    return { empresaId: ctx.empresaId };
  }
  return { empresaId: ctx.empresaId, corretorId: ctx.usuarioId };
}

function escopoComissaoConsorcio(ctx: Contexto): Prisma.ComissaoConsorcioWhereInput {
  if (ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || ctx.perfil === "IMOBILIARIA" || ctx.superAdmin) {
    return { empresaId: ctx.empresaId };
  }
  return { empresaId: ctx.empresaId, corretorId: ctx.usuarioId };
}

export async function listarSimulacoesConsorcio(ctx: Contexto) {
  exigirGestaoConsorcio(ctx);
  const itens = await prisma.simulacaoConsorcio.findMany({
    where: escopoSimulacao(ctx),
    include: { corretor: { select: { id: true, nome: true } } },
    orderBy: { atualizadoEm: "desc" },
    take: 250,
  });

  return itens.map((s) => ({
    id: s.id,
    tokenPublico: s.tokenPublico,
    nome: s.nome,
    clienteNome: s.clienteNome,
    clienteTelefone: s.clienteTelefone,
    clienteEmail: s.clienteEmail,
    leadId: s.leadId,
    modo: s.modo,
    tipoBem: s.tipoBem,
    administradora: s.administradora,
    valorCredito: Number(s.valorCredito),
    qtdCotas: s.qtdCotas,
    prazoMeses: s.prazoMeses,
    parcelaInicial: Number(s.parcelaInicial),
    parcelaPosContemplacao: Number(s.parcelaPosContemplacao),
    creditoLiquido: Number(s.creditoLiquido),
    status: s.status,
    parametros: normalizarParametrosPro(s.parametros),
    visualizacoes: s.visualizacoes,
    ultimaVisualizacaoEm: s.ultimaVisualizacaoEm?.toISOString() ?? null,
    historicoVisualizacoes: Array.isArray(s.historicoVisualizacoes)
      ? (s.historicoVisualizacoes as Array<{ em: string }>)
      : [],
    tempoPorSlide:
      s.tempoPorSlide && typeof s.tempoPorSlide === "object" && !Array.isArray(s.tempoPorSlide)
        ? (s.tempoPorSlide as Record<string, number>)
        : {},
    corretorId: s.corretorId,
    corretorNome: s.corretor.nome,
    criadoEm: s.criadoEm.toISOString(),
    atualizadoEm: s.atualizadoEm.toISOString(),
  }));
}

export async function obterSimulacaoConsorcio(ctx: Contexto, id: string) {
  exigirGestaoConsorcio(ctx);
  const s = await prisma.simulacaoConsorcio.findFirst({
    where: { AND: [escopoSimulacao(ctx), { id }] },
    include: { corretor: { select: { id: true, nome: true } } },
  });
  if (!s) return null;
  return {
    id: s.id,
    tokenPublico: s.tokenPublico,
    nome: s.nome,
    clienteNome: s.clienteNome,
    clienteTelefone: s.clienteTelefone,
    clienteEmail: s.clienteEmail,
    leadId: s.leadId,
    modo: s.modo,
    tipoBem: s.tipoBem,
    administradora: s.administradora,
    valorCredito: Number(s.valorCredito),
    qtdCotas: s.qtdCotas,
    prazoMeses: s.prazoMeses,
    parcelaInicial: Number(s.parcelaInicial),
    parcelaPosContemplacao: Number(s.parcelaPosContemplacao),
    creditoLiquido: Number(s.creditoLiquido),
    status: s.status,
    parametros: normalizarParametrosPro(s.parametros),
    visualizacoes: s.visualizacoes,
    ultimaVisualizacaoEm: s.ultimaVisualizacaoEm?.toISOString() ?? null,
    corretorId: s.corretorId,
    corretorNome: s.corretor.nome,
  };
}

export async function salvarSimulacaoConsorcio(
  ctx: Contexto,
  dados: {
    id?: string | null;
    nome: string;
    clienteNome: string;
    clienteTelefone?: string | null;
    clienteEmail?: string | null;
    leadId?: string | null;
    status?: string;
    parametros: ParametrosSimulacaoPro;
  },
) {
  exigirGestaoConsorcio(ctx);
  const nome = dados.nome.trim();
  const clienteNome = dados.clienteNome.trim();
  if (nome.length < 2) throw new ErroNegocio("Informe o nome da simulação.");
  if (clienteNome.length < 2) throw new ErroNegocio("Informe o nome do cliente.");

  const p = normalizarParametrosPro(dados.parametros);
  const calc = calcularSimulacaoPro(p);
  const statusValido = ["RASCUNHO", "EM_ANALISE", "APROVADA", "REJEITADA", "VENDIDA"].includes(dados.status ?? "")
    ? dados.status!
    : "EM_ANALISE";

  const payload = {
    nome,
    clienteNome,
    clienteTelefone: dados.clienteTelefone?.trim() || null,
    clienteEmail: dados.clienteEmail?.trim() || null,
    leadId: dados.leadId || null,
    modo: p.modo,
    tipoBem: p.tipoBem,
    administradora: p.administradora,
    valorCredito: calc.creditoTotal,
    qtdCotas: Math.max(1, Math.round(p.qtdCotas || 1)),
    prazoMeses: calc.prazoEfetivo,
    parcelaInicial: calc.parcelaInicial,
    parcelaPosContemplacao: calc.parcelaPosContemplacao,
    creditoLiquido: calc.creditoLiquido,
    status: statusValido,
    parametros: p as unknown as Prisma.InputJsonValue,
  };

  if (dados.id) {
    const existente = await prisma.simulacaoConsorcio.findFirst({
      where: { AND: [escopoSimulacao(ctx), { id: dados.id }] },
      select: { id: true, tokenPublico: true },
    });
    if (!existente) throw new ErroNegocio("Simulação não encontrada ou sem permissão.");
    await prisma.simulacaoConsorcio.update({ where: { id: existente.id }, data: payload });
    return { id: existente.id, tokenPublico: existente.tokenPublico };
  }

  const tokenPublico = randomBytes(10).toString("hex");
  const criada = await prisma.simulacaoConsorcio.create({
    data: {
      ...payload,
      expiraEm: new Date(Date.now() + 30 * 86_400_000),
      empresaId: ctx.empresaId,
      corretorId: ctx.usuarioId,
      tokenPublico,
    },
    select: { id: true, tokenPublico: true },
  });
  return criada;
}

export async function alterarStatusSimulacaoConsorcio(ctx: Contexto, id: string, status: string) {
  exigirGestaoConsorcio(ctx);
  if (!["RASCUNHO", "EM_ANALISE", "APROVADA", "REJEITADA", "VENDIDA"].includes(status)) {
    throw new ErroNegocio("Status inválido.");
  }
  const s = await prisma.simulacaoConsorcio.findFirst({
    where: { AND: [escopoSimulacao(ctx), { id }] },
  });
  if (!s) throw new ErroNegocio("Simulação não encontrada ou sem permissão.");

  await prisma.$transaction(async (tx) => {
    await tx.simulacaoConsorcio.update({ where: { id: s.id }, data: { status } });
    // Ao marcar como VENDIDA, gera automaticamente o lançamento de comissão se ainda não existir
    if (status === "VENDIDA") {
      const jaTemComissao = await tx.comissaoConsorcio.findFirst({
        where: { empresaId: ctx.empresaId, simulacaoId: s.id },
        select: { id: true },
      });
      if (!jaTemComissao) {
        const valorCred = Number(s.valorCredito);
        const recPct = 3.5;
        const pagPct = 1.5;
        await tx.comissaoConsorcio.create({
          data: {
            empresaId: ctx.empresaId,
            corretorId: s.corretorId,
            simulacaoId: s.id,
            clienteNome: s.clienteNome,
            administradora: s.administradora,
            valorCredito: valorCred,
            comissaoReceberPct: recPct,
            valorReceber: Math.round(valorCred * (recPct / 100) * 100) / 100,
            comissaoPagarPct: pagPct,
            valorPagar: Math.round(valorCred * (pagPct / 100) * 100) / 100,
            status: "PENDENTE",
          },
        });
      }
    }
    await registrarHistorico(tx, ctx, "SimulacaoConsorcio", s.id, "status", s.status, status);
  });
}

export async function duplicarSimulacaoConsorcio(ctx: Contexto, id: string) {
  exigirGestaoConsorcio(ctx);
  const s = await prisma.simulacaoConsorcio.findFirst({
    where: { AND: [escopoSimulacao(ctx), { id }] },
  });
  if (!s) throw new ErroNegocio("Simulação não encontrada.");
  const tokenPublico = randomBytes(10).toString("hex");
  const nova = await prisma.simulacaoConsorcio.create({
    data: {
      empresaId: ctx.empresaId,
      corretorId: ctx.usuarioId,
      leadId: s.leadId,
      tokenPublico,
      nome: `${s.nome} (cópia)`,
      clienteNome: s.clienteNome,
      clienteTelefone: s.clienteTelefone,
      clienteEmail: s.clienteEmail,
      modo: s.modo,
      tipoBem: s.tipoBem,
      administradora: s.administradora,
      valorCredito: s.valorCredito,
      qtdCotas: s.qtdCotas,
      prazoMeses: s.prazoMeses,
      parcelaInicial: s.parcelaInicial,
      parcelaPosContemplacao: s.parcelaPosContemplacao,
      creditoLiquido: s.creditoLiquido,
      status: "RASCUNHO",
      parametros: s.parametros as Prisma.InputJsonValue,
    },
    select: { id: true, tokenPublico: true },
  });
  return nova;
}

export async function excluirSimulacaoConsorcio(ctx: Contexto, id: string) {
  exigirGestaoConsorcio(ctx);
  const s = await prisma.simulacaoConsorcio.findFirst({
    where: { AND: [escopoSimulacao(ctx), { id }] },
    select: { id: true },
  });
  if (!s) throw new ErroNegocio("Simulação não encontrada ou sem permissão.");
  await prisma.simulacaoConsorcio.delete({ where: { id: s.id } });
}

/** Busca uma simulação pelo token público e registra a visualização (rastreio de abertura pelo cliente). */
export async function obterSimulacaoPublicaERegistrarAbertura(token: string, registrar = true) {
  const s = await prisma.simulacaoConsorcio.findUnique({
    where: { tokenPublico: token },
    include: {
      empresa: { select: { nome: true, logoUrl: true, corPrimaria: true, portalConfig: true } },
      corretor: { select: { nome: true, telefone: true, email: true } },
    },
  });
  if (!s) return null;
  if (s.revogadoEm || (s.expiraEm && s.expiraEm < new Date())) return null;

  if (registrar) {
    const agora = new Date();
    const agoraIso = agora.toISOString();
    const histAtual = Array.isArray(s.historicoVisualizacoes)
      ? (s.historicoVisualizacoes as Array<{ em: string }>)
      : [];
    const proxHist = [{ em: agoraIso }, ...histAtual].slice(0, 30);
    const deveNotificar = !s.ultimaVisualizacaoEm || agora.getTime() - s.ultimaVisualizacaoEm.getTime() > 120_000;
    await prisma.simulacaoConsorcio
      .update({
        where: { id: s.id },
        data: {
          visualizacoes: { increment: 1 },
          ultimaVisualizacaoEm: agora,
          historicoVisualizacoes: proxHist as Prisma.InputJsonValue,
        },
      })
      .catch(() => {});

    if (deveNotificar) {
      await prisma.notificacao
        .create({
          data: {
            empresaId: s.empresaId,
            usuarioId: s.corretorId,
            titulo: "Cliente abriu a simulação!",
            texto: `${s.clienteNome} acabou de visualizar "${s.nome}" (${s.visualizacoes + 1}ª abertura).`,
            link: "/consorcio/simulacoes",
          },
        })
        .catch(() => {});
    }
  }

  const cfgPortal =
    s.empresa.portalConfig && typeof s.empresa.portalConfig === "object" && !Array.isArray(s.empresa.portalConfig)
      ? (s.empresa.portalConfig as Record<string, unknown>)
      : {};
  const empresaWhatsapp = typeof cfgPortal.whatsapp === "string" && cfgPortal.whatsapp.trim() ? cfgPortal.whatsapp.trim() : null;

  return {
    id: s.id,
    tokenPublico: s.tokenPublico,
    nome: s.nome,
    clienteNome: s.clienteNome,
    modo: s.modo,
    tipoBem: s.tipoBem,
    administradora: s.administradora,
    status: s.status,
    parametros: normalizarParametrosPro(s.parametros),
    empresa: {
      nome: s.empresa.nome,
      logoUrl: s.empresa.logoUrl,
      corPrimaria: s.empresa.corPrimaria,
      whatsapp: empresaWhatsapp,
    },
    corretor: s.corretor,
    criadoEm: s.criadoEm.toISOString(),
  };
}

const STATUS_SIMULACAO_FINAL = new Set(["REJEITADA", "VENDIDA", "CANCELADA"]);

/**
 * Registra a escolha pública do cliente em "Tenho interesse" (Etapa 2.2):
 * - Recebe apenas o nível escolhido e valida contra as ofertas calculadas no servidor.
 * - Grava a preferência em campos próprios sem alterar parâmetros, valores nem status da proposta.
 * - Recusa simulações já encerradas (REJEITADA / VENDIDA / CANCELADA).
 */
export async function registrarInteresseSimulacaoPublica(
  token: string,
  dados: { nivel: string },
) {
  const s = await prisma.simulacaoConsorcio.findUnique({
    where: { tokenPublico: token },
    select: {
      id: true,
      empresaId: true,
      corretorId: true,
      clienteNome: true,
      nome: true,
      status: true,
      parametros: true,
    },
  });
  if (!s) throw new ErroNegocio("Simulação não encontrada.");
  if (STATUS_SIMULACAO_FINAL.has(s.status)) {
    throw new ErroNegocio("Esta proposta já foi encerrada e não aceita novas alterações de interesse.");
  }

  const nivelInformado = String(dados.nivel ?? "").trim();
  const atualParams = normalizarParametrosPro(s.parametros);
  const calcBase = calcularSimulacaoPro(atualParams);
  const oferta = calcBase.ofertaTripla.find(
    (o) => o.nivel.toLowerCase() === nivelInformado.toLowerCase(),
  );
  if (!oferta) {
    throw new ErroNegocio("Opção de plano inválida para esta simulação.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.simulacaoConsorcio.update({
      where: { id: s.id },
      data: {
        interesseClienteNivel: oferta.nivel,
        interesseClienteValor: oferta.creditoTotal,
        interesseClienteParcela: oferta.parcelaInicial,
        interesseClienteEm: new Date(),
      },
    });
    await tx.notificacao.create({
      data: {
        empresaId: s.empresaId,
        usuarioId: s.corretorId,
        titulo: `🎉 ${s.clienteNome} demonstrou interesse no plano ${oferta.nivel}!`,
        texto: `Proposta "${s.nome}": cliente escolheu ${oferta.creditoTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (1ª parcela ${oferta.parcelaInicial.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`,
        link: "/consorcio/simulacoes",
      },
    });
  });

  return {
    ok: true,
    nivel: oferta.nivel,
    valorCredito: oferta.creditoTotal,
    parcelaInicial: oferta.parcelaInicial,
  };
}

// ───────────────────── Administradoras & Grupos ─────────────────────

export type RegistroLanceGrupo = {
  competencia: string;
  lanceVencedorPct: number;
  lanceMedioPct: number;
};

export async function listarGruposConsorcio(ctx: Contexto) {
  exigirGestaoConsorcio(ctx);
  const grupos = await prisma.grupoConsorcio.findMany({
    where: { empresaId: ctx.empresaId, ativo: true },
    orderBy: [{ administradora: "asc" }, { valorCredito: "asc" }],
  });
  return grupos.map((g) => ({
    id: g.id,
    administradora: g.administradora,
    codigoGrupo: g.codigoGrupo,
    tipoBem: g.tipoBem,
    valorCredito: Number(g.valorCredito),
    prazoMeses: g.prazoMeses,
    taxaAdmPct: Number(g.taxaAdmPct),
    taxaAdesaoPct: Number(g.taxaAdesaoPct),
    fundoReservaPct: Number(g.fundoReservaPct),
    seguroMensalPct: Number(g.seguroMensalPct),
    redutorParcelaPct: Number(g.redutorParcelaPct),
    embutidoMaxPct: Number(g.embutidoMaxPct),
    participantes: g.participantes,
    assembleiasRealizadas: g.assembleiasRealizadas,
    diaAssembleia: g.diaAssembleia,
    historicoLances: Array.isArray(g.historicoLances)
      ? (g.historicoLances as unknown as RegistroLanceGrupo[])
      : [],
  }));
}

export async function salvarGrupoConsorcio(
  ctx: Contexto,
  dados: {
    id?: string | null;
    administradora: string;
    codigoGrupo: string;
    tipoBem: string;
    valorCredito: number;
    prazoMeses: number;
    taxaAdmPct: number;
    taxaAdesaoPct: number;
    fundoReservaPct: number;
    seguroMensalPct: number;
    redutorParcelaPct: number;
    embutidoMaxPct: number;
    participantes?: number | null;
    assembleiasRealizadas?: number;
    diaAssembleia?: number | null;
  },
) {
  exigirGestaoConsorcio(ctx);
  if (!dados.administradora.trim()) throw new ErroNegocio("Informe a administradora.");
  if (!dados.codigoGrupo.trim()) throw new ErroNegocio("Informe o código do grupo.");
  if (!(dados.valorCredito > 0)) throw new ErroNegocio("Informe um valor de crédito válido.");

  const diaValido =
    dados.diaAssembleia && dados.diaAssembleia >= 1 && dados.diaAssembleia <= 31
      ? Math.round(dados.diaAssembleia)
      : null;

  const data = {
    administradora: dados.administradora.trim(),
    codigoGrupo: dados.codigoGrupo.trim(),
    tipoBem: dados.tipoBem || "IMOVEL",
    valorCredito: dados.valorCredito,
    prazoMeses: Math.max(12, Math.round(dados.prazoMeses || 180)),
    taxaAdmPct: Math.max(0, dados.taxaAdmPct),
    taxaAdesaoPct: Math.max(0, dados.taxaAdesaoPct),
    fundoReservaPct: Math.max(0, dados.fundoReservaPct),
    seguroMensalPct: Math.max(0, dados.seguroMensalPct),
    redutorParcelaPct: Math.max(0, Math.min(70, dados.redutorParcelaPct)),
    embutidoMaxPct: Math.max(0, Math.min(50, dados.embutidoMaxPct)),
    participantes: dados.participantes ? Math.max(1, Math.round(dados.participantes)) : null,
    assembleiasRealizadas: Math.max(0, Math.round(dados.assembleiasRealizadas ?? 0)),
    diaAssembleia: diaValido,
  };

  if (dados.id) {
    await prisma.grupoConsorcio.updateMany({ where: { id: dados.id, empresaId: ctx.empresaId }, data });
    return dados.id;
  }
  const criado = await prisma.grupoConsorcio.create({ data: { ...data, empresaId: ctx.empresaId }, select: { id: true } });
  return criado.id;
}

/** Item 16: Registra resultado de assembleia / média de lance em um grupo. */
export async function registrarLanceGrupoConsorcio(
  ctx: Contexto,
  grupoId: string,
  registro: RegistroLanceGrupo,
) {
  exigirGestaoConsorcio(ctx);
  const g = await prisma.grupoConsorcio.findFirst({
    where: { id: grupoId, empresaId: ctx.empresaId },
    select: { id: true, historicoLances: true, assembleiasRealizadas: true },
  });
  if (!g) throw new ErroNegocio("Grupo não encontrado.");
  const atual = Array.isArray(g.historicoLances) ? (g.historicoLances as unknown as RegistroLanceGrupo[]) : [];
  const novo: RegistroLanceGrupo = {
    competencia: registro.competencia.trim() || new Date().toISOString().slice(0, 7),
    lanceVencedorPct: Math.max(0, Math.min(100, Number(registro.lanceVencedorPct) || 0)),
    lanceMedioPct: Math.max(0, Math.min(100, Number(registro.lanceMedioPct) || 0)),
  };
  const lista = [novo, ...atual.filter((x) => x.competencia !== novo.competencia)].slice(0, 24);
  await prisma.grupoConsorcio.update({
    where: { id: g.id },
    data: {
      historicoLances: lista as unknown as Prisma.InputJsonValue,
      assembleiasRealizadas: Math.max(g.assembleiasRealizadas, lista.length),
    },
  });
  return lista;
}

/** Item 15: Dispara alerta no sino para a equipe de consórcio sobre assembleias nos próximos 5 dias. */
export async function dispararAlertaAssembleiasProximas(ctx: Contexto) {
  exigirGestaoConsorcio(ctx);
  const grupos = await prisma.grupoConsorcio.findMany({
    where: { empresaId: ctx.empresaId, ativo: true, diaAssembleia: { not: null } },
    select: { administradora: true, codigoGrupo: true, diaAssembleia: true },
  });
  const hojeDia = Number(diaSP().slice(8, 10));
  const proximos = grupos.filter((g) => {
    const d = g.diaAssembleia!;
    const diff = d >= hojeDia ? d - hojeDia : 30 - hojeDia + d;
    return diff >= 0 && diff <= 5;
  });
  if (proximos.length === 0) {
    return { enviados: 0, grupos: 0 };
  }
  const resumo = proximos.map((g) => `${g.administradora} G-${g.codigoGrupo} (dia ${g.diaAssembleia})`).join(", ");
  const usuarios = await prisma.usuario.findMany({
    where: {
      empresaId: ctx.empresaId,
      ativo: true,
      perfis: { some: { perfil: { in: ["CONSORCIO", "GESTOR", "COORDENADOR"] } } },
    },
    select: { id: true },
  });
  if (usuarios.length > 0) {
    await prisma.notificacao.createMany({
      data: usuarios.map((u) => ({
        empresaId: ctx.empresaId,
        usuarioId: u.id,
        titulo: `📅 Assembleias próximas (${proximos.length} grupo(s))`,
        texto: `Hora de ofertar lances: ${resumo}.`,
        link: "/consorcio/grupos",
      })),
    });
  }
  return { enviados: usuarios.length, grupos: proximos.length };
}

/** Item 17: Atualiza a Jornada Pós-Venda de uma Cota de Consórcio. */
export async function atualizarPosVendaCotaConsorcio(
  ctx: Contexto,
  cotaId: string,
  dados: {
    parcelasPagas: number;
    etapaPosVenda: string;
    bemAdquirido?: string | null;
    novoLancePct?: number | null;
  },
) {
  exigirGestaoConsorcio(ctx);
  const cota = await prisma.consorcioCota.findFirst({
    where: { id: cotaId, empresaId: ctx.empresaId },
    select: { id: true, lancesOfertados: true, contempladaEm: true, faturadaEm: true },
  });
  if (!cota) throw new ErroNegocio("Cota não encontrada.");
  const lancesAtuais = Array.isArray(cota.lancesOfertados)
    ? (cota.lancesOfertados as Array<{ data: string; pct: number }>)
    : [];
  const proxLances =
    dados.novoLancePct && dados.novoLancePct > 0
      ? [{ data: new Date().toISOString().slice(0, 10), pct: dados.novoLancePct }, ...lancesAtuais].slice(0, 24)
      : lancesAtuais;

  const agora = new Date();
  await prisma.consorcioCota.update({
    where: { id: cota.id },
    data: {
      parcelasPagas: Math.max(0, Math.round(dados.parcelasPagas)),
      etapaPosVenda: dados.etapaPosVenda,
      bemAdquirido: dados.bemAdquirido?.trim() || null,
      lancesOfertados: proxLances as unknown as Prisma.InputJsonValue,
      contempladaEm: dados.etapaPosVenda === "CONTEMPLADO" && !cota.contempladaEm ? agora : cota.contempladaEm,
      faturadaEm:
        (dados.etapaPosVenda === "FATURADO" || dados.etapaPosVenda === "ENTREGUE") && !cota.faturadaEm
          ? agora
          : cota.faturadaEm,
    },
  });
}

export async function excluirGrupoConsorcio(ctx: Contexto, id: string) {
  exigirGestaoConsorcio(ctx);
  await prisma.grupoConsorcio.updateMany({
    where: { id, empresaId: ctx.empresaId },
    data: { ativo: false },
  });
}

// ───────────────────── Gestão de Comissões & Estornos ─────────────────────

export async function listarComissoesConsorcio(ctx: Contexto) {
  exigirGestaoConsorcio(ctx);
  const itens = await prisma.comissaoConsorcio.findMany({
    where: escopoComissaoConsorcio(ctx),
    include: { corretor: { select: { id: true, nome: true } } },
    orderBy: { dataVenda: "desc" },
    take: 300,
  });

  return itens.map((c) => ({
    id: c.id,
    simulacaoId: c.simulacaoId,
    corretorId: c.corretorId,
    corretorNome: c.corretor.nome,
    clienteNome: c.clienteNome,
    administradora: c.administradora,
    grupoCota: c.grupoCota,
    valorCredito: Number(c.valorCredito),
    comissaoReceberPct: Number(c.comissaoReceberPct),
    valorReceber: Number(c.valorReceber),
    comissaoPagarPct: Number(c.comissaoPagarPct),
    valorPagar: Number(c.valorPagar),
    status: c.status,
    valorEstorno: Number(c.valorEstorno),
    motivoCancelamento: c.motivoCancelamento,
    dataVenda: c.dataVenda.toISOString(),
    dataRecebimento: c.dataRecebimento?.toISOString() ?? null,
    dataPagamento: c.dataPagamento?.toISOString() ?? null,
  }));
}

export async function criarComissaoConsorcio(
  ctx: Contexto,
  dados: {
    corretorId?: string | null;
    clienteNome: string;
    administradora: string;
    grupoCota?: string | null;
    valorCredito: number;
    comissaoReceberPct: number;
    comissaoPagarPct: number;
    dataVenda?: string | null;
  },
) {
  exigirGestaoConsorcio(ctx);
  if (!dados.clienteNome.trim()) throw new ErroNegocio("Informe o nome do cliente.");
  if (!dados.administradora.trim()) throw new ErroNegocio("Informe a administradora.");
  if (!(dados.valorCredito > 0)) throw new ErroNegocio("Informe o valor do crédito.");

  const corretorId =
    (ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || ctx.superAdmin) && dados.corretorId
      ? dados.corretorId
      : ctx.usuarioId;
  const recPct = Math.max(0, dados.comissaoReceberPct);
  const pagPct = Math.max(0, dados.comissaoPagarPct);
  const valorReceber = Math.round(dados.valorCredito * (recPct / 100) * 100) / 100;
  const valorPagar = Math.round(dados.valorCredito * (pagPct / 100) * 100) / 100;

  const criada = await prisma.comissaoConsorcio.create({
    data: {
      empresaId: ctx.empresaId,
      corretorId,
      clienteNome: dados.clienteNome.trim(),
      administradora: dados.administradora.trim(),
      grupoCota: dados.grupoCota?.trim() || null,
      valorCredito: dados.valorCredito,
      comissaoReceberPct: recPct,
      valorReceber,
      comissaoPagarPct: pagPct,
      valorPagar,
      status: "PENDENTE",
      dataVenda: dados.dataVenda ? new Date(dados.dataVenda) : new Date(),
    },
    select: { id: true },
  });
  return criada.id;
}

export async function atualizarStatusComissaoConsorcio(
  ctx: Contexto,
  id: string,
  status: "PENDENTE" | "APROVADA" | "RECEBIDA" | "PAGA" | "CANCELADA",
  motivoCancelamento?: string,
) {
  if (ctx.perfil !== "GESTOR" && ctx.perfil !== "COORDENADOR" && !ctx.superAdmin) {
    throw new ErroNegocio("Somente Gestor ou Coordenador podem alterar o status financeiro de comissões.");
  }
  const c = await prisma.comissaoConsorcio.findFirst({ where: { id, empresaId: ctx.empresaId } });
  if (!c) throw new ErroNegocio("Lançamento de comissão não encontrado.");

  const agora = new Date();
  // 6.8: Só gera valor de estorno quando a comissão já havia sido paga anteriormente.
  const jaEstavaPaga = c.status === "PAGA" || c.dataPagamento !== null;
  await prisma.comissaoConsorcio.update({
    where: { id: c.id },
    data: {
      status,
      dataRecebimento: status === "RECEBIDA" || status === "PAGA" ? (c.dataRecebimento ?? agora) : c.dataRecebimento,
      dataPagamento: status === "PAGA" ? agora : status === "PENDENTE" ? null : c.dataPagamento,
      valorEstorno: status === "CANCELADA" ? (jaEstavaPaga ? c.valorPagar : 0) : 0,
      motivoCancelamento: status === "CANCELADA" ? (motivoCancelamento?.trim() || "Cancelamento / estorno de cota") : null,
    },
  });
}

// ───────────────────── Leads & Consultores para o Simulador/Dashboard ─────────────────────

export async function listarLeadsEConsultoresConsorcio(ctx: Contexto) {
  const [leads, consultores] = await Promise.all([
    prisma.lead.findMany({
      where:
        ctx.perfil === "GESTOR" || ctx.perfil === "COORDENADOR" || ctx.perfil === "IMOBILIARIA" || ctx.superAdmin
          ? { empresaId: ctx.empresaId }
          : { empresaId: ctx.empresaId, corretorId: ctx.usuarioId },
      select: {
        id: true,
        pessoa: { select: { nome: true, telefone: true, email: true } },
      },
      orderBy: { criadoEm: "desc" },
      take: 150,
    }),
    prisma.usuario.findMany({
      where: {
        empresaId: ctx.empresaId,
        ativo: true,
        perfis: { some: { perfil: { in: ["CONSORCIO", "CORRETOR", "GESTOR", "COORDENADOR"] } } },
      },
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  return {
    leads: leads.map((l) => ({
      id: l.id,
      nome: l.pessoa.nome,
      telefone: l.pessoa.telefone,
      email: l.pessoa.email,
    })),
    consultores,
  };
}
