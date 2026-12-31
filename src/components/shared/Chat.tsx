"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Mic, Send, Square, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  enviarMensagemAction,
  enviarMensagemMidiaAction,
  listarMensagensAction,
  type MensagemChat,
} from "@/app/actions/mensagens";
import type { EntidadeChat } from "@/modules/mensagens/mensagens.service";
import { prepararArquivoUpload } from "@/lib/comprimir-imagem";
import { formatarDataHora } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

function escolherMimeAudio(): { mime: string; ext: string } {
  if (typeof MediaRecorder === "undefined") return { mime: "audio/webm", ext: "webm" };
  const candidatos = [
    { mime: "audio/webm;codecs=opus", ext: "webm" },
    { mime: "audio/webm", ext: "webm" },
    { mime: "audio/mp4", ext: "m4a" },
    { mime: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  for (const c of candidatos) {
    if (MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: "", ext: "webm" };
}

function formatarSegundos(seg: number): string {
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Chat do registro (corretor ↔ correspondente ↔ gestor) ou Chat de Erros do Sistema. Suporta texto, áudio e prints. */
export function Chat({
  perfil,
  entidade,
  id,
  usuarioId,
  iniciais,
  permitirImagem = false,
  placeholder,
  textoVazio,
}: {
  perfil: Perfil;
  entidade: EntidadeChat;
  id: string;
  usuarioId: string;
  iniciais: MensagemChat[];
  permitirImagem?: boolean;
  placeholder?: string;
  textoVazio?: string;
}) {
  const [mensagens, setMensagens] = useState(iniciais);
  const [anteriorIniciais, setAnteriorIniciais] = useState(iniciais);
  if (iniciais !== anteriorIniciais) {
    setAnteriorIniciais(iniciais);
    setMensagens(iniciais);
  }

  const [texto, setTexto] = useState("");
  const [imagemPendente, setImagemPendente] = useState<File | null>(null);
  const [previewImagem, setPreviewImagem] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const [segundosGravacao, setSegundosGravacao] = useState(0);
  const [pendente, startTransition] = useTransition();

  const fim = useRef<HTMLDivElement>(null);
  const inputImgRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelarGravacaoRef = useRef(false);

  const ultimaDataRef = useRef<string | undefined>(iniciais[iniciais.length - 1]?.criadoEm);
  useEffect(() => {
    ultimaDataRef.current = mensagens[mensagens.length - 1]?.criadoEm;
  }, [mensagens]);

  // Etapa 9.1: não consulta com a aba oculta e busca apenas mensagens novas (incremental com depoisDe)
  useEffect(() => {
    let cancelado = false;
    let emAndamento = false;
    let timerId: number | null = null;

    function agendar() {
      if (cancelado) return;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => void buscarNovas(), 15_000);
    }

    async function buscarNovas() {
      if (cancelado || emAndamento) return;
      if (document.visibilityState !== "visible") {
        agendar();
        return;
      }
      emAndamento = true;
      try {
        const depoisDe = ultimaDataRef.current;
        const r = await listarMensagensAction(perfil, entidade, id, depoisDe ? { depoisDe } : undefined);
        if (cancelado || !r.ok) return;
        if (depoisDe) {
          if (r.data.length > 0) {
            setMensagens((prev) => {
              const ids = new Set(prev.map((m) => m.id));
              const novas = r.data.filter((m) => !ids.has(m.id));
              return novas.length > 0 ? [...prev, ...novas] : prev;
            });
          }
        } else {
          setMensagens(r.data);
        }
      } catch {
        // silencia erros transitórios de rede
      } finally {
        emAndamento = false;
        agendar();
      }
    }

    agendar();
    const aoVoltar = () => {
      if (document.visibilityState === "visible") {
        if (timerId !== null) window.clearTimeout(timerId);
        void buscarNovas();
      }
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      cancelado = true;
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [perfil, entidade, id]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [mensagens.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (previewImagem) URL.revokeObjectURL(previewImagem);
    };
  }, [previewImagem]);

  function limparImagem() {
    if (previewImagem) URL.revokeObjectURL(previewImagem);
    setPreviewImagem(null);
    setImagemPendente(null);
    if (inputImgRef.current) inputImgRef.current.value = "";
  }

  function selecionarImagem(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem (PNG, JPG ou WEBP).");
      return;
    }
    if (previewImagem) URL.revokeObjectURL(previewImagem);
    setImagemPendente(file);
    setPreviewImagem(URL.createObjectURL(file));
  }

  function enviarArquivoOuTexto(arquivoExtra?: File | null) {
    const t = texto.trim();
    const arq = arquivoExtra ?? imagemPendente;
    if (!t && !arq) return;

    startTransition(async () => {
      try {
        if (arq) {
          let arquivoFinal = arq;
          if (arq.type.startsWith("image/")) {
            const prep = await prepararArquivoUpload(arq);
            if (!prep.ok) {
              toast.error(prep.erro);
              return;
            }
            arquivoFinal = prep.arquivo;
          }
          const fd = new FormData();
          fd.set("texto", t);
          fd.set("arquivo", arquivoFinal);
          const r = await enviarMensagemMidiaAction(perfil, entidade, id, fd);
          if (!r.ok) return void toast.error(r.erro);
          setTexto("");
          limparImagem();
        } else {
          const r = await enviarMensagemAction(perfil, entidade, id, t);
          if (!r.ok) return void toast.error(r.erro);
          setTexto("");
        }
        const l = await listarMensagensAction(perfil, entidade, id);
        if (l.ok) setMensagens(l.data);
      } catch {
        toast.error("Não foi possível enviar a mensagem. Verifique sua conexão.");
      }
    });
  }

  async function iniciarGravacao() {
    if (gravando || pendente) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Seu navegador não suporta gravação de áudio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { mime, ext } = escolherMimeAudio();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      cancelarGravacaoRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
        setGravando(false);
        setSegundosGravacao(0);

        if (cancelarGravacaoRef.current) return;
        const tipoFinal = (recorder.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type: tipoFinal });
        if (blob.size < 500) {
          toast.info("Áudio muito curto, não foi enviado.");
          return;
        }
        const arquivoAudio = new File([blob], `audio-${Date.now()}.${ext}`, { type: tipoFinal });
        enviarArquivoOuTexto(arquivoAudio);
      };

      recorder.start();
      setGravando(true);
      setSegundosGravacao(0);
      timerRef.current = window.setInterval(() => {
        setSegundosGravacao((s) => {
          if (s >= 119) {
            recorder.stop();
            return 120;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      toast.error("Permita o acesso ao microfone no navegador para gravar áudio.");
    }
  }

  function pararEEnviarGravacao() {
    cancelarGravacaoRef.current = false;
    recorderRef.current?.stop();
  }

  function cancelarGravacao() {
    cancelarGravacaoRef.current = true;
    recorderRef.current?.stop();
  }

  return (
    <div className="grid gap-3">
      <div className="grid max-h-[26rem] gap-2 overflow-y-auto rounded-lg border bg-muted/30 p-3" aria-live="polite">
        {mensagens.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {textoVazio ?? "Nenhuma mensagem. Use o chat para enviar texto ou áudio."}
          </p>
        )}
        {mensagens.map((m) => {
          const minha = m.autorId === usuarioId;
          const ehAudio = Boolean(m.anexoUrl && m.anexoTipo?.startsWith("audio/"));
          const ehImg = Boolean(m.anexoUrl && m.anexoTipo?.startsWith("image/"));
          return (
            <div
              key={m.id}
              className={cn(
                "max-w-[85%] space-y-1.5 rounded-lg px-3 py-2 text-sm shadow-xs",
                minha ? "ml-auto bg-primary text-primary-foreground" : "bg-card",
              )}
            >
              <p className={cn("text-[11px]", minha ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {minha ? "Você" : `${m.autor} · ${m.perfil}`} · {formatarDataHora(m.criadoEm)}
              </p>
              {ehAudio && m.anexoUrl && (
                <audio controls preload="metadata" src={m.anexoUrl} className="h-9 w-60 max-w-full" />
              )}
              {ehImg && m.anexoUrl && (
                <a href={m.anexoUrl} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.anexoUrl}
                    alt={m.anexoNome || "Print anexado"}
                    className="max-h-64 max-w-full rounded-md border border-black/10 object-contain"
                  />
                </a>
              )}
              {m.texto && <p className="whitespace-pre-wrap">{m.texto}</p>}
            </div>
          );
        })}
        <div ref={fim} />
      </div>

      {/* Prévia do print anexado antes de enviar */}
      {previewImagem && imagemPendente && (
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 p-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewImagem} alt="Prévia do print" className="size-12 rounded object-cover" />
            <div className="min-w-0">
              <p className="truncate font-medium">{imagemPendente.name}</p>
              <p className="text-[11px] text-muted-foreground">Print pronto para enviar</p>
            </div>
          </div>
          <Button type="button" size="icon" variant="ghost" className="size-7" onClick={limparImagem} title="Remover print">
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      {/* Barra de gravação de áudio ou digitação */}
      {gravando ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm">
          <div className="flex items-center gap-2 font-medium text-red-600 dark:text-red-400">
            <span className="size-2.5 animate-pulse rounded-full bg-red-500" />
            Gravando áudio... {formatarSegundos(segundosGravacao)}
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="ghost" onClick={cancelarGravacao} className="h-8 gap-1 text-xs">
              <Trash2 className="size-3.5" /> Cancelar
            </Button>
            <Button type="button" size="sm" onClick={pararEEnviarGravacao} className="h-8 gap-1 bg-red-600 text-xs text-white hover:bg-red-700">
              <Square className="size-3 fill-current" /> Parar e enviar
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-end gap-1.5">
          {permitirImagem && (
            <>
              <input
                ref={inputImgRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => selecionarImagem(e.target.files?.[0] ?? null)}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={pendente}
                onClick={() => inputImgRef.current?.click()}
                title="Anexar print / imagem do erro (ou cole com Ctrl+V)"
                aria-label="Anexar print"
                className="shrink-0"
              >
                <ImagePlus className="size-4" />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={pendente}
            onClick={() => void iniciarGravacao()}
            title="Gravar mensagem de áudio"
            aria-label="Gravar áudio"
            className="shrink-0"
          >
            <Mic className="size-4" />
          </Button>
          <Textarea
            rows={2}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onPaste={(e) => {
              if (!permitirImagem) return;
              const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith("image/"));
              if (item) {
                const file = item.getAsFile();
                if (file) {
                  e.preventDefault();
                  selecionarImagem(new File([file], `print-${Date.now()}.png`, { type: file.type || "image/png" }));
                  toast.success("Print colado! Clique em enviar.");
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                enviarArquivoOuTexto();
              }
            }}
            placeholder={
              placeholder ??
              (permitirImagem
                ? "Escreva, grave áudio ou cole um print com Ctrl+V (Enter envia)"
                : "Escreva uma mensagem ou grave um áudio (Enter envia)")
            }
            aria-label="Mensagem"
          />
          <Button
            type="button"
            onClick={() => enviarArquivoOuTexto()}
            disabled={pendente || (!texto.trim() && !imagemPendente)}
            aria-label="Enviar mensagem"
            className="shrink-0"
          >
            {pendente ? <Loader2 className="animate-spin" /> : <Send />}
          </Button>
        </div>
      )}
    </div>
  );
}
