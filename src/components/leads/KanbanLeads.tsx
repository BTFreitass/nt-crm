import Link from "next/link";
import { List, Plus } from "lucide-react";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { diasDesde, formatarTelefone } from "@/lib/format";
import { agoraMs } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { opcoesLeads, quadroKanban } from "@/modules/leads/leads.service";
import { podeTransferirLead } from "@/modules/leads/leads.policy";
import { calcularParcelaEstimada, calcularValorMaximoPorRenda } from "@/modules/match/match.regras";
import { Button } from "@/components/ui/button";
import { FiltrosLeads } from "./FiltrosLeads";
import { planificar } from "./ListaLeads";
import { PowerDialerEMassa } from "./PowerDialerModal";
import { QuadroKanban } from "@/components/shared/QuadroKanban";

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function formatarMes(d: Date): { chave: string; rotulo: string } {
  const ano = d.getFullYear();
  const mes = d.getMonth();
  return {
    chave: `${ano}-${String(mes + 1).padStart(2, "0")}`,
    rotulo: `${MESES_CURTOS[mes]}/${ano}`,
  };
}

export async function KanbanLeads({
  perfil,
  searchParams,
}: {
  perfil: Perfil;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  const filtro = planificar(searchParams);
  const [{ colunas, menorPrecoPorEmp }, opcoes] = await Promise.all([quadroKanban(ctx, filtro), opcoesLeads(ctx)]);
  const todosLeadIds = colunas.flatMap((c) => c.leads.map((l) => l.id));
  const ultMudancaLead = await ultimasMudancasSituacao(ctx.empresaId, "Lead", todosLeadIds);
  const agora = agoraMs();
  const qs = new URLSearchParams(
    Object.entries(filtro).filter(([k, v]) => v && k !== "pagina") as [string, string][],
  ).toString();

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Andamento dos leads</h1>
        <div className="flex flex-wrap items-center gap-2">
          <PowerDialerEMassa
            perfil={perfil}
            base={base}
            leads={colunas.flatMap((c) =>
              c.leads.map((l) => ({
                id: l.id,
                nome: l.pessoa.nome,
                telefone: l.pessoa.telefone,
                situacao: c.situacao.nome,
                empreendimento: l.empreendimento?.nome ?? null,
              })),
            )}
            situacoes={colunas.map((c) => ({ id: c.situacao.id, nome: c.situacao.nome }))}
          />
          <Button variant="outline" asChild>
            <Link href={`${base}/leads${qs ? `?${qs}` : ""}`}>
              <List /> Lista
            </Link>
          </Button>
          <Button asChild>
            <Link href={`${base}/leads/novo`}>
              <Plus /> Novo lead
            </Link>
          </Button>
        </div>
      </div>
      <FiltrosLeads opcoes={opcoes} mostrarCorretor={podeTransferirLead(ctx)} mostrarSituacao={false} />
      <QuadroKanban
        perfil={perfil}
        base={base}
        rota="leads"
        entidade="Lead"
        usuarioId={ctx.usuarioId}
        superAdmin={Boolean(ctx.superAdmin)}
        filtroServidor={filtro}
        colunas={colunas.map((c) => ({
          id: c.situacao.id,
          nome: c.situacao.nome,
          cor: c.situacao.cor,
          cancela: c.situacao.cancela,
          total: c.total,
          itens: c.leads.map((l) => {
            const valorReserva = l.reservas[0]?.valorTotal ? Number(l.reservas[0].valorTotal) : 0;
            const valorPre = l.preCadastros[0]?.valorAvaliacao ? Number(l.preCadastros[0].valorAvaliacao) : 0;
            const valorEmp = l.empreendimento?.id ? (menorPrecoPorEmp.get(l.empreendimento.id) ?? 0) : 0;
            const valorRenda = l.pessoa.rendaFamiliar ? calcularValorMaximoPorRenda(Number(l.pessoa.rendaFamiliar)) : 0;
            const valorImovel = valorReserva || valorPre || valorEmp || valorRenda || null;
            const parcelaEstimada = valorImovel ? calcularParcelaEstimada(valorImovel) : null;
            const mes = formatarMes(l.criadoEm);

            const chatTarget = l.preCadastros[0]?.id
              ? ({ entidade: "PreCadastro", id: l.preCadastros[0].id } as const)
              : l.reservas[0]?.id
                ? ({ entidade: "Reserva", id: l.reservas[0].id } as const)
                : undefined;

            const temperatura =
              l.score >= 70
                ? `🔥 Quente · ${l.score}%`
                : l.score >= 40
                  ? `🌤️ Morno · ${l.score}%`
                  : `❄️ Frio · ${l.score}%`;

            return {
              id: l.id,
              titulo: l.pessoa.nome,
              linhas: [formatarTelefone(l.pessoa.telefone), l.empreendimento?.nome ?? ""],
              empreendimento: l.empreendimento?.nome ?? null,
              indicador: temperatura,
              responsavel: l.corretor?.nome ?? null,
              dias: diasDesde(ultMudancaLead.get(l.id) ?? l.criadoEm),
              vencido: !!l.vencimentoEm && l.vencimentoEm.getTime() < agora,
              chatTarget,
              valorImovel,
              parcelaEstimada,
              tags: l.tags ?? [],
              mesChave: mes.chave,
              mesRotulo: mes.rotulo,
              criadoEmMs: l.criadoEm.getTime(),
              atualizadoEmMs: l.atualizadoEm.getTime(),
              score: l.score,
            };
          }),
        }))}
      />
    </div>
  );
}
