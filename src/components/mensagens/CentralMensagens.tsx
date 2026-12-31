"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, ExternalLink, Loader2, Lock, MessageSquare, RefreshCw, Search, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  enviarMensagemAction,
  listarMensagensPaginadasAction,
  type MensagemChat,
} from "@/app/actions/mensagens";
import { executarAcaoSegura } from "@/lib/acao-segura";
import type { ContatoChatDireto, ConversaInbox, EntidadeChat } from "@/modules/mensagens/mensagens.service";
import { Chat } from "@/components/shared/Chat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ROTULO_ENTIDADE: Record<EntidadeChat, string> = {
  Direto: "Chat Direto",
  PreCadastro: "Pré-cadastro",
  Repasse: "Repasse",
  Reserva: "Reserva",
  ErroSistema: "Erros do Sistema",
};

const ROTA_ENTIDADE: Record<EntidadeChat, string> = {
  Direto: "mensagens",
  PreCadastro: "pre-cadastros",
  Repasse: "repasses",
  Reserva: "reservas",
  ErroSistema: "mensagens",
};

const RESPOSTAS_RAPIDAS = [
  "Documentação conferida e aprovada ✅",
  "Falta comprovante de renda atualizado 📄",
  "Crédito aprovado! Pode seguir para reserva 🎉",
  "Qual a previsão de retorno do banco?",
  "Contrato assinado, seguindo para registro ✍️",
];

const RESPOSTAS_RAPIDAS_DIRETO = [
  "Oi! Pode falar um minutinho agora?",
  "Como está o andamento das suas pastas hoje?",
  "Preciso alinhar um atendimento contigo 👍",
  "Consegue me enviar a documentação pendente?",
  "Excelente trabalho! Parabéns pelo resultado 🎉",
];

function contatoParaConversa(c: ContatoChatDireto): ConversaInbox {
  return {
    chave: c.chave,
    entidade: "Direto",
    entidadeId: c.entidadeId,
    cliente: c.nome,
    contexto: c.imobiliariaNome ? `Chat direto · ${c.imobiliariaNome}` : "Chat direto com a equipe",
    situacaoNome: c.perfilLabel,
    situacaoCor: c.perfilCor,
    correspondente: null,
    corretor: c.perfilLabel === "Corretor" ? c.nome : null,
    ultimaMensagem: null,
    ultimoAutor: null,
    ultimaDataIso: new Date().toISOString(),
    totalMensagens: 0,
  };
}

