import "server-only";
import type { Perfil, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoLead, escopoTarefa, escopoUsuario, type Contexto } from "@/lib/scope";
import { dataHoraSP, diaSP, horaSP, inicioDoDia, somarDias } from "@/lib/datas";
import { formatarData } from "@/lib/format";
import { registrarHistorico } from "@/modules/historico/historico.service";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { tarefaSchema } from "@/modules/leads/leads.schema";

const incluir = {
  lead: { select: { id: true, pessoa: { select: { nome: true, telefone: true } } } },
  responsavel: { select: { id: true, nome: true } },
  participante: {
    select: {
      id: true,
      nome: true,
      perfis: { select: { perfil: true } },
    },
  },
} as const;

export type TarefaComRelacoes = Prisma.TarefaGetPayload<{ include: typeof incluir }>;

export type ParticipanteAgendaOpcao = {
  id: string;
  nome: string;
  cargo: "GESTOR" | "COORDENADOR";
  cargos: Perfil[];
};

export type BlocoOcupadoAgenda = {
  id: string;
  usuarioId: string;
  usuarioNome: string;
  cargo: "GESTOR" | "COORDENADOR" | "EQUIPE";
  inicio: string;
  fim: string;
  dia: string;
  horaInicio: string;
  horaFim: string;
};

function calcularFim(inicio: Date, dataFim: Date | null | undefined, duracaoMinutos: number | null | undefined): Date {
  if (dataFim && dataFim.getTime() > inicio.getTime()) return dataFim;
  const mins = duracaoMinutos && duracaoMinutos > 0 ? duracaoMinutos : 60;
  return new Date(inicio.getTime() + mins * 60_000);
}

function intervalosSobrepoem(inicioA: Date, fimA: Date, inicioB: Date, fimB: Date): boolean {
  return inicioA.getTime() < fimB.getTime() && inicioB.getTime() < fimA.getTime();
}

function resolverCargoParticipante(perfis: { perfil: Perfil }[]): "GESTOR" | "COORDENADOR" {
  return perfis.some((p) => p.perfil === "GESTOR") ? "GESTOR" : "COORDENADOR";
}

function filtroParticipantesElegiveis(ctx: Contexto): Prisma.UsuarioWhereInput {
  const filtroCargo: Prisma.UsuarioWhereInput = ctx.imobiliariaId
    ? {
        OR: [
          { perfis: { some: { perfil: "GESTOR" } } },
          {
            perfis: { some: { perfil: "COORDENADOR" } },
            OR: [{ imobiliariaId: null }, { imobiliariaId: ctx.imobiliariaId }],
          },
        ],
      }
    : {
        perfis: { some: { perfil: { in: ["GESTOR", "COORDENADOR"] } } },
      };

  return {
    empresaId: ctx.empresaId,
    ativo: true,
    ...filtroCargo,
  };
}

/** Lista Gestores e Coordenadores da empresa que podem participar de reuniões agendadas. */
export async function listarParticipantesAgenda(ctx: Contexto): Promise<ParticipanteAgendaOpcao[]> {
  const usuarios = await prisma.usuario.findMany({
    where: filtroParticipantesElegiveis(ctx),
    select: {
      id: true,
      nome: true,
      perfis: { select: { perfil: true } },
    },
    orderBy: { nome: "asc" },
  });

  return usuarios
    .map((u) => ({
      id: u.id,
      nome: u.nome,
      cargo: resolverCargoParticipante(u.perfis),
      cargos: u.perfis.map((p) => p.perfil),
    }))
    .sort((a, b) => {
      if (a.cargo !== b.cargo) return a.cargo === "GESTOR" ? -1 : 1;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });
}

/** Lista leads recentes acessíveis ao usuário para vincular a um compromisso na agenda. */
export async function listarLeadsParaAgenda(ctx: Contexto) {
  const leads = await prisma.lead.findMany({
    where: { AND: [escopoLead(ctx), { situacao: { cancela: false } }] },
    select: {
      id: true,
      pessoa: { select: { nome: true, telefone: true } },
      empreendimento: { select: { nome: true } },
    },
    orderBy: { atualizadoEm: "desc" },
    take: 150,
  });
  return leads.map((l) => ({
    id: l.id,
    nome: l.pessoa.nome,
    telefone: l.pessoa.telefone,
    empreendimento: l.empreendimento?.nome ?? null,
  }));
}

