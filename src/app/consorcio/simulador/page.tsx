import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import {
  listarGruposConsorcio,
  listarLeadsEConsultoresConsorcio,
  obterSimulacaoConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";
import { PARAMETROS_PRO_PADRAO, type TipoBemConsorcio } from "@/modules/consorcios/motor-pro";
import { SimuladorConsorcioPro } from "@/components/consorcios/SimuladorConsorcioPro";

export const metadata: Metadata = { title: "Simulador Pro · Consórcio" };

export default async function ConsorcioSimuladorPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; grupo?: string }>;
}) {
  const ctx = await exigirContexto("CONSORCIO");
  const { editar, grupo } = await searchParams;

  const [{ leads }, grupos, simExistente] = await Promise.all([
    listarLeadsEConsultoresConsorcio(ctx),
    listarGruposConsorcio(ctx),
    editar ? obterSimulacaoConsorcio(ctx, editar) : Promise.resolve(null),
  ]);

  let inicial: Parameters<typeof SimuladorConsorcioPro>[0]["inicial"];
  if (simExistente) {
    inicial = {
      id: simExistente.id,
      tokenPublico: simExistente.tokenPublico,
      nome: simExistente.nome,
      clienteNome: simExistente.clienteNome,
      clienteTelefone: simExistente.clienteTelefone,
      clienteEmail: simExistente.clienteEmail,
      leadId: simExistente.leadId,
      status: simExistente.status,
      parametros: simExistente.parametros,
    };
  } else if (grupo) {
    const g = grupos.find((x) => x.id === grupo);
    if (g) {
      inicial = {
        nome: `Proposta ${g.administradora} · Grupo ${g.codigoGrupo}`,
        parametros: {
          ...PARAMETROS_PRO_PADRAO,
          administradora: g.administradora,
          tipoBem: (g.tipoBem as TipoBemConsorcio) || "IMOVEL",
          valorCredito: g.valorCredito,
          prazoMeses: g.prazoMeses,
          taxaAdmPct: g.taxaAdmPct,
          taxaAdesaoPct: g.taxaAdesaoPct,
          fundoReservaPct: g.fundoReservaPct,
          seguroMensalPct: g.seguroMensalPct,
          redutorParcelaPct: g.redutorParcelaPct,
          lanceEmbutidoPct: g.embutidoMaxPct,
          assembleiasRealizadas: g.assembleiasRealizadas,
        },
      };
    }
  }

  return <SimuladorConsorcioPro perfil="CONSORCIO" base="/consorcio" leads={leads} grupos={grupos} inicial={inicial} />;
}
