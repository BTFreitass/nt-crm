import type { Metadata } from "next";
import Link from "next/link";
import type { Processo } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { listarSituacoesComUso } from "@/modules/workflow/workflow.service";
import { EditorWorkflow } from "./EditorWorkflow";

export const metadata: Metadata = { title: "Workflow" };

const PROCESSOS_UI = [
  { id: "LEAD", nome: "Leads" },
  { id: "PRECADASTRO", nome: "Pré-cadastros" },
  { id: "RESERVA", nome: "Reservas" },
  { id: "REPASSE", nome: "Repasses" },
  { id: "COMISSAO", nome: "Comissões" },
] as const;

type ProcessoConfiguravel = (typeof PROCESSOS_UI)[number]["id"];
const PROCESSOS_VALIDOS = new Set<string>(PROCESSOS_UI.map((x) => x.id));

export default async function WorkflowPage({ searchParams }: PageProps<"/gestor/configuracoes/workflow">) {
  const ctx = await exigirContexto("GESTOR");
  const { processo: p } = await searchParams;
  const processo = (PROCESSOS_VALIDOS.has(String(p)) ? p : "LEAD") as ProcessoConfiguravel;
  const situacoes = await listarSituacoesComUso(ctx, processo as Processo);
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Workflow</h1>
        <p className="text-sm text-muted-foreground">
          As situações de cada processo viram as colunas dos kanbans. Arraste para mudar a ordem.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PROCESSOS_UI.map((item) => (
          <Link
            key={item.id}
            href={`?processo=${item.id}`}
            className={
              item.id === processo
                ? "rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                : "rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
            }
          >
            {item.nome}
          </Link>
        ))}
      </div>
      <EditorWorkflow
        key={JSON.stringify(situacoes)}
        processo={processo}
        situacoes={situacoes.map((s) => ({
          id: s.id,
          nome: s.nome,
          cor: s.cor,
          prazoHoras: s.prazoHoras,
          finaliza: s.finaliza,
          cancela: s.cancela,
          permiteAnexoEtapa: s.permiteAnexoEtapa,
          bloqueiaCorretor: s.bloqueiaCorretor,
          camposObrigatorios: s.camposObrigatorios,
          documentosObrigatorios: s.documentosObrigatorios,
          perfisPermitidos: s.perfisPermitidos,
          emUso: s.emUso,
        }))}
      />
    </div>
  );
}
