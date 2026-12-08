import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSearch, Shield } from "lucide-react";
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
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              <Shield className="size-3.5" /> Super-Admin SaaS
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/super-admin/logs">
                <FileSearch className="size-3.5 text-primary" /> Logs & Auditoria
              </Link>
            </Button>
            {session.user.perfis.includes("GESTOR") && (
              <Button asChild size="sm" variant="outline">
                <Link href="/gestor">Abrir painel da empresa</Link>
              </Button>
            )}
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>MRR (Receita mensal recorrente)</CardDescription>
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
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total de usuários na plataforma</CardDescription>
              <CardTitle className="text-2xl">{dados.totalUsuarios}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total de leads gerenciados</CardDescription>
              <CardTitle className="text-2xl">{dados.totalLeads}</CardTitle>
            </CardHeader>
          </Card>
        </div>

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
