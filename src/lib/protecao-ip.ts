import "server-only";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";
import { ipNaBlocklistEstatica, normalizarIp, rateLimiterGlobal, type ResultadoRateLimit } from "./rate-limit";

const JANELA_BLOQUEIO_PADRAO_MS = 15 * 60_000;
const THROTTLE_LOG_MS = 60_000;

const ultimoLogPorChave = new Map<string, number>();

/**
 * Extrai o IP confiável da requisição.
 * Prioriza cabeçalhos injetados pela borda confiável (x-vercel-forwarded-for, x-real-ip)
 * e, em último caso, o hop mais à direita de x-forwarded-for (adicionado pelo proxy de entrada),
 * impedindo spoof via cabeçalhos forjados pelo cliente (SEG-10).
 */
export function extrairIpDeHeaders(getHeader: (nome: string) => string | null): string {
  const vercelIp = getHeader("x-vercel-forwarded-for");
  if (vercelIp) return normalizarIp(vercelIp);
  const realIp = getHeader("x-real-ip");
  if (realIp) return normalizarIp(realIp);
  const xff = getHeader("x-forwarded-for");
  if (xff) {
    const hops = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (hops.length > 0) return normalizarIp(hops[hops.length - 1]);
  }
  return "desconhecido";
}

export function extrairIpRequest(req: Request): string {
  return extrairIpDeHeaders((k) => req.headers.get(k));
}

export async function extrairIpHeaders(): Promise<string> {
  try {
    const h = await headers();
    return extrairIpDeHeaders((k) => h.get(k));
  } catch {
    return "desconhecido";
  }
}

/**
 * Rate limit persistente em banco (compartilhado entre instâncias serverless da Vercel),
 * com incremento atômico via SQL (3.3), banimento restrito ao escopo e opção `banirIp: false`
 * (para webhooks e registro de erros responderem 429 sem banir o IP).
 * Usa fallback automático em memória se o banco estiver momentaneamente indisponível.
 */
