import Link from "next/link";
import { Columns3, List } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { diasDesde, formatarMoeda } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { listarComissoes, quadroComissoes } from "@/modules/comissoes/comissoes.service";
import { listarSituacoes } from "@/modules/workflow/workflow.service";
import { QuadroKanban } from "@/components/shared/QuadroKanban";
import { FiltroSimples } from "@/components/shared/FiltroSimples";
import { planificar } from "@/components/leads/ListaLeads";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TabelaComissoes } from "./TabelaComissoes";

export async function ListaComissoes({ perfil, searchParams, modo }: { perfil: Perfil; searchParams: Record<string, string | string[] | undefined>; modo: "lista" | "kanban" }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const filtro = planificar(searchParams);
  const [r, situacoes] = await Promise.all([listarComissoes(ctx, filtro), listarSituacoes(ctx, "COMISSAO")]);
  const qs = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Comissões</h1>
        <div className="flex gap-2">
          {perfil === "GESTOR" && (
            <>
              <Button variant="outline" asChild>
                <Link href="/gestor/comissoes/regras">Regras</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/gestor/comissoes/lotes">Lotes pagos</Link>
              </Button>
            </>
          )}
          <Button variant="outline" asChild>
            {modo === "lista" ? (
              <Link href={`${base}/comissoes/kanban${qs ? `?${qs}` : ""}`}>
                <Columns3 /> Kanban
              </Link>
            ) : (
              <Link href={`${base}/comissoes${qs ? `?${qs}` : ""}`}>
                <List /> Lista
              </Link>
            )}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["A receber", formatarMoeda(r.aReceber), `${r.qtdAbertas} comissão(ões)`],
          ["Pagas", formatarMoeda(r.pagas), `${r.qtdPagas} comissão(ões)`],
        ].map(([rot, v, sub]) => (
          <Card key={rot} className="py-4">
            <CardContent className="px-4">
              <p className="text-xs text-muted-foreground">{rot}</p>
              <p className="text-2xl font-semibold tabular-nums" data-testid={`comissoes-${rot}`}>
                {v}
              </p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <FiltroSimples
        placeholder="Cliente, corretor ou imobiliária"
        situacoes={modo === "lista" ? situacoes.map((s) => ({ id: s.id, nome: s.nome })) : undefined}
        extras={[
          ...(modo === "lista" ? [{ chave: "status", rotulo: "Todas", opcoes: [{ id: "abertas", nome: "Em aberto" }, { id: "pagas", nome: "Pagas" }, { id: "canceladas", nome: "Canceladas" }] }] : []),
          ...(perfil !== "CORRETOR" ? [{ chave: "beneficiario", rotulo: "Imobiliária e corretor", opcoes: [{ id: "IMOBILIARIA", nome: "Imobiliária" }, { id: "CORRETOR", nome: "Corretor" }] }] : []),
        ]}
      />
      {modo === "lista" ? (
        <TabelaComissoes
          base={base}
          podePagar={perfil === "GESTOR"}
          itens={r.itens.map((c) => ({
            id: c.id,
            cliente: c.reserva.pessoa.nome,
            unidade: `${c.reserva.unidade.bloco.nome} · ${c.reserva.unidade.numero}`,
            beneficiario: c.beneficiario === "IMOBILIARIA" ? (c.imobiliaria?.nomeFantasia ?? "Imobiliária") : (c.corretor?.nome ?? "Corretor"),
            tipo: c.beneficiario,
            percentual: Number(c.percentual),
            valor: Number(c.valor),
            notaFiscal: c.notaFiscal,
            situacao: c.situacao,
            lote: c.lote?.descricao ?? null,
          }))}
        />
      ) : (
        <Quadro ctx={ctx} base={base} perfil={perfil} filtro={filtro} />
      )}
    </div>
  );
}

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

async function Quadro({ ctx, base, perfil, filtro }: { ctx: Awaited<ReturnType<typeof exigirContexto>>; base: string; perfil: Perfil; filtro: Record<string, string | undefined> }) {
  const colunas = await quadroComissoes(ctx, filtro);
  const todosIds = colunas.flatMap((c) => c.itens.map((x) => x.id));
  const ultMudancaCom = await ultimasMudancasSituacao(ctx.empresaId, "Comissao", todosIds);
  return (
    <QuadroKanban
      perfil={perfil}
      base={base}
      rota="comissoes"
      entidade="Comissao"
      filtroServidor={filtro}
      colunas={colunas.map((c) => ({
        id: c.situacao.id,
        nome: `${c.situacao.nome}${c.valor ? ` · ${formatarMoeda(c.valor).replace(",00", "")}` : ""}`,
        cor: c.situacao.cor,
        cancela: c.situacao.cancela,
        total: c.total,
        valorTotalBanco: c.valor,
        itens: c.itens.map((x) => ({
          id: x.id,
          titulo: x.beneficiario === "IMOBILIARIA" ? (x.imobiliaria?.nomeFantasia ?? "Imobiliária") : (x.corretor?.nome ?? "Corretor"),
          linhas: [x.reserva.pessoa.nome, `${x.reserva.unidade.bloco.nome} · ${x.reserva.unidade.numero}`],
          indicador: formatarMoeda(x.valor),
          dias: diasDesde(ultMudancaCom.get(x.id) ?? x.criadoEm),
          valorImovel: Number(x.valor) || null,
          mesChave: `${x.criadoEm.getFullYear()}-${String(x.criadoEm.getMonth() + 1).padStart(2, "0")}`,
          mesRotulo: `${MESES_CURTOS[x.criadoEm.getMonth()]}/${x.criadoEm.getFullYear()}`,
          criadoEmMs: x.criadoEm.getTime(),
          atualizadoEmMs: x.atualizadoEm.getTime(),
        })),
      }))}
    />
  );
}
