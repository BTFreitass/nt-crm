"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Layers, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { criarBlocoAction, criarEtapaAction, criarLoteAction, excluirBlocoAction, excluirEtapaAction } from "@/app/actions/empreendimentos";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

type Etapa = { id: string; nome: string; blocos: { id: string; nome: string; unidades: number }[] };

const LOTE_VAZIO = { inicio: "1", fim: "10", prefixo: "", digitos: "2", tipologia: "", andar: "", areaPrivativa: "", areaTotal: "", areaTerreno: "" };

export function Estrutura({ empreendimentoId, etapas }: { empreendimentoId: string; etapas: Etapa[] }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [novaEtapa, setNovaEtapa] = useState("");
  const [novoBloco, setNovoBloco] = useState<Record<string, string>>({});
  const [lote, setLote] = useState<{ blocoId: string; nome: string } | null>(null);
  const [l, setL] = useState(LOTE_VAZIO);
  const [excluindo, setExcluindo] = useState<{ tipo: "etapa" | "bloco"; id: string; nome: string } | null>(null);

  function rodar(fn: () => Promise<{ ok: true; data?: unknown } | { ok: false; erro: string }>, msg: string | ((d: unknown) => string), depois?: () => void) {
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.erro);
      toast.success(typeof msg === "function" ? msg(r.data) : msg);
      depois?.();
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Estrutura: etapas, blocos/quadras e unidades</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {etapas.length === 0 && <p className="text-sm text-muted-foreground">Comece criando uma etapa.</p>}
        {etapas.map((et) => (
          <div key={et.id} className="rounded-lg border p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-medium">{et.nome}</p>
              <Button variant="ghost" size="icon" aria-label={`Excluir ${et.nome}`} onClick={() => setExcluindo({ tipo: "etapa", id: et.id, nome: et.nome })}>
                <Trash2 />
              </Button>
            </div>
            <div className="grid gap-2">
              {et.blocos.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                  <span className="font-medium">{b.nome}</span>
                  <span className="text-muted-foreground">{b.unidades} unidades</span>
                  <div className="ml-auto flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setL(LOTE_VAZIO);
                        setLote({ blocoId: b.id, nome: `${et.nome} · ${b.nome}` });
                      }}
                    >
                      <Layers /> Criar unidades em lote
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${b.nome}`} onClick={() => setExcluindo({ tipo: "bloco", id: b.id, nome: b.nome })}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  placeholder="Novo bloco ou quadra (ex.: Quadra A)"
                  value={novoBloco[et.id] ?? ""}
                  onChange={(e) => setNovoBloco({ ...novoBloco, [et.id]: e.target.value })}
                />
                <Button
                  variant="outline"
                  disabled={pendente || !(novoBloco[et.id] ?? "").trim()}
                  onClick={() => rodar(() => criarBlocoAction(et.id, novoBloco[et.id]), "Bloco criado.", () => setNovoBloco({ ...novoBloco, [et.id]: "" }))}
                >
                  <Plus /> Bloco
                </Button>
              </div>
            </div>
          </div>
        ))}
        <div className="flex gap-2">
          <Input placeholder="Nova etapa (ex.: Etapa 1)" value={novaEtapa} onChange={(e) => setNovaEtapa(e.target.value)} />
          <Button disabled={pendente || !novaEtapa.trim()} onClick={() => rodar(() => criarEtapaAction(empreendimentoId, novaEtapa), "Etapa criada.", () => setNovaEtapa(""))}>
            <Plus /> Etapa
          </Button>
        </div>
      </CardContent>

      <Dialog open={!!lote} onOpenChange={(o) => !o && setLote(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Criar unidades em lote</DialogTitle>
            <DialogDescription>{lote?.nome}. Números que já existem são ignorados.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ["inicio", "De nº"],
                  ["fim", "Até nº"],
                  ["prefixo", "Prefixo"],
                  ["digitos", "Dígitos"],
                ] as const
              ).map(([k, r]) => (
                <div key={k} className="grid gap-1">
                  <Label className="text-xs">{r}</Label>
                  <Input value={l[k]} onChange={(e) => setL({ ...l, [k]: e.target.value })} />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-[1fr_6rem] gap-2">
              <div className="grid gap-1">
                <Label className="text-xs">Tipologia</Label>
                <Input placeholder="Casa 2 quartos" value={l.tipologia} onChange={(e) => setL({ ...l, tipologia: e.target.value })} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Andar</Label>
                <Input value={l.andar} onChange={(e) => setL({ ...l, andar: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["areaPrivativa", "Área privativa (m²)"],
                  ["areaTotal", "Área total (m²)"],
                  ["areaTerreno", "Terreno (m²)"],
                ] as const
              ).map(([k, r]) => (
                <div key={k} className="grid gap-1">
                  <Label className="text-xs">{r}</Label>
                  <Input inputMode="decimal" value={l[k]} onChange={(e) => setL({ ...l, [k]: e.target.value.replace(",", ".") })} />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Prévia: {l.prefixo}
              {String(l.inicio).padStart(Number(l.digitos) || 1, "0")} até {l.prefixo}
              {String(l.fim).padStart(Number(l.digitos) || 1, "0")}
            </p>
          </div>
          <DialogFooter>
            <Button
              disabled={pendente}
              onClick={() =>
                lote &&
                rodar(
                  () => criarLoteAction({ ...l, blocoId: lote.blocoId }),
                  (d) => {
                    const r = d as { criadas: number; ignoradas: number };
                    return `${r.criadas} unidade(s) criada(s)${r.ignoradas ? `, ${r.ignoradas} já existiam` : ""}.`;
                  },
                  () => setLote(null),
                )
              }
            >
              Criar unidades
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo={excluindo?.tipo === "etapa" ? "Excluir etapa?" : "Excluir bloco?"}
        descricao={excluindo ? `Deseja excluir "${excluindo.nome}"? Esta ação não pode ser desfeita.` : undefined}
        rotuloConfirmar="Excluir"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindo) return;
          const alvo = excluindo;
          setExcluindo(null);
          if (alvo.tipo === "etapa") rodar(() => excluirEtapaAction(alvo.id), "Etapa excluída.");
          else rodar(() => excluirBlocoAction(alvo.id), "Bloco excluído.");
        }}
      />
    </Card>
  );
}
