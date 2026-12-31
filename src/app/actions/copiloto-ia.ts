"use server";

import { exigirContexto } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ErroNegocio, executar, type Resultado } from "@/lib/result";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

/** Item 47: Assistente de IA interno (Copiloto NT) respondendo perguntas gerenciais sobre os dados reais da empresa. */
export async function perguntarCopilotoNtAction(
  perguntaRaw: string,
): Promise<Resultado<{ resposta: string; fonte: "GEMINI" | "LOCAL" }>> {
  return executar(async () => {
    const ctx = await exigirContexto("GESTOR");
    const pergunta = perguntaRaw.trim();
    if (pergunta.length < 3) throw new ErroNegocio("Digite sua pergunta para o Copiloto NT.");

    const agora = new Date();
    const inicioMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 0, 0, 0));
    const ha48h = new Date(agora.getTime() - 48 * 3_600_000);

    const [totalLeads, leadsMes, pastasAtivas, pastasParadas, reservasMes, simulacoesConsorcio] = await Promise.all([
      prisma.lead.count({ where: { empresaId: ctx.empresaId } }),
      prisma.lead.count({ where: { empresaId: ctx.empresaId, criadoEm: { gte: inicioMes } } }),
      prisma.preCadastro.count({ where: { empresaId: ctx.empresaId, situacao: { finaliza: false, cancela: false } } }),
      prisma.preCadastro.findMany({
        where: { empresaId: ctx.empresaId, situacao: { finaliza: false, cancela: false }, atualizadoEm: { lt: ha48h } },
        select: { corretor: { select: { nome: true } }, situacao: { select: { nome: true } } },
        take: 15,
      }),
      prisma.reserva.findMany({
        where: { empresaId: ctx.empresaId, ativa: true, criadoEm: { gte: inicioMes } },
        select: { valorTotal: true, corretor: { select: { nome: true } } },
      }),
      prisma.simulacaoConsorcio.count({ where: { empresaId: ctx.empresaId, criadoEm: { gte: inicioMes } } }),
    ]);

    const vgvMes = reservasMes.reduce((acc, r) => acc + Number(r.valorTotal), 0);
    // Etapa 8.9: nunca envia nomes de clientes para a IA externa (apenas dados agregados/anonimizados)
    const resumoContexto = {
      totalLeads,
      leadsMes,
      pastasAtivas,
      qtdPastasParadas48h: pastasParadas.length,
      pastasParadasAmostra: pastasParadas
        .slice(0, 8)
        .map((p, idx) => `Pasta #${idx + 1} (${p.situacao.nome}, corretor ${p.corretor.nome})`),
      vendasReservasMes: reservasMes.length,
      vgvMes,
      simulacoesConsorcioMes: simulacoesConsorcio,
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Você é o Copiloto NT, assistente executivo de uma imobiliária brasileira. Responda de forma objetiva, clara e em português usando APENAS estes dados reais do banco:\n${JSON.stringify(resumoContexto, null, 2)}\n\nPergunta do gestor: ${pergunta}`,
                    },
                  ],
                },
              ],
              generationConfig: { temperature: 0.2 },
            }),
          },
        );
        if (resp.ok) {
          const j = (await resp.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
          const txt = j.candidates?.[0]?.content?.parts?.[0]?.text;
          if (txt) return { resposta: txt.trim(), fonte: "GEMINI" };
        }
      } catch {
        // Fallback local abaixo
      }
    }

    const respostaLocal = [
      `Resumo atual da operação (mês corrente):`,
      `• Leads: ${leadsMes} novos neste mês (${totalLeads} na base total).`,
      `• Crédito / Pastas: ${pastasAtivas} pastas ativas, sendo ${pastasParadas.length} paradas há mais de 48h.`,
      pastasParadas.length > 0 ? `• Principais pastas paradas: ${resumoContexto.pastasParadasAmostra.slice(0, 4).join("; ")}.` : null,
      `• Vendas / Reservas no mês: ${reservasMes.length} (VGV R$ ${vgvMes.toLocaleString("pt-BR")}).`,
      `• Simulações de Consórcio no mês: ${simulacoesConsorcio}.`,
    ]
      .filter(Boolean)
      .join("\n");

    return { resposta: respostaLocal, fonte: "LOCAL" };
  });
}
