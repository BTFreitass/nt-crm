import { describe, expect, it } from "vitest";
import { CHAVES_MODULO_VALIDAS, detectarPresetAtivo, PRESETS_MODULOS_PERFIL } from "./modulos";

describe("presets de módulos", () => {
  it("contém apenas chaves de módulo válidas", () => {
    for (const preset of PRESETS_MODULOS_PERFIL) {
      for (const chave of preset.desativados) {
        expect(CHAVES_MODULO_VALIDAS.has(chave)).toBe(true);
      }
    }
  });

  it("detecta o preset ativo independente da ordem", () => {
    const mcmv = PRESETS_MODULOS_PERFIL.find((p) => p.id === "imobiliaria_mcmv")!;
    expect(detectarPresetAtivo([...mcmv.desativados].reverse())).toBe("imobiliaria_mcmv");
    expect(detectarPresetAtivo([])).toBe("completo");
    expect(detectarPresetAtivo(["ia"])).toBeNull();
  });
});
