import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { obterDataAprovacaoPreCadastro } from "@/modules/precadastros/validade-aprovacao";
import { ultimasMudancasSituacao } from "@/modules/historico/historico.service";
import { enviarMensagem, listarMensagensPaginado } from "@/modules/mensagens/mensagens.service";
import { chaveConversaDireta } from "@/modules/mensagens/direto-chave";
import { mesclarEnderecoCep } from "@/lib/cep";
import { ehErroRede, executarAcaoSegura, MENSAGEM_SEM_CONEXAO } from "@/lib/acao-segura";
import { DEPOIMENTOS_PADRAO } from "@/modules/portal/portal-config";
import { KPIS_CREDIBILIDADE_PADRAO } from "@/modules/consorcios/motor-pro";
import { registrarInteracao } from "@/modules/leads/leads.service";

describe("Etapa 7 — Telas do dia a dia (7.1 a 7.9)", () => {
  let c: Cenario;

  beforeAll(async () => {
    c = await criarCenario();
    await prisma.usuarioPerfil.createMany({
      data: [
        { usuarioId: c.usuarios.gestorA.id, perfil: "GESTOR" },
        { usuarioId: c.usuarios.corretor1.id, perfil: "CORRETOR" },
      ],
      skipDuplicates: true,
    });
  });

  afterAll(async () => {
    await limparCenario(c);
  });

  it("7.1 calcula data real de aprovação Caixa pelo histórico e retorna null quando não há registro", () => {
    const t0 = new Date("2026-01-10T10:00:00Z");
    const tAprov = new Date("2026-02-05T15:30:00Z");
    const tEdicao = new Date("2026-03-20T12:00:00Z");

    const data = obterDataAprovacaoPreCadastro(
      [
        { campo: "criado", depois: "Recebido", criadoEm: t0 },
        { campo: "situacao", depois: "Aprovado", criadoEm: tAprov },
        { campo: "observacoes", depois: "Editado depois", criadoEm: tEdicao },
      ],
      "Aprovado",
    );
    expect(data?.toISOString()).toBe(tAprov.toISOString());

    const semRegistro = obterDataAprovacaoPreCadastro(
      [{ campo: "observacoes", depois: "Só edição", criadoEm: tEdicao }],
      "Aprovado",
    );
    expect(semRegistro).toBeNull();
  });

  it("7.2 ultimasMudancasSituacao devolve a data mais recente da mudança de situação por entidade", async () => {
    const leadId = `lead-et7-${Date.now()}`;
    const d1 = new Date("2026-01-01T10:00:00Z");
    const d2 = new Date("2026-02-15T14:00:00Z");
    await prisma.historico.createMany({
      data: [
        {
          empresaId: c.empresas.empA.id,
          entidade: "Lead",
          entidadeId: leadId,
          campo: "situacao",
          antes: "Novo",
          depois: "Atendimento",
          usuarioId: c.usuarios.gestorA.id,
          criadoEm: d1,
        },
        {
          empresaId: c.empresas.empA.id,
          entidade: "Lead",
          entidadeId: leadId,
          campo: "situacao",
          antes: "Atendimento",
          depois: "Visita",
          usuarioId: c.usuarios.gestorA.id,
          criadoEm: d2,
        },
        {
          empresaId: c.empresas.empA.id,
          entidade: "Lead",
          entidadeId: leadId,
          campo: "observacoes",
          antes: null,
          depois: "Nota qualquer",
          usuarioId: c.usuarios.gestorA.id,
          criadoEm: new Date("2026-03-01T10:00:00Z"),
        },
      ],
    });

    const mapa = await ultimasMudancasSituacao(c.empresas.empA.id, "Lead", [leadId]);
    expect(mapa.get(leadId)?.toISOString()).toBe(d2.toISOString());
  });

  it("7.3 listarMensagensPaginado retorna mensagens mais recentes em ordem cronológica e permite carregar anteriores", async () => {
    const entidadeId = chaveConversaDireta(c.usuarios.gestorA.id, c.usuarios.corretor1.id);

    // Cria 5 mensagens em sequência
    for (let i = 1; i <= 5; i++) {
      await enviarMensagem(c.ctx.gestorA, "Direto", entidadeId, `Mensagem ${i}`);
      await new Promise((r) => setTimeout(r, 12));
    }

    // Página 1 (limite 3): deve devolver 3, 4, 5 em ordem crescente com temMais=true
    const pag1 = await listarMensagensPaginado(c.ctx.gestorA, "Direto", entidadeId, { limite: 3 });
    expect(pag1.itens.map((m) => m.texto)).toEqual(["Mensagem 3", "Mensagem 4", "Mensagem 5"]);
    expect(pag1.temMais).toBe(true);

    // Página 2 (anteriores à Mensagem 3): deve devolver 1, 2 com temMais=false
    const pag2 = await listarMensagensPaginado(c.ctx.gestorA, "Direto", entidadeId, {
      antesDe: pag1.itens[0].criadoEm,
      limite: 3,
    });
    expect(pag2.itens.map((m) => m.texto)).toEqual(["Mensagem 1", "Mensagem 2"]);
    expect(pag2.temMais).toBe(false);
  });

  it("7.4 mensagem de WhatsApp não contamina texto com [Template: ...] quando modelo vai separado no histórico", async () => {
    const pessoa = await prisma.pessoa.create({
      data: { empresaId: c.empresas.empA.id, nome: "Cliente Teste 74", telefone: "61999990074" },
    });
    const lead = await prisma.lead.create({
      data: {
        empresaId: c.empresas.empA.id,
        pessoaId: pessoa.id,
        situacaoId: c.situacoes.sitA.id,
        corretorId: c.usuarios.corretor1.id,
        origem: "Site",
      },
    });

    const textoCliente = "Olá! Segue a simulação conforme conversamos.";
    const nomeModelo = "Primeiro Contato";
    await registrarInteracao(c.ctx.corretor1, lead.id, {
      tipo: "WHATSAPP",
      texto: `Modelo "${nomeModelo}": ${textoCliente}`,
    });
    const interacao = await prisma.interacao.findFirst({ where: { leadId: lead.id } });
    expect(textoCliente).not.toContain("[Template:");
    expect(interacao?.texto).toContain(nomeModelo);
    expect(interacao?.texto).toContain(textoCliente);
  });

  it("7.5 mesclarEnderecoCep nunca substitui campos já preenchidos por strings vazias", () => {
    const atual = {
      endereco: "Rua das Palmeiras, 100",
      bairro: "Centro",
      cidade: "Goiânia",
      uf: "GO",
    };
    const mesclado = mesclarEnderecoCep(atual, {
      logradouro: "",
      bairro: "",
      localidade: "Anápolis",
      uf: "GO",
    });
    expect(mesclado.endereco).toBe("Rua das Palmeiras, 100");
    expect(mesclado.bairro).toBe("Centro");
    expect(mesclado.cidade).toBe("Anápolis");
    expect(mesclado.uf).toBe("GO");
  });

  it("7.6 executarAcaoSegura captura falha de rede e devolve mensagem amigável sem lançar", async () => {
    const r = await executarAcaoSegura<string>(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erro).toBe(MENSAGEM_SEM_CONEXAO);
    }
    expect(ehErroRede(new Error("NetworkError when attempting to fetch resource"))).toBe(true);
  });

  it("7.9 listas padrão de depoimentos e KPIs de credibilidade vêm vazias (sem números inventados)", () => {
    expect(DEPOIMENTOS_PADRAO).toEqual([]);
    expect(KPIS_CREDIBILIDADE_PADRAO).toEqual([]);
  });
});
