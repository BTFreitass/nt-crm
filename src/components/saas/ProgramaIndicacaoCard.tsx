"use client";

import { Copy, Gift, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { formatarMoeda } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ProgramaIndicacaoCard({
  codigo,
  indicadas,
  creditos,
}: {
  codigo: string;
  indicadas: number;
  creditos: number;
}) {
  const origem = typeof window !== "undefined" ? window.location.origin : "https://nt-crm-eight.vercel.app";
  const linkIndicacao = `${origem}/cadastro?ref=${codigo}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(
    `Estou usando o NT CRM na minha imobiliária (Kanban em tempo real, Simulador Caixa/Consórcio e Site próprio) e recomendo muito! Crie sua conta com 14 dias grátis pelo meu link:\n\n${linkIndicacao}`,
  )}`;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Gift className="size-6 text-primary" /> Indique uma Imobiliária
        </h1>
        <p className="text-sm text-muted-foreground">
          Compartilhe seu link exclusivo e ganhe R$ 100,00 em créditos automáticos na mensalidade assim que cada imobiliária indicada pagar a 1ª fatura no NT CRM.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Imobiliárias indicadas</CardDescription>
            <CardTitle className="text-3xl">{indicadas}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardHeader className="pb-2">
            <CardDescription>Créditos acumulados</CardDescription>
            <CardTitle className="text-3xl text-emerald-600">{formatarMoeda(creditos)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seu link exclusivo de indicação</CardTitle>
          <CardDescription>Código: <code className="font-mono font-bold">{codigo}</code></CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="truncate rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs">{linkIndicacao}</div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(linkIndicacao);
                toast.success("Link de indicação copiado!");
              }}
            >
              <Copy className="mr-1.5 size-3.5" /> Copiar link
            </Button>
            <Button asChild size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
              <a href={waHref} target="_blank" rel="noreferrer">
                <MessageCircle className="mr-1.5 size-3.5" /> Indicar no WhatsApp
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
