import { describe, expect, it } from "vitest";
import { gerarCsv } from "./csv";

describe("exportador CSV", () => {
  it("gera CSV com BOM UTF-8, separador ponto e vírgula, escape de aspas e proteção contra fórmulas", () => {
    const csv = gerarCsv(
      ["Nome", "Observação", "Valor"],
      [
        ["Maria Silva", 'Unidade "101"; Torre A', 250000],
        ["João", null, 0],
        ["=1+1", "+cmd", -150.25],
      ],
    );
    expect(csv.startsWith('\uFEFF"Nome";"Observação";"Valor"\r\n')).toBe(true);
    expect(csv).toContain('"Maria Silva";"Unidade ""101""; Torre A";"250000"');
    expect(csv).toContain('"João";"";"0"');
    expect(csv).toContain(`"'=1+1";"'+cmd";"-150.25"`);
  });
});
