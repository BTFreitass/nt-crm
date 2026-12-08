import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { auth } from "@/lib/auth";
import { sairAction } from "@/app/actions/shell";
import { verificarSuperAdmin } from "@/modules/saas/superadmin.service";
import { consultarAuditoriaSuperAdmin, type FiltrosAuditoria } from "@/modules/auditoria/auditoria.service";
import { Logo } from "@/components/shared/Logo";
import { Button } from "@/components/ui/button";
import { PainelAuditoriaSuperAdmin } from "@/components/auditoria/PainelAuditoriaSuperAdmin";

export const metadata: Metadata = { title: "Logs & Auditoria · Super-Admin" };

export default async function SuperAdminLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!(await verificarSuperAdmin(session.user.id))) redirect("/gestor");

  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filtros: FiltrosAuditoria = {
    aba: (str(sp.aba) as FiltrosAuditoria["aba"]) ?? "todos",
    empresaId: str(sp.empresaId),
    usuarioId: str(sp.usuarioId),
    nivel: str(sp.nivel),
    modulo: str(sp.modulo),
    q: str(sp.q),
    de: str(sp.de),
    ate: str(sp.ate),
  };

  const dados = await consultarAuditoriaSuperAdmin(session.user.id, filtros);

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              <Shield className="size-3.5" /> Super-Admin · Auditoria & Logs
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/super-admin">
                <ArrowLeft className="size-3.5" /> Voltar ao Super-Admin
              </Link>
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
          <h1 className="text-2xl font-semibold">Central de Logs & Auditoria (Exclusivo Super-Admin)</h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe data e hora exata de todas as alterações (antes → depois), quem fez, logins/segurança, integrações e qualquer erro ocorrido no servidor ou navegador.
          </p>
        </div>

        <PainelAuditoriaSuperAdmin
          eventos={dados.eventos}
          resumo={dados.resumo}
          empresas={dados.empresas}
          usuarios={dados.usuarios}
          filtros={filtros}
        />
      </main>
    </div>
  );
}
