import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { Contexto } from "@/lib/scope";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { PADROES } from "@/modules/workflow/padroes";
import { mover } from "@/modules/workflow/workflow.service";
import { aprovarReserva, criarReserva, marcarContratoAssinado } from "@/modules/reservas/reservas.service";
import { atualizarRepasse, indicadoresRepasse, listarRepasses } from "./repasses.service";
import { informarNotaFiscal, listarComissoes, pagarEmLote } from "@/modules/comissoes/comissoes.service";

let c: Cenario;
let ctxCorr: Contexto;
const sit: Record<string, Record<string, string>> = {};
const series = [
  { tipo: "SINAL" as const, percentual: 20, parcelas: 1, inicioMeses: 0 },
  { tipo: "FINANCIAMENTO" as const, percentual: 80, parcelas: 1, inicioMeses: 30 },
];

beforeAll(async () => {
  c = await criarCenario();
  const E = c.empresas.empA.id;
  const emp = await prisma.empreendimento.create({ data: { empresaId: E, nome: "Emp Ciclo", cidade: "Aracaju", uf: "SE", imobiliarias: { create: { imobiliariaId: c.usuarios.gerenteX.imobiliariaId! } } } });
  const corr = await prisma.correspondente.create({ data: { empresaId: E, razaoSocial: "CCA Ciclo", cnpj: `7${Date.now()}`, empreendimentos: { create: { empreendimentoId: emp.id } } } });
  const usuarioCorr = await prisma.usuario.create({ data: { empresaId: E, nome: "Analista Ciclo", email: `ciclo-${Date.now()}@t.com`, senhaHash: "x", correspondenteId: corr.id, perfis: { create: { perfil: "CORRESPONDENTE" } } } });
  ctxCorr = { usuarioId: usuarioCorr.id, empresaId: E, perfil: "CORRESPONDENTE", imobiliariaId: null, correspondenteId: corr.id };
  const etapa = await prisma.etapa.create({ data: { empresaId: E, empreendimentoId: emp.id, nome: "E1" } });
  const bloco = await prisma.bloco.create({ data: { empresaId: E, etapaId: etapa.id, nome: "A" } });
  const u = await prisma.unidade.create({ data: { empresaId: E, blocoId: bloco.id, numero: "01", tipologia: "Casa", areaPrivativa: 50, areaTotal: 55 } });
  await prisma.tabelaPreco.create({ data: { empresaId: E, empreendimentoId: emp.id, nome: "T", vigenciaInicio: new Date("2026-01-01"), itens: { create: { unidadeId: u.id, valor: 250_000 } }, series: { create: series } } });
  await prisma.usuarioPerfil.createMany({ data: [{ usuarioId: c.usuarios.corretor1.id, perfil: "CORRETOR" }] });
  await prisma.pessoa.update({ where: { id: c.leads.lead1.pessoaId }, data: { cpf: "39053344705" } });
  await prisma.comissaoRegra.create({ data: { empresaId: E, nome: "Geral", percentualImobiliaria: 4, percentualCorretor: 1.5 } });
  for (const processo of ["RESERVA", "REPASSE", "COMISSAO"] as const) {
    sit[processo] = {};
    for (const [i, s] of PADROES[processo].entries()) {
      const criada = await prisma.workflowSituacao.create({
        data: { empresaId: E, processo, nome: s.nome, cor: s.cor, ordem: i, prazoHoras: s.prazoHoras, finaliza: !!s.finaliza, cancela: !!s.cancela, camposObrigatorios: s.campos ?? [], documentosObrigatorios: [], perfisPermitidos: s.perfis ?? [] },
      });
      sit[processo][s.nome] = criada.id;
    }
  }
  const reservaId = await criarReserva(c.ctx.corretor1, { unidadeId: u.id, leadId: c.leads.lead1.id, valorTotal: 250000, series });
  await prisma.pessoa.update({ where: { id: c.leads.lead1.pessoaId }, data: { endereco: "Rua A" } });
  await aprovarReserva(c.ctx.gestorA, reservaId);
  await marcarContratoAssinado(c.ctx.gestorA, reservaId, true);
  await mover(c.ctx.gestorA, "Reserva", reservaId, sit.RESERVA["Vendida"]);
});
afterAll(async () => {
  await limparCenario(c);
});

