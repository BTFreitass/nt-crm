import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import type { Contexto } from "@/lib/scope";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { recalcularScore } from "@/modules/leads/leads.service";
import { resolverPessoaCompativel } from "@/modules/leads/pessoa-resolver";
import { sortearCorretorNaTransacao } from "@/modules/distribuicao/distribuicao.service";
import { parsearCsvLeads } from "./importacao.parser";

const importarSchema = z.object({
  csvTexto: z.string().min(5, "Envie ou cole o conteúdo CSV."),
  empreendimentoId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().nullable()),
  origemPadrao: z.string().trim().min(2).default("Importação CSV"),
  usarRoleta: z.boolean().default(true),
});

export async function importarLeadsCsv(ctx: Contexto, dados: unknown) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor importa planilhas.");
  const d = importarSchema.parse(dados);

  const parsed = parsearCsvLeads(d.csvTexto);
  if (parsed.validos.length === 0) {
    throw new ErroNegocio(parsed.erros[0]?.motivo ?? "Nenhuma linha válida encontrada.");
  }
  if (parsed.validos.length > 500) {
    throw new ErroNegocio("Importe no máximo 500 leads por lote.");
  }

  // Checa limite do plano SaaS
  const [empresa, totalAtual] = await Promise.all([
    prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId }, select: { limiteLeads: true } }),
    prisma.lead.count({ where: { empresaId: ctx.empresaId } }),
  ]);
  if (totalAtual + parsed.validos.length > empresa.limiteLeads) {
    throw new ErroNegocio(
      `Limite do plano excedido (${totalAtual} de ${empresa.limiteLeads} leads). Faça upgrade em Configurações → Plano e cobrança.`,
    );
  }

  if (d.empreendimentoId) {
    const emp = await prisma.empreendimento.findFirst({ where: { id: d.empreendimentoId, empresaId: ctx.empresaId } });
    if (!emp) throw new ErroNegocio("Empreendimento inválido.");
  }

  const primeiraSituacao = await prisma.workflowSituacao.findFirst({
    where: { empresaId: ctx.empresaId, processo: "LEAD", ativa: true },
    orderBy: { ordem: "asc" },
  });
  if (!primeiraSituacao) throw new ErroNegocio("Configure o workflow de leads antes de importar.");

  let importados = 0;
  let pessoasReaproveitadas = 0;

  await prisma.$transaction(async (tx) => {
    for (const item of parsed.validos) {
      let { pessoa } = await resolverPessoaCompativel(tx, ctx.empresaId, {
        cpf: item.cpf,
        telefone: item.telefone,
        email: item.email,
      });

      if (pessoa) {
        pessoasReaproveitadas++;
      } else {
        pessoa = await tx.pessoa.create({
          data: {
            empresaId: ctx.empresaId,
            nome: item.nome,
            telefone: item.telefone,
            email: item.email,
            cpf: item.cpf,
            rendaFamiliar: item.rendaFamiliar,
            cidade: item.cidade,
            uf: item.uf,
          },
        });
      }

      const origem = item.origem ?? d.origemPadrao;
      // FUN-12: se já existe lead ativo para esta pessoa, registra interação em vez de duplicar
      const leadAtivo = await tx.lead.findFirst({
        where: { empresaId: ctx.empresaId, pessoaId: pessoa.id, situacao: { cancela: false } },
        orderBy: { atualizadoEm: "desc" },
        select: { id: true },
      });
      if (leadAtivo) {
        await tx.interacao.create({
          data: {
            empresaId: ctx.empresaId,
            leadId: leadAtivo.id,
            tipo: "ANOTACAO",
            texto: `[Importação CSV] Lead reimportado (${origem}).`,
            usuarioId: ctx.usuarioId,
          },
        });
        await recalcularScore(tx, leadAtivo.id);
        continue;
      }

      const sorteio = d.usarRoleta
        ? await sortearCorretorNaTransacao(tx, ctx.empresaId, { empreendimentoId: d.empreendimentoId, origem })
        : null;

      const lead = await tx.lead.create({
        data: {
          empresaId: ctx.empresaId,
          pessoaId: pessoa.id,
          empreendimentoId: d.empreendimentoId,
          corretorId: sorteio?.corretorId ?? null,
          imobiliariaId: sorteio?.imobiliariaId ?? null,
          situacaoId: primeiraSituacao.id,
          origem,
          vencimentoEm: primeiraSituacao.prazoHoras ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000) : null,
        },
      });
      await recalcularScore(tx, lead.id);
      importados++;
    }

    await registrarHistorico(tx, ctx, "Importacao", ctx.empresaId, "leads CSV", null, `${importados} lead(s) importado(s)`);
  });

  return {
    importados,
    pessoasReaproveitadas,
    erros: parsed.erros,
  };
}
