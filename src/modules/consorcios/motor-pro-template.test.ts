import { describe, expect, it } from "vitest";
import { calcularSimulacaoPro, mesclarTemplateApresentacao, PARAMETROS_PRO_PADRAO } from "./motor-pro";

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

describe("calcularSimulacaoPro (parcela diluída em 12 meses)", () => {
  const base = {
    ...PARAMETROS_PRO_PADRAO,
    modo: "NOVO" as const,
    valorCredito: 130_000,
    qtdCotas: 1,
    prazoMeses: 200,
    assembleiasRealizadas: 0,
    mesContemplacao: 15,
    correcaoAnualPct: 0,
    taxaAdmPct: 24.8,
    fundoReservaPct: 2,
    taxaAdesaoPct: 1.2,
    seguroMensalPct: 0.061,
    redutorParcelaPct: 50,
  };

  it("dilui a adesão nas 12 primeiras parcelas quando modoAdesao = DILUIDA_12", () => {
    const r = calcularSimulacaoPro({ ...base, modoAdesao: "DILUIDA_12" });
    expect(r.modoAdesao).toBe("DILUIDA_12");
    expect(r.adesaoValor).toBe(1_560);
    expect(r.adesaoDiluidaMensal).toBe(130);
    expect(r.mesesDiluida12).toBe(12);
    expect(r.mesesAposDiluida12).toBe(188);
    expect(r.parcelaDiluida12 - r.parcelaBaseReduzida).toBeCloseTo(130, 2);
    expect(r.parcelaAdesaoCheia - r.parcelaBaseReduzida).toBeCloseTo(1_560, 2);
    expect(r.parcelaInicial).toBeCloseTo(r.parcelaDiluida12, 2);
    expect(r.tabelaMensal[0].parcela).toBeCloseTo(r.parcelaDiluida12, 2);
    expect(r.tabelaMensal[11].parcela).toBeCloseTo(r.parcelaDiluida12, 2);
    expect(r.tabelaMensal[12].parcela).toBeCloseTo(r.parcelaBaseReduzida, 2);
    expect(r.ofertaTripla[1].parcelaDiluida12).toBeCloseTo(r.parcelaDiluida12, 2);
  });

  it("calcula parcela diluída mesmo quando modoAdesao = PRIMEIRA (para exibição no resumo)", () => {
    const r = calcularSimulacaoPro({ ...base, modoAdesao: "PRIMEIRA" });
    expect(r.modoAdesao).toBe("PRIMEIRA");
    expect(r.adesaoValor).toBe(1_560);
    expect(r.parcelaInicial).toBeCloseTo(r.parcelaAdesaoCheia, 2);
    expect(r.parcelaDiluida12 - r.parcelaBaseReduzida).toBeCloseTo(130, 2);
    expect(r.tabelaMensal[0].parcela).toBeCloseTo(r.parcelaAdesaoCheia, 2);
    expect(r.tabelaMensal[1].parcela).toBeCloseTo(r.parcelaBaseReduzida, 2);
  });

  it("zera adesão quando modoAdesao = SEM_ADESAO", () => {
    const r = calcularSimulacaoPro({ ...base, modoAdesao: "SEM_ADESAO" });
    expect(r.modoAdesao).toBe("SEM_ADESAO");
    expect(r.adesaoValor).toBe(0);
    expect(r.parcelaDiluida12).toBeCloseTo(r.parcelaBaseReduzida, 2);
    expect(r.parcelaInicial).toBeCloseTo(r.parcelaBaseReduzida, 2);
  });

  it("separa total pago em valores de hoje do total projetado com INCC e preserva parcela reduzida no mês 1", () => {
    const cenario = {
      ...PARAMETROS_PRO_PADRAO,
      modo: "NOVO" as const,
      valorCredito: 130_000,
      qtdCotas: 1,
      prazoMeses: 200,
      assembleiasRealizadas: 1,
      mesContemplacao: 1,
      taxaAdmPct: 22,
      fundoReservaPct: 3,
      taxaAdesaoPct: 1.2,
      modoAdesao: "PRIMEIRA" as const,
      seguroMensalPct: 0.061,
      redutorParcelaPct: 50,
      lanceEmbutidoPct: 25,
      lanceProprioPct: 0,
    };
    const r = calcularSimulacaoPro({ ...cenario, correcaoAnualPct: 6 });
    expect(r.parcelaInicial).toBeCloseTo(r.parcelaAdesaoCheia, 2);
    expect(r.parcelaAdesaoCheia - r.parcelaDiluida12).toBeCloseTo(1_430, 2);
    expect(r.totalPago).toBeCloseTo(147_340.7, 2);
    expect(r.totalTaxas).toBeCloseTo(49_840.7, 2);
    expect(r.totalPagoComIncc).toBeGreaterThan(220_000);
    expect(r.totalReajusteIncc).toBeCloseTo(r.totalPagoComIncc - r.totalPago, 2);

    const rSem = calcularSimulacaoPro({ ...cenario, correcaoAnualPct: 0 });
    expect(rSem.totalPagoComIncc).toBeCloseTo(rSem.totalPago, 2);
    expect(rSem.totalReajusteIncc).toBe(0);
  });
});
