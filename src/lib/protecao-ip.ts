import "server-only";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { normalizarIp, rateLimiterGlobal, type ResultadoRateLimit } from "./rate-limit";

const JANELA_SYNC_BANCO_MS = 30_000;
const JANELA_BLOQUEIO_DB_MS = 15 * 60_000;
const THROTTLE_LOG_MS = 60_000;

let ultimaSyncMs = 0;
const ultimoLogPorChave = new Map<string, number>();

export function extrairIpRequest(req: Request): string {
  return normalizarIp(req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip"));
}

export async function extrairIpHeaders(): Promise<string> {
  try {
    const h = await headers();
    return normalizarIp(h.get("cf-connecting-ip") ?? h.get("x-forwarded-for") ?? h.get("x-real-ip"));
  } catch {
    return "desconhecido";
  }
}

async function sincronizarIpsBloqueadosRecentes() {
  const agora = Date.now();
  if (agora - ultimaSyncMs < JANELA_SYNC_BANCO_MS) return;
  ultimaSyncMs = agora;
  try {
    const desde = new Date(agora - JANELA_BLOQUEIO_DB_MS);
    const recentes = await prisma.logSistema.findMany({
      where: { categoria: "SEGURANCA", acao: "ip_bloqueado", criadoEm: { gte: desde } },
      select: { ip: true, criadoEm: true },
      orderBy: { criadoEm: "desc" },
      take: 100,
    });
    for (const row of recentes) {
      if (!row.ip) continue;
      const restante = JANELA_BLOQUEIO_DB_MS - (agora - row.criadoEm.getTime());
      if (restante > 0) rateLimiterGlobal.bloquearIp(normalizarIp(row.ip), restante, agora);
    }
  } catch {
    // Sincronização cross-instance nunca deve bloquear o tráfego legítimo.
  }
}

async function registrarBloqueio(
  ip: string,
  escopo: string,
  rota: string,
  r: ResultadoRateLimit,
) {
  const agora = Date.now();
  const chaveLog = `${ip}:${escopo}:${r.motivo}`;
  const ultimo = ultimoLogPorChave.get(chaveLog) ?? 0;
  const ehNovoBloqueio = r.motivo === "ip_bloqueado";
  if (!ehNovoBloqueio && agora - ultimo < THROTTLE_LOG_MS) return;
  if (ehNovoBloqueio && agora - ultimo < 15_000) return;
  ultimoLogPorChave.set(chaveLog, agora);
  if (ultimoLogPorChave.size > 2000) {
    for (const [k, t] of ultimoLogPorChave) if (agora - t > THROTTLE_LOG_MS * 2) ultimoLogPorChave.delete(k);
  }

  await registrarLogSistema({
    nivel: "WARN",
    categoria: "SEGURANCA",
    modulo: "ProtecaoIP",
    acao: r.bloqueado ? "ip_bloqueado" : "rate_limit_excedido",
    mensagem:
      r.motivo === "blocklist"
        ? `IP na blocklist estática barrado em ${escopo} (${ip})`
        : r.motivo === "ip_bloqueado"
          ? `IP bloqueado temporariamente por spam em ${escopo} (${ip})`
          : `Limite de requisições excedido em ${escopo} (${ip})`,
    detalhes: `retryAfter=${r.retryAfterSegundos}s`,
    rota,
    ip,
  });
}

type OpcoesProtecao = {
  escopo: string;
  rota: string;
  limite: number;
  janelaMs: number;
  strikesParaBloqueio?: number;
  bloqueioMs?: number;
  chaveExtra?: string;
};

/** Protege endpoints HTTP contra abuso/spam com rate limit e bloqueio temporário de IP. */
export async function protegerApiPorIp(req: Request, opts: OpcoesProtecao): Promise<NextResponse | null> {
  if (process.env.NODE_ENV === "test") return null;
  await sincronizarIpsBloqueadosRecentes();
  const ip = extrairIpRequest(req);
  const chave = `${opts.escopo}:${ip}${opts.chaveExtra ? `:${opts.chaveExtra}` : ""}`;
  const r = rateLimiterGlobal.verificar(chave, ip, {
    limite: opts.limite,
    janelaMs: opts.janelaMs,
    strikesParaBloqueio: opts.strikesParaBloqueio,
    bloqueioMs: opts.bloqueioMs,
  });
  if (r.permitido) return null;
  void registrarBloqueio(ip, opts.escopo, opts.rota, r);
  return NextResponse.json(
    {
      ok: false,
      erro: r.bloqueado
        ? "Acesso temporariamente bloqueado por excesso de requisições."
        : "Muitas requisições em sequência. Tente novamente em instantes.",
    },
    {
      status: r.bloqueado ? 403 : 429,
      headers: {
        "Retry-After": String(r.retryAfterSegundos),
        "X-RateLimit-Remaining": "0",
      },
    },
  );
}

/** Protege Server Actions públicas (login, cadastro, captura de leads, upload público). */
export async function exigirLimiteIpAction(opts: OpcoesProtecao & { mensagem?: string }): Promise<void> {
  if (process.env.NODE_ENV === "test") return;
  await sincronizarIpsBloqueadosRecentes();
  const ip = await extrairIpHeaders();
  const chave = `${opts.escopo}:${ip}${opts.chaveExtra ? `:${opts.chaveExtra}` : ""}`;
  const r = rateLimiterGlobal.verificar(chave, ip, {
    limite: opts.limite,
    janelaMs: opts.janelaMs,
    strikesParaBloqueio: opts.strikesParaBloqueio,
    bloqueioMs: opts.bloqueioMs,
  });
  if (r.permitido) return;
  await registrarBloqueio(ip, opts.escopo, opts.rota, r);
  throw new ErroNegocio(
    opts.mensagem ??
      (r.bloqueado
        ? "Acesso temporariamente bloqueado por segurança. Tente novamente mais tarde."
        : "Muitas requisições em sequência. Aguarde alguns instantes e tente novamente."),
  );
}
