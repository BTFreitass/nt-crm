"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bell, Loader2 } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { carregarNotificacoesAction, marcarNotificacoesLidasAction } from "@/app/actions/shell";
import { formatarDataHora } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Item = { id: string; titulo: string; texto: string; link: string | null; lida: boolean; criadoEm: string };

export function SinoNotificacoes({ perfil, naoLidas: naoLidasInicial }: { perfil: Perfil; naoLidas: number }) {
  const [pendente, startTransition] = useTransition();
  const [carregando, setCarregando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [naoLidas, setNaoLidas] = useState(naoLidasInicial);
  const [itens, setItens] = useState<Item[] | null>(null);
  const [soNaoLidas, setSoNaoLidas] = useState(false);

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
      <PopoverContent align="end" className="w-80 p-0">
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
                <Link key={n.id} href={n.link} onClick={() => setAberto(false)} className="block hover:bg-accent">
                  {conteudo}
                </Link>
              ) : (
                <div key={n.id}>{conteudo}</div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
