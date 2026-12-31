"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { formatarCnpj, formatarCpf, formatarDataSemHora, formatarMoeda, formatarTelefone } from "@/lib/format";
import type { DependenteDados } from "@/modules/leads/leads.schema";
import { Button } from "@/components/ui/button";

export type DadosResumoCliente = {
  tipoPessoa: string;
  nome: string;
  razaoSocial?: string | null;
  cpf?: string | null;
  cnpj?: string | null;
  rg?: string | null;
  orgaoEmissor?: string | null;
  nascimento?: string | null;
  estadoCivil?: string | null;
  nacionalidade?: string | null;
  naturalidade?: string | null;
  nomeMae?: string | null;
  nomeConjuge?: string | null;
  cpfConjuge?: string | null;
  regimeTrabalho?: string | null;
  profissao?: string | null;
  ocupacao?: string | null;
  empresaTrabalho?: string | null;
  dataAdmissao?: string | null;
  tem3AnosCarteira?: string | null;
  possuiDependentes?: string | null;
  dependentes?: DependenteDados[];
  rendaFamiliar?: number | null;
  rendaComprovada?: number | null;
  telefone?: string | null;
  email?: string | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  observacoes?: string | null;
  empreendimento?: string | null;
  corretor?: string | null;
};

function montarTextoFicha(c: DadosResumoCliente): string {
  const linhas: string[] = [];
  const add = (rotulo: string, valor?: string | null) => {
    if (valor && valor.trim()) linhas.push(`${rotulo}: ${valor.trim()}`);
  };

  linhas.push(`*FICHA DO CLIENTE (${c.tipoPessoa === "PJ" ? "PJ" : "PF"})*`);
  add("Nome completo", c.nome);
  if (c.tipoPessoa === "PJ") {
    add("Razão Social", c.razaoSocial);
    add("CNPJ", c.cnpj ? formatarCnpj(c.cnpj) : null);
  }
  add("CPF", c.cpf ? formatarCpf(c.cpf) : null);
  add("RG", c.rg ? `${c.rg}${c.orgaoEmissor ? ` (${c.orgaoEmissor})` : ""}` : null);
  add("Data de nascimento", c.nascimento ? formatarDataSemHora(c.nascimento) : null);
  add("Estado civil", c.estadoCivil);
  add("Nome da mãe", c.nomeMae);
  add("Naturalidade", c.naturalidade);
  add("Nacionalidade", c.nacionalidade);
  add("Cônjuge", c.nomeConjuge ? `${c.nomeConjuge}${c.cpfConjuge ? ` · CPF ${formatarCpf(c.cpfConjuge)}` : ""}` : null);
  add("Regime de trabalho", c.regimeTrabalho);
  add("Profissão", c.profissao);
  add("Ocupação / Atividade", c.ocupacao);
  add("Empresa onde trabalha", c.empresaTrabalho);
  add("Data de admissão", c.dataAdmissao ? formatarDataSemHora(c.dataAdmissao) : null);
  add("Tem 3 anos de carteira assinada?", c.tem3AnosCarteira);
  add("Renda familiar", c.rendaFamiliar ? formatarMoeda(c.rendaFamiliar) : null);
  if (c.rendaComprovada && c.rendaComprovada !== c.rendaFamiliar) {
    add("Renda comprovada", formatarMoeda(c.rendaComprovada));
  }
  add("Possui dependente(s)?", c.possuiDependentes);
  if (c.possuiDependentes === "Sim" && c.dependentes && c.dependentes.length > 0) {
    c.dependentes.forEach((d, idx) => {
      const partes = [
        d.nome,
        d.parentesco,
        d.nascimento ? `nasc. ${formatarDataSemHora(d.nascimento)}` : null,
        d.cpf ? `CPF ${formatarCpf(d.cpf)}` : null,
      ].filter(Boolean);
      if (partes.length > 0) linhas.push(`  • Dependente ${idx + 1}: ${partes.join(" · ")}`);
    });
  }
  add("Telefone", c.telefone ? formatarTelefone(c.telefone) : null);
  add("E-mail", c.email);

  const endPartes = [
    c.endereco ? `${c.endereco}${c.numero ? `, ${c.numero}` : ""}${c.complemento ? ` (${c.complemento})` : ""}` : null,
    c.bairro,
    c.cidade ? `${c.cidade}${c.uf ? `/${c.uf}` : ""}` : null,
    c.cep ? `CEP ${c.cep}` : null,
  ].filter(Boolean);
  if (endPartes.length > 0) linhas.push(`Endereço: ${endPartes.join(" - ")}`);

  add("Empreendimento", c.empreendimento);
  add("Corretor", c.corretor);
  add("Observações", c.observacoes);

  return linhas.join("\n");
}

export function BotaoCopiarFichaCliente({ dados }: { dados: DadosResumoCliente }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    const texto = montarTextoFicha(dados);
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      toast.success("Ficha do cliente copiada! Pronta para colar no WhatsApp ou sistema do banco.");
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      toast.error("Não foi possível copiar automaticamente. Verifique a permissão do navegador.");
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="gap-1.5"
      onClick={copiar}
      title="Copiar todos os dados do cliente formatados para colar no banco ou WhatsApp"
    >
      {copiado ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      {copiado ? "Ficha copiada!" : "Copiar ficha do cliente"}
    </Button>
  );
}
