import { Logo } from "@/components/shared/Logo";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto exibido enquanto a sessão e o painel carregam. */
export function ShellCarregando() {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-background">
        <div className="flex h-14 w-full items-center gap-4 px-5">
          <Logo />
          <Skeleton className="hidden h-6 w-96 lg:block" />
          <Skeleton className="ml-auto size-8 rounded-full" />
        </div>
      </header>
      <main className="grid w-full gap-4 px-5 py-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-72" />
      </main>
    </div>
  );
}
