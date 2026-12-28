"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Globe, Layers, Loader2, Sparkles, UserCog } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  CATALOGO_MODULOS,
  detectarPresetAtivo,
  MODULOS_DESATIVADOS_MODO_ENXUTO,
  PRESETS_MODULOS_PERFIL,
  type ChaveModulo,
  type GrupoModulo,
  type ModulosPorPerfil,
} from "@/lib/modulos";
import { PAINEIS, TODOS_OS_PERFIS } from "@/lib/paineis";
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

type Escopo = "GLOBAL" | Perfil;

export function GerenciadorModulos({
  iniciaisDesativados,
  iniciaisPorPerfil,
}: {
  iniciaisDesativados: string[];
  iniciaisPorPerfil: ModulosPorPerfil;
}) {
  const router = useRouter();
  const [escopo, setEscopo] = useState<Escopo>("GLOBAL");
  const [globais, setGlobais] = useState<string[]>(iniciaisDesativados);
  const [porPerfil, setPorPerfil] = useState<ModulosPorPerfil>(iniciaisPorPerfil);
  const [pendente, startTransition] = useTransition();

  const totalModulos = CATALOGO_MODULOS.length;
  const desativadosNoEscopo =
    escopo === "GLOBAL" ? globais : [...new Set([...globais, ...(porPerfil[escopo] ?? [])])];
  const totalAtivos = totalModulos - desativadosNoEscopo.length;

  function persistir(proxGlobais: string[], proxPorPerfil: ModulosPorPerfil, msg: string) {
    const antG = globais;
    const antP = porPerfil;
    setGlobais(proxGlobais);
    setPorPerfil(proxPorPerfil);
    startTransition(async () => {
      const r = await salvarModulosDesativadosAction(proxGlobais, proxPorPerfil);
      if (!r.ok) {
        setGlobais(antG);
        setPorPerfil(antP);
        return void toast.error(r.erro);
      }
      setGlobais(r.data.modulosDesativados);
      setPorPerfil(r.data.modulosDesativadosPorPerfil);
      toast.success(msg);
      router.refresh();
    });
  }

  function alternarModulo(chave: ChaveModulo, nome: string) {
    if (escopo === "GLOBAL") {
      const estaDesativado = globais.includes(chave);
      const prox = estaDesativado ? globais.filter((k) => k !== chave) : [...globais, chave];
      persistir(
        prox,
        porPerfil,
        estaDesativado
          ? `"${nome}" ativado globalmente.`
          : `"${nome}" ocultado em todos os painéis.`,
      );
      return;
    }

    if (globais.includes(chave)) {
      toast.info(`"${nome}" está desativado globalmente. Reative no escopo "Todos os painéis (Global)" primeiro.`);
      return;
    }

    const atuaisPerfil = porPerfil[escopo] ?? [];
    const estaOffPerfil = atuaisPerfil.includes(chave);
    const proxLista = estaOffPerfil
      ? atuaisPerfil.filter((k) => k !== chave)
      : [...atuaisPerfil, chave];
    const proxMapa: ModulosPorPerfil = { ...porPerfil };
    if (proxLista.length > 0) proxMapa[escopo] = proxLista;
    else delete proxMapa[escopo];

    const nomePainel = PAINEIS[escopo].nome;
    persistir(
      globais,
      proxMapa,
      estaOffPerfil
        ? `"${nome}" ativado para o painel ${nomePainel}.`
        : `"${nome}" ocultado apenas para o painel ${nomePainel}.`,
    );
  }

  function aplicarModoEnxuto() {
    if (escopo === "GLOBAL") {
      persistir(
        [...MODULOS_DESATIVADOS_MODO_ENXUTO],
        porPerfil,
        "Modo Enxuto aplicado globalmente em todos os painéis.",
      );
    } else {
      const extras = MODULOS_DESATIVADOS_MODO_ENXUTO.filter((k) => !globais.includes(k));
      const proxMapa: ModulosPorPerfil = { ...porPerfil, [escopo]: extras };
      persistir(
        globais,
        proxMapa,
        `Modo Enxuto aplicado ao painel ${PAINEIS[escopo].nome}.`,
      );
    }
  }

  function ativarTodosNoEscopo() {
    if (escopo === "GLOBAL") {
      persistir([], porPerfil, "Todos os módulos globais foram ativados.");
    } else {
      const proxMapa: ModulosPorPerfil = { ...porPerfil };
      delete proxMapa[escopo];
      persistir(globais, proxMapa, `Restrições específicas removidas do painel ${PAINEIS[escopo].nome}.`);
    }
  }

  function aplicarPreset(presetId: string) {
    const preset = PRESETS_MODULOS_PERFIL.find((p) => p.id === presetId);
    if (!preset) return;
    if (escopo === "GLOBAL") {
      persistir([...preset.desativados], porPerfil, `Preset "${preset.nome}" aplicado globalmente.`);
    } else {
      const extras = preset.desativados.filter((k) => !globais.includes(k));
      const proxMapa: ModulosPorPerfil = { ...porPerfil };
      if (extras.length > 0) proxMapa[escopo] = extras;
      else delete proxMapa[escopo];
      persistir(globais, proxMapa, `Preset "${preset.nome}" aplicado ao painel ${PAINEIS[escopo].nome}.`);
    }
  }

  const presetGlobalAtivo = escopo === "GLOBAL" ? detectarPresetAtivo(globais) : null;

  return (
    <div className="grid gap-5">
      {/* Seletor de escopo: Global vs Por Perfil */}
      <div className="grid gap-2 rounded-lg border bg-card p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <UserCog className="size-3.5 text-primary" /> Escolher onde aplicar
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setEscopo("GLOBAL")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              escopo === "GLOBAL"
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 dark:text-primary-foreground/90"
            }`}
          >
            <Globe className="size-3.5" /> Todos os painéis (Global)
            {globais.length > 0 && (
              <span className="rounded-full bg-black/20 px-1.5 text-[10px]">{globais.length} off</span>
            )}
          </button>
          {TODOS_OS_PERFIS.map((p) => {
            const qtdOff = (porPerfil[p] ?? []).length;
            const ativo = escopo === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setEscopo(p)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  ativo
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-muted/40 text-foreground hover:bg-muted"
                }`}
              >
                {PAINEIS[p].nome}
                {qtdOff > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${
                      ativo ? "bg-black/20 text-white" : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {qtdOff} off
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {escopo !== "GLOBAL" && (
          <p className="text-xs text-muted-foreground">
            Editando apenas o painel <strong>{PAINEIS[escopo].nome}</strong> — você pode ocultar módulos só para este perfil sem afetar Gestor ou outros perfis.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="default" className="gap-1">
            <CheckCircle2 className="size-3.5" /> {totalAtivos} de {totalModulos} ativos{" "}
            {escopo === "GLOBAL" ? "(Global)" : `(${PAINEIS[escopo].nome})`}
          </Badge>
          {desativadosNoEscopo.length > 0 && (
            <Badge variant="outline" className="text-muted-foreground">
              {desativadosNoEscopo.length} oculto(s)
            </Badge>
          )}
          {pendente && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Aplicando…
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={aplicarModoEnxuto}>
            <Sparkles className="size-3.5" /> Modo Enxuto ({escopo === "GLOBAL" ? "Global" : PAINEIS[escopo].nome})
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pendente || (escopo === "GLOBAL" ? globais.length === 0 : (porPerfil[escopo] ?? []).length === 0)}
            onClick={ativarTodosNoEscopo}
          >
            <Layers className="size-3.5" /> {escopo === "GLOBAL" ? "Ativar todos" : "Limpar regras deste perfil"}
          </Button>
        </div>
      </div>

      <div className="grid gap-2 rounded-lg border bg-card p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Presets por perfil da empresa
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS_MODULOS_PERFIL.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant={presetGlobalAtivo === preset.id ? "default" : "outline"}
              disabled={pendente}
              onClick={() => aplicarPreset(preset.id)}
              title={preset.descricao}
            >
              {preset.nome}
            </Button>
          ))}
        </div>
      </div>

      {GRUPOS.map((grupo) => {
        const itens = CATALOGO_MODULOS.filter((m) => m.grupo === grupo);
        const ativosGrupo = itens.filter((m) => !desativadosNoEscopo.includes(m.chave)).length;
        return (
          <Card key={grupo}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{grupo}</CardTitle>
              <CardDescription>
                {ativosGrupo} de {itens.length} habilitado(s) na barra de navegação.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {itens.map((m) => {
                const offGlobal = globais.includes(m.chave);
                const offPerfil = escopo !== "GLOBAL" && (porPerfil[escopo] ?? []).includes(m.chave);
                const ativo = !offGlobal && !offPerfil;
                const bloqueadoPorGlobal = escopo !== "GLOBAL" && offGlobal;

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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold leading-snug">{m.nome}</p>
                        {bloqueadoPorGlobal && (
                          <Badge variant="outline" className="text-[10px]">
                            Off global
                          </Badge>
                        )}
                      </div>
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
