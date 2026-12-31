import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { mover } from "@/modules/workflow/workflow.service";
import { enviarDocumento, avaliarDocumento } from "@/modules/documentos/documentos.service";
import { criarPreCadastro, listarPreCadastros, registrarParecer } from "./precadastros.service";

let c: Cenario;
const sit: Record<string, string> = {};

beforeAll(async () => {
  c = await criarCenario();
  const E = c.empresas.empA.id;
  const emp = await prisma.empreendimento.create({ data: { empresaId: E, nome: "Emp PC", cidade: "Aracaju", uf: "SE", imobiliarias: { create: { imobiliariaId: c.usuarios.gerenteX.imobiliariaId! } } } });
  const corr = await prisma.correspondente.create({ data: { empresaId: E, razaoSocial: "CCA Teste", cnpj: `9${Date.now()}`, empreendimentos: { create: { empreendimentoId: emp.id } } } });
  await prisma.usuario.update({ where: { id: c.usuarios.gestorA.id }, data: { correspondenteId: corr.id } });
  await prisma.lead.updateMany({ where: { id: { in: [c.leads.lead1.id, c.leads.lead2.id] } }, data: { empreendimentoId: emp.id } });
  await prisma.workflowSituacao.create({ data: { empresaId: E, processo: "LEAD", nome: "Pré-cadastro", ordem: 5 } });
  const defs = [
    { nome: "Nova avaliação" },
    { nome: "Aguardando correspondente", campos: ["correspondenteId"], docs: ["Comprovante de renda"] },
    { nome: "Aprovado", finaliza: true, campos: ["parecer", "valorFinanciamento"], perfis: ["CORRESPONDENTE", "GESTOR"] },
  ];
  for (const [i, d] of defs.entries()) {
    const s = await prisma.workflowSituacao.create({
      data: { empresaId: E, processo: "PRECADASTRO", nome: d.nome, ordem: i, finaliza: !!d.finaliza, camposObrigatorios: d.campos ?? [], documentosObrigatorios: d.docs ?? [], perfisPermitidos: (d.perfis ?? []) as never },
    });
    sit[d.nome] = s.id;
  }
});
afterAll(async () => {
  await limparCenario(c);
});

