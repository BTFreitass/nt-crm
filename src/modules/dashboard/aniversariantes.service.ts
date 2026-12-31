import "server-only";
import { diaSP } from "@/lib/datas";
import { prisma } from "@/lib/prisma";
import { escopoLead, type Contexto } from "@/lib/scope";

export type AniversarianteItem = {
  leadId: string;
  nome: string;
  telefone: string | null;
  diaMes: string;
  diasFaltando: number; // 0 = hoje, 1..7 = próximos dias
  idadeFazendo: number | null;
};

/** Lista clientes (leads no escopo do usuário) que fazem aniversário hoje ou nos próximos 7 dias. */
export async function listarAniversariantesProximos(ctx: Contexto): Promise<AniversarianteItem[]> {
  const leads = await prisma.lead.findMany({
    where: {
      AND: [escopoLead(ctx), { pessoa: { nascimento: { not: null } } }],
    },
    select: {
      id: true,
      pessoa: { select: { id: true, nome: true, telefone: true, nascimento: true } },
    },
    take: 500,
  });

  const [anoHoje, mesHoje, diaHoje] = diaSP().split("-").map(Number);
  const inicioHoje = new Date(Date.UTC(anoHoje, mesHoje - 1, diaHoje));
  const vistos = new Set<string>();
  const resultado: AniversarianteItem[] = [];

  for (const l of leads) {
    if (!l.pessoa.nascimento || vistos.has(l.pessoa.id)) continue;
    vistos.add(l.pessoa.id);

    const nasc = l.pessoa.nascimento;
    const mes = nasc.getUTCMonth();
    const dia = nasc.getUTCDate();

    let proximo = new Date(Date.UTC(anoHoje, mes, dia));
    if (proximo < inicioHoje) {
      proximo = new Date(Date.UTC(anoHoje + 1, mes, dia));
    }

    const diffDias = Math.round((proximo.getTime() - inicioHoje.getTime()) / 86_400_000);
    if (diffDias >= 0 && diffDias <= 7) {
      const idade = proximo.getUTCFullYear() - nasc.getUTCFullYear();
      resultado.push({
        leadId: l.id,
        nome: l.pessoa.nome,
        telefone: l.pessoa.telefone,
        diaMes: `${String(dia).padStart(2, "0")}/${String(mes + 1).padStart(2, "0")}`,
        diasFaltando: diffDias,
        idadeFazendo: idade > 0 && idade < 120 ? idade : null,
      });
    }
  }

  return resultado.sort((a, b) => a.diasFaltando - b.diasFaltando || a.nome.localeCompare(b.nome)).slice(0, 8);
}
