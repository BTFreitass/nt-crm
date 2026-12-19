"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bug, CheckCircle2, Clock, Loader2, Search, Send, Wrench } from "lucide-react";
import { toast } from "sonner";
import type { ChamadoErroSuperAdmin, StatusErroSistema } from "@/modules/mensagens/mensagens.service";
import { formatarDataHora } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { atualizarStatusErroAction, responderErroAction } from "./actions";

const ESTILO_STATUS: Record<StatusErroSistema, { label: string; cls: string }> = {
  ABERTO: { label: "Aberto", cls: "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300" },
  EM_ANALISE: { label: "Em análise", cls: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  RESOLVIDO: { label: "Resolvido", cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
};

export function CentralErrosSuperAdmin({ iniciais }: { iniciais: ChamadoErroSuperAdmin[] }) {
  const router = useRouter();
  const [filtroStatus, setFiltroStatus] = useState<"TODOS" | StatusErroSistema>("TODOS");
  const [busca, setBusca] = useState("");
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [pendente, startTransition] = useTransition();

  const relatos = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return iniciais.filter((c) => {
      if (filtroStatus !== "TODOS" && c.statusErro !== filtroStatus) return false;
      if (!q) return true;
      return (
        c.empresaNome.toLowerCase().includes(q) ||
        c.autorNome.toLowerCase().includes(q) ||
        c.texto.toLowerCase().includes(q)
      );
    });
  }, [iniciais, filtroStatus, busca]);

  const contadores = useMemo(() => {
    let abertos = 0;
    let analise = 0;
    let resolvidos = 0;
    for (const c of iniciais) {
      if (c.autorSuperAdmin) continue;
      if (c.statusErro === "ABERTO") abertos++;
      else if (c.statusErro === "EM_ANALISE") analise++;
      else resolvidos++;
    }
    return { abertos, analise, resolvidos };
  }, [iniciais]);

  function mudarStatus(id: string, status: StatusErroSistema) {
    startTransition(async () => {
      const r = await atualizarStatusErroAction(id, status);
      if (!r.ok) return void toast.error(r.erro);
      toast.success(
        status === "RESOLVIDO"
          ? "Marcado como Resolvido! O usuário foi notificado."
          : `Status atualizado para ${ESTILO_STATUS[status].label}.`,
      );
      router.refresh();
    });
  }

  function enviarResposta(c: ChamadoErroSuperAdmin) {
    const texto = (respostas[c.id] ?? "").trim();
    if (!texto) return;
    startTransition(async () => {
      const r = await responderErroAction(c.empresaId, c.autorId, texto);
      if (!r.ok) return void toast.error(r.erro);
      setRespostas((prev) => ({ ...prev, [c.id]: "" }));
      toast.success("Resposta enviada no chat de erros da empresa!");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-red-500/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-red-600 dark:text-red-400">
              <Bug className="size-3.5" /> Abertos
            </CardDescription>
            <CardTitle className="text-2xl">{contadores.abertos}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-amber-500/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <Clock className="size-3.5" /> Em análise
            </CardDescription>
            <CardTitle className="text-2xl">{contadores.analise}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-emerald-500/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" /> Resolvidos
            </CardDescription>
            <CardTitle className="text-2xl">{contadores.resolvidos}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap gap-1.5">
          {(["TODOS", "ABERTO", "EM_ANALISE", "RESOLVIDO"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFiltroStatus(st)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filtroStatus === st
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {st === "TODOS" ? "Todos" : ESTILO_STATUS[st].label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar empresa, usuário ou texto..."
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Lista de chamados */}
      <div className="space-y-3">
        {relatos.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Nenhum relato encontrado neste filtro.
            </CardContent>
          </Card>
        ) : (
          relatos.map((c) => {
            const st = ESTILO_STATUS[c.statusErro];
            const ehAudio = Boolean(c.anexoUrl && c.anexoTipo?.startsWith("audio/"));
            const ehImg = Boolean(c.anexoUrl && c.anexoTipo?.startsWith("image/"));
            return (
              <Card key={c.id}>
                <CardContent className="space-y-3 pt-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[11px] font-semibold">
                          {c.empresaNome}
                        </Badge>
                        <span className="text-sm font-semibold">{c.autorNome}</span>
                        {c.autorSuperAdmin && (
                          <Badge variant="secondary" className="text-[10px]">
                            Resposta Super-Admin
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">{formatarDataHora(c.criadoEm)}</span>
                      </div>
                    </div>

                    {!c.autorSuperAdmin && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                          {st.label}
                        </span>
                        {c.statusErro !== "EM_ANALISE" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pendente}
                            onClick={() => mudarStatus(c.id, "EM_ANALISE")}
                            className="h-7 gap-1 text-xs"
                          >
                            <Wrench className="size-3" /> Em análise
                          </Button>
                        )}
                        {c.statusErro !== "RESOLVIDO" && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={pendente}
                            onClick={() => mudarStatus(c.id, "RESOLVIDO")}
                            className="h-7 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="size-3" /> Resolver
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {c.texto && <p className="whitespace-pre-wrap text-sm">{c.texto}</p>}

                  {ehAudio && c.anexoUrl && (
                    <audio controls preload="metadata" src={c.anexoUrl} className="h-9 w-72 max-w-full" />
                  )}

                  {ehImg && c.anexoUrl && (
                    <a href={c.anexoUrl} target="_blank" rel="noreferrer" className="inline-block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.anexoUrl}
                        alt={c.anexoNome || "Print do erro"}
                        className="max-h-72 rounded-lg border object-contain"
                      />
                    </a>
                  )}

                  {!c.autorSuperAdmin && (
                    <div className="flex items-center gap-2 border-t pt-2.5">
                      <Input
                        value={respostas[c.id] ?? ""}
                        onChange={(e) => setRespostas((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") enviarResposta(c);
                        }}
                        placeholder={`Responder para ${c.autorNome} (${c.empresaNome})...`}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={pendente || !(respostas[c.id] ?? "").trim()}
                        onClick={() => enviarResposta(c)}
                        className="h-8 gap-1 text-xs"
                      >
                        {pendente ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />}
                        Responder
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
