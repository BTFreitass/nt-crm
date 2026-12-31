import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";
import { diaSP } from "@/lib/datas";

export const salvarMetaSchema = z.object({
  competencia: z.string().regex(/^\d{4}-\d{2}$/, "Competência inválida (use AAAA-MM)"),
  corretorId: z.string().nullable().optional(),
  metaVgv: z.coerce.number().min(0, "Meta de VGV deve ser positiva"),
  metaVendas: z.coerce.number().int().min(0, "Meta de vendas deve ser >= 0"),
  metaPastas: z.coerce.number().int().min(0, "Meta de pastas deve ser >= 0").default(0),
});

export function competenciaAtual(): string {
  return diaSP().slice(0, 7);
}

export function competenciaAnterior(base = competenciaAtual()): string {
  const [anoStr, mesStr] = base.split("-");
  let ano = Number(anoStr);
  let mes = Number(mesStr) - 1;
  if (mes <= 0) {
    mes = 12;
    ano -= 1;
  }
  return `${ano}-${String(mes).padStart(2, "0")}`;
}

const MESES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function rotuloCompetencia(competencia: string): string {
  const [anoStr, mesStr] = competencia.split("-");
  const idx = Number(mesStr) - 1;
  return `${MESES_PT[idx] ?? mesStr}/${anoStr}`;
}

function intervaloCompetencia(competencia: string): { inicio: Date; fim: Date } {
  const [anoStr, mesStr] = competencia.split("-");
  const ano = Number(anoStr);
  const mes = Number(mesStr);
  const inicio = new Date(Date.UTC(ano, mes - 1, 1, 3, 0, 0)); // 00:00 America/Sao_Paulo
  const fim = new Date(Date.UTC(ano, mes, 1, 3, 0, 0));
  return { inicio, fim };
}

export interface RankingCorretorMeta {
  corretorId: string;
  nome: string;
  vendas: number;
  vgv: number;
  pastas: number;
  metaVgv: number;
  metaVendas: number;
  metaPastas: number;
  percentualVgv: number;
  percentualPastas: number;
  medalha: "OURO" | "PRATA" | "BRONZE" | null;
}

