import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { chaveConversaDireta } from "./direto-chave";
import {
  enviarMensagem,
  listarContatosChatDireto,
  listarConversasInbox,
  listarMensagens,
} from "./mensagens.service";

let c: Cenario;
let pcId: string;
let corrUserId: string;
beforeAll(async () => {
  c = await criarCenario();
  const E = c.empresas.empA.id;
  await prisma.usuarioPerfil.createMany({
    data: [
      { usuarioId: c.usuarios.gestorA.id, perfil: "GESTOR" },
      { usuarioId: c.usuarios.corretor1.id, perfil: "CORRETOR" },
      { usuarioId: c.usuarios.corretor2.id, perfil: "CORRETOR" },
    ],
    skipDuplicates: true,
  });
  const emp = await prisma.empreendimento.create({ data: { empresaId: E, nome: "Emp Chat", cidade: "X", uf: "SE" } });
  const corr = await prisma.correspondente.create({ data: { empresaId: E, razaoSocial: "CCA Chat", cnpj: `8${Date.now()}` } });
  corrUserId = (await prisma.usuario.create({ data: { empresaId: E, nome: "Analista", email: `analista-${Date.now()}@t.com`, senhaHash: "x", correspondenteId: corr.id, perfis: { create: { perfil: "CORRESPONDENTE" } } } })).id;
  const sit = await prisma.workflowSituacao.create({ data: { empresaId: E, processo: "PRECADASTRO", nome: "Nova", ordem: 0 } });
  pcId = (
    await prisma.preCadastro.create({
      data: { empresaId: E, pessoaId: c.leads.lead1.pessoaId, empreendimentoId: emp.id, corretorId: c.usuarios.corretor1.id, correspondenteId: corr.id, situacaoId: sit.id, rendaComprovada: 5000 },
    })
  ).id;
});
afterAll(async () => {
  await prisma.mensagem.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await limparCenario(c);
});

describe("mensagens", () => {
  it("corretor envia; correspondente é notificado e responde; outro corretor não vê", async () => {
    await enviarMensagem(c.ctx.corretor1, "PreCadastro", pcId, "Segue o comprovante de renda.");
    const n = await prisma.notificacao.findFirst({ where: { usuarioId: corrUserId } });
    expect(n?.link).toBe(`/correspondente/pre-cadastros/${pcId}`);
    const ctxCorr = { usuarioId: corrUserId, empresaId: c.empresas.empA.id, perfil: "CORRESPONDENTE" as const, imobiliariaId: null, correspondenteId: (await prisma.usuario.findUniqueOrThrow({ where: { id: corrUserId } })).correspondenteId };
    await enviarMensagem(ctxCorr, "PreCadastro", pcId, "Recebido, falta o IR.");
    expect((await listarMensagens(c.ctx.corretor1, "PreCadastro", pcId)).map((m) => m.texto)).toEqual(["Segue o comprovante de renda.", "Recebido, falta o IR."]);
    await expect(listarMensagens(c.ctx.corretor2, "PreCadastro", pcId)).rejects.toThrow("sem permissão");
    await expect(enviarMensagem(c.ctx.corretor1, "PreCadastro", pcId, "   ")).rejects.toThrow("Escreva");
  });

  it("chat direto 1-para-1 entre gestor e corretor notifica ambos, aparece no inbox e bloqueia terceiros", async () => {
    const salaId = chaveConversaDireta(c.usuarios.gestorA.id, c.usuarios.corretor1.id);

    const contatosGestor = await listarContatosChatDireto(c.ctx.gestorA);
    expect(contatosGestor.some((u) => u.id === c.usuarios.corretor1.id && u.entidadeId === salaId)).toBe(true);

    await enviarMensagem(c.ctx.gestorA, "Direto", salaId, "Oi corretor, alinhando meta do mês!");
    const notifCorretor = await prisma.notificacao.findFirst({
      where: { usuarioId: c.usuarios.corretor1.id, link: { contains: "Direto" } },
      orderBy: { criadoEm: "desc" },
    });
    expect(notifCorretor?.link).toBe(`/corretor/mensagens?chat=${encodeURIComponent(`Direto:${salaId}`)}`);

    await enviarMensagem(c.ctx.corretor1, "Direto", salaId, "Combinado, chefe! Já vou subir as pastas.");
    const notifGestor = await prisma.notificacao.findFirst({
      where: { usuarioId: c.usuarios.gestorA.id, link: { contains: "Direto" } },
      orderBy: { criadoEm: "desc" },
    });
    expect(notifGestor?.link).toBe(`/gestor/mensagens?chat=${encodeURIComponent(`Direto:${salaId}`)}`);

    const historico = await listarMensagens(c.ctx.gestorA, "Direto", salaId);
    expect(historico.map((m) => m.texto)).toEqual([
      "Oi corretor, alinhando meta do mês!",
      "Combinado, chefe! Já vou subir as pastas.",
    ]);

    const inboxCorretor = await listarConversasInbox(c.ctx.corretor1);
    const convDireta = inboxCorretor.find((x) => x.entidade === "Direto" && x.entidadeId === salaId);
    expect(convDireta?.totalMensagens).toBe(2);
    expect(convDireta?.cliente).toBe(c.usuarios.gestorA.nome);

    // Privacidade rigorosa: outro corretor não lê nem envia na conversa direta alheia
    await expect(listarMensagens(c.ctx.corretor2, "Direto", salaId)).rejects.toThrow("Sem permissão");
    await expect(enviarMensagem(c.ctx.corretor2, "Direto", salaId, "Intruso")).rejects.toThrow("Sem permissão");
  });
});
