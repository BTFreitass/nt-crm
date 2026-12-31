export type ItemHistoricoSituacao = {
  campo: string;
  depois: string | null;
  criadoEm: Date | string;
};

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/**
 * 7.1: Encontra no histórico a data real em que a pasta entrou na etapa aprovada (finaliza),
 * evitando usar `atualizadoEm` (que reiniciava a contagem de 90 dias a cada edição).
 * Quando não há registro no histórico, devolve `null` para exibir "data não confirmada".
 */
export function obterDataAprovacaoPreCadastro(
  historico: ItemHistoricoSituacao[],
  nomeSituacaoAprovada: string,
): Date | null {
  const alvoNorm = norm(nomeSituacaoAprovada);
  const ordenados = [...historico].sort((a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime());

  for (const h of ordenados) {
    if (norm(h.campo) !== "situacao") continue;
    const dep = norm(h.depois);
    if (!dep) continue;
    if ((alvoNorm && dep === alvoNorm) || dep.includes("aprovad")) {
      const dt = new Date(h.criadoEm);
      if (!Number.isNaN(dt.getTime())) return dt;
    }
  }
  return null;
}
