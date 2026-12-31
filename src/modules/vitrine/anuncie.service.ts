import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const anuncieImovelSchema = z.object({
  titulo: z.string().min(4, "Informe um título para o imóvel (ex.: Apartamento 2 quartos no Jardins)"),
  tipo: z.string().min(2, "Selecione o tipo do imóvel"),
  finalidade: z.enum(["VENDA", "LOCACAO", "AMBOS"]),
  valorVenda: z.coerce.number().min(0).optional(),
  valorLocacao: z.coerce.number().min(0).optional(),
  areaUtil: z.coerce.number().min(0).optional(),
  quartos: z.coerce.number().int().min(0).max(20).default(0),
  banheiros: z.coerce.number().int().min(1).max(20).default(1),
  vagas: z.coerce.number().int().min(0).max(20).default(0),
  bairro: z.string().min(2, "Informe o bairro"),
  cidade: z.string().min(2, "Informe a cidade"),
  uf: z.string().length(2, "Informe a UF com 2 letras"),
  descricao: z.string().max(1500).optional(),
  proprietarioNome: z.string().min(2, "Informe seu nome"),
  proprietarioTelefone: z.string().min(8, "Informe seu WhatsApp / telefone"),
});

export async function obterEmpresaAnuncie(slug: string) {
  return prisma.empresa.findFirst({
    where: { slug, ativa: true },
    select: { id: true, nome: true, slug: true, logoUrl: true, corPrimaria: true },
  });
}

export async function cadastrarImovelProprietario(slug: string, raw: z.input<typeof anuncieImovelSchema>) {
  const empresa = await obterEmpresaAnuncie(slug);
  if (!empresa) return { ok: false as const, erro: "Imobiliária não encontrada." };

  const parsed = anuncieImovelSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, erro: parsed.error.issues[0]?.message ?? "Preencha os campos obrigatórios." };
  }

  const d = parsed.data;
  if ((d.finalidade === "VENDA" || d.finalidade === "AMBOS") && (!d.valorVenda || d.valorVenda <= 0)) {
    return { ok: false as const, erro: "Informe o valor de venda desejado." };
  }
  if ((d.finalidade === "LOCACAO" || d.finalidade === "AMBOS") && (!d.valorLocacao || d.valorLocacao <= 0)) {
    return { ok: false as const, erro: "Informe o valor de locação desejado." };
  }

  const sufixo = String(Date.now()).slice(-5);
  const codigo = `CAP-${sufixo}`;

  const imovel = await prisma.imovelAvulso.create({
    data: {
      empresaId: empresa.id,
      codigo,
      titulo: d.titulo.trim(),
      tipo: d.tipo,
      finalidade: d.finalidade,
      // Entra como INATIVO (aguardando revisão/aprovação do gestor) e não vai direto pro XML
      status: "INATIVO",
      publicarPortais: false,
      valorVenda: d.valorVenda && d.valorVenda > 0 ? d.valorVenda : null,
      valorLocacao: d.valorLocacao && d.valorLocacao > 0 ? d.valorLocacao : null,
      areaUtil: d.areaUtil && d.areaUtil > 0 ? d.areaUtil : null,
      quartos: d.quartos,
      banheiros: d.banheiros,
      vagas: d.vagas,
      bairro: d.bairro.trim(),
      cidade: d.cidade.trim(),
      uf: d.uf.toUpperCase(),
      descricao: d.descricao?.trim() || "Captado pela página pública Anuncie seu Imóvel.",
      proprietarioNome: d.proprietarioNome.trim(),
      proprietarioTelefone: d.proprietarioTelefone.trim(),
    },
    select: { id: true, codigo: true },
  });

  // Notifica gestores ativos da empresa sobre a nova captação
  const gestores = await prisma.usuario.findMany({
    where: {
      empresaId: empresa.id,
      ativo: true,
      perfis: { some: { perfil: "GESTOR" } },
    },
    select: { id: true },
  });

  if (gestores.length > 0) {
    await prisma.notificacao.createMany({
      data: gestores.map((g) => ({
        empresaId: empresa.id,
        usuarioId: g.id,
        titulo: `Nova captação de proprietário (${imovel.codigo})`,
        texto: `${d.proprietarioNome} enviou "${d.titulo}" (${d.bairro}, ${d.cidade}/${d.uf.toUpperCase()}) para avaliação.`,
        link: "/gestor/imoveis",
      })),
    });
  }

  return { ok: true as const, codigo: imovel.codigo };
}
