import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dataExtensoSP, inicioDoDia } from "@/lib/datas";
import { parsePercentual, parseValorMonetario } from "@/lib/numero";
import { prisma } from "@/lib/prisma";
import { parsearCsvLeads } from "@/modules/importacao/importacao.parser";
import { listarFinanceiro } from "@/modules/operacional/operacional.service";
import { tabelaSchema } from "@/modules/precos/precos.schema";
import { salvarTabela, tabelaEstaVigente, tabelaVigente } from "@/modules/precos/precos.service";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;

beforeAll(async () => {
  c = await criarCenario();
});

afterAll(async () => {
  await prisma.lancamentoFinanceiro.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await limparCenario(c);
});

describe("Etapa 4: valores em dinheiro e datas", () => {
  it("4.1: parseValorMonetario trata corretamente formato BR, milhar, decimal com ponto e rejeita ambíguos", () => {
    expect(parseValorMonetario("1.500,50")).toBe(1500.5);
    expect(parseValorMonetario("R$ 250.000,00")).toBe(250000);
    expect(parseValorMonetario("1500,5")).toBe(1500.5);
    expect(parseValorMonetario("1.500")).toBe(1500);
    expect(parseValorMonetario("1.500.000")).toBe(1500000);
    expect(parseValorMonetario("1500.50")).toBe(1500.5);
    expect(parseValorMonetario("1500.5")).toBe(1500.5);
    expect(parseValorMonetario("1500")).toBe(1500);

    // Qualquer formato inválido/ambíguo deve gerar NaN (erro de validação, nunca zero silencioso)
    expect(Number.isNaN(parseValorMonetario("1.500.50"))).toBe(true);
    expect(Number.isNaN(parseValorMonetario("12.3456"))).toBe(true);
    expect(Number.isNaN(parseValorMonetario("abc"))).toBe(true);
    expect(Number.isNaN(parseValorMonetario(""))).toBe(true);
    expect(Number.isNaN(parseValorMonetario("1,5,0"))).toBe(true);
  });

  it("4.1: parsePercentual interpreta 7.125 como decimal (não milhar)", () => {
    expect(parsePercentual("7.125")).toBe(7.125);
    expect(parsePercentual("7,125")).toBe(7.125);
    expect(parsePercentual("10,99%")).toBe(10.99);
    expect(parsePercentual("0.8")).toBe(0.8);
    expect(Number.isNaN(parsePercentual("1.2.3"))).toBe(true);
  });

  it("4.1: parser CSV de leads interpreta renda 1500.50 corretamente sem multiplicar por 100", () => {
    const csv = "nome;telefone;renda\nCliente Teste;61999998888;1500.50\nCliente BR;61988887777;4.500,75";
    const res = parsearCsvLeads(csv);
    expect(res.validos).toHaveLength(2);
    expect(res.validos[0].rendaFamiliar).toBe(1500.5);
    expect(res.validos[1].rendaFamiliar).toBe(4500.75);
  });

  it("4.2: tabela de preço com vigenciaFim fica vigente entre 21h e 23:59 de Brasília do último dia e vence às 00:00 do dia seguinte", async () => {
    const emp = await prisma.empreendimento.create({
      data: { empresaId: c.empresas.empA.id, nome: "Residencial Vigência SP", cidade: "Brasília", uf: "DF" },
    });

    const parsed = tabelaSchema.parse({
      empreendimentoId: emp.id,
      nome: "Tabela Maio",
      vigenciaInicio: "2026-05-01",
      vigenciaFim: "2026-05-31",
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });
    expect(parsed.vigenciaInicio.toISOString()).toBe(inicioDoDia("2026-05-01").toISOString());
    expect(parsed.vigenciaFim?.toISOString()).toBe(inicioDoDia("2026-05-31").toISOString());

    const tabelaId = await salvarTabela(c.ctx.gestorA, null, {
      empreendimentoId: emp.id,
      nome: "Tabela Maio",
      vigenciaInicio: "2026-05-01",
      vigenciaFim: "2026-05-31",
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });
    const t = await prisma.tabelaPreco.findUniqueOrThrow({ where: { id: tabelaId } });

    // 22:30 de Brasília do último dia (01:30 UTC do dia 01/06) -> AINDA VIGENTE!
    const ultimoDia22h30BRT = new Date("2026-05-31T22:30:00-03:00");
    expect(tabelaEstaVigente(t, ultimoDia22h30BRT)).toBe(true);
    const achouNoUltimoDia = await tabelaVigente(c.empresas.empA.id, emp.id, ultimoDia22h30BRT);
    expect(achouNoUltimoDia?.id).toBe(tabelaId);

    // 23:59:59 de Brasília do último dia -> AINDA VIGENTE!
    const ultimoDia23h59BRT = new Date("2026-05-31T23:59:59-03:00");
    expect(tabelaEstaVigente(t, ultimoDia23h59BRT)).toBe(true);
    expect((await tabelaVigente(c.empresas.empA.id, emp.id, ultimoDia23h59BRT))?.id).toBe(tabelaId);

    // 00:00:00 de Brasília do dia seguinte -> VENCIDA!
    const diaSeguinte00hBRT = new Date("2026-06-01T00:00:00-03:00");
    expect(tabelaEstaVigente(t, diaSeguinte00hBRT)).toBe(false);
    expect(await tabelaVigente(c.empresas.empA.id, emp.id, diaSeguinte00hBRT)).toBeNull();
  });

  it("4.3: dataExtensoSP mantém a data de Brasília entre 21h e meia-noite (quando UTC já virou o dia)", () => {
    // 22:30 BRT do dia 10/07/2026 é 01:30 UTC do dia 11/07/2026
    const noiteBRT = new Date("2026-07-10T22:30:00-03:00");
    expect(noiteBRT.getUTCDate()).toBe(11);
    expect(dataExtensoSP(noiteBRT)).toBe("10 de julho de 2026");
  });

  it("4.4: resumo financeiro soma TODOS os lançamentos no banco mesmo com mais de 120 registros", async () => {
    const baseData = inicioDoDia("2026-08-01");
    await prisma.lancamentoFinanceiro.createMany({
      data: Array.from({ length: 130 }, (_, i) => ({
        empresaId: c.empresas.empA.id,
        tipo: "RECEITA",
        categoria: "Taxa",
        descricao: `Lançamento ${i + 1}`,
        valor: 100.1,
        vencimento: baseData,
        status: "PAGO",
      })),
    });

    const { itens, resumo } = await listarFinanceiro(c.ctx.gestorA);
    expect(itens.length).toBe(120);
    // 130 * 100.10 = 13013.00 (se somasse só os 120 itens daria 12012.00)
    expect(resumo.receitasPagas).toBe(13013);
    expect(resumo.saldoRealizado).toBe(13013);
  });
});
