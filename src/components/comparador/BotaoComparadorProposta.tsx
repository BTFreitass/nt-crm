"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, Loader2, MessageCircle, Scale } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { criarComparadorPropostaAction } from "@/app/actions/comparador";
import { linkWhatsApp } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function BotaoComparadorProposta({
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
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<"FINANCIAMENTO_X_CONSORCIO" | "IMOVEIS">("FINANCIAMENTO_X_CONSORCIO");
  const [titulo, setTitulo] = useState("Comparativo Financiamento Caixa × Consórcio");
  const [aTitulo, setATitulo] = useState("Financiamento Caixa (MCMV)");
  const [aValor, setAValor] = useState("R$ 260.000");
  const [aEntrada, setAEntrada] = useState("R$ 26.000 (ou FGTS)");
  const [aParcela, setAParcela] = useState("R$ 1.650 / mês");
  const [aPrazo, setAPrazo] = useState("420 meses");

  const [bTitulo, setBTitulo] = useState("Consórcio Embracon (Sem Juros)");
  const [bValor, setBValor] = useState("R$ 260.000");
  const [bEntrada, setBEntrada] = useState("R$ 0 (Lance embutido)");
  const [bParcela, setBParcela] = useState("R$ 1.180 / mês");
  const [bPrazo, setBPrazo] = useState("180 meses");

  const [linkGerado, setLinkGerado] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pendente, startTransition] = useTransition();

  function trocarTipo(novo: "FINANCIAMENTO_X_CONSORCIO" | "IMOVEIS") {
    setTipo(novo);
    setLinkGerado(null);
    if (novo === "IMOVEIS") {
      setTitulo("Comparativo de Imóveis Selecionados");
      setATitulo("Opção A · Apartamento 2 Quartos");
      setBTitulo("Opção B · Casa em Condomínio");
    } else {
      setTitulo("Comparativo Financiamento Caixa × Consórcio");
      setATitulo("Financiamento Caixa (MCMV)");
      setBTitulo("Consórcio Embracon (Sem Juros)");
    }
  }

  function gerar() {
    startTransition(async () => {
      const r = await criarComparadorPropostaAction(perfil, {
        leadId,
        clienteNome,
        titulo,
        tipo,
        itens: [
          {
            titulo: aTitulo,
            subtitulo: tipo === "IMOVEIS" ? "Opção 1" : "Crédito imediato",
            valorTotal: aValor,
            entrada: aEntrada,
            parcelaMensal: aParcela,
            prazo: aPrazo,
            destaques:
              tipo === "IMOVEIS"
                ? ["Pronto para financiamento", "Aceita FGTS na entrada"]
                : ["Entrega imediata", "Aceita subsídio e FGTS"],
          },
          {
            titulo: bTitulo,
            subtitulo: tipo === "IMOVEIS" ? "Opção 2" : "Planejamento sem juros",
            valorTotal: bValor,
            entrada: bEntrada,
            parcelaMensal: bParcela,
            prazo: bPrazo,
            destaques:
              tipo === "IMOVEIS"
                ? ["Maior potencial de valorização", "Condição facilitada"]
                : ["Sem juros bancários", "Parcela reduzida + lance embutido"],
            recomendado: true,
          },
        ],
      });
      if (!r.ok) return void toast.error(r.erro);
      const url = `${window.location.origin}/comparativo/${r.data.tokenPublico}`;
      setLinkGerado(url);
      toast.success("Comparador gerado! Você será notificado no sino quando o cliente abrir.");
    });
  }

  const waHref = linkGerado
    ? linkWhatsApp(
        telefone,
        `Olá ${clienteNome.split(" ")[0]}! Montei um comparativo lado a lado para facilitar sua decisão (${titulo}):\n\n${linkGerado}`,
      )
    : null;

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          <Scale className="mr-1.5 size-3.5" /> Comparar propostas (Link)
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="size-4 text-primary" /> Comparador Público de Propostas
          </DialogTitle>
          <DialogDescription>
            Envie um link rastreado comparando lado a lado 2 opções para {clienteNome}.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={tipo === "FINANCIAMENTO_X_CONSORCIO" ? "default" : "outline"}
              onClick={() => trocarTipo("FINANCIAMENTO_X_CONSORCIO")}
            >
              Financiamento × Consórcio
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tipo === "IMOVEIS" ? "default" : "outline"}
              onClick={() => trocarTipo("IMOVEIS")}
            >
              Imóvel A × Imóvel B
            </Button>
          </div>

          <div className="grid gap-1.5">
            <Label>Título do comparativo</Label>
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Opção A</p>
              <Input value={aTitulo} onChange={(e) => setATitulo(e.target.value)} placeholder="Nome da opção A" />
              <Input value={aValor} onChange={(e) => setAValor(e.target.value)} placeholder="Valor total" />
              <Input value={aEntrada} onChange={(e) => setAEntrada(e.target.value)} placeholder="Entrada" />
              <Input value={aParcela} onChange={(e) => setAParcela(e.target.value)} placeholder="Parcela mensal" />
              <Input value={aPrazo} onChange={(e) => setAPrazo(e.target.value)} placeholder="Prazo" />
            </div>

            <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/[0.02] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Opção B (Destaque)</p>
              <Input value={bTitulo} onChange={(e) => setBTitulo(e.target.value)} placeholder="Nome da opção B" />
              <Input value={bValor} onChange={(e) => setBValor(e.target.value)} placeholder="Valor total" />
              <Input value={bEntrada} onChange={(e) => setBEntrada(e.target.value)} placeholder="Entrada" />
              <Input value={bParcela} onChange={(e) => setBParcela(e.target.value)} placeholder="Parcela mensal" />
              <Input value={bPrazo} onChange={(e) => setBPrazo(e.target.value)} placeholder="Prazo" />
            </div>
          </div>

          <Button type="button" disabled={pendente} onClick={gerar}>
            {pendente && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            Gerar link rastreado
          </Button>

          {linkGerado && (
            <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Link pronto! Você receberá aviso no sininho assim que o cliente abrir:
              </p>
              <div className="truncate rounded border bg-background px-2.5 py-1.5 font-mono text-xs">{linkGerado}</div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(linkGerado);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2000);
                  }}
                >
                  {copiado ? <Check className="mr-1.5 size-3.5" /> : <Copy className="mr-1.5 size-3.5" />}
                  {copiado ? "Copiado!" : "Copiar link"}
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={linkGerado} target="_blank" rel="noreferrer">
                    <ExternalLink className="mr-1.5 size-3.5" /> Abrir
                  </a>
                </Button>
                {waHref && (
                  <Button asChild size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                    <a href={waHref} target="_blank" rel="noreferrer">
                      <MessageCircle className="mr-1.5 size-3.5" /> Enviar no WhatsApp
                    </a>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
