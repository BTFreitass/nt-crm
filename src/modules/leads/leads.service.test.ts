import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { criarTarefa, concluirTarefa } from "@/modules/tarefas/tarefas.service";
import { criarLead, listarLeads, marcarPerdido, registrarInteracao, transferirLead, verificarDuplicidade } from "./leads.service";

let c: Cenario;
let empId: string;

beforeAll(async () => {
  c = await criarCenario();
  const emp = await prisma.empreendimento.create({
    data: { empresaId: c.empresas.empA.id, nome: "Emp Teste", cidade: "Aracaju", uf: "SE", imobiliarias: { create: { imobiliariaId: c.usuarios.gerenteX.imobiliariaId! } } },
  });
  empId = emp.id;
  await prisma.workflowSituacao.create({ data: { empresaId: c.empresas.empA.id, processo: "LEAD", nome: "Perdido", ordem: 9, cancela: true, camposObrigatorios: ["motivoPerda"] } });
  await prisma.usuarioPerfil.createMany({
    data: [c.usuarios.corretor1, c.usuarios.corretor2, c.usuarios.corretor3].map((u) => ({ usuarioId: u.id, perfil: "CORRETOR" as const })),
  });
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
  email: "maria@x.com",
  estadoCivil: "Solteiro(a)",
  possuiDependentes: "Não",
};

describe("leads", () => {
  it("corretor cria lead para si, na situação inicial", async () => {
    const r = await criarLead(c.ctx.corretor1, { ...baseLead, nome: "Maria Nova", telefone: "(79) 98888-1111", empreendimentoId: empId, cpf: "52998224725" });
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: r.id }, include: { situacao: true } });
    expect(lead).toMatchObject({ corretorId: c.usuarios.corretor1.id, imobiliariaId: c.usuarios.corretor1.imobiliariaId });
    expect(lead.situacao.nome).toBe("Novo");
    expect(lead.score).toBe(50); // telefone + e-mail + cpf + renda + empreendimento + perfil
    expect(r.pessoaReaproveitada).toBe(false);
  });

  it("não mistura CPFs diferentes com mesmo telefone (FUN-08) e bloqueia vazamento entre corretores (SEG-05)", async () => {
    const dup = await verificarDuplicidade(c.ctx.corretor2, { telefone: "79988881111" });
    expect(dup.existe).toBe(true);
    expect(dup.bloqueado).toBe(true);
    // Com CPF diferente (ex.: cônjuge), cria outra pessoa sem sobrescrever nem expor a primeira
    const r = await criarLead(c.ctx.corretor2, { ...baseLead, nome: "João Cônjuge", telefone: "79988881111", empreendimentoId: empId, cpf: "11144477735", email: "joao@x.com" });
    expect(r.pessoaReaproveitada).toBe(false);
    const pessoas = await prisma.pessoa.count({ where: { empresaId: c.empresas.empA.id, telefone: "79988881111" } });
    expect(pessoas).toBe(2);
  });

  it("recusa CPF inválido e empreendimento fora do escopo", async () => {
    await expect(criarLead(c.ctx.corretor1, { ...baseLead, nome: "X Y", telefone: "79999990000", empreendimentoId: empId, cpf: "111.111.111-11" })).rejects.toThrow();
    await expect(criarLead(c.ctx.corretor3, { ...baseLead, nome: "X Y", telefone: "79999990000", empreendimentoId: empId, cpf: "12345678909", email: "xy@x.com" })).rejects.toThrow("Empreendimento inválido");
  });

  it("imobiliária precisa escolher corretor da própria equipe", async () => {
    await expect(criarLead(c.ctx.gerenteX, { ...baseLead, nome: "Sem Corretor", telefone: "79911112222", empreendimentoId: empId, cpf: "98765432100", email: "sem@x.com" })).rejects.toThrow("Escolha o corretor");
    await expect(
      criarLead(c.ctx.gerenteX, { ...baseLead, nome: "Outro Time", telefone: "79911112222", empreendimentoId: empId, cpf: "98765432100", email: "outro@x.com", corretorId: c.usuarios.corretor3.id }),
    ).rejects.toThrow("Corretor inválido");
    const r = await criarLead(c.ctx.gerenteX, { ...baseLead, nome: "Do Time", telefone: "79911112222", empreendimentoId: empId, cpf: "98765432100", email: "dotime@x.com", corretorId: c.usuarios.corretor2.id });
    expect((await prisma.notificacao.findFirst({ where: { usuarioId: c.usuarios.corretor2.id, titulo: "Novo lead atribuído" } }))?.link).toContain(r.id);
  });

  it("interação aumenta o score; visita soma 30", async () => {
    const antes = (await prisma.lead.findUniqueOrThrow({ where: { id: c.leads.lead1.id } })).score;
    await registrarInteracao(c.ctx.corretor1, c.leads.lead1.id, { tipo: "VISITA", texto: "Visitou o decorado" });
    const depois = (await prisma.lead.findUniqueOrThrow({ where: { id: c.leads.lead1.id } })).score;
    expect(depois - antes).toBeGreaterThanOrEqual(35);
    await expect(registrarInteracao(c.ctx.corretor1, c.leads.lead2.id, { tipo: "LIGACAO", texto: "Oi" })).rejects.toThrow("sem permissão");
  });

  it("transferência: só gestor/imobiliária, para corretor do escopo", async () => {
    await expect(transferirLead(c.ctx.corretor1, c.leads.lead1.id, c.usuarios.corretor2.id)).rejects.toThrow("Somente gestor");
    await transferirLead(c.ctx.gestorA, c.leads.lead3.id, c.usuarios.corretor1.id);
    const l = await prisma.lead.findUniqueOrThrow({ where: { id: c.leads.lead3.id } });
    expect(l).toMatchObject({ corretorId: c.usuarios.corretor1.id, imobiliariaId: c.usuarios.corretor1.imobiliariaId });
  });

  it("marcar perdido exige motivo e move para a situação de perda", async () => {
    await expect(marcarPerdido(c.ctx.corretor2, c.leads.lead2.id, "")).rejects.toThrow("motivo");
    await marcarPerdido(c.ctx.corretor2, c.leads.lead2.id, "Sem renda");
    const l = await prisma.lead.findUniqueOrThrow({ where: { id: c.leads.lead2.id }, include: { situacao: true } });
    expect(l.situacao.nome).toBe("Perdido");
    expect(l.motivoPerda).toBe("Sem renda");
  });

  it("lista filtra por grupo e respeita escopo", async () => {
    const perdidos = await listarLeads(c.ctx.gerenteX, { grupo: "perdidos" });
    expect(perdidos.itens.map((l) => l.id)).toEqual([c.leads.lead2.id]);
    const busca = await listarLeads(c.ctx.corretor1, { q: "Maria" });
    expect(busca.total).toBe(1);
  });

  it("tarefas: cria visita para lead próprio e conclui", async () => {
    const t = await criarTarefa(c.ctx.corretor1, c.leads.lead1.id, { titulo: "Visita", tipo: "VISITA", dia: "2026-12-05", hora: "10:00" });
    expect(t.dataHora.toISOString()).toBe("2026-12-05T13:00:00.000Z");
    await expect(criarTarefa(c.ctx.corretor1, c.leads.lead2.id, { titulo: "Tarefa", dia: "2026-12-05", hora: "10:00" })).rejects.toThrow("sem permissão");
    await expect(concluirTarefa(c.ctx.corretor2, t.id, true)).rejects.toThrow("sem permissão");
    await concluirTarefa(c.ctx.corretor1, t.id, true);
  });
});
