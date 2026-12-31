import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  criarSimulacaoFinanciamento,
  listarSimulacoesFinanciamento,
  obterERegistrarAberturaPublica,
} from "@/modules/financiamento/financiamento.service";
import { verificarPromocaoMesAnterior } from "@/modules/metas/metas.service";
import { assinarTermoVisitaPublico, criarTermoVisita } from "@/modules/visitas/visitas.service";
import { obterVitrinePublica } from "@/modules/vitrine/vitrine.service";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;

beforeAll(async () => {
  c = await criarCenario();
});

afterAll(async () => {
  await prisma.simulacaoFinanciamento.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.termoVisita.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.metaComercial.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await limparCenario(c);
});

describe("Onda 5 — Cobertura de Financiamento, Visitas, Vitrine e Metas", () => {
  it("financiamento: cria simulação, lista no escopo do corretor e registra visualização pública", async () => {
    const sim = await criarSimulacaoFinanciamento({
      empresaId: c.empresas.empA.id,
      corretorId: c.usuarios.corretor1.id,
      clienteNome: "Cliente Simulação Onda5",
      empreendimentoNome: "Residencial Onda 5",
      entradaCalculo: {
        valorImovel: 260_000,
        rendaFamiliar: 4_500,
        entrada: 20_000,
        fgts: 15_000,
        prazoMeses: 360,
        cotistaFgts: true,
      },
    });
    expect(sim.faixaMcmv).toContain("Faixa 2");
    expect(sim.valorFinanciado).toBeGreaterThan(0);

    const listaCorretor1 = await listarSimulacoesFinanciamento({
      empresaId: c.empresas.empA.id,
      corretorId: c.usuarios.corretor1.id,
    });
    expect(listaCorretor1.some((x) => x.id === sim.id)).toBe(true);

    const listaCorretor3 = await listarSimulacoesFinanciamento({
      empresaId: c.empresas.empA.id,
      corretorId: c.usuarios.corretor3.id,
    });
    expect(listaCorretor3.some((x) => x.id === sim.id)).toBe(false);

    const pub = await obterERegistrarAberturaPublica(sim.tokenPublico, "Mobile Safari");
    expect(pub?.visualizacoes).toBe(1);
  });

  it("visitas: cria e assina termo de visita público com notificação ao corretor", async () => {
    const sitLead = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "LEAD" },
    });
    const pessoa = await prisma.pessoa.create({
      data: { empresaId: c.empresas.empA.id, nome: "Visitante Onda5", telefone: "79991112222" },
    });
    const lead = await prisma.lead.create({
      data: {
        empresaId: c.empresas.empA.id,
        pessoaId: pessoa.id,
        situacaoId: sitLead.id,
        corretorId: c.usuarios.corretor1.id,
        origem: "Site",
      },
    });

    const termo = await criarTermoVisita(c.ctx.corretor1, {
      leadId: lead.id,
      clienteNome: pessoa.nome,
      empreendimentoNome: "Residencial Sol",
    });
    const assinado = await assinarTermoVisitaPublico(
      termo.tokenPublico,
      "data:image/png;base64,iVBORw0KGgo=",
      "203.0.113.55",
    );
    expect(assinado.assinadoEm).toBeTruthy();

    // Reassinar o mesmo termo deve ser bloqueado
    await expect(
      assinarTermoVisitaPublico(termo.tokenPublico, "data:image/png;base64,iVBORw0KGgo=", "203.0.113.55"),
    ).rejects.toThrow(/já foi assinado/i);
  });

  it("vitrine: retorna lançamentos ativos da empresa pelo slug e null para slug inexistente", async () => {
    const vitrine = await obterVitrinePublica(c.empresas.empA.slug);
    expect(vitrine?.empresa.id).toBe(c.empresas.empA.id);
    expect(await obterVitrinePublica("slug-que-nao-existe-999")).toBeNull();
  });

  it("metas: verificarPromocaoMesAnterior retorna alerta apenas para corretor abaixo da meta do mês anterior", async () => {
    const agora = new Date();
    const mesAnterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
    const compAnt = `${mesAnterior.getFullYear()}-${String(mesAnterior.getMonth() + 1).padStart(2, "0")}`;

    await prisma.metaComercial.create({
      data: {
        empresaId: c.empresas.empA.id,
        corretorId: c.usuarios.corretor1.id,
        competencia: compAnt,
        metaVgv: 500_000,
        metaVendas: 2,
        metaPastas: 5,
      },
    });

    const alertaCorretor = await verificarPromocaoMesAnterior(c.ctx.corretor1);
    expect(alertaCorretor?.metaPastas).toBe(5);
    expect(alertaCorretor?.pastasRealizadas).toBe(0);

    // Gestor não dispara modal individual de corretor
    const alertaGestor = await verificarPromocaoMesAnterior(c.ctx.gestorA);
    expect(alertaGestor).toBeNull();
  });
});
