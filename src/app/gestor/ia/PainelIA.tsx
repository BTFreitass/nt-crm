"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Copy, FileScan, Sparkles } from "lucide-react";
import type { ConsumoIAMes } from "@/modules/ia/ia.service";
import type { DadosDocumentoIA, QualificacaoLeadIA } from "@/modules/ia/ia.extrator";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { lerDocumentoIaAction, qualificarLeadIaAction } from "./actions";

type HistoricoIAUI = {
  id: string;
  tipo: string;
  provedor: string;
  entrada: string;
  usuarioNome: string | null;
  criadoEm: string;
};

export function PainelIA({
  geminiConfigurado,
  consumo,
  historico,
}: {
  geminiConfigurado: boolean;
  consumo: ConsumoIAMes;
  historico: HistoricoIAUI[];
}) {
  const [pendente, startTransition] = useTransition();
  const [msgLead, setMsgLead] = useState("");
  const [resLead, setResLead] = useState<{ provedor: string; resultado: QualificacaoLeadIA; cotaExcedida?: boolean } | null>(null);

  const [textoDoc, setTextoDoc] = useState("");
  const [resDoc, setResDoc] = useState<{ provedor: string; resultado: DadosDocumentoIA; cotaExcedida?: boolean } | null>(null);
  const pctConsumo = consumo.limiteMes > 0 ? Math.min(100, Math.round((consumo.usadasMes / consumo.limiteMes) * 100)) : 0;

  function analisarLead(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await qualificarLeadIaAction(msgLead);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setResLead(r.data);
      toast.success("Qualificação concluída!");
    });
  }

  function analisarDoc(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await lerDocumentoIaAction(textoDoc);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setResDoc(r.data);
      toast.success("Dados extraídos com sucesso!");
    });
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <span>Motor ativo:</span>
          <Badge variant={geminiConfigurado && !consumo.cotaExcedida ? "default" : "secondary"} className="h-auto max-w-full whitespace-normal py-1 text-left">
            {geminiConfigurado
              ? consumo.cotaExcedida
                ? "Modo local (franquia mensal de IA atingida — sem custo extra)"
                : `IA Generativa ativa (${consumo.modelo})`
              : "Modo local inteligente (sem custo — contate o suporte para ativar IA generativa)"}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">
            Franquia IA ({consumo.planoNome}): <strong className="text-foreground">{consumo.usadasMes}</strong> /{" "}
            {consumo.limiteMes.toLocaleString("pt-BR")} análises no mês
          </span>
          <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${consumo.cotaExcedida ? "bg-amber-500" : "bg-primary"}`}
              style={{ width: `${pctConsumo}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        {/* SDR IA */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-primary" /> Atendimento inicial de leads (SDR IA)
            </CardTitle>
            <CardDescription>Cole a mensagem recebida do cliente para qualificar intenção, perfil e gerar resposta pronta.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <form onSubmit={analisarLead} className="grid gap-3">
              <textarea
                rows={4}
                value={msgLead}
                onChange={(e) => setMsgLead(e.target.value)}
                placeholder="Ex.: Olá, vi o anúncio do 2 quartos. Tenho renda de R$ 5.500 e quero usar FGTS para visitar sábado."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                required
              />
              <Button type="submit" disabled={pendente}>
                Qualificar e sugerir resposta
              </Button>
            </form>

            {resLead && (
              <div className="grid gap-2.5 rounded-md border bg-muted/40 p-3.5 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  <Badge>{resLead.resultado.intencao}</Badge>
                  <Badge variant={resLead.resultado.urgencia === "ALTA" ? "destructive" : "secondary"}>
                    Urgência: {resLead.resultado.urgencia}
                  </Badge>
                  {resLead.resultado.tipologiaDesejada && <Badge variant="outline">{resLead.resultado.tipologiaDesejada}</Badge>}
                  {resLead.resultado.possuiFgts && <Badge variant="outline">FGTS</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{resLead.resultado.resumo}</p>
                <div className="rounded border bg-background p-2.5">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Resposta sugerida:</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs"
                      onClick={() => {
                        navigator.clipboard.writeText(resLead.resultado.respostaSugerida);
                        toast.success("Resposta copiada!");
                      }}
                    >
                      <Copy className="size-3" /> Copiar
                    </Button>
                  </div>
                  <p className="text-sm">{resLead.resultado.respostaSugerida}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Leitura de documentos */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileScan className="size-4 text-primary" /> Leitura automática de documentos
            </CardTitle>
            <CardDescription>Extraia CPF, nome, renda e contatos de holerites, extratos FGTS ou fichas cadastrais.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <form onSubmit={analisarDoc} className="grid gap-3">
              <textarea
                rows={4}
                value={textoDoc}
                onChange={(e) => setTextoDoc(e.target.value)}
                placeholder="Cole aqui o texto/OCR do comprovante de renda, RG/CPF ou extrato FGTS..."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                required
              />
              <Button type="submit" disabled={pendente}>
                Extrair campos
              </Button>
            </form>

            {resDoc && (
              <div className="grid gap-2 rounded-md border bg-muted/40 p-3.5 text-sm">
                <Badge className="w-fit">{resDoc.resultado.tipoDocumento.replace(/_/g, " ")}</Badge>
                <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Nome:</span> <span className="font-medium">{resDoc.resultado.nome ?? "—"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">CPF:</span> <span className="font-medium">{resDoc.resultado.cpf ?? "—"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Renda:</span>{" "}
                    <span className="font-medium">
                      {resDoc.resultado.rendaMensal ? `R$ ${resDoc.resultado.rendaMensal.toLocaleString("pt-BR")}` : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Telefone:</span> <span className="font-medium">{resDoc.resultado.telefone ?? "—"}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-muted-foreground">E-mail:</span> <span className="font-medium">{resDoc.resultado.email ?? "—"}</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Histórico */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimas análises de IA ({historico.length})</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {historico.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma análise registrada ainda.</p>
          ) : (
            historico.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{h.tipo === "ATENDIMENTO_LEAD" ? "SDR Lead" : "Documento"}</Badge>
                    <span className="text-xs text-muted-foreground">{h.provedor}</span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground mt-0.5">{h.entrada}</p>
                </div>
                <span className="text-xs text-muted-foreground">{new Date(h.criadoEm).toLocaleString("pt-BR")}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
