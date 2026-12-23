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
  const [nota, setNota] = useState<number>(notaInicial ?? 5);
  const [comentario, setComentario] = useState("");
  const [enviado, setEnviado] = useState(notaInicial !== null);
  const [pendente, startTransition] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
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
      <div className="flex justify-center gap-2 py-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setNota(n)}
            className="transition-transform hover:scale-110"
            aria-label={`Nota ${n}`}
          >
            <Star
              className={`size-9 ${n <= nota ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`}
            />
          </button>
        ))}
      </div>
      <p className="text-center text-xs font-medium text-muted-foreground">
        Nota selecionada: <strong>{nota} de 5</strong>
      </p>
      <Textarea
        rows={3}
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        placeholder="Deixe um comentário opcional sobre o atendimento..."
      />
      <Button type="submit" disabled={pendente} className="w-full">
        {pendente && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        Enviar avaliação
      </Button>
    </form>
  );
}
