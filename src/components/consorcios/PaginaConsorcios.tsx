import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { escopoConsorcio, exigirPerfilConsorcio } from "@/modules/consorcios/consorcios.policy";
import { PainelConsorcios } from "./PainelConsorcios";
import { JornadaPosVendaCotas } from "./JornadaPosVendaCotas";

export async function PaginaConsorcios({
  perfil,
  abaInicial = "simulador",
}: {
  perfil: Perfil;
  abaInicial?: "simulador" | "lista" | "kanban";
}) {
  const ctx = await exigirContexto(perfil);
  exigirPerfilConsorcio(ctx.perfil);
  const where = escopoConsorcio(ctx);

  const cotas = await prisma.consorcioCota.findMany({
    where,
    include: { corretor: { select: { nome: true } } },
    orderBy: { criadoEm: "asc" },
  });

  return (
    <div className="grid gap-6">
      <PainelConsorcios
        perfil={perfil}
        abaInicial={abaInicial}
        cotas={cotas.map((c) => ({
          id: c.id,
          clienteNome: c.clienteNome,
          clienteTelefone: c.clienteTelefone,
          corretorNome: c.corretor.nome,
          administradora: c.administradora,
          grupo: c.grupo,
          cota: c.cota,
          valorCarta: Number(c.valorCarta),
          embutidoPct: Number(c.embutidoPct),
          taxaAdmPct: Number(c.taxaAdmPct),
          taxaAdesaoPct: Number(c.taxaAdesaoPct),
          modoAdesao: c.modoAdesao,
          fundoReservaPct: Number(c.fundoReservaPct),
          seguroMensalPct: Number(c.seguroMensalPct),
          reducaoParcelaPct: Number(c.reducaoParcelaPct),
          assembleiasRealizadas: c.assembleiasRealizadas,
          prazoRestante: c.prazoRestante,
          mesContemplacaoSimulado: c.mesContemplacaoSimulado,
          lanceLivreProprio: Number(c.lanceLivreProprio),
          valorParcela: Number(c.valorParcela),
          dataAssembleia: c.dataAssembleia ? c.dataAssembleia.toISOString() : null,
          status: c.status,
          observacoes: c.observacoes,
          criadoEm: c.criadoEm.toISOString(),
        }))}
      />
      <JornadaPosVendaCotas
        perfil={perfil}
        cotas={cotas.map((c) => ({
          id: c.id,
          clienteNome: c.clienteNome,
          administradora: c.administradora,
          grupo: c.grupo,
          cota: c.cota,
          valorCarta: Number(c.valorCarta),
          prazoRestante: c.prazoRestante,
          parcelasPagas: c.parcelasPagas,
          etapaPosVenda: c.etapaPosVenda,
          bemAdquirido: c.bemAdquirido,
          lancesOfertados: Array.isArray(c.lancesOfertados)
            ? (c.lancesOfertados as Array<{ data: string; pct: number }>)
            : [],
        }))}
      />
    </div>
  );
}
