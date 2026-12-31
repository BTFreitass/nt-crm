/**
 * Regra compartilhada (servidor + cliente) de bloqueio de etapas do Kanban para Corretores.
 * Corretores NÃO podem mexer (arrastar, mover para/de, editar dados ou etiquetas) em cards
 * que estejam nas colunas: Q.V / QV, RESTRIÇÃO, REPROVADO, CONDICIONADO e APROVADO.
 */

export function normalizarNomeSituacao(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Detecta variações de "Q.V", "Q.V.", "Q V", "QV", "QV - ..." sem falso positivo. */
export function ehEtapaQv(nome: string): boolean {
  const norm = normalizarNomeSituacao(nome);
  const semPontos = norm.replace(/[.\-_/]+/g, " ").replace(/\s+/g, " ").trim();
  const compacto = norm.replace(/[^a-z0-9]/g, "");
  return (
    /\bqv\b/.test(semPontos) ||
    /\bq\s+v\b/.test(semPontos) ||
    compacto === "qv" ||
    /^qv\b/.test(semPontos)
  );
}

/**
 * Retorna true se o card nesta etapa está bloqueado para Corretor (somente leitura/visualização).
 * Prioriza a flag explícita `bloqueiaCorretor` do banco (FUN-15) e mantém fallback por nome para compatibilidade.
 * Para Pré-cadastro (`incluirFinalizaCancela: true`), também bloqueia qualquer etapa `finaliza` ou `cancela`.
 */
export function ehEtapaBloqueadaParaCorretor(
  situacao: { nome: string; finaliza?: boolean; cancela?: boolean; bloqueiaCorretor?: boolean | null },
  opcoes?: { incluirFinalizaCancela?: boolean },
): boolean {
  if (situacao.bloqueiaCorretor === true) return true;
  if (opcoes?.incluirFinalizaCancela && (situacao.finaliza || situacao.cancela)) {
    return true;
  }
  if (ehEtapaQv(situacao.nome)) return true;
  const norm = normalizarNomeSituacao(situacao.nome);
  return /aprovad|condicionad|reprovad|restric/.test(norm);
}

export function mensagemBloqueioCorretor(nomeEtapa: string, acao: "mexer" | "moverPara"): string {
  if (acao === "moverPara") {
    return `Corretores não podem mover cards para "${nomeEtapa}". Somente Correspondente, Gestor ou Super-Admin.`;
  }
  return `Corretores não podem mexer em cards na etapa "${nomeEtapa}". Somente Correspondente, Gestor ou Super-Admin.`;
}
