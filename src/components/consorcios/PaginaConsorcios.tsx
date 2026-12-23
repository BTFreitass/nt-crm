import { redirect } from "next/navigation";
import type { Perfil } from "@/generated/prisma/enums";
import { auth, exigirContexto } from "@/lib/auth";
import { obterModulosDesativadosEfetivos } from "@/lib/modulos";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { escopoConsorcio, exigirPerfilConsorcio } from "@/modules/consorcios/consorcios.policy";
import {
  listarGruposConsorcio,
  listarLeadsEConsultoresConsorcio,
} from "@/modules/consorcios/consorcio-pro.service";
import { PainelConsorcios } from "./PainelConsorcios";
import { JornadaPosVendaCotas } from "./JornadaPosVendaCotas";
import { SimuladorConsorcioPro } from "./SimuladorConsorcioPro";
import { AbasConsorcioCompleto } from "./AbasConsorcioCompleto";

export async function PaginaConsorcios({
  perfil,
  abaInicial = "simulador",
}: {
  perfil: Perfil;
  abaInicial?: "simulador" | "lista" | "kanban";
}) {
  const ctx = await exigirContexto(perfil);
  exigirPerfilConsorcio(ctx.perfil);

  // Bloqueia acesso de Corretores que não tenham o perfil CONSORCIO habilitado (ou quando o módulo estiver desativado)
  if (!ctx.superAdmin) {
    const [session, empModulos] = await Promise.all([
      auth(),
      prisma.empresa.findUnique({
        where: { id: ctx.empresaId },
        select: { modulosDesativados: true, modulosDesativadosPorPerfil: true },
      }),
    ]);
    const desativados = obterModulosDesativadosEfetivos(
      empModulos?.modulosDesativados,
      empModulos?.modulosDesativadosPorPerfil,
      perfil,
    );
    const temPerfilConsorcio = Boolean(session?.user.perfis?.includes("CONSORCIO"));
    if (desativados.includes("consorcios") || (perfil === "CORRETOR" && !temPerfilConsorcio)) {
      redirect(PAINEIS[perfil].rota);
    }
  }

  const where = escopoConsorcio(ctx);
  const base = PAINEIS[perfil].rota;

  const [cotas, { leads }, grupos] = await Promise.all([
    prisma.consorcioCota.findMany({
      where,
      include: { corretor: { select: { nome: true } } },
      orderBy: { criadoEm: "asc" },
    }),
    listarLeadsEConsultoresConsorcio(ctx).catch(() => ({ leads: [], consultores: [] })),
    listarGruposConsorcio(ctx).catch(() => []),
  ]);

  const blocoPlanilha = (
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
          clienteTelefone: c.clienteTelefone,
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

  return (
    <AbasConsorcioCompleto
      base={base}
      perfilEhConsorcio={perfil === "CONSORCIO"}
      simuladorPro={<SimuladorConsorcioPro perfil={perfil} base={base} leads={leads} grupos={grupos} />}
      planilhaVirtus={blocoPlanilha}
    />
  );
}
