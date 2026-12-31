import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { anonimizarPessoaDoLead, excluirLead } from "@/modules/leads/leads.service";
import { sanitizarTextoLog } from "@/modules/auditoria/sanitizar";
import { expurgarLogsAntigos } from "@/modules/auditoria/auditoria.service";
import { obterERegistrarAberturaPublica } from "@/modules/financiamento/financiamento.service";
import { obterComparadorPublico } from "@/modules/comparador/comparador.service";
import { obterDocumentoPorToken } from "@/modules/assinatura/assinatura.service";
import { alternarAtivoUsuario } from "@/modules/usuarios/usuarios.service";
import { obterCartaoBioPublico } from "@/modules/cartao-bio/cartao-bio.service";

const urlsApagadas: string[] = [];
vi.mock("@/lib/storage", async (importOriginal) => {
  const atual = await importOriginal<typeof import("@/lib/storage")>();
  return {
    ...atual,
    apagarArquivo: vi.fn(async (url: string) => {
      urlsApagadas.push(url);
    }),
  };
});

describe("Etapa 8 — LGPD e links públicos (8.1 a 8.10)", () => {
  let c: Cenario;
  let sitPcId: string;

  beforeAll(async () => {
    c = await criarCenario();
    const sitPc = await prisma.workflowSituacao.create({
      data: { empresaId: c.empresas.empA.id, processo: "PRECADASTRO", nome: "Em montagem", cor: "#3b82f6", ordem: 1 },
    });
    sitPcId = sitPc.id;
  });

  afterAll(async () => {
    const E = c.empresas.empA.id;
    await prisma.simulacaoFinanciamento.deleteMany({ where: { empresaId: E } });
    await prisma.comparadorProposta.deleteMany({ where: { empresaId: E } });
    await prisma.pesquisaAtendimento.deleteMany({ where: { empresaId: E } });
    await prisma.termoVisita.deleteMany({ where: { empresaId: E } });
    await prisma.assinaturaDocumento.deleteMany({ where: { empresaId: E } });
    await prisma.cartaoBio.deleteMany({ where: { empresaId: E } });
    await prisma.webhookLog.deleteMany({ where: { empresaId: E } });
    await prisma.webhookEntrada.deleteMany({ where: { empresaId: E } });
    await prisma.integracaoLog.deleteMany({ where: { empresaId: E } });
    await prisma.analiseIA.deleteMany({ where: { empresaId: E } });
    await prisma.logSistema.deleteMany({ where: { empresaId: E } });
    await limparCenario(c);
  });

  it("8.1 + 8.2 exclui um lead preservando Pessoa com segundo vínculo e anonimiza Pessoa com dois leads sem deixar arquivo nem CPF em nenhuma tabela listada", async () => {
    const E = c.empresas.empA.id;
    const cpfTeste = "98765432100";
    const cpfFormatado = "987.654.321-00";
    const telTeste = "61998887766";
    const emailTeste = "titular.lgpd@exemplo.invalid";
    const nomeTeste = "Titular Ficticio LGPD";

    const emp = await prisma.empreendimento.create({
      data: { empresaId: E, nome: "Residencial LGPD Test", cidade: "Brasília", uf: "DF" },
    });

    const pessoa = await prisma.pessoa.create({
      data: {
        empresaId: E,
        nome: nomeTeste,
        cpf: cpfTeste,
        telefone: telTeste,
        email: emailTeste,
      },
    });

    // Cria 3 leads para a mesma Pessoa: 1 será excluído (8.1), os outros 2 serão anonimizados juntos (8.2)
    const [leadExcluido, lead1, lead2] = await Promise.all([
      prisma.lead.create({
        data: { empresaId: E, pessoaId: pessoa.id, situacaoId: c.situacoes.sitA.id, corretorId: c.usuarios.corretor1.id, origem: "Site" },
      }),
      prisma.lead.create({
        data: { empresaId: E, pessoaId: pessoa.id, situacaoId: c.situacoes.sitA.id, corretorId: c.usuarios.corretor1.id, origem: "Site" },
      }),
      prisma.lead.create({
        data: { empresaId: E, pessoaId: pessoa.id, situacaoId: c.situacoes.sitA.id, corretorId: c.usuarios.corretor1.id, origem: "Indicação" },
      }),
    ]);

    const urlLeadExcluido = `/uploads/teste-${randomBytes(4).toString("hex")}.pdf`;
    await prisma.documento.create({
      data: {
        empresaId: E,
        entidade: "Lead",
        entidadeId: leadExcluido.id,
        tipo: "RG",
        nomeArquivo: "rg.pdf",
        url: urlLeadExcluido,
        enviadoPorId: c.usuarios.corretor1.id,
      },
    });

    // 8.1: exclui leadExcluido -> remove arquivo do storage e MANTÉM Pessoa (pois ainda tem lead1 e lead2)
    urlsApagadas.length = 0;
    await excluirLead(c.ctx.gestorA, leadExcluido.id);
    expect(urlsApagadas).toContain(urlLeadExcluido);
    const pessoaAindaExiste = await prisma.pessoa.findUnique({ where: { id: pessoa.id } });
    expect(pessoaAindaExiste).not.toBeNull();

    // Popula TODAS as tabelas listadas em 8.2 vinculadas a lead1, lead2 e pessoa
    const pc = await prisma.preCadastro.create({
      data: {
        empresaId: E,
        pessoaId: pessoa.id,
        leadId: lead2.id,
        empreendimentoId: emp.id,
        corretorId: c.usuarios.corretor1.id,
        situacaoId: sitPcId,
        rendaComprovada: 5000,
        observacoes: `CPF ${cpfFormatado}`,
      },
    });

    const urlDocLead1 = `/uploads/doc-l1-${randomBytes(4).toString("hex")}.pdf`;
    const urlDocPc = `/uploads/doc-pc-${randomBytes(4).toString("hex")}.pdf`;
    const urlMsgAnexo = `/uploads/msg-pc-${randomBytes(4).toString("hex")}.png`;
    await prisma.documento.createMany({
      data: [
        { empresaId: E, entidade: "Lead", entidadeId: lead1.id, tipo: "CPF", nomeArquivo: "cpf.pdf", url: urlDocLead1, enviadoPorId: c.usuarios.corretor1.id },
        { empresaId: E, entidade: "PreCadastro", entidadeId: pc.id, tipo: "RENDA", nomeArquivo: "holerite.pdf", url: urlDocPc, enviadoPorId: c.usuarios.corretor1.id },
      ],
    });
    await prisma.mensagem.create({
      data: {
        empresaId: E,
        entidade: "PreCadastro",
        entidadeId: pc.id,
        autorId: c.usuarios.corretor1.id,
        texto: `Segue CPF ${cpfFormatado}`,
        anexoUrl: urlMsgAnexo,
        anexoNome: "print.png",
      },
    });

    const wh = await prisma.webhookEntrada.create({
      data: { empresaId: E, nome: "WH LGPD", origem: "Site", token: `wh-${randomBytes(6).toString("hex")}` },
    });
    const whLog = await prisma.webhookLog.create({
      data: {
        empresaId: E,
        webhookId: wh.id,
        status: "SUCESSO",
        leadId: lead2.id,
        mensagem: `Lead ${nomeTeste} CPF ${cpfFormatado}`,
        payload: { nome: nomeTeste, cpf: cpfTeste },
      },
    });

    const intLog = await prisma.integracaoLog.create({
      data: {
        empresaId: E,
        tipo: "WHATSAPP",
        provedor: "SIMULACAO",
        evento: "MENSAGEM_ENVIADA",
        entidade: "Lead",
        entidadeId: lead2.id,
        destino: telTeste,
        status: "SIMULADO",
        detalhes: `Enviado para ${nomeTeste} (${cpfFormatado})`,
      },
    });

    const iaLog = await prisma.analiseIA.create({
      data: {
        empresaId: E,
        tipo: "CREDITO",
        provedor: "LOCAL",
        entrada: `Analise lead ${lead2.id} de ${nomeTeste} CPF ${cpfTeste}`,
        resultado: { nome: nomeTeste, cpf: cpfTeste },
      },
    });

    const notif = await prisma.notificacao.create({
      data: {
        empresaId: E,
        usuarioId: c.usuarios.corretor1.id,
        titulo: `Novo lead ${nomeTeste}`,
        texto: `Contato ${cpfFormatado}`,
        link: `/corretor/leads/${lead2.id}`,
      },
    });

    const simFin = await prisma.simulacaoFinanciamento.create({
      data: {
        empresaId: E,
        corretorId: c.usuarios.corretor1.id,
        leadId: lead2.id,
        preCadastroId: pc.id,
        tokenPublico: `sf-${randomBytes(8).toString("hex")}`,
        clienteNome: nomeTeste,
        clienteTelefone: telTeste,
        valorImovel: 250000,
        rendaFamiliar: 5000,
        entrada: 50000,
        valorFinanciado: 200000,
        taxaJurosAa: 8.16,
        faixaMcmv: "Faixa 3",
        primeiraParcelaSac: 1800,
        parcelaPrice: 1500,
      },
    });

    const comp = await prisma.comparadorProposta.create({
      data: {
        empresaId: E,
        corretorId: c.usuarios.corretor1.id,
        leadId: lead2.id,
        tokenPublico: `cp-${randomBytes(8).toString("hex")}`,
        titulo: "Comparativo",
        clienteNome: nomeTeste,
        itens: [],
      },
    });

    const pesq = await prisma.pesquisaAtendimento.create({
      data: {
        empresaId: E,
        leadId: lead2.id,
        corretorId: c.usuarios.corretor1.id,
        token: `pq-${randomBytes(8).toString("hex")}`,
        clienteNome: nomeTeste,
        comentario: `Meu CPF é ${cpfFormatado}`,
      },
    });

    const termo = await prisma.termoVisita.create({
      data: {
        empresaId: E,
        leadId: lead2.id,
        corretorId: c.usuarios.corretor1.id,
        tokenPublico: `tv-${randomBytes(8).toString("hex")}`,
        clienteNome: nomeTeste,
        clienteCpf: cpfTeste,
        clienteTelefone: telTeste,
        empreendimentoNome: emp.nome,
      },
    });

    const ass = await prisma.assinaturaDocumento.create({
      data: {
        empresaId: E,
        preCadastroId: pc.id,
        token: `as-${randomBytes(8).toString("hex")}`,
        titulo: "Autorização",
        conteudoTexto: `Autorizo consulta para ${nomeTeste} CPF ${cpfFormatado}`,
        hashSha256: "abc",
        signatarioNome: nomeTeste,
        signatarioEmail: emailTeste,
        signatarioCpf: cpfTeste,
        cpfInformado: cpfTeste,
      },
    });

    // Chama anonimização a partir do lead1 -> DEVE anonimizar também tudo do lead2 e do pc!
    urlsApagadas.length = 0;
    await anonimizarPessoaDoLead(c.ctx.gestorA, lead1.id);

    // Todos os arquivos de storage foram removidos
    expect(urlsApagadas).toEqual(expect.arrayContaining([urlDocLead1, urlDocPc, urlMsgAnexo]));

    const [
      pPos,
      docsRestantes,
      whPos,
      intPos,
      iaPos,
      notifPos,
      sfPos,
      cpPos,
      pqPos,
      tvPos,
      asPos,
    ] = await Promise.all([
      prisma.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } }),
      prisma.documento.count({
        where: {
          empresaId: E,
          OR: [
            { entidade: "Lead", entidadeId: { in: [lead1.id, lead2.id] } },
            { entidade: "PreCadastro", entidadeId: pc.id },
          ],
        },
      }),
      prisma.webhookLog.findUniqueOrThrow({ where: { id: whLog.id } }),
      prisma.integracaoLog.findUniqueOrThrow({ where: { id: intLog.id } }),
      prisma.analiseIA.findUniqueOrThrow({ where: { id: iaLog.id } }),
      prisma.notificacao.findUniqueOrThrow({ where: { id: notif.id } }),
      prisma.simulacaoFinanciamento.findUniqueOrThrow({ where: { id: simFin.id } }),
      prisma.comparadorProposta.findUniqueOrThrow({ where: { id: comp.id } }),
      prisma.pesquisaAtendimento.findUniqueOrThrow({ where: { id: pesq.id } }),
      prisma.termoVisita.findUniqueOrThrow({ where: { id: termo.id } }),
      prisma.assinaturaDocumento.findUniqueOrThrow({ where: { id: ass.id } }),
    ]);

    expect(docsRestantes).toBe(0);
    expect(pPos.cpf).toBeNull();
    expect(pPos.nome).toContain("Anonimizado");

    const tudoSerializado = JSON.stringify({
      pPos,
      whPos,
      intPos,
      iaPos,
      notifPos,
      sfPos,
      cpPos,
      pqPos,
      tvPos,
      asPos,
    });
    expect(tudoSerializado).not.toContain(cpfTeste);
    expect(tudoSerializado).not.toContain(cpfFormatado);
    expect(tudoSerializado).not.toContain(nomeTeste);
    expect(tudoSerializado).not.toContain(emailTeste);
  });

  it("8.3 sanitizarTextoLog mascara CPFs e expurgarLogsAntigos remove somente logs além do prazo", async () => {
    const limpo = sanitizarTextoLog('Cliente CPF 123.456.789-01 {"cpf":"12345678901"} cpf=99988877766');
    expect(limpo).not.toContain("123.456.789-01");
    expect(limpo).not.toContain("12345678901");
    expect(limpo).not.toContain("99988877766");

    const antigo = new Date(Date.now() - 120 * 86_400_000);
    const recente = new Date();
    const logAntigo = await prisma.logSistema.create({
      data: {
        empresaId: c.empresas.empA.id,
        modulo: "TesteExpurgo",
        acao: "antigo",
        mensagem: "log antigo",
        criadoEm: antigo,
      },
    });
    const logRecente = await prisma.logSistema.create({
      data: {
        empresaId: c.empresas.empA.id,
        modulo: "TesteExpurgo",
        acao: "recente",
        mensagem: "log recente",
        criadoEm: recente,
      },
    });

    const res = await expurgarLogsAntigos({ diasRetencao: 90 });
    expect(res.logsSistema).toBeGreaterThanOrEqual(1);
    expect(await prisma.logSistema.findUnique({ where: { id: logAntigo.id } })).toBeNull();
    expect(await prisma.logSistema.findUnique({ where: { id: logRecente.id } })).not.toBeNull();
  });

  it("8.5 links públicos bloqueiam expirados/revogados e não expõem rendaFamiliar nem telefone do cliente", async () => {
    const E = c.empresas.empA.id;
    const tokValido = `fv-${randomBytes(8).toString("hex")}`;
    const tokExpirado = `fe-${randomBytes(8).toString("hex")}`;
    const tokCompRev = `cr-${randomBytes(8).toString("hex")}`;

    await prisma.simulacaoFinanciamento.createMany({
      data: [
        {
          empresaId: E,
          corretorId: c.usuarios.corretor1.id,
          tokenPublico: tokValido,
          clienteNome: "Cliente Público",
          clienteTelefone: "61911112222",
          valorImovel: 200000,
          rendaFamiliar: 4500,
          entrada: 40000,
          valorFinanciado: 160000,
          taxaJurosAa: 8.16,
          faixaMcmv: "Faixa 3",
          primeiraParcelaSac: 1400,
          parcelaPrice: 1200,
          expiraEm: new Date(Date.now() + 86_400_000),
        },
        {
          empresaId: E,
          corretorId: c.usuarios.corretor1.id,
          tokenPublico: tokExpirado,
          clienteNome: "Cliente Expirado",
          valorImovel: 200000,
          rendaFamiliar: 4500,
          entrada: 40000,
          valorFinanciado: 160000,
          taxaJurosAa: 8.16,
          faixaMcmv: "Faixa 3",
          primeiraParcelaSac: 1400,
          parcelaPrice: 1200,
          expiraEm: new Date(Date.now() - 86_400_000),
        },
      ],
    });
    await prisma.comparadorProposta.create({
      data: {
        empresaId: E,
        corretorId: c.usuarios.corretor1.id,
        tokenPublico: tokCompRev,
        titulo: "Revogado",
        clienteNome: "Cliente",
        itens: [],
        revogadoEm: new Date(),
      },
    });

    const pubValido = await obterERegistrarAberturaPublica(tokValido);
    expect(pubValido).not.toBeNull();
    expect("rendaFamiliar" in (pubValido as Record<string, unknown>)).toBe(false);
    expect("clienteTelefone" in (pubValido as Record<string, unknown>)).toBe(false);

    expect(await obterERegistrarAberturaPublica(tokExpirado)).toBeNull();
    expect(await obterComparadorPublico(tokCompRev)).toBeNull();
  });

  it("8.8 obterDocumentoPorToken mascara CPF e restringe texto integral após assinatura", async () => {
    const tok = `ass-${randomBytes(8).toString("hex")}`;
    await prisma.assinaturaDocumento.create({
      data: {
        empresaId: c.empresas.empA.id,
        token: tok,
        titulo: "Termo Assinado",
        conteudoTexto: "Cláusulas confidenciais completas do contrato",
        hashSha256: "deadbeef",
        signatarioNome: "Signatário Teste",
        signatarioCpf: "11122233344",
        cpfInformado: "11122233344",
        status: "ASSINADO",
        assinadoEm: new Date(Date.now() - 48 * 3_600_000),
        assinaturaIp: "198.51.100.10",
      },
    });

    const doc = await obterDocumentoPorToken(tok);
    expect(doc).not.toBeNull();
    expect(doc!.signatarioCpf).not.toContain("11122233344");
    expect(doc!.signatarioCpf).toBe("111.***.***-44");
    expect(doc!.conteudoTexto).not.toContain("Cláusulas confidenciais");
    expect(doc!.assinaturaIp).toBeNull();
  });

  it("8.10 desativar usuário tira o CartaoBio público do ar imediatamente", async () => {
    const slug = `bio-et8-${randomBytes(4).toString("hex")}`;
    await prisma.cartaoBio.create({
      data: {
        empresaId: c.empresas.empA.id,
        usuarioId: c.usuarios.corretor2.id,
        slug,
        nome: "Corretor Cartão",
        ativo: true,
      },
    });

    expect(await obterCartaoBioPublico(slug)).not.toBeNull();
    await alternarAtivoUsuario(c.ctx.gestorA, c.usuarios.corretor2.id, false);
    expect(await obterCartaoBioPublico(slug)).toBeNull();

    // Restaura ativo para não afetar outros cenários
    await alternarAtivoUsuario(c.ctx.gestorA, c.usuarios.corretor2.id, true);
  });
});