export async function listarTarefasPeriodo(ctx: Contexto, inicio: Date, fim: Date) {
  return prisma.tarefa.findMany({
    where: { AND: [escopoTarefa(ctx), { dataHora: { gte: inicio, lt: fim } }] },
    include: incluir,
    orderBy: { dataHora: "asc" },
  });
}

export async function listarTarefasAtrasadas(ctx: Contexto, agora = new Date()) {
  return prisma.tarefa.findMany({
    where: { AND: [escopoTarefa(ctx), { concluida: false, dataHora: { lt: agora } }] },
    include: incluir,
    orderBy: { dataHora: "asc" },
    take: 50,
  });
}

/**
 * Retorna blocos de horários ocupados (sem vazar dados de clientes de outros corretores)
 * para Gestores e Coordenadores da empresa no período [inicio, fim).
 */
export async function listarBlocosOcupadosParticipantes(
  ctx: Contexto,
  inicio: Date,
  fim: Date,
  participantes?: ParticipanteAgendaOpcao[],
  idsJaVisiveis?: Set<string>,
): Promise<BlocoOcupadoAgenda[]> {
  const lista = participantes ?? (await listarParticipantesAgenda(ctx));
  if (lista.length === 0) return [];
  const mapa = new Map(lista.map((p) => [p.id, p]));
  const ids = lista.map((p) => p.id);

  // Busca com margem de 12h antes de `inicio` para capturar compromissos longos que cruzam o início do período
  const inicioMargem = new Date(inicio.getTime() - 12 * 3_600_000);
  const tarefas = await prisma.tarefa.findMany({
    where: {
      empresaId: ctx.empresaId,
      concluida: false,
      dataHora: { gte: inicioMargem, lt: fim },
      OR: [{ participanteId: { in: ids } }, { responsavelId: { in: ids } }],
    },
    select: {
      id: true,
      dataHora: true,
      dataFim: true,
      duracaoMinutos: true,
      responsavelId: true,
      participanteId: true,
    },
    orderBy: { dataHora: "asc" },
  });

  const blocos: BlocoOcupadoAgenda[] = [];
  for (const t of tarefas) {
    if (idsJaVisiveis?.has(t.id)) continue;
    const tFim = calcularFim(t.dataHora, t.dataFim, t.duracaoMinutos);
    if (!intervalosSobrepoem(t.dataHora, tFim, inicio, fim)) continue;

    const envolvidos = new Set<string>();
    if (t.participanteId && mapa.has(t.participanteId)) envolvidos.add(t.participanteId);
    if (mapa.has(t.responsavelId)) envolvidos.add(t.responsavelId);

    for (const uid of envolvidos) {
      const p = mapa.get(uid)!;
      blocos.push({
        id: `${t.id}:${uid}`,
        usuarioId: uid,
        usuarioNome: p.nome,
        cargo: p.cargo,
        inicio: t.dataHora.toISOString(),
        fim: tFim.toISOString(),
        dia: diaSP(t.dataHora),
        horaInicio: horaSP(t.dataHora),
        horaFim: horaSP(tFim),
      });
    }
  }
  return blocos;
}

/**
 * Consulta horários ocupados de um participante (Gestor/Coordenador) e do próprio usuário em um dia específico
 * para exibir disponibilidade em tempo real no modal de agendamento.
 */
