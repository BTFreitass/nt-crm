"use client";

import { useTransition } from "react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { gerarPesquisaAtendimentoAction } from "@/app/actions/pesquisa-atendimento";
import { linkWhatsApp } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function BotaoPedirAvaliacao({
  perfil,
  leadId,
  clienteNome,
  telefone,
}: {
  perfil: Perfil;
  leadId: string;
  clienteNome: string;
  telefone: string | null;
}) {
  const [pendente, startTransition] = useTransition();

  function enviar() {
    startTransition(async () => {
      const r = await gerarPesquisaAtendimentoAction(perfil, leadId);
      if (!r.ok) return void toast.error(r.erro);
      const url = `${window.location.origin}/avaliar/${r.data.token}`;
      void navigator.clipboard.writeText(url);
      const wa = linkWhatsApp(
        telefone,
        `Olá ${clienteNome.split(" ")[0]}! Foi um prazer te atender. Poderia avaliar nosso atendimento em 1 clique por aqui?\n\n${url}`,
      );
      if (wa) {
        window.open(wa, "_blank", "noopener,noreferrer");
        toast.success("Link de avaliação copiado e aberto no WhatsApp!");
      } else {
        toast.success("Link de avaliação copiado!");
      }
    });
  }

  return (
    <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={enviar}>
      {pendente ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Star className="mr-1.5 size-3.5 text-amber-500" />}
      Pedir avaliação (1 clique)
    </Button>
  );
}
