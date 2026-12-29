import { describe, expect, it } from "vitest";
import { simularConsorcioVirtus } from "./calculadora-consorcio";

describe("simularConsorcioVirtus (fórmulas da planilha real)", () => {
  it("calcula taxa total, valor total com taxas, seguro 0,061% e embutido 25% exatamente como a planilha", () => {
    const r = simularConsorcioVirtus({
      valorCarta: 60_000,
      taxaAdmPct: 18.5,
      taxaAdesaoPct: 0.5,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 60,
      prazoRestante: 60,
      reducaoParcelaPct: 50,
      embutidoPct: 25,
      lanceLivreProprio: 15_000,
      mesContemplacao: 6,
    });

    expect(r.taxaTotalPct).toBe(22);
    expect(r.totalTaxasReais).toBe(13_200);
    expect(r.valorTotalComTaxas).toBe(73_200);
    expect(r.seguroMensalReais).toBeCloseTo(44.65, 2);
    expect(r.embutidoValor).toBe(15_000);
    expect(r.creditoLiberado).toBe(45_000);
    expect(r.adesaoReais).toBe(300);
    expect(r.primeiraParcelaSemSeguro).toBeCloseTo(1_000, 2);
    expect(r.primeiraParcelaComSeguro).toBeCloseTo(1_044.65, 2);
    expect(r.parcelaBaseSemSeguro).toBeCloseTo(700, 2);
    expect(r.parcelaBaseComSeguro).toBeCloseTo(744.65, 2);
    expect(r.cenarios).toHaveLength(5);
    expect(r.cenarios[0].chave).toBe("SORTEIO");
    expect(r.cenarios[0].parcelaSemSeguro).toBeCloseTo(1_272.22, 2);
    expect(r.cenarios[0].parcelaComSeguro).toBeCloseTo(1_316.87, 2);
    expect(r.cenarios[1].lanceProprio).toBe(0);
    expect(r.cenarios[1].lanceEmbutido).toBe(15_000);
    expect(r.cenarios[1].parcelaSemSeguro).toBeCloseTo(994.44, 2);
    expect(r.cenarios[1].parcelaComSeguro).toBeCloseTo(1_039.1, 2);
    expect(r.cenarios[2].lanceTotal).toBe(30_000);
  });

  it("bate com todas as demais abas da planilha (Acesso, Vantagem, Reposição 3.0, Normal, Pesados, Imóvel 50% e 1ª/2ª Adesão)", () => {
    // Aba 2: TAB. ACESSO (50k, 22% + 3%, 100m, Red 50%, mês 5)
    const acesso = simularConsorcioVirtus({
      valorCarta: 50_000,
      taxaAdmPct: 22,
      taxaAdesaoPct: 0,
      modoAdesao: "SEM_ADESAO",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 20,
      prazoRestante: 100,
      reducaoParcelaPct: 50,
      embutidoPct: 25,
      lanceLivreProprio: 20_000,
      mesContemplacao: 5,
    });
    expect(acesso.parcelaBaseSemSeguro).toBeCloseTo(367.5, 2);
    expect(acesso.parcelaBaseComSeguro).toBeCloseTo(405.63, 2);
    expect(acesso.cenarios[0].parcelaSemSeguro).toBeCloseTo(638.55, 2);
    expect(acesso.cenarios[0].parcelaComSeguro).toBeCloseTo(676.68, 2);

    // Aba 3: TAB. VANTAGEM (50k, 12% + 1% + 3%, 60m, Red 25%, mês 1)
    const vantagem = simularConsorcioVirtus({
      valorCarta: 50_000,
      taxaAdmPct: 12,
      taxaAdesaoPct: 1,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 60,
      prazoRestante: 60,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 20_250,
      mesContemplacao: 1,
    });
    expect(vantagem.primeiraParcelaSemSeguro).toBeCloseTo(1_243.75, 2);
    expect(vantagem.primeiraParcelaComSeguro).toBeCloseTo(1_279.13, 2);
    expect(vantagem.parcelaBaseSemSeguro).toBeCloseTo(743.75, 2);
    expect(vantagem.cenarios[0].parcelaSemSeguro).toBeCloseTo(961.97, 2);
    expect(vantagem.cenarios[1].parcelaSemSeguro).toBeCloseTo(750.11, 2);

    // Aba 4: TAB. REPESIÇÃO 3.0 (500k, 12% + 1% + 3%, 40 real / 36 rest, Red 25%, mês 1)
    const reposicao = simularConsorcioVirtus({
      valorCarta: 500_000,
      taxaAdmPct: 12,
      taxaAdesaoPct: 1,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 40,
      prazoRestante: 36,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 0,
      mesContemplacao: 1,
    });
    expect(reposicao.primeiraParcelaSemSeguro).toBeCloseTo(17_395.83, 2);
    expect(reposicao.primeiraParcelaComSeguro).toBeCloseTo(17_749.63, 2);
    expect(reposicao.parcelaBaseSemSeguro).toBeCloseTo(12_395.83, 2);
    expect(reposicao.cenarios[0].parcelaSemSeguro).toBeCloseTo(16_074.4, 2);
    expect(reposicao.cenarios[1].parcelaSemSeguro).toBeCloseTo(12_502.98, 2);
    expect(reposicao.cenarios[4].lanceTotal).toBeCloseTo(230_263.16, 2);
    expect(reposicao.cenarios[4].lanceProprio).toBeCloseTo(105_263.16, 2);
    expect(reposicao.cenarios[4].parcelaSemSeguro).toBeCloseTo(9_495.46, 2);
    expect(reposicao.cenarios[4].parcelaComSeguro).toBeCloseTo(9_849.26, 2);

    // Aba 5: TAB. NORMAL (50k, 21% + 0% + 3%, 60m, Red 25%, mês 6)
    const normal = simularConsorcioVirtus({
      valorCarta: 50_000,
      taxaAdmPct: 21,
      taxaAdesaoPct: 0,
      modoAdesao: "SEM_ADESAO",
      fundoReservaPct: 3,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 60,
      prazoRestante: 60,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 15_000,
      mesContemplacao: 6,
    });
    expect(normal.parcelaBaseSemSeguro).toBeCloseTo(818.75, 2);
    expect(normal.cenarios[0].parcelaSemSeguro).toBeCloseTo(1_057.18, 2);
    expect(normal.cenarios[1].parcelaSemSeguro).toBeCloseTo(825.69, 2);

    // Aba 6: TAB. PESADOS (450k, 11% + 1% + 1%, 120m, Red 35%, Emb 35%, mês 10)
    const pesados = simularConsorcioVirtus({
      valorCarta: 450_000,
      taxaAdmPct: 11,
      taxaAdesaoPct: 1,
      modoAdesao: "PRIMEIRA",
      fundoReservaPct: 1,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 0,
      prazoRestante: 120,
      reducaoParcelaPct: 35,
      embutidoPct: 35,
      lanceLivreProprio: 30_000,
      mesContemplacao: 10,
    });
    expect(pesados.primeiraParcelaSemSeguro).toBeCloseTo(7_374.38, 2);
    expect(pesados.primeiraParcelaComSeguro).toBeCloseTo(7_684.56, 2);
    expect(pesados.parcelaBaseSemSeguro).toBeCloseTo(2_874.38, 2);
    expect(pesados.cenarios[0].parcelaSemSeguro).toBeCloseTo(4_320.51, 2);
    expect(pesados.cenarios[0].parcelaComSeguro).toBeCloseTo(4_630.7, 2);

    // Aba 8: 1ª e 2ª COM ADESAO (180k, 14% + 2% em 1ª/2ª + 2%, 75 real / 150 rest, Red 25%)
    const select = simularConsorcioVirtus({
      valorCarta: 180_000,
      taxaAdmPct: 14,
      taxaAdesaoPct: 2,
      modoAdesao: "DILUIDA_2",
      fundoReservaPct: 2,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 75,
      prazoRestante: 150,
      reducaoParcelaPct: 25,
      embutidoPct: 25,
      lanceLivreProprio: 45_000,
      mesContemplacao: 2,
    });
    expect(select.taxaTotalPct).toBe(18);
    expect(select.totalTaxasReais).toBe(32_400);
    expect(select.seguroMensalReais).toBeCloseTo(129.56, 2);
    expect(select.primeiraParcelaSemSeguro).toBeCloseTo(2_886, 2);
    expect(select.primeiraParcelaComSeguro).toBeCloseTo(3_015.56, 2);
    expect(select.parcelaBaseSemSeguro).toBeCloseTo(1_086, 2);
    expect(select.parcelaBaseComSeguro).toBeCloseTo(1_215.56, 2);
    expect(select.demaisParcelasQtd).toBe(148);
    expect(select.cenarios[4].lanceTotal).toBeCloseTo(119_200, 2);
    expect(select.cenarios[4].lanceProprio).toBeCloseTo(74_200, 2);
  });

  it("calcula adesão diluída da 1ª à 12ª parcela corretamente", () => {
    const r = simularConsorcioVirtus({
      valorCarta: 130_000,
      taxaAdmPct: 24.8,
      taxaAdesaoPct: 1.2,
      modoAdesao: "DILUIDA_12",
      fundoReservaPct: 2,
      seguroMensalPct: 0.061,
      assembleiasRealizadas: 0,
      prazoRestante: 200,
      reducaoParcelaPct: 50,
      embutidoPct: 25,
      lanceLivreProprio: 32_500,
      mesContemplacao: 6,
    });

    expect(r.taxaTotalPct).toBe(28);
    expect(r.valorTotalComTaxas).toBe(166_400);
    expect(r.seguroMensalReais).toBeCloseTo(101.5, 2);
    expect(r.adesaoReais).toBe(1_560);
    expect(r.primeiraParcelaSemSeguro - r.parcelaBaseSemSeguro).toBeCloseTo(130, 1);
  });
});
