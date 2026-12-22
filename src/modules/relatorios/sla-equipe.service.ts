import "server-only";
import { prisma } from "@/lib/prisma";

export type LinhaRankingSla = {
  corretorId: string;
  corretorNome: string;
  totalLeads: number;
  atendidos: number;
  semContato: number;
  tempoMedioMin: number | null;
  taxaRapido15m: number;
};

/** Item 19: Calcula o Ranking de Tempo Médio de 1º Atendimento (SLA da Equipe) nos últimos 60 dias. */
export async function obterRankingSlaAtendimento(empresaId: string): Promise<LinhaRankingSla[]> {
  const desde = new Date(Date.now() - 60 * 86_400_000);
  const leads = await prisma.lead.findMany({
    where: {
      empresaId,
      corretorId: { not: null },
      criadoEm: { gte: desde },
    },
    select: {
      id: true,
      criadoEm: true,
      corretorId: true,
      corretor: { select: { nome: true } },
      interacoes: {
        orderBy: { criadoEm: "asc" },
        take: 1,
        select: { criadoEm: true },
      },
    },
    take: 500,
  });

  const porCorretor = new Map<
    string,
    { nome: string; total: number; atendidos: number; semContato: number; somaMin: number; rapidos15m: number }
  >();

  for (const l of leads) {
    if (!l.corretorId) continue;
    const atual = porCorretor.get(l.corretorId) ?? {
      nome: l.corretor?.nome ?? "Corretor",
      total: 0,
      atendidos: 0,
      semContato: 0,
      somaMin: 0,
      rapidos15m: 0,
    };
    atual.total += 1;
    const primeira = l.interacoes[0]?.criadoEm;
    if (primeira) {
      const diffMin = Math.max(0, Math.round((primeira.getTime() - l.criadoEm.getTime()) / 60_000));
      atual.atendidos += 1;
      atual.somaMin += diffMin;
      if (diffMin <= 15) atual.rapidos15m += 1;
    } else {
      atual.semContato += 1;
    }
    porCorretor.set(l.corretorId, atual);
  }

  return Array.from(porCorretor.entries())
    .map(([corretorId, v]) => ({
      corretorId,
      corretorNome: v.nome,
      totalLeads: v.total,
      atendidos: v.atendidos,
      semContato: v.semContato,
      tempoMedioMin: v.atendidos > 0 ? Math.round(v.somaMin / v.atendidos) : null,
      taxaRapido15m: v.atendidos > 0 ? Math.round((v.rapidos15m / v.atendidos) * 100) : 0,
    }))
    .sort((a, b) => {
      if (a.tempoMedioMin === null && b.tempoMedioMin === null) return b.totalLeads - a.totalLeads;
      if (a.tempoMedioMin === null) return 1;
      if (b.tempoMedioMin === null) return -1;
      return a.tempoMedioMin - b.tempoMedioMin;
    });
}
