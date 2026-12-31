import type { Prisma } from "@/generated/prisma/client";
import { diaSP, inicioDoDia } from "@/lib/datas";
import { escopoReserva, type Contexto } from "@/lib/scope";

/** Limite padrão unificado (48h) para considerar um lead ativo "parado / esfriando" em todo o sistema (FUN-11 / VIS-06). */
export const LIMITE_LEAD_PARADO_HORAS = 48;

/**
 * Filtro único de vendas confirmadas (FUN-10): reserva finalizada e não distratada.
 */
export function whereVendaConfirmada(ctx: Contexto): Prisma.ReservaWhereInput {
  return {
    AND: [escopoReserva(ctx), { situacao: { finaliza: true }, distratadaEm: null }],
  };
}

/** Data de referência da venda confirmada (prefere `vendidaEm`, com fallback para `atualizadoEm` / `criadoEm`). */
export function dataReferenciaVenda(r: {
  vendidaEm?: Date | null;
  atualizadoEm?: Date | null;
  criadoEm: Date;
}): Date {
  return r.vendidaEm ?? r.atualizadoEm ?? r.criadoEm;
}

/**
 * Intervalo [inicio, fim) do mês atual no fuso America/Sao_Paulo (FUN-10 / FUN-13).
 * Sempre limita início E fim do mês para que lançamentos futuros nunca inflem a DRE/metas do mês corrente.
 */
export function intervaloMesAtualSP(agora = new Date()): {
  inicio: Date;
  fim: Date;
  competencia: string;
} {
  const hoje = diaSP(agora); // YYYY-MM-DD em SP
  const [ano, mes] = hoje.split("-").map(Number);
  const inicioStr = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const fimStr = mes === 12 ? `${ano + 1}-01-01` : `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
  return {
    inicio: inicioDoDia(inicioStr),
    fim: inicioDoDia(fimStr),
    competencia: `${ano}-${String(mes).padStart(2, "0")}`,
  };
}

/** Chave YYYY-MM de uma data no fuso America/Sao_Paulo. */
export function chaveMesSP(d: Date): string {
  return diaSP(d).slice(0, 7);
}
