import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, limparCenario, type Cenario } from "@/test/fixtures";
import { inicioDoDia } from "@/lib/datas";
import {
  atualizarTarefa,
  concluirTarefa,
  consultarDisponibilidadeDia,
  criarTarefa,
  excluirTarefa,
  listarBlocosOcupadosParticipantes,
  listarParticipantesAgenda,
  listarTarefasPeriodo,
} from "./tarefas.service";

let c: Cenario;
let coordenadorId: string;
let coordenador2Id: string;

beforeAll(async () => {
  c = await criarCenario();

  // Garante perfis de Gestor e dois Coordenadores na empA
  await prisma.usuarioPerfil.createMany({
    data: [
      { usuarioId: c.usuarios.gestorA.id, perfil: "GESTOR" },
      { usuarioId: c.usuarios.corretor1.id, perfil: "CORRETOR" },
      { usuarioId: c.usuarios.corretor2.id, perfil: "CORRETOR" },
    ],
    skipDuplicates: true,
  });

  const coord1 = await prisma.usuario.create({
    data: {
      empresaId: c.empresas.empA.id,
      nome: "Coordenador Alpha",
      email: `coord1-${c.empresas.empA.id}@teste.local`,
      senhaHash: "hash-teste",
      ativo: true,
      perfis: { create: { perfil: "COORDENADOR" } },
    },
  });
  coordenadorId = coord1.id;

  const coord2 = await prisma.usuario.create({
    data: {
      empresaId: c.empresas.empA.id,
      nome: "Coordenador Beta",
      email: `coord2-${c.empresas.empA.id}@teste.local`,
      senhaHash: "hash-teste",
      ativo: true,
      perfis: { create: { perfil: "COORDENADOR" } },
    },
  });
  coordenador2Id = coord2.id;
});

afterAll(async () => {
  await prisma.tarefa.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.notificacao.deleteMany({ where: { empresaId: c.empresas.empA.id } });
  await prisma.usuario.deleteMany({ where: { id: { in: [coordenadorId, coordenador2Id] } } });
  await limparCenario(c);
});

