import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { agendarAutomacaoWhatsApp } from "@/modules/integracoes/whatsapp-automacao.service";
import { recalcularScore } from "@/modules/leads/leads.service";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";

const interesseVitrineSchema = z.object({
  slug: z.string().min(1),
  nome: z.string().trim().min(2, "Informe seu nome."),
  telefone: z.string().transform((s) => s.replace(/\D/g, "")).refine((d) => d.length >= 10 && d.length <= 13, "Informe um WhatsApp/telefone válido com DDD."),
  email: z.preprocess((v) => (v === "" ? null : v), z.string().trim().email("E-mail inválido.").nullable().optional()),
  empreendimentoId: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
  imovelTitulo: z.string().trim().max(150).optional(),
  mensagem: z.string().trim().max(500).optional(),
});

/** Carrega os dados públicos da vitrine/hotsite de uma imobiliária ou incorporadora pelo slug. */
export async function obterVitrinePublica(slug: string) {
  const empresa = await prisma.empresa.findUnique({
    where: { slug },
    select: { id: true, nome: true, slug: true, tipo: true, ativa: true, logoUrl: true, corPrimaria: true },
  });
  if (!empresa || !empresa.ativa) return null;

  const [empreendimentos, imoveisAvulsos] = await Promise.all([
    prisma.empreendimento.findMany({
      where: { empresaId: empresa.id, ativo: true },
      include: {
        etapas: {
          include: {
            blocos: {
              include: {
                unidades: {
                  where: { situacao: "DISPONIVEL" },
                  select: { id: true, tipologia: true, areaPrivativa: true },
                },
              },
            },
          },
        },
        tabelasPreco: {
          where: { ativa: true },
          include: { itens: { select: { valor: true } } },
          take: 1,
        },
      },
      orderBy: { criadoEm: "desc" },
    }),
    prisma.imovelAvulso.findMany({
      where: { empresaId: empresa.id, status: "DISPONIVEL", publicarPortais: true },
      orderBy: { criadoEm: "desc" },
      take: 60,
    }),
  ]);

  const lancamentos = empreendimentos.map((e) => {
    const disponiveis = e.etapas.flatMap((et) => et.blocos.flatMap((b) => b.unidades));
    const valores = e.tabelasPreco[0]?.itens.map((i) => Number(i.valor)).filter((v) => v > 0) ?? [];
    const menorValor = valores.length ? Math.min(...valores) : null;
    const tipologias = [...new Set(disponiveis.map((u) => u.tipologia))].slice(0, 3);
    return {
      id: e.id,
      nome: e.nome,
      cidade: e.cidade,
      uf: e.uf,
      statusObra: e.statusObra,
      percentualObra: e.percentualObra,
      descricao: e.descricao,
      unidadesDisponiveis: disponiveis.length,
      menorValor,
      tipologias,
    };
  });

  return { empresa, lancamentos, imoveisAvulsos };
}

