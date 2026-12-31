"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Clock, Copy, Pause, Play, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";
import { alternarWebhookAction, criarWebhookAction, excluirWebhookAction, executarVencimentosAction, testarWebhookAction } from "./actions";

type WebhookUI = {
  id: string;
  nome: string;
  origem: string;
  empreendimentoNome: string | null;
  token: string;
  ativo: boolean;
  recebidos: number;
  ultimoRecebidoEm: string | null;
};

type LogUI = {
  id: string;
  webhookNome: string;
  status: string;
  mensagem: string | null;
  criadoEm: string;
};

export function GerenciadorWebhooks({
  webhooks,
  logs,
  empreendimentos,
}: {
  webhooks: WebhookUI[];
  logs: LogUI[];
  empreendimentos: { id: string; nome: string }[];
}) {
  const [pendente, startTransition] = useTransition();
  const [nome, setNome] = useState("");
  const [origem, setOrigem] = useState("Site");
  const [empreendimentoId, setEmpreendimentoId] = useState("");
  const [excluindo, setExcluindo] = useState<WebhookUI | null>(null);

  function criar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await criarWebhookAction({ nome, origem, empreendimentoId: empreendimentoId || null });
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success("Webhook criado!");
      setNome("");
    });
  }

  function copiarUrl(token: string) {
    const url = `${window.location.origin}/api/webhooks/leads/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("URL do webhook copiada!");
  }

  function rodarVencimentos() {
    startTransition(async () => {
      const r = await executarVencimentosAction();
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(
        `Rotina executada: ${r.data.reservasCanceladas} reserva(s) expirada(s), ${r.data.leadsProcessados} lead(s) verificado(s) (${r.data.leadsRedistribuidos} redistribuído(s)) e ${r.data.aniversariantesNotificados} aviso(s) de aniversário.`,
      );
    });
  }

  return (
    <div className="grid gap-6">
      {/* Vencimento automático */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="size-4" /> Vencimento automático (leads e reservas)
            </CardTitle>
            <CardDescription>
              Roda automaticamente todo dia na Vercel (`/api/cron/vencimentos`), expirando reservas fora do prazo, redistribuindo leads vencidos pela roleta, avisando aniversariantes do dia e alertando sobre vencimento de trials.
            </CardDescription>
          </div>
          <Button variant="outline" disabled={pendente} onClick={rodarVencimentos}>
            Executar verificação agora
          </Button>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Novo webhook de entrada</CardTitle>
            <CardDescription>
              Receba leads via POST JSON de landing pages, portais imobiliários, Zapier ou Meta Lead Ads.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={criar} className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="wh-nome">Nome</Label>
                <Input id="wh-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Formulário do site" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="wh-origem">Origem gravada no lead</Label>
                <Input id="wh-origem" value={origem} onChange={(e) => setOrigem(e.target.value)} placeholder="Ex.: Site, Meta Ads, ZAP Imóveis" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="wh-emp">Empreendimento padrão (opcional)</Label>
                <select
                  id="wh-emp"
                  value={empreendimentoId}
                  onChange={(e) => setEmpreendimentoId(e.target.value)}
                  className="flex h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Nenhum padrão</option>
                  {empreendimentos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nome}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" disabled={pendente}>
                <Plus className="size-4" /> Gerar endpoint
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:col-span-7 content-start">
          {webhooks.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Nenhum webhook criado ainda.
              </CardContent>
            </Card>
          ) : (
            webhooks.map((w) => (
              <Card key={w.id}>
                <CardContent className="grid gap-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium flex items-center gap-2">
                        {w.nome}
                        <Badge variant={w.ativo ? "default" : "secondary"}>{w.ativo ? "Ativo" : "Pausado"}</Badge>
                        <Badge variant="outline">{w.recebidos} recebidos</Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Origem: {w.origem} · {w.empreendimentoNome ?? "Sem empreendimento padrão"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        size="sm"
                        variant="default"
                        disabled={pendente || !w.ativo}
                        onClick={() =>
                          startTransition(async () => {
                            const r = await testarWebhookAction(w.id);
                            if (!r.ok) toast.error(r.erro);
                            else toast.success(r.data.mensagem);
                          })
                        }
                        title="Simula a chegada de um lead real por este webhook e testa a roleta"
                        className="h-8 gap-1 text-xs"
                      >
                        <Send className="size-3.5" /> Enviar lead de teste
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => copiarUrl(w.token)} className="h-8 text-xs">
                        <Copy className="size-3.5" /> Copiar URL
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        disabled={pendente}
                        onClick={() =>
                          startTransition(async () => {
                            const r = await alternarWebhookAction(w.id, !w.ativo);
                            if (!r.ok) toast.error(r.erro);
                          })
                        }
                        title={w.ativo ? "Pausar" : "Ativar"}
                      >
                        {w.ativo ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        disabled={pendente}
                        onClick={() => setExcluindo(w)}
                        title="Excluir"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                  <code className="block overflow-x-auto rounded bg-muted px-2.5 py-1.5 text-xs">
                    POST /api/webhooks/leads/{w.token}
                  </code>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Guia de integração rápida (Meta Ads / Zapier / Make / n8n) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Guia Rápido de Integração (Meta Lead Ads, Zapier, Make, n8n e Site)</CardTitle>
          <CardDescription>
            Envie um <code>POST</code> com JSON para a URL do webhook acima. O lead entra automaticamente no Kanban e na roleta de corretores.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Exemplo de JSON aceito</span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => {
                  const json = JSON.stringify(
                    {
                      nome: "Maria Oliveira",
                      telefone: "61999998888",
                      email: "maria@email.com",
                      observacoes: "Interesse no 2 quartos - Campanha Instagram",
                    },
                    null,
                    2,
                  );
                  void navigator.clipboard.writeText(json);
                  toast.success("JSON de exemplo copiado!");
                }}
              >
                <Copy className="mr-1 size-3" /> Copiar JSON
              </Button>
            </div>
            <pre className="overflow-x-auto rounded-lg border bg-muted/50 p-3 text-xs">
{`{
  "nome": "Maria Oliveira",
  "telefone": "61999998888",
  "email": "maria@email.com",
  "observacoes": "Interesse no 2 quartos - Instagram"
}`}
            </pre>
          </div>
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Como conectar em 3 passos:</p>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>Crie um webhook acima (ex.: <strong>Meta Lead Ads · Instagram</strong>) e clique em <strong>Copiar URL</strong>.</li>
              <li>No <strong>Make / Zapier / n8n</strong>, conecte o gatilho <em>Facebook Lead Ads</em> a uma ação <em>HTTP POST (JSON)</em> apontando para a URL copiada.</li>
              <li>Clique em <strong>Enviar lead de teste</strong> acima para validar na hora se o lead cai no Kanban e no corretor certo da roleta.</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* Últimos eventos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimos recebimentos</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum evento recebido ainda.</p>
          ) : (
            <div className="grid gap-2">
              {logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant={l.status === "SUCESSO" ? "default" : "destructive"}>{l.status}</Badge>
                    <span className="font-medium">{l.webhookNome}</span>
                    <span className="text-muted-foreground">{l.mensagem}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(l.criadoEm).toLocaleString("pt-BR")}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <DialogoConfirmacao
        aberto={Boolean(excluindo)}
        onFechar={() => setExcluindo(null)}
        titulo="Excluir webhook?"
        descricao={`O endpoint "${excluindo?.nome ?? ""}" deixará de receber novos leads imediatamente.`}
        rotuloConfirmar="Excluir webhook"
        destrutivo
        carregando={pendente}
        onConfirmar={() => {
          if (!excluindo) return;
          const alvo = excluindo;
          startTransition(async () => {
            const r = await excluirWebhookAction(alvo.id);
            setExcluindo(null);
            if (!r.ok) toast.error(r.erro);
            else toast.success("Webhook excluído.");
          });
        }}
      />
    </div>
  );
}
