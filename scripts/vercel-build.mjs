import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/**
 * Define a ordem segura dos passos do build na Vercel (Etapa 1.1 e 1.2):
 * - Em produção (`VERCEL_ENV === "production"`): gera o cliente Prisma, valida e compila o
 *   Next.js e só aplica `prisma migrate deploy` se o build passar.
 * - Em Preview / desenvolvimento / local: nunca executa `prisma migrate deploy`.
 */
export function planejarPassosVercelBuild(vercelEnv) {
  const passos = [
    { nome: "prisma generate", cmd: "npx", args: ["prisma", "generate"] },
    { nome: "next build", cmd: "npx", args: ["next", "build"] },
  ];
  if (vercelEnv === "production") {
    passos.push({ nome: "prisma migrate deploy", cmd: "npx", args: ["prisma", "migrate", "deploy"] });
  }
  return passos;
}

/**
 * Executa os passos planejados em sequência, interrompendo imediatamente caso algum falhe.
 */
export function executarVercelBuild(vercelEnv, executarComando) {
  const passos = planejarPassosVercelBuild(vercelEnv);
  const executados = [];

  for (const passo of passos) {
    const status = executarComando(passo);
    executados.push(passo.nome);
    if (status !== 0) {
      return { ok: false, codigoSaida: status, passoFalhou: passo.nome, executados };
    }
  }

  return { ok: true, codigoSaida: 0, passoFalhou: null, executados };
}

function executarNoShell(passo) {
  console.log(`\n[vercel-build] Executando: ${passo.nome}`);
  const resultado =
    process.platform === "win32"
      ? spawnSync("cmd.exe", ["/d", "/s", "/c", `${passo.cmd} ${passo.args.join(" ")}`], {
          stdio: "inherit",
          env: process.env,
        })
      : spawnSync(passo.cmd, passo.args, {
          stdio: "inherit",
          env: process.env,
        });
  return resultado.status ?? 1;
}

const ehExecucaoDireta =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (ehExecucaoDireta) {
  const vercelEnv = process.env.VERCEL_ENV;
  console.log(`[vercel-build] VERCEL_ENV=${vercelEnv ?? "(não definido)"}`);
  if (vercelEnv !== "production") {
    console.log("[vercel-build] Ambiente não é production: prisma migrate deploy será pulado.");
  }
  const resultado = executarVercelBuild(vercelEnv, executarNoShell);
  if (!resultado.ok) {
    console.error(`[vercel-build] Falha em "${resultado.passoFalhou}" (código ${resultado.codigoSaida}).`);
    process.exit(resultado.codigoSaida || 1);
  }
  console.log(`[vercel-build] Concluído com sucesso (${resultado.executados.join(" -> ")}).`);
}
