import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  listarGruposConsorcio,
  listarLeadsEConsultoresConsorcio,
  obterSimulacaoConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";
import { mesclarTemplateApresentacao, PARAMETROS_PRO_PADRAO, type TipoBemConsorcio } from "@/modules/consorcios/motor-pro";
import { SimuladorConsorcioPro } from "@/components/consorcios/SimuladorConsorcioPro";

export const metadata: Metadata = { title: "Simulador Pro · Consórcio" };

export default async function ConsorcioSimuladorPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; grupo?: string }>;
}) {
  const ctx = await exigirContexto("CONSORCIO");
  const { editar, grupo } = await searchParams;

  const [{ leads }, grupos, simExistente, empresa] = await Promise.all([
    listarLeadsEConsultoresConsorcio(ctx),
    listarGruposConsorcio(ctx),
    editar ? obterSimulacaoConsorcio(ctx, editar) : Promise.resolve(null),
    prisma.empresa.findUnique({ where: { id: ctx.empresaId }, select: { templateApresentacaoConsorcio: true } }),
  ]);
  const parametrosBase = mesclarTemplateApresentacao(PARAMETROS_PRO_PADRAO, empresa?.templateApresentacaoConsorcio);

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
          ...parametrosBase,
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
  if (!inicial && empresa?.templateApresentacaoConsorcio) {
    inicial = { parametros: parametrosBase };
  }

  return <SimuladorConsorcioPro perfil="CONSORCIO" base="/consorcio" leads={leads} grupos={grupos} inicial={inicial} />;
}
