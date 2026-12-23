import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { escopoPreCadastro, escopoRepasse, escopoReserva, type Contexto } from "@/lib/scope";
import { PAINEIS } from "@/lib/paineis";
import { salvarArquivo, TAMANHO_MAXIMO } from "@/lib/storage";
import { notificar } from "@/modules/notificacoes/notificacoes.service";
import { exigirAcessoEntidade } from "@/modules/documentos/documentos.service";

export type EntidadeChat = "PreCadastro" | "Reserva" | "Repasse" | "ErroSistema";
const ROTA = { PreCadastro: "pre-cadastros", Reserva: "reservas", Repasse: "repasses", ErroSistema: "mensagens" } as const;
const NOME = { PreCadastro: "pré-cadastro", Reserva: "reserva", Repasse: "repasse", ErroSistema: "chat de erros do sistema" } as const;

const TIPOS_ANEXO_CHAT = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/aac",
  "audio/x-m4a",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function normalizarMimeChat(mime: string, nome: string): string {
  const base = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (TIPOS_ANEXO_CHAT.has(base)) return base;
  const ext = nome.toLowerCase();
  if (ext.endsWith(".webm")) return "audio/webm";
  if (ext.endsWith(".ogg")) return "audio/ogg";
  if (ext.endsWith(".m4a") || ext.endsWith(".mp4")) return "audio/mp4";
  if (ext.endsWith(".mp3")) return "audio/mpeg";
  if (ext.endsWith(".wav")) return "audio/wav";
  if (ext.endsWith(".png")) return "image/png";
  if (ext.endsWith(".jpg") || ext.endsWith(".jpeg")) return "image/jpeg";
  if (ext.endsWith(".webp")) return "image/webp";
  return base;
}

export async function listarMensagens(ctx: Contexto, entidade: EntidadeChat, entidadeId: string) {
  if (entidade === "ErroSistema") {
    const alvoEmpresaId = ctx.superAdmin && entidadeId ? entidadeId : ctx.empresaId;
    return prisma.mensagem.findMany({
      where: {
        empresaId: alvoEmpresaId,
        entidade: "ErroSistema",
        entidadeId: alvoEmpresaId,
        // Privacidade: usuários comuns só visualizam os próprios chamados; apenas Super-Admin vê todos
        ...(ctx.superAdmin ? {} : { autorId: ctx.usuarioId }),
      },
      include: { autor: { select: { id: true, nome: true, superAdmin: true, perfis: { select: { perfil: true } } } } },
      orderBy: { criadoEm: "desc" },
      take: 100,
    });
  }
  await exigirAcessoEntidade(ctx, entidade, entidadeId);
  return prisma.mensagem.findMany({
    where: { empresaId: ctx.empresaId, entidade, entidadeId },
    include: { autor: { select: { id: true, nome: true, superAdmin: true, perfis: { select: { perfil: true } } } } },
    orderBy: { criadoEm: "asc" },
    take: 500,
  });
}

/** Participantes do registro: corretor responsável, usuários do correspondente e gestores. */
async function participantes(ctx: Contexto, entidade: EntidadeChat, id: string) {
  let corretorId: string | null = null;
  let correspondenteId: string | null = null;
  let titulo = "";
  if (entidade === "PreCadastro") {
    const p = await prisma.preCadastro.findUniqueOrThrow({ where: { id }, include: { pessoa: { select: { nome: true } } } });
    corretorId = p.corretorId;
    correspondenteId = p.correspondenteId;
    titulo = p.pessoa.nome;
  } else if (entidade === "Reserva") {
    const r = await prisma.reserva.findUniqueOrThrow({ where: { id }, include: { pessoa: { select: { nome: true } }, preCadastro: { select: { correspondenteId: true } } } });
    corretorId = r.corretorId;
    correspondenteId = r.preCadastro?.correspondenteId ?? null;
    titulo = r.pessoa.nome;
  } else {
    const r = await prisma.repasse.findUniqueOrThrow({ where: { id }, include: { reserva: { include: { pessoa: { select: { nome: true } } } } } });
    corretorId = r.reserva.corretorId;
    correspondenteId = r.correspondenteId;
    titulo = r.reserva.pessoa.nome;
  }
  const usuarios = await prisma.usuario.findMany({
    where: {
      empresaId: ctx.empresaId,
      ativo: true,
      OR: [
        ...(corretorId ? [{ id: corretorId }] : []),
        ...(correspondenteId ? [{ correspondenteId }] : []),
        { perfis: { some: { perfil: { in: ["GESTOR" as const, "COORDENADOR" as const] } } } },
      ],
    },
    select: { id: true, correspondenteId: true, perfis: { select: { perfil: true } } },
  });
  return { usuarios, corretorId, correspondenteId, titulo };
}

