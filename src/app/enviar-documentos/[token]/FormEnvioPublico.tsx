"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Camera, CheckCircle2, FileUp, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { enviarDocumentoPublicoAction } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

/** Mesmo limite do servidor (src/lib/storage.ts). */
const TAMANHO_MAXIMO_ENVIO = 3.5 * 1024 * 1024;
const LADO_MAXIMO_FOTO = 2200;

/**
 * Foto grande de celular (JPG/PNG/WEBP acima de 1,5 MB) é redimensionada e convertida para JPEG
 * no próprio aparelho antes do envio. PDF e formatos que o navegador não abre seguem como estão.
 */
async function reduzirFotoSeNecessario(arquivo: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type) || arquivo.size <= 1.5 * 1024 * 1024) return arquivo;
  try {
    const bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, LADO_MAXIMO_FOTO / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
    if (!blob || blob.size >= arquivo.size) return arquivo;
    return new File([blob], arquivo.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
}

export function FormEnvioPublico({
  token,
  checklistPF,
  checklistPJ,
  tipoInicial = "PF",
  enviados,
}: {
  token: string;
  checklistPF: readonly string[];
  checklistPJ: readonly string[];
  tipoInicial?: "PF" | "PJ";
  enviados: Array<{ id: string; tipo: string; categoriaPessoa?: string; nomeArquivo: string; status: string }>;
}) {
  const router = useRouter();
  const [aba, setAba] = useState<"PF" | "PJ">(tipoInicial);
  const checklistAtual = aba === "PF" ? checklistPF : checklistPJ;
  const [tipo, setTipo] = useState(checklistAtual[0] ?? "Documento");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [pendente, startTransition] = useTransition();

  function trocarAba(nova: "PF" | "PJ") {
    setAba(nova);
    const lista = nova === "PF" ? checklistPF : checklistPJ;
    if (lista[0]) setTipo(lista[0]);
  }

  const tiposEnviados = new Set(enviados.map((e) => e.tipo));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const original = arquivo;
    if (!original) return void toast.error("Selecione um arquivo (PDF ou imagem).");

    startTransition(async () => {
      const preparado = await reduzirFotoSeNecessario(original);
      if (preparado.size > TAMANHO_MAXIMO_ENVIO) {
        return void toast.error("Arquivo maior que 3,5 MB. Tire uma foto com menos resolução ou envie em PDF.");
      }
      const fd = new FormData();
      fd.set("tipo", tipo);
      fd.set("categoriaPessoa", aba);
      fd.set("arquivo", preparado);
      const res = await enviarDocumentoPublicoAction(token, fd);
      if (!res.ok) return void toast.error(res.erro);
      toast.success(`Documento (${aba}) enviado com sucesso!`);
      setArquivo(null);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      {/* Seletor Pessoa Física / Pessoa Jurídica */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => trocarAba("PF")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
            aba === "PF" ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <User className="size-3.5" /> Pessoa Física (PF)
        </button>
        <button
          type="button"
          onClick={() => trocarAba("PJ")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
            aba === "PJ" ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <Building2 className="size-3.5" /> Pessoa Jurídica (PJ)
        </button>
      </div>

      {/* Checklist visual */}
      <div className="grid gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Checklist {aba === "PF" ? "Pessoa Física (PF)" : "Pessoa Jurídica (PJ)"} ({checklistAtual.filter((i) => tiposEnviados.has(i)).length}/{checklistAtual.length} enviados)
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {checklistAtual.map((item) => {
            const ok = tiposEnviados.has(item);
            return (
              <div
                key={item}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                  ok ? "border-emerald-500/40 bg-emerald-500/10" : "bg-background"
                }`}
              >
                <span className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className={`size-4 shrink-0 ${ok ? "text-emerald-600" : "text-muted-foreground/40"}`} />
                  {item}
                </span>
                <Badge variant={ok ? "default" : "outline"} className={ok ? "bg-emerald-600 text-[10px]" : "text-[10px]"}>
                  {ok ? "Enviado" : "Pendente"}
                </Badge>
              </div>
            );
          })}
        </div>
      </div>

      {/* Formulário de envio */}
      <form onSubmit={handleSubmit} className="grid gap-3 rounded-xl border bg-muted/20 p-4">
        <div className="grid gap-1">
          <Label className="text-xs">Qual documento ({aba}) você está enviando? *</Label>
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            {checklistAtual.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="Outro documento">Outro documento</option>
          </select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="doc-arquivo-publico" className="text-xs">
            Arquivo (foto ou PDF) *
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="doc-camera-publico"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/15 sm:hidden"
            >
              <Camera className="size-4" /> Tirar foto com a câmera
              <input
                id="doc-camera-publico"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
            <input
              id="doc-arquivo-publico"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
              onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
              className="min-w-0 flex-1 rounded-md border bg-background p-2 text-xs"
            />
          </div>
          {arquivo && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Selecionado: {arquivo.name}
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">PDF, JPG, PNG, WEBP ou HEIC, até 3,5 MB. Fotos grandes são reduzidas automaticamente.</p>
        </div>

        <Button type="submit" disabled={pendente} className="w-fit gap-2">
          <FileUp className="size-4" />
          {pendente ? "Enviando…" : `Enviar documento (${aba})`}
        </Button>
      </form>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-emerald-600" />
        Seus documentos são enviados com segurança direto para a análise de crédito e protegidos pela LGPD.
      </p>
    </div>
  );
}
