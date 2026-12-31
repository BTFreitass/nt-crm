import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Processo, TipoEmpresa } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { ErroNegocio } from "@/lib/result";
import { hashSenha } from "@/modules/auth/auth.service";
import { exigirSenhaNaoProibida } from "@/modules/auth/senhas.regras";
import { MODELO_CONTRATO_PADRAO, PADROES } from "@/modules/workflow/padroes";
import { notificarLideranca } from "@/modules/notificacoes/notificacoes.service";
import { obterDefinicaoPlano } from "./planos.regras";

export const onboardingSchema = z.object({
  nomeEmpresa: z.string().trim().min(2, "Informe o nome da empresa."),
  tipoEmpresa: z.enum(["IMOBILIARIA", "INCORPORADORA", "CORRESPONDENTE"]).default("IMOBILIARIA"),
  plano: z.enum(["teste", "starter", "profissional", "ilimitado"]).default("teste"),
  nomeGestor: z.string().trim().min(2, "Informe seu nome completo."),
  email: z.string().trim().email("Informe um e-mail válido."),
  telefone: z.string().trim().optional(),
  senha: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
  codigoIndicacao: z.string().trim().max(40).optional(),
  aceiteTermos: z.literal(true, { error: "Você precisa aceitar os Termos de Uso e a Política de Privacidade (LGPD)." }),
});

function gerarSlugBase(nome: string): string {
  const limpo = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return limpo || "empresa";
}

/**
 * Onboarding self-service: cria nova Empresa (tenant), primeiro usuário GESTOR,
 * todas as situações padrão de workflow, modelo de contrato e integrações iniciais.
 */
export async function cadastrarNovaEmpresa(dados: unknown) {
  const d = onboardingSchema.parse(dados);
  exigirSenhaNaoProibida(d.senha);
  const email = d.email.toLowerCase();

  const existente = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });
  if (existente) {
    throw new ErroNegocio("Já existe uma conta cadastrada com este e-mail.");
  }

  const baseSlug = gerarSlugBase(d.nomeEmpresa);
  const slugExistente = await prisma.empresa.findUnique({ where: { slug: baseSlug }, select: { id: true } });
  const slug = slugExistente ? `${baseSlug}-${randomBytes(2).toString("hex")}` : baseSlug;

  const empresaIndicadora = d.codigoIndicacao
    ? await prisma.empresa.findFirst({
        where: { codigoIndicacao: { equals: d.codigoIndicacao, mode: "insensitive" }, ativa: true },
        select: { id: true, nome: true },
      })
    : null;
  const prefixoCodigo = slug.slice(0, 12).toUpperCase();
  let novoCodigoIndicacao = `${prefixoCodigo}-${randomBytes(2).toString("hex").toUpperCase()}`;
  const codigoEmUso = await prisma.empresa.findUnique({ where: { codigoIndicacao: novoCodigoIndicacao }, select: { id: true } });
  if (codigoEmUso) novoCodigoIndicacao = `${prefixoCodigo}-${randomBytes(3).toString("hex").toUpperCase()}`;

  const plano = obterDefinicaoPlano(d.plano);
  const senhaHash = await hashSenha(d.senha);
  const trialAte = new Date(Date.now() + 14 * 86_400_000);
  const telefoneDigitos = d.telefone ? d.telefone.replace(/\D/g, "") || null : null;

  return prisma.$transaction(async (tx) => {
    const empresa = await tx.empresa.create({
      data: {
        nome: d.nomeEmpresa,
        slug,
        tipo: d.tipoEmpresa as TipoEmpresa,
        plano: plano.codigo,
        statusAssinatura: "TRIAL",
        trialAte,
        limiteUsuarios: plano.limiteUsuarios,
        limiteLeads: plano.limiteLeads,
        limiteEmpreendimentos: plano.limiteEmpreendimentos,
        valorMensal: plano.valorMensal,
        aceiteTermosEm: new Date(),
        versaoTermos: "2026.1",
        codigoIndicacao: novoCodigoIndicacao,
        indicadaPorEmpresaId: empresaIndicadora?.id ?? null,
      },
    });

    const usuario = await tx.usuario.create({
      data: {
        empresaId: empresa.id,
        nome: d.nomeGestor,
        email,
        senhaHash,
        telefone: telefoneDigitos,
        perfis: { create: { perfil: "GESTOR" } },
      },
    });

    // Cria todas as situações padrão de workflow da empresa
    for (const [processo, lista] of Object.entries(PADROES) as [Processo, (typeof PADROES)[keyof typeof PADROES]][]) {
      for (const [ordem, s] of lista.entries()) {
        await tx.workflowSituacao.create({
          data: {
            empresaId: empresa.id,
            processo,
            nome: s.nome,
            cor: s.cor,
            ordem,
            prazoHoras: s.prazoHoras ?? null,
            finaliza: s.finaliza ?? false,
            cancela: s.cancela ?? false,
            camposObrigatorios: s.campos ?? [],
            documentosObrigatorios: s.documentos ?? [],
            perfisPermitidos: s.perfis ?? [],
          },
        });
      }
    }

    await tx.modeloContrato.create({
      data: {
        empresaId: empresa.id,
        nome: "Instrumento Particular de Compra e Venda (padrão)",
        conteudo: MODELO_CONTRATO_PADRAO,
      },
    });

    await tx.integracaoConfig.createMany({
      data: [
        { empresaId: empresa.id, tipo: "WHATSAPP", provedor: "SIMULACAO", ativa: true, modoSimulacao: true, config: {} },
        { empresaId: empresa.id, tipo: "ASSINATURA_ELETRONICA", provedor: "SIMULACAO", ativa: true, modoSimulacao: true, config: {} },
      ],
    });

    await tx.historico.create({
      data: {
        empresaId: empresa.id,
        entidade: "Empresa",
        entidadeId: empresa.id,
        campo: "onboarding",
        depois: `${empresa.nome} (${plano.nome})`,
        usuarioId: usuario.id,
      },
    });

    if (empresaIndicadora) {
      await tx.historico.create({
        data: {
          empresaId: empresa.id,
          entidade: "Empresa",
          entidadeId: empresa.id,
          campo: "indicadaPor",
          depois: empresaIndicadora.nome,
          usuarioId: usuario.id,
        },
      });
      await notificarLideranca(tx, {
        empresaId: empresaIndicadora.id,
        titulo: "🎁 Nova imobiliária indicada!",
        texto: `${empresa.nome} criou conta usando seu link de indicação. Assim que a 1ª fatura for paga, você receberá R$ 100,00 em créditos!`,
        linkGestor: "/gestor/indicacoes",
      });
    }

    return { empresaId: empresa.id, usuarioId: usuario.id, email };
  });
}
