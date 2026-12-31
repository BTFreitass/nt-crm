"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { FileSignature, MessageSquare, Send } from "lucide-react";
import type { TipoIntegracao } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { PROVEDORES_WHATSAPP } from "@/modules/integracoes/integracoes.catalogo";
import {
  TEMPLATE_ANIVERSARIO_PADRAO,
  TEMPLATE_BOAS_VINDAS_PADRAO,
} from "@/modules/integracoes/whatsapp-automacao.regras";
import { salvarIntegracaoAction, testarIntegracaoAction } from "./actions";

type ConfigUI = {
  tipo: TipoIntegracao;
  provedor: string;
  ativa: boolean;
  modoSimulacao: boolean;
  baseUrl: string;
  phoneNumberId: string;
  instancia: string;
  temToken: boolean;
  autoBoasVindasLead?: boolean;
  autoAvisoCorretor?: boolean;
  autoAniversario?: boolean;
  templateBoasVindas?: string;
  templateAniversario?: string;
};

type LogUI = {
  id: string;
  tipo: TipoIntegracao;
  provedor: string;
  evento: string;
  destino: string | null;
  status: string;
  detalhes: string | null;
  criadoEm: string;
};

function CardIntegracao({
  titulo,
  descricao,
  icone,
  provedores,
  inicial,
  placeholderDestino,
}: {
  titulo: string;
  descricao: string;
  icone: React.ReactNode;
  provedores: readonly { id: string; nome: string }[];
  inicial: ConfigUI;
  placeholderDestino: string;
}) {
  const [pendente, startTransition] = useTransition();
  const [provedor, setProvedor] = useState(inicial.provedor);
  const [ativa, setAtiva] = useState(inicial.ativa);
  const [modoSimulacao, setModoSimulacao] = useState(inicial.modoSimulacao);
  const [baseUrl, setBaseUrl] = useState(inicial.baseUrl);
  const [phoneNumberId, setPhoneNumberId] = useState(inicial.phoneNumberId);
  const [instancia, setInstancia] = useState(inicial.instancia);
  const [apiToken, setApiToken] = useState("");
  const [destinoTeste, setDestinoTeste] = useState("");
  const [autoBoasVindasLead, setAutoBoasVindasLead] = useState(Boolean(inicial.autoBoasVindasLead));
  const [autoAvisoCorretor, setAutoAvisoCorretor] = useState(Boolean(inicial.autoAvisoCorretor));
  const [autoAniversario, setAutoAniversario] = useState(Boolean(inicial.autoAniversario));
  const [templateBoasVindas, setTemplateBoasVindas] = useState(inicial.templateBoasVindas || TEMPLATE_BOAS_VINDAS_PADRAO);
  const [templateAniversario, setTemplateAniversario] = useState(inicial.templateAniversario || TEMPLATE_ANIVERSARIO_PADRAO);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await salvarIntegracaoAction({
        tipo: inicial.tipo,
        provedor,
        ativa,
        modoSimulacao,
        baseUrl,
        phoneNumberId,
        instancia,
        apiToken: apiToken || undefined,
        ...(inicial.tipo === "WHATSAPP"
          ? {
              autoBoasVindasLead,
              autoAvisoCorretor,
              autoAniversario,
              templateBoasVindas,
              templateAniversario,
            }
          : {}),
      });
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(`${titulo} salvo.`);
      setApiToken("");
    });
  }

  function testar() {
    startTransition(async () => {
      const r = await testarIntegracaoAction(inicial.tipo, destinoTeste);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(r.data.detalhes);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icone} {titulo}
          <Badge variant={modoSimulacao ? "secondary" : "default"}>{modoSimulacao ? "Simulação" : "Produção"}</Badge>
        </CardTitle>
        <CardDescription>{descricao}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form onSubmit={salvar} className="grid gap-3.5">
          <div className="grid gap-1.5">
            <Label>Provedor</Label>
            <select
              value={provedor}
              onChange={(e) => setProvedor(e.target.value)}
              className="flex h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {provedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} />
              Integração ativa
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={modoSimulacao} onChange={(e) => setModoSimulacao(e.target.checked)} />
              Modo simulação (sem chamadas pagas)
            </label>
          </div>

          {provedor !== "SIMULACAO" && (
            <div className="grid gap-3 rounded-md border p-3">
              {inicial.tipo === "WHATSAPP" && provedor === "META_CLOUD" && (
                <div className="grid gap-1">
                  <Label className="text-xs">Phone Number ID (Meta)</Label>
                  <Input value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} placeholder="Ex.: 109876543210" />
                </div>
              )}
              {inicial.tipo === "WHATSAPP" && provedor === "EVOLUTION" && (
                <>
                  <div className="grid gap-1">
                    <Label className="text-xs">URL da instância</Label>
                    <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.suainstancia.com" />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-xs">Nome da instância</Label>
                    <Input value={instancia} onChange={(e) => setInstancia(e.target.value)} placeholder="nt-crm" />
                  </div>
                </>
              )}
              <div className="grid gap-1">
                <Label className="text-xs">
                  Token / API Key {inicial.temToken && "(já configurado — deixe vazio para manter)"}
                </Label>
                <Input type="password" value={apiToken} onChange={(e) => setApiToken(e.target.value)} placeholder="Cole a chave da API" />
              </div>
            </div>
          )}

          {inicial.tipo === "WHATSAPP" && (
            <div className="grid gap-3 rounded-md border bg-muted/20 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Automações automáticas do WhatsApp
              </p>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={autoBoasVindasLead}
                  onChange={(e) => setAutoBoasVindasLead(e.target.checked)}
                />
                Boas-vindas automática para novo lead (webhook, site e vitrine)
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={autoAvisoCorretor}
                  onChange={(e) => setAutoAvisoCorretor(e.target.checked)}
                />
                Avisar corretor no WhatsApp ao receber ou reativar lead
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={autoAniversario}
                  onChange={(e) => setAutoAniversario(e.target.checked)}
                />
                Parabéns automático para aniversariantes (cron diário)
              </label>
              <div className="grid gap-1">
                <Label className="text-xs">Template de boas-vindas</Label>
                <Textarea
                  rows={2}
                  value={templateBoasVindas}
                  onChange={(e) => setTemplateBoasVindas(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Template de aniversário</Label>
                <Textarea
                  rows={2}
                  value={templateAniversario}
                  onChange={(e) => setTemplateAniversario(e.target.value)}
                  className="text-xs"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Variáveis: <code>{"{primeiroNome}"}</code>, <code>{"{nome}"}</code>, <code>{"{empresa}"}</code>, <code>{"{corretor}"}</code> e <code>{"{empreendimento}"}</code>.
              </p>
            </div>
          )}

          <Button type="submit" disabled={pendente}>
            Salvar configuração
          </Button>
        </form>

        <div className="flex gap-2 border-t pt-3">
          <Input
            value={destinoTeste}
            onChange={(e) => setDestinoTeste(e.target.value)}
            placeholder={placeholderDestino}
          />
          <Button type="button" variant="outline" disabled={pendente} onClick={testar}>
            <Send className="size-3.5" /> Testar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function GerenciadorIntegracoes({
  whatsapp,
  logs,
}: {
  whatsapp: ConfigUI;
  assinatura?: ConfigUI;
  logs: LogUI[];
}) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <CardIntegracao
          titulo="WhatsApp"
          descricao="Envio de mensagens registradas automaticamente na timeline do lead."
          icone={<MessageSquare className="size-4" />}
          provedores={PROVEDORES_WHATSAPP}
          inicial={whatsapp}
          placeholderDestino="Telefone de teste (ex.: 79999990000)"
        />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileSignature className="size-4" /> Assinatura eletrônica
            </CardTitle>
            <CardDescription>
              Use o módulo nativo de Assinatura Eletrônica para enviar documentos com validade auditável (SHA-256 + IP). O envio direto de contratos a partir da ficha da reserva via provedores externos ainda não está ativo nesta versão.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href="/gestor/assinaturas">Abrir Assinatura Eletrônica Nativa</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico de integrações</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum disparo registrado ainda.</p>
          ) : (
            <div className="grid gap-2">
              {logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={l.status === "ERRO" ? "destructive" : l.status === "SIMULADO" ? "secondary" : "default"}>
                      {l.status}
                    </Badge>
                    <span className="font-medium">{l.tipo === "WHATSAPP" ? "WhatsApp" : "Assinatura"}</span>
                    <span className="text-xs text-muted-foreground">({l.provedor})</span>
                    <span className="text-muted-foreground">{l.detalhes ?? l.evento}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(l.criadoEm).toLocaleString("pt-BR")}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
