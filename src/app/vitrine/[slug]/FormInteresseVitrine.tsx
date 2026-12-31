"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enviarInteresseVitrineAction } from "./actions";

export function FormInteresseVitrine({
  slug,
  opcoes,
}: {
  slug: string;
  opcoes: { label: string; empreendimentoId: string | null }[];
}) {
  const [pendente, startTransition] = useTransition();
  const [enviado, setEnviado] = useState(false);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [opcaoIdx, setOpcaoIdx] = useState("0");
  const [mensagem, setMensagem] = useState("");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const esc = opcoes[Number(opcaoIdx)];
    startTransition(async () => {
      const r = await enviarInteresseVitrineAction({
        slug,
        nome,
        telefone,
        email,
        empreendimentoId: esc?.empreendimentoId ?? null,
        imovelTitulo: esc?.label,
        mensagem,
      });
      if (!r.ok) return void toast.error(r.erro);
      setEnviado(true);
      toast.success("Recebemos seu interesse! Um corretor falará com você em instantes.");
    });
  }

  if (enviado) {
    return (
      <Card className="border-emerald-500/40 bg-emerald-500/5">
        <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
          <CheckCircle2 className="size-10 text-emerald-600" />
          <p className="text-base font-semibold">Solicitação enviada com sucesso!</p>
          <p className="text-xs text-muted-foreground">Nossa equipe comercial já recebeu seus dados e entrará em contato no WhatsApp.</p>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setEnviado(false)}>
            Enviar outro interesse
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card id="contato">
      <CardHeader>
        <CardTitle className="text-base">Receba tabela, plantas e simulação</CardTitle>
        <CardDescription>Preencha abaixo e um especialista entra em contato no seu WhatsApp.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} className="grid gap-3">
          <div className="grid gap-1">
            <Label htmlFor="vit-nome" className="text-xs">
              Seu nome
            </Label>
            <Input id="vit-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome completo" required />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1">
              <Label htmlFor="vit-tel" className="text-xs">
                WhatsApp com DDD
              </Label>
              <Input id="vit-tel" className="w-full min-w-0" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(79) 99999-0000" required />
            </div>
            <div className="grid min-w-0 gap-1">
              <Label htmlFor="vit-email" className="text-xs">
                E-mail (opcional)
              </Label>
              <Input id="vit-email" className="w-full min-w-0" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
            </div>
          </div>
          {opcoes.length > 0 && (
            <div className="grid min-w-0 gap-1">
              <Label htmlFor="vit-imovel" className="text-xs">
                Imóvel de interesse
              </Label>
              <select
                id="vit-imovel"
                value={opcaoIdx}
                onChange={(e) => setOpcaoIdx(e.target.value)}
                className="flex h-9 w-full min-w-0 rounded-md border bg-background px-2.5 text-sm"
              >
                {opcoes.map((o, i) => (
                  <option key={i} value={String(i)}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid gap-1">
            <Label htmlFor="vit-msg" className="text-xs">
              Mensagem (opcional)
            </Label>
            <Input id="vit-msg" value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder="Ex.: Quero simular com FGTS" />
          </div>
          <Button type="submit" disabled={pendente}>
            <Send className="size-4" /> Quero mais informações
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
