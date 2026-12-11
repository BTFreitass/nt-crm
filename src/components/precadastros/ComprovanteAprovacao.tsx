"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Download, ExternalLink, Eye, FileCheck2, FileUp, Loader2, RotateCw, XCircle, ZoomIn, ZoomOut } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { enviarDocumentoAction } from "@/app/actions/documentos";
import {
  TIPO_COMPROVANTE_APROVACAO,
  TIPO_COMPROVANTE_CONDICIONADO,
  TIPO_COMPROVANTE_RESTRICAO,
} from "@/modules/documentos/catalogo-pf-pj";
import { formatarDataHora } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export type DocComprovante = {
  id: string;
  nomeArquivo: string;
  enviadoPor: string;
  criadoEm: string;
};

const CONFIG_MODO = {
  aprovado: {
    tipoDoc: TIPO_COMPROVANTE_APROVACAO,
    cardCls: "border-emerald-500/40 bg-emerald-500/5",
    titleCls: "text-emerald-700 dark:text-emerald-300",
    iconCls: "text-emerald-500",
    btnCls: "bg-emerald-600 text-white hover:bg-emerald-700",
    titulo: "Comprovante de aprovação de crédito (Carta / Espelho do banco)",
    subtitulo: "Anexe aqui o PDF ou imagem que comprova a aprovação do crédito pelo banco/correspondente.",
    btnLabel: "Anexar comprovante de aprovação",
    toastOk: "Comprovante de aprovação anexado com sucesso!",
    modalPrefix: "Comprovante de aprovação",
  },
  condicionado: {
    tipoDoc: TIPO_COMPROVANTE_CONDICIONADO,
    cardCls: "border-amber-500/40 bg-amber-500/5",
    titleCls: "text-amber-700 dark:text-amber-300",
    iconCls: "text-amber-500",
    btnCls: "bg-amber-600 text-white hover:bg-amber-700",
    titulo: "Comprovante de crédito condicionado (Espelho / Condições do banco)",
    subtitulo: "Anexe aqui o PDF ou imagem do retorno condicionado pelo banco/correspondente.",
    btnLabel: "Anexar comprovante de condicionado",
    toastOk: "Comprovante de condicionado anexado com sucesso!",
    modalPrefix: "Comprovante de condicionado",
  },
  restricao: {
    tipoDoc: TIPO_COMPROVANTE_RESTRICAO,
    cardCls: "border-red-500/40 bg-red-500/5",
    titleCls: "text-red-700 dark:text-red-300",
    iconCls: "text-red-500",
    btnCls: "bg-red-600 text-white hover:bg-red-700",
    titulo: "Comprovante de restrição / reprovação (Retorno do banco)",
    subtitulo: "Anexe aqui o PDF ou imagem que comprova a restrição ou reprovação retornada pelo banco/correspondente.",
    btnLabel: "Anexar comprovante de restrição",
    toastOk: "Comprovante de restrição anexado com sucesso!",
    modalPrefix: "Comprovante de restrição",
  },
} as const;

