import { describe, expect, it } from "vitest";
import { TODOS_OS_PERFIS } from "./paineis";
import { chaveStorageTour, obterPassosTour } from "./tour-sistema";

describe("tour-sistema", () => {
  it("retorna passos válidos e únicos para todos os 8 painéis", () => {
    for (const perfil of TODOS_OS_PERFIS) {
      const passos = obterPassosTour(perfil);
      expect(passos.length).toBeGreaterThanOrEqual(5);
      const ids = new Set(passos.map((p) => p.id));
      expect(ids.size).toBe(passos.length);
      for (const p of passos) {
        expect(p.titulo.length).toBeGreaterThan(2);
        expect(p.descricao.length).toBeGreaterThan(10);
        expect(p.oqueFazer.length).toBeGreaterThan(0);
        expect(p.dicaPro.length).toBeGreaterThan(5);
      }
    }
  });

  it("filtra passos pertencentes a módulos desativados", () => {
    const completo = obterPassosTour("GESTOR");
    const enxuto = obterPassosTour("GESTOR", ["dashboards", "metas", "leads"]);
    expect(enxuto.length).toBe(completo.length - 3);
    expect(enxuto.some((p) => p.modulo === "dashboards")).toBe(false);
    expect(enxuto.some((p) => p.modulo === "metas")).toBe(false);
    expect(enxuto.some((p) => p.modulo === "leads")).toBe(false);
  });

  it("mantém passos de consórcio exclusivamente no painel CONSORCIO", () => {
    for (const perfil of TODOS_OS_PERFIS) {
      const passos = obterPassosTour(perfil);
      const temConsorcio = passos.some((p) => p.modulo === "consorcios" || p.rota?.includes("/consorcio"));
      if (perfil === "CONSORCIO") {
        expect(temConsorcio).toBe(true);
        expect(passos.some((p) => p.rota === "/consorcio/simulador")).toBe(true);
        expect(passos.some((p) => p.rota === "/consorcio/simulacoes")).toBe(true);
        expect(passos.some((p) => p.rota === "/consorcio/grupos")).toBe(true);
      } else {
        expect(temConsorcio).toBe(false);
      }
    }
  });

  it("gera chave de localStorage isolada por usuário e perfil", () => {
    expect(chaveStorageTour("u1", "GESTOR")).toBe("ntcrm_tour_visto_v1_u1_GESTOR");
    expect(chaveStorageTour("u1", "CORRETOR")).toBe("ntcrm_tour_visto_v1_u1_CORRETOR");
  });
});
