import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { urlBanco } from "@/lib/db-url";

function criarCliente() {
  const adapter = new PrismaPg({
    connectionString: urlBanco("app"),
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter });
}

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Instância única do Prisma (reaproveitada entre requisições warm em produção e dev). */
export const prisma = globalParaPrisma.prisma ?? criarCliente();
globalParaPrisma.prisma = prisma;

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
