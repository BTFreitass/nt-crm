import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { formatarDataSemHora } from "@/lib/format";
import { calcularSimulacaoMcmv, detectarFaixaMcmvPorRenda } from "@/modules/financiamento/motor-mcmv";
import { alternarAtivoUsuario, excluirUsuario, salvarUsuario, trocarSenha } from "@/modules/usuarios/usuarios.service";
import { processarVencimentos } from "@/modules/automacoes/vencimentos.service";
import { criarPreCadastro, registrarParecer, reprovarPreCadastroComMotivo } from "@/modules/precadastros/precadastros.service";
import { criarLead, verificarDuplicidade } from "@/modules/leads/leads.service";
import { importarLeadsCsv } from "@/modules/importacao/importacao.service";
import { registrarVisitantePdv } from "@/modules/pdv/pdv.service";
import { capturarLeadCartaoBio } from "@/modules/cartao-bio/cartao-bio.service";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;
let superAdminId = "";
let coordenadorId = "";
let empId = "";
let sitReservaAberta = "";
let sitReservaCancel = "";
let sitPcNova = "";
let sitPcReprovado = "";

beforeAll(async () => {
  c = await criarCenario();
  const E = c.empresas.empA.id;
  const senhaHash = await bcrypt.hash("SenhaForte123!", 10);

  await prisma.usuarioPerfil.createMany({
    data: [
      { usuarioId: c.usuarios.gestorA.id, perfil: "GESTOR" },
      { usuarioId: c.usuarios.corretor1.id, perfil: "CORRETOR" },
      { usuarioId: c.usuarios.corretor2.id, perfil: "CORRETOR" },
    ],
    skipDuplicates: true,
  });

  superAdminId = (
    await prisma.usuario.create({
      data: {
        empresaId: E,
        nome: "Super Admin Teste",
        email: `sa-${Date.now()}@teste.com`,
        senhaHash,
        superAdmin: true,
        perfis: { create: [{ perfil: "GESTOR" }] },
      },
    })
  ).id;

  coordenadorId = (
    await prisma.usuario.create({
      data: {
        empresaId: E,
        nome: "Coordenador Equipe",
        email: `coord-${Date.now()}@teste.com`,
        senhaHash,
        imobiliariaId: c.usuarios.gerenteX.imobiliariaId,
        perfis: { create: [{ perfil: "COORDENADOR" }] },
      },
    })
  ).id;

  const emp = await prisma.empreendimento.create({
    data: {
      empresaId: E,
      nome: "Residencial Auditoria",
      cidade: "Aracaju",
      uf: "SE",
      imobiliarias: { create: { imobiliariaId: c.usuarios.gerenteX.imobiliariaId! } },
    },
  });
  empId = emp.id;

  sitReservaAberta = (
    await prisma.workflowSituacao.create({
      data: { empresaId: E, processo: "RESERVA", nome: "Em análise", ordem: 0 },
    })
  ).id;
  sitReservaCancel = (
    await prisma.workflowSituacao.create({
      data: { empresaId: E, processo: "RESERVA", nome: "Cancelada", ordem: 1, cancela: true },
    })
  ).id;

  sitPcNova = (
    await prisma.workflowSituacao.create({
      data: { empresaId: E, processo: "PRECADASTRO", nome: "Nova avaliação", ordem: 0 },
    })
  ).id;
  sitPcReprovado = (
    await prisma.workflowSituacao.create({
      data: { empresaId: E, processo: "PRECADASTRO", nome: "Reprovado", ordem: 1, cancela: true, bloqueiaCorretor: true },
    })
  ).id;

  await prisma.workflowSituacao.create({
    data: { empresaId: E, processo: "LEAD", nome: "Pré-cadastro", ordem: 5 },
  });
});

afterAll(async () => {
  await prisma.cartaoBio.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await limparCenario(c);
});

