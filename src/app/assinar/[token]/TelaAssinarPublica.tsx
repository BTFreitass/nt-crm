"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileSignature, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { CanvasAssinatura } from "@/components/visitas/CanvasAssinatura";
import { assinarDocumentoAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TelaAssinarPublica({
  token,
  status,
  signatarioNome,
  signatarioCpfMascarado,
  hashSha256,
  assinadoEm,
  assinaturaIp,
  assinaturaImagem,
}: {
  token: string;
  status: string;
  signatarioNome: string;
  signatarioCpfMascarado: string | null;
  hashSha256: string;
  assinadoEm: string | null;
  assinaturaIp: string | null;
  assinaturaImagem: string | null;
}) {
  const router = useRouter();
  // 7.8: Usa CanvasAssinatura (que converte a escala de coordenadas em telas de celular)
  const [assinaturaDataUrl, setAssinaturaDataUrl] = useState<string | null>(null);
  // Nunca pré-preenche o CPF em página pública (SEG-15): o signatário precisa digitá-lo para confirmar identidade.
  const [cpf, setCpf] = useState("");
  const [pendente, startTransition] = useTransition();

  function confirmar() {
    if (!assinaturaDataUrl) {
      toast.error("Desenhe sua assinatura no quadro antes de confirmar.");
      return;
    }
    startTransition(async () => {
      const res = await executarAcaoSegura(async () => {
        const r = await assinarDocumentoAction(token, { cpfConfirmado: cpf, assinaturaImagem: assinaturaDataUrl });
        return r.ok ? { ok: true as const, data: undefined } : r;
      });
      if (!res.ok) return void toast.error(res.erro);
      toast.success("Documento assinado com sucesso!");
      router.refresh();
    });
  }

  if (status === "CANCELADO" || status === "EXPIRADO") {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm text-amber-800 dark:text-amber-200">
        {status === "CANCELADO"
          ? "Este documento foi cancelado ou revogado pela empresa emissora."
          : "Este link de assinatura expirou. Solicite um novo link ao seu consultor."}
      </div>
    );
  }

  if (status === "ASSINADO") {
    return (
      <div className="grid gap-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-base font-bold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-5" /> Documento assinado eletronicamente
          </p>
          <Button size="sm" variant="outline" className="no-print gap-1.5" onClick={() => window.print()}>
            <Printer className="size-4" /> Imprimir comprovante PDF
          </Button>
        </div>
        {assinaturaImagem && (
          <div className="w-fit rounded-lg border bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assinaturaImagem} alt="Assinatura eletrônica" className="h-24 w-auto" />
          </div>
        )}
        <div className="grid gap-1 font-mono text-[11px] text-muted-foreground">
          <p className="flex items-center gap-1.5 text-foreground">
            <ShieldCheck className="size-4 text-emerald-600" />
            Trilha de Auditoria (MP 2.200-2/2001 · Lei 14.063/2020)
          </p>
          <p>Signatário: {signatarioNome} · CPF: {signatarioCpfMascarado ?? "—"}</p>
          <p>Data/Hora: {assinadoEm ? new Date(assinadoEm).toLocaleString("pt-BR") : "—"} · IP: {assinaturaIp ?? "—"}</p>
          <p className="break-all">Hash SHA-256: {hashSha256}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 rounded-xl border bg-muted/20 p-5">
      <div className="grid gap-1.5 sm:max-w-xs">
        <Label htmlFor="cpf-assinar" className="text-xs">
          Confirme seu CPF (somente números) *
        </Label>
        <Input
          id="cpf-assinar"
          value={cpf}
          onChange={(e) => setCpf(e.target.value)}
          placeholder="000.000.000-00"
          required
        />
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs">Desenhe sua assinatura abaixo (dedo ou mouse) *</Label>
        <div className="max-w-xl">
          <CanvasAssinatura onChange={setAssinaturaDataUrl} />
        </div>
      </div>

      <Button type="button" disabled={pendente} onClick={confirmar} className="w-fit gap-2">
        <FileSignature className="size-4" />
        {pendente ? "Registrando assinatura…" : "Confirmar e assinar documento"}
      </Button>
    </div>
  );
}
