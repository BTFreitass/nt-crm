export type EnderecoCampos = {
  endereco: string;
  bairro: string;
  cidade: string;
  uf: string;
};

export type RespostaViaCep = {
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
};

/**
 * 7.5: Mescla dados do ViaCEP com o endereço atual do formulário,
 * NUNCA sobrescrevendo um campo já preenchido com string vazia.
 */
export function mesclarEnderecoCep(atual: EnderecoCampos, viaCep: RespostaViaCep): EnderecoCampos {
  const pegar = (novo: string | undefined, antigo: string) => {
    const n = (novo ?? "").trim();
    return n ? n : antigo;
  };
  return {
    endereco: pegar(viaCep.logradouro, atual.endereco),
    bairro: pegar(viaCep.bairro, atual.bairro),
    cidade: pegar(viaCep.localidade, atual.cidade),
    uf: pegar(viaCep.uf, atual.uf),
  };
}
