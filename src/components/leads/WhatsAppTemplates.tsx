"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ExternalLink, MessageCircle, Send } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { executarAcaoSegura } from "@/lib/acao-segura";
import { montarLinkWhatsApp, renderizarTemplateMensagem } from "@/modules/comercial/templates.regras";
import { enviarWhatsAppLeadAction, registrarInteracaoWhatsAppWebAction } from "@/app/actions/whatsapp-envio";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function WhatsAppTemplates({
  perfil,
  leadId,
  telefone,
  variaveis,
  templates,
}: {
  perfil: Perfil;
  leadId: string;
  telefone: string | null;
  variaveis: { nome: string; empreendimento: string; corretor: string };
  templates: { id: string; titulo: string; texto: string }[];
}) {
  const [pendente, startTransition] = useTransition();
  const [selecionado, setSelecionado] = useState(templates[0]?.id ?? "");
  const [linkFallback, setLinkFallback] = useState<{ url: string; mensagem: string; modelo: string } | null>(null);

  if (!telefone) return null;

  const tpl = templates.find((t) => t.id === selecionado) ?? templates[0];
  const mensagem = tpl ? renderizarTemplateMensagem(tpl.texto, variaveis) : "";

  function enviarMensagem() {
    if (!telefone || !mensagem) return;
    setLinkFallback(null);
    startTransition(async () => {
      // 7.4: Envia somente o texto limpo ao cliente; nome do modelo vai separado apenas para o histórico.
      const r = await executarAcaoSegura(() =>
        enviarWhatsAppLeadAction(perfil, leadId, mensagem, {
          nomeModelo: tpl?.titulo,
          apenasPrepararWeb: true,
        }),
      );
      if (!r.ok) return void toast.error(r.erro);
      if (r.data.modo === "api") {
        toast.success("Mensagem enviada via API WhatsApp e registrada na timeline!");
      } else {
        const url = r.data.waUrl || montarLinkWhatsApp(telefone, mensagem);
        const janela = window.open(url, "_blank", "noopener,noreferrer");
        if (!janela) {
          // 7.4: Popup bloqueado — exibe link clicável e NÃO registra como enviada ainda.
          setLinkFallback({ url, mensagem, modelo: tpl?.titulo ?? "" });
          toast.warning("O navegador bloqueou a janela do WhatsApp. Toque no link abaixo para abrir.");
          return;
        }
        await executarAcaoSegura(() =>
          registrarInteracaoWhatsAppWebAction(perfil, leadId, mensagem, tpl?.titulo),
        );
        toast.success("WhatsApp aberto e interação registrada na timeline!");
      }
    });
  }

  return (
    <Card className="border-emerald-500/30 bg-emerald-500/5">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          <MessageCircle className="size-4" /> WhatsApp rápido (1 clique)
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {templates.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              variant={t.id === selecionado ? "default" : "outline"}
              className="h-7 text-xs"
              onClick={() => {
                setSelecionado(t.id);
                setLinkFallback(null);
              }}
            >
              {t.titulo}
            </Button>
          ))}
        </div>
        {mensagem && <p className="rounded border bg-background p-2.5 text-xs text-muted-foreground">{mensagem}</p>}
        <Button type="button" size="sm" disabled={pendente} onClick={enviarMensagem} className="w-fit bg-emerald-600 hover:bg-emerald-700 text-white">
          <Send className="size-3.5" /> Enviar no WhatsApp (API ou Web) e registrar
          <ExternalLink className="size-3 opacity-75" />
        </Button>
        {linkFallback && (
          <a
            href={linkFallback.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              const alvo = linkFallback;
              setLinkFallback(null);
              void executarAcaoSegura(() =>
                registrarInteracaoWhatsAppWebAction(perfil, leadId, alvo.mensagem, alvo.modelo),
              );
            }}
            className="inline-flex w-fit items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 underline hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <ExternalLink className="size-3.5" /> Toque aqui para abrir o WhatsApp e registrar
          </a>
        )}
      </CardContent>
    </Card>
  );
}
