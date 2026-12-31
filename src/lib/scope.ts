import type { Perfil, Prisma } from "@/generated/prisma/client";

/**
 * Contexto do usuário logado com o perfil ativo. É a única entrada para montar
 * filtros de escopo. Toda consulta de negócio usa um destes `where`.
 */
export type Contexto = {
  usuarioId: string;
  empresaId: string;
  perfil: Perfil;
  imobiliariaId: string | null;
  correspondenteId: string | null;
  superAdmin?: boolean;
};

/** Filtro que nunca retorna linhas (perfil sem acesso ao recurso). */
const NENHUM = "__sem_acesso__";

/** Leads visíveis: CORRETOR os seus; IMOBILIARIA os da imobiliária; COORDENADOR os da imobiliária (ou empresa se matriz); GESTOR todos. */
export function escopoLead(ctx: Contexto): Prisma.LeadWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, imobiliariaId: ctx.imobiliariaId } : base;
    case "IMOBILIARIA":
      return { ...base, imobiliariaId: ctx.imobiliariaId ?? NENHUM };
    case "CORRETOR":
    case "CONSORCIO":
      return { ...base, corretorId: ctx.usuarioId };
    default:
      return { ...base, id: NENHUM };
  }
}

/** Tarefas visíveis: GESTOR todas; COORDENADOR todas (ou da imobiliária) + onde participa; IMOBILIARIA equipe + onde participa; demais próprias ou onde participa. */
export function escopoTarefa(ctx: Contexto): Prisma.TarefaWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId
        ? { ...base, OR: [{ responsavel: { imobiliariaId: ctx.imobiliariaId } }, { participanteId: ctx.usuarioId }] }
        : base;
    case "IMOBILIARIA":
      return {
        ...base,
        OR: [{ responsavel: { imobiliariaId: ctx.imobiliariaId ?? NENHUM } }, { participanteId: ctx.usuarioId }],
      };
    default:
      return { ...base, OR: [{ responsavelId: ctx.usuarioId }, { participanteId: ctx.usuarioId }] };
  }
}

/**
 * Empreendimentos visíveis. GESTOR, COORDENADOR (matriz) e PDV: todos da empresa. IMOBILIARIA e corretor
 * ligado a imobiliária: só os associados à imobiliária. Corretor autônomo: todos ativos.
 * CORRESPONDENTE: os associados à sua empresa correspondente. CONSORCIO: todos ativos (vínculo opcional no lead).
 */
export function escopoEmpreendimento(ctx: Contexto): Prisma.EmpreendimentoWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId
        ? { ...base, ativo: true, imobiliarias: { some: { imobiliariaId: ctx.imobiliariaId } } }
        : { ...base, ativo: true };
    case "PDV":
    case "CONSORCIO":
      return { ...base, ativo: true };
    case "IMOBILIARIA":
      return { ...base, ativo: true, imobiliarias: { some: { imobiliariaId: ctx.imobiliariaId ?? NENHUM } } };
    case "CORRETOR":
      return ctx.imobiliariaId
        ? { ...base, ativo: true, imobiliarias: { some: { imobiliariaId: ctx.imobiliariaId } } }
        : { ...base, ativo: true };
    case "CORRESPONDENTE":
      return {
        ...base,
        ativo: true,
        correspondentes: { some: { correspondenteId: ctx.correspondenteId ?? NENHUM } },
      };
    default:
      return { ...base, id: NENHUM };
  }
}

/** Usuários que o perfil pode ver como responsáveis (filtros, transferência, ranking, equipe). */
export function escopoUsuario(ctx: Contexto): Prisma.UsuarioWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, imobiliariaId: ctx.imobiliariaId } : base;
    case "IMOBILIARIA":
      return { ...base, imobiliariaId: ctx.imobiliariaId ?? NENHUM };
    case "CORRESPONDENTE":
      return { ...base, correspondenteId: ctx.correspondenteId ?? NENHUM };
    default:
      return { ...base, id: ctx.usuarioId };
  }
}

