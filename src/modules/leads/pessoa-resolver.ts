import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma, type Tx } from "@/lib/prisma";

/**
 * Resolve uma `Pessoa` existente compatível na empresa sem jamais misturar CPFs/CNPJs distintos (FUN-08).
 * - Prioriza match exato por CPF/CNPJ.
 * - Se buscar por telefone/e-mail, ignora qualquer candidato cujo CPF/CNPJ conflite com o informado.
 */
export async function resolverPessoaCompativel(
  tx: Tx | typeof prisma,
  empresaId: string,
  d: { cpf?: string | null; cnpj?: string | null; telefone?: string | null; email?: string | null },
) {
  const cpf = d.cpf?.replace(/\D/g, "") || null;
  const cnpj = d.cnpj?.replace(/\D/g, "") || null;
  const telefone = d.telefone?.replace(/\D/g, "") || null;
  const email = d.email?.trim() || null;

  if (cpf || cnpj) {
    const ouDoc: Prisma.PessoaWhereInput[] = [];
    if (cpf) ouDoc.push({ cpf });
    if (cnpj) ouDoc.push({ cnpj });
    const porDoc = await tx.pessoa.findFirst({ where: { empresaId, OR: ouDoc }, orderBy: { criadoEm: "asc" } });
    if (porDoc) return { pessoa: porDoc, porDocumento: true as const };
  }

  const ouContato: Prisma.PessoaWhereInput[] = [];
  if (telefone) ouContato.push({ telefone });
  if (email) ouContato.push({ email: { equals: email, mode: "insensitive" } });
  if (!ouContato.length) return { pessoa: null, porDocumento: false as const };

  const candidatos = await tx.pessoa.findMany({
    where: { empresaId, OR: ouContato },
    orderBy: { criadoEm: "asc" },
    take: 10,
  });

  for (const cand of candidatos) {
    // FUN-08: se CPF/CNPJ informado difere do cadastrado, são pessoas diferentes (ex.: cônjuge)
    if (cpf && cand.cpf && cand.cpf !== cpf) continue;
    if (cnpj && cand.cnpj && cand.cnpj !== cnpj) continue;
    return { pessoa: cand, porDocumento: false as const };
  }

  return { pessoa: null, porDocumento: false as const };
}
