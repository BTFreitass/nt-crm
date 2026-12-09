import Link from "next/link";
import { notFound } from "next/navigation";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { agoraMs, diaSP } from "@/lib/datas";
import { formatarNumeroInput } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { prisma } from "@/lib/prisma";
import { fichaLead } from "@/modules/leads/leads.service";
import { podeTransferirLead } from "@/modules/leads/leads.policy";
import { listarTemplatesAtivos } from "@/modules/comercial/comercial.service";
import { sugerirImoveisParaLead } from "@/modules/match/match.service";
import { CabecalhoLead } from "./CabecalhoLead";
import { AbasLead } from "./AbasLead";
import { WhatsAppTemplates } from "./WhatsAppTemplates";
import { MatchImoveis } from "./MatchImoveis";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export async function FichaLead({ perfil, id, aba }: { perfil: Perfil; id: string; aba?: string }) {
  const ctx = await exigirContexto(perfil);
  const [f, templates, empresa, pastaExistente] = await Promise.all([
    fichaLead(ctx, id),
    listarTemplatesAtivos(ctx.empresaId),
    prisma.empresa.findUnique({ where: { id: ctx.empresaId }, select: { slug: true } }),
    prisma.preCadastro.findFirst({
      where: { empresaId: ctx.empresaId, leadId: id },
      orderBy: { criadoEm: "desc" },
      select: { id: true },
    }),
  ]);
  if (!f) notFound();
  const { lead, opcoes } = f;
  const base = PAINEIS[perfil].rota;
  const p = lead.pessoa;
  const agora = agoraMs();
  const match = await sugerirImoveisParaLead(ctx, {
    empreendimentoId: lead.empreendimentoId,
    rendaFamiliar: p.rendaFamiliar ? Number(p.rendaFamiliar) : null,
    cidade: p.cidade,
    bairro: p.bairro,
  });

  return (
    <div className="grid gap-4">
      <Link href={`${base}/leads`} className="text-sm text-muted-foreground hover:underline">
        ← Leads
      </Link>
      <CabecalhoLead
        perfil={perfil}
        agora={agora}
        base={base}
        renda={formatarNumeroInput(p.rendaFamiliar)}
        preCadastroId={pastaExistente?.id ?? null}
        podeExcluir={perfil === "GESTOR" || Boolean(ctx.superAdmin)}
        lead={{
          id: lead.id,
          nome: p.nome,
          telefone: p.telefone,
          email: p.email,
          score: lead.score,
          tags: lead.tags,
          situacaoId: lead.situacaoId,
          situacao: { nome: lead.situacao.nome, cor: lead.situacao.cor },
          corretor: lead.corretor?.nome ?? null,
          corretorId: lead.corretorId,
          imobiliaria: lead.imobiliaria?.nomeFantasia ?? null,
          empreendimento: lead.empreendimento?.nome ?? null,
          origem: lead.origem,
          criadoEm: lead.criadoEm.toISOString(),
          vencimentoEm: iso(lead.vencimentoEm),
          motivoPerda: lead.motivoPerda,
        }}
        situacoes={opcoes.situacoes.map((s) => ({ id: s.id, nome: s.nome, cor: s.cor, cancela: s.cancela }))}
        corretores={podeTransferirLead(ctx) ? opcoes.corretores.map((c) => ({ id: c.id, nome: c.nome })) : null}
      />
      <WhatsAppTemplates
        perfil={perfil}
        leadId={lead.id}
        telefone={p.telefone}
        variaveis={{
          nome: p.nome.split(" ")[0],
          empreendimento: lead.empreendimento?.nome ?? "nosso empreendimento",
          corretor: lead.corretor?.nome ?? ctx.nome,
        }}
        templates={templates}
      />
      <MatchImoveis
        empresaSlug={empresa?.slug ?? null}
        nomeLead={p.nome}
        telefone={p.telefone}
        rendaFamiliar={match.rendaFamiliar}
        valorMaximoSugerido={match.valorMaximoSugerido}
        sugestoes={match.sugestoes}
      />
      <AbasLead
        perfil={perfil}
        base={base}
        abaInicial={aba}
        leadId={lead.id}
        hoje={diaSP()}
        agora={agora}
        usuarioId={ctx.usuarioId}
        responsaveis={podeTransferirLead(ctx) ? opcoes.corretores.map((c) => ({ id: c.id, nome: c.nome })) : []}
        empreendimentos={opcoes.empreendimentos}
        dados={{
          tipoPessoa: p.tipoPessoa === "PJ" ? "PJ" : "PF",
          nome: p.nome,
          razaoSocial: p.razaoSocial ?? "",
          telefone: p.telefone ?? "",
          email: p.email ?? "",
          cpf: p.cpf ?? "",
          cnpj: p.cnpj ?? "",
          rg: p.rg ?? "",
          orgaoEmissor: p.orgaoEmissor ?? "",
          nacionalidade: p.nacionalidade ?? "",
          naturalidade: p.naturalidade ?? "",
          nomeMae: p.nomeMae ?? "",
          nomeConjuge: p.nomeConjuge ?? "",
          cpfConjuge: p.cpfConjuge ?? "",
          rendaFamiliar: formatarNumeroInput(p.rendaFamiliar),
          estadoCivil: p.estadoCivil ?? "",
          regimeTrabalho: p.regimeTrabalho ?? "",
          profissao: p.profissao ?? "",
          ocupacao: p.ocupacao ?? "",
          empresaTrabalho: p.empresaTrabalho ?? "",
          dataAdmissao: p.dataAdmissao ? p.dataAdmissao.toISOString().slice(0, 10) : "",
          nascimento: p.nascimento ? p.nascimento.toISOString().slice(0, 10) : "",
          cep: p.cep ?? "",
          endereco: p.endereco ?? "",
          numero: p.numero ?? "",
          complemento: p.complemento ?? "",
          bairro: p.bairro ?? "",
          cidade: p.cidade ?? "",
          uf: p.uf ?? "",
          observacoes: p.observacoes ?? "",
          empreendimentoId: lead.empreendimentoId ?? "",
          origem: lead.origem,
          midia: lead.midia ?? "",
          pdv: lead.pdv ?? "",
          tags: lead.tags.join(", "),
        }}
        interacoes={f.interacoes.map((i) => ({ id: i.id, tipo: i.tipo, texto: i.texto, autor: i.usuario.nome, criadoEm: i.criadoEm.toISOString(), anexoUrl: i.anexoUrl }))}
        tarefas={f.tarefas.map((t) => ({
          id: t.id,
          titulo: t.titulo,
          tipo: t.tipo,
          dataHora: t.dataHora.toISOString(),
          prioridade: t.prioridade,
          concluida: t.concluida,
          responsavel: t.responsavel.nome,
        }))}
        historico={f.historico.map((h) => ({ id: h.id, campo: h.campo, antes: h.antes, depois: h.depois, usuario: h.usuario?.nome ?? "Sistema", criadoEm: h.criadoEm.toISOString() }))}
      />
    </div>
  );
}
