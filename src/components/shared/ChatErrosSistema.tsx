"use client";

import { useRef, useState, useTransition } from "react";
import { Bug, CheckCircle2, ImagePlus, Loader2, Mic, Send, Square, X } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  enviarMensagemAction,
  enviarMensagemMidiaAction,
  listarMensagensAction,
  type MensagemChat,
} from "@/app/actions/mensagens";
import { formatarDataHora } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const CATEGORIAS_CHAMADO = [
  "Erro no sistema",
  "Ajuste de cadastro / dados",
  "Problema em link ou documento",
  "Dúvida / Sugestão",
] as const;

export function ChatErrosSistema({
  perfil,
  empresaId,
}: {
  perfil: Perfil;
  empresaId: string;
  usuarioId: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_CHAMADO[0]);
  const [descricao, setDescricao] = useState("");
  const [anexo, setAnexo] = useState<File | null>(null);
  const [gravando, setGravando] = useState(false);
  const [enviadoOk, setEnviadoOk] = useState(false);
  const [meusChamados, setMeusChamados] = useState<MensagemChat[] | null>(null);
  const [pendente, startTransition] = useTransition();

  const inputFileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function carregarMeusChamados() {
    const r = await listarMensagensAction(perfil, "ErroSistema", empresaId);
    if (r.ok) {
      setMeusChamados(r.data);
    } else {
      setMeusChamados([]);
    }
  }

  function abrir() {
    setAberto(true);
    setEnviadoOk(false);
    setMeusChamados(null);
    void carregarMeusChamados();
  }

  async function alternarGravacao() {
    if (gravando) {
      recorderRef.current?.stop();
      setGravando(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const file = new File([blob], `audio-chamado-${Date.now()}.webm`, { type: blob.type });
        setAnexo(file);
        toast.success("Áudio anexado ao chamado!");
      };
      recorderRef.current = rec;
      rec.start();
      setGravando(true);
    } catch {
      toast.error("Não foi possível acessar o microfone.");
    }
  }

  function aoColar(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
    if (!item) return;
    const file = item.getAsFile();
    if (file) {
      e.preventDefault();
      setAnexo(new File([file], `print-${Date.now()}.png`, { type: file.type || "image/png" }));
      toast.success("Print colado no chamado!");
    }
  }

  function enviarChamado(e: React.FormEvent) {
    e.preventDefault();
    const textoLimpo = descricao.trim();
    if (!textoLimpo && !anexo) {
      toast.error("Descreva o problema, grave um áudio ou anexe um print.");
      return;
    }
    const mensagemFinal = `[${categoria}] ${textoLimpo || "(Anexo enviado)"}`;

    startTransition(async () => {
      let r;
      if (anexo) {
        const fd = new FormData();
        fd.append("texto", mensagemFinal);
        fd.append("arquivo", anexo);
        r = await enviarMensagemMidiaAction(perfil, "ErroSistema", empresaId, fd);
      } else {
        r = await enviarMensagemAction(perfil, "ErroSistema", empresaId, mensagemFinal);
      }
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setDescricao("");
      setAnexo(null);
      setEnviadoOk(true);
      toast.success("Chamado aberto com sucesso! Nossa equipe técnica foi notificada.");
      void carregarMeusChamados();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={abrir}
        title="Abrir chamado de suporte ou erro no sistema (privado)"
        aria-label="Abrir chamado de suporte"
        className="size-9 text-muted-foreground hover:text-destructive"
      >
        <Bug className="size-4" />
      </Button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Bug className="size-4 text-destructive" />
              Abrir Chamado · Suporte &amp; Erros
            </DialogTitle>
            <DialogDescription>
              Envie seu relato diretamente para o suporte técnico. Seus chamados são privados — apenas você e o administrador visualizam.
            </DialogDescription>
          </DialogHeader>

          {enviadoOk && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-semibold">Chamado registrado com sucesso!</p>
                <p className="mt-0.5 opacity-90">
                  O administrador já recebeu sua solicitação e retornará em breve.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={enviarChamado} className="grid gap-3">
            <div className="grid gap-1">
              <Label className="text-xs">Tipo do chamado</Label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {CATEGORIAS_CHAMADO.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-1">
              <Label className="text-xs">Descrição do problema</Label>
              <Textarea
                rows={4}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                onPaste={aoColar}
                placeholder="Descreva o que aconteceu ou cole um print da tela (Ctrl+V)..."
              />
            </div>

            {anexo && (
              <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs">
                <span className="truncate font-medium">Anexo: {anexo.name}</span>
                <button
                  type="button"
                  onClick={() => setAnexo(null)}
                  className="text-muted-foreground hover:text-destructive"
                  title="Remover anexo"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  ref={inputFileRef}
                  type="file"
                  accept="image/*,audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setAnexo(f);
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => inputFileRef.current?.click()}
                >
                  <ImagePlus className="mr-1.5 size-3.5" /> Anexar print
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={gravando ? "destructive" : "outline"}
                  onClick={() => void alternarGravacao()}
                >
                  {gravando ? (
                    <>
                      <Square className="mr-1.5 size-3.5" /> Parar áudio
                    </>
                  ) : (
                    <>
                      <Mic className="mr-1.5 size-3.5" /> Gravar áudio
                    </>
                  )}
                </Button>
              </div>

              <Button type="submit" size="sm" disabled={pendente || gravando}>
                {pendente ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Send className="mr-1.5 size-3.5" />
                )}
                Enviar chamado
              </Button>
            </div>
          </form>

          {/* Lista privada apenas dos chamados do próprio usuário */}
          <div className="border-t pt-3">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              Meus chamados enviados
            </p>
            {meusChamados === null ? (
              <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Carregando...
              </div>
            ) : meusChamados.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">
                Você ainda não abriu nenhum chamado.
              </p>
            ) : (
              <ul className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {meusChamados.map((m) => (
                  <li key={m.id} className="rounded-md border bg-muted/20 p-2.5 text-xs">
                    <p className="text-[11px] text-muted-foreground">
                      {formatarDataHora(m.criadoEm)}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words">{m.texto}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
