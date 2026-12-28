"use client";

import { useMemo, useState } from "react";
import { CalendarRange, Copy, Download, FileSpreadsheet, MessageCircle, Printer, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatarMoeda } from "@/lib/format";
import { escaparHtml } from "@/lib/seguranca";
import type { DadosFunilPersonalizado } from "@/components/dashboard/FunilPersonalizadoCard";

type PeriodoRelatorio = "7d" | "mes" | "30d" | "todos" | "personalizado";

type LinhaCorretor = {
  id: string;
  nome: string;
  leads: number;
  pastas: number;
  aprovCond: number;
  vendas: number;
  vgv: number;
  conversaoPct: number;
};

function inicioDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function fimDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function RelatorioReuniaoCard({ funil }: { funil: DadosFunilPersonalizado }) {
  const [periodo, setPeriodo] = useState<PeriodoRelatorio>("mes");
  const [dataInicio, setDataInicio] = useState<string>("");
  const [dataFim, setDataFim] = useState<string>("");

  const calculo = useMemo(() => {
    const agora = new Date();
    let inicio: Date | null = null;
    let fim: Date | null = null;
    let rotuloPeriodo = "Todo o período";

    if (periodo === "7d") {
      inicio = inicioDia(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 6));
      fim = fimDia(agora);
      rotuloPeriodo = "Últimos 7 dias (Reunião Semanal)";
    } else if (periodo === "mes") {
      inicio = new Date(agora.getFullYear(), agora.getMonth(), 1, 0, 0, 0, 0);
      fim = fimDia(agora);
      rotuloPeriodo = `Fechamento de ${agora.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`;
    } else if (periodo === "30d") {
      inicio = inicioDia(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 29));
      fim = fimDia(agora);
      rotuloPeriodo = "Últimos 30 dias";
    } else if (periodo === "personalizado") {
      if (dataInicio) inicio = inicioDia(new Date(`${dataInicio}T00:00:00`));
      if (dataFim) fim = fimDia(new Date(`${dataFim}T00:00:00`));
      rotuloPeriodo = `Período ${dataInicio || "..."} até ${dataFim || "..."}`;
    }

    const noPeriodo = (iso: string) => {
      if (!inicio && !fim) return true;
      const d = new Date(iso);
      if (inicio && d < inicio) return false;
      if (fim && d > fim) return false;
      return true;
    };

    const registros = funil.registros;
    const nomesCorretores = new Map<string, string>();
    for (const c of funil.corretores ?? []) nomesCorretores.set(c.id, c.nome);

    const mapa = new Map<string, LinhaCorretor>();
    const garantir = (corretorId: string | null) => {
      const id = corretorId ?? "__sem_corretor__";
      let atual = mapa.get(id);
      if (!atual) {
        atual = {
          id,
          nome: corretorId ? nomesCorretores.get(corretorId) ?? "Corretor" : "Sem corretor atribuído",
          leads: 0,
          pastas: 0,
          aprovCond: 0,
          vendas: 0,
          vgv: 0,
          conversaoPct: 0,
        };
        mapa.set(id, atual);
      }
      return atual;
    };

    const leads = (registros?.leads ?? []).filter((l) => noPeriodo(l.criadoEm));
    const preCadastros = (registros?.preCadastros ?? []).filter((p) => noPeriodo(p.criadoEm));
    const vendas = (registros?.vendas ?? []).filter((v) => noPeriodo(v.criadoEm));

    for (const l of leads) garantir(l.corretorId).leads += 1;
    for (const p of preCadastros) {
      const row = garantir(p.corretorId);
      row.pastas += 1;
      if (p.aprovado || p.condicionado) row.aprovCond += 1;
    }
    for (const v of vendas) {
      const row = garantir(v.corretorId);
      row.vendas += 1;
      row.vgv += v.valor;
    }

    const linhas = Array.from(mapa.values())
      .map((r) => ({
        ...r,
        conversaoPct: r.leads > 0 ? (r.vendas / r.leads) * 100 : 0,
      }))
      .sort((a, b) => b.vgv - a.vgv || b.vendas - a.vendas || b.aprovCond - a.aprovCond || b.leads - a.leads);

    const totalLeads = leads.length;
    const totalPastas = preCadastros.length;
    const totalAprovCond = preCadastros.filter((p) => p.aprovado || p.condicionado).length;
    const totalVendas = vendas.length;
    const totalVgv = vendas.reduce((acc, v) => acc + v.valor, 0);
    const conversaoGeral = totalLeads > 0 ? (totalVendas / totalLeads) * 100 : 0;

    return {
      rotuloPeriodo,
      linhas,
      totais: {
        leads: totalLeads,
        pastas: totalPastas,
        aprovCond: totalAprovCond,
        vendas: totalVendas,
        vgv: totalVgv,
        conversaoGeral,
      },
    };
  }, [funil, periodo, dataInicio, dataFim]);

  function exportarCsv() {
    const cabecalho = ["Corretor", "Prospecção (Leads)", "Documentação (Pastas)", "Aprov/Cond", "Vendas", "VGV (R$)", "Conversão (%)"];
    const linhasCsv = calculo.linhas.map((r) => [
      `"${r.nome.replace(/"/g, '""')}"`,
      r.leads,
      r.pastas,
      r.aprovCond,
      r.vendas,
      r.vgv.toFixed(2).replace(".", ","),
      r.conversaoPct.toFixed(1).replace(".", ","),
    ]);
    linhasCsv.push([
      '"TOTAL GERAL"',
      calculo.totais.leads,
      calculo.totais.pastas,
      calculo.totais.aprovCond,
      calculo.totais.vendas,
      calculo.totais.vgv.toFixed(2).replace(".", ","),
      calculo.totais.conversaoGeral.toFixed(1).replace(".", ","),
    ]);

    const csv = "\uFEFF" + [cabecalho.join(";"), ...linhasCsv.map((l) => l.join(";"))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-reuniao-${periodo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Planilha Excel (CSV) baixada com sucesso!");
  }

  function imprimirPdf() {
    const w = window.open("", "_blank", "width=960,height=720");
    if (!w) {
      toast.error("Permita pop-ups no navegador para gerar o PDF.");
      return;
    }
    const linhasHtml = calculo.linhas
      .map(
        (r) => `
        <tr>
          <td>${escaparHtml(r.nome)}</td>
          <td style="text-align:right">${r.leads}</td>
          <td style="text-align:right">${r.pastas}</td>
          <td style="text-align:right">${r.aprovCond}</td>
          <td style="text-align:right"><strong>${r.vendas}</strong></td>
          <td style="text-align:right"><strong>${formatarMoeda(r.vgv)}</strong></td>
          <td style="text-align:right">${r.conversaoPct.toFixed(1)}%</td>
        </tr>`,
      )
      .join("");

    const geradoEm = new Date().toLocaleString("pt-BR");
    w.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Relatório de Reunião · ${escaparHtml(calculo.rotuloPeriodo)}</title>
  <style>
    @page { size: A4; margin: 2.5cm 2cm 2cm 2.5cm; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 20px; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    .sub { color: #64748b; font-size: 12px; margin-bottom: 18px; }
    .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; background: #f8fafc; }
    .kpi span { display: block; font-size: 11px; color: #64748b; }
    .kpi strong { font-size: 17px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; text-align: left; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #475569; }
    tfoot td { background: #f8fafc; font-weight: 700; border-top: 2px solid #cbd5e1; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <h1>Relatório Comercial · ${escaparHtml(calculo.rotuloPeriodo)}</h1>
  <div class="sub">Gerado pelo NT CRM em ${geradoEm}</div>
  <div class="kpis">
    <div class="kpi"><span>Prospecção (Leads)</span><strong>${calculo.totais.leads}</strong></div>
    <div class="kpi"><span>Documentação</span><strong>${calculo.totais.pastas}</strong></div>
    <div class="kpi"><span>Aprov. / Cond.</span><strong>${calculo.totais.aprovCond}</strong></div>
    <div class="kpi"><span>Vendas</span><strong>${calculo.totais.vendas}</strong></div>
    <div class="kpi"><span>VGV Total</span><strong>${formatarMoeda(calculo.totais.vgv)}</strong></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Corretor</th>
        <th style="text-align:right">Leads</th>
        <th style="text-align:right">Pastas</th>
        <th style="text-align:right">Aprov/Cond</th>
        <th style="text-align:right">Vendas</th>
        <th style="text-align:right">VGV</th>
        <th style="text-align:right">Conversão</th>
      </tr>
    </thead>
    <tbody>${linhasHtml || '<tr><td colspan="7" style="text-align:center;color:#64748b">Sem movimentações no período</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td>TOTAL GERAL</td>
        <td style="text-align:right">${calculo.totais.leads}</td>
        <td style="text-align:right">${calculo.totais.pastas}</td>
        <td style="text-align:right">${calculo.totais.aprovCond}</td>
        <td style="text-align:right">${calculo.totais.vendas}</td>
        <td style="text-align:right">${formatarMoeda(calculo.totais.vgv)}</td>
        <td style="text-align:right">${calculo.totais.conversaoGeral.toFixed(1)}%</td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`);
    w.document.close();
    w.focus();
    window.setTimeout(() => w.print(), 250);
  }

  function montarResumoWhatsApp(): string {
    const medalhas = ["🥇", "🥈", "🥉"];
    const top3 = calculo.linhas.filter((r) => r.leads > 0 || r.pastas > 0 || r.vendas > 0).slice(0, 3);
    const linhas = [
      `📊 *RESUMO COMERCIAL · ${calculo.rotuloPeriodo.toUpperCase()}*`,
      "",
      `👥 Prospecção (Leads): *${calculo.totais.leads}*`,
      `📁 Documentação (Pastas): *${calculo.totais.pastas}*`,
      `✅ Aprovados / Condicionados: *${calculo.totais.aprovCond}*`,
      `🏠 Vendas fechadas: *${calculo.totais.vendas}*`,
      `💰 VGV do período: *${formatarMoeda(calculo.totais.vgv)}*`,
      `📈 Conversão geral: *${calculo.totais.conversaoGeral.toFixed(1)}%*`,
    ];
    if (top3.length > 0) {
      linhas.push("", "🏆 *Destaques da Equipe:*");
      top3.forEach((r, idx) => {
        linhas.push(
          `${medalhas[idx] ?? "•"} *${r.nome}* — ${r.vendas} venda(s) · ${r.pastas} pasta(s) · ${r.aprovCond} aprov/cond${r.vgv > 0 ? ` · ${formatarMoeda(r.vgv)}` : ""}`,
        );
      });
    }
    linhas.push("", "🚀 Bora pra cima, time!");
    return linhas.join("\n");
  }

  function copiarResumoWhatsApp() {
    void navigator.clipboard.writeText(montarResumoWhatsApp());
    toast.success("Resumo pronto para colar no grupo do WhatsApp!");
  }

  function abrirWhatsAppGrupo() {
    const url = `https://wa.me/?text=${encodeURIComponent(montarResumoWhatsApp())}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileSpreadsheet className="size-4 text-primary" />
              Relatório de Reunião Semanal & Fechamento do Mês
            </CardTitle>
            <CardDescription>{calculo.rotuloPeriodo} · Exportação em 1 clique para WhatsApp, PDF ou Excel</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={abrirWhatsAppGrupo}
              className="h-8 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
              title="Abre o WhatsApp já com o resumo formatado para o grupo da equipe"
            >
              <MessageCircle className="mr-1.5 size-3.5" /> Resumo p/ Grupo WhatsApp
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={copiarResumoWhatsApp} className="h-8 text-xs">
              <Copy className="mr-1.5 size-3.5" /> Copiar resumo
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={exportarCsv} className="h-8 text-xs">
              <Download className="mr-1.5 size-3.5" /> Excel (CSV)
            </Button>
            <Button type="button" size="sm" onClick={imprimirPdf} className="h-8 text-xs">
              <Printer className="mr-1.5 size-3.5" /> PDF
            </Button>
          </div>
        </div>

        {/* Filtros de período */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          <CalendarRange className="size-3.5 text-muted-foreground" />
          {(
            [
              ["7d", "Esta semana (7d)"],
              ["mes", "Este mês"],
              ["30d", "Últimos 30d"],
              ["todos", "Tudo"],
              ["personalizado", "Personalizado"],
            ] as const
          ).map(([k, rotulo]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPeriodo(k)}
              className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
                periodo === k
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {rotulo}
            </button>
          ))}
          {periodo === "personalizado" && (
            <div className="flex items-center gap-1.5 pl-1">
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="h-7 rounded-md border bg-background px-2 text-xs"
              />
              <span className="text-muted-foreground">até</span>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="h-7 rounded-md border bg-background px-2 text-xs"
              />
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Resumo do período */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="rounded-lg border bg-muted/30 p-2.5">
            <p className="text-[11px] text-muted-foreground">Prospecção</p>
            <p className="text-lg font-bold tabular-nums">{calculo.totais.leads}</p>
          </div>
          <div className="rounded-lg border bg-muted/30 p-2.5">
            <p className="text-[11px] text-muted-foreground">Documentação</p>
            <p className="text-lg font-bold tabular-nums">{calculo.totais.pastas}</p>
          </div>
          <div className="rounded-lg border bg-muted/30 p-2.5">
            <p className="text-[11px] text-muted-foreground">Aprov. / Cond.</p>
            <p className="text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              {calculo.totais.aprovCond}
            </p>
          </div>
          <div className="rounded-lg border bg-muted/30 p-2.5">
            <p className="text-[11px] text-muted-foreground">Vendas</p>
            <p className="text-lg font-bold text-primary tabular-nums">{calculo.totais.vendas}</p>
          </div>
          <div className="col-span-2 rounded-lg border bg-emerald-500/10 p-2.5 sm:col-span-1">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">VGV do período</p>
            <p className="text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
              {formatarMoeda(calculo.totais.vgv)}
            </p>
          </div>
        </div>

        {/* Tabela por corretor */}
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3" /> Corretor
                  </span>
                </th>
                <th className="px-3 py-2 text-right font-semibold">Leads</th>
                <th className="px-3 py-2 text-right font-semibold">Pastas</th>
                <th className="px-3 py-2 text-right font-semibold">Aprov/Cond</th>
                <th className="px-3 py-2 text-right font-semibold">Vendas</th>
                <th className="px-3 py-2 text-right font-semibold">VGV</th>
                <th className="px-3 py-2 text-right font-semibold">Conv.</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {calculo.linhas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    Nenhuma movimentação registrada neste período.
                  </td>
                </tr>
              ) : (
                calculo.linhas.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2 font-medium">{r.nome}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.leads}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.pastas}</td>
                    <td className="px-3 py-2 text-right font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                      {r.aprovCond}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.vendas}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatarMoeda(r.vgv)}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                      {r.conversaoPct.toFixed(1)}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {calculo.linhas.length > 0 && (
              <tfoot className="border-t-2 bg-muted/40 font-bold">
                <tr>
                  <td className="px-3 py-2">TOTAL GERAL</td>
                  <td className="px-3 py-2 text-right tabular-nums">{calculo.totais.leads}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{calculo.totais.pastas}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{calculo.totais.aprovCond}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{calculo.totais.vendas}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatarMoeda(calculo.totais.vgv)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{calculo.totais.conversaoGeral.toFixed(1)}%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
