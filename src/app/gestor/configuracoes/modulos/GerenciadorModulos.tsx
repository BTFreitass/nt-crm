"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Layers, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  CATALOGO_MODULOS,
  MODULOS_DESATIVADOS_MODO_ENXUTO,
  type ChaveModulo,
  type GrupoModulo,
} from "@/lib/modulos";
import { salvarModulosDesativadosAction } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const GRUPOS: GrupoModulo[] = [
  "Menus Principais",
  "Venda & Crédito",
  "Financeiro & Pós-venda",
  "Ferramentas Extras",
];

export function GerenciadorModulos({ iniciaisDesativados }: { iniciaisDesativados: string[] }) {
  const router = useRouter();
  const [desativados, setDesativados] = useState<string[]>(iniciaisDesativados);
  const [pendente, startTransition] = useTransition();

  const totalModulos = CATALOGO_MODULOS.length;
  const totalAtivos = totalModulos - desativados.length;

  function persistir(prox: string[], msg: string) {
    const anterior = desativados;
    setDesativados(prox);
    startTransition(async () => {
      const r = await salvarModulosDesativadosAction(prox);
      if (!r.ok) {
        setDesativados(anterior);
        return void toast.error(r.erro);
      }
      setDesativados(r.data.modulosDesativados);
      toast.success(msg);
      router.refresh();
    });
  }

  function alternarModulo(chave: ChaveModulo, nome: string) {
    const estaDesativado = desativados.includes(chave);
    const prox = estaDesativado
      ? desativados.filter((k) => k !== chave)
      : [...desativados, chave];
    persistir(prox, estaDesativado ? `"${nome}" ativado em todos os painéis.` : `"${nome}" ocultado da barra em todos os painéis.`);
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="default" className="gap-1">
            <CheckCircle2 className="size-3.5" /> {totalAtivos} de {totalModulos} ativos
          </Badge>
          {desativados.length > 0 && (
            <Badge variant="outline" className="text-muted-foreground">
              {desativados.length} desativado(s)
            </Badge>
          )}
          {pendente && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Aplicando…
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pendente}
            onClick={() => persistir([...MODULOS_DESATIVADOS_MODO_ENXUTO], "Modo Enxuto aplicado: apenas os módulos essenciais ficam visíveis.")}
          >
            <Sparkles className="size-3.5" /> Modo Enxuto (Essencial)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pendente || desativados.length === 0}
            onClick={() => persistir([], "Todos os módulos foram ativados.")}
          >
            <Layers className="size-3.5" /> Ativar todos
          </Button>
        </div>
      </div>

      {GRUPOS.map((grupo) => {
        const itens = CATALOGO_MODULOS.filter((m) => m.grupo === grupo);
        const ativosGrupo = itens.filter((m) => !desativados.includes(m.chave)).length;
        return (
          <Card key={grupo}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{grupo}</CardTitle>
                  <CardDescription>
                    {ativosGrupo} de {itens.length} habilitado(s) na barra de navegação.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {itens.map((m) => {
                const ativo = !desativados.includes(m.chave);
                return (
                  <button
                    key={m.chave}
                    type="button"
                    disabled={pendente}
                    onClick={() => alternarModulo(m.chave, m.nome)}
                    className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                      ativo
                        ? "border-primary/40 bg-primary/5 hover:bg-primary/10"
                        : "border-border bg-muted/30 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-snug">{m.nome}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{m.descricao}</p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                        ativo ? "bg-primary justify-end" : "bg-muted-foreground/30 justify-start"
                      }`}
                    >
                      <span className="size-4 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
