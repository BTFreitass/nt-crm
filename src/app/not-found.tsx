import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Compass className="size-7" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Erro 404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Página não encontrada</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        O endereço que você tentou acessar não existe, foi movido ou o link expirou.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link href="/">
            <ArrowLeft className="mr-1.5 size-4" /> Voltar ao início
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Ir para o login</Link>
        </Button>
      </div>
    </main>
  );
}
