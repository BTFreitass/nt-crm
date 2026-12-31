import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { processarVencimentos } from "@/modules/automacoes/vencimentos.service";
import { pagarEmLote } from "@/modules/comissoes/comissoes.service";
import { transferirCorretorPreCadastro } from "@/modules/precadastros/precadastros.service";
import { distratarVenda } from "@/modules/reservas/reservas.posvenda";
import { aprovarReserva, atualizarCondicao, criarReserva } from "@/modules/reservas/reservas.service";
import { salvarUsuario } from "@/modules/usuarios/usuarios.service";
import { criarWebhook, processarWebhookLead } from "@/modules/webhooks/webhooks.service";
import { mover } from "@/modules/workflow/workflow.service";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";

let c: Cenario;
const sufixo = Math.random().toString(36).slice(2, 7);

beforeAll(async () => {
  c = await criarCenario();
  const E = c.empresas.empA.id;
  await prisma.usuarioPerfil.createMany({
    data: [
      { usuarioId: c.usuarios.corretor1.id, perfil: "CORRETOR" },
      { usuarioId: c.usuarios.corretor2.id, perfil: "CORRETOR" },
      { usuarioId: c.usuarios.corretor3.id, perfil: "CORRETOR" },
    ],
    skipDuplicates: true,
  });
  await prisma.workflowSituacao.createMany({
    data: [
      { empresaId: E, processo: "LEAD", nome: "Venda Concluída", cor: "#16a34a", ordem: 90, finaliza: true },
      { empresaId: E, processo: "PRECADASTRO", nome: "Em montagem", cor: "#3b82f6", ordem: 1 },
      { empresaId: E, processo: "RESERVA", nome: "Reservada", cor: "#3b82f6", ordem: 1 },
      { empresaId: E, processo: "RESERVA", nome: "Aprovada", cor: "#10b981", ordem: 2, camposObrigatorios: ["aprovada"] },
      { empresaId: E, processo: "RESERVA", nome: "Vendida", cor: "#16a34a", ordem: 3, finaliza: true },
      { empresaId: E, processo: "RESERVA", nome: "Cancelada", cor: "#ef4444", ordem: 4, cancela: true },
      { empresaId: E, processo: "COMISSAO", nome: "Prevista", cor: "#3b82f6", ordem: 1 },
      { empresaId: E, processo: "COMISSAO", nome: "Paga", cor: "#16a34a", ordem: 2, finaliza: true },
      { empresaId: E, processo: "COMISSAO", nome: "Cancelada", cor: "#ef4444", ordem: 3, cancela: true },
    ],
  });
});

afterAll(async () => {
  await limparCenario(c);
});

async function criarUnidadeComTabela(nome: string) {
  const emp = await prisma.empreendimento.create({
    data: {
      empresaId: c.empresas.empA.id,
      nome,
      cidade: "Brasília",
      uf: "DF",
      imobiliarias: { create: { imobiliariaId: c.usuarios.gerenteX.imobiliariaId! } },
    },
  });
  const etapa = await prisma.etapa.create({ data: { empresaId: c.empresas.empA.id, empreendimentoId: emp.id, nome: "Etapa 1", ordem: 1 } });
  const bloco = await prisma.bloco.create({ data: { empresaId: c.empresas.empA.id, etapaId: etapa.id, nome: "Torre A", ordem: 1 } });
  const unidade = await prisma.unidade.create({
    data: {
      empresaId: c.empresas.empA.id,
      blocoId: bloco.id,
      numero: `101-${sufixo}`,
      tipologia: "2Q",
      areaPrivativa: 55,
      areaTotal: 70,
      situacao: "DISPONIVEL",
    },
  });
  const tabela = await prisma.tabelaPreco.create({
    data: {
      empresaId: c.empresas.empA.id,
      empreendimentoId: emp.id,
      nome: `Tab ${nome}`,
      vigenciaInicio: new Date(Date.now() - 86_400_000),
      descontoMaximo: 10,
      ativa: true,
      series: { create: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1, ordem: 0 }] },
      itens: { create: [{ unidadeId: unidade.id, valor: 300_000 }] },
    },
  });
  return { emp, unidade, tabela };
}

