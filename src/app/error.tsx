"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Error Boundary global do Next.js: exibe mensagem amigável em português e
 * registra automaticamente o erro na Central de Logs do Super-Admin.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    fetch("/api/logs/erro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mensagem: error?.message || "Erro inesperado na página",
        stack: error?.stack || "",
        digest: error?.digest || "",
        rota: typeof window !== "undefined" ? window.location.pathname : "",
      }),
    }).catch(() => {});
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </div>
      <div className="max-w-md space-y-1">
        <h1 className="text-xl font-semibold">Ops! Algo deu errado nesta tela</h1>
        <p className="text-sm text-muted-foreground">
          O erro já foi registrado automaticamente no log do sistema para análise. Tente recarregar a página.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => reset()}>
          <RefreshCw className="size-4" /> Tentar novamente
        </Button>
        <Button asChild variant="outline">
          <Link href="/">
            <Home className="size-4" /> Voltar ao início
          </Link>
        </Button>
      </div>
    </div>
  );
}
