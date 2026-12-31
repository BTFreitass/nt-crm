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

  const TAMANHO_BLOCO = 40;
  let importados = 0;
  let pessoasReaproveitadas = 0;
  let duplicadosIgnorados = 0;
  let lotesProcessados = 0;
  const errosImportacao = [...parsed.erros];
  const vistosNaPlanilha = new Set<string>();

  for (let inicio = 0; inicio < parsed.validos.length; inicio += TAMANHO_BLOCO) {
    const bloco = parsed.validos.slice(inicio, inicio + TAMANHO_BLOCO);
    lotesProcessados++;

    for (let idx = 0; idx < bloco.length; idx++) {
      const item = bloco[idx];
      const numeroLinha = inicio + idx + 2;
      const chaveDedup = [
        item.cpf?.replace(/\D/g, "") || "",
        item.telefone?.replace(/\D/g, "") || "",
        item.email?.toLowerCase() || "",
      ]
        .filter(Boolean)
        .join("|");
      if (chaveDedup && vistosNaPlanilha.has(chaveDedup)) {
        duplicadosIgnorados++;
        continue;
      }
      if (chaveDedup) vistosNaPlanilha.add(chaveDedup);

      try {
        const resultadoLinha = await prisma.$transaction(async (tx) => {
          let { pessoa } = await resolverPessoaCompativel(tx, ctx.empresaId, {
            cpf: item.cpf,
            telefone: item.telefone,
            email: item.email,
          });

          let reaproveitou = false;
          if (pessoa) {
            reaproveitou = true;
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
          // Etapa 9.5: idempotência — reenviar a mesma planilha não duplica lead ativo já existente para a pessoa
          const leadAtivo = await tx.lead.findFirst({
            where: { empresaId: ctx.empresaId, pessoaId: pessoa.id, situacao: { cancela: false } },
            orderBy: { atualizadoEm: "desc" },
            select: { id: true },
          });
          if (leadAtivo) {
            return { status: "duplicado" as const, reaproveitou };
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
              vencimentoEm: primeiraSituacao.prazoHoras
                ? new Date(Date.now() + primeiraSituacao.prazoHoras * 3_600_000)
                : null,
            },
          });
          await recalcularScore(tx, lead.id);
          return { status: "importado" as const, reaproveitou };
        });

        if (resultadoLinha.reaproveitou) pessoasReaproveitadas++;
        if (resultadoLinha.status === "importado") importados++;
        else duplicadosIgnorados++;
      } catch (err) {
        errosImportacao.push({
          linha: numeroLinha,
          motivo: err instanceof Error ? err.message : "Erro ao importar linha.",
        });
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    await registrarHistorico(
      tx,
      ctx,
      "Importacao",
      ctx.empresaId,
      "leads CSV",
      null,
      `${importados} importado(s), ${duplicadosIgnorados} duplicado(s) ignorado(s), ${errosImportacao.length} falha(s)`,
    );
  });

  return {
    importados,
    pessoasReaproveitadas,
    duplicadosIgnorados,
    lotesProcessados,
    erros: errosImportacao,
  };
}
