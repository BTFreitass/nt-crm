"use client";

import { useState } from "react";
import Link from "next/link";
import { Calculator, FileSpreadsheet, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AbasConsorcioCompleto({
  simuladorPro,
  planilhaVirtus,
  base,
  perfilEhConsorcio,
  abaInicial = "pro",
}: {
  simuladorPro: React.ReactNode;
  planilhaVirtus: React.ReactNode;
  base: string;
  perfilEhConsorcio: boolean;
  abaInicial?: "pro" | "planilha";
}) {
  const [aba, setAba] = useState<"pro" | "planilha">(abaInicial);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={aba === "pro" ? "default" : "outline"}
            onClick={() => setAba("pro")}
            className="gap-1.5"
          >
            <Sparkles className="size-3.5" /> Simulador Pro · Proposta &amp; Comparativo Financiamento
          </Button>
          <Button
            type="button"
            size="sm"
            variant={aba === "planilha" ? "default" : "outline"}
            onClick={() => setAba("planilha")}
            className="gap-1.5"
          >
            <FileSpreadsheet className="size-3.5" /> Planilha Virtus (Volks) &amp; Cotas / Pós-Venda
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {perfilEhConsorcio && (
            <Button asChild size="sm" variant="ghost" className="text-xs">
              <Link href={`${base}/simulacoes`}>
                <Calculator className="mr-1.5 size-3.5" /> Minhas Propostas Salvas
              </Link>
            </Button>
          )}
        </div>
      </div>

      {aba === "pro" ? simuladorPro : planilhaVirtus}
    </div>
  );
}
