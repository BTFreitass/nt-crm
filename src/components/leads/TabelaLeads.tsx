"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { MessageCircle } from "lucide-react";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatarTelefone, linkWhatsApp } from "@/lib/format";

export type LinhaLead = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  cpf: string | null;
  score: number;
  empreendimento: string | null;
  origem: string;
  midia: string | null;
  pdv: string | null;
  corretor: string | null;
  imobiliaria: string | null;
  situacao: { nome: string; cor: string };
  dias: number;
};

function corScore(s: number) {
  return s >= 70 ? "text-green-600" : s >= 40 ? "text-amber-600" : "text-muted-foreground";
}

export function TabelaLeads({ base, dados, total, pagina, porPagina }: { base: string; dados: LinhaLead[]; total: number; pagina: number; porPagina: number }) {
  const colunas: ColumnDef<LinhaLead, unknown>[] = [
    {
      header: "Contato",
      cell: ({ row: { original: l } }) => (
        <div className="min-w-48">
          <Link href={`${base}/leads/${l.id}`} className="font-medium hover:underline">
            {l.nome}
          </Link>
          <p className="text-xs text-muted-foreground">{formatarTelefone(l.telefone)}</p>
          {l.email && <p className="text-xs text-muted-foreground">{l.email}</p>}
          {l.cpf && <p className="text-xs text-muted-foreground">CPF {l.cpf}</p>}
        </div>
      ),
    },
    { header: "Score", cell: ({ row: { original: l } }) => <span className={`font-semibold tabular-nums ${corScore(l.score)}`}>{l.score}%</span> },
    {
      header: "Dados do lead",
      cell: ({ row: { original: l } }) => (
        <div className="text-xs">
          <p className="text-sm">{l.empreendimento ?? "—"}</p>
          <p className="text-muted-foreground">
            {l.origem}
            {l.midia && ` · ${l.midia}`}
            {l.pdv && ` · ${l.pdv}`}
          </p>
        </div>
      ),
    },
    {
      header: "Responsável",
      cell: ({ row: { original: l } }) => (
        <div className="text-xs">
          <p className="text-sm">{l.corretor ?? "Sem corretor"}</p>
          {l.imobiliaria && <p className="text-muted-foreground">{l.imobiliaria}</p>}
        </div>
      ),
    },
    { header: "Situação", cell: ({ row: { original: l } }) => <StatusBadge nome={l.situacao.nome} cor={l.situacao.cor} /> },
    { header: "Dias", cell: ({ row: { original: l } }) => <span className="tabular-nums text-muted-foreground">{l.dias}d</span> },
    {
      header: "",
      id: "acoes",
      cell: ({ row: { original: l } }) => {
        const wa = linkWhatsApp(l.telefone);
        return wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className="inline-flex text-green-600 hover:text-green-700" aria-label={`WhatsApp de ${l.nome}`}>
            <MessageCircle className="size-4" />
          </a>
        ) : null;
      },
    },
  ];
  return <DataTable colunas={colunas} dados={dados} total={total} pagina={pagina} porPagina={porPagina} vazio="Nenhum lead encontrado." />;
}
