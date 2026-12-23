"use client";

import { useState, useTransition } from "react";
import { Bot, Loader2, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { perguntarCopilotoNtAction } from "@/app/actions/copiloto-ia";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const SUGESTOES = [
  "Quais pastas estão paradas há mais de 48h?",
  "Como está o VGV e a captação de leads este mês?",
  "Qual o panorama geral da minha operação hoje?",
];

export function CopilotoNtCard() {
  const [pergunta, setPergunta] = useState("");
  const [resposta, setResposta] = useState<{ texto: string; fonte: string } | null>(null);
  const [pendente, startTransition] = useTransition();

  function enviar(texto?: string) {
    const q = (texto ?? pergunta).trim();
    if (!q) return;
    setPergunta(q);
    startTransition(async () => {
      const r = await perguntarCopilotoNtAction(q);
      if (!r.ok) return void toast.error(r.erro);
      setResposta({ texto: r.data.resposta, fonte: r.data.fonte });
    });
  }

  return (
    <Card className="border-primary/30 bg-primary/[0.02]">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bot className="size-4 text-primary" /> Copiloto NT · Assistente Gerencial com IA
        </CardTitle>
        <CardDescription>
          Pergunte em português natural sobre leads, pastas paradas, VGV do mês e simulações da sua imobiliária.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {SUGESTOES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => enviar(s)}
              className="rounded-full border bg-background px-3 py-1 text-[11px] text-muted-foreground hover:border-primary hover:text-foreground"
            >
              <Sparkles className="mr-1 inline size-3 text-primary" /> {s}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
          className="flex gap-2"
        >
          <Input
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            placeholder="Ex.: Quais corretores têm pastas paradas há mais de 48h?"
          />
          <Button type="submit" disabled={pendente}>
            {pendente ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </form>
        {resposta && (
          <div className="whitespace-pre-wrap rounded-xl border bg-background p-4 text-xs leading-relaxed">
            {resposta.texto}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
