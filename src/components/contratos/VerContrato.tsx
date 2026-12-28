import Link from "next/link";
import { notFound } from "next/navigation";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { PAINEIS } from "@/lib/paineis";
import { obterContrato } from "@/modules/contratos/contratos.service";
import { textoParaHtml } from "@/modules/contratos/contratos.render";
import { BotaoImprimir } from "@/components/shared/BotaoImprimir";
import { Badge } from "@/components/ui/badge";
import { STATUS_CONTRATO } from "@/components/reservas/ContratosReserva";
import { StatusContrato } from "./StatusContrato";

export async function VerContrato({ perfil, id }: { perfil: Perfil; id: string }) {
  const ctx = await exigirContexto(perfil);
  const c = await obterContrato(ctx, id);
  if (!c) notFound();
  const base = PAINEIS[perfil].rota;
  return (
    <div className="grid gap-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link href={`${base}/reservas/${c.reserva.id}`} className="text-sm text-muted-foreground hover:underline">
          ← Reserva da unidade {c.reserva.unidade.numero}
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{STATUS_CONTRATO[c.status]}</Badge>
          <StatusContrato perfil={perfil} id={c.id} status={c.status} />
          <BotaoImprimir />
        </div>
      </div>
      {/* Conteúdo gerado a partir do modelo; textoParaHtml escapa o texto antes de formatar. */}
      <article
        className="documento-abnt contrato mx-auto w-full max-w-3xl rounded-lg border bg-white p-10 text-[15px] leading-relaxed text-zinc-900 shadow-sm print:border-0 print:p-0 print:shadow-none [&_h1]:mb-4 [&_h1]:text-center [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3"
        dangerouslySetInnerHTML={{ __html: textoParaHtml(c.conteudo) }}
      />
    </div>
  );
}
