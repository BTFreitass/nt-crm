import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { escopoLocacaoResolvido, exigirPerfilLocacao } from "@/modules/locacoes/locacoes.policy";
import { PainelLocacoes } from "./PainelLocacoes";

export async function PaginaLocacoes({ perfil }: { perfil: Perfil }) {
  const ctx = await exigirContexto(perfil);
  exigirPerfilLocacao(ctx.perfil);
  const where = await escopoLocacaoResolvido(ctx, prisma);
  const contratos = await prisma.contratoLocacao.findMany({
    where,
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  });

  return (
    <PainelLocacoes
      perfil={perfil}
      contratos={contratos.map((c) => ({
        id: c.id,
        imovelReferencia: c.imovelReferencia,
        proprietarioNome: c.proprietarioNome,
        inquilinoNome: c.inquilinoNome,
        inquilinoTelefone: c.inquilinoTelefone,
        valorAluguel: Number(c.valorAluguel),
        taxaAdmPercentual: Number(c.taxaAdmPercentual),
        diaVencimento: c.diaVencimento,
        indiceReajuste: c.indiceReajuste,
        inicioVigencia: c.inicioVigencia.toISOString(),
        fimVigencia: c.fimVigencia.toISOString(),
        vistoriaEntrada: c.vistoriaEntrada,
        vistoriaSaida: c.vistoriaSaida,
        status: c.status,
        observacoes: c.observacoes,
      }))}
    />
  );
}
