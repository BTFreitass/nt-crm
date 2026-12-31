import Link from "next/link";
import { Columns3, Download, List } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { diasDesde, formatarMoeda, mascararCpf } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { calcularParcelaEstimada, calcularValorMaximoPorRenda } from "@/modules/match/match.regras";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { listarPreCadastros, quadroPreCadastros } from "@/modules/precadastros/precadastros.service";
import { listarSituacoes } from "@/modules/workflow/workflow.service";
import { opcoesEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { QuadroKanban } from "@/components/shared/QuadroKanban";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { planificar } from "@/components/leads/ListaLeads";
import { FiltroSimples } from "@/components/shared/FiltroSimples";
import { BotaoSubirPasta } from "./BotaoSubirPasta";
import { escopoLead } from "@/lib/scope";

/** Pré-cadastros em lista ou kanban (modo pela rota). */
export async function ListaPreCadastros({ perfil, searchParams, modo }: { perfil: Perfil; searchParams: Record<string, string | string[] | undefined>; modo: "lista" | "kanban" }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const filtro = planificar(searchParams);
  const [situacoes, emps, correspondentes, leadsDisponiveis] = await Promise.all([
    listarSituacoes(ctx, "PRECADASTRO"),
    opcoesEmpreendimentos(ctx),
    perfil !== "CORRESPONDENTE"
      ? prisma.correspondente.findMany({ where: { empresaId: ctx.empresaId, ativo: true }, select: { id: true, razaoSocial: true }, orderBy: { razaoSocial: "asc" } })
      : Promise.resolve([]),
    perfil !== "CORRESPONDENTE"
      ? prisma.lead.findMany({
          where: { ...escopoLead(ctx), pessoa: { OR: [{ cpf: { not: null } }, { cnpj: { not: null } }] } },
          select: { id: true, empreendimentoId: true, pessoa: { select: { nome: true, rendaFamiliar: true } } },
          orderBy: { criadoEm: "desc" },
          take: 80,
        })
      : Promise.resolve([]),
  ]);
  const qs = new URLSearchParams(Object.entries(filtro).filter(([k, v]) => v && k !== "pagina") as [string, string][]).toString();

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Pré-cadastros (Pastas de Crédito)</h1>
          <p className="text-sm text-muted-foreground">Suba novas pastas, anexe documentos e converse direto com o correspondente.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(perfil === "GESTOR" || perfil === "COORDENADOR" || ctx.superAdmin) && (
            <Button variant="outline" asChild>
              <a href="/api/exportar/pre-cadastros" download="pre-cadastros-nt-crm.csv">
                <Download /> Exportar Excel
              </a>
            </Button>
          )}
          {perfil !== "CORRESPONDENTE" && (
            <BotaoSubirPasta
              perfil={perfil}
              base={base}
              empreendimentos={emps}
              correspondentes={correspondentes}
              leads={leadsDisponiveis.map((l) => ({
                id: l.id,
                nome: l.pessoa.nome,
                renda: l.pessoa.rendaFamiliar ? String(Number(l.pessoa.rendaFamiliar)).replace(".", ",") : "",
                empreendimentoId: l.empreendimentoId,
              }))}
            />
          )}
          <Button variant="outline" size="sm" asChild>
            {modo === "lista" ? (
              <Link href={`${base}/pre-cadastros/kanban${qs ? `?${qs}` : ""}`}>
                <Columns3 /> Kanban
              </Link>
            ) : (
              <Link href={`${base}/pre-cadastros${qs ? `?${qs}` : ""}`}>
                <List /> Lista
              </Link>
            )}
          </Button>
        </div>
      </div>
      <FiltroSimples
        situacoes={modo === "lista" ? situacoes.map((s) => ({ id: s.id, nome: s.nome })) : undefined}
        empreendimentos={emps}
        placeholder="Cliente, CPF ou telefone"
      />
      {modo === "lista" ? <Tabela ctx={ctx} base={base} filtro={filtro} /> : <Quadro ctx={ctx} base={base} perfil={perfil} filtro={filtro} />}
    </div>
  );
}

