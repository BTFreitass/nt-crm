import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criptografarSegredo, descriptografarSegredo, ehSegredoCriptografado } from "@/lib/cripto";
import { validarMagicBytesDocumento } from "@/lib/magic-bytes";
import { extrairIpDeHeaders, verificarRateLimitPersistente } from "@/lib/protecao-ip";
import { ehIpPrivadoOuLoopback } from "@/lib/seguranca";
import { buscaGlobal } from "@/modules/busca/busca.service";
import { criarPedidoAssinatura, concluirAssinaturaPublica, revogarPedidoAssinatura } from "@/modules/assinatura/assinatura.service";
import { exigirGestaoConsorcio } from "@/modules/consorcios/consorcios.policy";
import { listarGruposConsorcio } from "@/modules/consorcios/consorcio-pro.service";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { anonimizarPessoaDoLead } from "@/modules/leads/leads.service";
import { escopoLocacao } from "@/modules/locacoes/locacoes.policy";
import { criarTermoVisita, listarTermosVisitaLead, obterTermoVisitaPublico } from "@/modules/visitas/visitas.service";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;
let leadCorretor1Id: string;
let leadCorretor3Id: string;
let pcCorretor3Id: string;

beforeAll(async () => {
  c = await criarCenario();

  const sitLead = await prisma.workflowSituacao.findFirstOrThrow({
    where: { empresaId: c.empresas.empA.id, processo: "LEAD" },
    orderBy: { ordem: "asc" },
  });
  const sitPc =
    (await prisma.workflowSituacao.findFirst({
      where: { empresaId: c.empresas.empA.id, processo: "PRECADASTRO" },
      orderBy: { ordem: "asc" },
    })) ??
    (await prisma.workflowSituacao.create({
      data: { empresaId: c.empresas.empA.id, processo: "PRECADASTRO", nome: "Análise", cor: "#3b82f6", ordem: 1 },
    }));

  const p1 = await prisma.pessoa.create({
    data: { empresaId: c.empresas.empA.id, nome: "Cliente Onda2 ImobX", cpf: "52998224725", telefone: "79988881111" },
  });
  const p3 = await prisma.pessoa.create({
    data: { empresaId: c.empresas.empA.id, nome: "Cliente Onda2 ImobY", cpf: "11144477735", telefone: "79988883333" },
  });

  const emp1 = await prisma.empreendimento.create({
    data: { empresaId: c.empresas.empA.id, nome: "Residencial Onda 2", cidade: "Aracaju", uf: "SE" },
  });
  const corrA = await prisma.correspondente.create({
    data: { empresaId: c.empresas.empA.id, razaoSocial: "CCA Onda 2", cnpj: "12345678000199" },
  });

  const l1 = await prisma.lead.create({
    data: {
      empresaId: c.empresas.empA.id,
      pessoaId: p1.id,
      situacaoId: sitLead.id,
      corretorId: c.usuarios.corretor1.id,
      imobiliariaId: c.ctx.gerenteX.imobiliariaId,
      origem: "Site",
    },
  });
  leadCorretor1Id = l1.id;

  const l3 = await prisma.lead.create({
    data: {
      empresaId: c.empresas.empA.id,
      pessoaId: p3.id,
      situacaoId: sitLead.id,
      corretorId: c.usuarios.corretor3.id,
      imobiliariaId: c.ctx.corretor3.imobiliariaId,
      origem: "Site",
    },
  });
  leadCorretor3Id = l3.id;

  const pc3 = await prisma.preCadastro.create({
    data: {
      empresaId: c.empresas.empA.id,
      pessoaId: p3.id,
      leadId: l3.id,
      empreendimentoId: emp1.id,
      corretorId: c.usuarios.corretor3.id,
      correspondenteId: corrA.id,
      situacaoId: sitPc.id,
      rendaComprovada: 5000,
    },
  });
  pcCorretor3Id = pc3.id;
});

afterAll(async () => {
  await prisma.rateLimitRegistro.deleteMany({ where: { chave: { startsWith: "teste_onda2:" } } });
  await limparCenario(c);
});