export async function consultarDisponibilidadeDia(
  ctx: Contexto,
  dia: string,
  participanteId?: string | null,
  ignorarTarefaId?: string | null,
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new ErroNegocio("Data inválida.");
  const inicioDia = inicioDoDia(dia);
  const fimDia = inicioDoDia(somarDias(dia, 1));
  const inicioMargem = new Date(inicioDia.getTime() - 12 * 3_600_000);

  const ids = new Set<string>([ctx.usuarioId]);
  if (participanteId) {
    const elegivel = await prisma.usuario.findFirst({
      where: { ...filtroParticipantesElegiveis(ctx), id: participanteId },
      select: { id: true, nome: true },
    });
    if (!elegivel) throw new ErroNegocio("Participante inválido ou sem permissão.");
    ids.add(participanteId);
  }

  const listaIds = Array.from(ids);
  const tarefas = await prisma.tarefa.findMany({
    where: {
      empresaId: ctx.empresaId,
      concluida: false,
      ...(ignorarTarefaId ? { id: { not: ignorarTarefaId } } : {}),
      dataHora: { gte: inicioMargem, lt: fimDia },
      OR: [{ participanteId: { in: listaIds } }, { responsavelId: { in: listaIds } }],
    },
    select: {
      id: true,
      tipo: true,
      dataHora: true,
      dataFim: true,
      duracaoMinutos: true,
      responsavelId: true,
      participanteId: true,
    },
    orderBy: { dataHora: "asc" },
  });

  const ocupadosParticipante: { horaInicio: string; horaFim: string; inicioMs: number; fimMs: number }[] = [];
  const ocupadosProprio: { horaInicio: string; horaFim: string; inicioMs: number; fimMs: number }[] = [];

  for (const t of tarefas) {
    const tFim = calcularFim(t.dataHora, t.dataFim, t.duracaoMinutos);
    if (!intervalosSobrepoem(t.dataHora, tFim, inicioDia, fimDia)) continue;
    const item = {
      horaInicio: horaSP(t.dataHora),
      horaFim: horaSP(tFim),
      inicioMs: t.dataHora.getTime(),
      fimMs: tFim.getTime(),
    };
    if (participanteId && (t.participanteId === participanteId || t.responsavelId === participanteId)) {
      ocupadosParticipante.push(item);
    }
    const bloqueiaProprio =
      t.participanteId === ctx.usuarioId ||
      (t.responsavelId === ctx.usuarioId &&
        (t.tipo === "REUNIAO" || t.tipo === "VISITA" || Boolean(t.participanteId)));
    if (bloqueiaProprio) {
      ocupadosProprio.push(item);
    }
  }

  return { dia, ocupadosParticipante, ocupadosProprio };
}

async function adquirirLocksAgenda(tx: Prisma.TransactionClient, empresaId: string, usuarioIds: string[]) {
  const unicosOrdenados = Array.from(new Set(usuarioIds.filter(Boolean))).sort();
  for (const uid of unicosOrdenados) {
    const chave = `agenda:${empresaId}:${uid}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${chave}))`;
  }
}

