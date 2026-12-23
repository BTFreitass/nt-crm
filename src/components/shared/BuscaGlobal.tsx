"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Clock, Compass, FileCheck2, Landmark, Loader2, Search, User, Users } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { menuDoPainel, type ItemMenu } from "@/lib/paineis";
import { obterAjudaDaRota } from "@/lib/ajuda-telas";
import { useUltimosAcessos } from "@/components/shared/UltimosAcessos";
import { buscarAction } from "@/app/actions/shell";
import type { ResultadoBusca } from "@/modules/busca/busca.service";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

const ICONES = {
  Lead: Users,
  Pessoa: User,
  "Pré-cadastro": FileCheck2,
  Consórcio: Landmark,
  Empreendimento: Building2,
};
const GRUPOS: ResultadoBusca["tipo"][] = ["Lead", "Pré-cadastro", "Consórcio", "Pessoa", "Empreendimento"];
const TITULOS = {
  Lead: "Leads",
  "Pré-cadastro": "Pré-cadastros (Pastas)",
  Consórcio: "Cotas de Consórcio",
  Pessoa: "Pessoas",
  Empreendimento: "Empreendimentos",
};

function achatarMenu(itens: ItemMenu[]): Array<{ titulo: string; href: string; resumo: string }> {
  const lista: Array<{ titulo: string; href: string; resumo: string }> = [];
  for (const item of itens) {
    if (item.href) {
      lista.push({ titulo: item.titulo, href: item.href, resumo: obterAjudaDaRota(item.href).resumo });
    }
    if (item.itens) {
      for (const sub of item.itens) {
        if (sub.href) {
          lista.push({
            titulo: `${item.titulo} → ${sub.titulo}`,
            href: sub.href,
            resumo: obterAjudaDaRota(sub.href).resumo,
          });
        }
      }
    }
  }
  return lista;
}

/** Busca inteligente global (lupa + Ctrl+K / Alt+G): encontra leads, clientes, obras e ferramentas do painel. */
export function BuscaGlobal({ perfil }: { perfil: Perfil }) {
  const [aberto, setAberto] = useState(false);
  const [hoverLupa, setHoverLupa] = useState(false);
  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [carregando, startTransition] = useTransition();
  const router = useRouter();

  const atalhos = useMemo(() => achatarMenu(menuDoPainel(perfil)), [perfil]);
  const { itens: ultimosAcessos } = useUltimosAcessos(perfil);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.altKey && e.key.toLowerCase() === "g") || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setAberto((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (termo.trim().length < 2) return;
    const t = setTimeout(() => {
      startTransition(async () => {
        const r = await buscarAction(perfil, termo);
        setResultados(r.ok ? r.data : []);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [termo, perfil]);

  const q = termo.trim().toLowerCase();
  const visiveis = q.length < 2 ? [] : resultados;
  const atalhosFiltrados = useMemo(() => {
    if (!q) return atalhos.slice(0, 8);
    return atalhos
      .filter((a) => a.titulo.toLowerCase().includes(q) || a.resumo.toLowerCase().includes(q))
      .slice(0, 8);
  }, [atalhos, q]);

  return (
    <>
      <div
        className="relative"
        onMouseEnter={() => setHoverLupa(true)}
        onMouseLeave={() => setHoverLupa(false)}
      >
        <Button
          variant="outline"
          size="sm"
          className="hidden w-52 justify-start text-muted-foreground md:flex"
          onClick={() => setAberto(true)}
          aria-label="Buscar no sistema"
        >
          <Search className="size-4 text-primary" /> Buscar…
          <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl+K</kbd>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Buscar no sistema"
          onClick={() => setAberto(true)}
        >
          <Search className="size-4" />
        </Button>

        {hoverLupa && !aberto && (
          <div
            role="tooltip"
            className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 w-64 rounded-lg border bg-popover p-2.5 text-xs text-popover-foreground shadow-lg"
          >
            <p className="font-semibold">Busca rápida (Ctrl+K)</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Encontre leads, clientes, empreendimentos ou abra qualquer ferramenta do sistema em segundos.
            </p>
          </div>
        )}
      </div>

      <CommandDialog
        open={aberto}
        onOpenChange={setAberto}
        title="Busca rápida"
        description="Busque leads, pessoas, empreendimentos ou ferramentas do painel"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Digite um nome, telefone, CPF ou ferramenta (ex.: kanban, metas, simulador)…"
            value={termo}
            onValueChange={setTermo}
          />
          <CommandList>
            {carregando && (
              <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Buscando…
              </div>
            )}

            {atalhosFiltrados.length === 0 && visiveis.length === 0 && !carregando && (
              <CommandEmpty>Nada encontrado para &ldquo;{termo}&rdquo;.</CommandEmpty>
            )}

            {GRUPOS.map((g) => {
              const itens = visiveis.filter((r) => r.tipo === g);
              if (!itens.length) return null;
              const Icone = ICONES[g];
              return (
                <CommandGroup key={g} heading={TITULOS[g]}>
                  {itens.map((r, i) => (
                    <CommandItem
                      key={`${r.href}-${i}`}
                      value={`${r.href}-${i}`}
                      onSelect={() => {
                        setAberto(false);
                        router.push(r.href);
                      }}
                    >
                      <Icone className="size-4 text-primary" />
                      <span className="font-medium">{r.titulo}</span>
                      <span className="ml-2 truncate text-xs text-muted-foreground">{r.detalhe}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}

            {!q && ultimosAcessos.length > 0 && (
              <CommandGroup heading="Últimos acessos">
                {ultimosAcessos.map((u) => (
                  <CommandItem
                    key={`recente-${u.href}`}
                    value={`recente-${u.href}`}
                    onSelect={() => {
                      setAberto(false);
                      router.push(u.href);
                    }}
                  >
                    <Clock className="size-3.5 text-primary" />
                    <span className="text-sm font-medium">{u.titulo}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {atalhosFiltrados.length > 0 && (
              <CommandGroup heading="Ferramentas e telas do painel">
                {atalhosFiltrados.map((a) => (
                  <CommandItem
                    key={a.href}
                    value={a.href}
                    onSelect={() => {
                      setAberto(false);
                      router.push(a.href);
                    }}
                    className="flex flex-col items-start gap-0.5 py-2"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <Compass className="size-3.5 text-primary" /> {a.titulo}
                    </span>
                    <span className="line-clamp-1 pl-5 text-[11px] text-muted-foreground">{a.resumo}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
