"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, Copy, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { excluirCartaContempladaAction, salvarCartaContempladaAction } from "@/app/actions/consorcio-extras";
import { formatarMoeda } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export type CartaVitrineItem = {
  id: string;
  administradora: string;
  tipoBem: string;
  valorCredito: number;
  valorEntrada: number;
  parcelasRestantes: number;
  valorParcela: number;
  observacoes: string | null;
};

export function GerenciadorCartasContempladas({
  perfil,
  empresaSlug,
  cartas,
}: {
  perfil: Perfil;
  empresaSlug: string;
  cartas: CartaVitrineItem[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [administradora, setAdministradora] = useState("Embracon");
  const [tipoBem, setTipoBem] = useState("IMOVEL");
  const [valorCredito, setValorCredito] = useState("300000");
  const [valorEntrada, setValorEntrada] = useState("95000");
  const [parcelasRestantes, setParcelasRestantes] = useState("160");
  const [valorParcela, setValorParcela] = useState("1850");
  const [observacoes, setObservacoes] = useState("");
  const [excluindo, setExcluindo] = useState<CartaVitrineItem | null>(null);

  function adicionar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await salvarCartaContempladaAction(perfil, {
        administradora,
        tipoBem,
        valorCredito: Number(valorCredito),
        valorEntrada: Number(valorEntrada),
        parcelasRestantes: Number(parcelasRestantes),
        valorParcela: Number(valorParcela),
        observacoes,
      });
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Carta contemplada publicada na vitrine!");
      setObservacoes("");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4 text-primary" /> Vitrine de Cartas Contempladas à Venda ({cartas.length})
            </CardTitle>
            <CardDescription>
              Cadastre cartas contempladas com ágio e compartilhe a vitrine pública <code>/cartas/{empresaSlug}</code>.
            </CardDescription>
          </div>
          {empresaSlug && (
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(`${window.location.origin}/cartas/${empresaSlug}`);
                  toast.success("Link da vitrine de cartas copiado!");
                }}
              >
                <Copy className="mr-1 size-3.5" /> Copiar vitrine
              </Button>
              <Button asChild size="sm">
                <a href={`/cartas/${empresaSlug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1 size-3.5" /> Abrir vitrine
                </a>
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form onSubmit={adicionar} className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <Input value={administradora} onChange={(e) => setAdministradora(e.target.value)} placeholder="Administradora" required />
          <select value={tipoBem} onChange={(e) => setTipoBem(e.target.value)} className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="IMOVEL">Imóvel</option>
            <option value="VEICULO">Veículo</option>
          </select>
          <Input type="number" value={valorCredito} onChange={(e) => setValorCredito(e.target.value)} placeholder="Crédito R$" required />
          <Input type="number" value={valorEntrada} onChange={(e) => setValorEntrada(e.target.value)} placeholder="Entrada/Ágio R$" required />
          <Input type="number" value={parcelasRestantes} onChange={(e) => setParcelasRestantes(e.target.value)} placeholder="Parcelas rest." required />
          <Input type="number" value={valorParcela} onChange={(e) => setValorParcela(e.target.value)} placeholder="Valor parcela R$" required />
          <Input value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Observação opcional" className="sm:col-span-2 lg:col-span-4" />
          <Button type="submit" disabled={pendente} className="lg:col-span-2">
            {pendente ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Plus className="mr-1.5 size-4" />}
            Publicar carta
          </Button>
        </form>

        {cartas.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {cartas.map((c) => (
              <div key={c.id} className="flex items-start justify-between gap-2 rounded-lg border bg-muted/20 p-3 text-xs">
                <div>
                  <p className="font-semibold">{c.administradora} · {c.tipoBem === "VEICULO" ? "Veículo" : "Imóvel"}</p>
                  <p className="text-base font-bold text-primary">{formatarMoeda(c.valorCredito)}</p>
                  <p className="text-muted-foreground">
                    Entrada {formatarMoeda(c.valorEntrada)} · {c.parcelasRestantes}x {formatarMoeda(c.valorParcela)}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-7 text-destructive"
                  disabled={pendente}
                  onClick={() => setExcluindo(c)}
                  title="Remover carta da vitrine"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <DialogoConfirmacao
        aberto={Boolean(excluindo)}
        onFechar={() => setExcluindo(null)}
        titulo="Remover carta contemplada da vitrine?"
        descricao={`A carta ${excluindo ? `${excluindo.administradora} (${formatarMoeda(excluindo.valorCredito)})` : ""} será removida da vitrine pública.`}
        rotuloConfirmar="Remover carta"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindo) return;
          const alvo = excluindo;
          startTransition(async () => {
            const r = await excluirCartaContempladaAction(perfil, alvo.id);
            setExcluindo(null);
            if (!r.ok) return void toast.error(r.erro);
            toast.success("Carta removida da vitrine.");
            router.refresh();
          });
        }}
      />
    </Card>
  );
}