export async function enviarMensagem(
  ctx: Contexto,
  entidade: EntidadeChat,
  entidadeId: string,
  texto: string,
  arquivo?: File | null,
) {
  const t = texto.trim();
  const temArquivo = Boolean(arquivo && arquivo.size > 0);
  if (!t && !temArquivo) throw new ErroNegocio("Escreva uma mensagem, grave um áudio ou anexe um print.");
  if (t.length > 4000) throw new ErroNegocio("Mensagem muito longa.");

  let anexoUrl: string | null = null;
  let anexoNome: string | null = null;
  let anexoTipo: string | null = null;

  const alvoEmpresaId = entidade === "ErroSistema" && ctx.superAdmin && entidadeId ? entidadeId : ctx.empresaId;
  const alvoEntidadeId = entidade === "ErroSistema" ? alvoEmpresaId : entidadeId;

  if (entidade !== "ErroSistema") {
    await exigirAcessoEntidade(ctx, entidade, entidadeId);
  }

  if (temArquivo && arquivo) {
    if (arquivo.size > TAMANHO_MAXIMO) {
      throw new ErroNegocio("O arquivo excede o limite de 3,5 MB.");
    }
    const mime = normalizarMimeChat(arquivo.type, arquivo.name);
    if (!TIPOS_ANEXO_CHAT.has(mime)) {
      throw new ErroNegocio("Formato não suportado. Envie áudio (WEBM/OGG/MP4/MP3/WAV) ou print (PNG/JPG/WEBP).");
    }
    const nomeSeguro = (arquivo.name || (mime.startsWith("audio/") ? "audio.webm" : "print.png"))
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 80);
    const chave = `mensagens/${alvoEmpresaId}/${entidade}/${alvoEntidadeId}/${Date.now()}-${randomBytes(4).toString("hex")}-${nomeSeguro}`;
    anexoUrl = await salvarArquivo(chave, await arquivo.arrayBuffer(), mime);
    anexoNome = arquivo.name || nomeSeguro;
    anexoTipo = mime;
  }

  const resumoNotif = t
    ? t.length > 120
      ? `${t.slice(0, 117)}…`
      : t
    : anexoTipo?.startsWith("audio/")
      ? "🎤 Enviou uma mensagem de áudio"
      : "🖼️ Enviou um print / imagem";

  if (entidade === "ErroSistema") {
    const destinatarios = await prisma.usuario.findMany({
      where: {
        ativo: true,
        OR: [
          { superAdmin: true },
          { empresaId: alvoEmpresaId, perfis: { some: { perfil: "GESTOR" } } },
        ],
      },
      select: { id: true, empresaId: true, superAdmin: true },
    });

    return prisma.$transaction(async (tx) => {
      const m = await tx.mensagem.create({
        data: {
          empresaId: alvoEmpresaId,
          entidade: "ErroSistema",
          entidadeId: alvoEntidadeId,
          autorId: ctx.usuarioId,
          texto: t,
          anexoUrl,
          anexoNome,
          anexoTipo,
          statusErro: ctx.superAdmin ? null : "ABERTO",
        },
      });
      for (const u of destinatarios) {
        if (u.id === ctx.usuarioId) continue;
        await notificar(tx, {
          empresaId: u.empresaId,
          usuarioId: u.id,
          titulo: "🐛 Novo relato no Chat de Erros do Sistema",
          texto: resumoNotif,
          link: u.superAdmin ? "/super-admin/erros" : "/gestor",
        });
      }
      return m;
    });
  }

  const { usuarios, corretorId, correspondenteId, titulo } = await participantes(ctx, entidade, entidadeId);
  return prisma.$transaction(async (tx) => {
    const m = await tx.mensagem.create({
      data: {
        empresaId: ctx.empresaId,
        entidade,
        entidadeId,
        autorId: ctx.usuarioId,
        texto: t,
        anexoUrl,
        anexoNome,
        anexoTipo,
      },
    });
    for (const u of usuarios) {
      if (u.id === ctx.usuarioId) continue;
      // Rota do painel em que o destinatário enxerga o registro
      const perfil =
        u.id === corretorId
          ? "CORRETOR"
          : correspondenteId && u.correspondenteId === correspondenteId
            ? "CORRESPONDENTE"
            : u.perfis.some((p) => p.perfil === "GESTOR")
              ? "GESTOR"
              : "COORDENADOR";
      await notificar(tx, {
        empresaId: ctx.empresaId,
        usuarioId: u.id,
        titulo: `Mensagem no ${NOME[entidade]} de ${titulo}`,
        texto: resumoNotif,
        link: `${PAINEIS[perfil].rota}/${ROTA[entidade]}/${entidadeId}`,
      });
    }
    return m;
  });
}

