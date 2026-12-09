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
