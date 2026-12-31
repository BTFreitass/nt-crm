import Link from "next/link";
import { Columns3, List } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs } from "@/lib/datas";
import { diasDesde, formatarData, formatarMoeda } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { calcularParcelaEstimada } from "@/modules/match/match.regras";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { listarRepasses, quadroRepasses } from "@/modules/repasses/repasses.service";
import { listarSituacoes } from "@/modules/workflow/workflow.service";
import { opcoesEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { BANCOS } from "@/modules/precadastros/precadastros.schema";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { QuadroKanban } from "@/components/shared/QuadroKanban";
import { FiltroSimples } from "@/components/shared/FiltroSimples";
import { planificar } from "@/components/leads/ListaLeads";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Ctx = Awaited<ReturnType<typeof exigirContexto>>;

export async function ListaRepasses({ perfil, searchParams, modo }: { perfil: Perfil; searchParams: Record<string, string | string[] | undefined>; modo: "lista" | "kanban" }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const filtro = planificar(searchParams);
  const [situacoes, emps] = await Promise.all([listarSituacoes(ctx, "REPASSE"), opcoesEmpreendimentos(ctx)]);
  const qs = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Repasses</h1>
          <p className="text-sm text-muted-foreground">Do contrato de financiamento até a liberação do recurso. Abertos automaticamente quando a venda é concluída.</p>
        </div>
        <Button variant="outline" asChild>
          {modo === "lista" ? (
            <Link href={`${base}/repasses/kanban${qs ? `?${qs}` : ""}`}>
              <Columns3 /> Kanban
            </Link>
          ) : (
            <Link href={`${base}/repasses${qs ? `?${qs}` : ""}`}>
              <List /> Lista
            </Link>
          )}
        </Button>
      </div>
      <FiltroSimples
        placeholder="Cliente, CPF ou nº do contrato"
        empreendimentos={emps}
        situacoes={modo === "lista" ? situacoes.map((s) => ({ id: s.id, nome: s.nome })) : undefined}
        extras={[{ chave: "banco", rotulo: "Todos os bancos", opcoes: BANCOS.map((b) => ({ id: b, nome: b })) }]}
      />
      {modo === "lista" ? <Tabela ctx={ctx} base={base} filtro={filtro} /> : <Quadro ctx={ctx} base={base} perfil={perfil} filtro={filtro} />}
    </div>
  );
}

async function Tabela({ ctx, base, filtro }: { ctx: Ctx; base: string; filtro: Record<string, string | undefined> }) {
  const r = await listarRepasses(ctx, filtro);
  return (
    <Card className="py-0">
      <CardContent className="overflow-x-auto px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Unidade</TableHead>
              <TableHead>Banco</TableHead>
              <TableHead className="text-right">Financiado</TableHead>
              <TableHead>Previsão</TableHead>
              <TableHead>Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.itens.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  Nenhum repasse.
                </TableCell>
              </TableRow>
            )}
            {r.itens.map((x) => (
              <TableRow key={x.id}>
                <TableCell>
                  <Link href={`${base}/repasses/${x.id}`} className="font-medium hover:underline">
                    {x.reserva.pessoa.nome}
                  </Link>
                  <p className="text-xs text-muted-foreground">{x.correspondente?.razaoSocial ?? "sem correspondente"}</p>
                </TableCell>
                <TableCell>
                  {x.reserva.unidade.bloco.nome} · {x.reserva.unidade.numero}
                  <p className="text-xs text-muted-foreground">{x.reserva.unidade.bloco.etapa.empreendimento.nome}</p>
                </TableCell>
                <TableCell>{x.banco ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{formatarMoeda(x.valorFinanciado)}</TableCell>
                <TableCell className="text-muted-foreground">{x.dataLiberacao ? `liberado ${formatarData(x.dataLiberacao)}` : formatarData(x.previsaoLiberacao)}</TableCell>
                <TableCell>
                  <StatusBadge nome={x.situacao.nome} cor={x.situacao.cor} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="px-4 py-2 text-sm text-muted-foreground">
          <span data-testid="total-registros">
            {r.total} registro{r.total === 1 ? "" : "s"}
          </span>{" "}
          · {formatarMoeda(r.valorFinanciado)} financiados
        </p>
      </CardContent>
    </Card>
  );
}

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

async function Quadro({ ctx, base, perfil, filtro }: { ctx: Ctx; base: string; perfil: Perfil; filtro: Record<string, string | undefined> }) {
  const colunas = await quadroRepasses(ctx, filtro);
  const agora = agoraMs();
  const ids = colunas.flatMap((c) => c.itens.map((x) => x.id));
  const [docs, ultimasMudancas] = await Promise.all([
    ids.length > 0
      ? prisma.documento.findMany({
          where: { empresaId: ctx.empresaId, entidade: "Repasse", entidadeId: { in: ids }, excluidoEm: null },
          select: { entidadeId: true, status: true },
        })
      : [],
    ultimasMudancasSituacao(ctx.empresaId, "Repasse", ids),
  ]);
  const docMap = new Map<string, { total: number; aprovados: number; recusados: number }>();
  for (const d of docs) {
    const cur = docMap.get(d.entidadeId) ?? { total: 0, aprovados: 0, recusados: 0 };
    cur.total += 1;
    if (d.status === "OK") cur.aprovados += 1;
    if (d.status === "RECUSADO") cur.recusados += 1;
    docMap.set(d.entidadeId, cur);
  }

  return (
    <QuadroKanban
      perfil={perfil}
      base={base}
      rota="repasses"
      entidade="Repasse"
      usuarioId={ctx.usuarioId}
      filtroServidor={filtro}
      colunas={colunas.map((c) => ({
        id: c.situacao.id,
        nome: c.situacao.nome,
        cor: c.situacao.cor,
        cancela: c.situacao.cancela,
        total: c.total,
        valorTotalBanco: c.valor,
        itens: c.itens.map((x) => {
          const valorImovel = Number(x.valorFinanciado ?? 0) || null;
          const parcelaEstimada = valorImovel ? calcularParcelaEstimada(valorImovel) : null;
          const dc = docMap.get(x.id);
          const mesChave = `${x.criadoEm.getFullYear()}-${String(x.criadoEm.getMonth() + 1).padStart(2, "0")}`;
          const mesRotulo = `${MESES_CURTOS[x.criadoEm.getMonth()]}/${x.criadoEm.getFullYear()}`;
          return {
            id: x.id,
            titulo: x.reserva.pessoa.nome,
            empreendimento: x.reserva.unidade.bloco.etapa.empreendimento.nome,
            linhas: [
              `${x.reserva.unidade.bloco.nome} · ${x.reserva.unidade.numero}`,
              `${x.banco ?? "Banco não definido"}${x.correspondente?.razaoSocial ? ` · ${x.correspondente.razaoSocial}` : ""}`,
            ],
            indicador: dc ? `Docs: ${dc.aprovados}/${dc.total} aprov.` : "0 docs",
            docsRecusados: dc?.recusados ?? 0,
            responsavel: x.reserva.corretor.nome,
            dias: diasDesde(ultimasMudancas.get(x.id) ?? x.criadoEm),
            vencido: !!x.vencimentoEm && x.vencimentoEm.getTime() < agora && !x.situacao.finaliza,
            valorImovel,
            parcelaEstimada,
            mesChave,
            mesRotulo,
            criadoEmMs: x.criadoEm.getTime(),
            atualizadoEmMs: x.atualizadoEm.getTime(),
          };
        }),
      }))}
    />
  );
}
