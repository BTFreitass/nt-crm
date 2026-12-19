import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bug, Shield } from "lucide-react";
import { auth } from "@/lib/auth";
import { verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import { listarChamadosErroSuperAdmin } from "@/modules/mensagens/mensagens.service";
import { Logo } from "@/components/shared/Logo";
import { Button } from "@/components/ui/button";
import { CentralErrosSuperAdmin } from "./CentralErrosSuperAdmin";

export const metadata: Metadata = { title: "Central de Erros · Super-Admin" };

export default async function SuperAdminErrosPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!(await verificarSuperAdmin(session.user.id))) redirect("/gestor");

  const chamados = await listarChamadosErroSuperAdmin();

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              <Shield className="size-3.5" /> Super-Admin · Central de Erros
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/super-admin">
                <ArrowLeft className="size-3.5" /> Voltar ao Super-Admin
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/super-admin/logs">Logs & Auditoria</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Bug className="size-5 text-destructive" />
            Central de Chamados & Erros do Sistema
          </h1>
          <p className="text-sm text-muted-foreground">
            Todos os relatos (texto, áudio e prints) enviados pelo Chat de Erros de todas as empresas, com controle de status e resposta direta.
          </p>
        </div>

        <CentralErrosSuperAdmin iniciais={chamados} />
      </main>
    </div>
  );
}