async function Tabela({ ctx, base, filtro }: { ctx: Awaited<ReturnType<typeof exigirContexto>>; base: string; filtro: Record<string, string | undefined> }) {
  const r = await listarPreCadastros(ctx, filtro);
  return (
    <Card className="py-0">
      <CardContent className="overflow-x-auto px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Empreendimento</TableHead>
              <TableHead className="text-right">Renda</TableHead>
              <TableHead>Correspondente</TableHead>
              <TableHead>Corretor</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="text-right">Dias</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.itens.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  Nenhum pré-cadastro encontrado.
                </TableCell>
              </TableRow>
            )}
            {r.itens.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Link href={`${base}/pre-cadastros/${p.id}`} className="font-medium hover:underline">
                    {p.pessoa.nome}
                  </Link>
                  <p className="text-xs text-muted-foreground">CPF {mascararCpf(p.pessoa.cpf)}</p>
                </TableCell>
                <TableCell>{p.empreendimento.nome}</TableCell>
                <TableCell className="text-right tabular-nums">{formatarMoeda(p.rendaComprovada)}</TableCell>
                <TableCell className="text-muted-foreground">{p.correspondente?.razaoSocial ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{p.corretor.nome}</TableCell>
                <TableCell>
                  <StatusBadge nome={p.situacao.nome} cor={p.situacao.cor} />
                </TableCell>
                <TableCell className="text-right text-muted-foreground">{diasDesde(p.criadoEm)}d</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="px-4 py-2 text-sm text-muted-foreground" data-testid="total-registros">
          {r.total} registro{r.total === 1 ? "" : "s"}
        </p>
      </CardContent>
    </Card>
  );
}

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

async function Quadro({ ctx, base, perfil, filtro }: { ctx: Awaited<ReturnType<typeof exigirContexto>>; base: string; perfil: Perfil; filtro: Record<string, string | undefined> }) {
  const colunas = await quadroPreCadastros(ctx, filtro);
  const ids = colunas.flatMap((c) => c.itens.map((p) => p.id));
  const docs =
    ids.length > 0
      ? await prisma.documento.findMany({
          where: { empresaId: ctx.empresaId, entidade: "PreCadastro", entidadeId: { in: ids }, excluidoEm: null },
          select: { entidadeId: true, status: true },
        })
      : [];
  const docMap = new Map<string, { total: number; aprovados: number; recusados: number }>();
  for (const d of docs) {
    const cur = docMap.get(d.entidadeId) ?? { total: 0, aprovados: 0, recusados: 0 };
    cur.total += 1;
    if (d.status === "OK") cur.aprovados += 1;
    if (d.status === "RECUSADO") cur.recusados += 1;
    docMap.set(d.entidadeId, cur);
  }

  const ultMudancaPc = await ultimasMudancasSituacao(ctx.empresaId, "PreCadastro", ids);
  return (
    <QuadroKanban
      perfil={perfil}
      base={base}
      rota="pre-cadastros"
      entidade="PreCadastro"
      usuarioId={ctx.usuarioId}
      superAdmin={Boolean(ctx.superAdmin)}
      filtroServidor={filtro}
      colunas={colunas.map((c) => ({
        id: c.situacao.id,
        nome: c.situacao.nome,
        cor: c.situacao.cor,
        finaliza: c.situacao.finaliza,
        cancela: c.situacao.cancela,
        permiteAnexoEtapa: c.situacao.permiteAnexoEtapa,
        total: c.total,
        valorTotalBanco: c.valor,
        itens: c.itens.map((p) => {
          const valorImovel =
            Number(p.valorFinanciamento ?? 0) ||
            Number(p.valorAvaliacao ?? 0) ||
            calcularValorMaximoPorRenda(Number(p.rendaComprovada ?? 0)) ||
            null;
          const parcelaEstimada = valorImovel ? calcularParcelaEstimada(valorImovel) : null;
          const dc = docMap.get(p.id);
          const mesChave = `${p.criadoEm.getFullYear()}-${String(p.criadoEm.getMonth() + 1).padStart(2, "0")}`;
          const mesRotulo = `${MESES_CURTOS[p.criadoEm.getMonth()]}/${p.criadoEm.getFullYear()}`;
          return {
            id: p.id,
            titulo: p.pessoa.nome,
            linhas: [
              p.empreendimento.nome,
              `CCA: ${p.correspondente?.razaoSocial ?? "não definido"} · Renda ${formatarMoeda(p.rendaComprovada)}`,
            ],
            empreendimento: p.empreendimento.nome,
            indicador: dc ? `Docs: ${dc.aprovados}/${dc.total} aprov.` : "0 docs",
            docsRecusados: dc?.recusados ?? 0,
            responsavel: p.corretor.nome,
            dias: diasDesde(ultMudancaPc.get(p.id) ?? p.criadoEm),
            valorImovel,
            parcelaEstimada,
            tags: p.etiquetas ?? [],
            mesChave,
            mesRotulo,
            criadoEmMs: p.criadoEm.getTime(),
            atualizadoEmMs: p.atualizadoEm.getTime(),
          };
        }),
      }))}
    />
  );
}
