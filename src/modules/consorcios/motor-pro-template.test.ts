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

  it("bate centavo por centavo com a planilha IMÓVEL 50% RED MENOR PARCELA (R$ 130.000 · juros R$ 36.400)", () => {
    const cenarioPlanilha = {
      ...PARAMETROS_PRO_PADRAO,
      modo: "NOVO" as const,
      valorCredito: 130_000,
      qtdCotas: 1,
      prazoMeses: 200,
      assembleiasRealizadas: 0,
      mesContemplacao: 1,
      taxaAdmPct: 24.8,
      fundoReservaPct: 2,
      taxaAdesaoPct: 1.2,
      modoAdesao: "PRIMEIRA" as const,
      seguroMensalPct: 0.061,
      redutorParcelaPct: 50,
      lanceEmbutidoPct: 25,
      lanceProprioPct: 0,
    };

    const rFixo25 = calcularSimulacaoPro({ ...cenarioPlanilha, correcaoAnualPct: 6 });
    expect(rFixo25.taxaTotalPct).toBe(28);
    expect(rFixo25.jurosTaxasValor).toBe(36_400);
    expect(rFixo25.seguroMensal).toBeCloseTo(101.5, 2);
    expect(rFixo25.parcelaBaseReduzidaSemSeguro).toBeCloseTo(492.7, 2);
    expect(rFixo25.parcelaBaseReduzida).toBeCloseTo(594.2, 2);
    expect(rFixo25.parcelaAdesaoCheiaSemSeguro).toBeCloseTo(2_052.7, 2);
    expect(rFixo25.parcelaAdesaoCheia).toBeCloseTo(2_154.2, 2);
    expect(rFixo25.parcelaInicial).toBeCloseTo(2_154.2, 2);
    expect(rFixo25.parcelaDiluida12SemSeguro).toBeCloseTo(622.7, 2);
    expect(rFixo25.parcelaDiluida12).toBeCloseTo(724.2, 2);
    expect(rFixo25.parcelaPosContemplacaoSemSeguro).toBeCloseTo(662.55, 2);
    expect(rFixo25.parcelaPosContemplacao).toBeCloseTo(764.05, 2);
    expect(rFixo25.totalPago).toBeCloseTo(154_200.8, 2);
    expect(rFixo25.totalPagoComIncc).toBeGreaterThan(rFixo25.totalPago);
    expect(rFixo25.totalReajusteIncc).toBeCloseTo(rFixo25.totalPagoComIncc - rFixo25.totalPago, 2);
    const ultima = rFixo25.tabelaMensal[rFixo25.tabelaMensal.length - 1];
    expect(Math.abs(ultima.totalPagoSemIncc - rFixo25.totalPago)).toBeLessThan(0.5);
    expect(Math.abs(ultima.totalPagoAcumulado - rFixo25.totalPagoComIncc)).toBeLessThan(0.5);

    const rFixo50 = calcularSimulacaoPro({ ...cenarioPlanilha, correcaoAnualPct: 0, lanceProprioPct: 25 });
    expect(rFixo50.parcelaPosContemplacaoSemSeguro).toBeCloseTo(499.23, 2);
    expect(rFixo50.parcelaPosContemplacao).toBeCloseTo(600.74, 2);
    expect(rFixo50.totalPagoComIncc).toBeCloseTo(rFixo50.totalPago, 2);
    expect(rFixo50.totalReajusteIncc).toBe(0);

    const rDiluida = calcularSimulacaoPro({ ...cenarioPlanilha, correcaoAnualPct: 0, modoAdesao: "DILUIDA_12", mesContemplacao: 15 });
    expect(rDiluida.parcelaInicial).toBeCloseTo(724.2, 2);
    expect(rDiluida.tabelaMensal[0].parcela).toBeCloseTo(724.2, 2);
    expect(rDiluida.tabelaMensal[11].parcela).toBeCloseTo(724.2, 2);
    expect(rDiluida.tabelaMensal[12].parcela).toBeCloseTo(594.2, 2);
    expect(rDiluida.totalPago).toBeCloseTo(154_200.8, 2);
    expect(Math.abs(rDiluida.tabelaMensal[199].totalPagoSemIncc - rDiluida.totalPago)).toBeLessThan(0.5);
  });

  it("suporta adesão em 1ª e 2ª parcelas (aba 1ª e 2ª COM ADESAO · Embracon Select)", () => {
    const r = calcularSimulacaoPro({
      ...PARAMETROS_PRO_PADRAO,
      modo: "NOVO",
      valorCredito: 180_000,
      qtdCotas: 1,
      prazoMeses: 225,
      assembleiasRealizadas: 75,
      mesContemplacao: 6,
      correcaoAnualPct: 0,
      taxaAdmPct: 14,
      fundoReservaPct: 2,
      taxaAdesaoPct: 2,
      modoAdesao: "DILUIDA_2",
      seguroMensalPct: 0.061,
      redutorParcelaPct: 25,
      lanceEmbutidoPct: 25,
      lanceProprioPct: 0,
    });

    expect(r.prazoEfetivo).toBe(150);
    expect(r.taxaTotalPct).toBe(18);
    expect(r.jurosTaxasValor).toBe(32_400);
    expect(r.seguroMensal).toBeCloseTo(129.56, 2);
    expect(r.parcelaDiluida2SemSeguro).toBeCloseTo(2_886, 2);
    expect(r.parcelaDiluida2).toBeCloseTo(3_015.56, 2);
    expect(r.parcelaBaseReduzidaSemSeguro).toBeCloseTo(1_086, 2);
    expect(r.parcelaBaseReduzida).toBeCloseTo(1_215.56, 2);
    expect(r.parcelaInicial).toBeCloseTo(3_015.56, 2);
    expect(r.tabelaMensal[0].parcela).toBeCloseTo(3_015.56, 2);
    expect(r.tabelaMensal[1].parcela).toBeCloseTo(3_015.56, 2);
    expect(r.tabelaMensal[2].parcela).toBeCloseTo(1_215.56, 2);
    expect(Math.abs(r.tabelaMensal[149].totalPagoSemIncc - r.totalPago)).toBeLessThan(0.5);
  });
});