async function verificarConflitosNaTransacao(
  tx: Prisma.TransactionClient,
  params: {
    empresaId: string;
    inicio: Date;
    fim: Date;
    tipo: string;
    responsavelId: string;
    responsavelNome: string;
    participanteId: string | null;
    participanteNome: string | null;
    participanteCargo: "GESTOR" | "COORDENADOR" | null;
    ignorarId?: string;
  },
) {
  const {
    empresaId,
    inicio,
    fim,
    tipo,
    responsavelId,
    responsavelNome,
    participanteId,
    participanteNome,
    participanteCargo,
    ignorarId,
  } = params;

  const janelaInicio = new Date(inicio.getTime() - 12 * 3_600_000);

  // 1. Conflito no participante (Gestor / Coordenador): bloqueio estrito contra QUALQUER compromisso ativo dele
  if (participanteId) {
    const candidatasParticipante = await tx.tarefa.findMany({
      where: {
        empresaId,
        concluida: false,
        ...(ignorarId ? { id: { not: ignorarId } } : {}),
        dataHora: { gte: janelaInicio, lt: fim },
        OR: [{ participanteId }, { responsavelId: participanteId }],
      },
      select: { id: true, dataHora: true, dataFim: true, duracaoMinutos: true },
      orderBy: { dataHora: "asc" },
    });

    for (const c of candidatasParticipante) {
      const cFim = calcularFim(c.dataHora, c.dataFim, c.duracaoMinutos);
      if (intervalosSobrepoem(inicio, fim, c.dataHora, cFim)) {
        const cargoTxt = participanteCargo === "GESTOR" ? "Gestor" : "Coordenador";
        throw new ErroNegocio(
          `Horário indisponível: ${participanteNome ?? cargoTxt} (${cargoTxt}) já possui compromisso das ${horaSP(c.dataHora)} às ${horaSP(cFim)} em ${formatarData(c.dataHora)}. Escolha outro horário.`,
        );
      }
    }
  }

  // 2. Conflito no organizador/responsável: bloqueia sobreposição de reuniões, visitas ou compromissos com participante
  const exigeAgendaExclusiva = tipo === "REUNIAO" || tipo === "VISITA" || Boolean(participanteId);
  if (exigeAgendaExclusiva && responsavelId !== participanteId) {
    const candidatasResp = await tx.tarefa.findMany({
      where: {
        empresaId,
        concluida: false,
        ...(ignorarId ? { id: { not: ignorarId } } : {}),
        dataHora: { gte: janelaInicio, lt: fim },
        OR: [
          { participanteId: responsavelId },
          {
            responsavelId,
            OR: [{ tipo: { in: ["REUNIAO", "VISITA"] } }, { participanteId: { not: null } }],
          },
        ],
      },
      select: { id: true, dataHora: true, dataFim: true, duracaoMinutos: true },
      orderBy: { dataHora: "asc" },
    });

    for (const c of candidatasResp) {
      const cFim = calcularFim(c.dataHora, c.dataFim, c.duracaoMinutos);
      if (intervalosSobrepoem(inicio, fim, c.dataHora, cFim)) {
        throw new ErroNegocio(
          `Conflito de horário: ${responsavelNome} já possui uma reunião/visita marcada das ${horaSP(c.dataHora)} às ${horaSP(cFim)} em ${formatarData(c.dataHora)}.`,
        );
      }
    }
  }
}

export async function criarTarefa(ctx: Contexto, leadId: string | null, dados: unknown) {
  const d = tarefaSchema.parse(dados);
  const inicio = dataHoraSP(d.dia, d.hora);
  const fim = new Date(inicio.getTime() + d.duracaoMinutos * 60_000);

  let responsavelId = ctx.usuarioId;
  let responsavelNome = "";
  if (d.responsavelId && d.responsavelId !== ctx.usuarioId) {
    const ok = await prisma.usuario.findFirst({
      where: { ...escopoUsuario(ctx), id: d.responsavelId, ativo: true },
      select: { id: true, nome: true },
    });
    if (!ok) throw new ErroNegocio("Responsável inválido.");
    responsavelId = ok.id;
    responsavelNome = ok.nome;
  } else {
    const eu = await prisma.usuario.findUnique({ where: { id: ctx.usuarioId }, select: { nome: true } });
    responsavelNome = eu?.nome ?? "Responsável";
  }

  let participanteId: string | null = null;
  let participanteNome: string | null = null;
  let participanteCargo: "GESTOR" | "COORDENADOR" | null = null;
  if (d.participanteId) {
    const p = await prisma.usuario.findFirst({
      where: { ...filtroParticipantesElegiveis(ctx), id: d.participanteId },
      select: { id: true, nome: true, perfis: { select: { perfil: true } } },
    });
    if (!p) throw new ErroNegocio("Gestor ou Coordenador selecionado é inválido.");
    participanteId = p.id;
    participanteNome = p.nome;
    participanteCargo = resolverCargoParticipante(p.perfis);
  }

  return prisma.$transaction(async (tx) => {
    await adquirirLocksAgenda(tx, ctx.empresaId, [responsavelId, participanteId ?? ""]);

    let nomeLead: string | null = null;
    if (leadId) {
      const lead = await tx.lead.findFirst({
        where: { AND: [escopoLead(ctx), { id: leadId }] },
        select: { id: true, pessoa: { select: { nome: true } } },
      });
      if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
      nomeLead = lead.pessoa.nome;
    }

    await verificarConflitosNaTransacao(tx, {
      empresaId: ctx.empresaId,
      inicio,
      fim,
      tipo: d.tipo,
      responsavelId,
      responsavelNome,
      participanteId,
      participanteNome,
      participanteCargo,
    });

    const t = await tx.tarefa.create({
      data: {
        empresaId: ctx.empresaId,
        leadId,
        titulo: d.titulo,
        tipo: d.tipo,
        dataHora: inicio,
        dataFim: fim,
        duracaoMinutos: d.duracaoMinutos,
        prioridade: d.prioridade,
        responsavelId,
        participanteId,
        clienteNome: d.clienteNome ?? null,
        local: d.local ?? null,
        descricao: d.descricao ?? null,
        cor: d.cor ?? null,
      },
      include: incluir,
    });

    const clienteLabel = nomeLead ?? d.clienteNome ?? null;
    const dataFmt = `${d.dia.split("-").reverse().join("/")} ${d.hora}–${horaSP(fim)}`;

    if (leadId) {
      const acaoHist = d.tipo === "REUNIAO" ? "reunião agendada" : d.tipo === "VISITA" ? "visita agendada" : "tarefa criada";
      const detalheHist = `${d.titulo} (${dataFmt})${participanteNome ? ` · com ${participanteNome}` : ""}`;
      await registrarHistorico(tx, ctx, "Lead", leadId, acaoHist, null, detalheHist);
    }

    if (participanteId && participanteId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: participanteId,
        titulo: "Nova reunião agendada com você",
        texto: `${d.titulo} em ${dataFmt}${clienteLabel ? ` · Cliente: ${clienteLabel}` : ""} · Agendado por ${responsavelNome}`,
      });
    }

    if (responsavelId !== ctx.usuarioId && responsavelId !== participanteId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: responsavelId,
        titulo: d.tipo === "REUNIAO" ? "Nova reunião na sua agenda" : "Nova tarefa para você",
        texto: `${d.titulo} (${dataFmt})`,
      });
    }

    return t;
  });
}

