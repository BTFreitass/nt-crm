"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarPlus, ExternalLink, Pencil, Receipt, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { StatusAssinatura } from "@/generated/prisma/enums";
import { PLANOS_SAAS } from "@/modules/saas/planos.regras";
import { formatarData, formatarMoeda } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import {
  atualizarEmpresaSaasAction,
  estenderTrialEmpresaSaasAction,
  excluirEmpresaSaasAction,
  gerarFaturaEmpresaSaasAction,
  renomearEmpresaSaasAction,
} from "./actions";

type EmpresaSuperUI = {
  id: string;
  nome: string;
  slug: string;
  tipo: string;
  plano: string;
  statusAssinatura: StatusAssinatura;
  valorMensal: number;
  ativa: boolean;
  trialAte: string | null;
  faturasAbertas: number;
  aceiteTermosEm: string | null;
  criadoEm: string;
  usuarios: number;
  leads: number;
  empreendimentos: number;
  reservas: number;
};

export function ListaEmpresasSuperAdmin({ empresas }: { empresas: EmpresaSuperUI[] }) {
  const [pendente, startTransition] = useTransition();
  const [editando, setEditando] = useState<{ id: string; nome: string; slug: string } | null>(null);
  const [excluindo, setExcluindo] = useState<EmpresaSuperUI | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"TODAS" | "ATIVAS" | "TRIAL" | "INADIMPLENTES">("TODAS");

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return empresas.filter((e) => {
      if (filtro === "ATIVAS" && (!e.ativa || e.statusAssinatura !== "ATIVA")) return false;
      if (filtro === "TRIAL" && e.statusAssinatura !== "TRIAL") return false;
      if (filtro === "INADIMPLENTES" && e.ativa && e.statusAssinatura !== "INADIMPLENTE") return false;
      if (!q) return true;
      return e.nome.toLowerCase().includes(q) || e.slug.toLowerCase().includes(q);
    });
  }, [empresas, busca, filtro]);

  function atualizar(id: string, dados: { plano?: string; ativa?: boolean; statusAssinatura?: StatusAssinatura; bloqueadaMotivo?: string | null }) {
    startTransition(async () => {
      const r = await atualizarEmpresaSaasAction(id, dados);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Empresa atualizada.");
    });
  }

  function salvarEdicao() {
    if (!editando) return;
    startTransition(async () => {
      const r = await renomearEmpresaSaasAction(editando.id, editando.nome, editando.slug);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Nome e slug da empresa atualizados!");
      setEditando(null);
    });
  }

  function confirmarExclusao() {
    if (!excluindo) return;
    const alvo = excluindo;
    startTransition(async () => {
      const r = await excluirEmpresaSaasAction(alvo.id);
      if (!r.ok) return void toast.error(r.erro);
      setExcluindo(null);
      toast.success(`Empresa "${alvo.nome}" excluída.`);
    });
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["TODAS", "Todas"],
              ["ATIVAS", "Ativas"],
              ["TRIAL", "Trial"],
              ["INADIMPLENTES", "Inadimplentes / Bloq."],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFiltro(k)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filtro === k ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar empresa ou slug..."
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {filtradas.map((e) => (
        <Card key={e.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
            <div>
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {e.nome}
                <Badge variant={e.ativa ? "default" : "destructive"}>{e.ativa ? "Ativa" : "Bloqueada"}</Badge>
                <Badge variant="outline">{e.statusAssinatura}</Badge>
                {e.faturasAbertas > 0 && (
                  <Badge variant="secondary" className="text-[10px]">
                    {e.faturasAbertas} fatura(s) em aberto
                  </Badge>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                slug: <code>{e.slug}</code> · {e.tipo} · {e.usuarios} usuário(s) · {e.leads} lead(s) · {e.empreendimentos} empreendimento(s) ·{" "}
                {e.reservas} reserva(s)
              </p>
              <p className="text-xs text-muted-foreground">
                Criada em {formatarData(new Date(e.criadoEm))} · Mensalidade: <strong>{formatarMoeda(e.valorMensal)}</strong>
                {e.trialAte ? ` · Trial até ${formatarData(new Date(e.trialAte))}` : ""}
                {e.aceiteTermosEm ? ` · LGPD aceita em ${formatarData(new Date(e.aceiteTermosEm))}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={e.plano}
                disabled={pendente}
                onChange={(ev) => atualizar(e.id, { plano: ev.target.value, statusAssinatura: ev.target.value === "teste" ? "TRIAL" : "ATIVA" })}
                className="h-8 rounded-md border bg-background px-2 text-xs"
              >
                {PLANOS_SAAS.map((p) => (
                  <option key={p.codigo} value={p.codigo}>
                    {p.nome}
                  </option>
                ))}
              </select>
              {e.statusAssinatura === "TRIAL" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pendente}
                  title="Estender período de avaliação por +14 dias"
                  onClick={() =>
                    startTransition(async () => {
                      const r = await estenderTrialEmpresaSaasAction(e.id);
                      if (!r.ok) return void toast.error(r.erro);
                      toast.success(`Trial de "${e.nome}" estendido por +14 dias!`);
                    })
                  }
                >
                  <CalendarPlus className="size-3.5" /> +14d Trial
                </Button>
              )}
              {e.valorMensal > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pendente}
                  title="Gerar fatura do mês atual para esta empresa"
                  onClick={() =>
                    startTransition(async () => {
                      const r = await gerarFaturaEmpresaSaasAction(e.id);
                      if (!r.ok) return void toast.error(r.erro);
                      toast.success(`Fatura do mês gerada para "${e.nome}"!`);
                    })
                  }
                >
                  <Receipt className="size-3.5" /> Gerar fatura
                </Button>
              )}
              <Button asChild size="sm" variant="outline" title="Abrir site exclusivo de login desta empresa">
                <a href={`/entrar/${e.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-3.5" /> Site Login
                </a>
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pendente}
                title="Renomear empresa / alterar slug"
                onClick={() => setEditando({ id: e.id, nome: e.nome, slug: e.slug })}
              >
                <Pencil className="size-3.5" /> Editar
              </Button>
              <Button
                size="sm"
                variant={e.ativa ? "destructive" : "outline"}
                disabled={pendente}
                onClick={() =>
                  atualizar(e.id, {
                    ativa: !e.ativa,
                    statusAssinatura: e.ativa ? "INADIMPLENTE" : "ATIVA",
                    bloqueadaMotivo: e.ativa ? "Bloqueada pelo Super-Admin" : null,
                  })
                }
              >
                {e.ativa ? "Bloquear" : "Liberar"}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-muted-foreground hover:text-destructive"
                disabled={pendente}
                title="Excluir empresa permanentemente"
                aria-label={`Excluir ${e.nome}`}
                onClick={() => setExcluindo(e)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <Dialog open={!!editando} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar empresa</DialogTitle>
          </DialogHeader>
          {editando && (
            <div className="grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="sa-nome">Nome da empresa</Label>
                <Input
                  id="sa-nome"
                  value={editando.nome}
                  onChange={(ev) => setEditando({ ...editando, nome: ev.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sa-slug">Slug (Vitrine pública /vitrine/slug)</Label>
                <Input
                  id="sa-slug"
                  value={editando.slug}
                  onChange={(ev) => setEditando({ ...editando, slug: ev.target.value })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>
              Cancelar
            </Button>
            <Button disabled={pendente} onClick={salvarEdicao}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo="Excluir empresa permanentemente?"
        descricao={
          excluindo
            ? `Tem certeza que deseja excluir "${excluindo.nome}" e TODOS os seus usuários, leads, reservas e documentos? Esta ação é irreversível.`
            : undefined
        }
        rotuloConfirmar="Excluir empresa"
        destrutivo
        carregando={pendente}
        onConfirmar={confirmarExclusao}
      />
    </div>
  );
}
