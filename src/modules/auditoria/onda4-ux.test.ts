import { describe, expect, it } from "vitest";
import { calcularForegroundContraste, estiloMarcaWhiteLabel } from "@/lib/cor-marca";
import { novoLeadSchema, camposObrigatoriosFaltandoCliente } from "@/modules/leads/leads.schema";

describe("Onda 4 — White-Label WCAG e Cadastro Rápido de Lead", () => {
  it("VIS-07 / VIS-08: calcula contraste acessível para cores claras (dourado Virtus) e escuras", () => {
    expect(calcularForegroundContraste("#CFA456")).toBe("#111111");
    expect(calcularForegroundContraste("#FACC15")).toBe("#111111");
    expect(calcularForegroundContraste("#1D4ED8")).toBe("#FFFFFF");
    expect(calcularForegroundContraste("#111827")).toBe("#FFFFFF");

    const estilo = estiloMarcaWhiteLabel("#CFA456") as Record<string, string> | undefined;
    expect(estilo?.["--primary"]).toBe("#CFA456");
    expect(estilo?.["--primary-foreground"]).toBe("#111111");
    expect(estiloMarcaWhiteLabel("cor-invalida")).toBeUndefined();
  });

  it("VIS-24: cadastro rápido de Lead aceita Nome + Telefone + Empreendimento, mantendo exigência completa no Pré-cadastro", () => {
    const rapido = novoLeadSchema.safeParse({
      nome: "Maria Oliveira",
      telefone: "(79) 99988-7766",
      empreendimentoId: "emp_123",
      origem: "Instagram",
    });
    expect(rapido.success).toBe(true);

    // Mas no Pré-cadastro os campos completos continuam obrigatórios
    const faltando = camposObrigatoriosFaltandoCliente({
      nome: "Maria Oliveira",
      telefone: "79999887766",
    });
    expect(faltando).toEqual(expect.arrayContaining(["CPF", "Data de nascimento", "RG", "Renda", "E-mail"]));
  });
});
