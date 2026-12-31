import "server-only";
import { z } from "zod";
import type { StatusContrato } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoReserva, type Contexto } from "@/lib/scope";
import { formatarCpf, formatarData, formatarDataHora, formatarMoeda, formatarTelefone } from "@/lib/format";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { NOME_SERIE, resumoPorSerie } from "@/modules/reservas/condicao";
import { podeReservar } from "@/modules/reservas/reservas.policy";
import { renderizarModelo, valorPorExtenso } from "./contratos.render";

const modeloSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome do modelo."),
  conteudo: z.string().trim().min(20, "O modelo está muito curto."),
  empreendimentoId: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
  ativo: z.boolean().default(true),
});

const TIPO_ASSOC = { CONJUGE: "cônjuge", COMPOSITOR_RENDA: "compositor(a) de renda", COCOMPRADOR: "co-comprador(a)" };
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export async function listarModelos(ctx: Contexto, empreendimentoId?: string) {
  return prisma.modeloContrato.findMany({
    where: {
      empresaId: ctx.empresaId,
      ...(ctx.perfil === "GESTOR" ? {} : { ativo: true }),
      ...(empreendimentoId ? { OR: [{ empreendimentoId: null }, { empreendimentoId }] } : {}),
    },
    include: { empreendimento: { select: { nome: true } }, _count: { select: { contratos: true } } },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
  });
}