describe("Auditoria Onda 1 — Segurança, Sessão e Integridade", () => {
  it("SEG-02: gestor e coordenador não alteram, desativam nem excluem Super-Admin; coordenador só gerencia corretores", async () => {
    const sa = await prisma.usuario.findUniqueOrThrow({ where: { id: superAdminId } });
    await expect(
      salvarUsuario(c.ctx.gestorA, superAdminId, {
        nome: sa.nome,
        email: sa.email,
        senha: "NovaSenhaHacker99",
        ativo: true,
        perfis: ["GESTOR"],
      }),
    ).rejects.toThrow("Super-Admin");

    await expect(alternarAtivoUsuario(c.ctx.gestorA, superAdminId, false)).rejects.toThrow("Super-Admin");
    await expect(excluirUsuario(c.ctx.gestorA, superAdminId)).rejects.toThrow("Super-Admin");

    const ctxCoord = {
      usuarioId: coordenadorId,
      empresaId: c.empresas.empA.id,
      perfil: "COORDENADOR" as const,
      imobiliariaId: c.usuarios.gerenteX.imobiliariaId,
      correspondenteId: null,
    };
    await expect(alternarAtivoUsuario(ctxCoord, c.usuarios.gestorA.id, false)).rejects.toThrow();
  });

  it("SEG-03: trocar senha, mudar perfil ou desativar incrementa versaoSessao imediatamente", async () => {
    const E = c.empresas.empA.id;
    const senhaHash = await bcrypt.hash("SenhaInicial99!", 10);
    const u = await prisma.usuario.create({
      data: {
        empresaId: E,
        nome: "Usuario Sessao",
        email: `sessao-${Date.now()}@teste.com`,
        senhaHash,
        perfis: { create: [{ perfil: "GESTOR" }, { perfil: "CORRETOR" }] },
      },
    });
    expect(u.versaoSessao).toBe(1);

    // Rebaixamento de perfil incrementa versaoSessao
    await salvarUsuario(c.ctx.gestorA, u.id, {
      nome: u.nome,
      email: u.email,
      ativo: true,
      perfis: ["CORRETOR"],
    });
    const aposRebaixar = await prisma.usuario.findUniqueOrThrow({ where: { id: u.id } });
    expect(aposRebaixar.versaoSessao).toBe(2);

    // Troca de senha pelo próprio usuário incrementa versaoSessao
    const res = await trocarSenha(
      { usuarioId: u.id, empresaId: E, perfil: "CORRETOR", imobiliariaId: null, correspondenteId: null },
      { atual: "SenhaInicial99!", nova: "NovaSenhaForte88!", confirmacao: "NovaSenhaForte88!" },
    );
    expect(res.versaoSessao).toBe(3);

    // Desativar incrementa versaoSessao
    await alternarAtivoUsuario(c.ctx.gestorA, u.id, false);
    const aposDesativar = await prisma.usuario.findUniqueOrThrow({ where: { id: u.id } });
    expect(aposDesativar.versaoSessao).toBe(4);
  });

  it("FUN-01 e FUN-14: vencimento automático ignora reservas aprovadas e transfere pasta + tarefas junto com lead vencido", async () => {
    const E = c.empresas.empA.id;
    const etapa = await prisma.etapa.create({ data: { empresaId: E, empreendimentoId: empId, nome: "Etapa 1", ordem: 0 } });
    const bloco = await prisma.bloco.create({ data: { empresaId: E, etapaId: etapa.id, nome: "Bloco A" } });
    const unAprov = await prisma.unidade.create({
      data: { empresaId: E, blocoId: bloco.id, numero: "101", tipologia: "2Q", areaPrivativa: 50, areaTotal: 55, situacao: "RESERVADA" },
    });
    const unPendente = await prisma.unidade.create({
      data: { empresaId: E, blocoId: bloco.id, numero: "102", tipologia: "2Q", areaPrivativa: 50, areaTotal: 55, situacao: "RESERVADA" },
    });

    const passado = new Date(Date.now() - 86_400_000 * 3);
    const resAprov = await prisma.reserva.create({
      data: {
        empresaId: E,
        unidadeId: unAprov.id,
        pessoaId: c.leads.lead1.pessoaId,
        corretorId: c.usuarios.corretor1.id,
        situacaoId: sitReservaAberta,
        valorTabela: 250000,
        valorTotal: 250000,
        validadeAte: passado,
        aprovada: true,
        ativa: true,
      },
    });
    const resPend = await prisma.reserva.create({
      data: {
        empresaId: E,
        unidadeId: unPendente.id,
        pessoaId: c.leads.lead2.pessoaId,
        corretorId: c.usuarios.corretor2.id,
        situacaoId: sitReservaAberta,
        valorTabela: 250000,
        valorTotal: 250000,
        validadeAte: passado,
        aprovada: false,
        ativa: true,
      },
    });

    // Cria fila com corretor2 para redistribuir lead1 vencido (junto com pasta + tarefa)
    await prisma.filaDistribuicao.create({
      data: {
        empresaId: E,
        nome: "Fila Teste",
        membros: { create: [{ empresaId: E, corretorId: c.usuarios.corretor2.id, ordem: 0 }] },
      },
    });
    const pcLead1 = await prisma.preCadastro.create({
      data: {
        empresaId: E,
        pessoaId: c.leads.lead1.pessoaId,
        leadId: c.leads.lead1.id,
        empreendimentoId: empId,
        corretorId: c.usuarios.corretor1.id,
        situacaoId: sitPcNova,
        rendaComprovada: 5000,
      },
    });
    const tarefaLead1 = await prisma.tarefa.create({
      data: {
        empresaId: E,
        leadId: c.leads.lead1.id,
        titulo: "Ligar cliente",
        dataHora: new Date(),
        responsavelId: c.usuarios.corretor1.id,
      },
    });
    await prisma.lead.update({ where: { id: c.leads.lead1.id }, data: { vencimentoEm: passado } });

    const r = await processarVencimentos({ empresaId: E, usuarioExecutorId: c.usuarios.gestorA.id });
    expect(r.reservasCanceladas).toBe(1);

    const aprovDepois = await prisma.reserva.findUniqueOrThrow({ where: { id: resAprov.id } });
    const pendDepois = await prisma.reserva.findUniqueOrThrow({ where: { id: resPend.id } });
    expect(aprovDepois.ativa).toBe(true);
    expect(aprovDepois.situacaoId).toBe(sitReservaAberta);
    expect(pendDepois.ativa).toBe(false);
    expect(pendDepois.situacaoId).toBe(sitReservaCancel);

    const unAprovDepois = await prisma.unidade.findUniqueOrThrow({ where: { id: unAprov.id } });
    const unPendDepois = await prisma.unidade.findUniqueOrThrow({ where: { id: unPendente.id } });
    expect(unAprovDepois.situacao).toBe("RESERVADA");
    expect(unPendDepois.situacao).toBe("DISPONIVEL");

    // Pasta e tarefa foram transferidas junto com o lead vencido (FUN-14)
    const pcDepois = await prisma.preCadastro.findUniqueOrThrow({ where: { id: pcLead1.id } });
    const tarDepois = await prisma.tarefa.findUniqueOrThrow({ where: { id: tarefaLead1.id } });
    expect(pcDepois.corretorId).toBe(c.usuarios.corretor2.id);
    expect(tarDepois.responsavelId).toBe(c.usuarios.corretor2.id);
  });

  it("FUN-04: formatarDataSemHora não recua 1 dia para datas civis", () => {
    expect(formatarDataSemHora("1990-05-10")).toBe("10/05/1990");
    expect(formatarDataSemHora(new Date("1990-05-10T00:00:00.000Z"))).toBe("10/05/1990");
    expect(formatarDataSemHora("2024-01-01T00:00:00.000Z")).toBe("01/01/2024");
  });

  it("FUN-06: motor MCMV usa faixas vigentes de 22/04/2026", () => {
    expect(
      calcularSimulacaoMcmv({ valorImovel: 260_000, rendaFamiliar: 3_100, entrada: 20_000, fgts: 0, prazoMeses: 360, cotistaFgts: true }).faixaMcmv,
    ).toBe("MCMV · Faixa 1");
    expect(
      calcularSimulacaoMcmv({ valorImovel: 270_000, rendaFamiliar: 4_900, entrada: 20_000, fgts: 0, prazoMeses: 360, cotistaFgts: false }).faixaMcmv,
    ).toBe("MCMV · Faixa 2");
    expect(
      calcularSimulacaoMcmv({ valorImovel: 390_000, rendaFamiliar: 9_500, entrada: 40_000, fgts: 0, prazoMeses: 360, cotistaFgts: false }).faixaMcmv,
    ).toBe("MCMV · Faixa 3");
    expect(
      calcularSimulacaoMcmv({ valorImovel: 580_000, rendaFamiliar: 12_800, entrada: 80_000, fgts: 0, prazoMeses: 360, cotistaFgts: false }).faixaMcmv,
    ).toBe("MCMV · Faixa 4");
    expect(detectarFaixaMcmvPorRenda(9_500)).toContain("Faixa 3");
  });

  it("FUN-07: reprovar pelo Kanban preserva avaliação, financiamento, subsídio, prazo e taxa", async () => {
    await prisma.pessoa.update({ where: { id: c.leads.lead2.pessoaId }, data: { cpf: "52998224725" } });
    await prisma.lead.update({ where: { id: c.leads.lead2.id }, data: { empreendimentoId: empId } });
    const pcId = await criarPreCadastro(c.ctx.corretor2, { leadId: c.leads.lead2.id, rendaComprovada: "6.000,00" });
    await registrarParecer(c.ctx.gestorA, pcId, {
      valorAvaliacao: "300.000,00",
      valorFinanciamento: "240.000,00",
      subsidio: "15.000,00",
      prazoMeses: 360,
      taxaJuros: "8,5",
      parecer: "Análise inicial",
    });

    await reprovarPreCadastroComMotivo(c.ctx.gestorA, pcId, "Restrição cadastral no BACEN", sitPcReprovado);

    const pcDepois = await prisma.preCadastro.findUniqueOrThrow({ where: { id: pcId } });
    expect(pcDepois.situacaoId).toBe(sitPcReprovado);
    expect(pcDepois.parecer).toBe("Restrição cadastral no BACEN");
    expect(Number(pcDepois.valorAvaliacao)).toBe(300_000);
    expect(Number(pcDepois.valorFinanciamento)).toBe(240_000);
    expect(Number(pcDepois.subsidio)).toBe(15_000);
    expect(pcDepois.prazoMeses).toBe(360);
    expect(Number(pcDepois.taxaJuros)).toBe(8.5);
  });

  it("FUN-08, SEG-05, FUN-12 e FUN-19: não mistura cônjuges com CPF diferente, bloqueia vazamento entre corretores, não duplica importação nem CPF no PDV", async () => {
    const telCasal = "79988887777";
    const baseCampos = {
      nascimento: "1990-05-10",
      rg: "1234567",
      regimeTrabalho: "CLT",
      profissao: "Analista",
      rendaFamiliar: "5000",
      tem3AnosCarteira: "Sim",
      email: "casal@teste.com",
      estadoCivil: "Casado(a)",
      regimeBens: "Comunhão parcial de bens",
      possuiDependentes: "Não",
    };

    // Marido cadastrado pelo corretor1
    const marido = await criarLead(c.ctx.corretor1, {
      ...baseCampos,
      nome: "Carlos Marido",
      telefone: telCasal,
      cpf: "11144477735",
      origem: "Instagram",
      empreendimentoId: empId,
    });

    // SEG-05: corretor2 tenta cadastrar só pelo telefone do marido (sem informar CPF diferente) → bloqueado sem vazar nome/CPF
    const dupCheck = await verificarDuplicidade(c.ctx.corretor2, { telefone: telCasal });
    expect(dupCheck.bloqueado).toBe(true);
    expect(dupCheck.mensagem).not.toContain("Carlos Marido");

    // SEG-05: corretor2 tenta cadastrar com mesmo CPF de outro corretor → bloqueado sem vazar nome/corretor
    await expect(
      criarLead(c.ctx.corretor2, {
        ...baseCampos,
        nome: "Tentativa Vazamento",
        telefone: telCasal,
        cpf: "11144477735",
        origem: "Site",
        empreendimentoId: empId,
      }),
    ).rejects.toThrow("outro atendimento");

    // Também garante que a mensagem de erro não vaza o nome do cliente de outro corretor
    try {
      await criarLead(c.ctx.corretor2, {
        ...baseCampos,
        nome: "Tentativa Vazamento",
        telefone: telCasal,
        cpf: "11144477735",
        origem: "Site",
        empreendimentoId: empId,
      });
    } catch (err) {
      expect(String(err)).not.toContain("Carlos Marido");
    }

    // FUN-08: Esposa com MESMO telefone mas CPF DIFERENTE → cria nova Pessoa separada!
    const esposa = await criarLead(c.ctx.corretor2, {
      ...baseCampos,
      nome: "Maria Esposa",
      telefone: telCasal,
      cpf: "98765432100",
      origem: "Site",
      empreendimentoId: empId,
    });
    const leadMarido = await prisma.lead.findUniqueOrThrow({ where: { id: marido.id }, include: { pessoa: true } });
    const leadEsposa = await prisma.lead.findUniqueOrThrow({ where: { id: esposa.id }, include: { pessoa: true } });
    expect(leadEsposa.pessoaId).not.toBe(leadMarido.pessoaId);
    expect(leadEsposa.pessoa.nome).toBe("Maria Esposa");
    expect(leadMarido.pessoa.nome).toBe("Carlos Marido");

    // SEG-05 no Cartão Bio: submeter telefone de cliente do corretor1 no cartão do corretor2 NÃO anexa a Pessoa do corretor1
    const bioSlug = `bio-cor2-${Date.now()}`;
    await prisma.cartaoBio.create({
      data: {
        empresaId: c.empresas.empA.id,
        usuarioId: c.usuarios.corretor2.id,
        slug: bioSlug,
        nome: "Corretor 2",
      },
    });
    await capturarLeadCartaoBio(bioSlug, { nome: "Curioso Bio", telefone: telCasal });
    const leadBio = await prisma.lead.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, corretorId: c.usuarios.corretor2.id, origem: "Link na Bio / NFC" },
      include: { pessoa: true },
    });
    expect(leadBio.pessoaId).not.toBe(leadMarido.pessoaId);
    expect(leadBio.pessoa.cpf).toBeNull();

    // FUN-12: importar CSV com telefone de lead ativo NÃO duplica lead
    const antesImport = await prisma.lead.count({ where: { empresaId: c.empresas.empA.id, pessoaId: leadMarido.pessoaId } });
    await importarLeadsCsv(c.ctx.gestorA, {
      csvTexto: `nome;telefone;cpf\nCarlos Marido;${telCasal};11144477735`,
      empreendimentoId: empId,
      origemPadrao: "CSV Teste",
      usarRoleta: false,
    });
    const depoisImport = await prisma.lead.count({ where: { empresaId: c.empresas.empA.id, pessoaId: leadMarido.pessoaId } });
    expect(depoisImport).toBe(antesImport);

    // FUN-19: PDV rejeita CPF que já tem lead ativo
    await expect(
      registrarVisitantePdv(c.ctx.pdvA, {
        nome: "Carlos Repetido",
        telefone: telCasal,
        cpf: "11144477735",
        empreendimentoId: empId,
      }),
    ).rejects.toThrow("CPF já possui atendimento ativo");
  });
});
