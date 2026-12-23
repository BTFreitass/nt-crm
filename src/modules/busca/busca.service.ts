import "server-only";
import { prisma } from "@/lib/prisma";
import { apenasDigitos } from "@/lib/format";
import { escopoEmpreendimento, escopoLead, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";

export type ResultadoBusca = {
  tipo: "Lead" | "Pessoa" | "Empreendimento" | "Pré-cadastro" | "Consórcio";
  titulo: string;
  detalhe: string;
  href: string;
};

/** Busca global (Ctrl+K / Alt+G): leads, pessoas, pastas, empreendimentos e cotas de consórcio. */
export async function buscaGlobal(ctx: Contexto, termo: string): Promise<ResultadoBusca[]> {
  const q = termo.trim();
  if (q.length < 2) return [];
  const digitos = apenasDigitos(q);
  const base = PAINEIS[ctx.perfil].rota;

  const filtroPessoa = {
    OR: [
      { nome: { contains: q, mode: "insensitive" as const } },
      { email: { contains: q, mode: "insensitive" as const } },
      ...(digitos.length >= 4 ? [{ telefone: { contains: digitos } }, { cpf: { contains: digitos } }] : []),
    ],
  };

  const podeVerLeads = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR", "CONSORCIO"].includes(ctx.perfil);
  const podeVerPastas = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR", "CORRESPONDENTE"].includes(ctx.perfil);
  const podeVerConsorcio = ["GESTOR", "COORDENADOR", "CONSORCIO"].includes(ctx.perfil);

  const [leads, empreendimentos, pastas, cotas] = await Promise.all([
    podeVerLeads
      ? prisma.lead.findMany({
          where: { ...escopoLead(ctx), pessoa: filtroPessoa },
          include: { pessoa: true, situacao: true, empreendimento: { select: { nome: true } } },
          orderBy: { criadoEm: "desc" },
          take: 6,
        })
      : Promise.resolve([]),
    prisma.empreendimento.findMany({
      where: { ...escopoEmpreendimento(ctx), nome: { contains: q, mode: "insensitive" } },
      take: 4,
    }),
    podeVerPastas
      ? prisma.preCadastro.findMany({
          where: {
            empresaId: ctx.empresaId,
            ...(ctx.perfil === "CORRETOR" ? { corretorId: ctx.usuarioId } : {}),
            pessoa: filtroPessoa,
          },
          include: { pessoa: { select: { nome: true } }, situacao: { select: { nome: true } } },
          orderBy: { atualizadoEm: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
    podeVerConsorcio
      ? prisma.consorcioCota.findMany({
          where: {
            empresaId: ctx.empresaId,
            OR: [
              { clienteNome: { contains: q, mode: "insensitive" } },
              { grupo: { contains: q, mode: "insensitive" } },
              { cota: { contains: q, mode: "insensitive" } },
              { administradora: { contains: q, mode: "insensitive" } },
            ],
          },
          orderBy: { criadoEm: "desc" },
          take: 4,
        })
      : Promise.resolve([]),
  ]);

  const resultados: ResultadoBusca[] = [];
  const pessoasVistas = new Set<string>();
  for (const l of leads) {
    resultados.push({
      tipo: "Lead",
      titulo: l.pessoa.nome,
      detalhe: `${l.situacao.nome}${l.empreendimento ? ` · ${l.empreendimento.nome}` : ""}`,
      href: `${base}/leads/${l.id}`,
    });
    if (!pessoasVistas.has(l.pessoaId)) {
      pessoasVistas.add(l.pessoaId);
      resultados.push({
        tipo: "Pessoa",
        titulo: l.pessoa.nome,
        detalhe: [l.pessoa.email, l.pessoa.telefone].filter(Boolean).join(" · ") || "sem contato",
        href: `${base}/leads/${l.id}?aba=dados`,
      });
    }
  }
  for (const p of pastas) {
    resultados.push({
      tipo: "Pré-cadastro",
      titulo: p.pessoa.nome,
      detalhe: `Pasta · ${p.situacao.nome}`,
      href: `${base}/pre-cadastros/${p.id}`,
    });
  }
  for (const c of cotas) {
    resultados.push({
      tipo: "Consórcio",
      titulo: c.clienteNome,
      detalhe: `${c.administradora}${c.grupo ? ` · G-${c.grupo}` : ""}${c.cota ? `/${c.cota}` : ""}`,
      href: ctx.perfil === "CONSORCIO" ? "/consorcio" : `${base}/consorcios`,
    });
  }
  for (const e of empreendimentos) {
    resultados.push({
      tipo: "Empreendimento",
      titulo: e.nome,
      detalhe: `${e.cidade}/${e.uf}`,
      href: `${base}/disponibilidade?empreendimento=${e.id}`,
    });
  }
  return resultados;
}
