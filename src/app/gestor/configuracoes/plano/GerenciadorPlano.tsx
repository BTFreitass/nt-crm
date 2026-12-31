"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CreditCard, Pencil, Save, ShieldAlert, X } from "lucide-react";
import type { StatusAssinatura, StatusFatura } from "@/generated/prisma/enums";
import { LIMITE_ILIMITADO, type DefinicaoPlano, ehIlimitado, percentualUso } from "@/modules/saas/planos.regras";
import { gerarLinkPagamentoFaturaAction } from "@/app/actions/cobranca-saas";
import { formatarData, formatarMoeda } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  alterarPlanoAction,
  atualizarPlanoConfigAction,
  atualizarValorFaturaAction,
  pagarFaturaAction,
  verificarInadimplenciaAction,
} from "./actions";

type FaturaUI = {
  id: string;
  competencia: string;
  plano: string;
  valor: number;
  vencimento: string;
  status: StatusFatura;
  pagoEm: string | null;
};

type FormPlano = {
  codigo: string;
  nome: string;
  descricao: string;
  valorMensal: string;
  valorNormalMensal: string;
  limiteUsuarios: string;
  usuariosIlimitado: boolean;
  limiteLeads: string;
  leadsIlimitado: boolean;
  limiteEmpreendimentos: string;
  obrasIlimitado: boolean;
  limiteAnalisesIAMes: string;
  destaquesTexto: string;
};

function parseValorBR(raw: string): number {
  const limpo = raw.trim().replace(/\./g, "").replace(",", ".");
  return Number(limpo);
}

