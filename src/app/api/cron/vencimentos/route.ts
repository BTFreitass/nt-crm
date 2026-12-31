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
    await registrarLogSistema({
      nivel: "ERROR",
      categoria: "SEGURANCA",
      modulo: "CronDiario",
      acao: "cron_secret_ausente",
      mensagem: "CRON_SECRET não configurada em produção — execução da rotina diária bloqueada.",
      rota: "/api/cron/vencimentos",
    });
    return NextResponse.json({ ok: false, erro: "CRON_SECRET não configurado." }, { status: 500 });
  }

  // 5.2: Vencimentos e rotina diária correm em blocos isolados para que um erro em um não bloqueie o outro.
  let vencimentos = {
    reservasCanceladas: 0,
    leadsProcessados: 0,
    leadsRedistribuidos: 0,
    empresasProcessadas: 0,
    limiteTempoAtingido: false,
    erros: [] as { tipo: string; id: string; empresaId: string; erro: string }[],
  };
  let erroVencimentos: string | null = null;
  try {
    vencimentos = await processarVencimentos();
  } catch (e) {
    erroVencimentos = e instanceof Error ? e.message : String(e);
  }

  let diaria = {
    aniversariantesNotificados: 0,
    aniversariosWhatsAppEnviados: 0,
    trialsAlertados: 0,
    trialsExpirados: 0,
    erros: [] as string[],
  };
  let erroDiaria: string | null = null;
  try {
    diaria = await executarRotinaDiaria();
  } catch (e) {
    erroDiaria = e instanceof Error ? e.message : String(e);
  }

  const totalErros =
    vencimentos.erros.length +
    diaria.erros.length +
    (erroVencimentos ? 1 : 0) +
    (erroDiaria ? 1 : 0);

  const resultado = {
    ...vencimentos,
    ...diaria,
    erroVencimentos,
    erroDiaria,
    totalErros,
  };

  await registrarLogSistema({
    nivel: totalErros > 0 ? "WARN" : "INFO",
    categoria: "SISTEMA",
    modulo: "CronDiario",
    acao: "execucao_diaria",
    mensagem: `Cron executado: ${resultado.reservasCanceladas} reserva(s), ${resultado.leadsProcessados} lead(s), ${resultado.aniversariantesNotificados} aniversário(s), ${resultado.trialsAlertados} trial(s)${totalErros > 0 ? ` · ${totalErros} erro(s)` : ""}.`,
    detalhes: JSON.stringify(resultado),
    rota: "/api/cron/vencimentos",
  });

  return NextResponse.json({ ok: !erroVencimentos && !erroDiaria, ...resultado });
}