export async function atualizarTarefa(ctx: Contexto, id: string, dados: unknown, leadId?: string | null) {
  const atual = await prisma.tarefa.findFirst({
    where: { AND: [escopoTarefa(ctx), { id }] },
    include: { responsavel: { select: { id: true, nome: true } } },
  });
  if (!atual) throw new ErroNegocio("Compromisso não encontrado ou sem permissão.");

  const d = tarefaSchema.parse(dados);
  const inicio = dataHoraSP(d.dia, d.hora);
  const fim = new Date(inicio.getTime() + d.duracaoMinutos * 60_000);

  let responsavelId = atual.responsavelId;
  let responsavelNome = atual.responsavel.nome;
  if (d.responsavelId && d.responsavelId !== atual.responsavelId) {
    const ok = await prisma.usuario.findFirst({
      where: { ...escopoUsuario(ctx), id: d.responsavelId, ativo: true },
      select: { id: true, nome: true },
    });
    if (!ok) throw new ErroNegocio("Responsável inválido.");
    responsavelId = ok.id;
    responsavelNome = ok.nome;
  }

  let participanteId: string | null = null;
  let participanteNome: string | null = null;
  let participanteCargo: "GESTOR" | "COORDENADOR" | null = null;
  if (d.participanteId) {
    const p = await prisma.usuario.findFirst({
      where: { ...filtroParticipantesElegiveis(ctx), id: d.participanteId },
      select: { id: true, nome: true, perfis: { select: { perfil: true } } },
    });
    if (!p) throw new ErroNegocio("Gestor ou Coordenador selecionado é inválido.");
    participanteId = p.id;
    participanteNome = p.nome;
    participanteCargo = resolverCargoParticipante(p.perfis);
  }

  const novoLeadId = leadId === undefined ? atual.leadId : leadId;

  return prisma.$transaction(async (tx) => {
    await adquirirLocksAgenda(tx, ctx.empresaId, [
      responsavelId,
      atual.responsavelId,
      participanteId ?? "",
      atual.participanteId ?? "",
    ]);

    if (novoLeadId && novoLeadId !== atual.leadId) {
      const lead = await tx.lead.findFirst({ where: { AND: [escopoLead(ctx), { id: novoLeadId }] }, select: { id: true } });
      if (!lead) throw new ErroNegocio("Lead não encontrado ou sem permissão.");
    }

    if (!atual.concluida) {
      await verificarConflitosNaTransacao(tx, {
        empresaId: ctx.empresaId,
        inicio,
        fim,
        tipo: d.tipo,
        responsavelId,
        responsavelNome,
        participanteId,
        participanteNome,
        participanteCargo,
        ignorarId: atual.id,
      });
    }

    const atualizado = await tx.tarefa.update({
      where: { id: atual.id },
      data: {
        leadId: novoLeadId,
        titulo: d.titulo,
        tipo: d.tipo,
        dataHora: inicio,
        dataFim: fim,
        duracaoMinutos: d.duracaoMinutos,
        prioridade: d.prioridade,
        responsavelId,
        participanteId,
        clienteNome: d.clienteNome ?? null,
        local: d.local ?? null,
        descricao: d.descricao ?? null,
        cor: d.cor ?? null,
      },
      include: incluir,
    });

    const dataFmt = `${d.dia.split("-").reverse().join("/")} ${d.hora}–${horaSP(fim)}`;
    if (participanteId && participanteId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: participanteId,
        titulo: "Reunião atualizada na sua agenda",
        texto: `${d.titulo} · ${dataFmt}`,
      });
    }
    if (atual.participanteId && atual.participanteId !== participanteId && atual.participanteId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: atual.participanteId,
        titulo: "Você foi removido de uma reunião",
        texto: `${atual.titulo} (${formatarData(atual.dataHora)} ${horaSP(atual.dataHora)})`,
      });
    }

    return atualizado;
  });
}

