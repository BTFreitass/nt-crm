import type { Metadata } from "next";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { voltar, senhaAlterada } = await searchParams;
  return (
    <FormLogin
      voltar={typeof voltar === "string" ? voltar : undefined}
      senhaAlterada={senhaAlterada === "1"}
    />
  );
}
