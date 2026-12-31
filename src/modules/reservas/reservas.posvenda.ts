import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoReserva, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { apenasDigitos, validarCpf } from "@/lib/format";
import { preprocessDinheiroOuZero } from "@/lib/numero";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { moverNaTransacao } from "@/modules/workflow/workflow.service";

const dinheiro = z.preprocess(
  preprocessDinheiroOuZero,
  z.coerce.number({ message: "Valor inválido." }).min(0).max(999_999_999),
);

export const distratoSchema = z
  .object({
    motivo: z.string().trim().min(5, "Descreva o motivo do distrato."),
    valorDevolvido: dinheiro,
    multa: dinheiro,
    bloquearUnidade: z.boolean().default(false),
    motivoBloqueio: z.string().trim().optional(),
  })
  .refine((d) => !d.bloquearUnidade || (d.motivoBloqueio ?? "").length >= 3, { message: "Informe o motivo do bloqueio da unidade.", path: ["motivoBloqueio"] });

export const cessaoSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome do novo titular."),
  cpf: z.preprocess((v) => (typeof v === "string" ? apenasDigitos(v) : v), z.string().refine(validarCpf, "CPF inválido.")),
  telefone: z.string().transform(apenasDigitos).refine((v) => v.length >= 10, "Telefone com DDD."),
  email: z.preprocess((v) => (v === "" ? null : v), z.string().email("E-mail inválido.").nullable().optional()),
  taxa: dinheiro,
  motivo: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(1000).nullable().optional()),
});

const exigirGestor = (ctx: Contexto) => {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor faz distrato e cessão.");
};

/**
 * Distrato (desfaz a venda): libera ou bloqueia a unidade, cancela o repasse em andamento,
 * cancela as comissões não pagas e gera estorno das já pagas, e marca o lead como perdido.
 */
export async function distratarVenda(ctx: Contexto, reservaId: string, dados: unknown) {
  exigirGestor(ctx);
  const d = distratoSchema.parse(dados);
  await prisma.$transaction(async (tx) => {
    // 5.4: Trava a reserva e aplica updateMany condicional (distratadaEm IS NULL) exigindo count === 1
    // para impedir distrato duplicado e estornos em dobro sob requisições simultâneas.
    await tx.$queryRaw`SELECT id FROM "Reserva" WHERE id = ${reservaId} AND "empresaId" = ${ctx.empresaId} FOR UPDATE`;
    const r = await tx.reserva.findFirst({
      where: { AND: [escopoReserva(ctx), { id: reservaId }] },
      include: { situacao: true, unidade: true, repasse: { include: { situacao: true } }, comissoes: { include: { situacao: true } } },
    });
    if (!r) throw new ErroNegocio("Reserva não encontrada.");
    if (!r.situacao.finaliza) throw new ErroNegocio("Distrato é para venda concluída. Para reserva em andamento, use o cancelamento.");
    if (r.distratadaEm) throw new ErroNegocio("Esta venda já foi distratada.");

    const atualizado = await tx.reserva.updateMany({
      where: { id: reservaId, empresaId: ctx.empresaId, distratadaEm: null },
      data: { distratadaEm: new Date(), motivoDistrato: d.motivo, valorDevolvido: d.valorDevolvido, multaDistrato: d.multa, ativa: false },
    });
    if (atualizado.count !== 1) throw new ErroNegocio("Esta venda já foi distratada.");
    await registrarHistorico(tx, ctx, "Reserva", reservaId, "distrato", null, `${d.motivo} · devolução ${d.valorDevolvido} · multa ${d.multa}`);

    // Unidade
    const novaSituacao = d.bloquearUnidade ? "BLOQUEADA" : "DISPONIVEL";
    await tx.unidade.update({ where: { id: r.unidadeId }, data: { situacao: novaSituacao, motivoBloqueio: d.bloquearUnidade ? d.motivoBloqueio : null } });
    await registrarHistorico(tx, ctx, "Unidade", r.unidadeId, "situacao", r.unidade.situacao, `${novaSituacao} (distrato)`);

    // Repasse em andamento
    if (r.repasse && !r.repasse.situacao.finaliza && !r.repasse.situacao.cancela) {
      const cancela = await tx.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "REPASSE", cancela: true, ativa: true }, orderBy: { ordem: "asc" } });
      if (cancela) {
        await tx.repasse.update({ where: { id: r.repasse.id }, data: { observacoes: [r.repasse.observacoes, `Cancelado por distrato: ${d.motivo}`].filter(Boolean).join("\n") } });
        await moverNaTransacao(tx, ctx, "Repasse", r.repasse.id, cancela.id);
      }
    }

    // Comissões
    const cancelaCom = await tx.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "COMISSAO", cancela: true, ativa: true }, orderBy: { ordem: "asc" } });
    const inicialCom = await tx.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "COMISSAO", ativa: true }, orderBy: { ordem: "asc" } });
    for (const c of r.comissoes) {
      if (c.estornoDeId || c.situacao.cancela) continue;
      if (!c.situacao.finaliza && cancelaCom) {
        await tx.comissao.update({ where: { id: c.id }, data: { observacoes: [c.observacoes, `Cancelada por distrato: ${d.motivo}`].filter(Boolean).join("\n") } });
        await moverNaTransacao(tx, ctx, "Comissao", c.id, cancelaCom.id);
      } else if (c.situacao.finaliza && inicialCom) {
        const estorno = await tx.comissao.create({
          data: {
            empresaId: ctx.empresaId,
            reservaId,
            regraId: c.regraId,
            situacaoId: inicialCom.id,
            beneficiario: c.beneficiario,
            imobiliariaId: c.imobiliariaId,
            corretorId: c.corretorId,
            percentual: c.percentual,
            valorBase: c.valorBase,
            valor: -Number(c.valor),
            estornoDeId: c.id,
            observacoes: `Estorno por distrato da comissão paga em ${c.pagoEm?.toLocaleDateString("pt-BR") ?? "—"}: ${d.motivo}`,
          },
        });
        await registrarHistorico(tx, ctx, "Comissao", estorno.id, "estorno criado", null, String(estorno.valor));
      }
    }

    // Lead volta a ser perdido (sem validar campos: ação do sistema)
    if (r.leadId) {
      const perdido = await tx.workflowSituacao.findFirst({ where: { empresaId: ctx.empresaId, processo: "LEAD", cancela: true, ativa: true }, orderBy: { ordem: "asc" } });
      const lead = await tx.lead.findUnique({ where: { id: r.leadId }, include: { situacao: true } });
      if (perdido && lead) {
        await tx.lead.update({ where: { id: lead.id }, data: { situacaoId: perdido.id, motivoPerda: `Distrato: ${d.motivo}` } });
        await registrarHistorico(tx, ctx, "Lead", lead.id, "situacao", lead.situacao.nome, `${perdido.nome} (distrato)`);
      }
    }
    if (r.corretorId !== ctx.usuarioId) {
      await notificar(tx, { empresaId: ctx.empresaId, usuarioId: r.corretorId, titulo: "Venda distratada", texto: `Unidade ${r.unidade.numero}: ${d.motivo}`, link: `${PAINEIS.CORRETOR.rota}/reservas/${reservaId}` });
    }
  });
}

