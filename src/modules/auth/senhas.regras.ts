import { randomBytes } from "node:crypto";
import { ErroNegocio } from "@/lib/result";

/**
 * Lista unificada de senhas padrão/fracas proibidas em todo o sistema
 * (criação de usuário, troca de senha, redefinição por link, onboarding e login em produção).
 */
export const SENHAS_PROIBIDAS = new Set([
  "ntcrm123",
  "12345678",
  "123456789",
  "senha123",
  "senha1234",
  "mudar123",
  "admin123",
  "password",
]);

export function ehSenhaProibida(senha: string): boolean {
  return SENHAS_PROIBIDAS.has(senha.trim().toLowerCase());
}

export function exigirSenhaNaoProibida(senha: string): void {
  if (ehSenhaProibida(senha)) {
    throw new ErroNegocio("Esta senha faz parte das senhas padrão/bloqueadas do sistema. Escolha uma senha mais forte.");
  }
}

const MAIUSCULAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const MINUSCULAS = "abcdefghijkmnopqrstuvwxyz";
const DIGITOS = "23456789";
const SIMBOLOS = "@#$%*-_!";
const TODOS_CHARS = MAIUSCULAS + MINUSCULAS + DIGITOS + SIMBOLOS;

function escolherChar(conjunto: string): string {
  const buf = randomBytes(1);
  return conjunto[buf[0] % conjunto.length];
}

/**
 * Gera uma senha aleatória individual forte (12 caracteres por padrão),
 * contendo letras maiúsculas, minúsculas, números e símbolo, sem caracteres ambíguos (0/O, 1/l/I).
 */
export function gerarSenhaAleatoria(tamanho = 12): string {
  const n = Math.max(10, tamanho);
  const chars = [
    escolherChar(MAIUSCULAS),
    escolherChar(MINUSCULAS),
    escolherChar(DIGITOS),
    escolherChar(SIMBOLOS),
  ];
  while (chars.length < n) {
    chars.push(escolherChar(TODOS_CHARS));
  }
  // Embaralhamento Fisher-Yates com bytes criptográficos
  const rand = randomBytes(chars.length);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join("");
}
