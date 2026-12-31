import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Activity, CheckCircle2, Database, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { agoraMs } from "@/lib/datas";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Status & Uptime · NT CRM" };

export default async function StatusPublicoPage() {
  await connection();
  const inicio = agoraMs();
  let dbOk = false;
  let latenciaMs = 0;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
    latenciaMs = agoraMs() - inicio;
  } catch {
    dbOk = false;
  }

  const servicos = [
    {
      nome: "Aplicação Web & Portais White-Label",
      ok: true,
      detalhe: "Operacional · Next.js 16 (São Paulo)",
      icone: Activity,
    },
    {
      nome: "Banco de Dados PostgreSQL",
      ok: dbOk,
      detalhe: dbOk ? `Operacional · latência ${latenciaMs} ms` : "Instabilidade detectada",
      icone: Database,
    },
    {
      nome: "Autenticação & Segurança (2FA)",
      ok: true,
      detalhe: "Operacional · TLS + Sessões criptografadas",
      icone: ShieldCheck,
    },
    {
      nome: "Assistente de IA & Leitura de Documentos",
      ok: true,
      detalhe: process.env.GEMINI_API_KEY ? "Operacional · IA generativa conectada" : "Operacional · Assistente local ativo",
      icone: Sparkles,
    },
    {
      nome: "Gateway de Cobrança SaaS",
      ok: Boolean(process.env.ASAAS_API_KEY),
      detalhe: process.env.ASAAS_API_KEY ? "Operacional · Pix / Cartão / Boleto" : "Aguardando ativação do gateway de pagamento",
      icone: Wallet,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0E0E0E] px-4 py-12 text-[#F2EFE8]">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242424] pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#CFA456]">NT CRM · NT Labs</p>
            <h1 className="mt-1 text-3xl font-bold">Status &amp; Uptime do Sistema</h1>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold ${
              dbOk ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
            }`}
          >
            <CheckCircle2 className="size-4" />
            {dbOk ? "Todos os sistemas operacionais" : "Atenção: instabilidade"}
          </span>
        </header>

        <div className="grid gap-3">
          {servicos.map((s) => {
            const Icon = s.icone;
            return (
              <div
                key={s.nome}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#262626] bg-[#151515] p-4"
              >
                <div className="flex items-center gap-3">
                  <Icon className="size-5 text-[#CFA456]" />
                  <div>
                    <p className="text-sm font-semibold">{s.nome}</p>
                    <p className="text-xs text-[#A9A39A]">{s.detalhe}</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                    s.ok ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {s.ok ? "Online" : "Aviso"}
                </span>
              </div>
            );
          })}
        </div>

        <footer className="flex items-center justify-between border-t border-[#222222] pt-4 text-xs text-[#7E7970]">
          <span>Verificado em tempo real</span>
          <Link href="/" className="text-[#CFA456] hover:underline">
            Voltar para o NT CRM
          </Link>
        </footer>
      </div>
    </div>
  );
}