describe("Onda 2 — Isolamento de escopo, cripto, rate limit, assinatura e LGPD", () => {
  it("SEG-12: buscaGlobal respeita escopoPreCadastro para IMOBILIARIA (não vaza pasta da outra equipe)", async () => {
    const resImobX = await buscaGlobal(c.ctx.gerenteX, "Onda2 ImobY");
    expect(resImobX.filter((r) => r.tipo === "Pré-cadastro")).toHaveLength(0);

    const resGestor = await buscaGlobal(c.ctx.gestorA, "Onda2 ImobY");
    expect(resGestor.some((r) => r.tipo === "Pré-cadastro" && r.href.includes(pcCorretor3Id))).toBe(true);
  });

  it("SEG-13: criarTermoVisita e listarTermosVisitaLead bloqueiam lead fora do escopo do corretor", async () => {
    await expect(
      criarTermoVisita(c.ctx.corretor1, {
        leadId: leadCorretor3Id,
        clienteNome: "Invasão",
        empreendimentoNome: "Residencial",
      }),
    ).rejects.toThrow(/sem permissão|não encontrado/i);

    const termoValido = await criarTermoVisita(c.ctx.corretor1, {
      leadId: leadCorretor1Id,
      clienteNome: "Cliente Onda2 ImobX",
      clienteCpf: "52998224725",
      empreendimentoNome: "Residencial Vila Nova",
    });
    expect(termoValido.id).toBeTruthy();

    // Outro corretor não lista termos do corretor1
    expect(await listarTermosVisitaLead(c.ctx.corretor3, leadCorretor1Id)).toEqual([]);

    // Página pública mascara CPF do cliente (SEG-16)
    const pub = await obterTermoVisitaPublico(termoValido.tokenPublico);
    expect(pub?.clienteCpf).toBe("529.***.***-25");
  });

  it("SEG-22: funções de gestão de Consórcio Pro bloqueiam CORRETOR, CLIENTE e PDV", async () => {
    expect(() => exigirGestaoConsorcio(c.ctx.corretor1)).toThrow();
    expect(() => exigirGestaoConsorcio({ ...c.ctx.corretor1, perfil: "CLIENTE" })).toThrow();
    expect(() => exigirGestaoConsorcio({ ...c.ctx.corretor1, perfil: "PDV" })).toThrow();
    expect(() => exigirGestaoConsorcio(c.ctx.gestorA)).not.toThrow();
    expect(() => exigirGestaoConsorcio({ ...c.ctx.corretor1, perfil: "CONSORCIO" })).not.toThrow();

    await expect(listarGruposConsorcio(c.ctx.corretor1)).rejects.toThrow(/Consórcio|Liderança/i);
  });

  it("SEG-10: extrairIpDeHeaders ignora cf-connecting-ip forjado e usa x-vercel-forwarded-for ou último hop", () => {
    const h1 = new Headers({
      "cf-connecting-ip": "1.2.3.4",
      "x-vercel-forwarded-for": "203.0.113.10",
      "x-forwarded-for": "9.9.9.9, 203.0.113.10",
    });
    expect(extrairIpDeHeaders((k) => h1.get(k))).toBe("203.0.113.10");

    const h2 = new Headers({ "x-forwarded-for": "10.0.0.1, 198.51.100.7" });
    expect(extrairIpDeHeaders((k) => h2.get(k))).toBe("198.51.100.7");
  });

  it("SEG-10: verificarRateLimitPersistente persiste contagem no PostgreSQL e bloqueia ao exceder limite", async () => {
    const chave = `teste_onda2:${Date.now()}`;
    const r1 = await verificarRateLimitPersistente(chave, "desconhecido", { limite: 2, janelaMs: 60_000 });
    const r2 = await verificarRateLimitPersistente(chave, "desconhecido", { limite: 2, janelaMs: 60_000 });
    const r3 = await verificarRateLimitPersistente(chave, "desconhecido", { limite: 2, janelaMs: 60_000 });
    expect(r1.permitido).toBe(true);
    expect(r2.permitido).toBe(true);
    expect(r3.permitido).toBe(false);
    expect(r3.motivo).toBe("rate_limit");
  });

  it("SEG-15 & SEG-16: assinatura eletrônica exige CPF correspondente e suporta revogação", async () => {
    const pedido = await criarPedidoAssinatura(c.ctx.gestorA, {
      titulo: "Proposta Teste Onda 2",
      conteudoTexto: "Cláusulas válidas de teste para assinatura eletrônica segura.",
      signatarioNome: "Maria Teste",
      signatarioCpf: "52998224725",
    });
    expect(pedido.ok).toBe(true);
    if (!pedido.ok) return;

    const errado = await concluirAssinaturaPublica(pedido.token, {
      cpfConfirmado: "11144477735",
      assinaturaImagem: "data:image/png;base64,iVBORw0KGgo=",
      ip: "203.0.113.20",
      userAgent: "Vitest",
    });
    expect(errado.ok).toBe(false);
    if (!errado.ok) expect(errado.erro).toMatch(/não confere/i);

    const revogado = await revogarPedidoAssinatura(c.ctx.gestorA, pedido.id);
    expect(revogado.ok).toBe(true);

    const aposRevogar = await concluirAssinaturaPublica(pedido.token, {
      cpfConfirmado: "52998224725",
      assinaturaImagem: "data:image/png;base64,iVBORw0KGgo=",
      ip: "203.0.113.20",
      userAgent: "Vitest",
    });
    expect(aposRevogar.ok).toBe(false);
    if (!aposRevogar.ok) expect(aposRevogar.erro).toMatch(/cancelado|revogado/i);
  });

  it("SEG-21: criptografarSegredo / descriptografarSegredo cifra em AES-256-GCM e mantém retrocompatibilidade", () => {
    process.env.APP_ENCRYPTION_KEY = "chave-teste-onda2-super-secreta";
    const segredo = "EAAG_token_whatsapp_secreto_123";
    const cifrado = criptografarSegredo(segredo);
    expect(ehSegredoCriptografado(cifrado)).toBe(true);
    expect(cifrado).not.toContain(segredo);
    expect(descriptografarSegredo(cifrado)).toBe(segredo);
    // Texto claro legado continua legível
    expect(descriptografarSegredo("token_legado_texto_claro")).toBe("token_legado_texto_claro");
  });

  it("SEG-19: registrarHistorico redige CPF/renda e anonimizarPessoaDoLead limpa Histórico e Interações", async () => {
    const pLgpd = await prisma.pessoa.create({
      data: { empresaId: c.empresas.empA.id, nome: "Titular LGPD Onda2", cpf: "39053344705", telefone: "79999994444" },
    });
    const sitLead = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "LEAD" },
    });
    const leadLgpd = await prisma.lead.create({
      data: {
        empresaId: c.empresas.empA.id,
        pessoaId: pLgpd.id,
        situacaoId: sitLead.id,
        corretorId: c.usuarios.corretor1.id,
        origem: "Site",
      },
    });

    await prisma.$transaction(async (tx) => {
      await registrarHistorico(tx, c.ctx.gestorA, "Lead", leadLgpd.id, "cpf", null, "39053344705");
      await registrarHistorico(tx, c.ctx.gestorA, "Lead", leadLgpd.id, "rendaFamiliar", "3000", "7500");
    });

    const histAntes = await prisma.historico.findMany({ where: { entidade: "Lead", entidadeId: leadLgpd.id } });
    const hCpf = histAntes.find((h) => h.campo === "cpf");
    const hRenda = histAntes.find((h) => h.campo === "rendaFamiliar");
    expect(hCpf?.depois).toBe("***.533.447-**");
    expect(hRenda?.depois).toBe("[dado sensível oculto]");

    await prisma.interacao.create({
      data: {
        empresaId: c.empresas.empA.id,
        leadId: leadLgpd.id,
        usuarioId: c.usuarios.corretor1.id,
        tipo: "WHATSAPP",
        texto: "Conversa com dados pessoais",
      },
    });

    await anonimizarPessoaDoLead(c.ctx.gestorA, leadLgpd.id);
    const pessoaPos = await prisma.pessoa.findUniqueOrThrow({ where: { id: pLgpd.id } });
    const interacoesPos = await prisma.interacao.findMany({ where: { leadId: leadLgpd.id } });
    expect(pessoaPos.cpf).toBeNull();
    expect(pessoaPos.nome).toMatch(/Anonimizado/i);
    expect(interacoesPos[0]?.texto).toMatch(/anonimizado/i);
  });

  it("SEG-23 & SEG-29: SSRF bloqueia IPv4/IPv6 privados e magic bytes rejeita HTML renomeado para PDF", () => {
    expect(ehIpPrivadoOuLoopback("169.254.169.254")).toBe(true);
    expect(ehIpPrivadoOuLoopback("::ffff:127.0.0.1")).toBe(true);
    expect(ehIpPrivadoOuLoopback("8.8.8.8")).toBe(false);

    const htmlFake = Buffer.from("<html><script>alert(1)</script></html>");
    expect(validarMagicBytesDocumento(htmlFake, "application/pdf").ok).toBe(false);

    const pdfReal = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj");
    const resPdf = validarMagicBytesDocumento(pdfReal, "application/pdf");
    expect(resPdf.ok).toBe(true);
    if (resPdf.ok) expect(resPdf.mimeDetectado).toBe("application/pdf");
  });

  it("SEG-30: escopoLocacao isola contratos de locação do corretor", async () => {
    const loc1 = await prisma.contratoLocacao.create({
      data: {
        empresaId: c.empresas.empA.id,
        corretorId: c.usuarios.corretor1.id,
        imovelReferencia: "Apto Locacao Corretor 1",
        proprietarioNome: "Prop 1",
        inquilinoNome: "Inq 1",
        valorAluguel: 2000,
        inicioVigencia: new Date("2026-01-01"),
        fimVigencia: new Date("2027-01-01"),
      },
    });
    const loc3 = await prisma.contratoLocacao.create({
      data: {
        empresaId: c.empresas.empA.id,
        corretorId: c.usuarios.corretor3.id,
        imovelReferencia: "Apto Locacao Corretor 3",
        proprietarioNome: "Prop 3",
        inquilinoNome: "Inq 3",
        valorAluguel: 2500,
        inicioVigencia: new Date("2026-01-01"),
        fimVigencia: new Date("2027-01-01"),
      },
    });

    const vistosCorretor1 = await prisma.contratoLocacao.findMany({ where: escopoLocacao(c.ctx.corretor1) });
    expect(vistosCorretor1.map((x) => x.id)).toContain(loc1.id);
    expect(vistosCorretor1.map((x) => x.id)).not.toContain(loc3.id);

    const vistosGestor = await prisma.contratoLocacao.findMany({ where: escopoLocacao(c.ctx.gestorA) });
    expect(vistosGestor.map((x) => x.id)).toEqual(expect.arrayContaining([loc1.id, loc3.id]));
  });
});