/** Cessão de direitos: troca o titular da reserva/venda e registra o histórico. */
export async function cederDireitos(ctx: Contexto, reservaId: string, dados: unknown) {
  exigirGestor(ctx);
  const d = cessaoSchema.parse(dados);
  return prisma.$transaction(async (tx) => {
    const r = await tx.reserva.findFirst({ where: { AND: [escopoReserva(ctx), { id: reservaId }] }, include: { situacao: true, pessoa: true } });
    if (!r) throw new ErroNegocio("Reserva não encontrada.");
    if (r.distratadaEm || r.situacao.cancela) throw new ErroNegocio("Reserva cancelada ou distratada não pode ser cedida.");
    let nova = await tx.pessoa.findFirst({ where: { empresaId: ctx.empresaId, cpf: d.cpf } });
    if (nova?.id === r.pessoaId) throw new ErroNegocio("O novo titular é o mesmo do atual.");
    if (!nova) nova = await tx.pessoa.create({ data: { empresaId: ctx.empresaId, nome: d.nome, cpf: d.cpf, telefone: d.telefone, email: d.email ?? null } });
    const cessao = await tx.cessao.create({ data: { empresaId: ctx.empresaId, reservaId, dePessoaId: r.pessoaId, paraPessoaId: nova.id, taxa: d.taxa, motivo: d.motivo ?? null, usuarioId: ctx.usuarioId } });
    await tx.reserva.update({ where: { id: reservaId }, data: { pessoaId: nova.id } });
    await tx.reservaAssociado.deleteMany({ where: { reservaId, pessoaId: nova.id } });
    await registrarHistorico(tx, ctx, "Reserva", reservaId, "titular (cessão)", r.pessoa.nome, `${nova.nome}${d.taxa ? ` · taxa ${d.taxa}` : ""}`);
    return cessao.id;
  });
}
