import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { listarUsuarios, salvarUsuario, trocarSenha } from "./usuarios.service";

let c: Cenario;
const sufixo = Math.random().toString(36).slice(2, 7);
beforeAll(async () => {
  c = await criarCenario();
});
afterAll(async () => {
  await limparCenario(c);
});

describe("usuários", () => {
  it("gestor cria corretor com senha inicial", async () => {
    const id = await salvarUsuario(c.ctx.gestorA, null, {
      nome: "Novo Corretor",
      email: `novo-${sufixo}@teste.com`,
      perfis: ["CORRETOR"],
      imobiliariaId: c.usuarios.gerenteX.imobiliariaId,
      senha: "senha-forte-1",
    });
    const u = await prisma.usuario.findUniqueOrThrow({ where: { id }, include: { perfis: true } });
    expect(u.perfis.map((p) => p.perfil)).toEqual(["CORRETOR"]);
    expect(await bcrypt.compare("senha-forte-1", u.senhaHash)).toBe(true);
  });

  it("não aceita e-mail repetido", async () => {
    await expect(
      salvarUsuario(c.ctx.gestorA, null, { nome: "Outro Nome", email: `novo-${sufixo}@teste.com`, perfis: ["PDV"], senha: "SenhaValida#2" }),
    ).rejects.toThrow("já está em uso");
  });

  it("imobiliária só cadastra corretores e sempre na própria imobiliária", async () => {
    await expect(
      salvarUsuario(c.ctx.gerenteX, null, { nome: "Quer Ser Gestor", email: `g-${sufixo}@teste.com`, perfis: ["GESTOR"], senha: "SenhaValida#3" }),
    ).rejects.toThrow("apenas corretores");
    const id = await salvarUsuario(c.ctx.gerenteX, null, {
      nome: "Corretor da Equipe",
      email: `eq-${sufixo}@teste.com`,
      perfis: ["CORRETOR"],
      imobiliariaId: c.usuarios.corretor3.imobiliariaId, // tenta outra imobiliária
      senha: "SenhaValida#4",
    });
    expect((await prisma.usuario.findUniqueOrThrow({ where: { id } })).imobiliariaId).toBe(c.usuarios.gerenteX.imobiliariaId);
    const lista = await listarUsuarios(c.ctx.gerenteX);
    expect(lista.every((u) => u.imobiliariaId === c.usuarios.gerenteX.imobiliariaId)).toBe(true);
  });

  it("imobiliária não edita usuário de outra imobiliária", async () => {
    await expect(
      salvarUsuario(c.ctx.gerenteX, c.usuarios.corretor3.id, { nome: "Hackeado", email: c.usuarios.corretor3.email, perfis: ["CORRETOR"] }),
    ).rejects.toThrow("sem permissão");
  });

  it("gestor não desativa a si mesmo", async () => {
    await expect(
      salvarUsuario(c.ctx.gestorA, c.usuarios.gestorA.id, { nome: "Gestora A", email: c.usuarios.gestorA.email, perfis: ["GESTOR"], ativo: false }),
    ).rejects.toThrow("desativar a si mesmo");
  });

  it("troca de senha exige a senha atual", async () => {
    await prisma.usuario.update({ where: { id: c.usuarios.corretor1.id }, data: { senhaHash: await bcrypt.hash("antiga123", 10) } });
    await expect(trocarSenha(c.ctx.corretor1, { atual: "errada", nova: "nova-senha-1", confirmacao: "nova-senha-1" })).rejects.toThrow("incorreta");
    await trocarSenha(c.ctx.corretor1, { atual: "antiga123", nova: "nova-senha-1", confirmacao: "nova-senha-1" });
    const u = await prisma.usuario.findUniqueOrThrow({ where: { id: c.usuarios.corretor1.id } });
    expect(await bcrypt.compare("nova-senha-1", u.senhaHash)).toBe(true);
  });
});
