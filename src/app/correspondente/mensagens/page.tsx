import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { listarContatosChatDireto, listarConversasInbox } from "@/modules/mensagens/mensagens.service";
import { CentralMensagens } from "@/components/mensagens/CentralMensagens";

export const metadata: Metadata = { title: "Central de Mensagens · Correspondente" };

export default async function CorrespondenteMensagensPage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string }>;
}) {
  const ctx = await exigirContexto("CORRESPONDENTE");
  const [{ chat }, conversas, contatosDiretos] = await Promise.all([
    searchParams,
    listarConversasInbox(ctx),
    listarContatosChatDireto(ctx),
  ]);
  return (
    <CentralMensagens
      perfil="CORRESPONDENTE"
      base="/correspondente"
      usuarioId={ctx.usuarioId}
      conversas={conversas}
      contatosDiretos={contatosDiretos}
      chatInicial={chat ?? null}
    />
  );
}
