import { describe, expect, it } from "vitest";
import { ehEtapaBloqueadaParaCorretor, ehEtapaQv } from "./bloqueio-corretor";

describe("bloqueio de etapas do Kanban para Corretor", () => {
  it("detecta todas as variações de Q.V / QV sem falso positivo", () => {
    expect(ehEtapaQv("Q.V")).toBe(true);
    expect(ehEtapaQv("Q.V.")).toBe(true);
    expect(ehEtapaQv("QV")).toBe(true);
    expect(ehEtapaQv("Q V")).toBe(true);
    expect(ehEtapaQv("QV - Qualificação")).toBe(true);
    expect(ehEtapaQv("Análise Q.V")).toBe(true);
    expect(ehEtapaQv("Nova avaliação")).toBe(false);
    expect(ehEtapaQv("Aguardando correspondente")).toBe(false);
  });

  it("bloqueia Q.V, Restrição, Reprovado, Condicionado e Aprovado", () => {
    const bloqueadas = [
      "Q.V",
      "QV",
      "RESTRIÇÃO",
      "Com Restrição",
      "Restricao",
      "REPROVADO",
      "Reprovada",
      "CONDICIONADO",
      "Condicionada",
      "APROVADO",
      "Aprovada",
      "Crédito Aprovado",
    ];
    for (const nome of bloqueadas) {
      expect(ehEtapaBloqueadaParaCorretor({ nome })).toBe(true);
    }
  });

  it("permite etapas operacionais normais do corretor", () => {
    const livres = [
      "Novo",
      "Novo Lead",
      "Atendimento",
      "Visita agendada",
      "Nova avaliação",
      "Documentação pendente",
      "Faltando documentação",
      "Aguardando correspondente",
      "Em análise",
    ];
    for (const nome of livres) {
      expect(ehEtapaBloqueadaParaCorretor({ nome })).toBe(false);
    }
  });

  it("respeita incluirFinalizaCancela para Pré-cadastro sem travar 'Perdido' em Leads", () => {
    expect(ehEtapaBloqueadaParaCorretor({ nome: "Perdido", cancela: true }, { incluirFinalizaCancela: false })).toBe(false);
    expect(ehEtapaBloqueadaParaCorretor({ nome: "Cancelado", cancela: true }, { incluirFinalizaCancela: true })).toBe(true);
    expect(ehEtapaBloqueadaParaCorretor({ nome: "Finalizado", finaliza: true }, { incluirFinalizaCancela: true })).toBe(true);
  });
});
