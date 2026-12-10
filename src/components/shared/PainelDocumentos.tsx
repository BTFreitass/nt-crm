"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, CircleAlert, Download, ExternalLink, Eye, FileText, FileUp, Loader2, RotateCcw, RotateCw, Trash2, User, X, ZoomIn, ZoomOut } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { avaliarDocumentoAction, enviarDocumentoAction, excluirDocumentoAction } from "@/app/actions/documentos";
import {
  DOCUMENTOS_PF,
  DOCUMENTOS_PJ,
  DOCUMENTOS_PROCESSO,
  inferirCategoriaDocumento,
  type CategoriaDocumento,
} from "@/modules/documentos/catalogo-pf-pj";
import { formatarDataHora } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type DocLinha = {
  id: string;
  tipo: string;
  categoriaPessoa?: string;
  nomeArquivo: string;
  status: "PENDENTE" | "OK" | "RECUSADO";
  motivoRecusa: string | null;
  enviadoPor: string;
  enviadoPorId: string;
  criadoEm: string;
  tamanho: number | null;
};
export type ItemChecklist = { tipo: string; exigidoEm: string; status: "FALTA" | "PENDENTE" | "OK" | "RECUSADO" };

const STATUS = {
  PENDENTE: { nome: "Em análise", cls: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" },
  OK: { nome: "Aprovado", cls: "bg-green-100 text-green-900 dark:bg-green-900/40 dark:text-green-200" },
  RECUSADO: { nome: "Recusado", cls: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200" },
  FALTA: { nome: "Falta enviar", cls: "bg-muted text-muted-foreground" },
};
const CATEGORIA_ROTULO: Record<CategoriaDocumento, string> = {
  PF: "Pessoa Física",
  PJ: "Pessoa Jurídica",
  PROCESSO: "Processo / Imóvel",
};
const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";
const kb = (b: number | null) => (b ? (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`) : "");

function categoriaDoDoc(d: DocLinha): CategoriaDocumento {
  if (d.categoriaPessoa === "PF" || d.categoriaPessoa === "PJ" || d.categoriaPessoa === "PROCESSO") {
    return d.categoriaPessoa;
  }
  return inferirCategoriaDocumento(d.tipo);
}

export function PainelDocumentos({
  perfil,
  entidade,
  entidadeId,
  documentos,
  checklist,
  tipos,
  podeAvaliar,
  usuarioId,
  categoriaInicial = "PF",
}: {
  perfil: Perfil;
  entidade: "Lead" | "PreCadastro" | "Reserva" | "Repasse" | "Comissao";
  entidadeId: string;
  documentos: DocLinha[];
  checklist: ItemChecklist[];
  tipos: string[];
  podeAvaliar: boolean;
  usuarioId: string;
  categoriaInicial?: CategoriaDocumento;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [aba, setAba] = useState<CategoriaDocumento | "TODOS">(categoriaInicial);
  const [categoriaEnvio, setCategoriaEnvio] = useState<CategoriaDocumento>(categoriaInicial);
  const opcoesDaCategoria = (cat: CategoriaDocumento): string[] => {
    if (cat === "PF") return [...new Set([...DOCUMENTOS_PF, ...checklist.filter((c) => inferirCategoriaDocumento(c.tipo) === "PF").map((c) => c.tipo)])];
    if (cat === "PJ") return [...new Set([...DOCUMENTOS_PJ, ...checklist.filter((c) => inferirCategoriaDocumento(c.tipo) === "PJ").map((c) => c.tipo)])];
    return [...new Set([...DOCUMENTOS_PROCESSO, ...tipos.filter((t) => inferirCategoriaDocumento(t) === "PROCESSO")])];
  };
  const [tipo, setTipo] = useState(opcoesDaCategoria(categoriaInicial)[0] ?? tipos[0]);
  const [docs, setDocs] = useState(documentos);
  const [anteriorDocs, setAnteriorDocs] = useState(documentos);
  if (documentos !== anteriorDocs) {
    setAnteriorDocs(documentos);
    setDocs(documentos);
  }
  const [pendente, startTransition] = useTransition();
  const [visualizando, setVisualizando] = useState<DocLinha | null>(null);
  const [recusando, setRecusando] = useState<DocLinha | null>(null);
  const [motivoRecusa, setMotivoRecusa] = useState("");
  const [zoom, setZoom] = useState(100);
  const [rotacao, setRotacao] = useState(0);

  function abrirRecusa(doc: DocLinha) {
    setMotivoRecusa(doc.motivoRecusa ?? "");
    setRecusando(doc);
  }

  function abrirVisualizador(doc: DocLinha) {
    setZoom(100);
    setRotacao(0);
    setVisualizando(doc);
  }

  const ehImagem = (nome: string) => /\.(jpe?g|png|webp|gif|bmp)$/i.test(nome);
  const ehPdf = (nome: string) => /\.pdf$/i.test(nome);

  function trocarAba(nova: CategoriaDocumento | "TODOS") {
    setAba(nova);
    if (nova !== "TODOS") {
      setCategoriaEnvio(nova);
      const lista = opcoesDaCategoria(nova);
      if (lista[0]) setTipo(lista[0]);
    }
  }

  function trocarCategoriaEnvio(nova: CategoriaDocumento) {
    setCategoriaEnvio(nova);
    const lista = opcoesDaCategoria(nova);
    if (lista[0]) setTipo(lista[0]);
  }

  const qtdPF = docs.filter((d) => categoriaDoDoc(d) === "PF").length;
  const qtdPJ = docs.filter((d) => categoriaDoDoc(d) === "PJ").length;
  const qtdProc = docs.filter((d) => categoriaDoDoc(d) === "PROCESSO").length;
  const docsVisiveis = aba === "TODOS" ? docs : docs.filter((d) => categoriaDoDoc(d) === aba);

  function avaliarOtimista(docId: string, novoStatus: "PENDENTE" | "OK" | "RECUSADO", msg: string, motivo?: string, depois?: () => void) {
    const anterior = docs;
    setDocs((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status: novoStatus, motivoRecusa: novoStatus === "RECUSADO" ? (motivo ?? null) : null } : d)),
    );
    depois?.();
    startTransition(async () => {
      const r = await avaliarDocumentoAction(perfil, docId, novoStatus, motivo);
      if (!r.ok) {
        setDocs(anterior);
        return void toast.error(r.erro);
      }
      toast.success(msg);
    });
  }

  function excluirOtimista(docId: string) {
    const anterior = docs;
    setDocs((prev) => prev.filter((d) => d.id !== docId));
    startTransition(async () => {
      const r = await excluirDocumentoAction(perfil, docId);
      if (!r.ok) {
        setDocs(anterior);
        return void toast.error(r.erro);
      }
      toast.success("Documento excluído.");
    });
  }

  function rodar(fn: () => Promise<{ ok: true } | { ok: false; erro: string }>, msg: string, depois?: () => void) {
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.erro);
      toast.success(msg);
      depois?.();
      router.refresh();
    });
  }

  const tiposSelect = opcoesDaCategoria(categoriaEnvio);

  return (
    <div className="grid gap-5">
      {/* Abas PF / PJ / Processo / Todos */}
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <button
          type="button"
          onClick={() => trocarAba("PF")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            aba === "PF" ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 dark:text-primary-foreground/90",
          )}
        >
          <User className="size-3.5" /> Pessoa Física ({qtdPF})
        </button>
        <button
          type="button"
          onClick={() => trocarAba("PJ")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            aba === "PJ" ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 dark:text-primary-foreground/90",
          )}
        >
          <Building2 className="size-3.5" /> Pessoa Jurídica ({qtdPJ})
        </button>
        <button
          type="button"
          onClick={() => trocarAba("PROCESSO")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            aba === "PROCESSO" ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 dark:text-primary-foreground/90",
          )}
        >
          <FileText className="size-3.5" /> Processo / Imóvel ({qtdProc})
        </button>
        <button
          type="button"
          onClick={() => trocarAba("TODOS")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            aba === "TODOS" ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-primary/25 bg-primary/10 text-primary hover:bg-primary/20 dark:text-primary-foreground/90",
          )}
        >
          Todos ({docs.length})
        </button>
      </div>

      {checklist.length > 0 && (
        <div className="grid gap-2">
          <p className="text-sm font-medium">Checklist obrigatório da etapa</p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.tipo} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                {c.status === "OK" ? <Check className="size-4 text-green-600" /> : <CircleAlert className={cn("size-4", c.status === "FALTA" || c.status === "RECUSADO" ? "text-destructive" : "text-amber-500")} />}
                <span className="flex-1">
                  {c.tipo}
                  <span className="block text-xs text-muted-foreground">exigido em “{c.exigidoEm}”</span>
                </span>
                <span className={cn("rounded px-1.5 py-0.5 text-[11px]", STATUS[c.status].cls)}>{STATUS[c.status].nome}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        ref={form}
        className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[11rem_15rem_1fr_auto] sm:items-end"
        action={(fd) => rodar(() => enviarDocumentoAction(perfil, entidade, entidadeId, fd), "Documento enviado.", () => form.current?.reset())}
      >
        <div className="grid gap-1">
          <Label htmlFor="doc-cat" className="text-xs">
            Categoria (PF / PJ)
          </Label>
          <select
            id="doc-cat"
            name="categoriaPessoa"
            className={sel}
            value={categoriaEnvio}
            onChange={(e) => trocarCategoriaEnvio(e.target.value as CategoriaDocumento)}
          >
            <option value="PF">Pessoa Física (PF)</option>
            <option value="PJ">Pessoa Jurídica (PJ)</option>
            <option value="PROCESSO">Processo / Imóvel</option>
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="doc-tipo" className="text-xs">
            Tipo do documento
          </Label>
          <select id="doc-tipo" name="tipo" className={sel} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {tiposSelect.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="doc-arquivo" className="text-xs">
            Arquivo (PDF, JPG, PNG ou WEBP, até 3,5 MB)
          </Label>
          <Input id="doc-arquivo" name="arquivo" type="file" accept=".pdf,image/*" required />
        </div>
        <Button type="submit" disabled={pendente}>
          {pendente ? <Loader2 className="animate-spin" /> : <FileUp />} Enviar
        </Button>
      </form>

      {docsVisiveis.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Nenhum documento enviado nesta categoria ({aba === "TODOS" ? "Todos" : CATEGORIA_ROTULO[aba]}).
        </p>
      ) : (
        <ul className="grid gap-2">
          {docsVisiveis.map((d) => {
            const cat = categoriaDoDoc(d);
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-md border p-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => abrirVisualizador(d)}
                      className="text-left font-medium hover:text-primary hover:underline"
                    >
                      {d.tipo}
                    </button>
                    <Badge variant="secondary" className="text-[10px]">
                      {cat === "PF" ? "PF" : cat === "PJ" ? "PJ" : "Processo"}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.nomeArquivo} {kb(d.tamanho) && `· ${kb(d.tamanho)}`} · {d.enviadoPor} · {formatarDataHora(d.criadoEm)}
                  </p>
                  {d.motivoRecusa && <p className="text-xs text-destructive">Recusado: {d.motivoRecusa}</p>}
                </div>
                <Badge className={STATUS[d.status].cls} variant="outline">
                  {STATUS[d.status].nome}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Visualizar documento no sistema"
                  aria-label={`Visualizar ${d.tipo}`}
                  onClick={() => abrirVisualizador(d)}
                >
                  <Eye className="size-4" />
                </Button>
                <Button asChild variant="ghost" size="icon" title="Baixar documento" aria-label={`Baixar ${d.tipo}`}>
                  <a href={`/api/documentos/${d.id}?perfil=${perfil}&baixar=1`} download={d.nomeArquivo}>
                    <Download />
                  </a>
                </Button>
                {podeAvaliar && d.status !== "OK" && (
                  <Button variant="ghost" size="icon" title="Aprovar documento" aria-label={`Aprovar ${d.tipo}`} disabled={pendente} onClick={() => avaliarOtimista(d.id, "OK", "Documento aprovado.")}>
                    <Check className="text-green-600" />
                  </Button>
                )}
                {podeAvaliar && d.status !== "PENDENTE" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title={d.status === "OK" ? "Tirar aprovação (voltar para análise)" : "Voltar para análise"}
                    aria-label={d.status === "OK" ? `Tirar aprovação de ${d.tipo}` : `Voltar ${d.tipo} para análise`}
                    disabled={pendente}
                    onClick={() =>
                      avaliarOtimista(
                        d.id,
                        "PENDENTE",
                        d.status === "OK" ? "Aprovação removida (documento voltou para análise)." : "Documento voltou para análise.",
                      )
                    }
                  >
                    <RotateCcw className="size-4 text-amber-500" />
                  </Button>
                )}
                {podeAvaliar && d.status !== "RECUSADO" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Recusar documento"
                    aria-label={`Recusar ${d.tipo}`}
                    disabled={pendente}
                    onClick={() => abrirRecusa(d)}
                  >
                    <X className="text-destructive" />
                  </Button>
                )}
                {(d.enviadoPorId === usuarioId || perfil === "GESTOR") && (d.status !== "OK" || perfil === "GESTOR") && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Excluir ${d.tipo}`}
                    disabled={pendente}
                    onClick={() => confirm(`Excluir ${d.tipo}?`) && excluirOtimista(d.id)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Visualizador próprio de documentos (imagens com zoom/rotação e PDF embutido) */}
      <Dialog open={!!visualizando} onOpenChange={(o) => !o && setVisualizando(null)}>
        <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-4xl">
          {visualizando && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <div>
                    <DialogTitle className="flex items-center gap-2 text-base">
                      {visualizando.tipo}
                      <Badge className={STATUS[visualizando.status].cls} variant="outline">
                        {STATUS[visualizando.status].nome}
                      </Badge>
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      {visualizando.nomeArquivo} · {visualizando.enviadoPor} · {formatarDataHora(visualizando.criadoEm)}
                    </p>
                  </div>
                  {ehImagem(visualizando.nomeArquivo) && (
                    <div className="flex items-center gap-1">
                      <Button type="button" size="icon" variant="outline" className="size-8" title="Diminuir zoom" onClick={() => setZoom((z) => Math.max(50, z - 25))}>
                        <ZoomOut className="size-4" />
                      </Button>
                      <span className="w-11 text-center text-xs font-medium tabular-nums">{zoom}%</span>
                      <Button type="button" size="icon" variant="outline" className="size-8" title="Aumentar zoom" onClick={() => setZoom((z) => Math.min(250, z + 25))}>
                        <ZoomIn className="size-4" />
                      </Button>
                      <Button type="button" size="icon" variant="outline" className="size-8" title="Girar 90°" onClick={() => setRotacao((r) => (r + 90) % 360)}>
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
                    alt={visualizando.tipo}
                    style={{
                      transform: `scale(${zoom / 100}) rotate(${rotacao}deg)`,
                      transformOrigin: "center center",
                    }}
                    className="max-h-[65vh] max-w-full rounded object-contain transition-transform"
                  />
                ) : ehPdf(visualizando.nomeArquivo) ? (
                  <iframe
                    src={`/api/documentos/${visualizando.id}?perfil=${perfil}`}
                    title={visualizando.nomeArquivo}
                    className="h-[68vh] w-full rounded bg-white"
                  />
                ) : (
                  <div className="text-center text-sm text-muted-foreground">
                    <p>Pré-visualização não disponível para este formato de arquivo.</p>
                    <Button asChild size="sm" className="mt-3">
                      <a href={`/api/documentos/${visualizando.id}?perfil=${perfil}&baixar=1`} download={visualizando.nomeArquivo}>
                        <Download className="size-4" /> Baixar arquivo
                      </a>
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                <div className="flex flex-wrap gap-2">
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
                {podeAvaliar && (
                  <div className="flex flex-wrap gap-2">
                    {visualizando.status !== "OK" && (
                      <Button
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                        disabled={pendente}
                        onClick={() =>
                          avaliarOtimista(visualizando.id, "OK", "Documento aprovado.", undefined, () => setVisualizando(null))
                        }
                      >
                        <Check className="size-3.5" /> Aprovar documento
                      </Button>
                    )}
                    {visualizando.status !== "PENDENTE" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pendente}
                        onClick={() =>
                          avaliarOtimista(
                            visualizando.id,
                            "PENDENTE",
                            visualizando.status === "OK" ? "Aprovação removida (voltou para análise)." : "Documento voltou para análise.",
                            undefined,
                            () => setVisualizando(null),
                          )
                        }
                      >
                        <RotateCcw className="size-3.5 text-amber-500" /> {visualizando.status === "OK" ? "Tirar aprovação" : "Voltar para análise"}
                      </Button>
                    )}
                    {visualizando.status !== "RECUSADO" && (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={pendente}
                        onClick={() => abrirRecusa(visualizando)}
                      >
                        <X className="size-3.5" /> Recusar
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      {/* Modal de motivo da recusa de documento */}
      <Dialog open={!!recusando} onOpenChange={(o) => !o && setRecusando(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recusar documento</DialogTitle>
            <DialogDescription>
              {recusando ? `${recusando.tipo} (${recusando.nomeArquivo})` : ""} — informe o motivo da recusa para o corretor e o cliente corrigirem.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="doc-motivo-recusa">Motivo da recusa *</Label>
            <Textarea
              id="doc-motivo-recusa"
              autoFocus
              rows={3}
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
              placeholder="Ex.: Foto ilegível, documento cortado, comprovante fora da validade…"
            />
            {motivoRecusa.trim().length > 0 && motivoRecusa.trim().length < 3 && (
              <p className="text-xs text-destructive">Informe pelo menos 3 caracteres.</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRecusando(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pendente || motivoRecusa.trim().length < 3}
              onClick={() => {
                if (!recusando) return;
                const docId = recusando.id;
                const motivo = motivoRecusa.trim();
                avaliarOtimista(docId, "RECUSADO", "Documento recusado.", motivo, () => {
                  setRecusando(null);
                  setVisualizando(null);
                });
              }}
            >
              {pendente && <Loader2 className="size-4 animate-spin" />} Confirmar recusa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