export async function salvarModelo(ctx: Contexto, id: string | null, dados: unknown) {
  if (ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor edita modelos de contrato.");
  const d = modeloSchema.parse(dados);
  if (d.empreendimentoId && !(await prisma.empreendimento.findFirst({ where: { id: d.empreendimentoId, empresaId: ctx.empresaId } }))) throw new ErroNegocio("Empreendimento inválido.");
  return prisma.$transaction(async (tx) => {
    if (!id) {
      const m = await tx.modeloContrato.create({ data: { ...d, empreendimentoId: d.empreendimentoId ?? null, empresaId: ctx.empresaId } });
      await registrarHistorico(tx, ctx, "ModeloContrato", m.id, "criado", null, m.nome);
      return m.id;
    }
    const atual = await tx.modeloContrato.findFirst({ where: { id, empresaId: ctx.empresaId } });
    if (!atual) throw new ErroNegocio("Modelo não encontrado.");
    await tx.modeloContrato.update({ where: { id }, data: { ...d, empreendimentoId: d.empreendimentoId ?? null } });
    await registrarHistorico(tx, ctx, "ModeloContrato", id, "editado", atual.nome, d.nome);
    return id;
  });
}

/** Monta as variáveis do contrato a partir da reserva. */
export async function variaveisDaReserva(ctx: Contexto, reservaId: string) {
  const r = await prisma.reserva.findFirst({
    where: { AND: [escopoReserva(ctx), { id: reservaId }] },
    include: {
      pessoa: true,
      associados: { include: { pessoa: true } },
      unidade: { include: { bloco: { include: { etapa: { include: { empreendimento: true } } } } } },
      corretor: true,
      imobiliaria: true,
      tabelaPreco: true,
      parcelas: { orderBy: [{ vencimento: "asc" }, { numero: "asc" }] },
    },
  });
  if (!r) throw new ErroNegocio("Reserva não encontrada ou sem permissão.");
  const emp = r.unidade.bloco.etapa.empreendimento;
  const p = r.pessoa;
  const hoje = new Date();
  const condicao = resumoPorSerie(r.parcelas.map((x) => ({ serie: x.serie, numero: x.numero, vencimento: x.vencimento, valor: Number(x.valor) })))
    .map((s) => `- **${NOME_SERIE[s.serie]}:** ${s.quantidade}x de ${formatarMoeda(s.total / s.quantidade)} (total ${formatarMoeda(s.total)}), 1º vencimento em ${formatarData(s.primeira)}`)
    .join("\n");
  const variaveis: Record<string, string> = {
    "cliente.nome": p.nome,
    "cliente.cpf": formatarCpf(p.cpf),
    "cliente.estadoCivil": p.estadoCivil ?? "estado civil não informado",
    "cliente.profissao": p.profissao ?? "profissão não informada",
    "cliente.endereco": [p.endereco, p.numero, p.bairro, p.cidade && `${p.cidade}/${p.uf ?? ""}`, p.cep && `CEP ${p.cep}`].filter(Boolean).join(", ") || "endereço não informado",
    "cliente.telefone": formatarTelefone(p.telefone),
    "cliente.email": p.email ?? "—",
    associados: r.associados.length ? r.associados.map((a) => `- ${a.pessoa.nome}, ${TIPO_ASSOC[a.tipo]}${a.pessoa.cpf ? `, CPF ${formatarCpf(a.pessoa.cpf)}` : ""}`).join("\n") : "",
    "empreendimento.nome": emp.nome,
    "empreendimento.cidade": emp.cidade,
    "empreendimento.uf": emp.uf,
    "empreendimento.endereco": emp.endereco ?? "",
    "empreendimento.entrega": formatarData(emp.previsaoEntrega),
    "unidade.numero": r.unidade.numero,
    "unidade.bloco": r.unidade.bloco.nome,
    "unidade.etapa": r.unidade.bloco.etapa.nome,
    "unidade.tipologia": r.unidade.tipologia,
    "unidade.areaPrivativa": Number(r.unidade.areaPrivativa).toLocaleString("pt-BR"),
    "unidade.areaTotal": Number(r.unidade.areaTotal).toLocaleString("pt-BR"),
    "reserva.valorTotal": formatarMoeda(r.valorTotal),
    "reserva.valorTotalExtenso": valorPorExtenso(Number(r.valorTotal)),
    "reserva.valorTabela": formatarMoeda(r.valorTabela),
    "reserva.validade": formatarDataHora(r.validadeAte),
    "reserva.tabela": r.tabelaPreco?.nome ?? "—",
    "reserva.indexador": r.tabelaPreco?.indexador ?? "sem correção",
    condicao,
    "corretor.nome": r.corretor.nome,
    "corretor.creci": r.corretor.creci ?? "—",
    "imobiliaria.nome": r.imobiliaria?.nomeFantasia ?? "",
    hoje: `${hoje.getDate()} de ${MESES[hoje.getMonth()]} de ${hoje.getFullYear()}`,
  };
  return { reserva: r, variaveis };
}

export async function gerarContrato(ctx: Contexto, reservaId: string, modeloId: string) {
  if (!podeReservar(ctx)) throw new ErroNegocio("Seu perfil não pode gerar contratos.");
  const { reserva, variaveis } = await variaveisDaReserva(ctx, reservaId);
  const modelo = await prisma.modeloContrato.findFirst({ where: { id: modeloId, empresaId: ctx.empresaId, ativo: true } });
  if (!modelo) throw new ErroNegocio("Modelo de contrato inválido.");
  const conteudo = renderizarModelo(modelo.conteudo, variaveis);
  return prisma.$transaction(async (tx) => {
    const c = await tx.contrato.create({
      data: { empresaId: ctx.empresaId, reservaId, modeloId, titulo: `${modelo.nome} · unidade ${reserva.unidade.numero}`, conteudo, geradoPorId: ctx.usuarioId },
    });
    await registrarHistorico(tx, ctx, "Reserva", reservaId, "contrato gerado", null, modelo.nome);
    return c.id;
  });
}

export async function obterContrato(ctx: Contexto, id: string) {
  return prisma.contrato.findFirst({ where: { id, empresaId: ctx.empresaId, reserva: escopoReserva(ctx) }, include: { reserva: { select: { id: true, unidade: { select: { numero: true } } } } } });
}

/** Status: ENVIADO/CANCELADO por quem vê a reserva; ASSINADO só o gestor (marca a reserva). */
export async function alterarStatusContrato(ctx: Contexto, id: string, status: StatusContrato) {
  if (!podeReservar(ctx)) throw new ErroNegocio("Seu perfil não pode alterar contratos.");
  const c = await obterContrato(ctx, id);
  if (!c) throw new ErroNegocio("Contrato não encontrado ou sem permissão.");
  if (status === "ASSINADO" && ctx.perfil !== "GESTOR") throw new ErroNegocio("Somente o gestor confirma a assinatura.");
  await prisma.$transaction(async (tx) => {
    await tx.contrato.update({ where: { id }, data: { status, assinadoEm: status === "ASSINADO" ? new Date() : null } });
    await registrarHistorico(tx, ctx, "Reserva", c.reservaId, `contrato ${c.titulo}`, c.status, status);
    if (status === "ASSINADO") await tx.reserva.update({ where: { id: c.reservaId }, data: { contratoAssinado: true } });
  });
}
