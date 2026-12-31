import Link from "next/link";
import { Columns3, List, Plus } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs } from "@/lib/datas";
import { diasDesde, formatarDataHora, formatarMoeda } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { listarReservas, quadroReservas } from "@/modules/reservas/reservas.service";
import { listarSituacoes } from "@/modules/workflow/workflow.service";
import { opcoesEmpreendimentos } from "@/modules/empreendimentos/empreendimentos.service";
import { podeReservar } from "@/modules/reservas/reservas.policy";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { QuadroKanban } from "@/components/shared/QuadroKanban";
import { FiltroSimples } from "@/components/shared/FiltroSimples";
import { planificar } from "@/components/leads/ListaLeads";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Ctx = Awaited<ReturnType<typeof exigirContexto>>;
const STATUS = [
  { id: "ativas", nome: "Ativas" },
  { id: "pendentes", nome: "Aguardando aprovação" },
  { id: "vendidas", nome: "Vendidas" },
  { id: "canceladas", nome: "Canceladas" },
];

export async function ListaReservas({ perfil, searchParams, modo }: { perfil: Perfil; searchParams: Record<string, string | string[] | undefined>; modo: "lista" | "kanban" }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const filtro = planificar(searchParams);
  const [situacoes, emps] = await Promise.all([listarSituacoes(ctx, "RESERVA"), opcoesEmpreendimentos(ctx)]);
  const qs = new URLSearchParams(Object.entries(filtro).filter(([k, v]) => v && k !== "pagina") as [string, string][]).toString();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Reservas</h1>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            {modo === "lista" ? (
              <Link href={`${base}/reservas/kanban${qs ? `?${qs}` : ""}`}>
                <Columns3 /> Kanban
              </Link>
            ) : (
              <Link href={`${base}/reservas${qs ? `?${qs}` : ""}`}>
                <List /> Lista
              </Link>
            )}
          </Button>
          {podeReservar(ctx) && (
            <Button asChild>
              <Link href={`${base}/disponibilidade?situacao=DISPONIVEL`}>
                <Plus /> Nova reserva
              </Link>
            </Button>
          )}
        </div>
      </div>
      <FiltroSimples
        placeholder="Cliente, CPF ou unidade"
        empreendimentos={emps}
        situacoes={modo === "lista" ? situacoes.map((s) => ({ id: s.id, nome: s.nome })) : undefined}
        extras={modo === "lista" ? [{ chave: "status", rotulo: "Todas", opcoes: STATUS }] : undefined}
      />
      {modo === "lista" ? <Tabela ctx={ctx} base={base} filtro={filtro} /> : <Quadro ctx={ctx} base={base} perfil={perfil} filtro={filtro} />}
    </div>
  );
}

async function Tabela({ ctx, base, filtro }: { ctx: Ctx; base: string; filtro: Record<string, string | undefined> }) {
  const r = await listarReservas(ctx, filtro);
  const agora = agoraMs();
  return (
    <Card className="py-0">
      <CardContent className="overflow-x-auto px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unidade</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Responsável</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead>Aprovação</TableHead>
              <TableHead>Validade</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.itens.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  Nenhuma reserva encontrada.
                </TableCell>
              </TableRow>
            )}
            {r.itens.map((x) => {
              const vencida = x.ativa && !x.aprovada && x.validadeAte.getTime() < agora;
              return (
                <TableRow key={x.id}>
                  <TableCell>
                    <Link href={`${base}/reservas/${x.id}`} className="font-medium hover:underline">
                      {x.unidade.bloco.nome} · {x.unidade.numero}
                    </Link>
                    <p className="text-xs text-muted-foreground">{x.unidade.bloco.etapa.empreendimento.nome}</p>
                  </TableCell>
                  <TableCell>{x.pessoa.nome}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatarMoeda(x.valorTotal)}</TableCell>
                  <TableCell className="text-muted-foreground">{x.corretor.nome}</TableCell>
                  <TableCell>
                    <StatusBadge nome={x.situacao.nome} cor={x.situacao.cor} />
                  </TableCell>
                  <TableCell>{x.aprovada ? <Badge className="bg-green-600 text-white">Aprovada</Badge> : x.ativa ? <Badge variant="outline">Pendente</Badge> : "—"}</TableCell>
                  <TableCell className={vencida ? "text-destructive" : "text-muted-foreground"}>{x.ativa && !x.aprovada ? `${vencida ? "venceu " : ""}${formatarDataHora(x.validadeAte)}` : "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="px-4 py-2 text-sm text-muted-foreground">
          <span data-testid="total-registros">
            {r.total} registro{r.total === 1 ? "" : "s"}
          </span>{" "}
          · {formatarMoeda(r.valorTotal)}
        </p>
      </CardContent>
    </Card>
  );
}

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

async function Quadro({ ctx, base, perfil, filtro }: { ctx: Ctx; base: string; perfil: Perfil; filtro: Record<string, string | undefined> }) {
  const colunas = await quadroReservas(ctx, filtro);
  const agora = agoraMs();
  const todosIds = colunas.flatMap((c) => c.itens.map((x) => x.id));
  const ultMudancaRes = await ultimasMudancasSituacao(ctx.empresaId, "Reserva", todosIds);
  return (
    <QuadroKanban
      perfil={perfil}
      base={base}
      rota="reservas"
      entidade="Reserva"
      usuarioId={ctx.usuarioId}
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
          titulo: `${x.unidade.bloco.nome} · ${x.unidade.numero}`,
          linhas: [x.pessoa.nome, x.aprovada ? "✓ aprovada" : x.ativa ? "aguardando aprovação" : ""],
          empreendimento: x.unidade.bloco.etapa.empreendimento.nome,
          indicador: formatarMoeda(x.valorTotal),
          responsavel: x.corretor.nome,
          dias: diasDesde(ultMudancaRes.get(x.id) ?? x.criadoEm),
          vencido: x.ativa && !x.aprovada && x.validadeAte.getTime() < agora,
          valorImovel: Number(x.valorTotal) || null,
          mesChave: `${x.criadoEm.getFullYear()}-${String(x.criadoEm.getMonth() + 1).padStart(2, "0")}`,
          mesRotulo: `${MESES_CURTOS[x.criadoEm.getMonth()]}/${x.criadoEm.getFullYear()}`,
          criadoEmMs: x.criadoEm.getTime(),
          atualizadoEmMs: x.atualizadoEm.getTime(),
        })),
      }))}
    />
  );
}
