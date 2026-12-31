import Link from "next/link";
import { notFound } from "next/navigation";
import type { Perfil } from "@/generated/prisma/enums";
import { exigirContexto } from "@/lib/auth";
import { mascararCpf } from "@/lib/format";
import { PAINEIS } from "@/lib/paineis";
import { dadosNovaReserva } from "@/modules/reservas/reservas.service";
import { podeEscolherCorretor } from "@/modules/reservas/reservas.policy";
import { Card, CardContent } from "@/components/ui/card";
import { AssistenteReserva } from "./AssistenteReserva";

export async function NovaReserva({ perfil, unidadeId, leadId }: { perfil: Perfil; unidadeId?: string; leadId?: string }) {
  const ctx = await exigirContexto(perfil);
  const base = PAINEIS[perfil].rota;
  if (!unidadeId) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm">
          Escolha a unidade no{" "}
          <Link href={`${base}/disponibilidade?situacao=DISPONIVEL`} className="text-primary underline">
            espelho de vendas
          </Link>{" "}
          e clique em “Iniciar reserva”.
        </CardContent>
      </Card>
    );
  }
  const d = await dadosNovaReserva(ctx, unidadeId);
  if (!d) notFound();
  const u = d.unidade;
  return (
    <AssistenteReserva
      perfil={perfil}
      base={base}
      unidade={{
        id: u.id,
        numero: u.numero,
        tipologia: u.tipologia,
        situacao: u.situacao,
        local: `${u.bloco.etapa.empreendimento.nome} · ${u.bloco.etapa.nome} · ${u.bloco.nome}`,
        empreendimentoId: u.bloco.etapa.empreendimentoId,
      }}
      tabela={
        d.tabela && d.valorTabela !== null
          ? {
              nome: d.tabela.nome,
              valor: d.valorTabela,
              descontoMaximo: Number(d.tabela.descontoMaximo),
              series: d.tabela.series.map((s) => ({
                tipo: s.tipo,
                percentual: String(Number(s.percentual)).replace(".", ","),
                parcelas: String(s.parcelas),
                inicioMeses: String(s.inicioMeses),
                intervaloMeses: String(s.intervaloMeses),
              })),
            }
          : null
      }
      leads={d.leads.map((l) => ({
        id: l.id,
        nome: l.pessoa.nome,
        cpf: l.pessoa.cpf ? mascararCpf(l.pessoa.cpf) : null,
        telefone: l.pessoa.telefone,
        pessoaId: l.pessoa.id,
        mesmoEmpreendimento: l.empreendimentoId === u.bloco.etapa.empreendimentoId,
      }))}
      preCadastros={d.preCadastrosAprovados.map((p) => ({ id: p.id, pessoaId: p.pessoaId, descricao: `${p.banco ?? "Banco"} · financiamento ${p.valorFinanciamento ? Number(p.valorFinanciamento).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—"}` }))}
      corretores={podeEscolherCorretor(ctx) ? d.corretores.map((c) => ({ id: c.id, nome: c.nome })) : null}
      leadInicial={leadId}
    />
  );
}
