import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { atualizarStatusComissaoConsorcio, criarComissaoConsorcio } from "@/modules/consorcios/consorcio-pro.service";
import { calcularSimulacaoPro, PARAMETROS_PRO_PADRAO } from "@/modules/consorcios/motor-pro";
import { criarSimulacaoFinanciamento } from "@/modules/financiamento/financiamento.service";
import { calcularSimulacaoMcmv, validarPlanoEntradaMcmv } from "@/modules/financiamento/motor-mcmv";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;

beforeAll(async () => {
  c = await criarCenario();
});

afterAll(async () => {
  await prisma.comissaoConsorcio.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.simulacaoFinanciamento.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await limparCenario(c);
});

describe("Etapa 6: consórcio e financiamento", () => {
  it("6.2: grupos estruturados com prazos diferentes somam mês a mês (200m + 80m => parcela inicial R$ 4.305,00)", () => {
    const r = calcularSimulacaoPro({
      ...PARAMETROS_PRO_PADRAO,
      modo: "ESTRUTURADA",
      tipoContemplacao: "SORTEIO",
      modoAdesao: "SEM_ADESAO",
      taxaAdesaoPct: 0,
      seguroMensalPct: 0,
      correcaoAnualPct: 0,
      lanceProprioPct: 0,
      gruposEstruturados: [
        {
          id: "g1",
          administradora: "Ademicon",
          codigoGrupo: "G1",
          valorCredito: 200_000,
          qtdCotas: 1,
          prazoMeses: 200,
          taxaAdmPct: 21,
          fundoReservaPct: 2,
          redutorParcelaPct: 0,
          embutidoPct: 25, // em SORTEIO não pode descontar embutido!
        },
        {
          id: "g2",
          administradora: "Ademicon",
          codigoGrupo: "G2",
          valorCredito: 200_000,
          qtdCotas: 1,
          prazoMeses: 80,
          taxaAdmPct: 21,
          fundoReservaPct: 2,
          redutorParcelaPct: 0,
          embutidoPct: 25,
        },
      ],
    });

    // Grupo 1: 246.000 / 200 = 1.230,00 | Grupo 2: 246.000 / 80 = 3.075,00 | Total: 4.305,00
    expect(r.parcelaInicial).toBeCloseTo(4305, 2);
    expect(r.tabelaMensal[0].parcela).toBeCloseTo(4305, 2);
    // Após o mês 80, só o grupo 1 continua pagando (1.230,00)
    expect(r.tabelaMensal[80].parcela).toBeCloseTo(1230, 2);
    // Em SORTEIO não desconta lance embutido: crédito líquido = crédito total (400.000)
    expect(r.lanceEmbutidoValor).toBe(0);
    expect(r.creditoLiquido).toBe(400_000);
  });

  it("6.1 e 6.6: modo CONTEMPLADO preserva crédito líquido integral, expõe desembolso inicial e corrige coluna Sem INCC", () => {
    const r = calcularSimulacaoPro({
      ...PARAMETROS_PRO_PADRAO,
      modo: "CONTEMPLADO",
      lanceEmbutidoPct: 25, // ignorado no modo CONTEMPLADO
      correcaoAnualPct: 6,
      periodoReajusteMeses: 12,
      cartasContempladas: [
        {
          id: "c1",
          administradora: "Embracon",
          valorCredito: 300_000,
          valorAgio: 85_000,
          taxaTransferencia: 1_500,
          prazoRestante: 100,
          parcelaAtual: 2_000,
          seguroMensal: 100,
        },
      ],
    });

    expect(r.creditoTotal).toBe(300_000);
    expect(r.creditoLiquido).toBe(300_000);
    expect(r.lanceEmbutidoValor).toBe(0);
    expect(r.desembolsoInicial).toBe(86_500);
    // No mês 13 (após reajuste INCC de 6%), a parcela com INCC sobe, mas parcelaSemIncc continua exatamente 2.100,00!
    expect(r.tabelaMensal[12].parcela).toBeGreaterThan(2100);
    expect(r.tabelaMensal[12].parcelaSemIncc).toBe(2100);
    expect(r.totalPago).toBe(86_500 + 2100 * 100);
    expect(r.totalPagoComIncc).toBeGreaterThan(r.totalPago);
  });

  it("6.5: recusa prazo restante menor que 12 meses e avisa sobre saldo residual na contemplação tardia", () => {
    expect(() =>
      calcularSimulacaoPro({
        ...PARAMETROS_PRO_PADRAO,
        modo: "NOVO",
        prazoMeses: 100,
        assembleiasRealizadas: 95, // 5 meses restantes -> inválido!
      }),
    ).toThrow("Prazo restante inválido");

    expect(() =>
      calcularSimulacaoPro({
        ...PARAMETROS_PRO_PADRAO,
        modo: "CONTEMPLADO",
        cartasContempladas: [
          {
            id: "c-invalida",
            administradora: "Embracon",
            valorCredito: 100_000,
            valorAgio: 10_000,
            taxaTransferencia: 500,
            prazoRestante: 6,
            parcelaAtual: 1_000,
            seguroMensal: 0,
          },
        ],
      }),
    ).toThrow("Prazo restante inválido");

    // Contemplação no último mês com redutor de 50% deixa saldo devedor residual e gera aviso explícito
    const comResidual = calcularSimulacaoPro({
      ...PARAMETROS_PRO_PADRAO,
      modo: "NOVO",
      prazoMeses: 60,
      assembleiasRealizadas: 0,
      mesContemplacao: 60,
      redutorParcelaPct: 50,
      lanceEmbutidoPct: 0,
      lanceProprioPct: 0,
      correcaoAnualPct: 0,
    });
    expect(comResidual.saldoResidualFinal).toBeGreaterThan(0);
    expect(comResidual.avisos.some((a) => a.toLowerCase().includes("saldo devedor residual"))).toBe(true);
  });

  it("6.4: curva de subsídio MCMV é contínua e não sobe ao passar de R$ 3.200 para R$ 3.201", () => {
    const r3200 = calcularSimulacaoMcmv({
      valorImovel: 220_000,
      rendaFamiliar: 3_200,
      entrada: 20_000,
      fgts: 0,
      prazoMeses: 420,
      cotistaFgts: false,
    });
    const r3201 = calcularSimulacaoMcmv({
      valorImovel: 220_000,
      rendaFamiliar: 3_201,
      entrada: 20_000,
      fgts: 0,
      prazoMeses: 420,
      cotistaFgts: false,
    });
    expect(r3200.subsidio).toBeGreaterThanOrEqual(r3201.subsidio);
    expect(r3200.subsidio).toBe(32_000);
  });

  it("6.8: valida soma do plano de entrada, persiste com a simulação e só estorna comissão de consórcio se já estava paga", async () => {
    // Plano com soma divergente falha
    expect(() =>
      validarPlanoEntradaMcmv(15_000, {
        sinal: 10_000,
        qtdMensais: 10,
        valorMensal: 1_000,
        qtdIntermediarias: 0,
        valorIntermediaria: 0,
        chaves: 0,
      }),
    ).toThrow("soma das séries da entrada");

    // Plano válido é salvo junto da simulação de financiamento
    const sim = await criarSimulacaoFinanciamento({
      empresaId: c.empresas.empA.id,
      corretorId: c.usuarios.corretor1.id,
      clienteNome: "Cliente Plano Entrada",
      entradaCalculo: {
        valorImovel: 240_000,
        rendaFamiliar: 4_000,
        entrada: 15_000,
        fgts: 5_000,
        prazoMeses: 420,
        cotistaFgts: true,
      },
      planoEntrada: {
        sinal: 3_000,
        qtdMensais: 12,
        valorMensal: 1_000,
        qtdIntermediarias: 0,
        valorIntermediaria: 0,
        chaves: 0,
      },
    });
    expect(sim.planoEntrada).toEqual({
      sinal: 3_000,
      qtdMensais: 12,
      valorMensal: 1_000,
      qtdIntermediarias: 0,
      valorIntermediaria: 0,
      chaves: 0,
    });

    // Comissão PENDENTE cancelada -> valorEstorno deve ser 0 (nunca foi paga)
    const comNaoPagaId = await criarComissaoConsorcio(c.ctx.gestorA, {
      clienteNome: "Cliente Comissao Pendente",
      administradora: "Embracon",
      valorCredito: 200_000,
      comissaoReceberPct: 3,
      comissaoPagarPct: 1.5,
    });
    await atualizarStatusComissaoConsorcio(c.ctx.gestorA, comNaoPagaId, "CANCELADA", "Desistiu antes de pagar");
    const comNaoPaga = await prisma.comissaoConsorcio.findUniqueOrThrow({ where: { id: comNaoPagaId } });
    expect(Number(comNaoPaga.valorEstorno)).toBe(0);

    // Comissão PAGA e depois cancelada -> valorEstorno deve ser igual a valorPagar
    const comPagaId = await criarComissaoConsorcio(c.ctx.gestorA, {
      clienteNome: "Cliente Comissao Paga",
      administradora: "Embracon",
      valorCredito: 200_000,
      comissaoReceberPct: 3,
      comissaoPagarPct: 1.5,
    });
    await atualizarStatusComissaoConsorcio(c.ctx.gestorA, comPagaId, "PAGA");
    await atualizarStatusComissaoConsorcio(c.ctx.gestorA, comPagaId, "CANCELADA", "Cancelamento pós-pagamento");
    const comPaga = await prisma.comissaoConsorcio.findUniqueOrThrow({ where: { id: comPagaId } });
    expect(Number(comPaga.valorEstorno)).toBe(3000);
  });
});
