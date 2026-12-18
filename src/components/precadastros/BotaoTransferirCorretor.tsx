"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { transferirCorretorPreCadastroAction } from "@/app/actions/precadastros";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export function BotaoTransferirCorretor({
  perfil,
  preCadastroId,
  clienteNome,
  corretorAtualId,
  corretorAtualNome,
  corretores,
}: {
  perfil: Perfil;
  preCadastroId: string;
  clienteNome: string;
  corretorAtualId: string;
  corretorAtualNome: string;
  corretores: Array<{ id: string; nome: string }>;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [novoCorretorId, setNovoCorretorId] = useState("");
  const [pendente, startTransition] = useTransition();

  const opcoes = corretores.filter((c) => c.id !== corretorAtualId);

  function confirmar() {
    if (!novoCorretorId) {
      toast.error("Selecione o corretor de destino.");
      return;
    }
    startTransition(async () => {
      const r = await transferirCorretorPreCadastroAction(perfil, preCadastroId, novoCorretorId);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      const destino = corretores.find((c) => c.id === novoCorretorId)?.nome ?? "novo corretor";
      toast.success(`${clienteNome} transferido(a) para ${destino}!`);
      setAberto(false);
      setNovoCorretorId("");
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          setNovoCorretorId(opcoes[0]?.id ?? "");
          setAberto(true);
        }}
        className="gap-1.5 text-xs"
        title="Transferir este cliente (pasta + lead) para outro corretor"
      >
        <ArrowLeftRight className="size-3.5" />
        Transferir corretor
      </Button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <ArrowLeftRight className="size-4 text-primary" />
              Transferir cliente para outro corretor
            </DialogTitle>
            <DialogDescription>
              Cliente: <strong className="text-foreground">{clienteNome}</strong> · Corretor atual:{" "}
              <strong className="text-foreground">{corretorAtualNome}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="select-novo-corretor" className="text-xs">
                Novo corretor responsável
              </Label>
              <select
                id="select-novo-corretor"
                value={novoCorretorId}
                onChange={(e) => setNovoCorretorId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecione um corretor...</option>
                {opcoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>
            <p className="rounded-md bg-muted/60 p-2.5 text-xs text-muted-foreground">
              Esta ação transfere automaticamente a <strong>pasta de pré-cadastro</strong>, o <strong>lead vinculado</strong> e as <strong>tarefas em aberto</strong> para o corretor selecionado, registrando no histórico.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={pendente || !novoCorretorId} onClick={confirmar}>
              {pendente ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <ArrowLeftRight className="mr-1.5 size-3.5" />}
              Confirmar transferência
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
