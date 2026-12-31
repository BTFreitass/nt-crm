import Link from "next/link";
import { CalendarDays, Columns3, ExternalLink, Flame, LayoutGrid, MessageCircle, Plus } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs } from "@/lib/datas";
import { diasDesde, formatarTelefone } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { escopoPreCadastro } from "@/lib/scope";
import { ResumoMatinalCard } from "@/components/shared/ResumoMatinalCard";
import { cardsEmpreendimentos, contadoresLeads, leadsEsfriando, rankingCorretores, tarefasDoPainel, ultimosLeads } from "@/modules/dashboard/dashboard.service";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CardUltimosAcessos } from "@/components/shared/UltimosAcessos";
import { ChecklistOnboarding } from "./ChecklistOnboarding";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemTarefa } from "@/components/agenda/ItemTarefa";
import { Calculadora } from "./Calculadora";
import { resumoReservas } from "@/modules/reservas/reservas.service";
import { obterFilaHojeCorretor } from "@/modules/corretor/fila-hoje.service";
import { listarAniversariantesProximos } from "@/modules/dashboard/aniversariantes.service";
import { FilaHojeCard } from "@/components/corretor/FilaHojeCard";
import { AniversariantesCard } from "@/components/dashboard/AniversariantesCard";
import { BannerAlertaLimitePlano, calcularAlertasLimitePlano } from "@/components/saas/BannerAlertaLimitePlano";
import { Alert, AlertDescription } from "@/components/ui/alert";

const SIMULADORES = [
  ["Caixa", "https://www.caixa.gov.br/voce/habitacao/Paginas/default.aspx"],
  ["Banco do Brasil", "https://www.bb.com.br/site/pra-voce/financiamentos/financiamento-imobiliario/"],
  ["Bradesco", "https://banco.bradesco/html/classic/produtos-servicos/emprestimo-e-financiamento/imoveis/index.shtm"],
  ["Santander", "https://www.santander.com.br/creditos-e-financiamentos/para-voce/financiamento-imobiliario"],
  ["Itaú", "https://www.itau.com.br/emprestimos-financiamentos/credito-imobiliario"],
  ["Banese", "https://www.banese.com.br/"],
] as const;