export async function obterPainelMetas(ctx: Contexto, competenciaInput?: string) {
  const competencia =
    competenciaInput && /^\d{4}-\d{2}$/.test(competenciaInput) ? competenciaInput : competenciaAtual();
  const { inicio, fim } = intervaloCompetencia(competencia);

  const [metas, corretores, reservas, pastasAgrupadas] = await Promise.all([
    prisma.metaComercial.findMany({
      where: { empresaId: ctx.empresaId, competencia },
      orderBy: { criadoEm: "desc" },
    }),
    prisma.usuario.findMany({
      where: {
        empresaId: ctx.empresaId,
        ativo: true,
        perfis: { some: { perfil: "CORRETOR" } },
      },
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
    // FUN-10: considera apenas vendas confirmadas (finaliza: true && !distratadaEm) no intervalo da competência
    prisma.reserva.findMany({
      where: {
        empresaId: ctx.empresaId,
        distratadaEm: null,
        situacao: { finaliza: true },
        OR: [
          { vendidaEm: { gte: inicio, lt: fim } },
          { vendidaEm: null, atualizadoEm: { gte: inicio, lt: fim } },
        ],
      },
      select: {
        corretorId: true,
        valorTotal: true,
      },
    }),
    prisma.preCadastro.groupBy({
      by: ["corretorId"],
      where: {
        empresaId: ctx.empresaId,
        criadoEm: { gte: inicio, lt: fim },
      },
      _count: { _all: true },
    }),
  ]);

  const metaEmpresa = metas.find((m) => m.corretorId === null);
  const metaPorCorretor = new Map(
    metas.filter((m) => m.corretorId !== null).map((m) => [m.corretorId!, m]),
  );

  const pastasPorCorretor = new Map<string, number>();
  let pastasTotal = 0;
  for (const g of pastasAgrupadas) {
    const qtd = g._count._all;
    pastasPorCorretor.set(g.corretorId, qtd);
    pastasTotal += qtd;
  }

  const realizadoPorCorretor = new Map<string, { vendas: number; vgv: number }>();
  let vgvTotal = 0;
  let vendasTotal = 0;

  for (const r of reservas) {
    const val = Number(r.valorTotal);
    vgvTotal += val;
    vendasTotal += 1;
    const atual = realizadoPorCorretor.get(r.corretorId) ?? { vendas: 0, vgv: 0 };
    atual.vendas += 1;
    atual.vgv += val;
    realizadoPorCorretor.set(r.corretorId, atual);
  }

  const rankingBase = corretores.map((c) => {
    const real = realizadoPorCorretor.get(c.id) ?? { vendas: 0, vgv: 0 };
    const pastas = pastasPorCorretor.get(c.id) ?? 0;
    const meta = metaPorCorretor.get(c.id);
    const metaVgv = meta ? Number(meta.metaVgv) : 0;
    const metaVendas = meta ? meta.metaVendas : 0;
    const metaPastas = meta ? meta.metaPastas : 0;
    const percentualVgv = metaVgv > 0 ? Math.min(200, Math.round((real.vgv / metaVgv) * 100)) : 0;
    const percentualPastas = metaPastas > 0 ? Math.min(200, Math.round((pastas / metaPastas) * 100)) : 0;
    return {
      corretorId: c.id,
      nome: c.nome,
      vendas: real.vendas,
      vgv: real.vgv,
      pastas,
      metaVgv,
      metaVendas,
      metaPastas,
      percentualVgv,
      percentualPastas,
      medalha: null as "OURO" | "PRATA" | "BRONZE" | null,
    };
  });

  rankingBase.sort((a, b) => {
    if (b.vgv !== a.vgv) return b.vgv - a.vgv;
    if (b.vendas !== a.vendas) return b.vendas - a.vendas;
    if (b.pastas !== a.pastas) return b.pastas - a.pastas;
    return a.nome.localeCompare(b.nome);
  });

  const medalhas: Array<"OURO" | "PRATA" | "BRONZE"> = ["OURO", "PRATA", "BRONZE"];
  const ranking: RankingCorretorMeta[] = rankingBase.map((item, idx) => ({
    ...item,
    medalha: idx < 3 && (item.vgv > 0 || item.pastas > 0) ? medalhas[idx] : null,
  }));

  const metaEmpresaVgv = metaEmpresa ? Number(metaEmpresa.metaVgv) : 0;
  const metaEmpresaVendas = metaEmpresa ? metaEmpresa.metaVendas : 0;
  const metaEmpresaPastas = metaEmpresa ? metaEmpresa.metaPastas : 0;

  return {
    competencia,
    empresa: {
      vgvRealizado: vgvTotal,
      vendasRealizadas: vendasTotal,
      pastasRealizadas: pastasTotal,
      metaVgv: metaEmpresaVgv,
      metaVendas: metaEmpresaVendas,
      metaPastas: metaEmpresaPastas,
      percentualVgv: metaEmpresaVgv > 0 ? Math.min(200, Math.round((vgvTotal / metaEmpresaVgv) * 100)) : 0,
      percentualVendas: metaEmpresaVendas > 0 ? Math.min(200, Math.round((vendasTotal / metaEmpresaVendas) * 100)) : 0,
      percentualPastas: metaEmpresaPastas > 0 ? Math.min(200, Math.round((pastasTotal / metaEmpresaPastas) * 100)) : 0,
    },
    corretores,
    ranking,
  };
}

export async function salvarMetaComercial(ctx: Contexto, raw: z.input<typeof salvarMetaSchema>) {
  // Etapa 2.7: somente Gestor, Coordenador ou Super-Admin podem definir metas
  if (!ctx.superAdmin && ctx.perfil !== "GESTOR" && ctx.perfil !== "COORDENADOR") {
    return { ok: false as const, erro: "Somente o gestor ou coordenador pode definir metas." };
  }

  const parsed = salvarMetaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, erro: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  const { competencia, metaVgv, metaVendas, metaPastas } = parsed.data;
  const corretorId = parsed.data.corretorId || null;
  const podeDefinirMetaPastas = ctx.perfil === "GESTOR" || ctx.superAdmin;
  const coordenadorImobiliaria = ctx.perfil === "COORDENADOR" && !ctx.superAdmin && Boolean(ctx.imobiliariaId);

  if (coordenadorImobiliaria && !corretorId) {
    return { ok: false as const, erro: "Coordenador de imobiliária só pode definir metas individuais dos corretores da sua equipe." };
  }

  if (corretorId) {
    const u = await prisma.usuario.findFirst({
      where: {
        id: corretorId,
        empresaId: ctx.empresaId,
        ...(coordenadorImobiliaria ? { imobiliariaId: ctx.imobiliariaId } : {}),
      },
      select: { id: true },
    });
    if (!u) {
      return {
        ok: false as const,
        erro: coordenadorImobiliaria
          ? "Corretor não pertence à sua imobiliária."
          : "Corretor não encontrado na empresa.",
      };
    }
  }

  const existente = await prisma.metaComercial.findFirst({
    where: {
      empresaId: ctx.empresaId,
      competencia,
      corretorId,
    },
    select: { id: true, metaPastas: true },
  });

  if (existente) {
    await prisma.metaComercial.update({
      where: { id: existente.id },
      data: {
        metaVgv,
        metaVendas,
        metaPastas: podeDefinirMetaPastas ? metaPastas : existente.metaPastas,
      },
    });
  } else {
    await prisma.metaComercial.create({
      data: {
        empresaId: ctx.empresaId,
        competencia,
        corretorId,
        metaVgv,
        metaVendas,
        metaPastas: podeDefinirMetaPastas ? metaPastas : 0,
      },
    });
  }

  return { ok: true as const };
}

export type AlertaPromocaoMetaPastas = {
  competencia: string;
  rotuloMes: string;
  pastasRealizadas: number;
  metaPastas: number;
};

/**
 * Verifica na virada do mês se o corretor NÃO atingiu sua meta individual de pastas subidas
 * do mês anterior (definida pelo Gestor) para exibir o modal bem-humorado de "Você foi promovido/promovida!".
 */
export async function verificarPromocaoMesAnterior(ctx: Contexto): Promise<AlertaPromocaoMetaPastas | null> {
  if (ctx.perfil !== "CORRETOR") return null;

  const compAnterior = competenciaAnterior();
  const meta = await prisma.metaComercial.findFirst({
    where: {
      empresaId: ctx.empresaId,
      competencia: compAnterior,
      corretorId: ctx.usuarioId,
      metaPastas: { gt: 0 },
    },
    select: { metaPastas: true },
  });
  if (!meta) return null;

  const { inicio, fim } = intervaloCompetencia(compAnterior);
  const pastasRealizadas = await prisma.preCadastro.count({
    where: {
      empresaId: ctx.empresaId,
      corretorId: ctx.usuarioId,
      criadoEm: { gte: inicio, lt: fim },
    },
  });

  if (pastasRealizadas >= meta.metaPastas) return null;

  return {
    competencia: compAnterior,
    rotuloMes: rotuloCompetencia(compAnterior),
    pastasRealizadas,
    metaPastas: meta.metaPastas,
  };
}
