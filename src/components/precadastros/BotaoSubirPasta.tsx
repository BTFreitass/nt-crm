"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, FolderPlus } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { criarPreCadastroAction } from "@/app/actions/precadastros";
import { BANCOS } from "@/modules/precadastros/precadastros.schema";
import { mascaraMoeda } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export interface OpcaoLeadPasta {
  id: string;
  nome: string;
  renda: string;
  empreendimentoId: string | null;
}

/** Botão "+ Subir pasta (Novo pré-cadastro)" direto no topo da tela de Pré-cadastros. */
export function BotaoSubirPasta({
  perfil,
  base,
  leads,
  empreendimentos,
  correspondentes,
}: {
  perfil: Perfil;
  base: string;
  leads: OpcaoLeadPasta[];
  empreendimentos: { id: string; nome: string }[];
  correspondentes: { id: string; razaoSocial: string }[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, startTransition] = useTransition();
  const [avisoDuplicado, setAvisoDuplicado] = useState<string | null>(null);
  const [f, setF] = useState({
    leadId: leads[0]?.id ?? "",
    empreendimentoId: leads[0]?.empreendimentoId ?? empreendimentos[0]?.id ?? "",
    correspondenteId: correspondentes[0]?.id ?? "",
    rendaComprovada: leads[0]?.renda ?? "",
    fgts: "",
    entradaDisponivel: "",
    banco: "Caixa",
  });

  function aoTrocarLead(leadId: string) {
    const achado = leads.find((l) => l.id === leadId);
    setF((prev) => ({
      ...prev,
      leadId,
      rendaComprovada: achado?.renda || prev.rendaComprovada,
      empreendimentoId: achado?.empreendimentoId || prev.empreendimentoId,
    }));
  }

  return (
    <>
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button size="sm">
          <FolderPlus className="size-4" /> Subir pasta
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Subir nova pasta (Pré-cadastro)</DialogTitle>
          <DialogDescription>
            Selecione o cliente e os dados financeiros para enviar à análise de crédito do correspondente.
          </DialogDescription>
        </DialogHeader>
        {leads.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum lead com CPF disponível para subir pasta. Cadastre o CPF na ficha do lead primeiro.
          </p>
        ) : (
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="sp-lead">Cliente (Lead)</Label>
              <select
                id="sp-lead"
                className={sel}
                value={f.leadId}
                onChange={(e) => aoTrocarLead(e.target.value)}
              >
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="sp-emp">Empreendimento</Label>
                <select
                  id="sp-emp"
                  className={sel}
                  value={f.empreendimentoId}
                  onChange={(e) => setF({ ...f, empreendimentoId: e.target.value })}
                >
                  <option value="">Padrão do lead</option>
                  {empreendimentos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sp-corr">Correspondente (CCA)</Label>
                <select
                  id="sp-corr"
                  className={sel}
                  value={f.correspondenteId}
                  onChange={(e) => setF({ ...f, correspondenteId: e.target.value })}
                >
                  <option value="">Definir depois</option>
                  {correspondentes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razaoSocial}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="sp-renda">Renda (R$)</Label>
                <Input
                  id="sp-renda"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={f.rendaComprovada}
                  onChange={(e) => setF({ ...f, rendaComprovada: mascaraMoeda(e.target.value) })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sp-fgts">FGTS (R$)</Label>
                <Input
                  id="sp-fgts"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={f.fgts}
                  onChange={(e) => setF({ ...f, fgts: mascaraMoeda(e.target.value) })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sp-ent">Entrada (R$)</Label>
                <Input
                  id="sp-ent"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={f.entradaDisponivel}
                  onChange={(e) => setF({ ...f, entradaDisponivel: mascaraMoeda(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sp-banco">Banco</Label>
              <select
                id="sp-banco"
                className={sel}
                value={f.banco}
                onChange={(e) => setF({ ...f, banco: e.target.value })}
              >
                {BANCOS.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button
            disabled={pendente || !f.leadId}
            onClick={() =>
              startTransition(async () => {
                const r = await criarPreCadastroAction(perfil, {
                  leadId: f.leadId,
                  empreendimentoId: f.empreendimentoId || undefined,
                  correspondenteId: f.correspondenteId || undefined,
                  rendaComprovada: f.rendaComprovada,
                  fgts: f.fgts,
                  entradaDisponivel: f.entradaDisponivel,
                  banco: f.banco,
                });
                if (!r.ok) {
                  if (/j[aá] existe|duplicad/i.test(r.erro)) {
                    setAberto(false);
                    setAvisoDuplicado(r.erro);
                    return;
                  }
                  return void toast.error(r.erro);
                }
                toast.success("Pasta criada! Agora você pode anexar os documentos.");
                setAberto(false);
                router.push(`${base}/pre-cadastros/${r.data}`);
              })
            }
          >
            Criar pasta e subir documentos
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
