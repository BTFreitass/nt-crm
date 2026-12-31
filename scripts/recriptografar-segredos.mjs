#!/usr/bin/env node
/**
 * Script manual de migração de criptografia de segredos em repouso (Etapa 3.4).
 *
 * Uso:
 *   node scripts/recriptografar-segredos.mjs            # Modo simulação (dry-run): apenas lista o que seria recriptografado
 *   node scripts/recriptografar-segredos.mjs --aplicar  # Aplica a recriptografia usando APP_ENCRYPTION_KEY
 *
 * Requer APP_ENCRYPTION_KEY definida no ambiente (e AUTH_SECRET / NEXTAUTH_SECRET se houver
 * segredos antigos cifrados com a chave anterior). Nunca apaga nem invalida 2FA de nenhum usuário.
 */
import "dotenv/config";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import pg from "pg";

const PREFIXO = "enc:v1:";
const aplicar = process.argv.includes("--aplicar");

function derivarChaves() {
  const principalBruta = process.env.APP_ENCRYPTION_KEY?.trim();
  if (!principalBruta) {
    throw new Error("Defina APP_ENCRYPTION_KEY antes de executar este script.");
  }
  const principal = createHash("sha256").update(principalBruta).digest();
  const fallbacks = [process.env.AUTH_SECRET?.trim(), process.env.NEXTAUTH_SECRET?.trim()]
    .filter((v) => Boolean(v) && v !== principalBruta)
    .map((v) => createHash("sha256").update(v).digest());
  return { principal, todas: [principal, ...fallbacks] };
}

function tentarDescriptografar(valor, chave) {
  const partes = valor.slice(PREFIXO.length).split(":");
  if (partes.length !== 3) return null;
  try {
    const [ivHex, tagHex, encHex] = partes;
    const decipher = createDecipheriv("aes-256-gcm", chave, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

function cifrar(textoClaro, chave) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chave, iv);
  const enc = Buffer.concat([cipher.update(textoClaro, "utf8"), cipher.final()]);
  return `${PREFIXO}${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${enc.toString("hex")}`;
}

function analisarValor(valor, chaves) {
  if (typeof valor !== "string" || !valor) return { acao: "ignorar" };
  if (!valor.startsWith(PREFIXO)) {
    return { acao: "recriptografar", motivo: "texto_claro", textoClaro: valor };
  }
  if (tentarDescriptografar(valor, chaves.principal) !== null) {
    return { acao: "ok_principal" };
  }
  for (const ch of chaves.todas.slice(1)) {
    const dec = tentarDescriptografar(valor, ch);
    if (dec !== null) {
      return { acao: "recriptografar", motivo: "chave_anterior", textoClaro: dec };
    }
  }
  return { acao: "ilegivel" };
}

async function main() {
  const chaves = derivarChaves();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada.");

  const client = new pg.Client({ connectionString: url });
  await client.connect();

  const resumo = {
    modo: aplicar ? "APLICAR" : "SIMULACAO",
    totp: { ok: 0, textoClaro: 0, chaveAnterior: 0, ilegivel: 0, atualizados: 0 },
    integracoes: { ok: 0, textoClaro: 0, chaveAnterior: 0, ilegivel: 0, atualizados: 0 },
  };

  try {
    const { rows: usuarios } = await client.query(
      'SELECT "id", "totpSecret" FROM "Usuario" WHERE "totpSecret" IS NOT NULL',
    );
    for (const u of usuarios) {
      const r = analisarValor(u.totpSecret, chaves);
      if (r.acao === "ok_principal") resumo.totp.ok++;
      else if (r.acao === "ilegivel") resumo.totp.ilegivel++;
      else if (r.acao === "recriptografar") {
        if (r.motivo === "texto_claro") resumo.totp.textoClaro++;
        else resumo.totp.chaveAnterior++;
        if (aplicar) {
          await client.query('UPDATE "Usuario" SET "totpSecret" = $1 WHERE "id" = $2', [
            cifrar(r.textoClaro, chaves.principal),
            u.id,
          ]);
          resumo.totp.atualizados++;
        }
      }
    }

    const { rows: integracoes } = await client.query('SELECT "id", "config" FROM "IntegracaoConfig"');
    const camposSegredo = ["apiToken", "apiKey", "token"];
    for (const ic of integracoes) {
      const cfg = ic.config && typeof ic.config === "object" && !Array.isArray(ic.config) ? { ...ic.config } : null;
      if (!cfg) continue;
      let mudou = false;
      for (const campo of camposSegredo) {
        const val = cfg[campo];
        if (typeof val !== "string" || !val) continue;
        const r = analisarValor(val, chaves);
        if (r.acao === "ok_principal") resumo.integracoes.ok++;
        else if (r.acao === "ilegivel") resumo.integracoes.ilegivel++;
        else if (r.acao === "recriptografar") {
          if (r.motivo === "texto_claro") resumo.integracoes.textoClaro++;
          else resumo.integracoes.chaveAnterior++;
          cfg[campo] = cifrar(r.textoClaro, chaves.principal);
          mudou = true;
        }
      }
      if (mudou && aplicar) {
        await client.query('UPDATE "IntegracaoConfig" SET "config" = $1::jsonb WHERE "id" = $2', [
          JSON.stringify(cfg),
          ic.id,
        ]);
        resumo.integracoes.atualizados++;
      }
    }

    console.log(JSON.stringify(resumo, null, 2));
    if (!aplicar) {
      console.log("Modo simulação concluído. Nenhuma alteração foi gravada. Use --aplicar para recriptografar.");
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[recriptografar-segredos]", err instanceof Error ? err.message : err);
  process.exit(1);
});
