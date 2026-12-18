"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, Flame, FolderUp, Medal, PartyPopper, Target, Trophy } from "lucide-react";
import { formatarMoeda } from "@/lib/format";
import type { RankingCorretorMeta } from "@/modules/metas/metas.service";
import { ModalPromocaoFogos } from "@/components/shared/ModalPromocaoFogos";
import { salvarMetaAction } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PainelMetasProps {
  perfil?: "GESTOR" | "COORDENADOR";
  competencia: string;
  empresa: {
    vgvRealizado: number;
    vendasRealizadas: number;
    pastasRealizadas: number;
    metaVgv: number;
    metaVendas: number;
    metaPastas: number;
    percentualVgv: number;
    percentualVendas: number;
    percentualPastas: number;
  };
  corretores: Array<{ id: string; nome: string }>;
  ranking: RankingCorretorMeta[];
}

export function PainelMetas({ perfil = "GESTOR", competencia, empresa, corretores, ranking }: PainelMetasProps) {
  const router = useRouter();
  const rotaBase = perfil === "COORDENADOR" ? "/coordenador/metas" : "/gestor/metas";
  const [alvo, setAlvo] = useState("__EMPRESA__");
  const [metaVgv, setMetaVgv] = useState(empresa.metaVgv > 0 ? String(empresa.metaVgv) : "1500000");
  const [metaVendas, setMetaVendas] = useState(empresa.metaVendas > 0 ? String(empresa.metaVendas) : "5");
  const [metaPastas, setMetaPastas] = useState(empresa.metaPastas > 0 ? String(empresa.metaPastas) : "15");
  const [previaFesta, setPreviaFesta] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [pendente, startTransition] = useTransition();
  const ehGestor = perfil === "GESTOR";

  function trocarAlvo(novoAlvo: string) {
    setAlvo(novoAlvo);
    if (novoAlvo === "__EMPRESA__") {
      setMetaVgv(empresa.metaVgv > 0 ? String(empresa.metaVgv) : "1500000");
      setMetaVendas(empresa.metaVendas > 0 ? String(empresa.metaVendas) : "5");
      setMetaPastas(empresa.metaPastas > 0 ? String(empresa.metaPastas) : "15");
    } else {
      const item = ranking.find((r) => r.corretorId === novoAlvo);
      setMetaVgv(item && item.metaVgv > 0 ? String(item.metaVgv) : "450000");
      setMetaVendas(item && item.metaVendas > 0 ? String(item.metaVendas) : "2");
      setMetaPastas(item && item.metaPastas > 0 ? String(item.metaPastas) : "5");
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensagem(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await salvarMetaAction(fd, perfil);
      if (res.ok) {
        setMensagem({ tipo: "ok", texto: "Meta salva e ranking atualizado!" });
        router.refresh();
      } else {
        setMensagem({ tipo: "erro", texto: res.erro });
      }
    });
  }

  const podio = ranking.slice(0, 3);

  return (
    <div className="grid gap-6">
      {/* Cabeçalho com seletor de mês */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Trophy className="size-6 text-primary" />
            Metas &amp; Gamificação Comercial
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe o VGV realizado em tempo real, defina metas mensais e motive sua equipe com pódio de corretores.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="mes-competencia" className="text-xs text-muted-foreground">
            Competência:
          </Label>
          <Input
            id="mes-competencia"
            type="month"
            value={competencia}
            onChange={(e) => {
              if (e.target.value) router.push(`${rotaBase}?mes=${e.target.value}`);
            }}
            className="w-40"
          />
        </div>
      </div>

      {/* Termômetro da Meta da Empresa */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-primary/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Meta de VGV da Empresa ({competencia})</span>
              <Badge variant={empresa.percentualVgv >= 100 ? "default" : "secondary"}>
                {empresa.percentualVgv}% atingido
              </Badge>
            </CardDescription>
            <CardTitle className="text-2xl">
              {formatarMoeda(empresa.vgvRealizado)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {empresa.metaVgv > 0 ? formatarMoeda(empresa.metaVgv) : "meta não definida"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${Math.min(100, empresa.percentualVgv)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {empresa.metaVgv > empresa.vgvRealizado
                ? `Faltam ${formatarMoeda(empresa.metaVgv - empresa.vgvRealizado)} para bater a meta mensal.`
                : empresa.metaVgv > 0
                  ? "Meta mensal superada! Excelente desempenho comercial."
                  : "Defina a meta da empresa ao lado para ativar o termômetro."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Volume de Vendas / Reservas Ativas</span>
              <Badge variant={empresa.percentualVendas >= 100 ? "default" : "secondary"}>
                {empresa.percentualVendas}% atingido
              </Badge>
            </CardDescription>
            <CardTitle className="text-2xl">
              {empresa.vendasRealizadas}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {empresa.metaVendas > 0 ? `${empresa.metaVendas} unidades` : "meta não definida"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, empresa.percentualVendas)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Considera reservas ativas e vendas não canceladas/distratadas na competência {competencia}.
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-500/30">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <FolderUp className="size-3.5 text-amber-500" /> Pastas Subidas (Pré-cadastros)
              </span>
              <Badge variant={empresa.percentualPastas >= 100 ? "default" : "secondary"}>
                {empresa.percentualPastas}% atingido
              </Badge>
            </CardDescription>
            <CardTitle className="text-2xl">
              {empresa.pastasRealizadas}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {empresa.metaPastas > 0 ? `${empresa.metaPastas} pastas` : "meta não definida"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                style={{ width: `${Math.min(100, empresa.percentualPastas)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Pastas individuais definidas pelo Gestor. Quem não bater na virada do mês recebe o aviso festivo! 🎆
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pódio Top 3 */}
      {podio.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {podio.map((c, idx) => {
            const estilos = [
              { borda: "border-amber-400/60 bg-amber-500/[0.04]", cor: "text-amber-500", label: "1º Lugar · Ouro" },
              { borda: "border-zinc-400/50 bg-zinc-500/[0.04]", cor: "text-zinc-400", label: "2º Lugar · Prata" },
              { borda: "border-orange-500/40 bg-orange-500/[0.04]", cor: "text-orange-500", label: "3º Lugar · Bronze" },
            ][idx];
            return (
              <Card key={c.corretorId} className={estilos.borda}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${estilos.cor}`}>
                      {idx === 0 ? <Trophy className="size-4" /> : <Medal className="size-4" />}
                      {estilos.label}
                    </span>
                    {c.percentualVgv >= 100 && (
                      <Badge className="gap-1 bg-emerald-600 text-[10px]">
                        <Flame className="size-3" /> Meta batida
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="mt-1 text-lg">{c.nome}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  <p className="text-xl font-bold text-primary">{formatarMoeda(c.vgv)}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.vendas} {c.vendas === 1 ? "venda" : "vendas"} · {c.pastas} {c.pastas === 1 ? "pasta" : "pastas"}
                    {c.metaPastas > 0 ? ` (meta ${c.metaPastas})` : ""}
                    {c.metaVgv > 0 ? ` · VGV ${c.percentualVgv}%` : ""}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Ranking completo + Formulário de Meta */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4 text-primary" />
              Ranking de Corretores ({competencia})
            </CardTitle>
            <CardDescription>Ordenado por VGV realizado no período.</CardDescription>
          </CardHeader>
          <CardContent>
            {ranking.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum corretor ativo cadastrado.</p>
            ) : (
              <div className="grid gap-3">
                {ranking.map((r, i) => (
                  <div key={r.corretorId} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-bold">
                          {i + 1}
                        </span>
                        <span className="font-semibold">{r.nome}</span>
                        {r.medalha && (
                          <Badge variant="outline" className="text-[10px]">
                            {r.medalha}
                          </Badge>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="font-bold">{formatarMoeda(r.vgv)}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          ({r.vendas} {r.vendas === 1 ? "venda" : "vendas"} · {r.pastas}{" "}
                          {r.pastas === 1 ? "pasta" : "pastas"})
                        </span>
                      </div>
                    </div>
                    {r.metaVgv > 0 && (
                      <div className="mt-2">
                        <div className="flex justify-between text-[11px] text-muted-foreground">
                          <span>Meta VGV: {formatarMoeda(r.metaVgv)}</span>
                          <span className="font-medium text-foreground">{r.percentualVgv}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.min(100, r.percentualVgv)}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {r.metaPastas > 0 && (
                      <div className="mt-2">
                        <div className="flex justify-between text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <FolderUp className="size-3 text-amber-500" />
                            Meta de Pastas: {r.pastas} / {r.metaPastas}
                          </span>
                          <span
                            className={`font-medium ${
                              r.pastas >= r.metaPastas ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {r.percentualPastas}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full ${r.pastas >= r.metaPastas ? "bg-emerald-500" : "bg-amber-500"}`}
                            style={{ width: `${Math.min(100, r.percentualPastas)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="size-4 text-primary" />
              Definir Meta Mensal
            </CardTitle>
            <CardDescription>Configure a meta geral da empresa ou individual por corretor.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-3">
              <input type="hidden" name="competencia" value={competencia} />

              <div className="grid gap-1">
                <Label htmlFor="corretorId">Alvo da meta</Label>
                <select
                  id="corretorId"
                  name="corretorId"
                  value={alvo}
                  onChange={(e) => trocarAlvo(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="__EMPRESA__">Meta Geral da Empresa</option>
                  {corretores.map((c) => (
                    <option key={c.id} value={c.id}>
                      Corretor: {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-1">
                <Label htmlFor="metaVgv">Meta de VGV (R$)</Label>
                <Input
                  id="metaVgv"
                  name="metaVgv"
                  type="number"
                  min={0}
                  step="1000"
                  required
                  value={metaVgv}
                  onChange={(e) => setMetaVgv(e.target.value)}
                />
              </div>

              <div className="grid gap-1">
                <Label htmlFor="metaVendas">Meta de Vendas (unidades)</Label>
                <Input
                  id="metaVendas"
                  name="metaVendas"
                  type="number"
                  min={0}
                  step="1"
                  required
                  value={metaVendas}
                  onChange={(e) => setMetaVendas(e.target.value)}
                />
              </div>

              <div className="grid gap-1">
                <Label htmlFor="metaPastas" className="flex items-center justify-between">
                  <span>Meta de Pastas Subidas</span>
                  {!ehGestor && <span className="text-[10px] font-normal text-muted-foreground">Exclusivo do Gestor</span>}
                </Label>
                <Input
                  id="metaPastas"
                  name="metaPastas"
                  type="number"
                  min={0}
                  step="1"
                  disabled={!ehGestor}
                  value={metaPastas}
                  onChange={(e) => setMetaPastas(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Se o corretor não bater esta meta individual na virada do mês, ele vê o modal festivo com fogos de artifício.
                </p>
              </div>

              {mensagem && (
                <p
                  className={`rounded-md p-2 text-xs ${
                    mensagem.tipo === "ok"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-destructive/15 text-destructive"
                  }`}
                >
                  {mensagem.texto}
                </p>
              )}

              <Button type="submit" disabled={pendente}>
                {pendente ? "Salvando..." : "Salvar meta"}
              </Button>

              {ehGestor && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviaFesta(true)}
                  className="gap-1.5 text-xs"
                >
                  <PartyPopper className="size-3.5 text-amber-500" />
                  Visualizar modal de fogos (prévia)
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      </div>

      <ModalPromocaoFogos
        previaAberta={previaFesta}
        onFecharPrevia={() => setPreviaFesta(false)}
        alerta={{
          competencia,
          rotuloMes: competencia,
          pastasRealizadas: 2,
          metaPastas: Number(metaPastas) > 0 ? Number(metaPastas) : 5,
        }}
      />
    </div>
  );
}
