"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Bell, Loader2, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { carregarNotificacoesAction, marcarNotificacaoLidaAction, marcarNotificacoesLidasAction } from "@/app/actions/shell";
import { formatarDataHora } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Item = { id: string; titulo: string; texto: string; link: string | null; lida: boolean; criadoEm: string };

// Etapa 9.1: consulta de notificações entre 45s e 60s, sempre pausada com a aba oculta
const INTERVALO_POLLING_MS = 50_000;
const CHAVE_SOM = "ntcrm_som_notificacoes";

let audioCtxCompartilhado: AudioContext | null = null;

function obterAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtxCompartilhado) audioCtxCompartilhado = new Ctx();
  if (audioCtxCompartilhado.state === "suspended") {
    audioCtxCompartilhado.resume().catch(() => {});
  }
  return audioCtxCompartilhado;
}

/** Toca um toque suave de dois tons (Web Audio API, sem depender de arquivo externo). */
function tocarSomNotificacao() {
  try {
    const ctx = obterAudioCtx();
    if (!ctx) return;
    const agora = ctx.currentTime;

    const notas = [
      { freq: 880, inicio: 0, duracao: 0.14 },
      { freq: 1174.66, inicio: 0.1, duracao: 0.22 },
    ];
    for (const n of notas) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, agora + n.inicio);
      gain.gain.setValueAtTime(0.0001, agora + n.inicio);
      gain.gain.exponentialRampToValueAtTime(0.18, agora + n.inicio + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, agora + n.inicio + n.duracao);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(agora + n.inicio);
      osc.stop(agora + n.inicio + n.duracao + 0.02);
    }
  } catch {
    // ignora se o navegador bloquear áudio antes da primeira interação
  }
}

