"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderKanban,
  Home,
  Kanban,
  Lightbulb,
  ListChecks,
  Maximize2,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { PAINEIS } from "@/lib/paineis";
import {
  chaveStorageTour,
  EVENTO_ABRIR_TOUR,
  obterPassosTour,
  type IconeTour,
} from "@/lib/tour-sistema";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function IconePasso({ icone, className }: { icone: IconeTour; className?: string }) {
  switch (icone) {
    case "sparkles":
      return <Sparkles className={className} />;
    case "home":
      return <Home className={className} />;
    case "kanban":
      return <Kanban className={className} />;
    case "folder":
      return <FolderKanban className={className} />;
    case "building":
      return <Building2 className={className} />;
    case "calendar":
      return <CalendarDays className={className} />;
    case "chart":
      return <BarChart3 className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    case "calculator":
      return <Calculator className={className} />;
    case "search":
      return <Search className={className} />;
    case "bell":
      return <Bell className={className} />;
    case "message":
      return <MessageSquare className={className} />;
    case "settings":
      return <Settings className={className} />;
    case "users":
      return <Users className={className} />;
    case "trophy":
      return <Trophy className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
    case "compass":
    default:
      return <Compass className={className} />;
  }
}

export function TourSistema({
  usuarioId,
  nomeUsuario,
  perfil,
  modulosDesativados,
}: {
  usuarioId: string;
  nomeUsuario: string;
  perfil: Perfil;
  modulosDesativados: string[];
}) {
  const router = useRouter();
  const passos = useMemo(() => obterPassosTour(perfil, modulosDesativados), [perfil, modulosDesativados]);
  const chaveStorage = useMemo(() => chaveStorageTour(usuarioId, perfil), [usuarioId, perfil]);

  const [aberto, setAberto] = useState(false);
  const [modo, setModo] = useState<"modal" | "flutuante">("modal");
  const [indice, setIndice] = useState(0);
  const [mostrandoMapa, setMostrandoMapa] = useState(false);

  const passoSeguro = passos[Math.min(indice, Math.max(0, passos.length - 1))];
  const ehPrimeiro = indice === 0;
  const ehUltimo = indice >= passos.length - 1;
  const progressoPct = passos.length > 0 ? Math.round(((indice + 1) / passos.length) * 100) : 0;

  const marcarComoVisto = useCallback(() => {
    try {
      window.localStorage.setItem(chaveStorage, "1");
    } catch {
      // ignora erro de storage (ex.: navegação privada restritiva)
    }
  }, [chaveStorage]);

  const abrirTour = useCallback(() => {
    setIndice(0);
    setMostrandoMapa(false);
    setModo("modal");
    setAberto(true);
  }, []);

  const fecharTour = useCallback(
    (concluido: boolean) => {
      marcarComoVisto();
      setAberto(false);
      setMostrandoMapa(false);
      setModo("modal");
      if (concluido) {
        toast.success("Tour concluído! Clique em 'Tour' no topo sempre que quiser rever.");
      }
    },
    [marcarComoVisto],
  );

  // Auto-abertura no 1º acesso do usuário neste painel (agendado via timeout para evitar setState síncrono).
  useEffect(() => {
    if (passos.length === 0) return;
    const timer = window.setTimeout(() => {
      try {
        if (!window.localStorage.getItem(chaveStorage)) {
          setIndice(0);
          setMostrandoMapa(false);
          setModo("modal");
          setAberto(true);
        }
      } catch {
        // ignora erro de storage
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [chaveStorage, passos.length]);

  // Escuta abertura disparada pelo Menu do Usuário ou pelo popover de Ajuda (?).
  useEffect(() => {
    const aoAbrir = () => abrirTour();
    window.addEventListener(EVENTO_ABRIR_TOUR, aoAbrir);
    return () => window.removeEventListener(EVENTO_ABRIR_TOUR, aoAbrir);
  }, [abrirTour]);

  // Destaca visualmente elementos da barra superior quando o passo aponta para alvoTour.
  useEffect(() => {
    if (!aberto || !passoSeguro?.alvoTour) return;
    const el = document.querySelector(`[data-tour="${passoSeguro.alvoTour}"]`) as HTMLElement | null;
    if (!el) return;
    const classes = ["ring-2", "ring-primary", "ring-offset-2", "rounded-md", "transition-shadow"];
    el.classList.add(...classes);
    return () => {
      el.classList.remove(...classes);
    };
  }, [aberto, passoSeguro?.alvoTour]);

  // Atalhos de teclado durante o tour.
  useEffect(() => {
    if (!aberto) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        fecharTour(false);
      } else if (e.key === "ArrowRight" && !mostrandoMapa) {
        if (indice < passos.length - 1) setIndice((v) => v + 1);
      } else if (e.key === "ArrowLeft" && !mostrandoMapa) {
        if (indice > 0) setIndice((v) => v - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aberto, fecharTour, indice, mostrandoMapa, passos.length]);

  function irParaTelaGuiada() {
    if (!passoSeguro?.rota) return;
    router.push(passoSeguro.rota);
    setMostrandoMapa(false);
    setModo("flutuante");
  }

  if (passos.length === 0 || !passoSeguro) return null;

  const primeiroNome = nomeUsuario.split(" ")[0];

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={abrirTour}
        title="Tour guiado pelo sistema — conheça cada tela e funcionalidade"
        aria-label="Tour pelo sistema"
        className="h-9 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
      >
        <Compass className="size-4 text-primary" />
        <span className="hidden text-xs font-medium lg:inline">Tour</span>
      </Button>

      {/* Modo Modal completo (abertura automática no 1º acesso e clique no botão Tour) */}
      <Dialog
        open={aberto && modo === "modal"}
        onOpenChange={(open) => {
          if (!open) fecharTour(false);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-[11px]">
                  Painel {PAINEIS[perfil].nome}
                </Badge>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {mostrandoMapa ? `${passos.length} telas no mapa` : `Passo ${indice + 1} de ${passos.length}`}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setMostrandoMapa((v) => !v)}
              >
                <ListChecks className="mr-1 size-3.5" />
                {mostrandoMapa ? "Voltar ao passo" : "Ver mapa de telas"}
              </Button>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressoPct}%` }} />
            </div>
            <DialogTitle className="sr-only">
              Tour pelo sistema · {PAINEIS[perfil].nome}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Guia interativo das telas e funcionalidades disponíveis no seu painel.
            </DialogDescription>
          </DialogHeader>

          {mostrandoMapa ? (
            <div className="grid gap-2 py-1 sm:grid-cols-2">
              {passos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setIndice(idx);
                    setMostrandoMapa(false);
                  }}
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors hover:border-primary/50",
                    idx === indice ? "border-primary bg-primary/5" : "bg-card",
                  )}
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <IconePasso icone={p.icone} className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {idx + 1}. {p.categoria}
                    </p>
                    <p className="truncate text-xs font-semibold">{p.titulo}</p>
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">{p.subtitulo}</p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 py-1">
              <div className="flex items-start gap-3.5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <IconePasso icone={passoSeguro.icone} className="size-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                    {passoSeguro.categoria}
                    {ehPrimeiro ? ` · Olá, ${primeiroNome}!` : ""}
                  </p>
                  <h3 className="text-lg font-semibold leading-tight">{passoSeguro.titulo}</h3>
                  <p className="text-sm text-muted-foreground">{passoSeguro.subtitulo}</p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-foreground/90">{passoSeguro.descricao}</p>

              <div className="rounded-xl border bg-muted/30 p-3.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  O que você faz aqui
                </p>
                <ul className="grid gap-1.5">
                  {passoSeguro.oqueFazer.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs leading-snug">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/[0.06] p-3 text-xs leading-snug">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <strong className="font-semibold text-foreground">Dica prática: </strong>
                  <span className="text-foreground/90">{passoSeguro.dicaPro}</span>
                </div>
              </div>

              {passoSeguro.rota && (
                <div>
                  <Button type="button" variant="outline" size="sm" onClick={irParaTelaGuiada} className="gap-1.5">
                    <ExternalLink className="size-3.5" /> Abrir esta tela no modo guiado
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <Button type="button" variant="ghost" size="sm" onClick={() => fecharTour(false)} className="text-muted-foreground">
              Pular tour
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={ehPrimeiro || mostrandoMapa}
                onClick={() => setIndice((v) => Math.max(0, v - 1))}
              >
                <ArrowLeft className="mr-1 size-3.5" /> Anterior
              </Button>
              {ehUltimo ? (
                <Button type="button" size="sm" onClick={() => fecharTour(true)}>
                  Concluir tour <CheckCircle2 className="ml-1 size-3.5" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (mostrandoMapa) setMostrandoMapa(false);
                    else setIndice((v) => Math.min(passos.length - 1, v + 1));
                  }}
                >
                  {mostrandoMapa ? "Continuar passo" : "Próximo"} <ArrowRight className="ml-1 size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modo Flutuante compacto (permite explorar a tela real por trás enquanto avança o tour) */}
      {aberto && modo === "flutuante" && (
        <aside
          role="dialog"
          aria-label="Tour guiado em modo compacto"
          className="no-print fixed right-4 bottom-20 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-primary/40 bg-background p-4 shadow-2xl md:bottom-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <IconePasso icone={passoSeguro.icone} className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                  Passo {indice + 1}/{passos.length} · {passoSeguro.categoria}
                </p>
                <p className="truncate text-sm font-semibold leading-tight">{passoSeguro.titulo}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                title="Expandir guia"
                aria-label="Expandir tour"
                onClick={() => setModo("modal")}
              >
                <Maximize2 className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                title="Fechar tour"
                aria-label="Fechar tour"
                onClick={() => fecharTour(false)}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          </div>

          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressoPct}%` }} />
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{passoSeguro.descricao}</p>

          <p className="mt-2 rounded-lg bg-primary/[0.06] px-2.5 py-1.5 text-[11px] leading-snug text-foreground">
            <strong>Dica:</strong> {passoSeguro.dicaPro}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {passoSeguro.rota ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() => router.push(passoSeguro.rota!)}
              >
                <ExternalLink className="mr-1 size-3" /> Ir para tela
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-7"
                disabled={ehPrimeiro}
                aria-label="Passo anterior"
                onClick={() => setIndice((v) => Math.max(0, v - 1))}
              >
                <ArrowLeft className="size-3.5" />
              </Button>
              {ehUltimo ? (
                <Button type="button" size="sm" className="h-7 px-2.5 text-xs" onClick={() => fecharTour(true)}>
                  Concluir
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    const prox = passos[indice + 1];
                    setIndice((v) => Math.min(passos.length - 1, v + 1));
                    if (prox?.rota) router.push(prox.rota);
                  }}
                >
                  Próximo <ArrowRight className="ml-1 size-3" />
                </Button>
              )}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
