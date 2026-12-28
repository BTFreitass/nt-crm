import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processarVencimentos } from "@/modules/automacoes/vencimentos.service";
import { executarRotinaDiaria } from "@/modules/automacoes/rotina-diaria.service";
import { registrarLogSistema } from "@/modules/auditoria/auditoria.service";

function segredoIgual(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (segredo) {
    const authHeader = request.headers.get("authorization") ?? "";
    if (!segredoIgual(authHeader, `Bearer ${segredo}`)) {
      return NextResponse.json({ ok: false, erro: "Não autorizado." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ ok: false, erro: "CRON_SECRET não configurado." }, { status: 500 });
  }

  const vencimentos = await processarVencimentos();
  const diaria = await executarRotinaDiaria();
  const resultado = { ...vencimentos, ...diaria };

  void registrarLogSistema({
    nivel: "INFO",
    categoria: "SISTEMA",
    modulo: "CronDiario",
    acao: "execucao_diaria",
    mensagem: `Cron executado: ${resultado.reservasCanceladas} reserva(s), ${resultado.leadsProcessados} lead(s), ${resultado.aniversariantesNotificados} aniversário(s), ${resultado.trialsAlertados} trial(s).`,
    detalhes: JSON.stringify(resultado),
    rota: "/api/cron/vencimentos",
  });

  return NextResponse.json({ ok: true, ...resultado });
}
