import { describe, expect, it } from "vitest";
import { classificarAlertaTrial, ehAniversarioNaData } from "./rotina-diaria.regras";

describe("rotina-diaria.regras", () => {
  it("detecta aniversário pelo dia/mês UTC e calcula idade", () => {
    const nasc = new Date("1996-12-27T00:00:00.000Z");
    expect(ehAniversarioNaData(nasc, "2026-12-27")).toEqual({ fazAniversario: true, idade: 30 });
    expect(ehAniversarioNaData(nasc, "2026-12-28")).toEqual({ fazAniversario: false, idade: 30 });
  });

  it("ignora idades inválidas", () => {
    const futuro = new Date("2026-12-27T00:00:00.000Z");
    expect(ehAniversarioNaData(futuro, "2026-12-27")).toEqual({ fazAniversario: true, idade: null });
  });

  it("classifica alertas de trial no fuso America/Sao_Paulo", () => {
    const agora = new Date("2026-12-27T12:00:00.000Z"); // 09:00 SP
    expect(classificarAlertaTrial(new Date("2026-12-30T15:00:00.000Z"), agora)).toEqual({ nivel: "D3", diasRestantes: 3 });
    expect(classificarAlertaTrial(new Date("2026-12-29T15:00:00.000Z"), agora)).toBeNull();
    expect(classificarAlertaTrial(new Date("2026-12-28T15:00:00.000Z"), agora)).toEqual({ nivel: "D1", diasRestantes: 1 });
    expect(classificarAlertaTrial(new Date("2026-12-27T23:00:00.000Z"), agora)).toEqual({ nivel: "HOJE", diasRestantes: 0 });
    expect(classificarAlertaTrial(new Date("2026-12-25T15:00:00.000Z"), agora)).toEqual({ nivel: "EXPIRADO", diasRestantes: -2 });
    expect(classificarAlertaTrial(new Date("2027-01-06T15:00:00.000Z"), agora)).toBeNull();
  });
});