export type StatusErroSistema = "ABERTO" | "EM_ANALISE" | "RESOLVIDO";

export type ChamadoErroSuperAdmin = {
  id: string;
  empresaId: string;
  empresaNome: string;
  autorId: string;
  autorNome: string;
  autorSuperAdmin: boolean;
  texto: string;
  anexoUrl: string | null;
  anexoNome: string | null;
  anexoTipo: string | null;
  statusErro: StatusErroSistema;
  criadoEm: string;
};

/** Lista todos os relatos do Chat de Erros de todas as empresas (exclusivo Super-Admin). */
export async function listarChamadosErroSuperAdmin(): Promise<ChamadoErroSuperAdmin[]> {
  const [msgs, empresas] = await Promise.all([
    prisma.mensagem.findMany({
      where: { entidade: "ErroSistema" },
      include: {
        autor: { select: { id: true, nome: true, superAdmin: true } },
      },
      orderBy: { criadoEm: "desc" },
      take: 200,
    }),
    prisma.empresa.findMany({ select: { id: true, nome: true } }),
  ]);
  const empMap = new Map(empresas.map((e) => [e.id, e.nome]));
  return msgs.map((m) => ({
    id: m.id,
    empresaId: m.empresaId,
    empresaNome: empMap.get(m.empresaId) ?? "Empresa",
    autorId: m.autor.id,
    autorNome: m.autor.nome,
    autorSuperAdmin: Boolean(m.autor.superAdmin),
    texto: m.texto,
    anexoUrl: m.anexoUrl ? `/api/mensagens/anexo/${m.id}` : null,
    anexoNome: m.anexoNome,
    anexoTipo: m.anexoTipo,
    statusErro: (m.statusErro === "EM_ANALISE" || m.statusErro === "RESOLVIDO" ? m.statusErro : "ABERTO"),
    criadoEm: m.criadoEm.toISOString(),
  }));
}

/** Atualiza o status de um relato de erro (Aberto / Em análise / Resolvido) e avisa quem reportou ao resolver. */
export async function atualizarStatusErroSuperAdmin(
  mensagemId: string,
  status: StatusErroSistema,
) {
  const m = await prisma.mensagem.findUnique({
    where: { id: mensagemId },
    select: { id: true, empresaId: true, autorId: true, entidade: true, texto: true },
  });
  if (!m || m.entidade !== "ErroSistema") throw new ErroNegocio("Relato de erro não encontrado.");

  await prisma.$transaction(async (tx) => {
    await tx.mensagem.update({ where: { id: mensagemId }, data: { statusErro: status } });
    if (status === "RESOLVIDO") {
      await notificar(tx, {
        empresaId: m.empresaId,
        usuarioId: m.autorId,
        titulo: "✅ Erro reportado foi resolvido!",
        texto: m.texto ? `Seu relato ("${m.texto.slice(0, 90)}") foi marcado como resolvido pelo suporte.` : "Seu relato no Chat de Erros foi marcado como resolvido!",
        link: "/gestor",
      });
    }
  });
}

