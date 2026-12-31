"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronLeft, ChevronRight, CircleAlert, Columns2, Download, ExternalLink, Eye, FileText, FileUp, Loader2, Pencil, RotateCcw, Trash2, User, X } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  avaliarDocumentoAction,
  enviarDocumentoAction,
  excluirDocumentoAction,
  excluirDocumentoDefinitivoAction,
  listarLixeiraDocumentosAction,
  renomearDocumentoAction,
  restaurarDocumentoAction,
} from "@/app/actions/documentos";
import {
  DOCUMENTOS_PF,
  DOCUMENTOS_PJ,
  DOCUMENTOS_PROCESSO,
  inferirCategoriaDocumento,
  type CategoriaDocumento,
} from "@/modules/documentos/catalogo-pf-pj";
import { formatarDataHora } from "@/lib/format";
import { prepararArquivoUpload } from "@/lib/comprimir-imagem";
import { cn } from "@/lib/utils";
import { VisualizadorImagem } from "@/components/shared/VisualizadorImagem";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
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
  const [aba, setAba] = useState<CategoriaDocumento | "TODOS" | "LIXEIRA">(categoriaInicial);
  const [lixeira, setLixeira] = useState<Array<DocLinha & { excluidoEm: string | null; excluidoPorNome: string | null }> | null>(null);
  const [carregandoLixeira, setCarregandoLixeira] = useState(false);
  const podeLixeira = perfil === "GESTOR";
  const [categoriaEnvio, setCategoriaEnvio] = useState<CategoriaDocumento>(categoriaInicial);
  const opcoesDaCategoria = (cat: CategoriaDocumento): string[] => {
    if (cat === "PF") return [...new Set([...DOCUMENTOS_PF, ...checklist.filter((c) => inferirCategoriaDocumento(c.tipo) === "PF").map((c) => c.tipo)])];
    if (cat === "PJ") return [...new Set([...DOCUMENTOS_PJ, ...checklist.filter((c) => inferirCategoriaDocumento(c.tipo) === "PJ").map((c) => c.tipo)])];
    return [...new Set([...DOCUMENTOS_PROCESSO, ...tipos.filter((t) => inferirCategoriaDocumento(t) === "PROCESSO")])];
  };
  const [tipo, setTipo] = useState(opcoesDaCategoria(categoriaInicial)[0] ?? tipos[0]);
  const [docs, setDocs] = useState(documentos);
  const [anteriorDocs, setAnteriorDocs] = useState(documentos);
  const [excluindoDoc, setExcluindoDoc] = useState<{ id: string; tipo: string; definitivo: boolean } | null>(null);
  if (documentos !== anteriorDocs) {
    setAnteriorDocs(documentos);
    setDocs(documentos);
  }
  const [pendente, startTransition] = useTransition();
  const [progressoEnvio, setProgressoEnvio] = useState<string | null>(null);
  const [visualizandoId, setVisualizandoId] = useState<string | null>(null);
  const [comparando, setComparando] = useState(false);
  const [segundoDocId, setSegundoDocId] = useState<string | null>(null);
  const [recusando, setRecusando] = useState<DocLinha | null>(null);
  const [motivoRecusa, setMotivoRecusa] = useState("");
  const [renomeando, setRenomeando] = useState<DocLinha | null>(null);
  const [novaCategoria, setNovaCategoria] = useState<CategoriaDocumento>("PF");
  const [tipoSelecionado, setTipoSelecionado] = useState("");
  const [novoTipoPersonalizado, setNovoTipoPersonalizado] = useState("");
  const [novoNomeArquivo, setNovoNomeArquivo] = useState("");

  function abrirRecusa(doc: DocLinha) {
    setMotivoRecusa(doc.motivoRecusa ?? "");
    setRecusando(doc);
  }

  function abrirRenomear(doc: DocLinha) {
    const cat = categoriaDoDoc(doc);
    const opcoes = opcoesDaCategoria(cat);
    setNovaCategoria(cat);
    if (opcoes.includes(doc.tipo)) {
      setTipoSelecionado(doc.tipo);
      setNovoTipoPersonalizado("");
    } else {
      setTipoSelecionado("__CUSTOM__");
      setNovoTipoPersonalizado(doc.tipo);
    }
    setNovoNomeArquivo(doc.nomeArquivo);
    setRenomeando(doc);
  }

  function abrirVisualizador(doc: DocLinha) {
    setVisualizandoId(doc.id);
    setComparando(false);
    setSegundoDocId(null);
  }

  function fecharVisualizador() {
    setVisualizandoId(null);
    setComparando(false);
    setSegundoDocId(null);
  }

  const ehImagem = (nome: string) => /\.(jpe?g|png|webp|gif|bmp)$/i.test(nome);
  const ehPdf = (nome: string) => /\.pdf$/i.test(nome);

  async function carregarLixeira() {
    setCarregandoLixeira(true);
    try {
      const r = await listarLixeiraDocumentosAction(perfil, entidade, entidadeId);
      if (r.ok) setLixeira(r.data);
      else toast.error(r.erro);
    } finally {
      setCarregandoLixeira(false);
    }
  }

  function trocarAba(nova: CategoriaDocumento | "TODOS" | "LIXEIRA") {
    setAba(nova);
    if (nova === "LIXEIRA") {
      void carregarLixeira();
      return;
    }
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
  const docsVisiveis = aba === "TODOS" || aba === "LIXEIRA" ? docs : docs.filter((d) => categoriaDoDoc(d) === aba);

  const listaModal = docsVisiveis.length > 0 ? docsVisiveis : docs;
  const indiceAtual = visualizandoId ? listaModal.findIndex((d) => d.id === visualizandoId) : -1;
  const visualizando =
    indiceAtual >= 0 ? listaModal[indiceAtual] : visualizandoId ? (docs.find((d) => d.id === visualizandoId) ?? null) : null;
  const segundoDoc = comparando && segundoDocId ? (docs.find((d) => d.id === segundoDocId) ?? null) : null;

  function alternarComparar() {
    if (!visualizando) return;
    if (comparando) {
      setComparando(false);
      return;
    }
    const proximo =
      listaModal[indiceAtual + 1] ??
      listaModal[indiceAtual - 1] ??
      docs.find((d) => d.id !== visualizando.id) ??
      visualizando;
    setSegundoDocId(proximo.id);
    setComparando(true);
  }

  // Navegação rápida pelo teclado (setas ← / →) enquanto o visualizador está aberto
  useEffect(() => {
    if (!visualizandoId || recusando || renomeando) return;
    function aoTeclar(ev: KeyboardEvent) {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (ev.key === "ArrowLeft" && indiceAtual > 0) {
        ev.preventDefault();
        setVisualizandoId(listaModal[indiceAtual - 1].id);
      } else if (ev.key === "ArrowRight" && indiceAtual >= 0 && indiceAtual < listaModal.length - 1) {
        ev.preventDefault();
        setVisualizandoId(listaModal[indiceAtual + 1].id);
      }
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [visualizandoId, recusando, renomeando, indiceAtual, listaModal]);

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

  function renomearOtimista(docId: string, tipoNovo: string, nomeNovo: string, catNova: CategoriaDocumento) {
    const anterior = docs;
    const tipoLimpo = tipoNovo.trim();
    const nomeLimpo = nomeNovo.trim();
    setDocs((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, tipo: tipoLimpo, nomeArquivo: nomeLimpo || d.nomeArquivo, categoriaPessoa: catNova }
          : d,
      ),
    );
    setRenomeando(null);
    startTransition(async () => {
      const r = await renomearDocumentoAction(perfil, docId, tipoLimpo, nomeLimpo, catNova);
      if (!r.ok) {
        setDocs(anterior);
        return void toast.error(r.erro);
      }
      setDocs((prev) =>
        prev.map((d) =>
          d.id === docId
            ? { ...d, tipo: r.data.tipo, nomeArquivo: r.data.nomeArquivo, categoriaPessoa: r.data.categoriaPessoa }
            : d,
        ),
      );
      toast.success("Documento atualizado.");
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
      setLixeira(null);
      toast.success("Documento movido para a lixeira.");
    });
  }

  function restaurarDaLixeira(docId: string) {
    startTransition(async () => {
      const r = await restaurarDocumentoAction(perfil, docId);
      if (!r.ok) return void toast.error(r.erro);
      setLixeira((prev) => (prev ? prev.filter((x) => x.id !== docId) : prev));
      setDocs((prev) => [r.data, ...prev]);
      toast.success("Documento restaurado para a pasta!");
    });
  }

  function excluirDefinitivoDaLixeira(docId: string) {
    startTransition(async () => {
      const r = await excluirDocumentoDefinitivoAction(perfil, docId);
      if (!r.ok) return void toast.error(r.erro);
      setLixeira((prev) => (prev ? prev.filter((x) => x.id !== docId) : prev));
      toast.success("Documento excluído definitivamente.");
    });
  }

  function enviarFormulario(fd: FormData) {
    const arquivos = fd
      .getAll("arquivo")
      .filter((item): item is File => item instanceof File && item.size > 0);
    if (arquivos.length === 0) {
      toast.error("Escolha pelo menos um arquivo antes de enviar.");
      return;
    }
    const tipoEnvio = String(fd.get("tipo") ?? tipo);
    const catEnvio = String(fd.get("categoriaPessoa") ?? categoriaEnvio);

    startTransition(async () => {
      let enviados = 0;
      let comprimidos = 0;
      const falhas: string[] = [];
      try {
        for (let i = 0; i < arquivos.length; i++) {
          const bruto = arquivos[i];
          setProgressoEnvio(arquivos.length > 1 ? `Enviando ${i + 1}/${arquivos.length}...` : "Enviando...");
          const prep = await prepararArquivoUpload(bruto);
          if (!prep.ok) {
            falhas.push(`${bruto.name}: ${prep.erro}`);
            continue;
          }
          if (prep.comprimido) comprimidos++;
          const individual = new FormData();
          individual.set("tipo", tipoEnvio);
          individual.set("categoriaPessoa", catEnvio);
          individual.set("arquivo", prep.arquivo);

          const r = await enviarDocumentoAction(perfil, entidade, entidadeId, individual);
          if (!r.ok) {
            falhas.push(`${bruto.name}: ${r.erro}`);
          } else {
            enviados++;
          }
        }

        if (enviados > 0) {
          toast.success(
            enviados === 1
              ? comprimidos > 0
                ? "Foto otimizada e documento enviado!"
                : "Documento enviado."
              : `${enviados} documentos enviados com sucesso!`,
          );
          form.current?.reset();
          router.refresh();
        }
        if (falhas.length > 0) {
          toast.error(falhas.slice(0, 3).join(" · "), { duration: 8000 });
        }
      } catch {
        toast.error(
          "Não foi possível enviar os arquivos (verifique sua conexão ou se algum arquivo ultrapassa 3,5 MB e tente novamente).",
          { duration: 7000 },
        );
      } finally {
        setProgressoEnvio(null);
      }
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
        {podeLixeira && (
          <button
            type="button"
            onClick={() => trocarAba("LIXEIRA")}
            className={cn(
              "ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              aba === "LIXEIRA"
                ? "border-destructive bg-destructive text-white shadow-sm"
                : "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20",
            )}
          >
            <Trash2 className="size-3.5" /> Lixeira{lixeira !== null ? ` (${lixeira.length})` : ""}
          </button>
        )}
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
        action={enviarFormulario}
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
            Arquivos (1 ou vários · PDF, JPG, PNG ou WEBP, até 3,5 MB cada)
          </Label>
          <Input id="doc-arquivo" name="arquivo" type="file" accept=".pdf,image/*" multiple required />
        </div>
        <Button type="submit" disabled={pendente}>
          {pendente ? <Loader2 className="animate-spin" /> : <FileUp />} {progressoEnvio ?? "Enviar"}
        </Button>
      </form>

      {aba === "LIXEIRA" ? (
        <div className="grid gap-3">
          <div className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-muted-foreground">
            Documentos excluídos ficam guardados aqui na <strong>Lixeira</strong> (visível apenas para Gestor e Super-Admin). Você pode visualizar, <strong>restaurar</strong> para a pasta ou excluir definitivamente.
          </div>
          {carregandoLixeira ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Carregando lixeira…
            </div>
          ) : !lixeira || lixeira.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">A lixeira desta pasta está vazia.</p>
          ) : (
            <ul className="grid gap-2">
              {lixeira.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-destructive/30 bg-muted/20 p-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{d.tipo}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {d.nomeArquivo} {kb(d.tamanho) && `· ${kb(d.tamanho)}`} · enviado por {d.enviadoPor}
                    </p>
                    <p className="text-xs text-destructive">
                      Excluído{d.excluidoPorNome ? ` por ${d.excluidoPorNome}` : ""}
                      {d.excluidoEm ? ` em ${formatarDataHora(d.excluidoEm)}` : ""}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm" className="h-8 gap-1 text-xs">
                    <a href={`/api/documentos/${d.id}?perfil=${perfil}`} target="_blank" rel="noreferrer">
                      <Eye className="size-3.5" /> Abrir
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                    disabled={pendente}
                    onClick={() => restaurarDaLixeira(d.id)}
                  >
                    <RotateCcw className="size-3.5" /> Restaurar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="h-8 gap-1 text-xs"
                    disabled={pendente}
                    onClick={() => setExcluindoDoc({ id: d.id, tipo: d.tipo, definitivo: true })}
                  >
                    <Trash2 className="size-3.5" /> Apagar de vez
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : docsVisiveis.length === 0 ? (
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
                {(d.enviadoPorId === usuarioId ||
                  podeAvaliar ||
                  perfil === "GESTOR" ||
                  perfil === "COORDENADOR" ||
                  perfil === "CORRESPONDENTE") && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Clique para editar o nome/tipo do documento"
                    aria-label={`Renomear ${d.tipo}`}
                    disabled={pendente}
                    onClick={() => abrirRenomear(d)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                )}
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
                    onClick={() => setExcluindoDoc({ id: d.id, tipo: d.tipo, definitivo: false })}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Visualizador próprio de documentos (navegação rápida + modo lado a lado + zoom/arrastar/rotação) */}
      <Dialog open={!!visualizando} onOpenChange={(o) => !o && fecharVisualizador()}>
        <DialogContent
          className={cn(
            "flex max-h-[95vh] flex-col gap-2.5",
            comparando ? "w-[96vw] max-w-[96vw] sm:max-w-[96vw]" : "sm:max-w-5xl",
          )}
        >
          {visualizando && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                  <div className="min-w-0">
                    <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
                      {comparando ? "Comparação de documentos (lado a lado)" : visualizando.tipo}
                      {!comparando && (
                        <Badge className={STATUS[visualizando.status].cls} variant="outline">
                          {STATUS[visualizando.status].nome}
                        </Badge>
                      )}
                    </DialogTitle>
                    {!comparando && (
                      <p className="truncate text-xs text-muted-foreground">
                        {visualizando.nomeArquivo} · {visualizando.enviadoPor} · {formatarDataHora(visualizando.criadoEm)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {listaModal.length > 1 && (
                      <div className="flex items-center gap-1 rounded-md border bg-muted/40 p-0.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          disabled={indiceAtual <= 0}
                          onClick={() => indiceAtual > 0 && setVisualizandoId(listaModal[indiceAtual - 1].id)}
                          title="Documento anterior (seta ←)"
                        >
                          <ChevronLeft className="size-3.5" /> Anterior
                        </Button>
                        <span className="px-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                          {indiceAtual >= 0 ? `${indiceAtual + 1} / ${listaModal.length}` : `1 / ${listaModal.length}`}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          disabled={indiceAtual < 0 || indiceAtual >= listaModal.length - 1}
                          onClick={() =>
                            indiceAtual >= 0 &&
                            indiceAtual < listaModal.length - 1 &&
                            setVisualizandoId(listaModal[indiceAtual + 1].id)
                          }
                          title="Próximo documento (seta →)"
                        >
                          Próximo <ChevronRight className="size-3.5" />
                        </Button>
                      </div>
                    )}
                    {docs.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant={comparando ? "default" : "outline"}
                        className="h-8 gap-1.5 text-xs"
                        onClick={alternarComparar}
                        title="Abrir dois documentos lado a lado para comparar"
                      >
                        <Columns2 className="size-3.5" />
                        {comparando ? "Sair do lado a lado" : "Comparar 2 docs"}
                      </Button>
                    )}
                  </div>
                </div>
              </DialogHeader>

              {/* Faixa clicável para trocar rapidamente de documento sem fechar o visualizador */}
              {listaModal.length > 1 && !comparando && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {listaModal.map((d, idx) => {
                    const ativo = d.id === visualizando.id;
                    const corPonto =
                      d.status === "OK" ? "bg-emerald-500" : d.status === "RECUSADO" ? "bg-red-500" : "bg-amber-500";
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setVisualizandoId(d.id)}
                        className={cn(
                          "flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                          ativo
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : "border-border bg-muted/40 text-foreground hover:bg-muted",
                        )}
                      >
                        <span className={cn("size-2 rounded-full", ativo ? "bg-white" : corPonto)} />
                        <span className="max-w-44 truncate">
                          {idx + 1}. {d.tipo}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {comparando ? (
                <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto lg:grid-cols-2">
                  {[
                    { doc: visualizando, rotulo: "Documento 1", aoTrocar: (id: string) => setVisualizandoId(id) },
                    { doc: segundoDoc ?? visualizando, rotulo: "Documento 2", aoTrocar: (id: string) => setSegundoDocId(id) },
                  ].map((painel, i) => (
                    <div key={i} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-background p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          aria-label={painel.rotulo}
                          className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs font-medium"
                          value={painel.doc.id}
                          onChange={(ev) => painel.aoTrocar(ev.target.value)}
                        >
                          {docs.map((d, idx) => (
                            <option key={d.id} value={d.id}>
                              {idx + 1}. {d.tipo} ({STATUS[d.status].nome}) — {d.nomeArquivo}
                            </option>
                          ))}
                        </select>
                        <Badge className={STATUS[painel.doc.status].cls} variant="outline">
                          {STATUS[painel.doc.status].nome}
                        </Badge>
                      </div>

                      {ehImagem(painel.doc.nomeArquivo) ? (
                        <VisualizadorImagem
                          key={`${i}-${painel.doc.id}`}
                          src={`/api/documentos/${painel.doc.id}?perfil=${perfil}`}
                          alt={painel.doc.tipo}
                          compacto
                        />
                      ) : ehPdf(painel.doc.nomeArquivo) ? (
                        <iframe
                          src={`/api/documentos/${painel.doc.id}?perfil=${perfil}`}
                          title={painel.doc.nomeArquivo}
                          className="h-[52vh] w-full rounded border bg-white"
                        />
                      ) : (
                        <div className="flex min-h-[46vh] items-center justify-center rounded-lg border bg-muted/40 p-4 text-center text-xs text-muted-foreground">
                          <Button asChild size="sm">
                            <a href={`/api/documentos/${painel.doc.id}?perfil=${perfil}&baixar=1`} download={painel.doc.nomeArquivo}>
                              <Download className="size-3.5" /> Baixar arquivo
                            </a>
                          </Button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t pt-2">
                        <div className="flex flex-wrap gap-1.5">
                          <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                            <a href={`/api/documentos/${painel.doc.id}?perfil=${perfil}&baixar=1`} download={painel.doc.nomeArquivo}>
                              <Download className="size-3" /> Baixar
                            </a>
                          </Button>
                          <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                            <a href={`/api/documentos/${painel.doc.id}?perfil=${perfil}`} target="_blank" rel="noreferrer">
                              <ExternalLink className="size-3" /> Nova aba
                            </a>
                          </Button>
                        </div>
                        {podeAvaliar && (
                          <div className="flex flex-wrap gap-1.5">
                            {painel.doc.status !== "OK" && (
                              <Button
                                size="sm"
                                className="h-7 bg-emerald-600 px-2 text-xs text-white hover:bg-emerald-700"
                                disabled={pendente}
                                onClick={() => avaliarOtimista(painel.doc.id, "OK", "Documento aprovado.")}
                              >
                                <Check className="size-3" /> Aprovar
                              </Button>
                            )}
                            {painel.doc.status !== "PENDENTE" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                disabled={pendente}
                                onClick={() =>
                                  avaliarOtimista(
                                    painel.doc.id,
                                    "PENDENTE",
                                    painel.doc.status === "OK" ? "Aprovação removida." : "Voltou para análise.",
                                  )
                                }
                              >
                                <RotateCcw className="size-3 text-amber-500" /> Análise
                              </Button>
                            )}
                            {painel.doc.status !== "RECUSADO" && (
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2 text-xs"
                                disabled={pendente}
                                onClick={() => abrirRecusa(painel.doc)}
                              >
                                <X className="size-3" /> Recusar
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {ehImagem(visualizando.nomeArquivo) ? (
                    <VisualizadorImagem
                      key={visualizando.id}
                      src={`/api/documentos/${visualizando.id}?perfil=${perfil}`}
                      alt={visualizando.tipo}
                    />
                  ) : (
                    <div className="flex min-h-[58vh] flex-1 items-center justify-center overflow-auto rounded-lg border bg-muted/40 p-3">
                      {ehPdf(visualizando.nomeArquivo) ? (
                        <iframe
                          src={`/api/documentos/${visualizando.id}?perfil=${perfil}`}
                          title={visualizando.nomeArquivo}
                          className="h-[64vh] w-full rounded bg-white"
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
                  )}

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
                              avaliarOtimista(visualizando.id, "OK", "Documento aprovado.", undefined, () => {
                                if (indiceAtual >= 0 && indiceAtual < listaModal.length - 1) {
                                  setVisualizandoId(listaModal[indiceAtual + 1].id);
                                }
                              })
                            }
                          >
                            <Check className="size-3.5" />{" "}
                            {indiceAtual >= 0 && indiceAtual < listaModal.length - 1 ? "Aprovar e próximo" : "Aprovar documento"}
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
                });
              }}
            >
              {pendente && <Loader2 className="size-4 animate-spin" />} Confirmar recusa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal para renomear/alterar o tipo e categoria do documento já anexado */}
      <Dialog open={!!renomeando} onOpenChange={(o) => !o && setRenomeando(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Alterar tipo e nome do documento</DialogTitle>
            <DialogDescription>
              Altere a categoria, o tipo do documento ou o nome do arquivo já anexado.
            </DialogDescription>
          </DialogHeader>
          {(() => {
            const opcoesRenomear = opcoesDaCategoria(novaCategoria);
            const tipoFinal = tipoSelecionado === "__CUSTOM__" ? novoTipoPersonalizado : tipoSelecionado;
            return (
              <>
                <div className="grid gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-renomear-cat">Categoria (PF / PJ / Processo)</Label>
                    <select
                      id="doc-renomear-cat"
                      className={sel}
                      value={novaCategoria}
                      onChange={(e) => {
                        const cat = e.target.value as CategoriaDocumento;
                        setNovaCategoria(cat);
                        const lista = opcoesDaCategoria(cat);
                        if (tipoSelecionado !== "__CUSTOM__" && lista[0]) {
                          setTipoSelecionado(lista[0]);
                        }
                      }}
                    >
                      <option value="PF">Pessoa Física (PF)</option>
                      <option value="PJ">Pessoa Jurídica (PJ)</option>
                      <option value="PROCESSO">Processo / Imóvel</option>
                    </select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-renomear-tipo-sel">Tipo do documento *</Label>
                    <select
                      id="doc-renomear-tipo-sel"
                      className={sel}
                      value={tipoSelecionado}
                      onChange={(e) => setTipoSelecionado(e.target.value)}
                    >
                      {opcoesRenomear.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                      <option value="__CUSTOM__">Outro (digitar nome personalizado…)</option>
                    </select>
                  </div>
                  {tipoSelecionado === "__CUSTOM__" && (
                    <div className="grid gap-1.5">
                      <Label htmlFor="doc-renomear-tipo-custom">Nome personalizado *</Label>
                      <Input
                        id="doc-renomear-tipo-custom"
                        autoFocus
                        value={novoTipoPersonalizado}
                        onChange={(e) => setNovoTipoPersonalizado(e.target.value)}
                        placeholder="Ex.: Declaração de Cancelamento CCA, Holerite Jan/2026…"
                      />
                      {novoTipoPersonalizado.trim().length > 0 && novoTipoPersonalizado.trim().length < 2 && (
                        <p className="text-xs text-destructive">Informe pelo menos 2 caracteres.</p>
                      )}
                    </div>
                  )}
                  <div className="grid gap-1.5">
                    <Label htmlFor="doc-renomear-arquivo">Nome do arquivo (opcional)</Label>
                    <Input
                      id="doc-renomear-arquivo"
                      value={novoNomeArquivo}
                      onChange={(e) => setNovoNomeArquivo(e.target.value)}
                      placeholder="A extensão (.pdf, .jpg) é preservada automaticamente"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="ghost" onClick={() => setRenomeando(null)}>
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    disabled={pendente || tipoFinal.trim().length < 2}
                    onClick={() => {
                      if (!renomeando) return;
                      renomearOtimista(renomeando.id, tipoFinal, novoNomeArquivo, novaCategoria);
                    }}
                  >
                    {pendente && <Loader2 className="size-4 animate-spin" />} Salvar alterações
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <DialogoConfirmacao
        aberto={!!excluindoDoc}
        onFechar={() => setExcluindoDoc(null)}
        titulo={excluindoDoc?.definitivo ? "Excluir documento definitivamente?" : "Excluir documento?"}
        descricao={
          excluindoDoc
            ? excluindoDoc.definitivo
              ? `Deseja apagar definitivamente "${excluindoDoc.tipo}"? Esta ação não poderá ser desfeita.`
              : `Deseja mover "${excluindoDoc.tipo}" para a lixeira?`
            : undefined
        }
        rotuloConfirmar={excluindoDoc?.definitivo ? "Apagar de vez" : "Excluir"}
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindoDoc) return;
          const alvo = excluindoDoc;
          setExcluindoDoc(null);
          if (alvo.definitivo) excluirDefinitivoDaLixeira(alvo.id);
          else excluirOtimista(alvo.id);
        }}
      />
    </div>
  );
}