/** Início dos painéis Corretor, Imobiliária e Gestor. Equipe = contadores somados no escopo + ranking. */
export async function InicioPainel({ perfil }: { perfil: Perfil }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const equipe = perfil !== "CORRETOR";
  const [contadores, leads, tarefas, emps, ranking, reservas, esfriando, onboardingInfo, filaHoje, aniversariantes, pastasPendentesEquipe] = await Promise.all([
    contadoresLeads(ctx),
    ultimosLeads(ctx, 10),
    tarefasDoPainel(ctx),
    cardsEmpreendimentos(ctx),
    equipe ? rankingCorretores(ctx) : Promise.resolve([]),
    resumoReservas(ctx),
    leadsEsfriando(ctx, 48, 6),
    perfil === "GESTOR"
      ? Promise.all([
          prisma.empresa.findUnique({
            where: { id: ctx.empresaId },
            select: {
              slug: true,
              logoUrl: true,
              corPrimaria: true,
              limiteUsuarios: true,
              limiteLeads: true,
              limiteEmpreendimentos: true,
            },
          }),
          prisma.usuario.count({ where: { empresaId: ctx.empresaId, ativo: true } }),
          prisma.imovelAvulso.count({ where: { empresaId: ctx.empresaId } }),
          prisma.lead.count({ where: { empresaId: ctx.empresaId } }),
          prisma.empreendimento.count({ where: { empresaId: ctx.empresaId, ativo: true } }),
        ])
      : Promise.resolve(null),
    perfil === "CORRETOR" ? obterFilaHojeCorretor(ctx) : Promise.resolve(null),
    listarAniversariantesProximos(ctx),
    perfil !== "CORRETOR"
      ? prisma.preCadastro.count({
          where: {
            AND: [
              escopoPreCadastro(ctx),
              { situacao: { finaliza: false, cancela: false } },
              {
                OR: [
                  { observacoesDocumentacao: { not: null } },
                  { situacao: { nome: { contains: "faltando", mode: "insensitive" } } },
                  { situacao: { nome: { contains: "penden", mode: "insensitive" } } },
                ],
              },
            ],
          },
        })
      : Promise.resolve(0),
  ]);
  const pastasPendentes = filaHoje ? filaHoje.pastasPendentes.length : pastasPendentesEquipe;
  const agora = agoraMs();
  const qs = (f: Record<string, string>) => new URLSearchParams(f).toString();
  const alertasLimite =
    onboardingInfo && onboardingInfo[0]
      ? calcularAlertasLimitePlano(
          {
            usuarios: onboardingInfo[1],
            leads: onboardingInfo[3],
            empreendimentos: onboardingInfo[4],
          },
          {
            usuarios: onboardingInfo[0].limiteUsuarios,
            leads: onboardingInfo[0].limiteLeads,
            empreendimentos: onboardingInfo[0].limiteEmpreendimentos,
          },
        )
      : [];

  return (
    <div className="grid gap-6">
      {alertasLimite.length > 0 && <BannerAlertaLimitePlano alertas={alertasLimite} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Olá, {ctx.nome.split(" ")[0]}</h1>
          <p className="text-sm text-muted-foreground">{equipe ? "Resumo da sua equipe" : "Seu resumo de hoje"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={`${base}/leads/novo`}>
              <Plus /> Novo lead
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/leads/kanban`}>
              <Columns3 /> Kanban
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/disponibilidade`}>
              <LayoutGrid /> Espelho
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`${base}/agenda`}>
              <CalendarDays /> Agenda
            </Link>
          </Button>
        </div>
      </div>

      <ResumoMatinalCard
        nomeUsuario={ctx.nome}
        visitasHoje={tarefas.deHoje.length}
        leadsParados={esfriando.length}
        pastasPendentes={pastasPendentes}
        base={base}
      />

      {filaHoje && (
        <FilaHojeCard
          fila={filaHoje}
          leadsParados={esfriando.map((l) => ({
            id: l.id,
            nome: l.nome,
            telefone: l.telefone,
            situacao: l.situacao.nome,
            horasSemContato: l.horasSemContato,
          }))}
        />
      )}

      {aniversariantes.length > 0 && <AniversariantesCard base={base} itens={aniversariantes} />}

      {reservas.pendentes > 0 && (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{reservas.pendentes}</strong> reserva(s) aguardando aprovação{reservas.vencidas > 0 && <span className="text-destructive"> · {reservas.vencidas} vencida(s)</span>}.
            </span>
            <Link href={`${base}/reservas?status=pendentes`} className="text-sm font-medium text-primary hover:underline">
              Ver reservas
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {onboardingInfo && (
        <ChecklistOnboarding
          passos={[
            {
              id: "identidade",
              titulo: "1. Logo e cor (White-Label)",
              href: "/gestor/configuracoes/identidade",
              concluido: Boolean(onboardingInfo[0]?.logoUrl || onboardingInfo[0]?.corPrimaria),
            },
            {
              id: "catalogo",
              titulo: "2. 1º empreendimento / imóvel",
              href: "/gestor/empreendimentos",
              concluido: emps.length > 0 || onboardingInfo[2] > 0,
            },
            {
              id: "equipe",
              titulo: "3. Convidar equipe",
              href: "/gestor/usuarios",
              concluido: onboardingInfo[1] > 1,
            },
            {
              id: "vitrine",
              titulo: "4. Conferir Vitrine Pública",
              href: onboardingInfo[0]?.slug ? `/vitrine/${onboardingInfo[0].slug}` : "/gestor/imoveis",
              concluido: Boolean(onboardingInfo[0]?.slug && (emps.length > 0 || onboardingInfo[2] > 0)),
            },
            {
              id: "leads",
              titulo: "5. Cadastrar ou importar leads",
              href: "/gestor/leads/importar",
              concluido: leads.length > 0,
            },
          ]}
        />
      )}

      <CardUltimosAcessos perfil={perfil} />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Contadores de leads">
        {contadores.map((c) => (
          <Link key={c.chave} href={`${base}/leads?${qs(c.filtro)}`} className="group">
            <Card className="py-4 transition group-hover:border-primary">
              <CardContent className="px-4">
                <p className="text-xs text-muted-foreground">{c.rotulo}</p>
                <p className="text-3xl font-semibold tabular-nums" data-testid={`contador-${c.chave}`}>
                  {c.valor}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>

      {!filaHoje && esfriando.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/[0.04]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <Flame className="size-4" />
                Radar Anti-Perda · {esfriando.length} lead(s) esfriando (+48h sem retorno)
              </span>
              <Link href={`${base}/leads?grupo=ativos`} className="text-xs font-medium text-primary hover:underline">
                Ver ativos
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {esfriando.map((l) => {
                const fone = l.telefone ? l.telefone.replace(/\D/g, "") : "";
                const waUrl = fone
                  ? `https://wa.me/${fone.startsWith("55") ? fone : `55${fone}`}?text=${encodeURIComponent(
                      `Olá ${l.nome.split(" ")[0]}, tudo bem? Passando para saber se ainda tem interesse ${l.empreendimento ? `no ${l.empreendimento}` : "no imóvel"} — surgiram novas condições esta semana!`,
                    )}`
                  : null;
                return (
                  <div key={l.id} className="flex flex-col justify-between rounded-lg border bg-card p-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`${base}/leads/${l.id}`} className="font-semibold hover:underline">
                          {l.nome}
                        </Link>
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-400">
                          {l.diasSemContato}d parado
                        </span>
                      </div>
                      <p className="mt-0.5 text-muted-foreground">
                        {l.empreendimento ?? l.situacao.nome}
                        {equipe && l.corretor ? ` · ${l.corretor}` : ""}
                      </p>
                    </div>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 py-1 font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
                      >
                        <MessageCircle className="size-3.5" /> Reaquecer no WhatsApp
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          {equipe && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Ranking de corretores</CardTitle>
              </CardHeader>
              <CardContent>
                {ranking.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum corretor ativo.</p>
                ) : (
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[360px] text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th className="pb-2 text-left">#</th>
                        <th className="pb-2 text-left">Corretor</th>
                        <th className="pb-2 text-right">Leads</th>
                        <th className="pb-2 text-right">Visitas</th>
                        <th className="pb-2 text-right">Vendas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ranking.map((r, i) => (
                        <tr key={r.id} className="border-t">
                          <td className="py-2 text-muted-foreground">{i + 1}</td>
                          <td className="py-2">
                            <Link href={`${base}/leads?corretor=${r.id}`} className="font-medium hover:underline">
                              {r.nome}
                            </Link>
                            {perfil === "GESTOR" && r.imobiliaria && <span className="block text-xs text-muted-foreground">{r.imobiliaria}</span>}
                          </td>
                          <td className="py-2 text-right tabular-nums">{r.leads}</td>
                          <td className="py-2 text-right tabular-nums">{r.visitas}</td>
                          <td className="py-2 text-right tabular-nums">{r.vendas}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Últimos leads</CardTitle>
              <Link href={`${base}/leads`} className="text-sm text-primary hover:underline">
                Ver todos
              </Link>
            </CardHeader>
            <CardContent>
              {leads.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum lead ainda.</p>
              ) : (
                <ul className="divide-y">
                  {leads.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                      <Link href={`${base}/leads/${l.id}`} className="min-w-40 flex-1 font-medium hover:underline">
                        {l.pessoa.nome}
                        <span className="pii-sensivel block text-xs font-normal text-muted-foreground">{formatarTelefone(l.pessoa.telefone)}</span>
                      </Link>
                      <StatusBadge nome={l.situacao.nome} cor={l.situacao.cor} />
                      <span className="w-10 text-right text-xs text-muted-foreground">{diasDesde(l.criadoEm)}d</span>
                      <span className="w-12 text-right font-semibold tabular-nums">{l.score}%</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <section className="grid gap-3">
            <h2 className="font-semibold">Empreendimentos</h2>
            {emps.length === 0 && <p className="text-sm text-muted-foreground">Nenhum empreendimento disponível.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {emps.map((e) => (
                <Card key={e.id} className="py-4">
                  <CardContent className="grid gap-2 px-4">
                    <div>
                      <p className="font-medium">{e.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.cidade}/{e.uf} · {e.statusObra}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span>
                        <strong className="text-green-600">{e.totais.DISPONIVEL}</strong> disponíveis
                      </span>
                      <span className="text-xs text-muted-foreground">obra {e.percentualObra}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary" style={{ width: `${e.percentualObra}%` }} />
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`${base}/disponibilidade?empreendimento=${e.id}`}>Abrir empreendimento</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Tarefas de hoje</CardTitle>
              <Link href={`${base}/agenda?visao=dia`} className="text-sm text-primary hover:underline">
                Agenda
              </Link>
            </CardHeader>
            <CardContent className="grid gap-4">
              {tarefas.deHoje.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nada para hoje.</p>
              ) : (
                <ul className="grid gap-2">
                  {tarefas.deHoje.map((t) => (
                    <ItemTarefa key={t.id} t={t} perfil={perfil} base={base} mostrarResponsavel={equipe} agora={agora} />
                  ))}
                </ul>
              )}
              {tarefas.atrasadas.length > 0 && (
                <div className="grid gap-2">
                  <p className="text-sm font-medium text-destructive">Atrasadas ({tarefas.atrasadas.length})</p>
                  <ul className="grid gap-2">
                    {tarefas.atrasadas.slice(0, 8).map((t) => (
                      <ItemTarefa key={t.id} t={t} perfil={perfil} base={base} mostrarData mostrarResponsavel={equipe} agora={agora} />
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Calculadora financeira</CardTitle>
            </CardHeader>
            <CardContent>
              <Calculadora />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Simuladores dos bancos</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {SIMULADORES.map(([nome, url]) => (
                <a key={nome} href={url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-accent">
                  {nome} <ExternalLink className="size-3.5 text-muted-foreground" />
                </a>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
