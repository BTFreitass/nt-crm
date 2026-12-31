"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { excluirSituacaoAction, reordenarSituacoesAction, salvarSituacaoAction } from "@/app/actions/workflow";
import { CAMPOS_POR_PROCESSO } from "@/modules/workflow/workflow.campos";
import { PAINEIS } from "@/lib/paineis";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

type Situacao = {
  id: string;
  nome: string;
  cor: string;
  prazoHoras: number | null;
  finaliza: boolean;
  cancela: boolean;
  permiteAnexoEtapa: boolean;
  bloqueiaCorretor: boolean;
  camposObrigatorios: string[];
  documentosObrigatorios: string[];
  perfisPermitidos: Perfil[];
  emUso: number;
};
type Perfil = "GESTOR" | "COORDENADOR" | "IMOBILIARIA" | "CORRETOR" | "CORRESPONDENTE" | "CONSORCIO" | "PDV" | "CLIENTE";
const PERFIS_MOVER: Perfil[] = ["GESTOR", "COORDENADOR", "IMOBILIARIA", "CORRETOR", "CORRESPONDENTE", "CONSORCIO"];

type Form = Omit<Situacao, "id" | "emUso"> & { id: string | null };
const NOVO: Form = {
  id: null,
  nome: "",
  cor: "#3b82f6",
  prazoHoras: null,
  finaliza: false,
  cancela: false,
  permiteAnexoEtapa: false,
  bloqueiaCorretor: false,
  camposObrigatorios: [],
  documentosObrigatorios: [],
  perfisPermitidos: [],
};

