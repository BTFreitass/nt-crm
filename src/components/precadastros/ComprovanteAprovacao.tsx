"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Download, ExternalLink, Eye, FileCheck2, FileUp, Loader2, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { enviarDocumentoAction, excluirDocumentoAction } from "@/app/actions/documentos";
import {
  TIPO_COMPROVANTE_APROVACAO,
  TIPO_COMPROVANTE_CONDICIONADO,
  TIPO_COMPROVANTE_RESTRICAO,
} from "@/modules/documentos/catalogo-pf-pj";
import { formatarDataHora } from "@/lib/format";
import { prepararArquivoUpload } from "@/lib/comprimir-imagem";
import { VisualizadorImagem } from "@/components/shared/VisualizadorImagem";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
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
  etapa: {
    tipoDoc: "Documento da etapa",
    cardCls: "border-indigo-500/40 bg-indigo-500/5",
    titleCls: "text-indigo-700 dark:text-indigo-300",
    iconCls: "text-indigo-500",
    btnCls: "bg-indigo-600 text-white hover:bg-indigo-700",
    titulo: "Documentos da etapa",
    subtitulo: "Anexe aqui os documentos ou comprovantes desta etapa do fluxo.",
    btnLabel: "Anexar documento",
    toastOk: "Documento da etapa anexado com sucesso!",
    modalPrefix: "Documento da etapa",
  },
} as const;

