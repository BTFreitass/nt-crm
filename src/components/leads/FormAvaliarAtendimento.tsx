"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { responderPesquisaAtendimentoAction } from "@/app/actions/pesquisa-atendimento";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function FormAvaliarAtendimento({
  token,
  notaInicial,
}: {
  token: string;
  notaInicial: number | null;
}) {
  // VIS-23: começa sem seleção para não enviesar a nota do cliente em 5 estrelas
  const [nota, setNota] = useState<number | null>(notaInicial);
  const [comentario, setComentario] = useState("");
  const [enviado, setEnviado] = useState(notaInicial !== null);
  const [pendente, startTransition] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!nota) {
      toast.error("Toque nas estrelas acima para escolher sua nota de 1 a 5.");
      return;
    }
    startTransition(async () => {
      const r = await responderPesquisaAtendimentoAction(token, nota, comentario);
      if (!r.ok) return void toast.error(r.erro);
      setEnviado(true);
      toast.success("Obrigado pela sua avaliação!");
    });
  }

  if (enviado) {
    return (
      <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-emerald-500" />
        <h2 className="text-lg font-bold">Avaliação enviada ({nota}/5)!</h2>
        <p className="text-xs text-muted-foreground">
          Muito obrigado pelo seu feedback — isso nos ajuda a oferecer um atendimento cada vez melhor.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="flex justify-center gap-1.5 py-2" role="radiogroup" aria-label="Nota do atendimento">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setNota(n)}
            className="flex size-11 items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Nota ${n} de 5`}
            aria-pressed={nota === n}
          >
            <Star
              className={`size-9 ${nota !== null && n <= nota ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`}
            />
          </button>
        ))}
      </div>
      <p className="text-center text-xs font-medium text-muted-foreground">
        {nota !== null ? (
          <>
            Nota selecionada: <strong>{nota} de 5</strong>
          </>
        ) : (
          "Selecione de 1 a 5 estrelas para avaliar o atendimento"
        )}
      </p>
      <Textarea
        rows={3}
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        placeholder="Deixe um comentário opcional sobre o atendimento..."
      />
      <Button type="submit" disabled={pendente || nota === null} className="h-11 w-full">
        {pendente && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        Enviar avaliação
      </Button>
    </form>
  );
}