describe("pré-cadastro", () => {
  it("exige CPF do cliente", async () => {
    await expect(criarPreCadastro(c.ctx.corretor1, { leadId: c.leads.lead1.id, rendaComprovada: "5.000" })).rejects.toThrow("CPF");
  });

  let pcId = "";
  let docId = "";
  it("cria com correspondente automático e leva o lead para 'Pré-cadastro'", async () => {
    await prisma.pessoa.update({ where: { id: c.leads.lead1.pessoaId }, data: { cpf: "52998224725" } });
    pcId = await criarPreCadastro(c.ctx.corretor1, { leadId: c.leads.lead1.id, rendaComprovada: "5.000,00", fgts: "", entradaDisponivel: "" });
    const pc = await prisma.preCadastro.findUniqueOrThrow({ where: { id: pcId } });
    expect(pc.correspondenteId).not.toBeNull();
    expect(Number(pc.rendaComprovada)).toBe(5000);
    expect(Number(pc.fgts)).toBe(0);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: c.leads.lead1.id }, include: { situacao: true } });
    expect(lead.situacao.nome).toBe("Pré-cadastro");
    await expect(criarPreCadastro(c.ctx.corretor1, { leadId: c.leads.lead1.id, rendaComprovada: 1 })).rejects.toThrow("Já existe uma pasta de pré-cadastro");
  });

  it("escopo: outro corretor não vê; imobiliária vê", async () => {
    expect((await listarPreCadastros(c.ctx.corretor2, {})).total).toBe(0);
    expect((await listarPreCadastros(c.ctx.gerenteX, {})).total).toBe(1);
  });

  it("documento obrigatório bloqueia a situação até ser enviado", async () => {
    await prisma.pessoa.update({
      where: { id: c.leads.lead1.pessoaId },
      data: {
        nascimento: new Date("1990-05-10"),
        rg: "1234567",
        regimeTrabalho: "CLT",
        profissao: "Analista",
        rendaFamiliar: 5000,
        tem3AnosCarteira: "Sim",
        email: "pc@teste.com",
        estadoCivil: "Solteiro(a)",
        possuiDependentes: "Não",
      },
    });
    await expect(mover(c.ctx.corretor1, "PreCadastro", pcId, sit["Aguardando correspondente"])).rejects.toThrow("envie os documentos: Comprovante de renda");
    const arquivo = new File([new Uint8Array([37, 80, 68, 70])], "renda.pdf", { type: "application/pdf" });
    const doc = await enviarDocumento(c.ctx.corretor1, "PreCadastro", pcId, "Comprovante de renda", arquivo);
    docId = doc.id;
    await mover(c.ctx.corretor1, "PreCadastro", pcId, sit["Aguardando correspondente"]);
    await expect(avaliarDocumento(c.ctx.corretor1, doc.id, "RECUSADO", "ilegível")).rejects.toThrow("não avalia");
  });

  it("aprovação: só gestor/correspondente, exige parecer e valor financiado", async () => {
    await expect(mover(c.ctx.corretor1, "PreCadastro", pcId, sit["Aprovado"])).rejects.toThrow("Corretores não podem mover cards");
    await expect(mover(c.ctx.gestorA, "PreCadastro", pcId, sit["Aprovado"])).rejects.toThrow("Parecer");
    await expect(registrarParecer(c.ctx.corretor1, pcId, { parecer: "ok" })).rejects.toThrow("Somente o gestor");
    await registrarParecer(c.ctx.gestorA, pcId, { parecer: "Aprovado SBPE", valorFinanciamento: "200.000", prazoMeses: 360, taxaJuros: "8,5" });
    await expect(mover(c.ctx.gestorA, "PreCadastro", pcId, sit["Aprovado"])).rejects.toThrow("marcados como Aprovado");
    await avaliarDocumento(c.ctx.gestorA, docId, "OK");
    await mover(c.ctx.gestorA, "PreCadastro", pcId, sit["Aprovado"]);
    // Corretor não pode tirar de Aprovado, mas Gestor pode reabrir (decisão da auditoria)
    await expect(mover(c.ctx.corretor1, "PreCadastro", pcId, sit["Nova avaliação"])).rejects.toThrow("Corretores não podem mexer");
    await mover(c.ctx.gestorA, "PreCadastro", pcId, sit["Nova avaliação"]);
    await mover(c.ctx.gestorA, "PreCadastro", pcId, sit["Aprovado"]);
  });

  it("corretor não pode mexer em cards nas etapas Q.V, Restrição, Reprovado e Condicionado", async () => {
    const E = c.empresas.empA.id;
    const etapasRestritas = ["Q.V", "RESTRIÇÃO", "REPROVADO", "CONDICIONADO"];
    const criadas: Record<string, string> = {};
    for (const [idx, nome] of etapasRestritas.entries()) {
      const s = await prisma.workflowSituacao.create({
        data: { empresaId: E, processo: "PRECADASTRO", nome, ordem: 20 + idx },
      });
      criadas[nome] = s.id;
    }

    await prisma.pessoa.update({ where: { id: c.leads.lead2.pessoaId }, data: { cpf: "11144477735" } });
    const pc2Id = await criarPreCadastro(c.ctx.corretor2, { leadId: c.leads.lead2.id, rendaComprovada: "4.000,00" });

    for (const nome of etapasRestritas) {
      // Corretor não pode mover PARA a coluna bloqueada
      await expect(mover(c.ctx.corretor2, "PreCadastro", pc2Id, criadas[nome])).rejects.toThrow("Corretores não podem mover cards");
      // Gestor consegue colocar o card lá
      await mover(c.ctx.gestorA, "PreCadastro", pc2Id, criadas[nome]);
      // Corretor não pode tirar o card de lá
      await expect(mover(c.ctx.corretor2, "PreCadastro", pc2Id, sit["Nova avaliação"])).rejects.toThrow("Corretores não podem mexer");
      // Gestor devolve para continuar o loop
      await mover(c.ctx.gestorA, "PreCadastro", pc2Id, sit["Nova avaliação"]);
    }
  });
});
