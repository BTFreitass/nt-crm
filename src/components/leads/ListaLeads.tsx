import Link from "next/link";
import { Columns3, Download, Plus, Upload } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { diasDesde, mascararCpf } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { listarLeads, opcoesLeads } from "@/modules/leads/leads.service";
import { podeTransferirLead } from "@/modules/leads/leads.policy";
import { Button } from "@/components/ui/button";
import { FiltrosLeads } from "./FiltrosLeads";
import { TabelaLeads } from "./TabelaLeads";

type SP = Record<string, string | string[] | undefined>;
export const planificar = (sp: SP) => Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v || undefined]));

export async function ListaLeads({ perfil, searchParams }: { perfil: Perfil; searchParams: SP }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const [r, opcoes] = await Promise.all([listarLeads(ctx, planificar(searchParams)), opcoesLeads(ctx)]);
  const qs = new URLSearchParams(Object.entries(planificar(searchParams)).filter(([k, v]) => v && k !== "pagina") as [string, string][]).toString();

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Gestão de leads</h1>
        <div className="flex flex-wrap gap-2">
          {(perfil === "GESTOR" || perfil === "COORDENADOR" || ctx.superAdmin) && (
            <Button variant="outline" asChild>
              <a href="/api/exportar/leads" download="leads-nt-crm.csv">
                <Download /> Exportar Excel
              </a>
            </Button>
          )}
          {perfil === "GESTOR" && (
            <Button variant="outline" asChild>
              <Link href="/gestor/leads/importar">
                <Upload /> Importar planilha
              </Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href={`${base}/leads/kanban${qs ? `?${qs}` : ""}`}>
              <Columns3 /> Kanban
            </Link>
          </Button>
          <Button asChild>
            <Link href={`${base}/leads/novo`}>
              <Plus /> Novo lead
            </Link>
          </Button>
        </div>
      </div>
      <FiltrosLeads opcoes={opcoes} mostrarCorretor={podeTransferirLead(ctx)} />
      <TabelaLeads
        base={base}
        total={r.total}
        pagina={r.pagina}
        porPagina={r.porPagina}
        dados={r.itens.map((l) => ({
          id: l.id,
          nome: l.pessoa.nome,
          telefone: l.pessoa.telefone,
          email: l.pessoa.email,
          cpf: l.pessoa.cpf ? mascararCpf(l.pessoa.cpf) : null,
          score: l.score,
          empreendimento: l.empreendimento?.nome ?? null,
          origem: l.origem,
          midia: l.midia,
          pdv: l.pdv,
          corretor: l.corretor?.nome ?? null,
          imobiliaria: l.imobiliaria?.nomeFantasia ?? null,
          situacao: l.situacao,
          dias: diasDesde(l.criadoEm),
        }))}
      />
    </div>
  );
}
