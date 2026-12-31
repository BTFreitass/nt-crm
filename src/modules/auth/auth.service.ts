import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { criptografarSegredo, descriptografarSegredo } from "@/lib/cripto";
import { enviarEmail } from "@/lib/email";
import { ErroNegocio } from "@/lib/result";
import { ehSenhaProibida, exigirSenhaNaoProibida } from "./senhas.regras";
import { gerarCodigosBackup, gerarSegredoTotp, hashCodigoBackup, montarOtpAuthUri, verificarCodigoTotp } from "./totp";

export async function hashSenha(senha: string) {
  return bcrypt.hash(senha, 10);
}

/** Tentativas erradas seguidas antes do bloqueio temporário. */
export const LIMITE_FALHAS_LOGIN = 5;
export const MINUTOS_BLOQUEIO_LOGIN = 15;

/** 3.3: Incremento atômico no banco para que tentativas simultâneas não se sobreponham. */
async function registrarFalhaLogin(usuarioId: string) {
  const atualizado = await prisma.usuario.update({
    where: { id: usuarioId },
    data: { falhasLogin: { increment: 1 } },
    select: { falhasLogin: true },
  });
  if (atualizado.falhasLogin >= LIMITE_FALHAS_LOGIN) {
    await prisma.usuario.updateMany({
      where: { id: usuarioId, falhasLogin: { gte: LIMITE_FALHAS_LOGIN } },
      data: {
        falhasLogin: 0,
        bloqueadoAte: new Date(Date.now() + MINUTOS_BLOQUEIO_LOGIN * 60_000),
      },
    });
  }
}

/** Hash fictício para comparação em tempo constante quando o usuário não existe (evita enumeração por timing). */
const DUMMY_BCRYPT_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8uQ7hM5e8qG2P8m4n9R6xL1vK2sW6S";

/**
 * Valida e-mail/senha (e 2FA quando ativo). Retorna o usuário com perfis, `{ bloqueado }`, `{ senhaPadraoBloqueada }` ou null.
 *
 * O login confere as credenciais duas vezes (loginAction para decidir o próximo passo e o
 * authorize() do Auth.js). Por isso o código de recuperação do 2FA só é consumido quando
 * `consumirCodigoRecuperacao` é true (no authorize), senão a segunda conferência o rejeitaria.
 */
export async function verificarCredenciais(
  email: string,
  senha: string,
  codigoTotp?: string,
  opcoes: { consumirCodigoRecuperacao?: boolean } = {},
) {
  const consumir = opcoes.consumirCodigoRecuperacao ?? true;
  const usuario = await prisma.usuario.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { perfis: true, empresa: { select: { ativa: true } } },
  });
  if (!usuario || !usuario.ativo || !usuario.empresa.ativa) {
    await bcrypt.compare(senha, DUMMY_BCRYPT_HASH);
    return null;
  }
  if (usuario.bloqueadoAte && usuario.bloqueadoAte > new Date()) {
    await bcrypt.compare(senha, DUMMY_BCRYPT_HASH);
    return { bloqueado: true as const, exigeTotp: false as const, senhaPadraoBloqueada: false as const };
  }
  const confere = await bcrypt.compare(senha, usuario.senhaHash);
  if (!confere) {
    await registrarFalhaLogin(usuario.id);
    return null;
  }

  // 3.2: Em produção, recusa login com senha padrão conhecida (sem abrir sessão para troca obrigatória).
  const ehProibida = ehSenhaProibida(senha);
  if (ehProibida && process.env.NODE_ENV === "production") {
    return { bloqueado: false as const, exigeTotp: false as const, senhaPadraoBloqueada: true as const };
  }

  if (usuario.totpAtivo && usuario.totpSecret) {
    const segredoTotp = descriptografarSegredo(usuario.totpSecret);
    if (!segredoTotp) return null;
    const codigo = codigoTotp?.trim() ?? "";
    if (!codigo) {
      return { exigeTotp: true as const, bloqueado: false as const, senhaPadraoBloqueada: false as const };
    }
    const okTotp = verificarCodigoTotp(segredoTotp, codigo);
    if (!okTotp) {
      const h = hashCodigoBackup(codigo);
      if (!usuario.totpBackupHashes.includes(h)) {
        await registrarFalhaLogin(usuario.id);
        return null;
      }
      if (consumir) {
        await prisma.usuario.update({
          where: { id: usuario.id },
          data: { totpBackupHashes: usuario.totpBackupHashes.filter((x) => x !== h) },
        });
      }
    }
  }

  // PERMITIR_SENHA_PADRAO=1 é estritamente ignorado em produção (SEG-01).
  const permitirPadrao = process.env.NODE_ENV !== "production" && process.env.PERMITIR_SENHA_PADRAO === "1";
  const usaSenhaPadrao = ehProibida && !permitirPadrao;
  if (usuario.falhasLogin > 0 || usuario.bloqueadoAte || (usaSenhaPadrao && !usuario.deveTrocarSenha)) {
    await prisma.usuario.update({
      where: { id: usuario.id },
      data: { falhasLogin: 0, bloqueadoAte: null, ...(usaSenhaPadrao ? { deveTrocarSenha: true } : {}) },
    });
  }

  return {
    exigeTotp: false as const,
    bloqueado: false as const,
    senhaPadraoBloqueada: false as const,
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    empresaId: usuario.empresaId,
    imobiliariaId: usuario.imobiliariaId,
    correspondenteId: usuario.correspondenteId,
    superAdmin: usuario.superAdmin,
    versaoSessao: usuario.versaoSessao,
    deveTrocarSenha: usuario.deveTrocarSenha || usaSenhaPadrao,
    perfis: usuario.perfis.map((p) => p.perfil),
  };
}

