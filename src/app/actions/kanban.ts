"use server";

import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs } from "@/lib/datas";
import { diasDesde, formatarMoeda, formatarTelefone } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { executar, type Resultado } from "@/lib/result";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { quadroKanban as quadroLeads } from "@/modules/leads/leads.service";
import { quadroPreCadastros } from "@/modules/precadastros/precadastros.service";
import { quadroReservas } from "@/modules/reservas/reservas.service";
import { quadroRepasses } from "@/modules/repasses/repasses.service";
import { quadroComissoes } from "@/modules/comissoes/comissoes.service";
import { calcularParcelaEstimada, calcularValorMaximoPorRenda } from "@/modules/match/match.regras";
import type { EntidadeWorkflow } from "@/modules/workflow/workflow.service";
import type { CardKanban } from "@/components/shared/QuadroKanban";

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function mesChaveRotulo(d: Date) {
  return {
    mesChave: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    mesRotulo: `${MESES_CURTOS[d.getMonth()]}/${d.getFullYear()}`,
  };
}

/**
 * Etapa 7.10: carrega mais cards (próxima página de até 100) para uma coluna específica do Kanban.
 */
export async function carregarMaisKanbanAction(
  perfil: Perfil,
  entidade: EntidadeWorkflow,
  situacaoId: string,
  offset: number,
  filtro: Record<string, string | undefined> = {},
): Promise<Resultado<{ itens: CardKanban[]; total: number }>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const agora = agoraMs();
    const skip = Math.max(0, Math.floor(offset));
    const take = 100;

    if (entidade === "Lead") {
      const { colunas, menorPrecoPorEmp } = await quadroLeads(ctx, filtro, { situacaoId, skip, take });
      const col = colunas[0];
      if (!col) return { itens: [], total: 0 };
      const ultMudanca = await ultimasMudancasSituacao(
        ctx.empresaId,
        "Lead",
        col.leads.map((l) => l.id),
      );
      const itens: CardKanban[] = col.leads.map((l) => {
        const valorReserva = l.reservas[0]?.valorTotal ? Number(l.reservas[0].valorTotal) : 0;
        const valorPre = l.preCadastros[0]?.valorAvaliacao ? Number(l.preCadastros[0].valorAvaliacao) : 0;
        const valorEmp = l.empreendimento?.id ? (menorPrecoPorEmp.get(l.empreendimento.id) ?? 0) : 0;
        const valorRenda = l.pessoa.rendaFamiliar ? calcularValorMaximoPorRenda(Number(l.pessoa.rendaFamiliar)) : 0;
        const valorImovel = valorReserva || valorPre || valorEmp || valorRenda || null;
        const parcelaEstimada = valorImovel ? calcularParcelaEstimada(valorImovel) : null;
        const mes = mesChaveRotulo(l.criadoEm);
        const chatTarget = l.preCadastros[0]?.id
          ? ({ entidade: "PreCadastro", id: l.preCadastros[0].id } as const)
          : l.reservas[0]?.id
            ? ({ entidade: "Reserva", id: l.reservas[0].id } as const)
            : undefined;
        const temperatura =
          l.score >= 70
            ? `🔥 Quente · ${l.score}%`
            : l.score >= 40
              ? `🌤️ Morno · ${l.score}%`
              : `❄️ Frio · ${l.score}%`;
        return {
          id: l.id,
          titulo: l.pessoa.nome,
          linhas: [formatarTelefone(l.pessoa.telefone), l.empreendimento?.nome ?? ""],
          empreendimento: l.empreendimento?.nome ?? null,
          indicador: temperatura,
          responsavel: l.corretor?.nome ?? null,
          dias: diasDesde(ultMudanca.get(l.id) ?? l.criadoEm),
          vencido: !!l.vencimentoEm && l.vencimentoEm.getTime() < agora,
          chatTarget,
          valorImovel,
          parcelaEstimada,
          tags: l.tags ?? [],
          ...mes,
          criadoEmMs: l.criadoEm.getTime(),
          atualizadoEmMs: l.atualizadoEm.getTime(),
          score: l.score,
        };
      });
      return { itens, total: col.total };
    }

    if (entidade === "PreCadastro") {
      const colunas = await quadroPreCadastros(ctx, filtro, { situacaoId, skip, take });
      const col = colunas[0];
      if (!col) return { itens: [], total: 0 };
      const ids = col.itens.map((p) => p.id);
      const [docs, ultMudanca] = await Promise.all([
        ids.length > 0
          ? prisma.documento.findMany({
              where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: { in: ids }, excluidoEm: null },
              select: { entidadeId: true, status: true },
            })
          : [],
        ultimasMudancasSituacao(ctx.empresaId, "PreCadastro", ids),
      ]);
      const docMap = new Map<string, { total: number; aprovados: number; recusados: number }>();
      for (const d of docs) {
        const cur = docMap.get(d.entidadeId) ?? { total: 0, aprovados: 0, recusados: 0 };
        cur.total += 1;
        if (d.status === "OK") cur.aprovados += 1;
        if (d.status === "RECUSADO") cur.recusados += 1;
        docMap.set(d.entidadeId, cur);
      }
      const itens: CardKanban[] = col.itens.map((p) => {
        const valorImovel =
          Number(p.valorFinanciamento ?? 0) ||
          Number(p.valorAvaliacao ?? 0) ||
          calcularValorMaximoPorRenda(Number(p.rendaComprovada ?? 0)) ||
          null;
        const parcelaEstimada = valorImovel ? calcularParcelaEstimada(valorImovel) : null;
        const dc = docMap.get(p.id);
        return {
          id: p.id,
          titulo: p.pessoa.nome,
          linhas: [
            p.empreendimento.nome,
            `CCA: ${p.correspondente?.razaoSocial ?? "não definido"} · Renda ${formatarMoeda(p.rendaComprovada)}`,
          ],
          empreendimento: p.empreendimento.nome,
          indicador: dc ? `Docs: ${dc.aprovados}/${dc.total} aprov.` : "0 docs",
          docsRecusados: dc?.recusados ?? 0,
          responsavel: p.corretor.nome,
          dias: diasDesde(ultMudanca.get(p.id) ?? p.criadoEm),
          valorImovel,
          parcelaEstimada,
          tags: p.etiquetas ?? [],
          ...mesChaveRotulo(p.criadoEm),
          criadoEmMs: p.criadoEm.getTime(),
          atualizadoEmMs: p.atualizadoEm.getTime(),
        };
      });
      return { itens, total: col.total };
    }

    if (entidade === "Reserva") {
      const colunas = await quadroReservas(ctx, filtro, { situacaoId, skip, take });
      const col = colunas[0];
      if (!col) return { itens: [], total: 0 };
      const ultMudanca = await ultimasMudancasSituacao(
        ctx.empresaId,
        "Reserva",
        col.itens.map((x) => x.id),
      );
      const itens: CardKanban[] = col.itens.map((x) => ({
        id: x.id,
        titulo: `${x.unidade.bloco.nome} · ${x.unidade.numero}`,
        linhas: [x.pessoa.nome, x.aprovada ? "✓ aprovada" : x.ativa ? "aguardando aprovação" : ""],
        empreendimento: x.unidade.bloco.etapa.empreendimento.nome,
        indicador: formatarMoeda(x.valorTotal),
        responsavel: x.corretor.nome,
        dias: diasDesde(ultMudanca.get(x.id) ?? x.criadoEm),
        vencido: x.ativa && !x.aprovada && x.validadeAte.getTime() < agora,
        valorImovel: Number(x.valorTotal) || null,
        ...mesChaveRotulo(x.criadoEm),
        criadoEmMs: x.criadoEm.getTime(),
        atualizadoEmMs: x.atualizadoEm.getTime(),
      }));
      return { itens, total: col.total };
    }

    if (entidade === "Repasse") {
      const colunas = await quadroRepasses(ctx, filtro, { situacaoId, skip, take });
      const col = colunas[0];
      if (!col) return { itens: [], total: 0 };
      const ids = col.itens.map((x) => x.id);
      const [docs, ultMudanca] = await Promise.all([
        ids.length > 0
          ? prisma.documento.findMany({
              where: { empresaId: ctx.empresaId, entidade: "Repasse", entidadeId: { in: ids }, excluidoEm: null },
              select: { entidadeId: true, status: true },
            })
          : [],
        ultimasMudancasSituacao(ctx.empresaId, "Repasse", ids),
      ]);
      const docMap = new Map<string, { total: number; aprovados: number; recusados: number }>();
      for (const d of docs) {
        const cur = docMap.get(d.entidadeId) ?? { total: 0, aprovados: 0, recusados: 0 };
        cur.total += 1;
        if (d.status === "OK") cur.aprovados += 1;
        if (d.status === "RECUSADO") cur.recusados += 1;
        docMap.set(d.entidadeId, cur);
      }
      const itens: CardKanban[] = col.itens.map((x) => {
        const valorImovel = Number(x.valorFinanciado ?? 0) || null;
        const parcelaEstimada = valorImovel ? calcularParcelaEstimada(valorImovel) : null;
        const dc = docMap.get(x.id);
        return {
          id: x.id,
          titulo: x.reserva.pessoa.nome,
          empreendimento: x.reserva.unidade.bloco.etapa.empreendimento.nome,
          linhas: [
            `${x.reserva.unidade.bloco.nome} · ${x.reserva.unidade.numero}`,
            `${x.banco ?? "Banco não definido"}${x.correspondente?.razaoSocial ? ` · ${x.correspondente.razaoSocial}` : ""}`,
          ],
          indicador: dc ? `Docs: ${dc.aprovados}/${dc.total} aprov.` : "0 docs",
          docsRecusados: dc?.recusados ?? 0,
          responsavel: x.reserva.corretor.nome,
          dias: diasDesde(ultMudanca.get(x.id) ?? x.criadoEm),
          vencido: !!x.vencimentoEm && x.vencimentoEm.getTime() < agora && !x.situacao.finaliza,
          valorImovel,
          parcelaEstimada,
          ...mesChaveRotulo(x.criadoEm),
          criadoEmMs: x.criadoEm.getTime(),
          atualizadoEmMs: x.atualizadoEm.getTime(),
        };
      });
      return { itens, total: col.total };
    }

    const colunas = await quadroComissoes(ctx, filtro, { situacaoId, skip, take });
    const col = colunas[0];
    if (!col) return { itens: [], total: 0 };
    const ultMudanca = await ultimasMudancasSituacao(
      ctx.empresaId,
      "Comissao",
      col.itens.map((x) => x.id),
    );
    const itens: CardKanban[] = col.itens.map((x) => ({
      id: x.id,
      titulo: x.beneficiario === "IMOBILIARIA" ? (x.imobiliaria?.nomeFantasia ?? "Imobiliária") : (x.corretor?.nome ?? "Corretor"),
      linhas: [x.reserva.pessoa.nome, `${x.reserva.unidade.bloco.nome} · ${x.reserva.unidade.numero}`],
      indicador: formatarMoeda(x.valor),
      dias: diasDesde(ultMudanca.get(x.id) ?? x.criadoEm),
      valorImovel: Number(x.valor) || null,
      ...mesChaveRotulo(x.criadoEm),
      criadoEmMs: x.criadoEm.getTime(),
      atualizadoEmMs: x.atualizadoEm.getTime(),
    }));
    return { itens, total: col.total };
  });
}