describe("ciclo pós-venda: repasse e comissões", () => {
  it("a venda abriu o repasse com o valor financiado e gerou as comissões pela regra", async () => {
    const reps = await listarRepasses(ctxCorr, {});
    expect(reps.total).toBe(1);
    expect(Number(reps.itens[0].valorFinanciado)).toBe(200000);
    const com = await listarComissoes(c.ctx.gestorA, {});
    expect(com.itens.map((x) => [x.beneficiario, Number(x.valor)]).sort()).toEqual([["CORRETOR", 3750], ["IMOBILIARIA", 10000]]);
    expect(com.aReceber).toBe(13750);
  });

  it("escopo: corretor vê só a própria comissão; outro corretor não vê o repasse", async () => {
    expect((await listarComissoes(c.ctx.corretor1, {})).itens.map((x) => x.beneficiario)).toEqual(["CORRETOR"]);
    expect((await listarRepasses(c.ctx.corretor2, {})).total).toBe(0);
    expect((await listarRepasses(c.ctx.corretor1, {})).total).toBe(1);
  });

  it("comissão não libera antes do repasse concluído", async () => {
    const com = (await listarComissoes(c.ctx.gestorA, {})).itens[0];
    await expect(mover(c.ctx.gestorA, "Comissao", com.id, sit.COMISSAO["Liberada"])).rejects.toThrow("Repasse concluído");
  });

  it("correspondente conduz o repasse até o recurso liberado (campos exigidos por etapa)", async () => {
    const rp = (await listarRepasses(ctxCorr, {})).itens[0];
    await expect(mover(c.ctx.corretor1, "Repasse", rp.id, sit.REPASSE["Engenharia / avaliação"])).rejects.toThrow("Seu perfil não pode");
    await expect(mover(c.ctx.gestorA, "Repasse", rp.id, sit.REPASSE["Engenharia / avaliação"])).rejects.toThrow("Valor de avaliação");
    await atualizarRepasse(ctxCorr, rp.id, { valorFinanciado: "200.000", valorAvaliacao: "260.000", banco: "Caixa", numeroContrato: "8.4444.1", dataAssinatura: "2026-12-10", dataRegistro: "2027-01-10", dataLiberacao: "2027-01-20" });
    for (const etapa of ["Engenharia / avaliação", "Conformidade", "Emissão do contrato", "Assinatura", "Registro em cartório", "Recurso liberado"]) {
      await mover(ctxCorr, "Repasse", rp.id, sit.REPASSE[etapa]);
    }
    const ind = await indicadoresRepasse(ctxCorr);
    expect(ind).toMatchObject({ abertos: 0, liberados: 1, valorLiberado: 200000 });
  });

  it("gestor libera; imobiliária informa NF; gestor paga em lote", async () => {
    const com = (await listarComissoes(c.ctx.gestorA, {})).itens;
    for (const x of com) {
      await mover(c.ctx.gestorA, "Comissao", x.id, sit.COMISSAO["Liberada"]);
      await mover(c.ctx.gestorA, "Comissao", x.id, sit.COMISSAO["Aguardando nota fiscal"]);
    }
    const daImob = com.find((x) => x.beneficiario === "IMOBILIARIA")!;
    await informarNotaFiscal(c.ctx.gerenteX, daImob.id, "NF 123");
    expect((await prisma.comissao.findUniqueOrThrow({ where: { id: daImob.id } })).situacaoId).toBe(sit.COMISSAO["Nota fiscal recebida"]);

    await expect(pagarEmLote(c.ctx.gerenteX, [daImob.id], "Lote", "2027-02-01")).rejects.toThrow("Somente o gestor");
    const r = await pagarEmLote(c.ctx.gestorA, com.map((x) => x.id), "Comissões fevereiro", "2027-02-01");
    expect(r).toMatchObject({ total: 13750, quantidade: 2 });
    const final = await listarComissoes(c.ctx.gestorA, {});
    expect(final).toMatchObject({ aReceber: 0, pagas: 13750 });
    await expect(pagarEmLote(c.ctx.gestorA, [daImob.id], "De novo", "2027-02-02")).rejects.toThrow("já pagas");
  });
});
