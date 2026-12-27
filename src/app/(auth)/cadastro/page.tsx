import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { FormCadastroEmpresa } from "./FormCadastroEmpresa";

export const metadata: Metadata = { title: "Criar conta · NT CRM" };

export default async function CadastroPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const codigo = ref?.trim().toUpperCase().slice(0, 40) || undefined;
  const indicadora = codigo
    ? await prisma.empresa.findFirst({
        where: { codigoIndicacao: { equals: codigo, mode: "insensitive" }, ativa: true },
        select: { nome: true, codigoIndicacao: true },
      })
    : null;
  return (
    <FormCadastroEmpresa
      codigoIndicacaoInicial={indicadora?.codigoIndicacao ?? codigo}
      nomeIndicadora={indicadora?.nome ?? null}
    />
  );
}