function Linha({ s, campos, onEditar, onExcluir }: { s: Situacao; campos: Record<string, string>; onEditar: () => void; onExcluir: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-lg border bg-card p-3 ${isDragging ? "z-10 shadow-lg" : ""}`}
    >
      <button className="cursor-grab touch-none text-muted-foreground" aria-label={`Arrastar ${s.nome}`} {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <span className="size-4 shrink-0 rounded-full" style={{ background: s.cor }} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{s.nome}</p>
        <div className="mt-1 flex flex-wrap gap-1 text-xs text-muted-foreground">
          {s.prazoHoras && <Badge variant="outline">Prazo {s.prazoHoras}h</Badge>}
          {s.finaliza && <Badge className="bg-green-600 text-white">Finaliza</Badge>}
          {s.cancela && <Badge variant="destructive">Cancela</Badge>}
          {s.bloqueiaCorretor && <Badge variant="secondary">Bloqueia corretor</Badge>}
          {s.permiteAnexoEtapa && <Badge variant="outline">Anexo rápido</Badge>}
          {s.camposObrigatorios.map((c) => (
            <Badge key={c} variant="secondary">
              {campos[c] ?? c}
            </Badge>
          ))}
          {s.documentosObrigatorios.map((d) => (
            <Badge key={d} variant="outline">
              📎 {d}
            </Badge>
          ))}
          {s.perfisPermitidos.length > 0 && <Badge variant="outline">Só {s.perfisPermitidos.map((p) => PAINEIS[p].nome).join(", ")}</Badge>}
        </div>
      </div>
      <span className="hidden text-xs text-muted-foreground sm:inline">{s.emUso} registro(s)</span>
      <Button variant="ghost" size="icon" onClick={onEditar} aria-label={`Editar ${s.nome}`}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" onClick={onExcluir} aria-label={`Excluir ${s.nome}`}>
        <Trash2 />
      </Button>
    </div>
  );
}

export function EditorWorkflow({ processo, situacoes }: { processo: "LEAD" | "PRECADASTRO" | "RESERVA" | "REPASSE" | "COMISSAO"; situacoes: Situacao[] }) {
  const campos = CAMPOS_POR_PROCESSO[processo] ?? {};
  const router = useRouter();
  const [lista, setLista] = useState(situacoes);
  const [form, setForm] = useState<Form | null>(null);
  const [excluindo, setExcluindo] = useState<Situacao | null>(null);
  const [pendente, startTransition] = useTransition();
  const sensores = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function aoSoltar(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const anterior = lista;
    const nova = arrayMove(lista, lista.findIndex((s) => s.id === e.active.id), lista.findIndex((s) => s.id === e.over!.id));
    setLista(nova);
    startTransition(async () => {
      const r = await reordenarSituacoesAction(processo, nova.map((s) => s.id));
      if (!r.ok) {
        setLista(anterior);
        toast.error(r.erro);
      } else toast.success("Ordem salva.");
    });
  }

  function salvar() {
    if (!form) return;
    startTransition(async () => {
      const { id, ...dados } = form;
      const r = await salvarSituacaoAction(id, { ...dados, processo });
      if (!r.ok) return void toast.error(r.erro);
      toast.success(id ? "Situação atualizada." : "Situação criada.");
      setForm(null);
      router.refresh();
    });
  }

  function confirmarExclusao() {
    if (!excluindo) return;
    const alvo = excluindo;
    startTransition(async () => {
      const r = await excluirSituacaoAction(alvo.id);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Situação excluída.");
      setExcluindo(null);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardContent className="grid gap-2">
        <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoSoltar}>
          <SortableContext items={lista.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            {lista.map((s) => (
              <Linha key={s.id} s={s} campos={campos} onEditar={() => setForm({ ...s })} onExcluir={() => setExcluindo(s)} />
            ))}
          </SortableContext>
        </DndContext>
        <Button variant="outline" className="mt-2 w-fit" onClick={() => setForm({ ...NOVO })}>
          <Plus /> Nova situação
        </Button>
      </CardContent>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar situação" : "Nova situação"}</DialogTitle>
          </DialogHeader>
          {form && (
            <div className="grid gap-4">
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="nome">Nome</Label>
                  <Input id="nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="cor">Cor</Label>
                  <Input id="cor" type="color" className="w-16 p-1" value={form.cor} onChange={(e) => setForm({ ...form, cor: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="prazo">Prazo para sair desta situação (horas)</Label>
                <Input
                  id="prazo"
                  type="number"
                  min={1}
                  placeholder="Sem prazo"
                  value={form.prazoHoras ?? ""}
                  onChange={(e) => setForm({ ...form, prazoHoras: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.finaliza} onCheckedChange={(v) => setForm({ ...form, finaliza: v, cancela: v ? false : form.cancela })} />
                  Finaliza (venda)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.cancela} onCheckedChange={(v) => setForm({ ...form, cancela: v, finaliza: v ? false : form.finaliza })} />
                  Cancela (perdido)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.bloqueiaCorretor} onCheckedChange={(v) => setForm({ ...form, bloqueiaCorretor: v })} />
                  Bloquear movimentação/edição para Corretor
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.permiteAnexoEtapa} onCheckedChange={(v) => setForm({ ...form, permiteAnexoEtapa: v })} />
                  Permitir anexo rápido no card
                </label>
              </div>
              <div className="grid gap-2">
                <Label>Campos obrigatórios para entrar nesta situação</Label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(campos).map(([k, rotulo]) => (
                    <label key={k} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.camposObrigatorios.includes(k)}
                        onCheckedChange={(v) =>
                          setForm({
                            ...form,
                            camposObrigatorios: v ? [...form.camposObrigatorios, k] : form.camposObrigatorios.filter((c) => c !== k),
                          })
                        }
                      />
                      {rotulo}
                    </label>
                  ))}
                </div>
              </div>
              {processo !== "LEAD" && (
                <div className="grid gap-2">
                  <Label htmlFor="docs">Documentos obrigatórios (separados por vírgula)</Label>
                  <Input
                    id="docs"
                    placeholder="RG, CPF, Comprovante de renda"
                    defaultValue={form.documentosObrigatorios.join(", ")}
                    onChange={(e) => setForm({ ...form, documentosObrigatorios: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })}
                  />
                </div>
              )}
              <div className="grid gap-2">
                <Label>Quem pode mover para esta situação (nenhum marcado = todos)</Label>
                <div className="flex flex-wrap gap-4">
                  {PERFIS_MOVER.map((p) => (
                    <label key={p} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.perfisPermitidos.includes(p)}
                        onCheckedChange={(v) => setForm({ ...form, perfisPermitidos: v ? [...form.perfisPermitidos, p] : form.perfisPermitidos.filter((x) => x !== p) })}
                      />
                      {PAINEIS[p].nome}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={pendente}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo="Excluir situação do workflow?"
        descricao={excluindo ? `Tem certeza que deseja excluir "${excluindo.nome}"? Esta ação não pode ser desfeita.` : undefined}
        rotuloConfirmar="Excluir"
        destrutivo
        carregando={pendente}
        onConfirmar={confirmarExclusao}
      />
    </Card>
  );
}
