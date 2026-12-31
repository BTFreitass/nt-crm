import "server-only";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { formatarData } from "@/lib/format";
import { exigirPermissaoGrupo } from "@/modules/permissoes/grupos.service";
import { calcularNps, statusEfetivoBoleto } from "@/modules/posvenda/posvenda.regras";
import { gerarCsv } from "./csv";

export type TipoRelatorioCsv = "leads" | "vendas" | "comissoes" | "boletos" | "chamados";

export async function resumoGerencial(ctx: Contexto) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor acessa relatórios gerenciais.");
  const e = { empresaId: ctx.empresaId };

  const [
    totalLeads,
    leadsAtivos,
    vendas,
    reservasAtivas,
    comissoes,
    repassesAtivos,
    boletos,
    chamados,
    pesquisas,
  ] = await Promise.all([
    prisma.lead.count({ where: e }),
    prisma.lead.count({ where: { ...e, situacao: { finaliza: false, cancela: false } } }),
    prisma.reserva.findMany({
      where: { ...e, situacao: { finaliza: true }, distratadaEm: null },
      select: { valorTotal: true },
    }),
    prisma.reserva.count({ where: { ...e, ativa: true } }),
    prisma.comissao.findMany({ where: e, select: { valor: true, pagoEm: true } }),
    prisma.repasse.count({ where: { ...e, situacao: { finaliza: false, cancela: false } } }),
    prisma.boleto.findMany({ where: e, select: { status: true, vencimento: true, valor: true } }),
    prisma.chamadoAssistencia.findMany({ where: e, select: { status: true } }),
    prisma.pesquisaSatisfacao.findMany({ where: { ...e, nota: { not: null } }, select: { nota: true } }),
  ]);

  const vgvVendido = vendas.reduce((acc, v) => acc + Number(v.valorTotal), 0);
  const comissoesPagas = comissoes.filter((c) => c.pagoEm).reduce((acc, c) => acc + Number(c.valor), 0);
  const comissoesPrevistas = comissoes.filter((c) => !c.pagoEm).reduce((acc, c) => acc + Number(c.valor), 0);

  const agora = new Date();
  let boletosPagos = 0;
  let boletosVencidos = 0;
  let valorVencido = 0;
  for (const b of boletos) {
    const st = statusEfetivoBoleto(b.status, b.vencimento, agora);
    if (st === "PAGO") boletosPagos++;
    if (st === "VENCIDO") {
      boletosVencidos++;
      valorVencido += Number(b.valor);
    }
  }

  const chamadosAbertos = chamados.filter((c) => c.status !== "CONCLUIDO" && c.status !== "CANCELADO").length;
  const chamadosConcluidos = chamados.filter((c) => c.status === "CONCLUIDO").length;
  const nps = calcularNps(pesquisas.map((p) => p.nota as number));

  return {
    totalLeads,
    leadsAtivos,
    qtdVendas: vendas.length,
    vgvVendido,
    reservasAtivas,
    comissoesPagas,
    comissoesPrevistas,
    repassesAtivos,
    boletosPagos,
    boletosVencidos,
    valorVencido,
    chamadosAbertos,
    chamadosConcluidos,
    nps,
  };
}

