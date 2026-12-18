"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, FileText, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { atualizarObservacoesDocumentacaoAction } from "@/app/actions/precadastros";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const ATALHOS_PENDENCIA = [
  "RG / CNH frente e verso legível",
  "3 últimos holerites / comprovante de renda",
  "Comprovante de residência atualizado (últimos 60 dias)",
  "Extrato analítico do FGTS",
  "Certidão de estado civil (nascimento / casamento)",
  "Carteira de trabalho digital (PDF)",
  "Declaração de IR completa + recibo",
];

export function ObservacoesDocumentacaoCard({
  perfil,
  preCadastroId,
  situacaoNome,
  inicial,
}: {
  perfil: Perfil;
  preCadastroId: string;
  situacaoNome: string;
  inicial: string;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [pendente, startTransition] = useTransition();

  const faltandoDoc = /faltando|pendent|pendênc|incomplet/i.test(situacaoNome);
  const alterado = texto.trim() !== salvo.trim();

  function adicionarAtalho(item: string) {
    setTexto((atual) => {
      const base = atual.trim();
      if (!base) return `• ${item}`;
      if (base.toLowerCase().includes(item.toLowerCase())) return base;
      return `${base}\n• ${item}`;
    });
  }

  function salvar() {
    startTransition(async () => {
      const r = await atualizarObservacoesDocumentacaoAction(perfil, preCadastroId, texto);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setSalvo(texto.trim());
      setTexto(texto.trim());
      toast.success("Informações da documentação salvas!");
      router.refresh();
    });
  }

  return (
    <Card
      className={cn(
        faltandoDoc
          ? "border-amber-500/60 bg-amber-500/[0.06] shadow-xs"
          : "border-border",
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            {faltandoDoc ? (
              <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <FileText className="size-4 text-primary" />
            )}
            {faltandoDoc
              ? `Observações & Pendências da Documentação (${situacaoNome})`
              : "Observações da Documentação"}
          </CardTitle>
          {alterado && (
            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
              Alterações não salvas
            </span>
          )}
        </div>
        <CardDescription className="text-xs">
          {faltandoDoc
            ? "Anote exatamente quais documentos estão faltando ou precisam ser reenviados. O corretor é notificado ao salvar e o texto também entra no botão de cobrar pelo WhatsApp."
            : "Registre informações importantes sobre os documentos desta pasta (ex.: documentos faltantes, páginas ilegíveis ou pendências do correspondente)."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {ATALHOS_PENDENCIA.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => adicionarAtalho(item)}
              className="rounded-full border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground"
            >
              + {item}
            </button>
          ))}
        </div>

        <Textarea
          rows={3}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ex.: Falta holerite de novembro legível, comprovante de residência atualizado e extrato do FGTS..."
          className="bg-background text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            {texto.trim().length}/4000 caracteres
          </span>
          <Button
            type="button"
            size="sm"
            disabled={pendente || !alterado}
            onClick={salvar}
          >
            {pendente ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Save className="mr-1.5 size-3.5" />}
            Salvar observação
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