export function GerenciadorPlano({
  planoAtual,
  statusAssinatura,
  bloqueadaMotivo,
  trialAte,
  uso,
  limites,
  planos,
  podeEditarValores,
  faturas,
}: {
  planoAtual: string;
  statusAssinatura: StatusAssinatura;
  bloqueadaMotivo: string | null;
  trialAte: string | null;
  uso: { usuarios: number; leads: number; empreendimentos: number };
  limites: { usuarios: number; leads: number; empreendimentos: number };
  planos: DefinicaoPlano[];
  podeEditarValores: boolean;
  faturas: FaturaUI[];
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [modalPlano, setModalPlano] = useState<FormPlano | null>(null);
  const [editandoFatura, setEditandoFatura] = useState<string | null>(null);
  const [valorFaturaInput, setValorFaturaInput] = useState("");

  function abrirEditorPlano(p: DefinicaoPlano) {
    setModalPlano({
      codigo: p.codigo,
      nome: p.nome,
      descricao: p.descricao,
      valorMensal: p.valorMensal.toFixed(2).replace(".", ","),
      valorNormalMensal: p.valorNormalMensal ? p.valorNormalMensal.toFixed(2).replace(".", ",") : "",
      limiteUsuarios: ehIlimitado(p.limiteUsuarios) ? "50" : String(p.limiteUsuarios),
      usuariosIlimitado: ehIlimitado(p.limiteUsuarios),
      limiteLeads: ehIlimitado(p.limiteLeads) ? "10000" : String(p.limiteLeads),
      leadsIlimitado: ehIlimitado(p.limiteLeads),
      limiteEmpreendimentos: ehIlimitado(p.limiteEmpreendimentos) ? "20" : String(p.limiteEmpreendimentos),
      obrasIlimitado: ehIlimitado(p.limiteEmpreendimentos),
      limiteAnalisesIAMes: String(p.limiteAnalisesIAMes),
      destaquesTexto: p.destaques.join("\n"),
    });
  }

  function salvarEditorPlano() {
    if (!modalPlano) return;
    const valorMensal = parseValorBR(modalPlano.valorMensal);
    if (!Number.isFinite(valorMensal) || valorMensal < 0) {
      toast.error("Informe um valor mensal válido (ex.: 450,00).");
      return;
    }
    const valorNormalMensal = modalPlano.valorNormalMensal.trim()
      ? parseValorBR(modalPlano.valorNormalMensal)
      : null;
    if (valorNormalMensal !== null && (!Number.isFinite(valorNormalMensal) || valorNormalMensal < 0)) {
      toast.error("Valor normal de tabela inválido.");
      return;
    }

    const limiteUsuarios = modalPlano.usuariosIlimitado
      ? LIMITE_ILIMITADO
      : Math.max(1, parseInt(modalPlano.limiteUsuarios, 10) || 1);
    const limiteLeads = modalPlano.leadsIlimitado
      ? LIMITE_ILIMITADO
      : Math.max(1, parseInt(modalPlano.limiteLeads, 10) || 1);
    const limiteEmpreendimentos = modalPlano.obrasIlimitado
      ? LIMITE_ILIMITADO
      : Math.max(1, parseInt(modalPlano.limiteEmpreendimentos, 10) || 1);
    const limiteAnalisesIAMes = Math.max(0, parseInt(modalPlano.limiteAnalisesIAMes, 10) || 0);
    const destaques = modalPlano.destaquesTexto
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    startTransition(async () => {
      const r = await atualizarPlanoConfigAction({
        codigo: modalPlano.codigo,
        nome: modalPlano.nome,
        descricao: modalPlano.descricao,
        valorMensal,
        valorNormalMensal,
        limiteUsuarios,
        limiteLeads,
        limiteEmpreendimentos,
        limiteAnalisesIAMes,
        destaques,
      });
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setModalPlano(null);
      toast.success("Plano atualizado no sistema e na página inicial!");
      router.refresh();
    });
  }

  function salvarValorFatura(faturaId: string) {
    const num = parseValorBR(valorFaturaInput);
    if (!Number.isFinite(num) || num < 0) {
      toast.error("Informe um valor válido (ex.: 299,00).");
      return;
    }
    startTransition(async () => {
      const r = await atualizarValorFaturaAction(faturaId, num);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      setEditandoFatura(null);
      toast.success("Valor da fatura atualizado!");
      router.refresh();
    });
  }

  function trocarPlano(codigo: string) {
    startTransition(async () => {
      const r = await alterarPlanoAction(codigo);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(
        podeEditarValores || codigo === "teste"
          ? "Plano atualizado com sucesso!"
          : "Cobrança gerada! O novo plano será ativado automaticamente após a confirmação do pagamento.",
      );
      router.refresh();
    });
  }

  function confirmarPagamento(faturaId: string) {
    startTransition(async () => {
      const r = await pagarFaturaAction(faturaId);
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success("Pagamento registrado e assinatura regularizada!");
    });
  }

  const metricas = [
    { label: "Usuários ativos", atual: uso.usuarios, limite: limites.usuarios },
    { label: "Leads cadastrados", atual: uso.leads, limite: limites.leads },
    { label: "Empreendimentos ativos", atual: uso.empreendimentos, limite: limites.empreendimentos },
  ];

  return (
    <div className="grid gap-6">
      {bloqueadaMotivo && (
        <Alert variant="destructive">
          <ShieldAlert className="size-4" />
          <AlertDescription>
            Assinatura com restrição: {bloqueadaMotivo} Regularize a fatura em aberto abaixo para liberar todos os recursos.
          </AlertDescription>
        </Alert>
      )}

      {/* Consumo vs Limites */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              Consumo do plano atual
              <Badge variant={statusAssinatura === "INADIMPLENTE" ? "destructive" : "default"}>{statusAssinatura}</Badge>
            </CardTitle>
            <CardDescription>
              {trialAte ? `Período de avaliação até ${formatarData(new Date(trialAte))}.` : "Limites configurados para a sua empresa."}
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={pendente}
            onClick={() =>
              startTransition(async () => {
                const r = await verificarInadimplenciaAction();
                if (!r.ok) toast.error(r.erro);
                else toast.info(`Verificação concluída (${r.data.vencidas} fatura(s) marcada(s) como vencida).`);
              })
            }
          >
            Verificar cobranças
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {metricas.map((m) => {
            const pct = percentualUso(m.atual, m.limite);
            return (
              <div key={m.label} className="grid gap-1.5 rounded-md border p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{m.label}</span>
                  <span className="font-semibold">
                    {m.atual} / {ehIlimitado(m.limite) ? "Ilimitado" : m.limite}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full transition-all ${pct >= 90 ? "bg-destructive" : "bg-primary"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Catálogo de Planos */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {planos.map((p) => {
          const ativo = p.codigo === planoAtual;
          return (
            <Card key={p.codigo} className={ativo ? "border-primary bg-primary/5" : ""}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2 text-base">
                  <span>{p.nome}</span>
                  <div className="flex items-center gap-1">
                    {ativo && <Badge>Atual</Badge>}
                    {podeEditarValores && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-primary"
                        title={`Editar plano ${p.nome} (valores, limites e benefícios)`}
                        onClick={() => abrirEditorPlano(p)}
                      >
                        <Pencil className="size-3" /> Editar
                      </Button>
                    )}
                  </div>
                </CardTitle>
                <CardDescription>{p.descricao}</CardDescription>
                <div className="pt-2">
                  {p.valorNormalMensal && p.valorNormalMensal > p.valorMensal && (
                    <p className="text-xs text-muted-foreground line-through">
                      {formatarMoeda(p.valorNormalMensal)}/mês
                    </p>
                  )}
                  <p className="text-2xl font-bold">
                    {p.valorMensal === 0 ? "Grátis" : `${formatarMoeda(p.valorMensal)}/mês`}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="rounded-md bg-muted/50 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                  Limites: <strong>{ehIlimitado(p.limiteUsuarios) ? "Usuários ilim." : `${p.limiteUsuarios} usu.`}</strong> ·{" "}
                  <strong>{ehIlimitado(p.limiteLeads) ? "Leads ilim." : `${p.limiteLeads.toLocaleString("pt-BR")} leads`}</strong> ·{" "}
                  <strong>{ehIlimitado(p.limiteEmpreendimentos) ? "Obras ilim." : `${p.limiteEmpreendimentos} obras`}</strong>
                </div>
                <ul className="grid gap-1.5 text-xs text-muted-foreground">
                  {p.destaques.map((d) => (
                    <li key={d} className="flex items-center gap-1.5">
                      <Check className="size-3.5 shrink-0 text-emerald-600" /> {d}
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  variant={ativo ? "secondary" : "default"}
                  disabled={pendente || ativo}
                  onClick={() => trocarPlano(p.codigo)}
                >
                  {ativo ? "Plano ativo" : "Selecionar plano"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Modal de edição completa do plano (Super-Admin) */}
      <Dialog open={Boolean(modalPlano)} onOpenChange={(o) => !o && setModalPlano(null)}>
        <DialogContent className="flex max-h-[90vh] max-w-xl flex-col overflow-hidden p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle>Editar Plano · {modalPlano?.nome}</DialogTitle>
            <DialogDescription>
              As alterações atualizam imediatamente o painel de cobrança, os limites reais das empresas neste plano e a página inicial do site.
            </DialogDescription>
          </DialogHeader>

          {modalPlano && (
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Nome do plano</Label>
                  <Input
                    value={modalPlano.nome}
                    onChange={(e) => setModalPlano({ ...modalPlano, nome: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Análises de IA / mês</Label>
                  <Input
                    type="number"
                    min={0}
                    value={modalPlano.limiteAnalisesIAMes}
                    onChange={(e) => setModalPlano({ ...modalPlano, limiteAnalisesIAMes: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Descrição curta</Label>
                <Input
                  value={modalPlano.descricao}
                  onChange={(e) => setModalPlano({ ...modalPlano, descricao: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Valor mensal (R$)</Label>
                  <Input
                    inputMode="decimal"
                    placeholder="Ex.: 450,00"
                    value={modalPlano.valorMensal}
                    onChange={(e) => setModalPlano({ ...modalPlano, valorMensal: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Preço normal / riscado no site (opcional, R$)</Label>
                  <Input
                    inputMode="decimal"
                    placeholder="Deixe vazio para não mostrar desconto"
                    value={modalPlano.valorNormalMensal}
                    onChange={(e) => setModalPlano({ ...modalPlano, valorNormalMensal: e.target.value })}
                  />
                </div>
              </div>

              {/* Limites de uso */}
              <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold">Limites de uso do plano</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Usuários</Label>
                      <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={modalPlano.usuariosIlimitado}
                          onChange={(e) => setModalPlano({ ...modalPlano, usuariosIlimitado: e.target.checked })}
                        />
                        Ilim.
                      </label>
                    </div>
                    <Input
                      type="number"
                      min={1}
                      disabled={modalPlano.usuariosIlimitado}
                      value={modalPlano.usuariosIlimitado ? "" : modalPlano.limiteUsuarios}
                      placeholder={modalPlano.usuariosIlimitado ? "Ilimitado" : "Ex.: 15"}
                      onChange={(e) => setModalPlano({ ...modalPlano, limiteUsuarios: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Leads</Label>
                      <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={modalPlano.leadsIlimitado}
                          onChange={(e) => setModalPlano({ ...modalPlano, leadsIlimitado: e.target.checked })}
                        />
                        Ilim.
                      </label>
                    </div>
                    <Input
                      type="number"
                      min={1}
                      disabled={modalPlano.leadsIlimitado}
                      value={modalPlano.leadsIlimitado ? "" : modalPlano.limiteLeads}
                      placeholder={modalPlano.leadsIlimitado ? "Ilimitado" : "Ex.: 2500"}
                      onChange={(e) => setModalPlano({ ...modalPlano, limiteLeads: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Empreendimentos</Label>
                      <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={modalPlano.obrasIlimitado}
                          onChange={(e) => setModalPlano({ ...modalPlano, obrasIlimitado: e.target.checked })}
                        />
                        Ilim.
                      </label>
                    </div>
                    <Input
                      type="number"
                      min={1}
                      disabled={modalPlano.obrasIlimitado}
                      value={modalPlano.obrasIlimitado ? "" : modalPlano.limiteEmpreendimentos}
                      placeholder={modalPlano.obrasIlimitado ? "Ilimitado" : "Ex.: 10"}
                      onChange={(e) => setModalPlano({ ...modalPlano, limiteEmpreendimentos: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* O que vem no plano */}
              <div className="space-y-1">
                <Label className="text-xs">O que vem no plano (1 benefício por linha)</Label>
                <Textarea
                  rows={5}
                  value={modalPlano.destaquesTexto}
                  onChange={(e) => setModalPlano({ ...modalPlano, destaquesTexto: e.target.value })}
                  placeholder={"Até 15 usuários e 2.500 leads\nVitrine pública de imóveis inclusa\nWhatsApp 1 clique + Proposta PDF"}
                  className="text-xs"
                />
              </div>
            </div>
          )}

          <DialogFooter className="border-t px-6 py-3">
            <Button type="button" variant="outline" onClick={() => setModalPlano(null)}>
              Cancelar
            </Button>
            <Button type="button" disabled={pendente} onClick={salvarEditorPlano}>
              <Save className="mr-1.5 size-3.5" />
              {pendente ? "Salvando..." : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Faturas */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="size-4" /> Faturas e histórico de cobrança
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {faturas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma fatura emitida ainda. Selecione um plano pago acima para gerar a cobrança.</p>
          ) : (
            faturas.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                <div>
                  <p className="font-medium">
                    {f.plano} · Competência {f.competencia}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Vencimento {formatarData(new Date(f.vencimento))}
                    {f.pagoEm ? ` · Pago em ${formatarData(new Date(f.pagoEm))}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {editandoFatura === f.id ? (
                    <div className="flex items-center gap-1">
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={valorFaturaInput}
                        onChange={(e) => setValorFaturaInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") salvarValorFatura(f.id);
                          if (e.key === "Escape") setEditandoFatura(null);
                        }}
                        className="h-7 w-24 text-xs"
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="icon"
                        className="size-7"
                        disabled={pendente}
                        onClick={() => salvarValorFatura(f.id)}
                        title="Salvar valor da fatura"
                      >
                        <Save className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        onClick={() => setEditandoFatura(null)}
                        title="Cancelar"
                      >
                        <X className="size-3" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <span className="font-semibold">{formatarMoeda(f.valor)}</span>
                      {podeEditarValores && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-7 text-muted-foreground hover:text-primary"
                          title="Editar valor desta fatura"
                          onClick={() => {
                            setEditandoFatura(f.id);
                            setValorFaturaInput(f.valor.toFixed(2).replace(".", ","));
                          }}
                        >
                          <Pencil className="size-3" />
                        </Button>
                      )}
                    </>
                  )}
                  <Badge variant={f.status === "PAGA" ? "default" : f.status === "VENCIDA" ? "destructive" : "secondary"}>
                    {f.status}
                  </Badge>
                  {(f.status === "ABERTA" || f.status === "VENCIDA") && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        disabled={pendente}
                        onClick={() =>
                          startTransition(async () => {
                            const r = await gerarLinkPagamentoFaturaAction(f.id);
                            if (!r.ok) return void toast.error(r.erro);
                            if (r.data.modo === "ASAAS") {
                              window.open(r.data.linkPagamento, "_blank", "noopener,noreferrer");
                              toast.success("Link de pagamento Pix / Cartão / Boleto aberto!");
                            } else {
                              toast.info("Cobrança simulada gerada (configure ASAAS_API_KEY na Vercel para checkout real).");
                            }
                          })
                        }
                      >
                        Pagar (Pix / Cartão / Boleto)
                      </Button>
                      {podeEditarValores && (
                        <Button size="sm" variant="outline" disabled={pendente} onClick={() => confirmarPagamento(f.id)}>
                          Confirmar pagamento (Admin)
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