export function ComprovanteAprovacao({
  perfil,
  preCadastroId,
  podeAnexar,
  comprovantes,
  modo = "aprovado",
  nomeEtapa,
}: {
  perfil: Perfil;
  preCadastroId: string;
  podeAnexar: boolean;
  comprovantes: DocComprovante[];
  modo?: "aprovado" | "condicionado" | "restricao" | "etapa";
  nomeEtapa?: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pendente, startTransition] = useTransition();
  const [progresso, setProgresso] = useState<string | null>(null);
  const [visualizando, setVisualizando] = useState<DocComprovante | null>(null);
  const [excluindo, setExcluindo] = useState<DocComprovante | null>(null);

  const baseCfg = CONFIG_MODO[modo];
  const cfg =
    modo === "etapa" && nomeEtapa
      ? {
          ...baseCfg,
          tipoDoc: `Documento ${nomeEtapa}`,
          titulo: `Anexar documentos — ${nomeEtapa}`,
          subtitulo: `Anexe ou visualize aqui os PDFs e imagens referentes à etapa "${nomeEtapa}".`,
          btnLabel: `Anexar documento (${nomeEtapa})`,
          toastOk: `Documento de "${nomeEtapa}" anexado com sucesso!`,
          modalPrefix: `Documento ${nomeEtapa}`,
        }
      : baseCfg;
  const ehImagem = (nome: string) => /\.(jpe?g|png|webp|gif|bmp)$/i.test(nome);
  const ehPdf = (nome: string) => /\.pdf$/i.test(nome);

  function enviar(fd: FormData) {
    const arquivos = fd
      .getAll("arquivo")
      .filter((item): item is File => item instanceof File && item.size > 0);
    if (arquivos.length === 0) {
      toast.error("Escolha pelo menos um arquivo antes de enviar.");
      return;
    }

    startTransition(async () => {
      let enviados = 0;
      const falhas: string[] = [];
      try {
        for (let i = 0; i < arquivos.length; i++) {
          const bruto = arquivos[i];
          setProgresso(arquivos.length > 1 ? `Enviando ${i + 1}/${arquivos.length}...` : "Enviando...");
          const prep = await prepararArquivoUpload(bruto);
          if (!prep.ok) {
            falhas.push(`${bruto.name}: ${prep.erro}`);
            continue;
          }
          const individual = new FormData();
          individual.set("tipo", cfg.tipoDoc);
          individual.set("categoriaPessoa", "PROCESSO");
          individual.set("arquivo", prep.arquivo);

          const r = await enviarDocumentoAction(perfil, "PreCadastro", preCadastroId, individual);
          if (!r.ok) {
            falhas.push(`${bruto.name}: ${r.erro}`);
          } else {
            enviados++;
          }
        }

        if (enviados > 0) {
          toast.success(
            enviados === 1 ? cfg.toastOk : `${enviados} arquivos anexados com sucesso!`,
          );
          formRef.current?.reset();
          router.refresh();
        }
        if (falhas.length > 0) {
          toast.error(falhas.slice(0, 3).join(" · "), { duration: 8000 });
        }
      } catch {
        toast.error("Não foi possível enviar os arquivos (verifique a conexão ou se algum arquivo passa de 3,5 MB).", {
          duration: 7000,
        });
      } finally {
        setProgresso(null);
      }
    });
  }

  function confirmarExclusao() {
    if (!excluindo) return;
    const doc = excluindo;
    startTransition(async () => {
      const r = await excluirDocumentoAction(perfil, doc.id);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setExcluindo(null);
      toast.success("Documento movido para a lixeira.");
      router.refresh();
    });
  }

  return (
    <div className={`grid min-w-0 gap-3 rounded-lg border p-3.5 ${cfg.cardCls}`}>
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
        <ul className="grid min-w-0 gap-1.5">
          {comprovantes.map((c) => (
            <li
              key={c.id}
              className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border bg-background/80 px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <FileCheck2 className={`size-4 shrink-0 ${cfg.iconCls}`} />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setVisualizando(c)}
                    className="block max-w-full truncate text-left font-medium hover:text-primary hover:underline"
                  >
                    {c.nomeArquivo}
                  </button>
                  <span className="block truncate text-muted-foreground">
                    Anexado por {c.enviadoPor} · {formatarDataHora(c.criadoEm)}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => setVisualizando(c)}
                >
                  <Eye className="size-3.5" /> Visualizar
                </Button>
                <Button asChild size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs">
                  <a href={`/api/documentos/${c.id}?perfil=${perfil}&baixar=1`} download={c.nomeArquivo}>
                    <Download className="size-3.5" /> Baixar
                  </a>
                </Button>
                {podeAnexar && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pendente}
                    className="h-7 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    title="Excluir documento (move para a lixeira)"
                    onClick={() => setExcluindo(c)}
                  >
                    <Trash2 className="size-3.5" /> Excluir
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {podeAnexar && (
        <form ref={formRef} action={enviar} className="flex flex-wrap items-center gap-2">
          <Input name="arquivo" type="file" accept=".pdf,image/*" multiple required className="h-8 max-w-sm bg-background text-xs" />
          <Button type="submit" size="sm" disabled={pendente} className={`h-8 ${cfg.btnCls}`}>
            {pendente ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
            {progresso ?? (comprovantes.length > 0 ? "Anexar outro(s) comprovante(s)" : cfg.btnLabel)}
          </Button>
          <span className="text-[11px] text-muted-foreground">Selecione 1 ou vários arquivos de uma vez</span>
        </form>
      )}

      <Dialog open={!!visualizando} onOpenChange={(o) => !o && setVisualizando(null)}>
        <DialogContent className="flex max-h-[94vh] flex-col gap-3 sm:max-w-5xl">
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
                </div>
              </DialogHeader>
              {ehImagem(visualizando.nomeArquivo) ? (
                <VisualizadorImagem
                  key={visualizando.id}
                  src={`/api/documentos/${visualizando.id}?perfil=${perfil}`}
                  alt={visualizando.nomeArquivo}
                />
              ) : (
                <div className="flex min-h-[60vh] flex-1 items-center justify-center overflow-auto rounded-lg border bg-muted/40 p-3">
                  {ehPdf(visualizando.nomeArquivo) ? (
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
              )}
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

      <DialogoConfirmacao
        aberto={!!excluindo}
        onFechar={() => setExcluindo(null)}
        titulo="Mover documento para a lixeira?"
        descricao={excluindo ? `Deseja mover "${excluindo.nomeArquivo}" para a lixeira?` : undefined}
        rotuloConfirmar="Mover para lixeira"
        destrutivo
        carregando={pendente}
        onConfirmar={confirmarExclusao}
      />
    </div>
  );
}
