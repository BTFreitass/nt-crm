import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { PAINEIS, perfisAcessiveis } from "@/lib/paineis";
import { escolherPainelAction, sairAction } from "@/app/actions/shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Escolher painel" };

export default async function EscolherPainelPage({ searchParams }: PageProps<"/escolher-painel">) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.deveTrocarSenha) redirect("/trocar-senha");
  const { negado } = await searchParams;
  const perfis = perfisAcessiveis(session.user.perfis, Boolean(session.user.superAdmin));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Olá, {session.user.name.split(" ")[0]}</CardTitle>
        <CardDescription>Qual painel você quer abrir?</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        {negado && (
          <Alert variant="destructive">
            <AlertDescription>Você não tem acesso àquele painel.</AlertDescription>
          </Alert>
        )}
        {perfis.map((p) => (
          <form key={p} action={escolherPainelAction.bind(null, p)}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent"
            >
              <span className="flex-1">
                <span className="block text-sm font-medium">{PAINEIS[p].nome}</span>
                <span className="block text-xs text-muted-foreground">{PAINEIS[p].descricao}</span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          </form>
        ))}
        <form action={sairAction} className="pt-2">
          <Button variant="ghost" size="sm" className="w-full">
            Sair
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
