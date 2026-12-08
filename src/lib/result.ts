import "./zod-pt";
/** Retorno padrão das Server Actions: nunca lançam para a UI. */
export type Resultado<T = undefined> = { ok: true; data: T } | { ok: false; erro: string };

export function ok<T>(data: T): Resultado<T>;
export function ok(): Resultado<undefined>;
export function ok<T>(data?: T): Resultado<T | undefined> {
  return { ok: true, data };
}

export function falha(erro: string): { ok: false; erro: string } {
  return { ok: false, erro };
}

/** Erro de regra de negócio com mensagem pronta para o usuário. */
export class ErroNegocio extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroNegocio";
  }
}

async function gravarErroAction(nivel: "WARN" | "ERROR", mensagem: string, detalhes?: string) {
  if (typeof window !== "undefined") return;
  try {
    const [{ auth }, { registrarLogSistema }] = await Promise.all([
      import("@/lib/auth"),
      import("@/modules/auditoria/auditoria.service"),
    ]);
    const session = await auth().catch(() => null);
    const u = session?.user;
    await registrarLogSistema({
      empresaId: u?.empresaId ?? null,
      usuarioId: u?.id ?? null,
      usuarioNome: u ? `${u.name} (${u.email})` : null,
      perfil: u?.perfilAtivo ?? null,
      nivel,
      categoria: nivel === "ERROR" ? "ERRO_SERVIDOR" : "ACAO",
      modulo: "ServerAction",
      acao: nivel === "ERROR" ? "erro_inesperado" : "regra_negocio",
      mensagem,
      detalhes: detalhes ?? null,
    });
  } catch {
    // Nunca propaga falha de auditoria
  }
}

/** Envolve uma action: converte exceções em { ok: false, erro } e grava erros automaticamente na Central de Logs. */
export async function executar<T>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ErroNegocio) {
      await gravarErroAction("WARN", e.message);
      return falha(e.message);
    }
    if (e && typeof e === "object" && "issues" in e && Array.isArray((e as { issues: unknown[] }).issues)) {
      const issue = (e as { issues: { message: string; path?: (string | number)[] }[] }).issues[0];
      return falha(issue?.message ?? "Dados inválidos.");
    }
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    const stack = e instanceof Error ? e.stack : undefined;
    await gravarErroAction("ERROR", msg || "Erro inesperado na Server Action", stack);
    return falha("Erro inesperado. Tente novamente.");
  }
}
