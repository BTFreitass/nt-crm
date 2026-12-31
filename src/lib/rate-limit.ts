export type OpcoesRateLimit = {
  limite: number;
  janelaMs: number;
  strikesParaBloqueio?: number;
  bloqueioMs?: number;
  escopo?: string;
  banirIp?: boolean;
  agora?: number;
};

export type ResultadoRateLimit = {
  permitido: boolean;
  bloqueado: boolean;
  restante: number;
  retryAfterSegundos: number;
  motivo?: "blocklist" | "ip_bloqueado" | "rate_limit";
};

const JANELA_STRIKES_MS = 10 * 60_000;
const BLOQUEIO_PADRAO_MS = 15 * 60_000;

export function normalizarIp(bruto: string | null | undefined): string {
  if (!bruto) return "desconhecido";
  const primeiro = bruto.split(",")[0]?.trim() ?? "";
  if (!primeiro) return "desconhecido";
  return primeiro.replace(/^::ffff:/i, "").slice(0, 64);
}

export function ipNaBlocklistEstatica(ip: string, envValue = process.env.BLOCKED_IPS): boolean {
  if (!envValue || !ip || ip === "desconhecido") return false;
  const alvo = ip.trim().toLowerCase();
  return envValue
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .includes(alvo);
}

export function criarControladorRateLimit(maxEntradas = 5000) {
  const janelas = new Map<string, { contagem: number; resetEm: number }>();
  const strikes = new Map<string, { contagem: number; resetEm: number }>();
  const bloqueios = new Map<string, number>();

  function podarSeNecessario(agora: number) {
    if (janelas.size > maxEntradas) {
      for (const [k, v] of janelas) if (v.resetEm <= agora) janelas.delete(k);
    }
    if (strikes.size > maxEntradas) {
      for (const [k, v] of strikes) if (v.resetEm <= agora) strikes.delete(k);
    }
    if (bloqueios.size > maxEntradas) {
      for (const [k, exp] of bloqueios) if (exp <= agora) bloqueios.delete(k);
    }
  }

  return {
    verificar(chave: string, ip: string, opcoes: OpcoesRateLimit): ResultadoRateLimit {
      const agora = opcoes.agora ?? Date.now();
      podarSeNecessario(agora);

      if (ip !== "desconhecido" && ipNaBlocklistEstatica(ip)) {
        return {
          permitido: false,
          bloqueado: true,
          restante: 0,
          retryAfterSegundos: 3600,
          motivo: "blocklist",
        };
      }

      const escopo = opcoes.escopo ?? chave.split(":")[0] ?? "geral";
      const chaveBan = `${escopo}:${ip}`;
      const banirIp = opcoes.banirIp !== false;

      if (banirIp) {
        const expBloqueio = bloqueios.get(chaveBan) ?? bloqueios.get(ip);
        if (expBloqueio && expBloqueio > agora) {
          return {
            permitido: false,
            bloqueado: true,
            restante: 0,
            retryAfterSegundos: Math.max(1, Math.ceil((expBloqueio - agora) / 1000)),
            motivo: "ip_bloqueado",
          };
        }
        if (bloqueios.has(chaveBan)) bloqueios.delete(chaveBan);
        if (bloqueios.has(ip)) bloqueios.delete(ip);
      }

      const atual = janelas.get(chave);
      if (!atual || atual.resetEm <= agora) {
        janelas.set(chave, { contagem: 1, resetEm: agora + opcoes.janelaMs });
        return {
          permitido: true,
          bloqueado: false,
          restante: Math.max(0, opcoes.limite - 1),
          retryAfterSegundos: 0,
        };
      }

      if (atual.contagem < opcoes.limite) {
        const nova = atual.contagem + 1;
        atual.contagem = nova;
        return {
          permitido: true,
          bloqueado: false,
          restante: Math.max(0, opcoes.limite - nova),
          retryAfterSegundos: 0,
        };
      }

      const limiteStrikes = opcoes.strikesParaBloqueio ?? 3;
      const bloqueioMs = opcoes.bloqueioMs ?? BLOQUEIO_PADRAO_MS;
      if (banirIp && ip !== "desconhecido") {
        const st = strikes.get(chaveBan);
        const novoStrike = !st || st.resetEm <= agora ? 1 : st.contagem + 1;
        if (novoStrike >= limiteStrikes) {
          strikes.delete(chaveBan);
          bloqueios.set(chaveBan, agora + bloqueioMs);
          return {
            permitido: false,
            bloqueado: true,
            restante: 0,
            retryAfterSegundos: Math.max(1, Math.ceil(bloqueioMs / 1000)),
            motivo: "ip_bloqueado",
          };
        }
        strikes.set(chaveBan, { contagem: novoStrike, resetEm: st && st.resetEm > agora ? st.resetEm : agora + JANELA_STRIKES_MS });
      }

      return {
        permitido: false,
        bloqueado: false,
        restante: 0,
        retryAfterSegundos: Math.max(1, Math.ceil((atual.resetEm - agora) / 1000)),
        motivo: "rate_limit",
      };
    },

    bloquearIp(ip: string, duracaoMs: number, agora = Date.now()) {
      if (!ip || ip === "desconhecido" || duracaoMs <= 0) return;
      const alvo = agora + duracaoMs;
      const atual = bloqueios.get(ip);
      if (!atual || alvo > atual) bloqueios.set(ip, alvo);
    },

    limpar() {
      janelas.clear();
      strikes.clear();
      bloqueios.clear();
    },
  };
}

export const rateLimiterGlobal = criarControladorRateLimit();