describe("Agenda inteligente estilo Google Calendar — anticolisão de Gestor e Coordenador", () => {
  it("lista Gestores e Coordenadores elegíveis da empresa para qualquer corretor", async () => {
    const lista = await listarParticipantesAgenda(c.ctx.corretor1);
    const ids = lista.map((p) => p.id);
    expect(ids).toContain(c.usuarios.gestorA.id);
    expect(ids).toContain(coordenadorId);
    expect(ids).toContain(coordenador2Id);
    // Gestor aparece antes de Coordenador
    expect(lista[0].cargo).toBe("GESTOR");
  });

  it("bloqueia choque de horário para o mesmo Coordenador entre dois corretores/clientes diferentes", async () => {
    // Corretor 1 marca reunião de 14:00 às 15:00 com Coordenador Alpha
    const r1 = await criarTarefa(c.ctx.corretor1, c.leads.lead1.id, {
      titulo: "Reunião Cliente A",
      tipo: "REUNIAO",
      dia: "2027-01-15",
      hora: "14:00",
      duracaoMinutos: 60,
      participanteId: coordenadorId,
      local: "Sala 1",
      cor: "azul",
    });
    expect(r1.participanteId).toBe(coordenadorId);
    expect(r1.dataFim?.toISOString()).toBe("2027-01-15T18:00:00.000Z");

    // Corretor 2 tenta marcar no mesmo horário (14:00–15:00) com o MESMO Coordenador Alpha → bloqueado!
    await expect(
      criarTarefa(c.ctx.corretor2, c.leads.lead2.id, {
        titulo: "Reunião Cliente B",
        tipo: "REUNIAO",
        dia: "2027-01-15",
        hora: "14:00",
        duracaoMinutos: 60,
        participanteId: coordenadorId,
      }),
    ).rejects.toThrow("Horário indisponível");

    // Corretor 2 tenta sobreposição parcial (14:30–15:30) com o MESMO Coordenador Alpha → bloqueado!
    await expect(
      criarTarefa(c.ctx.corretor2, c.leads.lead2.id, {
        titulo: "Reunião Cliente B Parcial",
        tipo: "REUNIAO",
        dia: "2027-01-15",
        hora: "14:30",
        duracaoMinutos: 60,
        participanteId: coordenadorId,
      }),
    ).rejects.toThrow("Horário indisponível");

    // Corretor 2 marca no MESMO horário (14:00–15:00) com OUTRO Coordenador (Beta) → permitido!
    const rOutroCoord = await criarTarefa(c.ctx.corretor2, c.leads.lead2.id, {
      titulo: "Reunião Cliente B com Beta",
      tipo: "REUNIAO",
      dia: "2027-01-15",
      hora: "14:00",
      duracaoMinutos: 60,
      participanteId: coordenador2Id,
    });
    expect(rOutroCoord.participanteId).toBe(coordenador2Id);

    // Reunião imediatamente em seguida (15:00–16:00) com Coordenador Alpha → permitido (não sobrepõe)!
    const rSeguida = await criarTarefa(c.ctx.corretor2, c.leads.lead2.id, {
      titulo: "Reunião 15h com Alpha",
      tipo: "REUNIAO",
      dia: "2027-01-15",
      hora: "15:00",
      duracaoMinutos: 60,
      participanteId: coordenadorId,
    });
    expect(rSeguida.id).toBeTruthy();

    // Notificação automática enviada ao Coordenador Alpha
    const notif = await prisma.notificacao.findFirst({
      where: { usuarioId: coordenadorId, titulo: "Nova reunião agendada com você" },
    });
    expect(notif).not.toBeNull();
  });

  it("exibe blocos ocupados da liderança sem vazar dados do cliente de outro corretor", async () => {
    const inicio = inicioDoDia("2027-01-15");
    const fim = inicioDoDia("2027-01-16");

    // Corretor 1 vê suas próprias reuniões
    const minhas = await listarTarefasPeriodo(c.ctx.corretor1, inicio, fim);
    const idsVisiveis = new Set(minhas.map((t) => t.id));
    const participantes = await listarParticipantesAgenda(c.ctx.corretor1);
    const blocos = await listarBlocosOcupadosParticipantes(c.ctx.corretor1, inicio, fim, participantes, idsVisiveis);

    // Deve conter o bloco ocupado das 15:00–16:00 do Coordenador Alpha (criado pelo Corretor 2), sem expor título/cliente
    const blocoAlpha15 = blocos.find((b) => b.usuarioId === coordenadorId && b.horaInicio === "15:00");
    expect(blocoAlpha15).toBeDefined();
    expect(blocoAlpha15?.horaFim).toBe("16:00");
    expect((blocoAlpha15 as unknown as Record<string, unknown>).titulo).toBeUndefined();
    expect((blocoAlpha15 as unknown as Record<string, unknown>).clienteNome).toBeUndefined();

    // Consulta de disponibilidade do dia retorna faixas ocupadas corretas
    const disp = await consultarDisponibilidadeDia(c.ctx.corretor1, "2027-01-15", coordenadorId);
    expect(disp.ocupadosParticipante.map((o) => `${o.horaInicio}-${o.horaFim}`)).toEqual([
      "14:00-15:00",
      "15:00-16:00",
    ]);
  });

  it("bloqueia conflito para Gestor, libera horário ao concluir/excluir e valida no reagendamento", async () => {
    // Corretor 1 agenda com o Gestor às 10:00–11:00
    const m1 = await criarTarefa(c.ctx.corretor1, null, {
      titulo: "Reunião com Gestor - Cliente X",
      tipo: "REUNIAO",
      dia: "2027-01-16",
      hora: "10:00",
      duracaoMinutos: 60,
      participanteId: c.usuarios.gestorA.id,
      clienteNome: "Cliente X",
    });

    // Corretor 2 agenda com o Gestor às 11:00–12:00 (permitido)
    const m2 = await criarTarefa(c.ctx.corretor2, null, {
      titulo: "Reunião com Gestor - Cliente Y",
      tipo: "REUNIAO",
      dia: "2027-01-16",
      hora: "11:00",
      duracaoMinutos: 60,
      participanteId: c.usuarios.gestorA.id,
      clienteNome: "Cliente Y",
    });

    // Tentar reagendar m2 para 10:30–11:30 → bloqueia conflito com m1!
    await expect(
      atualizarTarefa(c.ctx.corretor2, m2.id, {
        titulo: "Reunião com Gestor - Cliente Y",
        tipo: "REUNIAO",
        dia: "2027-01-16",
        hora: "10:30",
        duracaoMinutos: 60,
        participanteId: c.usuarios.gestorA.id,
      }),
    ).rejects.toThrow("Horário indisponível");

    // Editar m1 no próprio horário (mudar só título/duração para 45min) → permitido!
    const m1Edit = await atualizarTarefa(c.ctx.corretor1, m1.id, {
      titulo: "Reunião com Gestor - Cliente X (Ajustada)",
      tipo: "REUNIAO",
      dia: "2027-01-16",
      hora: "10:00",
      duracaoMinutos: 45,
      participanteId: c.usuarios.gestorA.id,
    });
    expect(m1Edit.duracaoMinutos).toBe(45);

    // Concluir m1 libera o horário das 10:00 para outro agendamento
    await concluirTarefa(c.ctx.corretor1, m1.id, true);
    const m3 = await criarTarefa(c.ctx.corretor2, null, {
      titulo: "Nova Reunião 10h com Gestor",
      tipo: "REUNIAO",
      dia: "2027-01-16",
      hora: "10:00",
      duracaoMinutos: 60,
      participanteId: c.usuarios.gestorA.id,
    });
    expect(m3.id).toBeTruthy();

    // Tentar reabrir m1 agora que m3 pegou 10:00 → bloqueado!
    await expect(concluirTarefa(c.ctx.corretor1, m1.id, false)).rejects.toThrow("Horário indisponível");

    // Excluir m3 libera 10:00 novamente
    await excluirTarefa(c.ctx.corretor2, m3.id);
    await concluirTarefa(c.ctx.corretor1, m1.id, false);
    const m1Reaberta = await prisma.tarefa.findUniqueOrThrow({ where: { id: m1.id } });
    expect(m1Reaberta.concluida).toBe(false);
  });
});