/** Pessoas: sempre restritas à empresa; fora do GESTOR/COORDENADOR matriz, só pessoas ligadas a leads visíveis. */
export function escopoPessoa(ctx: Contexto): Prisma.PessoaWhereInput {
  if (ctx.perfil === "GESTOR" || (ctx.perfil === "COORDENADOR" && !ctx.imobiliariaId)) return { empresaId: ctx.empresaId };
  return { empresaId: ctx.empresaId, leads: { some: escopoLead(ctx) } };
}

/** Pré-cadastros: CORRETOR os seus; IMOBILIARIA os da equipe; COORDENADOR os da equipe/empresa; CORRESPONDENTE os enviados à sua empresa; GESTOR todos. */
export function escopoPreCadastro(ctx: Contexto): Prisma.PreCadastroWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, corretor: { imobiliariaId: ctx.imobiliariaId } } : base;
    case "IMOBILIARIA":
      return { ...base, corretor: { imobiliariaId: ctx.imobiliariaId ?? NENHUM } };
    case "CORRETOR":
    case "CONSORCIO":
      return { ...base, corretorId: ctx.usuarioId };
    case "CORRESPONDENTE":
      return { ...base, correspondenteId: ctx.correspondenteId ?? NENHUM };
    default:
      return { ...base, id: NENHUM };
  }
}

/** Reservas: CORRETOR as suas; IMOBILIARIA as da imobiliária; COORDENADOR as da equipe/empresa; CORRESPONDENTE as ligadas a pré-cadastros dele; GESTOR todas. */
export function escopoReserva(ctx: Contexto): Prisma.ReservaWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, imobiliariaId: ctx.imobiliariaId } : base;
    case "IMOBILIARIA":
      return { ...base, imobiliariaId: ctx.imobiliariaId ?? NENHUM };
    case "CORRETOR":
    case "CONSORCIO":
      return { ...base, corretorId: ctx.usuarioId };
    case "CORRESPONDENTE":
      return { ...base, preCadastro: { correspondenteId: ctx.correspondenteId ?? NENHUM } };
    default:
      return { ...base, id: NENHUM };
  }
}

/** Repasses: CORRESPONDENTE os da sua empresa; CORRETOR/IMOBILIARIA os das suas reservas; COORDENADOR os da equipe/empresa; GESTOR todos. */
export function escopoRepasse(ctx: Contexto): Prisma.RepasseWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, reserva: { imobiliariaId: ctx.imobiliariaId } } : base;
    case "CORRESPONDENTE":
      return { ...base, correspondenteId: ctx.correspondenteId ?? NENHUM };
    case "IMOBILIARIA":
      return { ...base, reserva: { imobiliariaId: ctx.imobiliariaId ?? NENHUM } };
    case "CORRETOR":
      return { ...base, reserva: { corretorId: ctx.usuarioId } };
    default:
      return { ...base, id: NENHUM };
  }
}

/** Comissões: CORRETOR só as próprias (como beneficiário); IMOBILIARIA as da imobiliária e da equipe; COORDENADOR as da equipe/empresa; GESTOR todas. */
export function escopoComissao(ctx: Contexto): Prisma.ComissaoWhereInput {
  const base = { empresaId: ctx.empresaId };
  switch (ctx.perfil) {
    case "GESTOR":
      return base;
    case "COORDENADOR":
      return ctx.imobiliariaId ? { ...base, imobiliariaId: ctx.imobiliariaId } : base;
    case "IMOBILIARIA":
      return { ...base, imobiliariaId: ctx.imobiliariaId ?? NENHUM };
    case "CORRETOR":
      return { ...base, corretorId: ctx.usuarioId, beneficiario: "CORRETOR" };
    default:
      return { ...base, id: NENHUM };
  }
}
