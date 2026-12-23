"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Gavel, Loader2, MessageCircle, Save } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { atualizarPosVendaCotaAction } from "@/app/actions/consorcio-pro";
import { formatarMoeda, linkWhatsApp } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export type CotaPosVenda = {
  id: string;
  clienteNome: string;
  clienteTelefone?: string | null;
  administradora: string;
  grupo: string | null;
  cota: string | null;
  valorCarta: number;
  prazoRestante: number;
  parcelasPagas: number;
  etapaPosVenda: string;
  bemAdquirido: string | null;
  lancesOfertados: Array<{ data: string; pct: number }>;
};

const ETAPAS = [
  { id: "ATIVO", label: "Ativo (Pagando)" },
  { id: "LANCE_OFERTADO", label: "Lance Ofertado" },
  { id: "CONTEMPLADO", label: "Contemplado 🎉" },
  { id: "FATURADO", label: "Bem Faturado" },
  { id: "ENTREGUE", label: "Chaves / Entregue ✓" },
] as const;

export function JornadaPosVendaCotas({
  perfil,
  cotas,
}: {
  perfil: Perfil;
  cotas: CotaPosVenda[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [editId, setEditId] = useState<string | null>(null);
  const [parcelasPagas, setParcelasPagas] = useState("0");
  const [etapaPosVenda, setEtapaPosVenda] = useState("ATIVO");
  const [bemAdquirido, setBemAdquirido] = useState("");
  const [novoLancePct, setNovoLancePct] = useState("");

  if (cotas.length === 0) return null;

  function abrirEdicao(c: CotaPosVenda) {
    setEditId(c.id);
    setParcelasPagas(String(c.parcelasPagas));
    setEtapaPosVenda(c.etapaPosVenda || "ATIVO");
    setBemAdquirido(c.bemAdquirido ?? "");
    setNovoLancePct("");
  }

  function salvar(cotaId: string) {
    startTransition(async () => {
      const r = await atualizarPosVendaCotaAction(perfil, cotaId, {
        parcelasPagas: Number(parcelasPagas) || 0,
        etapaPosVenda,
        bemAdquirido: bemAdquirido.trim() || null,
        novoLancePct: novoLancePct ? Number(novoLancePct) : null,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Jornada pós-venda da cota atualizada!");
      setEditId(null);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Award className="size-4 text-primary" /> Jornada Pós-Venda das Cotas ({cotas.length})
        </CardTitle>
        <CardDescription>
          Acompanhe parcelas pagas, histórico de lances ofertados, contemplação e faturamento do bem.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {cotas.map((c) => {
          const etapaLabel = ETAPAS.find((e) => e.id === c.etapaPosVenda)?.label ?? c.etapaPosVenda;
          const editando = editId === c.id;
          return (
            <div key={c.id} className="space-y-2.5 rounded-xl border bg-muted/15 p-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{c.clienteNome}</p>
                  <p className="text-muted-foreground">
                    {c.administradora}
                    {c.grupo ? ` · G-${c.grupo}` : ""}
                    {c.cota ? ` / Cota ${c.cota}` : ""} · {formatarMoeda(c.valorCarta)}
                  </p>
                </div>
                <Badge variant={c.etapaPosVenda === "CONTEMPLADO" || c.etapaPosVenda === "ENTREGUE" ? "default" : "outline"}>
                  {etapaLabel}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="size-3 text-emerald-500" />
                  <strong>{c.parcelasPagas}</strong>/{c.prazoRestante} parcelas pagas
                </span>
                {c.lancesOfertados.length > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Gavel className="size-3 text-amber-500" />
                    Último lance: <strong>{c.lancesOfertados[0].pct}%</strong> ({c.lancesOfertados[0].data})
                  </span>
                )}
                {c.bemAdquirido && <span>Bem: <strong>{c.bemAdquirido}</strong></span>}
              </div>

              {editando ? (
                <div className="grid gap-2 border-t pt-2.5 sm:grid-cols-2">
                  <select
                    value={etapaPosVenda}
                    onChange={(e) => setEtapaPosVenda(e.target.value)}
                    className="h-8 rounded-md border bg-background px-2 text-xs"
                  >
                    {ETAPAS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min={0}
                    value={parcelasPagas}
                    onChange={(e) => setParcelasPagas(e.target.value)}
                    placeholder="Parcelas pagas"
                    className="h-8 text-xs"
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={novoLancePct}
                    onChange={(e) => setNovoLancePct(e.target.value)}
                    placeholder="Novo lance % (opcional)"
                    className="h-8 text-xs"
                  />
                  <Input
                    value={bemAdquirido}
                    onChange={(e) => setBemAdquirido(e.target.value)}
                    placeholder="Bem adquirido (opcional)"
                    className="h-8 text-xs"
                  />
                  <div className="flex gap-1.5 sm:col-span-2">
                    <Button type="button" size="sm" className="h-7 text-xs" disabled={pendente} onClick={() => salvar(c.id)}>
                      {pendente ? <Loader2 className="mr-1 size-3 animate-spin" /> : <Save className="mr-1 size-3" />}
                      Salvar
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditId(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={() => abrirEdicao(c)}>
                    Atualizar pós-venda / lance
                  </Button>
                  {linkWhatsApp(
                    c.clienteTelefone ?? null,
                    `Olá ${c.clienteNome.split(" ")[0]}! A assembleia do seu consórcio ${c.administradora}${c.grupo ? ` (Grupo ${c.grupo})` : ""} está chegando. Vamos alinhar a estratégia de lance deste mês?`,
                  ) && (
                    <Button asChild size="sm" className="h-7 bg-emerald-600 text-xs text-white hover:bg-emerald-700">
                      <a
                        href={
                          linkWhatsApp(
                            c.clienteTelefone ?? null,
                            `Olá ${c.clienteNome.split(" ")[0]}! A assembleia do seu consórcio ${c.administradora}${c.grupo ? ` (Grupo ${c.grupo})` : ""} está chegando. Vamos alinhar a estratégia de lance deste mês?`,
                          )!
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle className="mr-1 size-3" /> Lembrar assembleia
                      </a>
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
