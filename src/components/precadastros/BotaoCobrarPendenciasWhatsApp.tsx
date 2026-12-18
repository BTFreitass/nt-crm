"use client";

import { useTransition } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { gerarLinkDocumentosAction } from "@/app/actions/documentos";
import { linkWhatsApp } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function BotaoCobrarPendenciasWhatsApp({
  perfil,
  preCadastroId,
  clienteNome,
  telefone,
  faltando,
  recusados,
  observacoesDocumentacao,
}: {
  perfil: Perfil;
  preCadastroId: string;
  clienteNome: string;
  telefone: string | null;
  faltando: string[];
  recusados: Array<{ tipo: string; motivo: string | null }>;
  observacoesDocumentacao?: string | null;
}) {
  const [pendente, startTransition] = useTransition();

  function enviarWhatsApp() {
    if (!telefone) {
      toast.error("Cliente sem telefone cadastrado.");
      return;
    }
    startTransition(async () => {
      const res = await gerarLinkDocumentosAction(perfil, preCadastroId);
      const link = res.ok ? `${window.location.origin}/enviar-documentos/${res.token}` : "";

      const primeiroNome = clienteNome.split(" ")[0] || "cliente";
      const linhas: string[] = [
        `Olá ${primeiroNome}! Tudo bem?`,
        "Para darmos sequência na sua análise de crédito, precisamos dos seguintes documentos:",
        "",
      ];

      for (const f of faltando) {
        linhas.push(`• ${f} (falta enviar)`);
      }
      for (const r of recusados) {
        linhas.push(`• ${r.tipo} (reenviar${r.motivo ? ` — motivo: ${r.motivo}` : ""})`);
      }

      if (observacoesDocumentacao?.trim()) {
        linhas.push("", "Observações da análise:", observacoesDocumentacao.trim());
      } else if (faltando.length === 0 && recusados.length === 0) {
        linhas.push("• Documentos pessoais / comprovantes pendentes para atualização da pasta.");
      }

      if (link) {
        linhas.push("", `Você pode enviar direto pelo celular com segurança neste link: ${link}`);
      }
      linhas.push("", "Qualquer dúvida, estou à disposição!");

      const url = linkWhatsApp(telefone, linhas.join("\n"));
      if (!url) {
        toast.error("Telefone inválido para abrir o WhatsApp.");
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
      toast.success("Mensagem de pendências aberta no WhatsApp!");
    });
  }

  const totalPendencias = faltando.length + recusados.length;

  return (
    <Button
      type="button"
      size="sm"
      disabled={pendente || !telefone}
      onClick={enviarWhatsApp}
      className="gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
      title="Gera o link seguro e abre o WhatsApp listando exatamente os documentos faltantes/recusados"
    >
      {pendente ? <Loader2 className="size-3.5 animate-spin" /> : <MessageCircle className="size-3.5" />}
      Pedir pendências no WhatsApp{totalPendencias > 0 ? ` (${totalPendencias})` : ""}
    </Button>
  );
}