/** Resposta direta do Super-Admin no Chat de Erros de uma empresa específica. */
export async function responderErroSuperAdmin(
  superAdminId: string,
  empresaId: string,
  destinatarioId: string,
  texto: string,
) {
  const limpo = texto.trim();
  if (!limpo) throw new ErroNegocio("Escreva uma resposta.");

  await prisma.$transaction(async (tx) => {
    await tx.mensagem.create({
      data: {
        empresaId,
        entidade: "ErroSistema",
        entidadeId: empresaId,
        autorId: superAdminId,
        texto: limpo,
        statusErro: "RESOLVIDO",
      },
    });
    if (destinatarioId && destinatarioId !== superAdminId) {
      await notificar(tx, {
        empresaId,
        usuarioId: destinatarioId,
        titulo: "💬 Resposta no Chat de Erros do Sistema",
        texto: limpo.slice(0, 140),
        link: "/gestor",
      });
    }
  });
}

/** Mensagens no formato usado pelo componente de chat. */
export async function mensagensParaChat(ctx: Contexto, entidade: EntidadeChat, entidadeId: string) {
  return (await listarMensagens(ctx, entidade, entidadeId)).map((m) => ({
    id: m.id,
    texto: m.texto,
    anexoUrl: m.anexoUrl ? `/api/mensagens/anexo/${m.id}` : null,
    anexoNome: m.anexoNome,
    anexoTipo: m.anexoTipo,
    autor: m.autor.nome,
    autorId: m.autor.id,
    perfil: m.autor.superAdmin
      ? "Super-Admin"
      : m.autor.perfis.some((p) => p.perfil === "CORRESPONDENTE")
        ? "Correspondente"
        : m.autor.perfis.some((p) => p.perfil === "GESTOR")
          ? "Gestor"
          : m.autor.perfis.some((p) => p.perfil === "COORDENADOR")
            ? "Coordenador"
            : m.autor.perfis.some((p) => p.perfil === "CONSORCIO")
              ? "Consórcio"
              : "Corretor",
    criadoEm: m.criadoEm.toISOString(),
  }));
}

export interface ConversaInbox {
  chave: string;
  entidade: EntidadeChat;
  entidadeId: string;
  cliente: string;
  contexto: string;
  situacaoNome: string;
  situacaoCor: string;
  correspondente: string | null;
  corretor: string | null;
  ultimaMensagem: string | null;
  ultimoAutor: string | null;
  ultimaDataIso: string;
  totalMensagens: number;
}

