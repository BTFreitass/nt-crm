"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function ehVersaoDesatualizada(error: Error | undefined) {
  const msg = `${error?.name ?? ""} ${error?.message ?? ""}`;
  return (
    msg.includes("was not found on the server") ||
    msg.includes("Failed to find Server Action") ||
    msg.includes("UnrecognizedActionError") ||
    msg.includes("ChunkLoadError")
  );
}

/**
 * Error Boundary global do Next.js:
 * - Se for versão antiga em aba aberta após um novo deploy, recarrega automaticamente.
 * - Caso contrário, exibe mensagem amigável e registra na Central de Logs do Super-Admin.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const versaoAntiga = ehVersaoDesatualizada(error);

  useEffect(() => {
    if (versaoAntiga && typeof window !== "undefined") {
      const ultimo = Number(sessionStorage.getItem("ntcrm_auto_reload") ?? "0");
      if (Date.now() - ultimo > 10_000) {
        sessionStorage.setItem("ntcrm_auto_reload", String(Date.now()));
        window.location.reload();
        return;
      }
    }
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
  }, [error, versaoAntiga]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </div>
      <div className="max-w-md space-y-1">
        <h1 className="text-xl font-semibold">
          {versaoAntiga ? "Nova atualização do sistema disponível" : "Ops! Algo deu errado nesta tela"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {versaoAntiga
            ? "O sistema acabou de receber uma atualização. Estamos recarregando sua tela automaticamente…"
            : "O erro já foi registrado automaticamente no log do sistema para análise. Tente recarregar a página."}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => (versaoAntiga ? window.location.reload() : reset())}>
          <RefreshCw className="size-4" /> {versaoAntiga ? "Atualizar página" : "Tentar novamente"}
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
