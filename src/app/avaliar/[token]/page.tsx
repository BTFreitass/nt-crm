import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { FormAvaliarAtendimento } from "@/components/leads/FormAvaliarAtendimento";

export const metadata: Metadata = { title: "Avalie nosso Atendimento" };

export default async function AvaliarAtendimentoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const pesquisa = await prisma.pesquisaAtendimento.findUnique({ where: { token } });
  if (!pesquisa) notFound();

  const [empresa, corretor] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: pesquisa.empresaId }, select: { nome: true } }),
    prisma.usuario.findUnique({ where: { id: pesquisa.corretorId }, select: { nome: true } }),
  ]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-md space-y-5 rounded-2xl border bg-background p-6 shadow-sm">
        <div className="text-center">
          <p className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-primary">
            <Star className="size-3.5" /> {empresa?.nome ?? "Pesquisa de Satisfação"}
          </p>
          <h1 className="mt-1 text-xl font-bold">Como foi seu atendimento?</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Olá <strong>{pesquisa.clienteNome}</strong>! Avalie o atendimento realizado por{" "}
            <strong>{corretor?.nome ?? "nossa equipe"}</strong>:
          </p>
        </div>
        <FormAvaliarAtendimento token={pesquisa.token} notaInicial={pesquisa.nota} />
      </div>
    </div>
  );
}
