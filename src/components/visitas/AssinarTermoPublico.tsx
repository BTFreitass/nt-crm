"use client";

import { useState, useTransition } from "react";
import { Building2, CheckCircle2, FileSignature, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { assinarTermoVisitaPublicoAction } from "@/app/actions/visitas";
import { formatarDataHora } from "@/lib/format";
import { CanvasAssinatura } from "@/components/visitas/CanvasAssinatura";
import { Button } from "@/components/ui/button";

export function AssinarTermoPublico({
  token,
  termo,
}: {
  token: string;
  termo: {
    clienteNome: string;
    clienteCpf: string | null;
    empreendimentoNome: string;
    imovelDescricao: string | null;
    dataVisita: string;
    observacoes: string | null;
    assinaturaDataUrl: string | null;
    assinadoEm: string | null;
    empresaNome: string;
    empresaCor: string;
    corretorNome: string;
  };
}) {
  const [assinatura, setAssinatura] = useState<string | null>(termo.assinaturaDataUrl);
  const [assinadoEm, setAssinadoEm] = useState<string | null>(termo.assinadoEm);
  const [pendente, startTransition] = useTransition();

  function confirmar() {
    if (!assinatura) {
      toast.error("Desenhe sua assinatura no quadro acima antes de confirmar.");
      return;
    }
    startTransition(async () => {
      const r = await assinarTermoVisitaPublicoAction(token, assinatura);
      if (!r.ok) return void toast.error(r.erro);
      setAssinadoEm(r.data.assinadoEm);
      toast.success("Termo de Visita assinado com sucesso!");
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-xl overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="px-6 py-5 text-white" style={{ backgroundColor: termo.empresaCor || "#e3261c" }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide opacity-90">
            <Building2 className="size-4" /> {termo.empresaNome}
          </div>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold">
            <FileSignature className="size-5" /> Termo Digital de Visita
          </h1>
          <p className="mt-1 text-xs text-white/90">Corretor responsável: {termo.corretorNome}</p>
        </div>

        <div className="space-y-4 p-6 text-sm">
          <div className="space-y-1 rounded-xl border bg-slate-50 p-4 text-xs">
            <p><strong>Cliente:</strong> {termo.clienteNome}{termo.clienteCpf ? ` · CPF ${termo.clienteCpf}` : ""}</p>
            <p><strong>Imóvel / Empreendimento:</strong> {termo.empreendimentoNome}{termo.imovelDescricao ? ` — ${termo.imovelDescricao}` : ""}</p>
            <p><strong>Data da visita:</strong> {formatarDataHora(termo.dataVisita)}</p>
            {termo.observacoes && <p><strong>Observações:</strong> {termo.observacoes}</p>}
          </div>

          <p className="text-xs leading-relaxed text-slate-600">
            Declaro para os devidos fins que realizei a visita ao imóvel/empreendimento acima identificado com acompanhamento
            do corretor responsável, reconhecendo a intermediação imobiliária nesta data.
          </p>

          {assinadoEm ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="size-4" /> Termo assinado em {formatarDataHora(assinadoEm)}
              </p>
              {assinatura && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={assinatura} alt="Assinatura do cliente" className="mx-auto max-h-28 rounded bg-white p-2" />
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="print:hidden">
                <Printer className="mr-1.5 size-3.5" /> Salvar comprovante em PDF
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <CanvasAssinatura onChange={setAssinatura} />
              <Button type="button" disabled={pendente || !assinatura} onClick={confirmar} className="w-full">
                {pendente ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 size-4" />}
                Confirmar e assinar Termo de Visita
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
