import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { criarReserva, atualizarCondicao, listarReservas } from "@/modules/reservas/reservas.service";
import { cancelarReserva } from "@/modules/reservas/reservas.cancelamento";
import { gerarContrato, alterarStatusContrato, obterContrato } from "@/modules/contratos/contratos.service";
import { mover } from "@/modules/workflow/workflow.service";
import {
  registrarInteresseSimulacaoPublica,
  salvarSimulacaoConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";
import { escopoLocacao, escopoLocacaoResolvido } from "@/modules/locacoes/locacoes.policy";
import { registrarInteresseVitrine } from "@/modules/vitrine/vitrine.service";
import { gerarCsv } from "@/modules/relatorios/csv";
import { salvarMetaComercial } from "@/modules/metas/metas.service";
import { excluirGrupoPermissao, salvarGrupoPermissao } from "@/modules/permissoes/grupos.service";
import { normalizarParametrosPro } from "@/modules/consorcios/motor-pro";

let c: Cenario;
let empId = "";
let modeloContratoId = "";
const unidades: string[] = [];
const sitReserva: Record<string, string> = {};

const series = [
  { tipo: "SINAL" as const, percentual: 10, parcelas: 1, inicioMeses: 0 },
  { tipo: "FINANCIAMENTO" as const, percentual: 90, parcelas: 1, inicioMeses: 30 },
];

beforeAll(async () => {
  c = await criarCenario();
  const E = c.empresas.empA.id;

  const emp = await prisma.empreendimento.create({
    data: {
      empresaId: E,
      nome: "Emp Etapa 2",
      cidade: "Aracaju",
      uf: "SE",
      imobiliarias: { create: { imobiliariaId: c.usuarios.gerenteX.imobiliariaId! } },
    },
  });
  empId = emp.id;

  const etapa = await prisma.etapa.create({ data: { empresaId: E, empreendimentoId: emp.id, nome: "E1" } });
  const bloco = await prisma.bloco.create({ data: { empresaId: E, etapaId: etapa.id, nome: "A" } });
  for (const numero of ["101", "102", "103", "104", "105"]) {
    const un = await prisma.unidade.create({
      data: { empresaId: E, blocoId: bloco.id, numero, tipologia: "Apto", areaPrivativa: 60, areaTotal: 65 },
    });
    unidades.push(un.id);
  }
  await prisma.tabelaPreco.create({
    data: {
      empresaId: E,
      empreendimentoId: emp.id,
      nome: "Tabela E2",
      vigenciaInicio: new Date("2026-01-01"),
      descontoMaximo: 5,
      itens: { create: unidades.map((unidadeId) => ({ unidadeId, valor: 250_000 })) },
      series: { create: series.map((s, ordem) => ({ ...s, ordem })) },
    },
  });

  await prisma.usuarioPerfil.createMany({
    data: [c.usuarios.corretor1, c.usuarios.corretor2].map((u) => ({ usuarioId: u.id, perfil: "CORRETOR" as const })),
    skipDuplicates: true,
  });

  for (const [ordem, def] of [
    { nome: "Nova reserva", prazoHoras: 48, cancela: false },
    { nome: "Em análise", prazoHoras: 48, cancela: false },
    { nome: "Cancelada", prazoHoras: null, cancela: true },
  ].entries()) {
    const s = await prisma.workflowSituacao.create({
      data: {
        empresaId: E,
        processo: "RESERVA",
        nome: def.nome,
        ordem,
        prazoHoras: def.prazoHoras,
        cancela: def.cancela,
      },
    });
    sitReserva[def.nome] = s.id;
  }

  const modelo = await prisma.modeloContrato.create({
    data: {
      empresaId: E,
      nome: "Modelo Padrão E2",
      conteudo: "Contrato de teste para {{cliente.nome}} na unidade {{unidade.numero}}.",
    },
  });
  modeloContratoId = modelo.id;
});

afterAll(async () => {
  await prisma.simulacaoConsorcio.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.contratoLocacao.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.metaComercial.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.grupoPermissao.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await limparCenario(c);
});

describe("Etapa 2 — Reserva, consórcio público e acessos", () => {
  it("2.1: reserva não mistura casal com mesmo telefone e CPFs diferentes nem associado sem CPF com telefone de terceiro; reaproveita mesmo CPF com telefone novo", async () => {
    const E = c.empresas.empA.id;
    const pessoaBase = await prisma.pessoa.create({
      data: { empresaId: E, nome: "Titular Teste Um", cpf: "39053344705", telefone: "79999001122" },
    });

    // Casal: mesmo telefone, CPF diferente -> deve criar NOVA Pessoa (não reutilizar pessoaBase)
    const rCasalId = await criarReserva(c.ctx.corretor1, {
      unidadeId: unidades[0],
      pessoa: { nome: "Conjuge Teste Dois", cpf: "15350946056", telefone: "79999001122" },
      valorTotal: 250_000,
      series,
      // Associado SEM CPF com o mesmo telefone do titular (nome diferente) -> cria nova Pessoa
      associados: [{ tipo: "COMPOSITOR_RENDA", nome: "Parente Sem Cpf", telefone: "79999001122" }],
    });
    const rCasal = await prisma.reserva.findUniqueOrThrow({
      where: { id: rCasalId },
      include: { pessoa: true, associados: { include: { pessoa: true } } },
    });
    expect(rCasal.pessoaId).not.toBe(pessoaBase.id);
    expect(rCasal.pessoa.nome).toBe("Conjuge Teste Dois");
    expect(rCasal.associados).toHaveLength(1);
    expect(rCasal.associados[0].pessoaId).not.toBe(pessoaBase.id);
    expect(rCasal.associados[0].pessoa.nome).toBe("Parente Sem Cpf");

    // Mesmo CPF com telefone novo -> deve reaproveitar pessoaBase
    const rMesmoCpfId = await criarReserva(c.ctx.corretor1, {
      unidadeId: unidades[1],
      pessoa: { nome: "Titular Teste Um", cpf: "39053344705", telefone: "79988776655" },
      valorTotal: 250_000,
      series,
      associados: [],
    });
    const rMesmoCpf = await prisma.reserva.findUniqueOrThrow({ where: { id: rMesmoCpfId } });
    expect(rMesmoCpf.pessoaId).toBe(pessoaBase.id);

    // Corretor 2 tentando reservar para cliente já com reserva ativa do Corretor 1 -> bloqueado
    await expect(
      criarReserva(c.ctx.corretor2, {
        unidadeId: unidades[2],
        pessoa: { nome: "Titular Teste Um", cpf: "39053344705", telefone: "79988776655" },
        valorTotal: 250_000,
        series,
        associados: [],
      }),
    ).rejects.toThrow(/outro corretor/i);
  });

  it("2.2: interesse público no consórcio valida nível no servidor, grava em campos próprios sem alterar proposta e recusa status final", async () => {
    const { id, tokenPublico } = await salvarSimulacaoConsorcio(c.ctx.gestorA, {
      nome: "Simulação E2",
      clienteNome: "Cliente Sim E2",
      status: "EM_ANALISE",
      parametros: normalizarParametrosPro({ valorCredito: 300_000, prazoMeses: 200 }),
    });

    const antes = await prisma.simulacaoConsorcio.findUniqueOrThrow({ where: { id } });

    // Nível inexistente -> rejeitado
    await expect(registrarInteresseSimulacaoPublica(tokenPublico, { nivel: "BilhonarioFake" })).rejects.toThrow(
      /inválida/i,
    );

    // Nível válido ("Investidor") -> grava em interesseCliente* e NÃO altera status nem valorCredito
    const res = await registrarInteresseSimulacaoPublica(tokenPublico, { nivel: "Investidor" });
    expect(res.nivel).toBe("Investidor");
    expect(res.valorCredito).toBe(450_000);

    const depois = await prisma.simulacaoConsorcio.findUniqueOrThrow({ where: { id } });
    expect(depois.status).toBe("EM_ANALISE");
    expect(Number(depois.valorCredito)).toBe(Number(antes.valorCredito));
    expect(depois.interesseClienteNivel).toBe("Investidor");
    expect(Number(depois.interesseClienteValor)).toBe(450_000);
    expect(depois.interesseClienteEm).not.toBeNull();

    // Status final (VENDIDA / REJEITADA) -> recusado
    await prisma.simulacaoConsorcio.update({ where: { id }, data: { status: "VENDIDA" } });
    await expect(registrarInteresseSimulacaoPublica(tokenPublico, { nivel: "Essencial" })).rejects.toThrow(
      /encerrada/i,
    );
  });

  it("2.3: CORRESPONDENTE pode ler reserva, mas não pode alterar condição, cancelar, gerar/alterar contrato nem mover no workflow", async () => {
    const E = c.empresas.empA.id;
    const corresp = await prisma.correspondente.create({
      data: { empresaId: E, razaoSocial: "CCA Etapa 2", cnpj: "33444555000166" },
    });
    const sitPc = await prisma.workflowSituacao.create({
      data: { empresaId: E, processo: "PRECADASTRO", nome: "Aprovado E2", ordem: 0, finaliza: true },
    });
    const pessoa = await prisma.pessoa.create({
      data: { empresaId: E, nome: "Comprador Reserva 23", cpf: "52998224725", telefone: "79977001122" },
    });
    const pc = await prisma.preCadastro.create({
      data: {
        empresaId: E,
        pessoaId: pessoa.id,
        empreendimentoId: empId,
        corretorId: c.usuarios.corretor1.id,
        correspondenteId: corresp.id,
        situacaoId: sitPc.id,
        rendaComprovada: 7000,
      },
    });

    const reservaId = await criarReserva(c.ctx.gestorA, {
      unidadeId: unidades[3],
      pessoa: { nome: "Comprador Reserva 23", cpf: "52998224725", telefone: "79977001122" },
      corretorId: c.usuarios.corretor1.id,
      preCadastroId: pc.id,
      valorTotal: 250_000,
      series,
      associados: [],
    });
    const contratoId = await gerarContrato(c.ctx.gestorA, reservaId, modeloContratoId);

    const ctxCorresp = {
      usuarioId: c.usuarios.corretor2.id,
      empresaId: E,
      nome: "Correspondente Teste",
      email: "corresp-e2@test.local",
      perfil: "CORRESPONDENTE" as const,
      imobiliariaId: null,
      correspondenteId: corresp.id,
      superAdmin: false,
    };

    // Leitura continua permitida para o correspondente da pasta
    const lista = await listarReservas(ctxCorresp, {});
    expect(lista.itens.some((x) => x.id === reservaId)).toBe(true);
    const contratoLido = await obterContrato(ctxCorresp, contratoId);
    expect(contratoLido?.id).toBe(contratoId);

    // Todas as operações de escrita são bloqueadas
    await expect(atualizarCondicao(ctxCorresp, reservaId, { valorTotal: 245_000, series })).rejects.toThrow(/não pode/i);
    await expect(cancelarReserva(ctxCorresp, reservaId, "Tentativa indevida")).rejects.toThrow(/não pode/i);
    await expect(gerarContrato(ctxCorresp, reservaId, modeloContratoId)).rejects.toThrow(/não pode/i);
    await expect(alterarStatusContrato(ctxCorresp, contratoId, "ENVIADO")).rejects.toThrow(/não pode/i);
    await expect(mover(ctxCorresp, "Reserva", reservaId, sitReserva["Em análise"])).rejects.toThrow(/visualizar/i);
  });

  it("2.4: escopoLocacao isola imobiliária e coordenador de imobiliária; contratos sem corretorId só para GESTOR e COORDENADOR da matriz", async () => {
    const E = c.empresas.empA.id;
    const imobA = c.usuarios.gerenteX.imobiliariaId!;
    const imobB = (
      await prisma.imobiliaria.create({ data: { empresaId: E, razaoSocial: "Imob B Ltda", nomeFantasia: "Imob B", cnpj: "11222333000181" } })
    ).id;
    const corrB = await prisma.usuario.create({
      data: { empresaId: E, nome: "Corretor Imob B", email: `corrb-${Date.now()}@test.local`, senhaHash: "x", imobiliariaId: imobB },
    });

    const baseContrato = {
      empresaId: E,
      proprietarioNome: "Prop",
      inquilinoNome: "Inq",
      valorAluguel: 2000,
      inicioVigencia: new Date("2026-01-01"),
      fimVigencia: new Date("2027-01-01"),
    };
    const [cImobA, cImobB, cSemCorretor] = await Promise.all([
      prisma.contratoLocacao.create({ data: { ...baseContrato, imovelReferencia: "Apto A", corretorId: c.usuarios.corretor1.id } }),
      prisma.contratoLocacao.create({ data: { ...baseContrato, imovelReferencia: "Apto B", corretorId: corrB.id } }),
      prisma.contratoLocacao.create({ data: { ...baseContrato, imovelReferencia: "Apto Matriz", corretorId: null } }),
    ]);

    const whereImobA = await escopoLocacaoResolvido(c.ctx.gerenteX, prisma);
    const visiveisImobA = (await prisma.contratoLocacao.findMany({ where: whereImobA, select: { id: true } })).map((x) => x.id);
    expect(visiveisImobA).toContain(cImobA.id);
    expect(visiveisImobA).not.toContain(cImobB.id);
    expect(visiveisImobA).not.toContain(cSemCorretor.id);

    // Coordenador da imobiliária A também não vê B nem sem corretor
    const whereCoordImobA = await escopoLocacaoResolvido(
      { ...c.ctx.gerenteX, perfil: "COORDENADOR", imobiliariaId: imobA },
      prisma,
    );
    const visiveisCoordA = (await prisma.contratoLocacao.findMany({ where: whereCoordImobA, select: { id: true } })).map((x) => x.id);
    expect(visiveisCoordA).toContain(cImobA.id);
    expect(visiveisCoordA).not.toContain(cImobB.id);
    expect(visiveisCoordA).not.toContain(cSemCorretor.id);

    // Coordenador da matriz (imobiliariaId = null) vê todos, incluindo sem corretor
    const whereCoordMatriz = escopoLocacao({ ...c.ctx.gestorA, perfil: "COORDENADOR", imobiliariaId: null, superAdmin: false });
    const visiveisMatriz = (await prisma.contratoLocacao.findMany({ where: whereCoordMatriz, select: { id: true } })).map((x) => x.id);
    expect(visiveisMatriz).toEqual(expect.arrayContaining([cImobA.id, cImobB.id, cSemCorretor.id]));
  });

  it("2.5: vitrine pública não anexa pessoa existente, valida empreendimentoId da empresa e não expõe leadId/corretor", async () => {
    const E = c.empresas.empA.id;
    const pessoaExistente = await prisma.pessoa.create({
      data: { empresaId: E, nome: "Cliente Sigiloso", cpf: "11144477735", telefone: "79966554433", rendaFamiliar: 12_000 },
    });

    // Empreendimento de outra empresa -> recusado
    const empOutra = await prisma.empreendimento.create({
      data: { empresaId: c.empresas.empB.id, nome: "Emp Outra", cidade: "Salvador", uf: "BA" },
    });
    await expect(
      registrarInteresseVitrine({
        slug: c.empresas.empA.slug,
        nome: "Visitante Vitrine",
        telefone: "79966554433",
        empreendimentoId: empOutra.id,
      }),
    ).rejects.toThrow(/empreendimento inválido/i);

    const res = await registrarInteresseVitrine({
      slug: c.empresas.empA.slug,
      nome: "Visitante Vitrine",
      telefone: "79966554433",
      empreendimentoId: empId,
    });
    expect(res).toEqual({ recebido: true });
    expect("leadId" in res).toBe(false);
    expect("corretorNome" in res).toBe(false);

    // O lead criado pela vitrine NÃO aponta para pessoaExistente (que tem CPF e renda sigilosos)
    const leadCriado = await prisma.lead.findFirstOrThrow({
      where: { empresaId: E, origem: "Vitrine Pública", pessoa: { nome: "Visitante Vitrine" } },
      orderBy: { criadoEm: "desc" },
    });
    expect(leadCriado.pessoaId).not.toBe(pessoaExistente.id);
  });

  it("2.6: gerarCsv neutraliza fórmulas (=, +, -, @) e preserva números negativos", () => {
    const csv = gerarCsv(
      ["Nome", "Formula", "Mais", "MenosTexto", "Arroba", "ValorNegativo"],
      [["Cliente", "=cmd|'/C calc'!A0", "+2+2", "-SUM(A1:A2)", "@HYPERLINK()", "-1250,50"]],
    );
    expect(csv).toContain(`"'=cmd|'/C calc'!A0"`);
    expect(csv).toContain(`"'+2+2"`);
    expect(csv).toContain(`"'-SUM(A1:A2)"`);
    expect(csv).toContain(`"'@HYPERLINK()"`);
    // Número negativo puro não recebe apóstrofo
    expect(csv).toContain(`"-1250,50"`);
    expect(csv).not.toContain(`"'-1250,50"`);
  });

  it("2.7: salvarMetaComercial bloqueia CORRETOR e restringe COORDENADOR de imobiliária aos corretores dela", async () => {
    const rCorr = await salvarMetaComercial(c.ctx.corretor1, {
      competencia: "2026-12",
      corretorId: c.usuarios.corretor1.id,
      metaVgv: 500_000,
      metaVendas: 3,
      metaPastas: 5,
    });
    expect(rCorr.ok).toBe(false);

    const imobOutra = await prisma.imobiliaria.create({
      data: { empresaId: c.empresas.empA.id, razaoSocial: "Imob Meta Outra", nomeFantasia: "Imob Meta Outra", cnpj: "22333444000192" },
    });
    const ctxCoordOutra = {
      ...c.ctx.gerenteX,
      perfil: "COORDENADOR" as const,
      imobiliariaId: imobOutra.id,
      superAdmin: false,
    };
    // Coordenador de imobiliária não altera meta global da empresa nem corretor de outra imobiliária
    const rGlobal = await salvarMetaComercial(ctxCoordOutra, {
      competencia: "2026-12",
      corretorId: null,
      metaVgv: 900_000,
      metaVendas: 5,
      metaPastas: 0,
    });
    expect(rGlobal.ok).toBe(false);

    const rOutroCorr = await salvarMetaComercial(ctxCoordOutra, {
      competencia: "2026-12",
      corretorId: c.usuarios.corretor1.id,
      metaVgv: 400_000,
      metaVendas: 2,
      metaPastas: 0,
    });
    expect(rOutroCorr.ok).toBe(false);

    // Gestor consegue definir meta normalmente
    const rGestor = await salvarMetaComercial(c.ctx.gestorA, {
      competencia: "2026-12",
      corretorId: c.usuarios.corretor1.id,
      metaVgv: 600_000,
      metaVendas: 3,
      metaPastas: 4,
    });
    expect(rGestor.ok).toBe(true);
  });

  it("2.8: grupos de permissão exigem equipe.gerenciar, impedem auto-escalada e bloqueiam conceder permissão não possuída", async () => {
    // Gestor restringe gerenteX a um grupo SEM equipe.gerenciar e SEM leads.transferir
    const gRestrito = await salvarGrupoPermissao(c.ctx.gestorA, {
      nome: "Grupo Restrito Imob",
      permissoes: ["disponibilidade.ver"],
      membrosIds: [c.usuarios.gerenteX.id],
    });
    expect(gRestrito.ok).toBe(true);

    // gerenteX tenta criar um grupo novo para recuperar permissões -> bloqueado por faltar equipe.gerenciar
    const tentativaSemEquipe = await salvarGrupoPermissao(c.ctx.gerenteX, {
      nome: "Auto Escalada",
      permissoes: ["leads.transferir"],
      membrosIds: [c.usuarios.gerenteX.id],
    });
    expect(tentativaSemEquipe.ok).toBe(false);

    // Gestor dá equipe.gerenciar + disponibilidade.ver (mas NÃO leads.transferir) para gerenteX
    await salvarGrupoPermissao(c.ctx.gestorA, {
      id: gRestrito.ok ? gRestrito.id : undefined,
      nome: "Grupo Restrito Imob",
      permissoes: ["disponibilidade.ver", "equipe.gerenciar"],
      membrosIds: [c.usuarios.gerenteX.id],
    });

    // gerenteX não pode se incluir em grupo novo
    const tentativaAutoIncluir = await salvarGrupoPermissao(c.ctx.gerenteX, {
      nome: "Incluir Eu Mesmo",
      permissoes: ["disponibilidade.ver"],
      membrosIds: [c.usuarios.gerenteX.id],
    });
    expect(tentativaAutoIncluir.ok).toBe(false);

    // gerenteX não pode conceder leads.transferir que não possui
    const tentativaPermissaoMaior = await salvarGrupoPermissao(c.ctx.gerenteX, {
      nome: "Permissão Maior",
      permissoes: ["leads.transferir"],
      membrosIds: [c.usuarios.corretor1.id],
    });
    expect(tentativaPermissaoMaior.ok).toBe(false);

    // gerenteX não pode excluir o grupo do qual faz parte
    if (gRestrito.ok) {
      const tentativaExcluirProprio = await excluirGrupoPermissao(c.ctx.gerenteX, gRestrito.id);
      expect(tentativaExcluirProprio.ok).toBe(false);
    }

    // gerenteX PODE criar grupo para corretor1 com permissão que possui ("disponibilidade.ver")
    const valido = await salvarGrupoPermissao(c.ctx.gerenteX, {
      nome: "Corretores Leitura",
      permissoes: ["disponibilidade.ver"],
      membrosIds: [c.usuarios.corretor1.id],
    });
    expect(valido.ok).toBe(true);
  });
});
