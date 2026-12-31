import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { resumoGerencial } from "@/modules/relatorios/relatorios.service";
import { listarEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { obterDashboardsExecutivos } from "@/modules/dashboard/dashboards.executivos.service";
import { importarLeadsCsv } from "@/modules/importacao/importacao.service";
import { definirPrecos } from "@/modules/precos/precos.service";

describe("Etapa 9 — Desempenho, índices e importação em blocos (9.1 a 9.5)", () => {
  let c: Cenario;

  beforeAll(async () => {
    c = await criarCenario();
    // Limpa eventual empresa temporária de benchmark anterior
    const bench = await prisma.empresa.findUnique({ where: { slug: "bench-etapa9-local" } });
    if (bench) {
      const where = { empresaId: bench.id };
      await prisma.chamadoAssistencia.deleteMany({ where });
      await prisma.boleto.deleteMany({ where });
      await prisma.comissao.deleteMany({ where });
      await prisma.reserva.deleteMany({ where });
      await prisma.preCadastro.deleteMany({ where });
      await prisma.interacao.deleteMany({ where });
      await prisma.lead.deleteMany({ where });
      await prisma.pessoa.deleteMany({ where });
      await prisma.unidade.deleteMany({ where });
      await prisma.bloco.deleteMany({ where });
      await prisma.etapa.deleteMany({ where });
      await prisma.empreendimento.deleteMany({ where });
      await prisma.correspondente.deleteMany({ where });
      await prisma.usuario.deleteMany({ where });
      await prisma.workflowSituacao.deleteMany({ where });
      await prisma.empresa.delete({ where: { id: bench.id } });
    }
  });

  afterAll(async () => {
    const E = c.empresas.empA.id;
    await prisma.tabelaPrecoItem.deleteMany({ where: { tabela: { empresaId: E } } });
    await prisma.tabelaPreco.deleteMany({ where: { empresaId: E } });
    await limparCenario(c);
  });

  it("9.4 preserva o índice único parcial Reserva_unidade_ativa_unica e cria todos os 9 novos índices", async () => {
    const indicesReserva = await prisma.$queryRaw<Array<{ indexname: string; indexdef: string }>>`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'Reserva'
    `;
    const parcial = indicesReserva.find((i) => i.indexname === "Reserva_unidade_ativa_unica");
    expect(parcial).toBeDefined();
    expect(parcial?.indexdef.toLowerCase()).toContain("unique index");
    expect(parcial?.indexdef.toLowerCase()).toContain("where (ativa = true)");

    const esperados = [
      "Lead_pessoaId_idx",
      "Lead_vencimentoEm_idx",
      "PreCadastro_leadId_idx",
      "PreCadastro_pessoaId_idx",
      "PreCadastro_empresaId_correspondenteId_idx",
      "Reserva_leadId_idx",
      "Reserva_pessoaId_idx",
      "Reserva_preCadastroId_idx",
      "Interacao_empresaId_usuarioId_idx",
    ];
    const todos = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY(${esperados})
    `;
    const nomes = new Set(todos.map((t) => t.indexname));
    for (const idx of esperados) {
      expect(nomes.has(idx), `Índice ausente: ${idx}`).toBe(true);
    }
  });

  it("9.3 agregações de resumoGerencial, listarEmpreendimentos e obterDashboardsExecutivos respeitam período e batem com o banco", async () => {
    const E = c.empresas.empA.id;
    const emp = await prisma.empreendimento.create({
      data: { empresaId: E, nome: "Residencial Perf 93", cidade: "Brasília", uf: "DF" },
    });
    const et = await prisma.etapa.create({ data: { empresaId: E, empreendimentoId: emp.id, nome: "Etapa 1", ordem: 1 } });
    const bl = await prisma.bloco.create({ data: { empresaId: E, etapaId: et.id, nome: "Bloco A", ordem: 1 } });
    await prisma.unidade.createMany({
      data: [
        { empresaId: E, blocoId: bl.id, numero: "101", tipologia: "2Q", areaPrivativa: 50, areaTotal: 65, situacao: "DISPONIVEL" },
        { empresaId: E, blocoId: bl.id, numero: "102", tipologia: "2Q", areaPrivativa: 50, areaTotal: 65, situacao: "VENDIDA" },
      ],
    });

    const emps = await listarEmpreendimentos(c.ctx.gestorA);
    const encontrado = emps.find((e) => e.id === emp.id);
    expect(encontrado?.totais.unidades).toBe(2);
    expect(encontrado?.totais.DISPONIVEL).toBe(1);
    expect(encontrado?.totais.VENDIDA).toBe(1);
    expect(encontrado?.totais.percentualVendido).toBe(50);

    const resumo = await resumoGerencial(c.ctx.gestorA);
    const dash = await obterDashboardsExecutivos(c.ctx.gestorA);
    expect(dash.kpis.totalLeads).toBe(resumo.totalLeads);
    expect(dash.kpis.qtdVendas).toBe(resumo.qtdVendas);

    // Filtro de período futuro deve retornar zero leads
    const futuro = new Date(Date.now() + 365 * 86_400_000);
    const resumoFuturo = await resumoGerencial(c.ctx.gestorA, { de: futuro });
    const dashFuturo = await obterDashboardsExecutivos(c.ctx.gestorA, { de: futuro });
    expect(resumoFuturo.totalLeads).toBe(0);
    expect(dashFuturo.kpis.totalLeads).toBe(0);
  });

  it("9.5 importarLeadsCsv processa em blocos e é idempotente ao reenviar a mesma planilha", async () => {
    const linhas = ["nome;telefone;email;origem"];
    for (let i = 1; i <= 50; i++) {
      linhas.push(`Lead Lote ${i};6198765${String(i).padStart(4, "0")};lote${i}@exemplo.invalid;Planilha`);
    }
    // Adiciona 1 linha inválida (sem telefone) para verificar relatório de falhas
    linhas.push("Sem Telefone;;semtel@exemplo.invalid;Planilha");
    const csvTexto = linhas.join("\n");

    const primeira = await importarLeadsCsv(c.ctx.gestorA, {
      csvTexto,
      empreendimentoId: null,
      origemPadrao: "Importação CSV",
      usarRoleta: false,
    });
    expect(primeira.importados).toBe(50);
    expect(primeira.lotesProcessados).toBe(2);
    expect(primeira.erros.length).toBeGreaterThanOrEqual(1);

    const totalAposPrimeira = await prisma.lead.count({ where: { empresaId: c.empresas.empA.id } });

    // Reenvia a MESMA planilha -> 0 novos leads criados (idempotência)
    const segunda = await importarLeadsCsv(c.ctx.gestorA, {
      csvTexto,
      empreendimentoId: null,
      origemPadrao: "Importação CSV",
      usarRoleta: false,
    });
    expect(segunda.importados).toBe(0);
    expect(segunda.duplicadosIgnorados).toBe(50);
    const totalAposSegunda = await prisma.lead.count({ where: { empresaId: c.empresas.empA.id } });
    expect(totalAposSegunda).toBe(totalAposPrimeira);
  });

  it("9.5 definirPrecos processa mais de 40 unidades em blocos corretamente", async () => {
    const E = c.empresas.empA.id;
    const emp = await prisma.empreendimento.create({
      data: { empresaId: E, nome: "Residencial Preco Lote", cidade: "Brasília", uf: "DF" },
    });
    const et = await prisma.etapa.create({ data: { empresaId: E, empreendimentoId: emp.id, nome: "Etapa 1", ordem: 1 } });
    const bl = await prisma.bloco.create({ data: { empresaId: E, etapaId: et.id, nome: "Torre B", ordem: 1 } });
    await prisma.unidade.createMany({
      data: Array.from({ length: 45 }, (_, i) => ({
        empresaId: E,
        blocoId: bl.id,
        numero: `B${String(i + 1).padStart(2, "0")}`,
        tipologia: "2Q",
        areaPrivativa: 55,
        areaTotal: 70,
        situacao: "DISPONIVEL" as const,
      })),
    });
    const unidades = await prisma.unidade.findMany({ where: { blocoId: bl.id }, select: { id: true } });
    const tabela = await prisma.tabelaPreco.create({
      data: {
        empresaId: E,
        empreendimentoId: emp.id,
        nome: "Tabela Lote",
        vigenciaInicio: new Date("2026-01-01"),
        vigenciaFim: new Date("2027-01-01"),
      },
    });

    const qtd = await definirPrecos(
      c.ctx.gestorA,
      tabela.id,
      unidades.map((u, idx) => ({ unidadeId: u.id, valor: 250_000 + idx * 1000 })),
    );
    expect(qtd).toBe(45);
    const salvos = await prisma.tabelaPrecoItem.count({ where: { tabelaId: tabela.id } });
    expect(salvos).toBe(45);
  });
});