export async function excluirTarefa(ctx: Contexto, id: string) {
  const t = await prisma.tarefa.findFirst({ where: { AND: [escopoTarefa(ctx), { id }] } });
  if (!t) throw new ErroNegocio("Compromisso não encontrado ou sem permissão.");
  await prisma.$transaction(async (tx) => {
    await tx.tarefa.delete({ where: { id: t.id } });
    if (t.leadId) {
      await registrarHistorico(tx, ctx, "Lead", t.leadId, "compromisso removido", t.titulo, null);
    }
    if (t.participanteId && t.participanteId !== ctx.usuarioId) {
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: t.participanteId,
        titulo: "Reunião cancelada",
        texto: `${t.titulo} (${formatarData(t.dataHora)} ${horaSP(t.dataHora)}) foi cancelada.`,
      });
    }
  });
}

export async function concluirTarefa(ctx: Contexto, id: string, concluida: boolean) {
  const t = await prisma.tarefa.findFirst({
    where: { AND: [escopoTarefa(ctx), { id }] },
    include: {
      responsavel: { select: { id: true, nome: true } },
      participante: { select: { id: true, nome: true, perfis: { select: { perfil: true } } } },
    },
  });
  if (!t) throw new ErroNegocio("Tarefa não encontrada ou sem permissão.");

  await prisma.$transaction(async (tx) => {
    // Se estiver reabrindo uma reunião/visita ou evento com participante, garante que o horário continua livre
    if (!concluida && t.concluida) {
      await adquirirLocksAgenda(tx, ctx.empresaId, [t.responsavelId, t.participanteId ?? ""]);
      const fim = calcularFim(t.dataHora, t.dataFim, t.duracaoMinutos);
      await verificarConflitosNaTransacao(tx, {
        empresaId: ctx.empresaId,
        inicio: t.dataHora,
        fim,
        tipo: t.tipo,
        responsavelId: t.responsavelId,
        responsavelNome: t.responsavel.nome,
        participanteId: t.participanteId,
        participanteNome: t.participante?.nome ?? null,
        participanteCargo: t.participante ? resolverCargoParticipante(t.participante.perfis) : null,
        ignorarId: t.id,
      });
    }
    await tx.tarefa.update({ where: { id }, data: { concluida } });
    if (t.leadId) await registrarHistorico(tx, ctx, "Lead", t.leadId, "tarefa", t.titulo, concluida ? "concluída" : "reaberta");
  });
}
