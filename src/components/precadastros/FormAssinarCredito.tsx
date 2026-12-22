"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { assinarAutorizacaoCreditoPublicaAction } from "@/app/actions/precadastro-extras";
import { CanvasAssinatura } from "@/components/visitas/CanvasAssinatura";
import { Button } from "@/components/ui/button";

export function FormAssinarCredito({
  token,
  statusInicial,
  assinaturaInicial,
  assinadoEmInicial,
  ipInicial,
}: {
  token: string;
  statusInicial: string;
  assinaturaInicial: string | null;
  assinadoEmInicial: string | null;
  ipInicial: string | null;
}) {
  const [assinado, setAssinado] = useState(statusInicial === "ASSINADO");
  const [assinaturaImg, setAssinaturaImg] = useState<string | null>(assinaturaInicial);
  const [rascunhoAssinatura, setRascunhoAssinatura] = useState<string | null>(null);
  const [assinadoEm, setAssinadoEm] = useState<string | null>(assinadoEmInicial);
  const [pendente, startTransition] = useTransition();

  function confirmar() {
    if (!rascunhoAssinatura) {
      toast.error("Por favor, assine no quadro acima antes de confirmar.");
      return;
    }
    startTransition(async () => {
      const r = await assinarAutorizacaoCreditoPublicaAction(token, rascunhoAssinatura);
      if (!r.ok) return void toast.error(r.erro);
      setAssinaturaImg(rascunhoAssinatura);
      setAssinadoEm(r.data.assinadoEm);
      setAssinado(true);
      toast.success("Autorização assinada com sucesso!");
    });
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
