import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { escopoLead, escopoPreCadastro, escopoReserva, type Contexto } from "@/lib/scope";
import { diaSP, inicioDoDia, somarDias } from "@/lib/datas";
import { calcularConversoes } from "./conversao";

export const filtroFunilSchema = z.object({
  de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  empreendimento: z.string().optional().catch(undefined),
  origem: z.string().optional().catch(undefined),
  midia: z.string().optional().catch(undefined),
  corretor: z.string().optional().catch(undefined),
});

/**
 * Funil por período: leads criados → com visita → pré-cadastros → reservas → vendas.
 * Cada etapa conta os registros criados (ou, nas vendas, concluídos) no período, com o escopo
 * do perfil e os mesmos filtros de origem/mídia/empreendimento/corretor.
 */
export async function funilDeVendas(ctx: Contexto, filtroBruto: unknown) {
  const f = filtroFunilSchema.parse(filtroBruto);
  const ate = f.ate ?? diaSP();
  const de = f.de ?? somarDias(ate, -89);
  const periodo = { gte: inicioDoDia(de), lt: inicioDoDia(somarDias(ate, 1)) };

  const filtroLead: Prisma.LeadWhereInput = {
    ...(f.empreendimento ? { empreendimentoId: f.empreendimento } : {}),
    ...(f.origem ? { origem: f.origem } : {}),
    ...(f.midia ? { midia: f.midia } : {}),
    ...(f.corretor ? { corretorId: f.corretor } : {}),
  };
  const temFiltroLead = Boolean(f.origem || f.midia);
  const whereLeads: Prisma.LeadWhereInput = { AND: [escopoLead(ctx), filtroLead, { criadoEm: periodo }] };
  const wherePre: Prisma.PreCadastroWhereInput = {
    AND: [
      escopoPreCadastro(ctx),
      { criadoEm: periodo },
      ...(f.empreendimento ? [{ empreendimentoId: f.empreendimento }] : []),
      ...(f.corretor ? [{ corretorId: f.corretor }] : []),
      ...(temFiltroLead ? [{ lead: { origem: f.origem, midia: f.midia } }] : []),
    ],
  };
  const baseReserva: Prisma.ReservaWhereInput[] = [
    escopoReserva(ctx),
    ...(f.empreendimento ? [{ unidade: { bloco: { etapa: { empreendimentoId: f.empreendimento } } } }] : []),
    ...(f.corretor ? [{ corretorId: f.corretor }] : []),
    ...(temFiltroLead ? [{ lead: { origem: f.origem, midia: f.midia } }] : []),
  ];
  const whereReservas: Prisma.ReservaWhereInput = { AND: [...baseReserva, { criadoEm: periodo }] };
  const whereVendas: Prisma.ReservaWhereInput = {
    AND: [
      ...baseReserva,
      { situacao: { finaliza: true }, distratadaEm: null },
      { OR: [{ vendidaEm: periodo }, { vendidaEm: null, atualizadoEm: periodo }] },
    ],
  };

  const [leads, visitas, pre, reservas, vendas, porOrigem, porCorretorReservas, porCorretorVendas, porCorretorLeads] = await Promise.all([
    prisma.lead.count({ where: whereLeads }),
    prisma.lead.count({ where: { AND: [whereLeads, { interacoes: { some: { tipo: "VISITA" } } }] } }),
    prisma.preCadastro.count({ where: wherePre }),
    prisma.reserva.aggregate({ where: whereReservas, _count: true, _sum: { valorTotal: true } }),
    prisma.reserva.aggregate({ where: whereVendas, _count: true, _sum: { valorTotal: true } }),
    prisma.lead.groupBy({ by: ["origem"], where: whereLeads, _count: true, orderBy: { _count: { origem: "desc" } } }),
    prisma.reserva.groupBy({ by: ["corretorId"], where: whereReservas, _count: true, _sum: { valorTotal: true } }),
    prisma.reserva.groupBy({ by: ["corretorId"], where: whereVendas, _count: true, _sum: { valorTotal: true } }),
    prisma.lead.groupBy({ by: ["corretorId"], where: whereLeads, _count: true }),
  ]);

  const vendasPorOrigem = await prisma.reserva.findMany({ where: whereVendas, select: { lead: { select: { origem: true } } } });
  const contaVendasOrigem = new Map<string, number>();
  for (const v of vendasPorOrigem) {
    const o = v.lead?.origem ?? "Sem lead";
    contaVendasOrigem.set(o, (contaVendasOrigem.get(o) ?? 0) + 1);
  }

  const idsCorretores = [...new Set([...porCorretorLeads.map((x) => x.corretorId), ...porCorretorReservas.map((x) => x.corretorId), ...porCorretorVendas.map((x) => x.corretorId)].filter(Boolean))] as string[];
  const nomes = new Map((await prisma.usuario.findMany({ where: { id: { in: idsCorretores } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  const porCorretor = idsCorretores
    .map((id) => {
      const r = porCorretorReservas.find((x) => x.corretorId === id);
      const v = porCorretorVendas.find((x) => x.corretorId === id);
      return {
        id,
        nome: nomes.get(id) ?? "—",
        leads: porCorretorLeads.find((x) => x.corretorId === id)?._count ?? 0,
        reservas: r?._count ?? 0,
        vendas: v?._count ?? 0,
        vgv: Number(v?._sum.valorTotal ?? 0),
      };
    })
    .sort((a, b) => b.vgv - a.vgv || b.vendas - a.vendas || b.reservas - a.reservas || b.leads - a.leads);

  const etapas = calcularConversoes([
    { chave: "leads", nome: "Leads", quantidade: leads },
    { chave: "visitas", nome: "Com visita", quantidade: visitas },
    { chave: "precadastros", nome: "Pré-cadastros", quantidade: pre },
    { chave: "reservas", nome: "Reservas", quantidade: reservas._count, valor: Number(reservas._sum.valorTotal ?? 0) },
    { chave: "vendas", nome: "Vendas", quantidade: vendas._count, valor: Number(vendas._sum.valorTotal ?? 0) },
  ]);

  return {
    de,
    ate,
    filtro: f,
    etapas,
    vgvReservado: Number(reservas._sum.valorTotal ?? 0),
    vgvVendido: Number(vendas._sum.valorTotal ?? 0),
    ticketMedio: vendas._count ? Number(vendas._sum.valorTotal ?? 0) / vendas._count : 0,
    porOrigem: porOrigem.map((o) => ({ origem: o.origem, leads: o._count, vendas: contaVendasOrigem.get(o.origem) ?? 0 })),
    porCorretor,
  };
}