describe("Etapa 5: reservas, comissões, concorrência e rotina diária", () => {
  it("5.1: atualizarCondicao renova validadeAte ao revogar aprovação para evitar cancelamento na madrugada", async () => {
    const { unidade } = await criarUnidadeComTabela(`5.1-${sufixo}`);
    const reservaId = await criarReserva(c.ctx.corretor1, {
      unidadeId: unidade.id,
      pessoa: { nome: "Cliente Renovacao", cpf: "52998224725", telefone: "61999990001" },
      valorTotal: 300_000,
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });
    await aprovarReserva(c.ctx.gestorA, reservaId);

    // Simula reserva antiga já vencida antes da edição
    const passado = new Date(Date.now() - 72 * 3_600_000);
    await prisma.reserva.update({ where: { id: reservaId }, data: { validadeAte: passado } });

    await atualizarCondicao(c.ctx.corretor1, reservaId, {
      valorTotal: 295_000,
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });

    const apos = await prisma.reserva.findUniqueOrThrow({ where: { id: reservaId } });
    expect(apos.aprovada).toBe(false);
    expect(apos.alteradaAposAprovacao).toBe(true);
    expect(apos.validadeAte.getTime()).toBeGreaterThan(Date.now() + 60_000);
  });

  it("5.2: processarVencimentos isola item com erro sem interromper os demais e ordena pelos mais vencidos", async () => {
    const { unidade: u1 } = await criarUnidadeComTabela(`5.2a-${sufixo}`);
    const { unidade: u2 } = await criarUnidadeComTabela(`5.2b-${sufixo}`);

    const r1 = await criarReserva(c.ctx.corretor1, {
      unidadeId: u1.id,
      pessoa: { nome: "Reserva Vencida OK", cpf: "11144477735", telefone: "61999990002" },
      valorTotal: 300_000,
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });
    const r2 = await criarReserva(c.ctx.corretor1, {
      unidadeId: u2.id,
      pessoa: { nome: "Reserva Vencida 2", cpf: "71428793860", telefone: "61999990003" },
      valorTotal: 300_000,
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });

    // Ambas vencidas, r1 mais antiga que r2
    await prisma.reserva.update({ where: { id: r1 }, data: { validadeAte: new Date(Date.now() - 48 * 3_600_000) } });
    await prisma.reserva.update({ where: { id: r2 }, data: { validadeAte: new Date(Date.now() - 24 * 3_600_000) } });

    // Faz o 1º item falhar (situação de cancelamento exige documento "TERMO_CANCELAMENTO", só r2 tem esse documento aprovado)
    const sitCancel = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "RESERVA", cancela: true, ativa: true },
      orderBy: { ordem: "asc" },
    });
    const docsAntes = sitCancel.documentosObrigatorios;
    await prisma.workflowSituacao.update({
      where: { id: sitCancel.id },
      data: { documentosObrigatorios: ["TERMO_CANCELAMENTO"] },
    });
    await prisma.documento.create({
      data: {
        empresaId: c.empresas.empA.id,
        entidade: "Reserva",
        entidadeId: r2,
        tipo: "TERMO_CANCELAMENTO",
        nomeArquivo: "termo.pdf",
        url: "local/termo.pdf",
        status: "OK",
        enviadoPorId: c.usuarios.gestorA.id,
      },
    });

    try {
      const res = await processarVencimentos({ empresaId: c.empresas.empA.id });
      // r1 falhou, mas r2 foi cancelada normalmente sem derrubar a rotina
      expect(res.reservasCanceladas).toBeGreaterThanOrEqual(1);
      expect(res.erros.some((e) => e.tipo === "Reserva" && e.id === r1)).toBe(true);

      const [check1, check2] = await Promise.all([
        prisma.reserva.findUniqueOrThrow({ where: { id: r1 } }),
        prisma.reserva.findUniqueOrThrow({ where: { id: r2 } }),
      ]);
      expect(check1.ativa).toBe(true);
      expect(check2.ativa).toBe(false);
    } finally {
      await prisma.workflowSituacao.update({
        where: { id: sitCancel.id },
        data: { documentosObrigatorios: docsAntes },
      });
    }
  });

  it("5.4: distratarVenda concorrente executa apenas uma vez e não gera estorno duplicado", async () => {
    const { unidade } = await criarUnidadeComTabela(`5.4-${sufixo}`);
    const reservaId = await criarReserva(c.ctx.gestorA, {
      unidadeId: unidade.id,
      pessoa: { nome: "Cliente Distrato Concorrente", cpf: "93541134780", telefone: "61999990004" },
      corretorId: c.usuarios.corretor1.id,
      valorTotal: 300_000,
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });
    await aprovarReserva(c.ctx.gestorA, reservaId);
    await prisma.reserva.update({ where: { id: reservaId }, data: { contratoAssinado: true } });

    const sitVendida = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "RESERVA", finaliza: true, ativa: true },
    });
    await prisma.reserva.update({ where: { id: reservaId }, data: { situacaoId: sitVendida.id } });

    const sitComPaga = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "COMISSAO", finaliza: true, ativa: true },
    });
    await prisma.comissao.create({
      data: {
        empresaId: c.empresas.empA.id,
        reservaId,
        situacaoId: sitComPaga.id,
        beneficiario: "CORRETOR",
        corretorId: c.usuarios.corretor1.id,
        percentual: 2,
        valorBase: 300_000,
        valor: 6_000,
        pagoEm: new Date(),
      },
    });

    const tentativas = await Promise.allSettled([
      distratarVenda(c.ctx.gestorA, reservaId, { motivo: "Desistência simultânea 1", valorDevolvido: 1000, multa: 500 }),
      distratarVenda(c.ctx.gestorA, reservaId, { motivo: "Desistência simultânea 2", valorDevolvido: 1000, multa: 500 }),
    ]);

    const sucessos = tentativas.filter((t) => t.status === "fulfilled");
    const falhas = tentativas.filter((t) => t.status === "rejected");
    expect(sucessos).toHaveLength(1);
    expect(falhas).toHaveLength(1);

    const estornos = await prisma.comissao.findMany({ where: { reservaId, estornoDeId: { not: null } } });
    expect(estornos).toHaveLength(1);
  });

  it("5.5: pagarEmLote concorrente para a mesma comissão paga apenas uma vez", async () => {
    const { unidade } = await criarUnidadeComTabela(`5.5-${sufixo}`);
    const reservaId = await criarReserva(c.ctx.gestorA, {
      unidadeId: unidade.id,
      pessoa: { nome: "Cliente Comissao Lote", cpf: "39053344705", telefone: "61999990005" },
      corretorId: c.usuarios.corretor1.id,
      valorTotal: 300_000,
      series: [{ tipo: "SINAL", percentual: 100, parcelas: 1, inicioMeses: 0, intervaloMeses: 1 }],
    });
    const sitInicial = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "COMISSAO", finaliza: false, cancela: false, ativa: true },
      orderBy: { ordem: "asc" },
    });
    const com = await prisma.comissao.create({
      data: {
        empresaId: c.empresas.empA.id,
        reservaId,
        situacaoId: sitInicial.id,
        beneficiario: "CORRETOR",
        corretorId: c.usuarios.corretor1.id,
        percentual: 2,
        valorBase: 300_000,
        valor: 6_000,
      },
    });

    const tentativas = await Promise.allSettled([
      pagarEmLote(c.ctx.gestorA, [com.id], "Lote Concorrente 1", "2026-12-20"),
      pagarEmLote(c.ctx.gestorA, [com.id], "Lote Concorrente 2", "2026-12-20"),
    ]);

    expect(tentativas.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect(tentativas.filter((t) => t.status === "rejected")).toHaveLength(1);
  });

  it("5.7 e 5.8: transferência de pasta atualiza imobiliariaId do lead; coordenador da matriz preserva imobiliariaId do corretor", async () => {
    const sitPc = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "PRECADASTRO", ativa: true },
      orderBy: { ordem: "asc" },
    });
    const empPc = await prisma.empreendimento.findFirstOrThrow({ where: { empresaId: c.empresas.empA.id } });
    const pc = await prisma.preCadastro.create({
      data: {
        empresaId: c.empresas.empA.id,
        empreendimentoId: empPc.id,
        pessoaId: c.leads.lead1.pessoaId,
        leadId: c.leads.lead1.id,
        corretorId: c.usuarios.corretor1.id,
        situacaoId: sitPc.id,
        rendaComprovada: 5000,
      },
    });

    // Transfere para corretor3 (outra imobiliária)
    await transferirCorretorPreCadastro(c.ctx.gestorA, pc.id, c.usuarios.corretor3.id);
    const leadApos = await prisma.lead.findUniqueOrThrow({ where: { id: c.leads.lead1.id } });
    expect(leadApos.corretorId).toBe(c.usuarios.corretor3.id);
    expect(leadApos.imobiliariaId).toBe(c.usuarios.corretor3.imobiliariaId);

    // Restaura lead1 para corretor1
    await transferirCorretorPreCadastro(c.ctx.gestorA, pc.id, c.usuarios.corretor1.id);

    // 5.8: Coordenador da matriz (imobiliariaId = null) edita corretor1 sem apagar imobiliariaId
    const imobAntes = c.usuarios.corretor1.imobiliariaId;
    expect(imobAntes).not.toBeNull();
    await salvarUsuario(
      {
        usuarioId: c.usuarios.gestorA.id,
        empresaId: c.empresas.empA.id,
        perfil: "COORDENADOR",
        imobiliariaId: null,
        correspondenteId: null,
      },
      c.usuarios.corretor1.id,
      {
        nome: c.usuarios.corretor1.nome,
        email: c.usuarios.corretor1.email,
        perfis: ["CORRETOR"],
        ativo: true,
      },
    );
    const corrApos = await prisma.usuario.findUniqueOrThrow({ where: { id: c.usuarios.corretor1.id } });
    expect(corrApos.imobiliariaId).toBe(imobAntes);
  });

  it("5.3 e 5.9: webhooks simultâneos não duplicam lead, gravam histórico e venda concluída não bloqueia novo lead", async () => {
    const wh = await criarWebhook(c.ctx.gestorA, { nome: `WH ${sufixo}`, origem: "Site", empreendimentoId: null });
    const tel = `6198${String(Math.floor(1000000 + Math.random() * 8999999))}`;

    // 3 entregas simultâneas para o mesmo telefone -> apenas 1 lead criado
    const entregas = await Promise.all([
      processarWebhookLead(wh.token, { nome: "Lead Simultaneo", telefone: tel, mensagem: "Quero infos 1" }),
      processarWebhookLead(wh.token, { nome: "Lead Simultaneo", telefone: tel, mensagem: "Quero infos 2" }),
      processarWebhookLead(wh.token, { nome: "Lead Simultaneo", telefone: tel, mensagem: "Quero infos 3" }),
    ]);
    expect(entregas.every((e) => e.ok)).toBe(true);

    const pessoas = await prisma.pessoa.findMany({ where: { empresaId: c.empresas.empA.id, telefone: tel } });
    expect(pessoas).toHaveLength(1);
    const leads = await prisma.lead.findMany({ where: { empresaId: c.empresas.empA.id, pessoaId: pessoas[0].id } });
    expect(leads).toHaveLength(1);

    // Histórico gravado para o lead criado pelo webhook
    const hist = await prisma.historico.findFirst({ where: { entidade: "Lead", entidadeId: leads[0].id } });
    expect(hist).not.toBeNull();

    // Se o lead anterior virou VENDA (finaliza = true), novo contato pelo webhook cria um NOVO lead
    const sitFinal = await prisma.workflowSituacao.findFirstOrThrow({
      where: { empresaId: c.empresas.empA.id, processo: "LEAD", finaliza: true, ativa: true },
    });
    await mover(c.ctx.gestorA, "Lead", leads[0].id, sitFinal.id);

    const novaEntrada = await processarWebhookLead(wh.token, { nome: "Lead Simultaneo", telefone: tel, mensagem: "Segundo imóvel" });
    expect(novaEntrada.ok).toBe(true);
    const leadsAposVenda = await prisma.lead.findMany({ where: { empresaId: c.empresas.empA.id, pessoaId: pessoas[0].id } });
    expect(leadsAposVenda).toHaveLength(2);
  });
});