export function ComprovanteAprovacao({
  perfil,
  preCadastroId,
  podeAnexar,
  comprovantes,
  modo = "aprovado",
}: {
  perfil: Perfil;
  preCadastroId: string;
  podeAnexar: boolean;
  comprovantes: DocComprovante[];
  modo?: "aprovado" | "condicionado" | "restricao";
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pendente, startTransition] = useTransition();
  const [visualizando, setVisualizando] = useState<DocComprovante | null>(null);
  const [zoom, setZoom] = useState(100);
  const [rotacao, setRotacao] = useState(0);

  const cfg = CONFIG_MODO[modo];
  const ehImagem = (nome: string) => /\.(jpe?g|png|webp|gif|bmp)$/i.test(nome);
  const ehPdf = (nome: string) => /\.pdf$/i.test(nome);

  function enviar(fd: FormData) {
    fd.set("tipo", cfg.tipoDoc);
    fd.set("categoriaPessoa", "PROCESSO");
    startTransition(async () => {
      const r = await enviarDocumentoAction(perfil, "PreCadastro", preCadastroId, fd);
      if (!r.ok) return void toast.error(r.erro);
      toast.success(cfg.toastOk);
      formRef.current?.reset();
      router.refresh();
    });
  }

  return (
    <div className={`grid gap-3 rounded-lg border p-3.5 ${cfg.cardCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {modo === "restricao" ? (
            <XCircle className={`size-4 ${cfg.iconCls}`} />
          ) : modo === "condicionado" ? (
            <AlertCircle className={`size-4 ${cfg.iconCls}`} />
          ) : (
            <CheckCircle2 className={`size-4 ${cfg.iconCls}`} />
          )}
          <div>
            <p className={`text-sm font-semibold ${cfg.titleCls}`}>{cfg.titulo}</p>
            <p className="text-xs text-muted-foreground">{cfg.subtitulo}</p>
          </div>
        </div>
      </div>

      {comprovantes.length > 0 && (
        <ul className="grid gap-1.5">
          {comprovantes.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background/80 px-3 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <FileCheck2 className={`size-4 shrink-0 ${cfg.iconCls}`} />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(100);
                      setRotacao(0);
                      setVisualizando(c);
                    }}
                    className="block truncate text-left font-medium hover:text-primary hover:underline"
                  >
                    {c.nomeArquivo}
                  </button>
                  <span className="text-muted-foreground">
                    Anexado por {c.enviadoPor} · {formatarDataHora(c.criadoEm)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => {
                    setZoom(100);
                    setRotacao(0);
                    setVisualizando(c);
                  }}
                >
                  <Eye className="size-3.5" /> Visualizar
                </Button>
                <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                  <a href={`/api/documentos/${c.id}?perfil=${perfil}&baixar=1`} download={c.nomeArquivo}>
                    <Download className="size-3.5" /> Baixar
                  </a>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {podeAnexar && (
        <form ref={formRef} action={enviar} className="flex flex-wrap items-center gap-2">
          <Input name="arquivo" type="file" accept=".pdf,image/*" required className="h-8 max-w-sm bg-background text-xs" />
          <Button type="submit" size="sm" disabled={pendente} className={`h-8 ${cfg.btnCls}`}>
            {pendente ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
            {comprovantes.length > 0 ? "Anexar outro comprovante" : cfg.btnLabel}
          </Button>
        </form>
      )}

      <Dialog open={!!visualizando} onOpenChange={(o) => !o && setVisualizando(null)}>
        <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-4xl">
          {visualizando && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <div>
                    <DialogTitle className="text-base">
                      {cfg.modalPrefix} · {visualizando.nomeArquivo}
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      Anexado por {visualizando.enviadoPor} · {formatarDataHora(visualizando.criadoEm)}
                    </p>
                  </div>
                  {ehImagem(visualizando.nomeArquivo) && (
                    <div className="flex items-center gap-1">
                      <Button type="button" size="icon" variant="outline" className="size-8" onClick={() => setZoom((z) => Math.max(50, z - 25))}>
                        <ZoomOut className="size-4" />
                      </Button>
                      <span className="w-11 text-center text-xs font-medium tabular-nums">{zoom}%</span>
                      <Button type="button" size="icon" variant="outline" className="size-8" onClick={() => setZoom((z) => Math.min(250, z + 25))}>
                        <ZoomIn className="size-4" />
                      </Button>
                      <Button type="button" size="icon" variant="outline" className="size-8" onClick={() => setRotacao((r) => (r + 90) % 360)}>
                        <RotateCw className="size-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </DialogHeader>
              <div className="flex min-h-[60vh] flex-1 items-center justify-center overflow-auto rounded-lg border bg-muted/40 p-3">
                {ehImagem(visualizando.nomeArquivo) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/documentos/${visualizando.id}?perfil=${perfil}`}
                    alt={visualizando.nomeArquivo}
                    style={{ transform: `scale(${zoom / 100}) rotate(${rotacao}deg)` }}
                    className="max-h-[65vh] max-w-full rounded object-contain transition-transform"
                  />
                ) : ehPdf(visualizando.nomeArquivo) ? (
                  <iframe
                    src={`/api/documentos/${visualizando.id}?perfil=${perfil}`}
                    title={visualizando.nomeArquivo}
                    className="h-[68vh] w-full rounded bg-white"
                  />
                ) : (
                  <Button asChild size="sm">
                    <a href={`/api/documentos/${visualizando.id}?perfil=${perfil}&baixar=1`} download={visualizando.nomeArquivo}>
                      <Download className="size-4" /> Baixar arquivo
                    </a>
                  </Button>
                )}
              </div>
              <div className="flex gap-2 border-t pt-2">
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/documentos/${visualizando.id}?perfil=${perfil}&baixar=1`} download={visualizando.nomeArquivo}>
                    <Download className="size-3.5" /> Baixar
                  </a>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={`/api/documentos/${visualizando.id}?perfil=${perfil}`} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-3.5" /> Abrir em nova aba
                  </a>
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
