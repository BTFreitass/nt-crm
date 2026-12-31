import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CHECKLIST_CREDITO, CHECKLIST_CREDITO_PJ, obterEnvioPorToken } from "@/modules/documentos/envio-publico.service";
import { Logo } from "@/components/shared/Logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormEnvioPublico } from "./FormEnvioPublico";

export const metadata: Metadata = {
  title: "Envio de Documentos · NT CRM",
  robots: { index: false, follow: false },
};

export default async function EnviarDocumentosPublicoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const info = await obterEnvioPorToken(token);
  if (!info) notFound();

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-[#0b0c10] text-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Logo compacto />
            <div>
              <p className="font-bold leading-tight">{info.empresa.nome}</p>
              <p className="text-[11px] text-zinc-400">Envio seguro de documentos para análise de crédito</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Olá, {info.preCadastro.pessoa.nome.split(" ")[0]}!</CardTitle>
            <CardDescription>
              Envie seus documentos do pré-cadastro de <strong>{info.preCadastro.empreendimento.nome}</strong> diretamente pelo celular.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormEnvioPublico
              token={info.token}
              checklistPF={CHECKLIST_CREDITO}
              checklistPJ={CHECKLIST_CREDITO_PJ}
              tipoInicial={info.preCadastro.pessoa.tipoPessoa === "PJ" ? "PJ" : "PF"}
              enviados={info.documentos.map((d) => ({
                id: d.id,
                tipo: d.tipo,
                categoriaPessoa: d.categoriaPessoa,
                nomeArquivo: d.nomeArquivo,
                status: d.status,
              }))}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