export async function verificarRateLimitPersistente(
  chave: string,
  ip: string,
  opts: {
    limite: number;
    janelaMs: number;
    strikesParaBloqueio?: number;
    bloqueioMs?: number;
    escopo?: string;
    banirIp?: boolean;
  },
): Promise<ResultadoRateLimit> {
  if (ip !== "desconhecido" && ipNaBlocklistEstatica(ip)) {
    return { permitido: false, bloqueado: true, restante: 0, retryAfterSegundos: 3600, motivo: "blocklist" };
  }

  const agoraMs = Date.now();
  const agora = new Date(agoraMs);
  const novaJanela = new Date(agoraMs + opts.janelaMs);
  const limiteStrikes = opts.strikesParaBloqueio ?? 3;
  const bloqueioMs = opts.bloqueioMs ?? JANELA_BLOQUEIO_PADRAO_MS;
  const escopo = opts.escopo ?? (chave.split(":")[0] || "geral");
  const banirIp = opts.banirIp !== false;
  const chaveIp = banirIp && ip !== "desconhecido" ? `ipban:${escopo}:${ip}` : null;

  try {
    // 1. Confere bloqueio de IP restrito ao escopo atual
    if (chaveIp) {
      const ban = await prisma.rateLimitRegistro.findUnique({ where: { chave: chaveIp } });
      if (ban?.bloqueadoAte && ban.bloqueadoAte.getTime() > agoraMs) {
        return {
          permitido: false,
          bloqueado: true,
          restante: 0,
          retryAfterSegundos: Math.max(1, Math.ceil((ban.bloqueadoAte.getTime() - agoraMs) / 1000)),
          motivo: "ip_bloqueado",
        };
      }
    }

    // 2. Incremento atômico no PostgreSQL (evita corrida entre requisições simultâneas)
    const [reg] = await prisma.$queryRaw<{ contador: number; janelaAte: Date }[]>`
      INSERT INTO "RateLimitRegistro" ("chave", "contador", "janelaAte", "strikes", "atualizadoEm")
      VALUES (${chave}, 1, ${novaJanela}, 0, ${agora})
      ON CONFLICT ("chave") DO UPDATE SET
        "contador" = CASE
          WHEN "RateLimitRegistro"."janelaAte" <= ${agora} THEN 1
          ELSE "RateLimitRegistro"."contador" + 1
        END,
        "janelaAte" = CASE
          WHEN "RateLimitRegistro"."janelaAte" <= ${agora} THEN ${novaJanela}
          ELSE "RateLimitRegistro"."janelaAte"
        END,
        "bloqueadoAte" = CASE
          WHEN "RateLimitRegistro"."janelaAte" <= ${agora} THEN NULL
          ELSE "RateLimitRegistro"."bloqueadoAte"
        END,
        "atualizadoEm" = ${agora}
      RETURNING "contador", "janelaAte"
    `;

    const contadorAtual = Number(reg?.contador ?? 1);
    const janelaAteAtual = reg?.janelaAte ? new Date(reg.janelaAte) : novaJanela;

    if (contadorAtual <= opts.limite) {
      return {
        permitido: true,
        bloqueado: false,
        restante: Math.max(0, opts.limite - contadorAtual),
        retryAfterSegundos: 0,
      };
    }

    // 3. Limite excedido: contabiliza strike atômico apenas no escopo (quando banirIp !== false)
    if (chaveIp) {
      const strikeAte = new Date(agoraMs + 10 * 60_000);
      const [st] = await prisma.$queryRaw<{ strikes: number }[]>`
        INSERT INTO "RateLimitRegistro" ("chave", "contador", "janelaAte", "strikes", "atualizadoEm")
        VALUES (${chaveIp}, 0, ${strikeAte}, 1, ${agora})
        ON CONFLICT ("chave") DO UPDATE SET
          "strikes" = CASE
            WHEN "RateLimitRegistro"."janelaAte" <= ${agora} THEN 1
            ELSE "RateLimitRegistro"."strikes" + 1
          END,
          "janelaAte" = CASE
            WHEN "RateLimitRegistro"."janelaAte" <= ${agora} THEN ${strikeAte}
            ELSE "RateLimitRegistro"."janelaAte"
          END,
          "atualizadoEm" = ${agora}
        RETURNING "strikes"
      `;
      const novosStrikes = Number(st?.strikes ?? 1);
      if (novosStrikes >= limiteStrikes) {
        const bloqueadoAte = new Date(agoraMs + bloqueioMs);
        await prisma.rateLimitRegistro.update({
          where: { chave: chaveIp },
          data: { strikes: 0, janelaAte: bloqueadoAte, bloqueadoAte },
        });
        return {
          permitido: false,
          bloqueado: true,
          restante: 0,
          retryAfterSegundos: Math.max(1, Math.ceil(bloqueioMs / 1000)),
          motivo: "ip_bloqueado",
        };
      }
    }

    return {
      permitido: false,
      bloqueado: false,
      restante: 0,
      retryAfterSegundos: Math.max(1, Math.ceil((janelaAteAtual.getTime() - agora.getTime()) / 1000)),
      motivo: "rate_limit",
    };
  } catch {
    // Fallback em memória se o banco estiver indisponível
    return rateLimiterGlobal.verificar(chave, ip, { ...opts, escopo, banirIp });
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
  banirIp?: boolean;
};

/** Protege endpoints HTTP contra abuso/spam com rate limit persistente e bloqueio temporário de IP. */
export async function protegerApiPorIp(req: Request, opts: OpcoesProtecao): Promise<NextResponse | null> {
  if (process.env.NODE_ENV === "test") return null;
  const ip = extrairIpRequest(req);
  const chave = `${opts.escopo}:${ip}${opts.chaveExtra ? `:${opts.chaveExtra}` : ""}`;
  const r = await verificarRateLimitPersistente(chave, ip, {
    limite: opts.limite,
    janelaMs: opts.janelaMs,
    strikesParaBloqueio: opts.strikesParaBloqueio,
    bloqueioMs: opts.bloqueioMs,
    escopo: opts.escopo,
    banirIp: opts.banirIp,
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
  const ip = await extrairIpHeaders();
  const chave = `${opts.escopo}:${ip}${opts.chaveExtra ? `:${opts.chaveExtra}` : ""}`;
  const r = await verificarRateLimitPersistente(chave, ip, {
    limite: opts.limite,
    janelaMs: opts.janelaMs,
    strikesParaBloqueio: opts.strikesParaBloqueio,
    bloqueioMs: opts.bloqueioMs,
    escopo: opts.escopo,
    banirIp: opts.banirIp,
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
