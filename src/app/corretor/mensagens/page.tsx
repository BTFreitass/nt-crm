import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth";
import { listarContatosChatDireto, listarConversasInbox } from "@/modules/mensagens/mensagens.service";
import { CentralMensagens } from "@/components/mensagens/CentralMensagens";

export const metadata: Metadata = { title: "Central de Mensagens · Corretor" };

export default async function CorretorMensagensPage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string }>;
}) {
  const ctx = await exigirContexto("CORRETOR");
  const [{ chat }, conversas, contatosDiretos] = await Promise.all([
    searchParams,
    listarConversasInbox(ctx),
    listarContatosChatDireto(ctx),
  ]);
  return (
    <CentralMensagens
      perfil="CORRETOR"
      base="/corretor"
      usuarioId={ctx.usuarioId}
      conversas={conversas}
      contatosDiretos={contatosDiretos}
      chatInicial={chat ?? null}
    />
  );
}