/** Lista unificada de conversas (Pré-cadastros, Repasses e Reservas) no escopo do usuário para a Central de Mensagens. */
export async function listarConversasInbox(ctx: Contexto): Promise<ConversaInbox[]> {
  const [preCadastros, repasses, reservas, mensagens] = await Promise.all([
    prisma.preCadastro.findMany({
      where: escopoPreCadastro(ctx),
      select: {
        id: true,
        atualizadoEm: true,
        pessoa: { select: { nome: true } },
        empreendimento: { select: { nome: true } },
        corretor: { select: { nome: true } },
        correspondente: { select: { razaoSocial: true } },
        situacao: { select: { nome: true, cor: true } },
      },
      orderBy: { atualizadoEm: "desc" },
      take: 40,
    }),
    prisma.repasse.findMany({
      where: escopoRepasse(ctx),
      select: {
        id: true,
        atualizadoEm: true,
        correspondente: { select: { razaoSocial: true } },
        situacao: { select: { nome: true, cor: true } },
        reserva: {
          select: {
            pessoa: { select: { nome: true } },
            corretor: { select: { nome: true } },
            unidade: {
              select: {
                numero: true,
                bloco: { select: { etapa: { select: { empreendimento: { select: { nome: true } } } } } },
              },
            },
          },
        },
      },
      orderBy: { atualizadoEm: "desc" },
      take: 40,
    }),
    prisma.reserva.findMany({
      where: escopoReserva(ctx),
      select: {
        id: true,
        atualizadoEm: true,
        pessoa: { select: { nome: true } },
        corretor: { select: { nome: true } },
        preCadastro: { select: { correspondente: { select: { razaoSocial: true } } } },
        situacao: { select: { nome: true, cor: true } },
        unidade: {
          select: {
            numero: true,
            bloco: { select: { etapa: { select: { empreendimento: { select: { nome: true } } } } } },
          },
        },
      },
      orderBy: { atualizadoEm: "desc" },
      take: 30,
    }),
    prisma.mensagem.findMany({
      where: { empresaId: ctx.empresaId },
      select: {
        entidade: true,
        entidadeId: true,
        texto: true,
        criadoEm: true,
        autor: { select: { nome: true } },
      },
      orderBy: { criadoEm: "desc" },
      take: 400,
    }),
  ]);

  const resumoPorChave = new Map<string, { texto: string; autor: string; data: Date; total: number }>();
  for (const m of mensagens) {
    const k = `${m.entidade}:${m.entidadeId}`;
    const cur = resumoPorChave.get(k);
    if (!cur) {
      resumoPorChave.set(k, { texto: m.texto, autor: m.autor.nome, data: m.criadoEm, total: 1 });
    } else {
      cur.total += 1;
    }
  }

  const conversas: ConversaInbox[] = [];

  for (const p of preCadastros) {
    const k = `PreCadastro:${p.id}`;
    const msg = resumoPorChave.get(k);
    conversas.push({
      chave: k,
      entidade: "PreCadastro",
      entidadeId: p.id,
      cliente: p.pessoa.nome,
      contexto: p.empreendimento.nome,
      situacaoNome: p.situacao.nome,
      situacaoCor: p.situacao.cor,
      correspondente: p.correspondente?.razaoSocial ?? null,
      corretor: p.corretor.nome,
      ultimaMensagem: msg?.texto ?? null,
      ultimoAutor: msg?.autor ?? null,
      ultimaDataIso: (msg?.data ?? p.atualizadoEm).toISOString(),
      totalMensagens: msg?.total ?? 0,
    });
  }

  for (const r of repasses) {
    const k = `Repasse:${r.id}`;
    const msg = resumoPorChave.get(k);
    const empNome = r.reserva.unidade.bloco.etapa.empreendimento.nome;
    conversas.push({
      chave: k,
      entidade: "Repasse",
      entidadeId: r.id,
      cliente: r.reserva.pessoa.nome,
      contexto: `${empNome} · Un. ${r.reserva.unidade.numero}`,
      situacaoNome: r.situacao.nome,
      situacaoCor: r.situacao.cor,
      correspondente: r.correspondente?.razaoSocial ?? null,
      corretor: r.reserva.corretor.nome,
      ultimaMensagem: msg?.texto ?? null,
      ultimoAutor: msg?.autor ?? null,
      ultimaDataIso: (msg?.data ?? r.atualizadoEm).toISOString(),
      totalMensagens: msg?.total ?? 0,
    });
  }

  for (const r of reservas) {
    const k = `Reserva:${r.id}`;
    const msg = resumoPorChave.get(k);
    const empNome = r.unidade.bloco.etapa.empreendimento.nome;
    conversas.push({
      chave: k,
      entidade: "Reserva",
      entidadeId: r.id,
      cliente: r.pessoa.nome,
      contexto: `${empNome} · Un. ${r.unidade.numero}`,
      situacaoNome: r.situacao.nome,
      situacaoCor: r.situacao.cor,
      correspondente: r.preCadastro?.correspondente?.razaoSocial ?? null,
      corretor: r.corretor.nome,
      ultimaMensagem: msg?.texto ?? null,
      ultimoAutor: msg?.autor ?? null,
      ultimaDataIso: (msg?.data ?? r.atualizadoEm).toISOString(),
      totalMensagens: msg?.total ?? 0,
    });
  }

  conversas.sort((a, b) => {
    // Conversas com mensagens recentes aparecem primeiro
    if ((b.totalMensagens > 0) !== (a.totalMensagens > 0)) {
      return b.totalMensagens > 0 ? 1 : -1;
    }
    return b.ultimaDataIso.localeCompare(a.ultimaDataIso);
  });

  return conversas;
}
