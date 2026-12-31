import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { mascararCpf } from "@/lib/format";
import { obterDocumentoPorToken } from "@/modules/assinatura/assinatura.service";
import { estiloMarcaWhiteLabel } from "@/lib/cor-marca";
import { MarcaEmpresaPublica } from "@/components/shared/MarcaEmpresaPublica";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TelaAssinarPublica } from "./TelaAssinarPublica";

export const metadata: Metadata = {
  title: "Assinatura Eletrônica · NT CRM",
  robots: { index: false, follow: false },
};

export default async function AssinarPublicoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await obterDocumentoPorToken(token);
  if (!doc) notFound();
  const expirado = Boolean(doc.expiraEm && doc.expiraEm < new Date() && doc.status !== "ASSINADO");
  const cancelado = doc.status === "CANCELADO" || Boolean(doc.revogadoEm);

  return (
    <div className="min-h-screen bg-muted/30" style={estiloMarcaWhiteLabel(doc.empresa.corPrimaria)}>
      <MarcaEmpresaPublica
        nome={doc.empresa.nome}
        logoUrl={doc.empresa.logoUrl}
        corPrimaria={doc.empresa.corPrimaria}
        subtitulo="Assinatura Eletrônica Segura"
        noPrint
      />

      <main className="mx-auto max-w-3xl px-4 py-8">
        <Card>
          <CardHeader className="border-b">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">{doc.empresa.nome}</p>
            <CardTitle className="text-xl">{doc.titulo}</CardTitle>
            <CardDescription>Destinatário: {doc.signatarioNome}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 pt-6">
            <div className="whitespace-pre-wrap rounded-lg border bg-background p-5 text-sm leading-relaxed">
              {doc.conteudoTexto}
            </div>
            <TelaAssinarPublica
              token={doc.token}
              status={cancelado ? "CANCELADO" : expirado ? "EXPIRADO" : doc.status}
              signatarioNome={doc.signatarioNome}
              signatarioCpfMascarado={doc.signatarioCpf ? mascararCpf(doc.signatarioCpf) : null}
              hashSha256={doc.hashSha256}
              assinadoEm={doc.assinadoEm ? doc.assinadoEm.toISOString() : null}
              assinaturaIp={doc.assinaturaIp}
              assinaturaImagem={doc.assinaturaImagem}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