const escaparHtml = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/**
 * Gera token de recuperação (1h). Por enquanto o "e-mail" é um log no console.
 * Sempre responde igual, exista ou não o e-mail (não revela cadastro).
 */
export async function solicitarRecuperacao(email: string, baseUrl: string) {
  const usuario = await prisma.usuario.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!usuario || !usuario.ativo) return;
  const token = randomBytes(32).toString("hex");
  await prisma.tokenSenha.create({
    data: { usuarioId: usuario.id, tokenHash: hashToken(token), expiraEm: new Date(Date.now() + 3_600_000) },
  });
  const link = `${baseUrl}/redefinir-senha?token=${token}`;
  await enviarEmail({
    para: usuario.email,
    assunto: "Redefinir senha · NT CRM",
    texto: `Olá ${usuario.nome}, use este link (válido por 1 hora) para criar uma nova senha no NT CRM: ${link}`,
    html: `<p>Olá <strong>${escaparHtml(usuario.nome)}</strong>,</p><p>Recebemos uma solicitação para redefinir sua senha no <strong>NT CRM</strong>.</p><p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#e3261c;color:#fff;text-decoration:none;border-radius:6px;">Redefinir minha senha</a></p><p style="font-size:12px;color:#666;">Este link expira em 1 hora. Se você não solicitou, ignore este e-mail.</p>`,
  });
}

export async function redefinirSenha(token: string, novaSenha: string) {
  exigirSenhaNaoProibida(novaSenha);
  const registro = await prisma.tokenSenha.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!registro || registro.usadoEm || registro.expiraEm < new Date()) {
    throw new ErroNegocio("Link inválido ou expirado. Solicite um novo.");
  }
  const senhaHash = await hashSenha(novaSenha);
  await prisma.$transaction([
    prisma.usuario.update({
      where: { id: registro.usuarioId },
      data: {
        senhaHash,
        deveTrocarSenha: false,
        falhasLogin: 0,
        bloqueadoAte: null,
        versaoSessao: { increment: 1 },
      },
    }),
    // Usa este e invalida qualquer outro link de redefinição ainda aberto
    prisma.tokenSenha.updateMany({ where: { usuarioId: registro.usuarioId, usadoEm: null }, data: { usadoEm: new Date() } }),
  ]);
}

export async function dadosDoUsuario(usuarioId: string) {
  return prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: {
      id: true,
      nome: true,
      email: true,
      telefone: true,
      creci: true,
      totpAtivo: true,
      empresa: { select: { nome: true } },
      imobiliaria: { select: { nomeFantasia: true } },
      perfis: { select: { perfil: true } },
    },
  });
}

/** Inicia a configuração do 2FA gerando um novo segredo TOTP (ainda inativo até confirmar). */
export async function iniciarConfiguracaoTotp(usuarioId: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { email: true, totpAtivo: true } });
  if (!usuario) throw new ErroNegocio("Usuário não encontrado.");
  if (usuario.totpAtivo) throw new ErroNegocio("A autenticação em duas etapas já está ativa.");
  const segredo = gerarSegredoTotp();
  await prisma.usuario.update({
    where: { id: usuarioId },
    data: { totpSecret: criptografarSegredo(segredo), totpAtivo: false },
  });
  return { segredo, uri: montarOtpAuthUri(usuario.email, segredo) };
}

/** Confirma o código de 6 dígitos do aplicativo autenticador, ativa o 2FA e gera códigos de recuperação. */
export async function confirmarAtivacaoTotp(usuarioId: string, codigo: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { totpSecret: true } });
  const segredo = descriptografarSegredo(usuario?.totpSecret);
  if (!segredo) throw new ErroNegocio("Inicie a configuração do 2FA primeiro.");
  if (!verificarCodigoTotp(segredo, codigo)) {
    throw new ErroNegocio("Código inválido. Confira o relógio do celular e tente novamente.");
  }
  const { codigos, hashes } = gerarCodigosBackup(8);
  await prisma.usuario.update({
    where: { id: usuarioId },
    data: { totpAtivo: true, totpBackupHashes: hashes },
  });
  return { codigosBackup: codigos };
}

/** Desativa o 2FA mediante confirmação da senha atual. */
export async function desativarTotp(usuarioId: string, senhaAtual: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { senhaHash: true, totpAtivo: true } });
  if (!usuario) throw new ErroNegocio("Usuário não encontrado.");
  if (!usuario.totpAtivo) throw new ErroNegocio("O 2FA não está ativo.");
  const confere = await bcrypt.compare(senhaAtual, usuario.senhaHash);
  if (!confere) throw new ErroNegocio("Senha atual incorreta.");
  await prisma.usuario.update({
    where: { id: usuarioId },
    data: { totpAtivo: false, totpSecret: null, totpBackupHashes: [] },
  });
}
