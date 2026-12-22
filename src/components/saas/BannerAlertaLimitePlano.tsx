import Link from "next/link";
import { AlertTriangle, ArrowUpRight } from "lucide-react";

export type AlertaLimite = {
  recurso: string;
  usado: number;
  limite: number;
  percentual: number;
  critico: boolean;
};

export function calcularAlertasLimitePlano(
  uso: { usuarios: number; leads: number; empreendimentos: number },
  limites: { usuarios: number; leads: number; empreendimentos: number },
): AlertaLimite[] {
  const itens = [
    { recurso: "Usuários ativos", usado: uso.usuarios, limite: limites.usuarios },
    { recurso: "Leads cadastrados", usado: uso.leads, limite: limites.leads },
    { recurso: "Empreendimentos", usado: uso.empreendimentos, limite: limites.empreendimentos },
  ];

  return itens
    .filter((i) => i.limite > 0 && i.limite < 999999)
    .map((i) => {
      const percentual = Math.round((i.usado / i.limite) * 100);
      return { ...i, percentual, critico: percentual >= 100 };
    })
    .filter((i) => i.percentual >= 80);
}

export function BannerAlertaLimitePlano({ alertas }: { alertas: AlertaLimite[] }) {
  if (alertas.length === 0) return null;
  const temCritico = alertas.some((a) => a.critico);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
        temCritico
          ? "border-destructive/50 bg-destructive/10 text-destructive"
          : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="font-semibold">
            {temCritico
              ? "Limite do plano atingido (100%)"
              : "Atenção: você atingiu mais de 80% do limite do seu plano"}
          </p>
          <p className="mt-0.5 opacity-90">
            {alertas.map((a) => `${a.recurso}: ${a.usado}/${a.limite} (${a.percentual}%)`).join(" · ")}
          </p>
        </div>
      </div>
      <Link
        href="/gestor/configuracoes/plano"
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-foreground px-3.5 py-1.5 text-[11px] font-semibold text-background hover:opacity-90"
      >
        Fazer upgrade <ArrowUpRight className="size-3.5" />
      </Link>
    </div>
  );
}
