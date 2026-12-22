"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSignature,
  Loader2,
  MapPin,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  gerarAutorizacaoCreditoAction,
  gerarLinkAcompanhamentoAction,
  lerDocumentoOcrAction,
} from "@/app/actions/precadastro-extras";
import { linkWhatsApp } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type DocResumo = {
  id: string;
  tipo: string;
  nomeArquivo: string;
  mimeType: string | null;
};

export function AcoesExtrasPasta({
  perfil,
  preCadastroId,
  clienteNome,
  telefone,
  documentos,
}: {
  perfil: Perfil;
  preCadastroId: string;
  clienteNome: string;
  telefone: string | null;
  documentos: DocResumo[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [ocrAberto, setOcrAberto] = useState(false);
  const [ocrDocId, setOcrDocId] = useState(documentos[0]?.id ?? "");
  const [ocrResultado, setOcrResultado] = useState<{ camposAtualizados: string[]; resumo: string } | null>(null);

  const [linkRastreio, setLinkRastreio] = useState<string | null>(null);
  const [linkLgpd, setLinkLgpd] = useState<{ url: string; status: string } | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const docsOcr = documentos.filter(
    (d) => (d.mimeType || "").startsWith("image/") || d.mimeType === "application/pdf",
  );

  function copiar(chave: string, texto: string) {
    void navigator.clipboard.writeText(texto);
    setCopiado(chave);
    toast.success("Link copiado!");
    setTimeout(() => setCopiado(null), 2000);
  }

  function gerarRastreio() {
    startTransition(async () => {
      const r = await gerarLinkAcompanhamentoAction(perfil, preCadastroId);
      if (!r.ok) return void toast.error(r.erro);
      const url = `${window.location.origin}/acompanhar/${r.data.token}`;
      setLinkRastreio(url);
      void navigator.clipboard.writeText(url);
      toast.success("Link de rastreio do cliente copiado!");
    });
  }

  function gerarLgpd() {
    startTransition(async () => {
      const r = await gerarAutorizacaoCreditoAction(perfil, preCadastroId);
      if (!r.ok) return void toast.error(r.erro);
      const url = `${window.location.origin}/assinar-credito/${r.data.token}`;
      setLinkLgpd({ url, status: r.data.status });
      void navigator.clipboard.writeText(url);
      toast.success(
        r.data.status === "ASSINADO"
          ? "Autorização LGPD já assinada! Link do comprovante copiado."
          : "Link de assinatura LGPD/Crédito copiado!",
      );
    });
  }

  function rodarOcr() {
    const alvo = ocrDocId || docsOcr[0]?.id;
    if (!alvo) return void toast.error("Anexe uma imagem ou PDF antes de usar o OCR por IA.");
    startTransition(async () => {
      setOcrResultado(null);
      const r = await lerDocumentoOcrAction(perfil, preCadastroId, alvo);
      if (!r.ok) return void toast.error(r.erro);
      const campos = r.data.camposAtualizados;
      setOcrResultado({
        camposAtualizados: campos,
        resumo: JSON.stringify(r.data.extraido, null, 2),
      });
      if (campos.length > 0) {
        toast.success(`IA preencheu automaticamente: ${campos.join(", ")}!`);
        router.refresh();
      } else {
        toast.info("Leitura concluída! Nenhum campo vazio precisou ser preenchido.");
      }
    });
  }

  const primeiroNome = clienteNome.split(" ")[0];

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-1.5">
        {/* Item 11: Baixar Pasta .ZIP */}
        {documentos.length > 0 && (
          <Button asChild type="button" size="sm" variant="outline">
            <a href={`/api/precadastros/${preCadastroId}/zip`} download>
              <Download className="mr-1.5 size-3.5" /> Baixar pasta (.ZIP)
            </a>
          </Button>
        )}

        {/* Item 12: OCR Inteligente IA */}
        {docsOcr.length > 0 && (
          <Dialog open={ocrAberto} onOpenChange={setOcrAberto}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="outline">
                <Sparkles className="mr-1.5 size-3.5 text-amber-500" /> Ler doc com IA
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Sparkles className="size-4 text-amber-500" /> Preenchimento Automático por IA (OCR)
                </DialogTitle>
                <DialogDescription>
                  Escolha um documento anexado (RG, CNH, holerite ou comprovante) para a IA extrair e preencher automaticamente os campos vazios do cliente.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <select
                  value={ocrDocId || docsOcr[0]?.id || ""}
                  onChange={(e) => setOcrDocId(e.target.value)}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {docsOcr.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.tipo} — {d.nomeArquivo}
                    </option>
                  ))}
                </select>
                <Button type="button" disabled={pendente} onClick={rodarOcr}>
                  {pendente && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                  Extrair dados e preencher ficha
                </Button>
                {ocrResultado && (
                  <div className="space-y-2 rounded-md border bg-muted/30 p-3 text-xs">
                    <p className="font-semibold">
                      {ocrResultado.camposAtualizados.length > 0
                        ? `Campos preenchidos: ${ocrResultado.camposAtualizados.join(", ")}`
                        : "Dados lidos (ficha já estava preenchida):"}
                    </p>
                    <pre className="max-h-48 overflow-auto rounded bg-background p-2 font-mono text-[11px]">
                      {ocrResultado.resumo}
                    </pre>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Item 13: Link de Rastreio do Cliente */}
        <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={gerarRastreio}>
          <MapPin className="mr-1.5 size-3.5 text-sky-500" /> Rastreio cliente
        </Button>

        {/* Item 14: Autorização LGPD / Consulta de Crédito */}
        <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={gerarLgpd}>
          <FileSignature className="mr-1.5 size-3.5 text-emerald-500" /> Autorização LGPD
        </Button>
      </div>

      {/* Links gerados com atalho WhatsApp */}
      {(linkRastreio || linkLgpd) && (
        <div className="flex flex-wrap justify-end gap-2 text-xs">
          {linkRastreio && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/30 bg-sky-500/5 px-2.5 py-1">
              <span className="font-medium text-sky-700 dark:text-sky-400">Rastreio:</span>
              <button type="button" onClick={() => copiar("rastreio", linkRastreio)} className="hover:underline">
                {copiado === "rastreio" ? <Check className="inline size-3" /> : <Copy className="inline size-3" />} Copiar
              </button>
              <a href={linkRastreio} target="_blank" rel="noreferrer" className="hover:underline">
                <ExternalLink className="inline size-3" /> Abrir
              </a>
              {linkWhatsApp(
                telefone,
                `Olá ${primeiroNome}! Acompanhe em tempo real o andamento da sua análise de crédito por este link:\n\n${linkRastreio}`,
              ) && (
                <a
                  href={
                    linkWhatsApp(
                      telefone,
                      `Olá ${primeiroNome}! Acompanhe em tempo real o andamento da sua análise de crédito por este link:\n\n${linkRastreio}`,
                    )!
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <MessageCircle className="inline size-3" /> WhatsApp
                </a>
              )}
            </div>
          )}

          {linkLgpd && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1">
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                LGPD ({linkLgpd.status === "ASSINADO" ? "Assinado ✓" : "Pendente"}):
              </span>
              <button type="button" onClick={() => copiar("lgpd", linkLgpd.url)} className="hover:underline">
                {copiado === "lgpd" ? <Check className="inline size-3" /> : <Copy className="inline size-3" />} Copiar
              </button>
              <a href={linkLgpd.url} target="_blank" rel="noreferrer" className="hover:underline">
                <ExternalLink className="inline size-3" /> Abrir
              </a>
              {linkWhatsApp(
                telefone,
                `Olá ${primeiroNome}! Para agilizarmos sua análise de crédito na Caixa, por favor assine digitalmente a Autorização LGPD neste link (leva 10 segundos):\n\n${linkLgpd.url}`,
              ) && (
                <a
                  href={
                    linkWhatsApp(
                      telefone,
                      `Olá ${primeiroNome}! Para agilizarmos sua análise de crédito na Caixa, por favor assine digitalmente a Autorização LGPD neste link (leva 10 segundos):\n\n${linkLgpd.url}`,
                    )!
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <MessageCircle className="inline size-3" /> WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