export async function exportarCsv(ctx: Contexto, tipo: TipoRelatorioCsv): Promise<{ arquivo: string; csv: string }> {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor exporta relatórios.");
  await exigirPermissaoGrupo(ctx, "relatorios.exportar");
  const e = { empresaId: ctx.empresaId };

  switch (tipo) {
    case "leads": {
      const rows = await prisma.lead.findMany({
        where: e,
        include: {
          pessoa: { select: { nome: true, telefone: true, email: true } },
          situacao: { select: { nome: true } },
          empreendimento: { select: { nome: true } },
          corretor: { select: { nome: true } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-leads.csv",
        csv: gerarCsv(
          ["Nome", "Telefone", "E-mail", "Empreendimento", "Situação", "Origem", "Corretor", "Score", "Criado em"],
          rows.map((r) => [
            r.pessoa.nome,
            r.pessoa.telefone,
            r.pessoa.email,
            r.empreendimento?.nome,
            r.situacao.nome,
            r.origem,
            r.corretor?.nome,
            r.score,
            formatarData(r.criadoEm),
          ]),
        ),
      };
    }

    case "vendas": {
      const rows = await prisma.reserva.findMany({
        where: e,
        include: {
          pessoa: { select: { nome: true } },
          situacao: { select: { nome: true } },
          corretor: { select: { nome: true } },
          unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: { select: { nome: true } } } } } } } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-vendas-reservas.csv",
        csv: gerarCsv(
          ["Empreendimento", "Bloco", "Unidade", "Cliente", "Corretor", "Situação", "Valor Total", "Criado em"],
          rows.map((r) => [
            r.unidade.bloco.etapa.empreendimento.nome,
            r.unidade.bloco.nome,
            r.unidade.numero,
            r.pessoa.nome,
            r.corretor.nome,
            r.situacao.nome,
            Number(r.valorTotal).toFixed(2).replace(".", ","),
            formatarData(r.criadoEm),
          ]),
        ),
      };
    }

    case "comissoes": {
      const rows = await prisma.comissao.findMany({
        where: e,
        include: {
          situacao: { select: { nome: true } },
          corretor: { select: { nome: true } },
          imobiliaria: { select: { nomeFantasia: true } },
          reserva: { select: { unidade: { select: { numero: true } } } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-comissoes.csv",
        csv: gerarCsv(
          ["Unidade", "Beneficiário", "Nome", "Situação", "Percentual", "Valor", "NF", "Pago em"],
          rows.map((r) => [
            r.reserva.unidade.numero,
            r.beneficiario,
            r.beneficiario === "CORRETOR" ? r.corretor?.nome : r.imobiliaria?.nomeFantasia,
            r.situacao.nome,
            Number(r.percentual).toFixed(2).replace(".", ","),
            Number(r.valor).toFixed(2).replace(".", ","),
            r.notaFiscal,
            formatarData(r.pagoEm),
          ]),
        ),
      };
    }

    case "boletos": {
      const rows = await prisma.boleto.findMany({
        where: e,
        include: {
          reserva: { select: { pessoa: { select: { nome: true } }, unidade: { select: { numero: true } } } },
        },
        orderBy: { vencimento: "asc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-boletos.csv",
        csv: gerarCsv(
          ["Cliente", "Unidade", "Descrição", "Nosso Número", "Vencimento", "Valor", "Status", "Pago em"],
          rows.map((r) => [
            r.reserva.pessoa.nome,
            r.reserva.unidade.numero,
            r.descricao,
            r.nossoNumero,
            formatarData(r.vencimento),
            Number(r.valor).toFixed(2).replace(".", ","),
            statusEfetivoBoleto(r.status, r.vencimento),
            formatarData(r.pagoEm),
          ]),
        ),
      };
    }

    case "chamados": {
      const rows = await prisma.chamadoAssistencia.findMany({
        where: e,
        include: {
          pessoa: { select: { nome: true } },
          reserva: { select: { unidade: { select: { numero: true } } } },
        },
        orderBy: { criadoEm: "desc" },
        take: 2000,
      });
      return {
        arquivo: "ntcrm-assistencia-tecnica.csv",
        csv: gerarCsv(
          ["Protocolo", "Cliente", "Unidade", "Categoria", "Título", "Prioridade", "Status", "Aberto em", "Concluído em"],
          rows.map((r) => [
            r.protocolo,
            r.pessoa.nome,
            r.reserva.unidade.numero,
            r.categoria,
            r.titulo,
            r.prioridade,
            r.status,
            formatarData(r.criadoEm),
            formatarData(r.concluidoEm),
          ]),
        ),
      };
    }
  }
}
