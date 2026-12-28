"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, Copy, FileSignature, Loader2, MessageCircle, Printer } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import { criarTermoVisitaAction, listarTermosVisitaLeadAction } from "@/app/actions/visitas";
import type { TermoVisitaResumo } from "@/modules/visitas/visitas.service";
import { formatarDataHora, linkWhatsApp } from "@/lib/format";
import { dataUrlImagemSegura, escaparHtml } from "@/lib/seguranca";
import { CanvasAssinatura } from "@/components/visitas/CanvasAssinatura";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function imprimirTermoPdf(t: TermoVisitaResumo) {
  const w = window.open("", "_blank", "width=880,height=740");
  if (!w) {
    toast.error("Permita pop-ups no navegador para gerar o PDF.");
    return;
  }
  const assinaturaSegura = dataUrlImagemSegura(t.assinaturaDataUrl);
  w.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Termo de Visita · ${escaparHtml(t.clienteNome)}</title>
  <style>
    @page { size: A4; margin: 3cm 2cm 2cm 3cm; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 24px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { font-size: 12px; color: #64748b; margin-bottom: 20px; }
    .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin-bottom: 18px; background: #f8fafc; font-size: 13px; }
    .decl { font-size: 13px; margin-bottom: 24px; text-align: justify; }
    .ass { border-top: 1px solid #334155; padding-top: 8px; width: 320px; text-align: center; font-size: 12px; margin-top: 12px; }
    img { max-height: 90px; display: block; margin: 0 auto 4px; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <h1>Termo Digital de Visita a Imóvel</h1>
  <div class="sub">Documento comprobatório de apresentação e intermediação imobiliária · NT CRM</div>
  <div class="box">
    <p><strong>Cliente:</strong> ${escaparHtml(t.clienteNome)}${t.clienteCpf ? ` · CPF: ${escaparHtml(t.clienteCpf)}` : ""}</p>
    <p><strong>Empreendimento / Imóvel:</strong> ${escaparHtml(t.empreendimentoNome)}${t.imovelDescricao ? ` — ${escaparHtml(t.imovelDescricao)}` : ""}</p>
    <p><strong>Data da visita:</strong> ${formatarDataHora(t.dataVisita)}</p>
    ${t.observacoes ? `<p><strong>Observações:</strong> ${escaparHtml(t.observacoes)}</p>` : ""}
  </div>
  <p class="decl">
    Declaro para os devidos fins que visitei o imóvel/empreendimento acima identificado acompanhado(a) pelo corretor responsável,
    tomando ciência das condições apresentadas nesta data e reconhecendo a intermediação imobiliária realizada.
  </p>
  <div>
    ${assinaturaSegura ? `<img src="${assinaturaSegura}" alt="Assinatura" />` : `<div style="height:64px"></div>`}
    <div class="ass">
      <strong>${escaparHtml(t.clienteNome)}</strong><br />
      ${t.assinadoEm ? `Assinado eletronicamente em ${formatarDataHora(t.assinadoEm)}` : "Aguardando assinatura"}
    </div>
  </div>
</body>
</html>`);
  w.document.close();
  w.focus();
  window.setTimeout(() => w.print(), 250);
}

export function TermosVisitaLead({
  perfil,
  leadId,
  clienteNome,
  clienteCpf,
  clienteTelefone,
  empreendimentoInicial,
}: {
  perfil: Perfil;
  leadId: string;
  clienteNome: string;
  clienteCpf?: string | null;
  clienteTelefone?: string | null;
  empreendimentoInicial?: string | null;
}) {
  const [lista, setLista] = useState<TermoVisitaResumo[]>([]);
  const [empreendimentoNome, setEmpreendimentoNome] = useState(empreendimentoInicial ?? "");
  const [imovelDescricao, setImovelDescricao] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [assinaturaDataUrl, setAssinaturaDataUrl] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  useEffect(() => {
    let cancelado = false;
    void listarTermosVisitaLeadAction(perfil, leadId).then((r) => {
      if (!cancelado && r.ok) setLista(r.data);
    });
    return () => {
      cancelado = true;
    };
  }, [perfil, leadId]);

  function montarUrl(token: string) {
    if (typeof window === "undefined") return `/visita/${token}`;
    return `${window.location.origin}/visita/${token}`;
  }

  function registrar(enviarWhatsApp: boolean) {
    if (!empreendimentoNome.trim()) {
      toast.error("Informe o empreendimento ou imóvel visitado.");
      return;
    }
    startTransition(async () => {
      const r = await criarTermoVisitaAction(perfil, {
        leadId,
        clienteNome,
        clienteCpf,
        clienteTelefone,
        empreendimentoNome,
        imovelDescricao,
        observacoes,
        assinaturaDataUrl,
      });
      if (!r.ok) return void toast.error(r.erro);
      setLista((prev) => [r.data, ...prev]);
      setImovelDescricao("");
      setObservacoes("");
      setAssinaturaDataUrl(null);

      if (enviarWhatsApp && !r.data.assinadoEm) {
        const link = montarUrl(r.data.tokenPublico);
        const wa = linkWhatsApp(
          clienteTelefone,
          `Olá ${clienteNome.split(" ")[0]}! Para registrar nossa visita ao *${r.data.empreendimentoNome}*, por favor assine o Termo de Visita digital neste link rápido: ${link}`,
        );
        if (wa) window.open(wa, "_blank", "noopener,noreferrer");
        toast.success("Termo criado e link aberto no WhatsApp!");
      } else if (r.data.assinadoEm) {
        toast.success("Termo de Visita assinado e salvo com sucesso!");
      } else {
        void navigator.clipboard.writeText(montarUrl(r.data.tokenPublico));
        toast.success("Termo criado e link de assinatura copiado!");
      }
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSignature className="size-4 text-primary" />
            Registrar Termo de Visita Digital
          </CardTitle>
          <CardDescription>
            Proteja sua comissão: colha a assinatura do cliente direto na tela do celular agora ou envie o link de assinatura pelo WhatsApp.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Empreendimento / Imóvel *</Label>
              <Input
                value={empreendimentoNome}
                onChange={(e) => setEmpreendimentoNome(e.target.value)}
                placeholder="Ex.: Residencial Parque das Flores"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unidade / Decorado / Endereço (opcional)</Label>
              <Input
                value={imovelDescricao}
                onChange={(e) => setImovelDescricao(e.target.value)}
                placeholder="Ex.: Torre B · Apto 402 / Stand decorado"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Observações da visita (opcional)</Label>
            <Textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex.: Cliente gostou da planta de 2 quartos, avaliando entrada com FGTS..."
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Assinatura na tela agora (opcional — se deixar em branco, envia link p/ o cliente assinar)</Label>
            <CanvasAssinatura onChange={setAssinaturaDataUrl} />
          </div>

          <div className="flex flex-wrap gap-2">
            {assinaturaDataUrl ? (
              <Button type="button" size="sm" disabled={pendente} onClick={() => registrar(false)}>
                {pendente ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <CheckCircle2 className="mr-1.5 size-3.5" />}
                Salvar Termo Assinado
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  disabled={pendente}
                  onClick={() => registrar(true)}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {pendente ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <MessageCircle className="mr-1.5 size-3.5" />}
                  Enviar link p/ assinar no WhatsApp
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={pendente} onClick={() => registrar(false)}>
                  <Copy className="mr-1.5 size-3.5" /> Gerar e copiar link
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {lista.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Termos de Visita Registrados ({lista.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {lista.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{t.empreendimentoNome}</span>
                    {t.imovelDescricao && <span className="text-muted-foreground">· {t.imovelDescricao}</span>}
                    <Badge variant={t.assinadoEm ? "default" : "secondary"} className="text-[10px]">
                      {t.assinadoEm ? "Assinado" : "Aguardando assinatura"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">
                    Visita em {formatarDataHora(t.dataVisita)}
                    {t.assinadoEm ? ` · Assinado em ${formatarDataHora(t.assinadoEm)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!t.assinadoEm && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-xs"
                      onClick={() => {
                        void navigator.clipboard.writeText(montarUrl(t.tokenPublico));
                        toast.success("Link de assinatura copiado!");
                      }}
                    >
                      <Copy className="size-3" /> Link
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 text-xs"
                    onClick={() => imprimirTermoPdf(t)}
                  >
                    <Printer className="size-3" /> PDF
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
