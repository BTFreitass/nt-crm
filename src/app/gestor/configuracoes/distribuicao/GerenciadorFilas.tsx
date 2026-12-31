"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pause, Play, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import { alternarMembroFilaAction, excluirFilaAction, salvarFilaAction } from "./actions";

type Opcao = { id: string; nome: string };
type FilaUI = {
  id: string;
  nome: string;
  empreendimentoId: string | null;
  empreendimentoNome: string | null;
  origem: string | null;
  ativa: boolean;
  prioridade: number;
  membros: {
    id: string;
    corretorId: string;
    corretorNome: string;
    corretorAtivo: boolean;
    ativo: boolean;
    recebidos: number;
    ultimoRecebidoEm: string | null;
  }[];
};

export function GerenciadorFilas({
  filas,
  empreendimentos,
  corretores,
}: {
  filas: FilaUI[];
  empreendimentos: Opcao[];
  corretores: Opcao[];
}) {
  const [pendente, startTransition] = useTransition();
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [empreendimentoId, setEmpreendimentoId] = useState("");
  const [origem, setOrigem] = useState("");
  const [prioridade, setPrioridade] = useState("0");
  const [ativa, setAtiva] = useState(true);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [excluindo, setExcluindo] = useState<FilaUI | null>(null);

  function limpar() {
    setEditandoId(null);
    setNome("");
    setEmpreendimentoId("");
    setOrigem("");
    setPrioridade("0");
    setAtiva(true);
    setSelecionados([]);
  }

  function carregar(f: FilaUI) {
    setEditandoId(f.id);
    setNome(f.nome);
    setEmpreendimentoId(f.empreendimentoId ?? "");
    setOrigem(f.origem ?? "");
    setPrioridade(String(f.prioridade));
    setAtiva(f.ativa);
    setSelecionados(f.membros.map((m) => m.corretorId));
  }

  function toggleCorretor(id: string) {
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await salvarFilaAction(editandoId, {
        nome,
        empreendimentoId: empreendimentoId || null,
        origem: origem || null,
        prioridade: Number(prioridade) || 0,
        ativa,
        corretorIds: selecionados,
      });
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(editandoId ? "Fila atualizada." : "Fila criada.");
      limpar();
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle className="text-base">{editandoId ? "Editar fila" : "Nova fila de distribuição"}</CardTitle>
          <CardDescription>
            Filas mais específicas (empreendimento + origem) têm prioridade sobre filas gerais. O rodízio entrega para quem recebeu há mais tempo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={salvar} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="fila-nome">Nome da fila</Label>
              <Input id="fila-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Roleta Site · Geral" required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fila-emp">Empreendimento (opcional)</Label>
              <select
                id="fila-emp"
                value={empreendimentoId}
                onChange={(e) => setEmpreendimentoId(e.target.value)}
                className="flex h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Qualquer empreendimento</option>
                {empreendimentos.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="fila-origem">Origem (opcional)</Label>
                <Input id="fila-origem" value={origem} onChange={(e) => setOrigem(e.target.value)} placeholder="Ex.: Site, Meta Ads" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="fila-prio">Prioridade</Label>
                <Input id="fila-prio" type="number" min={0} max={999} value={prioridade} onChange={(e) => setPrioridade(e.target.value)} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} />
              Fila ativa na roleta
            </label>
            <div className="grid gap-2">
              <Label>Corretores participantes ({selecionados.length})</Label>
              <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-md border p-2.5">
                {corretores.length === 0 && <p className="text-xs text-muted-foreground">Nenhum corretor ativo cadastrado.</p>}
                {corretores.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={selecionados.includes(c.id)} onChange={() => toggleCorretor(c.id)} />
                    <span>{c.nome}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={pendente}>
                <Plus className="size-4" /> {editandoId ? "Salvar alterações" : "Criar fila"}
              </Button>
              {editandoId && (
                <Button type="button" variant="outline" onClick={limpar}>
                  Cancelar
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:col-span-7 content-start">
        {filas.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Nenhuma fila cadastrada ainda. Crie uma fila geral ou por empreendimento para ativar a roleta automática de leads.
            </CardContent>
          </Card>
        ) : (
          filas.map((f) => (
            <Card key={f.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {f.nome}
                    <Badge variant={f.ativa ? "default" : "secondary"}>{f.ativa ? "Ativa" : "Inativa"}</Badge>
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {f.empreendimentoNome ?? "Todos os empreendimentos"} · {f.origem ?? "Todas as origens"} · Prioridade {f.prioridade}
                  </CardDescription>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => carregar(f)}>
                    Editar
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={pendente}
                    onClick={() => setExcluindo(f)}
                    title="Excluir fila"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {f.membros.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sem corretores vinculados.</p>
                ) : (
                  <div className="grid gap-2">
                    {f.membros.map((m) => (
                      <div key={m.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Users className="size-4 text-muted-foreground" />
                          <span className={m.ativo ? "font-medium" : "text-muted-foreground line-through"}>{m.corretorNome}</span>
                          <Badge variant="outline">{m.recebidos} leads</Badge>
                          {!m.corretorAtivo && <Badge variant="destructive">Usuário inativo</Badge>}
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={pendente}
                          onClick={() =>
                            startTransition(async () => {
                              const r = await alternarMembroFilaAction(f.id, m.corretorId, !m.ativo);
                              if (!r.ok) toast.error(r.erro);
                            })
                          }
                        >
                          {m.ativo ? (
                            <>
                              <Pause className="size-3.5" /> Pausar
                            </>
                          ) : (
                            <>
                              <Play className="size-3.5" /> Retomar
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
      <DialogoConfirmacao
        aberto={Boolean(excluindo)}
        onFechar={() => setExcluindo(null)}
        titulo="Excluir fila de distribuição?"
        descricao={`Tem certeza que deseja excluir a fila "${excluindo?.nome ?? ""}"? Leads novos não usarão mais esta roleta.`}
        rotuloConfirmar="Excluir fila"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindo) return;
          const alvo = excluindo;
          startTransition(async () => {
            const r = await excluirFilaAction(alvo.id);
            setExcluindo(null);
            if (!r.ok) toast.error(r.erro);
            else toast.success("Fila removida.");
          });
        }}
      />
    </div>
  );
}
