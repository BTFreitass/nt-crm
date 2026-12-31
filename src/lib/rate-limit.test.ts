import { describe, expect, it } from "vitest";
import { criarControladorRateLimit, ipNaBlocklistEstatica, normalizarIp } from "./rate-limit";

describe("rate-limit", () => {
  it("normaliza IPs vindos de proxy", () => {
    expect(normalizarIp("203.0.113.10, 10.0.0.1")).toBe("203.0.113.10");
    expect(normalizarIp("::ffff:192.168.0.5")).toBe("192.168.0.5");
    expect(normalizarIp(null)).toBe("desconhecido");
    expect(normalizarIp("  ")).toBe("desconhecido");
  });

  it("detecta blocklist estática via BLOCKED_IPS", () => {
    expect(ipNaBlocklistEstatica("1.2.3.4", "1.2.3.4, 5.6.7.8")).toBe(true);
    expect(ipNaBlocklistEstatica("5.6.7.8", "1.2.3.4,5.6.7.8")).toBe(true);
    expect(ipNaBlocklistEstatica("9.9.9.9", "1.2.3.4, 5.6.7.8")).toBe(false);
    expect(ipNaBlocklistEstatica("desconhecido", "desconhecido")).toBe(false);
  });

  it("permite dentro do limite, retorna 429 ao exceder e reseta após a janela", () => {
    const rl = criarControladorRateLimit();
    const base = 1_000_000;
    expect(rl.verificar("k:1", "10.0.0.1", { limite: 2, janelaMs: 10_000, agora: base }).permitido).toBe(true);
    expect(rl.verificar("k:1", "10.0.0.1", { limite: 2, janelaMs: 10_000, agora: base + 1000 }).permitido).toBe(true);

    const excedido = rl.verificar("k:1", "10.0.0.1", { limite: 2, janelaMs: 10_000, agora: base + 2000 });
    expect(excedido.permitido).toBe(false);
    expect(excedido.bloqueado).toBe(false);
    expect(excedido.motivo).toBe("rate_limit");
    expect(excedido.retryAfterSegundos).toBe(8);

    const aposJanela = rl.verificar("k:1", "10.0.0.1", { limite: 2, janelaMs: 10_000, agora: base + 11_000 });
    expect(aposJanela.permitido).toBe(true);
  });

  it("bloqueia IP automaticamente apenas no mesmo escopo após strikes repetidos e libera ao expirar", () => {
    const rl = criarControladorRateLimit();
    const base = 2_000_000;
    const opts = { limite: 1, janelaMs: 60_000, strikesParaBloqueio: 2, bloqueioMs: 30_000, agora: base };

    expect(rl.verificar("w:1", "198.51.100.2", opts).permitido).toBe(true);
    const strike1 = rl.verificar("w:1", "198.51.100.2", { ...opts, agora: base + 100 });
    expect(strike1.bloqueado).toBe(false);

    const strike2 = rl.verificar("w:1", "198.51.100.2", { ...opts, agora: base + 200 });
    expect(strike2.permitido).toBe(false);
    expect(strike2.bloqueado).toBe(true);
    expect(strike2.motivo).toBe("ip_bloqueado");

    // Mesmo escopo segue bloqueado durante a janela de banimento
    const mesmoEscopo = rl.verificar("w:2", "198.51.100.2", { ...opts, agora: base + 5_000 });
    expect(mesmoEscopo.bloqueado).toBe(true);

    // Outro escopo não é afetado pelo banimento de "w"
    const outroEscopo = rl.verificar("outra:rota", "198.51.100.2", { ...opts, agora: base + 5_000 });
    expect(outroEscopo.permitido).toBe(true);

    // Mesmo escopo libera após expirar o banimento
    const depois = rl.verificar("w:2", "198.51.100.2", { ...opts, agora: base + 35_000 });
    expect(depois.permitido).toBe(true);
  });
});
