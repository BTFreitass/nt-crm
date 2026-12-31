"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, KeyRound, Percent, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { Perfil } from "@/generated/prisma/enums";
import {
  aplicarReajusteLocacaoAction,
  atualizarStatusLocacaoAction,
  criarLocacaoAction,
} from "@/app/actions/locacoes";
import { PERFIS_REAJUSTE_LOCACAO } from "@/modules/locacoes/locacoes.policy";
import { formatarData, formatarMoeda } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DialogoConfirmacao } from "@/components/shared/DialogoConfirmacao";

export interface LocacaoItem {
  id: string;
  imovelReferencia: string;
  proprietarioNome: string;
  inquilinoNome: string;
  inquilinoTelefone: string | null;
  valorAluguel: number;
  taxaAdmPercentual: number;
  diaVencimento: number;
  indiceReajuste: string;
  inicioVigencia: string;
  fimVigencia: string;
  vistoriaEntrada: string;
  vistoriaSaida: string;
  status: string;
  observacoes: string | null;
}

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm shadow-xs";

export function PainelLocacoes({ perfil, contratos }: { perfil: Perfil; contratos: LocacaoItem[] }) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [reajusteAlvo, setReajusteAlvo] = useState<LocacaoItem | null>(null);
  const [f, setF] = useState(() => {
    const hoje = new Date();
    const proxAno = new Date(hoje);
    proxAno.setFullYear(proxAno.getFullYear() + 1);
    return {
      imovelReferencia: "",
      proprietarioNome: "",
      inquilinoNome: "",
      inquilinoTelefone: "",
      valorAluguel: "2.500",
      taxaAdmPercentual: "10",
      diaVencimento: "10",
      indiceReajuste: "IGP-M",
      inicioVigencia: hoje.toISOString().slice(0, 10),
      fimVigencia: proxAno.toISOString().slice(0, 10),
      observacoes: "",
    };
  });

  const ativos = contratos.filter((c) => c.status === "ATIVO");
  const podeReajustar = PERFIS_REAJUSTE_LOCACAO.includes(perfil);
  const totalAlugueis = ativos.reduce((acc, c) => acc + c.valorAluguel, 0);
  const totalTaxaAdm = ativos.reduce((acc, c) => acc + (c.valorAluguel * c.taxaAdmPercentual) / 100, 0);
  const totalRepasse = totalAlugueis - totalTaxaAdm;

  function criar() {
    startTransition(async () => {
      const r = await criarLocacaoAction(perfil, f);
      if (!r.ok) return void toast.error(r.erro);
      toast.success("Contrato de locação cadastrado!");
      setF((p) => ({ ...p, imovelReferencia: "", proprietarioNome: "", inquilinoNome: "", inquilinoTelefone: "", observacoes: "" }));
      router.refresh();
    });
  }

  function confirmarReajuste(pctStr?: string) {
    if (!reajusteAlvo || !pctStr) return;
    const pct = Number(pctStr.replace(",", "."));
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) return void toast.error("Informe um percentual válido (entre 0,1 e 100).");
    const alvo = reajusteAlvo;
    startTransition(async () => {
      const r = await aplicarReajusteLocacaoAction(perfil, alvo.id, pct);
      if (!r.ok) return void toast.error(r.erro);
      setReajusteAlvo(null);
      toast.success(`Aluguel reajustado para ${formatarMoeda(r.data)}!`);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <KeyRound className="size-6 text-primary" /> Gestão de Locações
        </h1>
        <p className="text-sm text-muted-foreground">
          Contratos de aluguel, repasse líquido ao proprietário, reajuste por índice (IGP-M/IPCA/INCC) e controle de vistorias.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Contratos ativos</p>
            <p className="text-2xl font-bold tabular-nums">{ativos.length}</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Carteira mensal (aluguéis)</p>
            <p className="text-2xl font-bold tabular-nums">{formatarMoeda(totalAlugueis)}</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Receita taxa adm. (mês)</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{formatarMoeda(totalTaxaAdm)}</p>
          </CardContent>
        </Card>
        <Card className="py-4">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">Repasse proprietários (mês)</p>
            <p className="text-2xl font-bold tabular-nums">{formatarMoeda(totalRepasse)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="size-4 text-primary" /> Novo contrato de locação
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid gap-1">
              <Label className="text-xs">Imóvel / Endereço</Label>
              <Input
                placeholder="Ex.: Apto 402 · Ed. Jardins"
                value={f.imovelReferencia}
                onChange={(e) => setF({ ...f, imovelReferencia: e.target.value })}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Proprietário</Label>
              <Input
                placeholder="Nome do proprietário"
                value={f.proprietarioNome}
                onChange={(e) => setF({ ...f, proprietarioNome: e.target.value })}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label className="text-xs">Inquilino</Label>
                <Input
                  placeholder="Nome do inquilino"
                  value={f.inquilinoNome}
                  onChange={(e) => setF({ ...f, inquilinoNome: e.target.value })}
                />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Telefone</Label>
                <Input
                  placeholder="(79) 99999-0000"
                  value={f.inquilinoTelefone}
                  onChange={(e) => setF({ ...f, inquilinoTelefone: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="grid gap-1">
                <Label className="text-xs">Aluguel (R$)</Label>
                <Input value={f.valorAluguel} onChange={(e) => setF({ ...f, valorAluguel: e.target.value })} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Taxa Adm (%)</Label>
                <Input value={f.taxaAdmPercentual} onChange={(e) => setF({ ...f, taxaAdmPercentual: e.target.value })} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Venc. (dia)</Label>
                <Input value={f.diaVencimento} onChange={(e) => setF({ ...f, diaVencimento: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="grid gap-1">
                <Label className="text-xs">Índice</Label>
                <select className={sel} value={f.indiceReajuste} onChange={(e) => setF({ ...f, indiceReajuste: e.target.value })}>
                  <option value="IGP-M">IGP-M</option>
                  <option value="IPCA">IPCA</option>
                  <option value="INCC">INCC</option>
                </select>
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Início</Label>
                <Input type="date" value={f.inicioVigencia} onChange={(e) => setF({ ...f, inicioVigencia: e.target.value })} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs">Término</Label>
                <Input type="date" value={f.fimVigencia} onChange={(e) => setF({ ...f, fimVigencia: e.target.value })} />
              </div>
            </div>
            <Button disabled={pendente} onClick={criar}>
              Cadastrar contrato
            </Button>
          </CardContent>
        </Card>

        <div className="grid content-start gap-3 lg:col-span-2">
          {contratos.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhum contrato de locação cadastrado ainda. Use o formulário ao lado para criar o primeiro.
              </CardContent>
            </Card>
          ) : (
            contratos.map((c) => {
              const taxaValor = (c.valorAluguel * c.taxaAdmPercentual) / 100;
              const repasseLiquido = c.valorAluguel - taxaValor;
              return (
                <Card key={c.id}>
                  <CardContent className="grid gap-3 pt-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{c.imovelReferencia}</p>
                        <p className="text-xs text-muted-foreground">
                          Proprietário: <strong className="text-foreground">{c.proprietarioNome}</strong> · Inquilino:{" "}
                          <strong className="text-foreground">{c.inquilinoNome}</strong>
                        </p>
                      </div>
                      <Badge variant={c.status === "ATIVO" ? "default" : "secondary"}>{c.status}</Badge>
                    </div>

                    <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-muted-foreground">Aluguel (dia {c.diaVencimento})</span>
                        <p className="font-semibold text-foreground">{formatarMoeda(c.valorAluguel)}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Taxa adm. ({c.taxaAdmPercentual}%)</span>
                        <p className="font-semibold text-emerald-600 dark:text-emerald-400">{formatarMoeda(taxaValor)}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Repasse proprietário</span>
                        <p className="font-semibold text-foreground">{formatarMoeda(repasseLiquido)}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Vigência ({c.indiceReajuste})</span>
                        <p className="font-medium text-foreground">
                          {formatarData(c.inicioVigencia)} → {formatarData(c.fimVigencia)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {podeReajustar && (
                        <Button size="sm" variant="outline" disabled={pendente} onClick={() => setReajusteAlvo(c)}>
                          <Percent className="size-3.5" /> Reajustar ({c.indiceReajuste})
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pendente}
                        onClick={() =>
                          startTransition(async () => {
                            const prox = c.vistoriaEntrada === "REALIZADA" ? "PENDENTE" : "REALIZADA";
                            const r = await atualizarStatusLocacaoAction(perfil, c.id, "vistoriaEntrada", prox);
                            if (!r.ok) return void toast.error(r.erro);
                            toast.success(`Vistoria de entrada: ${prox}.`);
                            router.refresh();
                          })
                        }
                      >
                        <ClipboardCheck className="size-3.5" /> Vistoria entrada: {c.vistoriaEntrada}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pendente}
                        onClick={() =>
                          startTransition(async () => {
                            const prox = c.status === "ATIVO" ? "ENCERRADO" : "ATIVO";
                            const r = await atualizarStatusLocacaoAction(perfil, c.id, "status", prox);
                            if (!r.ok) return void toast.error(r.erro);
                            toast.success(`Contrato marcado como ${prox}.`);
                            router.refresh();
                          })
                        }
                      >
                        <RefreshCw className="size-3.5" /> {c.status === "ATIVO" ? "Encerrar contrato" : "Reativar"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>

      <DialogoConfirmacao
        key={reajusteAlvo?.id ?? "reajuste"}
        aberto={!!reajusteAlvo}
        onFechar={() => setReajusteAlvo(null)}
        titulo="Aplicar reajuste no aluguel"
        descricao={
          reajusteAlvo
            ? `Informe o percentual (${reajusteAlvo.indiceReajuste}) a ser aplicado sobre ${reajusteAlvo.imovelReferencia}.`
            : undefined
        }
        rotuloConfirmar="Aplicar reajuste"
        carregando={pendente}
        campoTexto={{
          rotulo: "Percentual de reajuste (%)",
          placeholder: "Ex.: 4,5",
          valorInicial: "4.5",
          obrigatorio: true,
        }}
        onConfirmar={confirmarReajuste}
      />
    </div>
  );
}
