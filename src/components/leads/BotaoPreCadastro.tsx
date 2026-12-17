"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { criarPreCadastroAction } from "@/app/actions/precadastros";
import { BANCOS } from "@/modules/precadastros/precadastros.schema";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function BotaoPreCadastro({ perfil, base, leadId, renda }: { perfil: Perfil; base: string; leadId: string; renda: string }) {
  const router = useRouter();
  const [f, setF] = useState({ rendaComprovada: renda, fgts: "", entradaDisponivel: "", banco: "Caixa" });
  const [pendente, startTransition] = useTransition();
  const [avisoDuplicado, setAvisoDuplicado] = useState<string | null>(null);
  return (
    <>
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileCheck2 /> Criar pré-cadastro
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo pré-cadastro</DialogTitle>
          <DialogDescription>Envia o cliente para análise de crédito. O CPF precisa estar preenchido no lead.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {(
            [
              ["rendaComprovada", "Renda comprovada (R$)"],
              ["fgts", "FGTS (R$)"],
              ["entradaDisponivel", "Entrada disponível (R$)"],
            ] as const
          ).map(([k, r]) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={`npc-${k}`}>{r}</Label>
              <Input id={`npc-${k}`} inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </div>
          ))}
          <div className="grid gap-1.5">
            <Label htmlFor="npc-banco">Banco</Label>
            <select id="npc-banco" className={sel} value={f.banco} onChange={(e) => setF({ ...f, banco: e.target.value })}>
              {BANCOS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={pendente}
            onClick={() =>
              startTransition(async () => {
                const r = await criarPreCadastroAction(perfil, { leadId, ...f });
                if (!r.ok) {
                  if (/j[aá] existe|duplicad/i.test(r.erro)) {
                    setAvisoDuplicado(r.erro);
                    return;
                  }
                  return void toast.error(r.erro);
                }
                toast.success("Pré-cadastro criado.");
                router.push(`${base}/pre-cadastros/${r.data}`);
              })
            }
          >
            Criar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={!!avisoDuplicado} onOpenChange={(o) => !o && setAvisoDuplicado(null)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="size-5 shrink-0" /> Pasta já existe para este cliente
          </DialogTitle>
          <DialogDescription className="pt-1 text-sm text-foreground">{avisoDuplicado}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" onClick={() => setAvisoDuplicado(null)}>
            Entendi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
