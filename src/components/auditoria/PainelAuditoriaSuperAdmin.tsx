"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Download,
  ExternalLink,
  History,
  Info,
  Search,
  ShieldAlert,
  Webhook,
} from "lucide-react";
import type { EventoAuditoriaUnificado, FiltrosAuditoria } from "@/modules/auditoria/auditoria.service";
import { resumirUserAgent } from "@/modules/auditoria/sanitizar";
import { formatarDataHora } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const sel = "h-9 rounded-md border border-input bg-background px-2 text-xs shadow-xs";

function linkDoRegistro(entidade: string | null, entidadeId: string | null): string | null {
  if (!entidade || !entidadeId) return null;
  const mapa: Record<string, string> = {
    Lead: `/gestor/leads/${entidadeId}`,
    PreCadastro: `/gestor/pre-cadastros/${entidadeId}`,
    Reserva: `/gestor/reservas/${entidadeId}`,
    Repasse: `/gestor/repasses/${entidadeId}`,
    Comissao: `/gestor/comissoes/${entidadeId}`,
    Empreendimento: `/gestor/empreendimentos/${entidadeId}`,
  };
  return mapa[entidade] ?? null;
}

export function PainelAuditoriaSuperAdmin({
  eventos,
  resumo,
  empresas,
  usuarios,
  filtros,
}: {
  eventos: EventoAuditoriaUnificado[];
  resumo: { total: number; alteracoes: number; seguranca: number; erros: number; avisos: number };
  empresas: { id: string; nome: string }[];
  usuarios: { id: string; nome: string; email: string }[];
  filtros: FiltrosAuditoria;
}) {
  const router = useRouter();
  const [expandido, setExpandido] = useState<string | null>(null);
  const [f, setF] = useState({
    aba: filtros.aba ?? "todos",
    empresaId: filtros.empresaId ?? "",
    usuarioId: filtros.usuarioId ?? "",
    nivel: filtros.nivel ?? "",
    q: filtros.q ?? "",
    de: filtros.de ?? "",
    ate: filtros.ate ?? "",
  });

  function aplicar(override?: Partial<typeof f>) {
    const next = { ...f, ...override };
    setF(next);
    const sp = new URLSearchParams();
    if (next.aba && next.aba !== "todos") sp.set("aba", next.aba);
    if (next.empresaId) sp.set("empresaId", next.empresaId);
    if (next.usuarioId) sp.set("usuarioId", next.usuarioId);
    if (next.nivel) sp.set("nivel", next.nivel);
    if (next.q.trim()) sp.set("q", next.q.trim());
    if (next.de) sp.set("de", next.de);
    if (next.ate) sp.set("ate", next.ate);
    const qs = sp.toString();
    router.push(`/super-admin/logs${qs ? `?${qs}` : ""}`);
  }

  const csvUrl = (() => {
    const sp = new URLSearchParams();
    if (f.aba && f.aba !== "todos") sp.set("aba", f.aba);
    if (f.empresaId) sp.set("empresaId", f.empresaId);
    if (f.usuarioId) sp.set("usuarioId", f.usuarioId);
    if (f.nivel) sp.set("nivel", f.nivel);
    if (f.q.trim()) sp.set("q", f.q.trim());
    if (f.de) sp.set("de", f.de);
    if (f.ate) sp.set("ate", f.ate);
    const qs = sp.toString();
    return `/api/logs/exportar${qs ? `?${qs}` : ""}`;
  })();

  const abas: Array<{ id: NonNullable<FiltrosAuditoria["aba"]>; rotulo: string; icone: typeof History }> = [
    { id: "todos", rotulo: "Todos os eventos", icone: History },
    { id: "alteracoes", rotulo: "Alterações (Antes → Depois)", icone: ArrowRight },
    { id: "seguranca", rotulo: "Logins & Segurança", icone: ShieldAlert },
    { id: "erros", rotulo: "Erros & Avisos", icone: AlertCircle },
    { id: "integracoes", rotulo: "Integrações & Webhooks", icone: Webhook },
  ];

  return (
    <div className="grid gap-5">
      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="py-3.5">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Eventos listados</p>
            <p className="text-2xl font-bold tabular-nums">{resumo.total}</p>
          </CardContent>
        </Card>
        <Card className="py-3.5">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Alterações de dados</p>
            <p className="text-2xl font-bold tabular-nums">{resumo.alteracoes}</p>
          </CardContent>
        </Card>
        <Card className="py-3.5">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Logins & Segurança</p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">{resumo.seguranca}</p>
          </CardContent>
        </Card>
        <Card className="py-3.5">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Avisos (WARN)</p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">{resumo.avisos}</p>
          </CardContent>
        </Card>
        <Card className={cn("py-3.5", resumo.erros > 0 && "border-destructive/50 bg-destructive/5")}>
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Erros (ERROR)</p>
            <p className={cn("text-2xl font-bold tabular-nums", resumo.erros > 0 ? "text-destructive" : "")}>{resumo.erros}</p>
          </CardContent>
        </Card>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {abas.map((a) => {
            const Icone = a.icone;
            const ativa = f.aba === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => aplicar({ aba: a.id })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  ativa ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                <Icone className="size-3.5" /> {a.rotulo}
              </button>
            );
          })}
        </div>

        <Button asChild size="sm" variant="outline">
          <a href={csvUrl}>
            <Download className="size-3.5" /> Exportar CSV (Excel)
          </a>
        </Button>
      </div>

      {/* Barra de filtros */}
      <Card>
        <CardContent className="grid gap-2 pt-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="h-9 pl-8 text-xs"
              placeholder="Buscar por usuário, mensagem, campo, IP ou rota…"
              value={f.q}
              onChange={(e) => setF({ ...f, q: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && aplicar()}
            />
          </div>
          <select className={sel} value={f.empresaId} onChange={(e) => aplicar({ empresaId: e.target.value })}>
            <option value="">Todas as empresas</option>
            {empresas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
          <select className={sel} value={f.usuarioId} onChange={(e) => aplicar({ usuarioId: e.target.value })}>
            <option value="">Todos os usuários</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
          <select className={sel} value={f.nivel} onChange={(e) => aplicar({ nivel: e.target.value })}>
            <option value="">Todos os níveis</option>
            <option value="ERROR">Somente Erros (ERROR)</option>
            <option value="WARN">Somente Avisos (WARN)</option>
            <option value="INFO">Informações (INFO)</option>
          </select>
          <div className="flex gap-1.5">
            <Input type="date" className="h-9 text-xs" title="Data inicial" value={f.de} onChange={(e) => aplicar({ de: e.target.value })} />
            <Input type="date" className="h-9 text-xs" title="Data final" value={f.ate} onChange={(e) => aplicar({ ate: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      {/* Lista de eventos */}
      <Card>
        <CardContent className="p-0">
          {eventos.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Nenhum evento encontrado para os filtros selecionados.</p>
          ) : (
            <ul className="divide-y text-xs">
              {eventos.map((ev) => {
                const aberto = expandido === ev.id;
                const link = linkDoRegistro(ev.entidade, ev.entidadeId);
                const temDetalhes = Boolean(ev.detalhes || ev.ip || ev.userAgent || ev.rota);
                return (
                  <li key={ev.id} className={cn("p-3.5 transition-colors hover:bg-muted/30", ev.nivel === "ERROR" && "bg-destructive/[0.04]")}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ev.nivel === "ERROR" ? (
                            <Badge variant="destructive" className="gap-1 text-[10px]">
                              <AlertCircle className="size-3" /> ERRO
                            </Badge>
                          ) : ev.nivel === "WARN" ? (
                            <Badge className="gap-1 bg-amber-500/20 text-[10px] text-amber-700 hover:bg-amber-500/25 dark:text-amber-300">
                              <AlertTriangle className="size-3" /> AVISO
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1 text-[10px]">
                              <Info className="size-3" /> {ev.categoria}
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-[10px]">
                            {ev.modulo}
                          </Badge>
                          <span className="font-semibold text-foreground">{ev.usuarioNome}</span>
                          {ev.perfil && <span className="text-muted-foreground">({ev.perfil})</span>}
                          <span className="text-muted-foreground">· {ev.empresaNome}</span>
                        </div>

                        <p className="text-sm text-foreground">{ev.mensagem}</p>

                        {(ev.antes !== null || ev.depois !== null) && (
                          <div className="flex flex-wrap items-center gap-1.5 rounded border bg-muted/40 px-2.5 py-1 text-xs">
                            {ev.antes !== null && <span className="text-muted-foreground line-through">{ev.antes}</span>}
                            {ev.antes !== null && ev.depois !== null && <ArrowRight className="size-3 text-muted-foreground" />}
                            {ev.depois !== null && <span className="font-semibold text-emerald-700 dark:text-emerald-400">{ev.depois}</span>}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{formatarDataHora(ev.criadoEm)}</span>
                        <div className="flex items-center gap-1.5">
                          {link && (
                            <Link href={link} className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">
                              Abrir <ExternalLink className="size-3" />
                            </Link>
                          )}
                          {temDetalhes && (
                            <button
                              type="button"
                              onClick={() => setExpandido(aberto ? null : ev.id)}
                              className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                            >
                              Detalhes <ChevronDown className={cn("size-3 transition-transform", aberto && "rotate-180")} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {aberto && temDetalhes && (
                      <div className="mt-2.5 grid gap-1.5 rounded-md border bg-muted/50 p-3 font-mono text-[11px]">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                          {ev.rota && <span>Rota: {ev.rota}</span>}
                          {ev.ip && <span>IP: {ev.ip}</span>}
                          {ev.userAgent && <span>Dispositivo: {resumirUserAgent(ev.userAgent)}</span>}
                        </div>
                        {ev.detalhes && (
                          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-background p-2 text-[11px] text-foreground">
                            {ev.detalhes}
                          </pre>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
