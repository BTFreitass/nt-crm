import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { escopoEmpreendimento, escopoLead, type Contexto } from "@/lib/scope";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { escopoConsorcio, exigirPerfilConsorcio } from "@/modules/consorcios/consorcios.policy";
import { criarLead } from "./leads.service";

let c: Cenario;
let empId: string;
let consultor: Contexto;
let consultorId: string;

beforeAll(async () => {
  c = await criarCenario();
  const emp = await prisma.empreendimento.create({ data: { empresaId: c.empresas.empA.id, nome: "Emp Consórcio", cidade: "Aracaju", uf: "SE" } });
  empId = emp.id;
  const u = await prisma.usuario.create({
    data: { empresaId: c.empresas.empA.id, nome: "Consultor Consórcio", email: `consorcio-${Date.now()}@teste.com`, senhaHash: "x", perfis: { create: { perfil: "CONSORCIO" } } },
  });
  consultorId = u.id;
  consultor = { usuarioId: u.id, empresaId: c.empresas.empA.id, perfil: "CONSORCIO", imobiliariaId: null, correspondenteId: null };
});
afterAll(async () => {
  await prisma.lead.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.empreendimento.deleteMany({ where: { id: empId } });
  await limparCenario(c);
});

const baseLead = {
  nascimento: "1990-05-10",
  rg: "1234567",
  regimeTrabalho: "CLT",
  profissao: "Analista",
  rendaFamiliar: "5000",
  tem3AnosCarteira: "Sim",
  estadoCivil: "Solteiro(a)",
  possuiDependentes: "Não",
};

describe("painel Consórcio", () => {
  it("cria lead sem empreendimento, como responsável, e o vê na própria lista", async () => {
    const r = await criarLead(consultor, { ...baseLead, nome: "Cliente Cota", telefone: "79977776666", cpf: "52998224725", email: "cota@teste.com" });
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: r.id } });
    expect(lead).toMatchObject({ corretorId: consultorId, empreendimentoId: null });
    expect(await prisma.lead.count({ where: { AND: [escopoLead(consultor), { id: r.id }] } })).toBe(1);
  });

  it("pode ligar o lead a um empreendimento ativo, mas não a um inválido", async () => {
    const r = await criarLead(consultor, { ...baseLead, nome: "Cliente Imóvel", telefone: "79977775555", cpf: "11144477735", email: "imovel@teste.com", empreendimentoId: empId });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: r.id } })).empreendimentoId).toBe(empId);
    await expect(criarLead(consultor, { ...baseLead, nome: "X Y", telefone: "79977774444", cpf: "12345678909", email: "inv@teste.com", empreendimentoId: "nao-existe" })).rejects.toThrow("Empreendimento inválido");
    expect(await prisma.empreendimento.count({ where: { AND: [escopoEmpreendimento(consultor), { id: empId }] } })).toBe(1);
  });

  it("para os outros perfis o empreendimento continua obrigatório", async () => {
    await expect(criarLead(c.ctx.corretor1, { ...baseLead, nome: "Sem Emp", telefone: "79977773333", cpf: "98765432100", email: "sememp@teste.com" })).rejects.toThrow();
  });

  it("vê todas as cotas da empresa e nada de outra empresa", () => {
    expect(() => exigirPerfilConsorcio("CONSORCIO")).not.toThrow();
    expect(escopoConsorcio(consultor)).toEqual({ empresaId: c.empresas.empA.id });
  });
});
