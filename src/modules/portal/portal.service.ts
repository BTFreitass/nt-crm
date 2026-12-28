import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { PAINEIS } from "@/lib/paineis";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { recalcularScore } from "@/modules/leads/leads.service";
import { notificar, notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { agendarAutomacaoWhatsApp } from "@/modules/integracoes/whatsapp-automacao.service";

const leadPortalSchema = z.object({
  nome: z.string().trim().min(2, "Informe seu nome completo.").max(120),
  telefone: z.string().trim().min(8, "Informe um WhatsApp válido com DDD.").max(30),
  interesse: z.string().trim().max(120).optional().nullable(),
  renda: z.string().trim().max(40).optional().nullable(),
  mensagem: z.string().trim().max(600).optional().nullable(),
  empreendimentoId: z.string().trim().optional().nullable(),
});

function parseRendaNumerica(valor?: string | null): number | null {
  if (!valor) return null;
  const limpo = valor.replace(/[^\d.,]/g, "").trim();
  if (!limpo) return null;
  const normalizado = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Captura um lead enviado pelo formulário público do site/portal da imobiliária (/entrar/[slug]),
 * distribuindo automaticamente pela roleta ativa da empresa e notificando corretor e liderança.
 */
export async function capturarLeadPortalEmpresa(slugRaw: string, dados: unknown) {
  const d = leadPortalSchema.parse(dados);
  const telefoneDigitos = d.telefone.replace(/\D/g, "");
  if (telefoneDigitos.length < 10) {
    throw new ErroNegocio("Informe um WhatsApp válido com DDD (ex.: (61) 99999-9999).");
  }

  const slug = slugRaw.trim().toLowerCase();
  let empresa = await prisma.empresa.findFirst({
    where: { slug: { equals: slug, mode: "insensitive" }, ativa: true },
    select: { id: true, slug: true, nome: true },
  });

  if (!empresa && slug.includes("virtus")) {
    empresa = await prisma.empresa.findFirst({
      where: {
        ativa: true,
        OR: [
          { slug: { contains: "virtus", mode: "insensitive" } },
          { nome: { contains: "virtus", mode: "insensitive" } },
        ],
      },
      select: { id: true, slug: true, nome: true },
    });
  }

  if (!empresa) {
    throw new ErroNegocio("Imobiliária não encontrada ou inativa.");
  }

  const primeiraSituacao = await prisma.workflowSituacao.findFirst({
    where: { empresaId: empresa.id, processo: "LEAD", ativa: true },
    orderBy: { ordem: "asc" },
  });
  if (!primeiraSituacao) {
    throw new ErroNegocio("Fluxo de atendimento ainda não configurado. Tente novamente em instantes.");
  }

  let empreendimentoIdValido: string | null = null;
  if (d.empreendimentoId) {
    const emp = await prisma.empreendimento.findFirst({
      where: { id: d.empreendimentoId, empresaId: empresa.id, ativo: true },
      select: { id: true },
    });
    empreendimentoIdValido = emp?.id ?? null;
  }

  const ehVirtus =
    empresa.slug.toLowerCase().includes("virtus") ||
    empresa.nome.toLowerCase().includes("virtus");
  const origem = ehVirtus ? "Site Virtus" : "Site da Imobiliária";
  const interesse = d.interesse?.trim() || "Atendimento geral";
  const rendaNumerica = parseRendaNumerica(d.renda);

  const resumoObs = [
    `Interesse: ${interesse}`,
    d.renda?.trim() ? `Renda informada: ${d.renda.trim()}` : null,
    d.mensagem?.trim() ? `Mensagem: ${d.mensagem.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const resultado = await prisma.$transaction(async (tx) => {
    const filtrosTelefone: Prisma.PessoaWhereInput[] = [
      { telefone: d.telefone.trim() },
      { telefone: telefoneDigitos },
    ];

    let pessoa = await tx.pessoa.findFirst({
      where: { empresaId: empresa.id, OR: filtrosTelefone },
      orderBy: { criadoEm: "asc" },
    });

    if (!pessoa) {
      pessoa = await tx.pessoa.create({
        data: {
          empresaId: empresa.id,
          nome: d.nome,
          telefone: d.telefone.trim(),
          rendaFamiliar: rendaNumerica,
          observacoes: resumoObs || null,
        },
      });
    } else if (resumoObs && !pessoa.observacoes) {
      await tx.pessoa.update({
        where: { id: pessoa.id },
        data: {
          observacoes: resumoObs,
          ...(rendaNumerica && !pessoa.rendaFamiliar ? { rendaFamiliar: rendaNumerica } : {}),
        },
      });
    }

    // Item 13: Duplicidade inteligente — se já existir lead perdido/cancelado desta pessoa, reativa!
    const leadPerdido = await tx.lead.findFirst({
      where: {
        empresaId: empresa.id,
        pessoaId: pessoa.id,
        situacao: { cancela: true },
      },
      orderBy: { atualizadoEm: "desc" },
      select: { id: true, corretorId: true },
    });

    const sorteio = await sortearCorretorNaTransacao(tx, empresa.id, {
      empreendimentoId: empreendimentoIdValido,
      origem,
    });

    const reativado = Boolean(leadPerdido);
    const lead = leadPerdido
      ? await tx.lead.update({
          where: { id: leadPerdido.id },
          data: {
            situacaoId: primeiraSituacao.id,
            motivoPerda: null,
            corretorId: leadPerdido.corretorId ?? sorteio?.corretorId ?? null,
            empreendimentoId: empreendimentoIdValido ?? undefined,
            midia: interesse,
            vencimentoEm: primeiraSituacao.prazoHoras
              ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000)
              : null,
          },
        })
      : await tx.lead.create({
          data: {
            empresaId: empresa.id,
            pessoaId: pessoa.id,
            empreendimentoId: empreendimentoIdValido,
            corretorId: sorteio?.corretorId ?? null,
            imobiliariaId: sorteio?.imobiliariaId ?? null,
            situacaoId: primeiraSituacao.id,
            origem,
            midia: interesse,
            vencimentoEm: primeiraSituacao.prazoHoras
              ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000)
              : null,
          },
        });

    const corretorNotificarId = lead.corretorId;
    const autorInteracaoId =
      corretorNotificarId ??
      (
        await tx.usuario.findFirst({
          where: { empresaId: empresa.id, ativo: true },
          select: { id: true },
          orderBy: { criadoEm: "asc" },
        })
      )?.id ??
      null;

    if (autorInteracaoId && resumoObs) {
      await tx.interacao.create({
        data: {
          empresaId: empresa.id,
          leadId: lead.id,
          tipo: "ANOTACAO",
          texto: `${reativado ? "[🔥 LEAD REATIVADO] " : ""}[${origem}] ${resumoObs}`,
          usuarioId: autorInteracaoId,
        },
      });
    }

    await recalcularScore(tx, lead.id);

    if (corretorNotificarId) {
      await notificar(tx, {
        empresaId: empresa.id,
        usuarioId: corretorNotificarId,
        titulo: reativado ? `🔥 Lead REATIVADO via ${origem}!` : `Novo lead do ${origem}`,
        texto: `${pessoa.nome} (${d.telefone.trim()}) ${reativado ? "voltou a demonstrar interesse" : "pediu atendimento"} sobre: ${interesse}.`,
        link: `${PAINEIS.CORRETOR.rota}/leads/${lead.id}`,
      });
    }

    await notificarLideranca(tx, {
      empresaId: empresa.id,
      excluirIds: corretorNotificarId ? [corretorNotificarId] : [],
      titulo: reativado ? `🔥 Lead REATIVADO no ${origem}` : `Novo lead captado no ${origem}`,
      texto: sorteio
        ? `${pessoa.nome} (${interesse}) foi direcionado para ${sorteio.corretorNome}.`
        : `${pessoa.nome} (${interesse}) entrou pelo site e aguarda atribuição.`,
      linkGestor: `${PAINEIS.GESTOR.rota}/leads/${lead.id}`,
      linkCoordenador: `${PAINEIS.COORDENADOR.rota}/leads/${lead.id}`,
    });

    return {
      leadId: lead.id,
      corretorNome: sorteio?.corretorNome ?? null,
      corretorId: corretorNotificarId,
      reativado,
      pessoaNome: pessoa.nome,
      pessoaTelefone: d.telefone.trim(),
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
    vars: { nome: resultado.pessoaNome, empresa: empresa.nome, corretor: resultado.corretorNome, empreendimento: interesse },
  });
  if (corretorTelefone) {
    agendarAutomacaoWhatsApp({
      empresaId: empresa.id,
      evento: "AVISO_CORRETOR",
      telefone: corretorTelefone,
      leadId: resultado.leadId,
      vars: { nome: resultado.corretorNome, empresa: empresa.nome },
      textoCustomizado: `${resultado.reativado ? "🔥 Lead REATIVADO" : "Novo lead"} no ${origem}: ${resultado.pessoaNome} (${resultado.pessoaTelefone}) · Interesse: ${interesse}.`,
    });
  }

  return { leadId: resultado.leadId, corretorNome: resultado.corretorNome };
}
