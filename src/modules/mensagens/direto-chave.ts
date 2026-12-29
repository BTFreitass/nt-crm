/**
 * Utilitários puros para chaves de conversas diretas 1-para-1 entre membros da equipe.
 * A chave canônica ordena os dois IDs lexicograficamente ("idMenor:idMaior")
 * garantindo uma sala única e privada para cada par de usuários.
 */

export function chaveConversaDireta(usuarioA: string, usuarioB: string): string {
  const a = usuarioA.trim();
  const b = usuarioB.trim();
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function extrairParticipantesDireto(entidadeId: string): [string, string] | null {
  const partes = entidadeId.split(":");
  if (partes.length !== 2) return null;
  const [a, b] = partes.map((s) => s.trim());
  if (!a || !b || a === b || a > b) return null;
  return [a, b];
}
