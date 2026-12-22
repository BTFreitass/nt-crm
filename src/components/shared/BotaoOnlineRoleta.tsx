"use client";

import { useState, useTransition } from "react";
import { Radio } from "lucide-react";
import { toast } from "sonner";
import { alternarOnlineRoletaAction } from "@/app/actions/plantao-roleta";

export function BotaoOnlineRoleta({ inicial }: { inicial: boolean }) {
  const [online, setOnline] = useState(inicial);
  const [pendente, startTransition] = useTransition();

  function alternar() {
    const proximo = !online;
    setOnline(proximo);
    startTransition(async () => {
      const r = await alternarOnlineRoletaAction(proximo);
      if (!r.ok) {
        setOnline(!proximo);
        toast.error(r.erro);
        return;
      }
      toast.success(
        proximo
          ? "Você está ONLINE na roleta de plantão para receber novos leads!"
          : "Você está OFFLINE na roleta. Novos leads serão direcionados a colegas disponíveis.",
      );
    });
  }

  return (
    <button
      type="button"
      disabled={pendente}
      onClick={alternar}
      title={
        online
          ? "Online no plantão (recebendo leads da roleta). Clique para pausar."
          : "Offline na roleta (pausado). Clique para voltar ao plantão."
      }
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors ${
        online
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
          : "border-border bg-muted/60 text-muted-foreground hover:bg-muted"
      }`}
    >
      <Radio className={`size-3 ${online ? "animate-pulse text-emerald-500" : "text-muted-foreground"}`} />
      <span className="hidden sm:inline">{online ? "Online" : "Offline"}</span>
    </button>
  );
}
