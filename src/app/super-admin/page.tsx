import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bug, FileSearch, Shield } from "lucide-react";
import { auth } from "@/lib/auth";
import { sairAction } from "@/app/actions/shell";
import { formatarMoeda } from "@/lib/format";
import { dadosSuperAdmin, verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import { Logo } from "@/components/shared/Logo";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ListaEmpresasSuperAdmin } from "./ListaEmpresasSuperAdmin";

export const metadata: Metadata = { title: "Super-Admin · NT CRM SaaS" };

export default async function SuperAdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.deveTrocarSenha) redirect("/trocar-senha");
  if (!(await verificarSuperAdmin(session.user.id))) redirect("/gestor");

  const dados = await dadosSuperAdmin(session.user.id);

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex min-h-14 max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              <Shield className="size-3.5" /> Super-Admin SaaS
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link href="/super-admin/erros">
                <Bug className="size-3.5 text-destructive" />
                Central de Erros
                {dados.errosAbertos > 0 && (
                  <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-destructive-foreground">
                    {dados.errosAbertos}
                  </span>
                )}
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/super-admin/logs">
                <FileSearch className="size-3.5 text-primary" /> Logs & Auditoria
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/gestor">Abrir painel da empresa</Link>
            </Button>
            <form action={sairAction}>
              <Button type="submit" size="sm" variant="ghost">
                Sair
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6">
        <div>
          <h1 className="text-2xl font-semibold">Gestão global de clientes (SaaS)</h1>
          <p className="text-sm text-muted-foreground">Acompanhe todas as empresas cadastradas, MRR, planos e bloqueios por inadimplência.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>MRR (Receita mensal)</CardDescription>
              <CardTitle className="text-2xl text-emerald-600">{formatarMoeda(dados.mrr)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Empresas ativas</CardDescription>
              <CardTitle className="text-2xl">
                {dados.empresasAtivas} / {dados.totalEmpresas}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className={dados.trialsVencendo > 0 ? "border-amber-500/40 bg-amber-500/[0.04]" : ""}>
            <CardHeader className="pb-2">
              <CardDescription>Trials vencendo (7d)</CardDescription>
              <CardTitle className="text-2xl text-amber-600 dark:text-amber-400">{dados.trialsVencendo}</CardTitle>
            </CardHeader>
          </Card>
          <Card className={dados.inadimplentes > 0 ? "border-destructive/40 bg-destructive/[0.04]" : ""}>
            <CardHeader className="pb-2">
              <CardDescription>Inadimplentes / Bloq.</CardDescription>
              <CardTitle className="text-2xl text-destructive">{dados.inadimplentes}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Usuários na plataforma</CardDescription>
              <CardTitle className="text-2xl">{dados.totalUsuarios}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Leads gerenciados</CardDescription>
              <CardTitle className="text-2xl">{dados.totalLeads}</CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Item 25: Central de Métricas SaaS (ARR, Conversão, Churn, ARPU e Uso de IA) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="border-emerald-500/20">
            <CardHeader className="pb-2">
              <CardDescription>ARR Projetado (12m)</CardDescription>
              <CardTitle className="text-xl text-emerald-600">{formatarMoeda(dados.arr)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Ticket Médio (ARPU)</CardDescription>
              <CardTitle className="text-xl">{formatarMoeda(dados.arpu)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Conversão Trial → Pago</CardDescription>
              <CardTitle className="text-xl text-sky-600">{dados.taxaConversaoTrial}%</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Taxa de Churn</CardDescription>
              <CardTitle className={dados.taxaChurn > 10 ? "text-xl text-destructive" : "text-xl"}>{dados.taxaChurn}%</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Análises de IA no mês</CardDescription>
              <CardTitle className="text-xl text-purple-600">{dados.totalIAMes}</CardTitle>
            </CardHeader>
          </Card>
        </div>

        {dados.topUsoIA.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Consumo de IA por Empresa (mês atual)</CardTitle>
              <CardDescription>Empresas com maior utilização de análises generativas e OCR no mês.</CardDescription>
            </CardHeader>
            <div className="flex flex-wrap gap-2 px-6 pb-4 text-xs">
              {dados.topUsoIA.map((t) => (
                <span key={t.id} className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1">
                  <strong>{t.nome}</strong>
                  <span className="text-muted-foreground">({t.plano})</span>
                  <span className="font-semibold text-purple-600">{t.analisesMes} chamadas</span>
                </span>
              ))}
            </div>
          </Card>
        )}

        <ListaEmpresasSuperAdmin
          empresas={dados.empresas.map((e) => ({
            id: e.id,
            nome: e.nome,
            slug: e.slug,
            tipo: e.tipo,
            plano: e.plano,
            statusAssinatura: e.statusAssinatura,
            valorMensal: Number(e.valorMensal),
            ativa: e.ativa,
            trialAte: e.trialAte?.toISOString() ?? null,
            faturasAbertas: e.faturasSaaS.filter((f) => f.status === "ABERTA" || f.status === "VENCIDA").length,
            aceiteTermosEm: e.aceiteTermosEm?.toISOString() ?? null,
            criadoEm: e.criadoEm.toISOString(),
            usuarios: e._count.usuarios,
            leads: e._count.leads,
            empreendimentos: e._count.empreendimentos,
            reservas: e._count.reservas,
          }))}
        />
      </main>
    </div>
  );
}
