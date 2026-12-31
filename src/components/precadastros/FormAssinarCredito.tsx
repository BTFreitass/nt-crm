"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { assinarAutorizacaoCreditoPublicaAction } from "@/app/actions/precadastro-extras";
import { CanvasAssinatura } from "@/components/visitas/CanvasAssinatura";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormAssinarCredito({
  token,
  statusInicial,
  exigeCpf = false,
  assinaturaInicial,
  assinadoEmInicial,
  ipInicial,
}: {
  token: string;
  statusInicial: string;
  exigeCpf?: boolean;
  assinaturaInicial: string | null;
  assinadoEmInicial: string | null;
  ipInicial: string | null;
}) {
  const [assinado, setAssinado] = useState(statusInicial === "ASSINADO");
  const [assinaturaImg, setAssinaturaImg] = useState<string | null>(assinaturaInicial);
  const [rascunhoAssinatura, setRascunhoAssinatura] = useState<string | null>(null);
  const [cpf, setCpf] = useState("");
  const [assinadoEm, setAssinadoEm] = useState<string | null>(assinadoEmInicial);
  const [pendente, startTransition] = useTransition();

  function confirmar() {
    if (!rascunhoAssinatura) {
      toast.error("Por favor, assine no quadro acima antes de confirmar.");
      return;
    }
    if (exigeCpf && cpf.replace(/\D/g, "").length !== 11) {
      toast.error("Informe os 11 dígitos do seu CPF para confirmar a assinatura.");
      return;
    }
    startTransition(async () => {
      const r = await assinarAutorizacaoCreditoPublicaAction(token, rascunhoAssinatura, cpf);
      if (!r.ok) return void toast.error(r.erro);
      setAssinaturaImg(rascunhoAssinatura);
      setAssinadoEm(r.data.assinadoEm);
      setAssinado(true);
      toast.success("Autorização assinada com sucesso!");
    });
  }

  if (statusInicial === "CANCELADO" || statusInicial === "EXPIRADO") {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm text-amber-800 dark:text-amber-200">
        {statusInicial === "CANCELADO"
          ? "Este termo foi cancelado ou revogado."
          : "Este link de autorização expirou. Solicite um novo link ao seu corretor."}
      </div>
    );
  }

  if (assinado) {
    return (
      <div className="space-y-4 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-5" />
            <span className="font-semibold">Documento assinado digitalmente</span>
          </div>
          <Button type="button" size="sm" variant="outline" className="no-print" onClick={() => window.print()}>
            <Printer className="mr-1.5 size-3.5" /> Imprimir / Salvar PDF
          </Button>
        </div>
        {assinaturaImg && (
          <div className="rounded-lg border bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assinaturaImg} alt="Assinatura digital" className="mx-auto max-h-32 object-contain" />
          </div>
        )}
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-600" />
          Registrado em {assinadoEm ? new Date(assinadoEm).toLocaleString("pt-BR") : "agora"}
          {ipInicial ? ` · IP ${ipInicial}` : ""}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {exigeCpf && (
        <div className="grid gap-1 sm:max-w-xs">
          <Label htmlFor="cpf-credito" className="text-xs">
            Confirme seu CPF (11 dígitos) *
          </Label>
          <Input
            id="cpf-credito"
            value={cpf}
            onChange={(e) => setCpf(e.target.value)}
            placeholder="000.000.000-00"
            required
          />
        </div>
      )}
      <p className="text-xs font-medium text-muted-foreground">
        Assine abaixo com o dedo (celular) ou mouse para confirmar sua autorização:
      </p>
      <CanvasAssinatura onChange={setRascunhoAssinatura} />
      <Button type="button" disabled={pendente || !rascunhoAssinatura} onClick={confirmar} className="w-full sm:w-auto">
        {pendente && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        {pendente ? "Registrando assinatura..." : "Confirmar e assinar autorização"}
      </Button>
    </div>
  );
}
