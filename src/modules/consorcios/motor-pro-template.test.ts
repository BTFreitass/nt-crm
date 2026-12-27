import { describe, expect, it } from "vitest";
import { mesclarTemplateApresentacao, PARAMETROS_PRO_PADRAO } from "./motor-pro";

describe("mesclarTemplateApresentacao", () => {
  it("retorna a base quando o template é inválido", () => {
    expect(mesclarTemplateApresentacao(PARAMETROS_PRO_PADRAO, null)).toBe(PARAMETROS_PRO_PADRAO);
    expect(mesclarTemplateApresentacao(PARAMETROS_PRO_PADRAO, "x")).toBe(PARAMETROS_PRO_PADRAO);
    expect(mesclarTemplateApresentacao(PARAMETROS_PRO_PADRAO, [])).toBe(PARAMETROS_PRO_PADRAO);
  });

  it("mescla visual e textos preservando os demais parâmetros", () => {
    const r = mesclarTemplateApresentacao(PARAMETROS_PRO_PADRAO, {
      corApresentacao: "#e3261c",
      taglineConsultor: "Tagline X",
      fraseCapa: "Capa X",
      fraseCredibilidade: "Cred X",
      kpisCredibilidade: [{ valor: "1", unidade: "+", label: "a" }, { valor: 2 }],
      slidesExtras: [
        { id: "s1", titulo: "T", conteudo: "C", posicao: "ANTES_PROPOSTA" },
        { titulo: "sem id" },
      ],
    });
    expect(r.corApresentacao).toBe("#e3261c");
    expect(r.taglineConsultor).toBe("Tagline X");
    expect(r.fraseCapa).toBe("Capa X");
    expect(r.fraseCredibilidade).toBe("Cred X");
    expect(r.kpisCredibilidade).toHaveLength(1);
    expect(r.slidesExtras).toHaveLength(1);
    expect(r.valorCredito).toBe(PARAMETROS_PRO_PADRAO.valorCredito);
    expect(r.prazoMeses).toBe(PARAMETROS_PRO_PADRAO.prazoMeses);
  });
});