export function SinoNotificacoes({ perfil, naoLidas: naoLidasInicial }: { perfil: Perfil; naoLidas: number }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [carregando, setCarregando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [naoLidas, setNaoLidas] = useState(naoLidasInicial);
  const [itens, setItens] = useState<Item[] | null>(null);
  const [soNaoLidas, setSoNaoLidas] = useState(false);
  const [somAtivo, setSomAtivo] = useState(true);
  const somAtivoRef = useRef(true);
  const vistosRef = useRef<Set<string> | null>(null);

  // Carrega preferência de som e desbloqueia AudioContext na 1ª interação do usuário
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      try {
        const salvo = localStorage.getItem(CHAVE_SOM);
        if (salvo === "0") {
          setSomAtivo(false);
          somAtivoRef.current = false;
        }
      } catch {
        // ignora erro de storage
      }
    });
    const desbloquear = () => {
      obterAudioCtx();
    };
    window.addEventListener("pointerdown", desbloquear, { once: true, passive: true });
    window.addEventListener("keydown", desbloquear, { once: true, passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", desbloquear);
      window.removeEventListener("keydown", desbloquear);
    };
  }, []);

  function alternarSom() {
    const proximo = !somAtivo;
    setSomAtivo(proximo);
    somAtivoRef.current = proximo;
    try {
      localStorage.setItem(CHAVE_SOM, proximo ? "1" : "0");
    } catch {
      // ignora erro de storage
    }
    if (proximo) tocarSomNotificacao();
  }

  const marcarUmaComoLida = useCallback(
    (n: Item) => {
      if (n.lida) return;
      setNaoLidas((prev) => Math.max(0, prev - 1));
      setItens((prev) => (prev ? prev.map((i) => (i.id === n.id ? { ...i, lida: true } : i)) : prev));
      void marcarNotificacaoLidaAction(perfil, n.id);
    },
    [perfil],
  );

  // Polling leve para disparar pop-up automático sempre que chegar uma nova notificação
  useEffect(() => {
    let cancelado = false;
    let emAndamento = false;
    let timerId: number | null = null;

    function agendarProximo() {
      if (cancelado) return;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => void verificarNovas(false), INTERVALO_POLLING_MS);
    }

    async function verificarNovas(inicial: boolean) {
      if (cancelado || emAndamento) return;
      if (document.visibilityState !== "visible") {
        agendarProximo();
        return;
      }
      emAndamento = true;
      try {
        const res = await fetch("/api/notificacoes/recentes", { cache: "no-store" });
        if (res.status === 401) {
          cancelado = true;
          if (timerId !== null) window.clearTimeout(timerId);
          return;
        }
        if (!res.ok || cancelado) return;
        const data = (await res.json()) as { naoLidas: number; recentes: Item[] };
        setNaoLidas(data.naoLidas);

        if (inicial || vistosRef.current === null) {
          vistosRef.current = new Set(data.recentes.map((n) => n.id));
          return;
        }

        const novas = data.recentes.filter((n) => !vistosRef.current!.has(n.id));
        if (novas.length > 0 && somAtivoRef.current) {
          tocarSomNotificacao();
        }
        for (const n of novas) {
          vistosRef.current.add(n.id);
          toast(n.titulo, {
            description: n.texto,
            duration: 8000,
            action: n.link
              ? {
                  label: "Abrir",
                  onClick: () => {
                    marcarUmaComoLida(n);
                    router.push(n.link!);
                  },
                }
              : undefined,
          });
        }
        if (novas.length > 0) {
          setItens((prev) => (prev ? [...novas, ...prev.filter((p) => !novas.some((x) => x.id === p.id))] : prev));
        }
      } catch {
        // silencia erros transitórios de rede
      } finally {
        emAndamento = false;
        agendarProximo();
      }
    }

    void verificarNovas(true);
    const aoFocar = () => {
      if (document.visibilityState === "visible") {
        if (timerId !== null) window.clearTimeout(timerId);
        void verificarNovas(false);
      }
    };
    document.addEventListener("visibilitychange", aoFocar);

    return () => {
      cancelado = true;
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", aoFocar);
    };
  }, [marcarUmaComoLida, router]);

  const lista = itens ?? [];
  const visiveis = soNaoLidas ? lista.filter((i) => !i.lida) : lista;

  async function aoAbrir(prox: boolean) {
    setAberto(prox);
    if (!prox) return;
    setCarregando(true);
    try {
      const r = await carregarNotificacoesAction(perfil);
      if (r.ok) {
        setItens(r.data.itens);
        setNaoLidas(r.data.naoLidas);
        if (!vistosRef.current) vistosRef.current = new Set();
        for (const n of r.data.itens) vistosRef.current.add(n.id);
      }
    } finally {
      setCarregando(false);
    }
  }

  return (
    <Popover open={aberto} onOpenChange={aoAbrir}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notificações (${naoLidas} não lidas)`}>
          <Bell />
          {naoLidas > 0 && (
            <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white">
              {naoLidas > 9 ? "9+" : naoLidas}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">Notificações</p>
            <button
              type="button"
              onClick={() => setSoNaoLidas((v) => !v)}
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors",
                soNaoLidas ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {soNaoLidas ? "Só não lidas" : "Todas"}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={alternarSom}
              title={somAtivo ? "Som de notificações ativado (clique para silenciar)" : "Som silenciado (clique para ativar e testar)"}
              className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={somAtivo ? "Silenciar notificações" : "Ativar som de notificações"}
            >
              {somAtivo ? <Volume2 className="size-3.5 text-primary" /> : <VolumeX className="size-3.5" />}
            </button>
            {naoLidas > 0 && (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                disabled={pendente}
                onClick={() =>
                  startTransition(async () => {
                    const r = await marcarNotificacoesLidasAction(perfil);
                    if (r.ok) {
                      setNaoLidas(0);
                      setItens((prev) => (prev ? prev.map((i) => ({ ...i, lida: true })) : prev));
                    }
                  })
                }
              >
                Marcar lidas
              </Button>
            )}
          </div>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {carregando && itens === null ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Carregando notificações…
            </div>
          ) : visiveis.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {soNaoLidas ? "Nenhuma notificação não lida." : "Nenhuma notificação."}
            </p>
          ) : (
            visiveis.map((n) => {
              const conteudo = (
                <div className={cn("border-b px-3 py-2 last:border-0", !n.lida && "bg-primary/5")}>
                  <p className="text-sm font-medium">{n.titulo}</p>
                  <p className="text-xs text-muted-foreground">{n.texto}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{formatarDataHora(n.criadoEm)}</p>
                </div>
              );
              return n.link ? (
                <Link
                  key={n.id}
                  href={n.link}
                  onClick={() => {
                    marcarUmaComoLida(n);
                    setAberto(false);
                  }}
                  className="block hover:bg-accent"
                >
                  {conteudo}
                </Link>
              ) : (
                <button
                  type="button"
                  key={n.id}
                  onClick={() => marcarUmaComoLida(n)}
                  className="block w-full cursor-pointer text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {conteudo}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