function formatarHoraCurta(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function CentralMensagens({
  perfil,
  base,
  usuarioId,
  conversas: iniciais,
  contatosDiretos = [],
  chatInicial = null,
}: {
  perfil: Perfil;
  base: string;
  usuarioId: string;
  conversas: ConversaInbox[];
  contatosDiretos?: ContatoChatDireto[];
  chatInicial?: string | null;
}) {
  const [conversas, setConversas] = useState<ConversaInbox[]>(() => {
    if (!chatInicial) return iniciais;
    if (iniciais.some((c) => c.chave === chatInicial)) return iniciais;
    const contato = contatosDiretos.find((ct) => ct.chave === chatInicial);
    return contato ? [contatoParaConversa(contato), ...iniciais] : iniciais;
  });
  const [busca, setBusca] = useState("");
  const [buscaContato, setBuscaContato] = useState("");
  const [seletorDiretoAberto, setSeletorDiretoAberto] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<"TODOS" | EntidadeChat>(() =>
    chatInicial?.startsWith("Direto:") ? "Direto" : "TODOS",
  );
  const [selecionadaChave, setSelecionadaChave] = useState<string | null>(() => {
    if (chatInicial) {
      if (iniciais.some((c) => c.chave === chatInicial) || contatosDiretos.some((ct) => ct.chave === chatInicial)) {
        return chatInicial;
      }
    }
    return iniciais[0]?.chave ?? null;
  });
  // VIS-25: no mobile (< lg), mostra 1 painel por vez (lista OU conversa ativa)
  const [mostrarChatMobile, setMostrarChatMobile] = useState<boolean>(Boolean(chatInicial));
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [chaveMensagens, setChaveMensagens] = useState<string | null>(null);
  const [temMaisAntigas, setTemMaisAntigas] = useState(false);
  const [carregandoAntigas, setCarregandoAntigas] = useState(false);
  const [texto, setTexto] = useState("");
  const [carregandoChat, setCarregandoChat] = useState(false);
  const [enviando, startTransition] = useTransition();
  const fimRef = useRef<HTMLDivElement>(null);
  const reqIdRef = useRef(0);

  // 7.3B: nunca exibir mensagens de uma conversa anterior enquanto a nova carrega
  const mensagensExibidas = chaveMensagens === selecionadaChave ? mensagens : [];
  const temMaisExibido = chaveMensagens === selecionadaChave && temMaisAntigas;

  const selecionada = useMemo(
    () => conversas.find((c) => c.chave === selecionadaChave) ?? null,
    [conversas, selecionadaChave],
  );

  const abrirConversaDireta = useCallback((contato: ContatoChatDireto) => {
    setConversas((prev) => {
      if (prev.some((c) => c.chave === contato.chave)) return prev;
      return [contatoParaConversa(contato), ...prev];
    });
    setSelecionadaChave(contato.chave);
    setSeletorDiretoAberto(false);
    setBuscaContato("");
    setFiltroTipo((atual) => (atual === "TODOS" || atual === "Direto" ? atual : "Direto"));
  }, []);

  const contatosFiltrados = useMemo(() => {
    const q = buscaContato.trim().toLowerCase();
    if (!q) return contatosDiretos;
    return contatosDiretos.filter(
      (c) =>
        c.nome.toLowerCase().includes(q) ||
        c.perfilLabel.toLowerCase().includes(q) ||
        (c.imobiliariaNome ?? "").toLowerCase().includes(q),
    );
  }, [contatosDiretos, buscaContato]);

  const contatosSemConversa = useMemo(() => {
    const chavesAtivas = new Set(conversas.map((c) => c.chave));
    const q = busca.trim().toLowerCase();
    return contatosDiretos.filter((c) => {
      if (chavesAtivas.has(c.chave)) return false;
      if (!q) return true;
      return (
        c.nome.toLowerCase().includes(q) ||
        c.perfilLabel.toLowerCase().includes(q) ||
        (c.imobiliariaNome ?? "").toLowerCase().includes(q)
      );
    });
  }, [contatosDiretos, conversas, busca]);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return conversas.filter((c) => {
      if (filtroTipo !== "TODOS" && c.entidade !== filtroTipo) return false;
      if (!q) return true;
      return (
        c.cliente.toLowerCase().includes(q) ||
        c.contexto.toLowerCase().includes(q) ||
        (c.correspondente ?? "").toLowerCase().includes(q) ||
        (c.corretor ?? "").toLowerCase().includes(q)
      );
    });
  }, [conversas, busca, filtroTipo]);

  const carregarMensagens = useCallback(
    async (conv: ConversaInbox) => {
      const reqId = ++reqIdRef.current;
      setCarregandoChat(true);
      const res = await executarAcaoSegura(() =>
        listarMensagensPaginadasAction(perfil, conv.entidade, conv.entidadeId),
      );
      if (reqId !== reqIdRef.current) return;
      setCarregandoChat(false);
      if (res.ok) {
        setChaveMensagens(conv.chave);
        setMensagens(res.data.mensagens);
        setTemMaisAntigas(res.data.temMais);
      } else {
        toast.error(res.erro);
      }
    },
    [perfil],
  );

  const carregarAnteriores = useCallback(async () => {
    if (!selecionada || carregandoAntigas || !temMaisAntigas || mensagens.length === 0) return;
    const maisAntiga = mensagens[0];
    if (!maisAntiga) return;
    const reqId = reqIdRef.current;
    setCarregandoAntigas(true);
    const res = await executarAcaoSegura(() =>
      listarMensagensPaginadasAction(perfil, selecionada.entidade, selecionada.entidadeId, {
        antesDe: maisAntiga.criadoEm,
      }),
    );
    if (reqId !== reqIdRef.current) return;
    setCarregandoAntigas(false);
    if (!res.ok) {
      toast.error(res.erro);
      return;
    }
    setTemMaisAntigas(res.data.temMais);
    setMensagens((prev) => {
      const existentes = new Set(prev.map((m) => m.id));
      const novas = res.data.mensagens.filter((m) => !existentes.has(m.id));
      return [...novas, ...prev];
    });
  }, [perfil, selecionada, carregandoAntigas, temMaisAntigas, mensagens]);

  useEffect(() => {
    const reqId = ++reqIdRef.current;
    if (!selecionada) return;
    let ativo = true;
    const conv = selecionada;
    (async () => {
      setCarregandoChat(true);
      const res = await executarAcaoSegura(() =>
        listarMensagensPaginadasAction(perfil, conv.entidade, conv.entidadeId),
      );
      if (!ativo || reqId !== reqIdRef.current) return;
      setCarregandoChat(false);
      if (res.ok) {
        setChaveMensagens(conv.chave);
        setMensagens(res.data.mensagens);
        setTemMaisAntigas(res.data.temMais);
      } else {
        toast.error(res.erro);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [perfil, selecionada]);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens]);

  function enviar(conteudo?: string) {
    if (!selecionada) return;
    const msg = (conteudo ?? texto).trim();
    if (!msg) return;
    const convAtual = selecionada;
    const reqId = reqIdRef.current;
    startTransition(async () => {
      const res = await executarAcaoSegura(() =>
        enviarMensagemAction(perfil, convAtual.entidade, convAtual.entidadeId, msg),
      );
      if (!res.ok) {
        toast.error(res.erro);
        return;
      }
      setTexto("");
      const atualizadas = await executarAcaoSegura(() =>
        listarMensagensPaginadasAction(perfil, convAtual.entidade, convAtual.entidadeId),
      );
      if (reqId !== reqIdRef.current) return;
      if (atualizadas.ok) {
        setChaveMensagens(convAtual.chave);
        setMensagens(atualizadas.data.mensagens);
        setTemMaisAntigas(atualizadas.data.temMais);
        const ultima = atualizadas.data.mensagens[atualizadas.data.mensagens.length - 1];
        if (ultima) {
          setConversas((prev) =>
            prev.map((c) =>
              c.chave === convAtual.chave
                ? {
                    ...c,
                    ultimaMensagem: ultima.texto,
                    ultimoAutor: ultima.autor,
                    ultimaDataIso: ultima.criadoEm,
                    totalMensagens: Math.max(c.totalMensagens + 1, atualizadas.data.mensagens.length),
                  }
                : c,
            ),
          );
        }
      }
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <MessageSquare className="size-6 text-primary" />
            Central de Mensagens
          </h1>
          <p className="text-sm text-muted-foreground">
            Converse direto entre Gestor, Coordenador, Corretor e Correspondente (CCA) em um só lugar — com notificação instantânea.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {contatosDiretos.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant={seletorDiretoAberto ? "secondary" : "default"}
              className="gap-1.5 text-xs"
              onClick={() => setSeletorDiretoAberto((v) => !v)}
            >
              <UserPlus className="size-3.5" />
              {perfil === "CORRETOR" ? "Falar com a equipe" : "Falar com corretor / equipe"}
            </Button>
          )}
          <Badge variant="secondary" className="text-xs">
            {conversas.length} conversa(s)
          </Badge>
        </div>
      </div>

      {seletorDiretoAberto && (
        <div className="grid gap-3 rounded-xl border border-primary/30 bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Users className="size-4 text-primary" /> Iniciar conversa direta (privada 1-para-1)
              </p>
              <p className="text-xs text-muted-foreground">
                Converse direto sem precisar abrir ficha de cliente — com texto, áudio, prints e notificação instantânea.
              </p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7"
              onClick={() => setSeletorDiretoAberto(false)}
            >
              <X className="size-4" />
            </Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              value={buscaContato}
              onChange={(e) => setBuscaContato(e.target.value)}
              placeholder="Buscar corretor, gestor, correspondente ou imobiliária…"
              className="pl-8 text-xs"
              autoFocus
            />
          </div>
          {contatosFiltrados.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">Nenhum membro da equipe encontrado.</p>
          ) : (
            <div className="grid max-h-56 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {contatosFiltrados.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => abrirConversaDireta(ct)}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-left transition-colors hover:border-primary hover:bg-primary/5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{ct.nome}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {ct.imobiliariaNome ? ct.imobiliariaNome : "Equipe interna"}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
                    style={{ backgroundColor: ct.perfilCor }}
                  >
                    {ct.perfilLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid min-h-[70vh] overflow-hidden rounded-xl border bg-card shadow-xs lg:grid-cols-[340px_1fr]">
        {/* Coluna esquerda: lista de conversas */}
        <aside className={`${mostrarChatMobile ? "hidden lg:flex" : "flex"} flex-col border-b lg:border-r lg:border-b-0`}>
          <div className="grid gap-2 border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar corretor, cliente, obra ou CCA…"
                className="pl-8 text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(["TODOS", "Direto", "PreCadastro", "Repasse", "Reserva"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFiltroTipo(t)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    filtroTipo === t
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "TODOS" ? "Todos" : t === "Direto" ? "Direto (Equipe)" : ROTULO_ENTIDADE[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y" style={{ maxHeight: "62vh" }}>
            {filtradas.length === 0 && !(filtroTipo === "Direto" && contatosSemConversa.length > 0) ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                Nenhuma conversa encontrada neste filtro.
              </p>
            ) : (
              <>
                {filtradas.map((c) => {
                  const ativa = c.chave === selecionadaChave;
                  return (
                    <button
                      key={c.chave}
                      type="button"
                      onClick={() => {
                        setSelecionadaChave(c.chave);
                        setMostrarChatMobile(true);
                      }}
                      className={`flex w-full flex-col gap-1 p-3 text-left transition-colors hover:bg-muted/50 ${
                        ativa ? "bg-primary/10 border-l-2 border-l-primary" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{c.cliente}</span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatarHoraCurta(c.ultimaDataIso)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                          {ROTULO_ENTIDADE[c.entidade]}
                        </Badge>
                        <span
                          className="rounded px-1.5 py-0 font-medium text-white"
                          style={{ backgroundColor: c.situacaoCor }}
                        >
                          {c.situacaoNome}
                        </span>
                        {c.totalMensagens > 0 && (
                          <span className="ml-auto rounded-full bg-primary/15 px-1.5 font-semibold text-primary">
                            {c.totalMensagens}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {c.ultimaMensagem
                          ? `${c.ultimoAutor?.split(" ")[0]}: ${c.ultimaMensagem}`
                          : `${c.contexto}${c.correspondente ? ` · ${c.correspondente}` : ""}`}
                      </p>
                    </button>
                  );
                })}
                {filtroTipo === "Direto" && contatosSemConversa.length > 0 && (
                  <div className="p-2.5">
                    <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Iniciar nova conversa direta
                    </p>
                    <div className="grid gap-1">
                      {contatosSemConversa.map((ct) => (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() => {
                            abrirConversaDireta(ct);
                            setMostrarChatMobile(true);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted/70"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{ct.nome}</p>
                            {ct.imobiliariaNome && (
                              <p className="truncate text-[10px] text-muted-foreground">{ct.imobiliariaNome}</p>
                            )}
                          </div>
                          <span
                            className="shrink-0 rounded px-1.5 py-0 text-[10px] font-medium text-white"
                            style={{ backgroundColor: ct.perfilCor }}
                          >
                            {ct.perfilLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Coluna direita: chat ativo */}
        <section className={`${mostrarChatMobile ? "flex" : "hidden lg:flex"} flex-col`}>
          {!selecionada ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted-foreground">
              <MessageSquare className="mb-3 size-10 opacity-30" />
              <p className="text-sm font-medium">Selecione uma conversa à esquerda para começar</p>
              <p className="mt-1 text-xs">
                Todas as conversas de Pré-cadastros, Repasses e Reservas aparecem aqui em um só lugar.
              </p>
            </div>
          ) : (
            <>
              {/* Topo do chat */}
              <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 gap-1 px-2 text-xs lg:hidden"
                      onClick={() => setMostrarChatMobile(false)}
                    >
                      <ArrowLeft className="size-3.5" /> Conversas
                    </Button>
                    <h2 className="truncate text-sm font-bold">{selecionada.cliente}</h2>
                    <Badge variant="secondary" className="gap-1 text-[10px]">
                      {selecionada.entidade === "Direto" && <Lock className="size-2.5" />}
                      {ROTULO_ENTIDADE[selecionada.entidade]}
                    </Badge>
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
                      style={{ backgroundColor: selecionada.situacaoCor }}
                    >
                      {selecionada.situacaoNome}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {selecionada.contexto}
                    {selecionada.entidade !== "Direto" && selecionada.correspondente
                      ? ` · CCA: ${selecionada.correspondente}`
                      : ""}
                    {selecionada.entidade !== "Direto" && selecionada.corretor
                      ? ` · Corretor: ${selecionada.corretor}`
                      : ""}
                    {selecionada.entidade === "Direto" ? " · Conversa privada 1-para-1" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    title="Atualizar mensagens"
                    onClick={() => carregarMensagens(selecionada)}
                  >
                    <RefreshCw className={`size-4 ${carregandoChat ? "animate-spin" : ""}`} />
                  </Button>
                  {selecionada.entidade !== "Direto" && (
                    <Button asChild size="sm" variant="outline" className="h-8 gap-1 text-xs">
                      <Link href={`${base}/${ROTA_ENTIDADE[selecionada.entidade]}/${selecionada.entidadeId}`}>
                        Abrir ficha <ExternalLink className="size-3.5" />
                      </Link>
                    </Button>
                  )}
                </div>
              </header>

              {/* Mensagens (com suporte a áudio e texto) */}
              <div className="grid gap-3 p-4">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {(selecionada.entidade === "Direto" ? RESPOSTAS_RAPIDAS_DIRETO : RESPOSTAS_RAPIDAS).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={enviando}
                      onClick={() => enviar(r)}
                      className="shrink-0 rounded-full border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
                    >
                      {r}
                    </button>
                  ))}
                </div>
                {temMaisExibido && !carregandoChat && (
                  <div className="flex justify-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={carregandoAntigas}
                      onClick={() => void carregarAnteriores()}
                    >
                      {carregandoAntigas ? (
                        <>
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" /> Carregando anteriores…
                        </>
                      ) : (
                        "Carregar mensagens anteriores"
                      )}
                    </Button>
                  </div>
                )}
                {(carregandoChat || chaveMensagens !== selecionada.chave) && mensagensExibidas.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Carregando conversa…
                  </div>
                ) : (
                  <Chat
                    key={selecionada.chave}
                    perfil={perfil}
                    entidade={selecionada.entidade}
                    id={selecionada.entidadeId}
                    usuarioId={usuarioId}
                    iniciais={mensagensExibidas}
                    permitirImagem
                    placeholder={
                      selecionada.entidade === "Direto"
                        ? `Enviar mensagem direta para ${selecionada.cliente}…`
                        : undefined
                    }
                    textoVazio={
                      selecionada.entidade === "Direto"
                        ? `Nenhuma mensagem ainda com ${selecionada.cliente}. Envie um texto, áudio ou imagem para começar.`
                        : undefined
                    }
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
