import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileSignature, ShieldCheck } from "lucide-react";
import { mascararCpf } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { FormAssinarCredito } from "@/components/precadastros/FormAssinarCredito";

export const metadata: Metadata = {
  title: "Autorização de Consulta de Crédito & LGPD",
  robots: { index: false, follow: false },
};

export default async function AssinarCreditoPublicoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const doc = await prisma.assinaturaDocumento.findUnique({
    where: { token },
    include: { empresa: { select: { nome: true } } },
  });
  if (!doc) notFound();
  const expirado = Boolean(doc.expiraEm && doc.expiraEm < new Date() && doc.status !== "ASSINADO");
  const cancelado = doc.status === "CANCELADO" || Boolean(doc.revogadoEm);
  const cpfMascarado = doc.signatarioCpf ? mascararCpf(doc.signatarioCpf) : null;
  // Oculta CPF completo caso exista no texto legado do termo (SEG-16)
  const conteudoSeguro = doc.signatarioCpf
    ? doc.conteudoTexto.replaceAll(doc.signatarioCpf, cpfMascarado ?? "***.***.***-**")
    : doc.conteudoTexto;

  return (
    <div className="min-h-screen bg-muted/30 px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6 rounded-2xl border bg-background p-6 shadow-sm sm:p-8">
        <header className="space-y-1 border-b pb-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <FileSignature className="size-3.5" /> {doc.empresa.nome}
          </p>
          <h1 className="text-xl font-bold">{doc.titulo}</h1>
          <p className="text-xs text-muted-foreground">
            Signatário: <strong>{doc.signatarioNome}</strong>
            {cpfMascarado ? ` · CPF ${cpfMascarado}` : ""}
          </p>
        </header>

        <div className="whitespace-pre-wrap rounded-xl border bg-muted/20 p-4 text-xs leading-relaxed text-foreground">
          {conteudoSeguro}
        </div>

        <FormAssinarCredito
          token={doc.token}
          statusInicial={cancelado ? "CANCELADO" : expirado ? "EXPIRADO" : doc.status}
          exigeCpf={Boolean(doc.signatarioCpf)}
          assinaturaInicial={doc.assinaturaImagem}
          assinadoEmInicial={doc.assinadoEm?.toISOString() ?? null}
          ipInicial={doc.assinaturaIp}
        />

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3.5" /> Integridade SHA-256: <code className="font-mono">{doc.hashSha256.slice(0, 16)}…</code>
          </span>
          <span>NT CRM · Assinatura Eletrônica</span>
        </footer>
      </div>
    </div>
  );
}