/** Captura lead diretamente da vitrine pública e distribui automaticamente na roleta da empresa. */
export async function registrarInteresseVitrine(dados: unknown) {
  const d = interesseVitrineSchema.parse(dados);
  const empresa = await prisma.empresa.findUnique({ where: { slug: d.slug }, select: { id: true, nome: true, ativa: true } });
  if (!empresa || !empresa.ativa) throw new ErroNegocio("Imobiliária não encontrada.");

  const primeiraSituacao = await prisma.workflowSituacao.findFirst({
    where: { empresaId: empresa.id, processo: "LEAD", ativa: true },
    orderBy: { ordem: "asc" },
  });
  if (!primeiraSituacao) throw new ErroNegocio("Atendimento indisponível no momento.");

  const tel = d.telefone.startsWith("55") && d.telefone.length >= 12 ? d.telefone.slice(2) : d.telefone;

  // Etapa 2.5: valida que o empreendimento informado pertence à empresa da vitrine
  let empreendimentoIdValidado: string | null = null;
  if (d.empreendimentoId) {
    const emp = await prisma.empreendimento.findFirst({
      where: { id: d.empreendimentoId, empresaId: empresa.id, ativo: true },
      select: { id: true },
    });
    if (!emp) throw new ErroNegocio("Empreendimento inválido para esta vitrine.");
    empreendimentoIdValidado = emp.id;
  }

  const resultado = await prisma.$transaction(async (tx) => {
    // Etapa 2.5: formulário público sem CPF nunca anexa uma Pessoa existente (evita vazar CPF/renda para outro corretor)
    const pessoa = await tx.pessoa.create({
      data: { empresaId: empresa.id, nome: d.nome, telefone: tel, email: d.email ?? null },
    });

    const sorteio = await sortearCorretorNaTransacao(tx, empresa.id, {
      empreendimentoId: empreendimentoIdValidado,
      origem: "Vitrine Pública",
    });

    const lead = await tx.lead.create({
      data: {
        empresaId: empresa.id,
        pessoaId: pessoa.id,
        empreendimentoId: empreendimentoIdValidado,
        corretorId: sorteio?.corretorId ?? null,
        imobiliariaId: sorteio?.imobiliariaId ?? null,
        situacaoId: primeiraSituacao.id,
        origem: "Vitrine Pública",
        midia: d.imovelTitulo ?? "Hotsite NT CRM",
        vencimentoEm: primeiraSituacao.prazoHoras ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000) : null,
      },
    });

    const textoObs = [d.imovelTitulo ? `Interesse em: ${d.imovelTitulo}` : null, d.mensagem].filter(Boolean).join(" · ");
    if (textoObs && sorteio) {
      await tx.interacao.create({
        data: {
          empresaId: empresa.id,
          leadId: lead.id,
          tipo: "ANOTACAO",
          texto: `[Vitrine Pública] ${textoObs}`,
          usuarioId: sorteio.corretorId,
        },
      });
    }

    await recalcularScore(tx, lead.id);

    if (sorteio) {
      await notificar(tx, {
        empresaId: empresa.id,
        usuarioId: sorteio.corretorId,
        titulo: "Novo lead pela Vitrine Pública!",
        texto: `${pessoa.nome} demonstrou interesse${d.imovelTitulo ? ` em ${d.imovelTitulo}` : ""}.`,
        link: `${PAINEIS.CORRETOR.rota}/leads/${lead.id}`,
      });
    }

    await notificarLideranca(tx, {
      empresaId: empresa.id,
      excluirIds: sorteio ? [sorteio.corretorId] : [],
      titulo: "Novo lead pela Vitrine Pública!",
      texto: `${pessoa.nome} demonstrou interesse${d.imovelTitulo ? ` em ${d.imovelTitulo}` : ""}.`,
      linkGestor: `${PAINEIS.GESTOR.rota}/leads/${lead.id}`,
      linkCoordenador: `${PAINEIS.COORDENADOR.rota}/leads/${lead.id}`,
    });

    return {
      leadId: lead.id,
      corretorNome: sorteio?.corretorNome ?? null,
      corretorId: sorteio?.corretorId ?? null,
      pessoaNome: pessoa.nome,
      pessoaTelefone: tel,
    };
  });

  let corretorTelefone: string | null = null;
  if (resultado.corretorId) {
    const corr = await prisma.usuario.findUnique({ where: { id: resultado.corretorId }, select: { telefone: true } });
    corretorTelefone = corr?.telefone ?? null;
  }

  agendarAutomacaoWhatsApp({
    empresaId: empresa.id,
    evento: "BOAS_VINDAS_LEAD",
    telefone: resultado.pessoaTelefone,
    leadId: resultado.leadId,
    autorInteracaoId: resultado.corretorId,
    vars: { nome: resultado.pessoaNome, empresa: empresa.nome, corretor: resultado.corretorNome, empreendimento: d.imovelTitulo ?? null },
  });
  if (corretorTelefone) {
    agendarAutomacaoWhatsApp({
      empresaId: empresa.id,
      evento: "AVISO_CORRETOR",
      telefone: corretorTelefone,
      leadId: resultado.leadId,
      vars: { nome: resultado.corretorNome, empresa: empresa.nome },
      textoCustomizado: `Novo lead pela Vitrine Pública: ${resultado.pessoaNome} (${resultado.pessoaTelefone})${d.imovelTitulo ? ` · ${d.imovelTitulo}` : ""}.`,
    });
  }

  // Etapa 2.5: nunca expõe leadId nem corretor interno para o visitante público
  return { recebido: true as const };
}
