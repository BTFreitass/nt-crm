"use server";

import { revalidatePath } from "next/cache";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { dataHoraSP, diaSP, somarDias } from "@/lib/datas";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";
import { escopoLead } from "@/lib/scope";

const PASSOS_CADENCIA = [
  { dias: 0, hora: "10:00", tipo: "WHATSAPP" as const, prioridade: "ALTA" as const, titulo: "Cadência D+0: Boas-vindas e qualificação no WhatsApp" },
  { dias: 1, hora: "10:00", tipo: "LIGACAO" as const, prioridade: "ALTA" as const, titulo: "Cadência D+1: Ligação para entender perfil e renda" },
  { dias: 3, hora: "14:00", tipo: "WHATSAPP" as const, prioridade: "MEDIA" as const, titulo: "Cadência D+3: Enviar simulação e opções compatíveis" },
  { dias: 7, hora: "11:00", tipo: "WHATSAPP" as const, prioridade: "MEDIA" as const, titulo: "Cadência D+7: Reaquecimento e convite para visita" },
];

/** Gera automaticamente a régua de follow-up (D+0, D+1, D+3, D+7) no fuso America/Sao_Paulo (FUN-13). */
export async function gerarCadenciaLeadAction(perfil: Perfil, leadId: string): Promise<Resultado<number>> {
  return executar(async () => {
    const ctx = await exigirContexto(perfil);
    const lead = await prisma.lead.findFirst({
      where: { AND: [escopoLead(ctx), { id: leadId }] },
      select: { id: true, corretorId: true, pessoa: { select: { nome: true } } },
    });
    if (!lead) throw new ErroNegocio("Lead não encontrado.");

    const existentes = await prisma.tarefa.findMany({
      where: {
        empresaId: ctx.empresaId,
        leadId: lead.id,
        concluida: false,
        titulo: { startsWith: "Cadência D+" },
      },
      select: { titulo: true },
    });
    const titulosExistentes = new Set(existentes.map((e) => e.titulo));

    const responsavelId = lead.corretorId ?? ctx.usuarioId;
    const agora = new Date();
    const hojeSp = diaSP(agora);
    let criadas = 0;

    for (const passo of PASSOS_CADENCIA) {
      if (titulosExistentes.has(passo.titulo)) continue;
      const dataHora =
        passo.dias === 0
          ? new Date(agora.getTime() + 3_600_000)
          : dataHoraSP(somarDias(hojeSp, passo.dias), passo.hora);
      await prisma.tarefa.create({
        data: {
          empresaId: ctx.empresaId,
          leadId: lead.id,
          responsavelId,
          titulo: passo.titulo,
          tipo: passo.tipo,
          prioridade: passo.prioridade,
          dataHora,
        },
      });
      criadas += 1;
    }

    if (criadas === 0) {
      throw new ErroNegocio("A cadência D+0 a D+7 já está ativa para este lead.");
    }

    revalidatePath(PAINEIS[perfil].rota, "layout");
    return criadas;
  });
}
