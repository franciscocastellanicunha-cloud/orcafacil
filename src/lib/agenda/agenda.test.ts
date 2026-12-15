import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arquivoCalendario } from "../lembretes/calendario.ts";
import { lembretesPendentes, momentoDoLembrete, montarAviso } from "../lembretes/lembretes.ts";
import { hojeEmBrasilia, inicioDaSemana, instante, rotuloDoDia, somarDias } from "./datas.ts";
import { linkLigar, linkMapa, linkWhatsApp, mensagemConfirmacao, telefoneInternacional } from "./links.ts";
import { agruparPorDia, conflitos, enderecoCurto, validarCompromisso } from "./regras.ts";

const c = (id: string, data: string, hora: string, duracaoMinutos: number | null = 60, status = "agendado") => ({
  id,
  titulo: `Compromisso ${id}`,
  data,
  hora,
  duracaoMinutos,
  status,
});

describe("datas em Brasília", () => {
  it("hoje em Brasília, mesmo quando em UTC já é outro dia", () => {
    // 15/12 às 23h30 em Brasília = 16/12 02h30 UTC
    assert.equal(hojeEmBrasilia(new Date("2026-12-16T02:30:00Z")), "2026-12-15");
  });

  it("rótulos Hoje / Amanhã / dia da semana", () => {
    assert.equal(rotuloDoDia("2026-12-15", "2026-12-15"), "Hoje");
    assert.equal(rotuloDoDia("2026-12-16", "2026-12-15"), "Amanhã");
    assert.equal(rotuloDoDia("2026-12-17", "2026-12-15"), "Qui, 17/12");
  });

  it("semana começa na segunda e vira o ano", () => {
    assert.equal(inicioDaSemana("2026-12-17"), "2026-12-14");
    assert.equal(inicioDaSemana("2026-12-20"), "2026-12-14"); // domingo
    assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  });
});

describe("conflito de horário", () => {
  const existentes = [c("a", "2026-12-17", "14:00", 60), c("b", "2026-12-17", "16:00", null)];

  it("sobreposição considerando a duração", () => {
    assert.deepEqual(conflitos({ data: "2026-12-17", hora: "14:30", duracaoMinutos: 30 }, existentes).map((x) => x.id), ["a"]);
    assert.deepEqual(conflitos({ data: "2026-12-17", hora: "13:00", duracaoMinutos: 120 }, existentes).map((x) => x.id), ["a"]);
  });

  it("encostar não é conflito", () => {
    assert.equal(conflitos({ data: "2026-12-17", hora: "15:00", duracaoMinutos: 60 }, existentes).length, 0);
  });

  it("sem duração conta 1h", () => {
    assert.deepEqual(conflitos({ data: "2026-12-17", hora: "16:30", duracaoMinutos: null }, existentes).map((x) => x.id), ["b"]);
  });

  it("ignora cancelados, concluídos e o próprio compromisso ao editar", () => {
    const lista = [c("x", "2026-12-17", "09:00", 60, "cancelado"), c("y", "2026-12-17", "09:00", 60, "concluido"), c("z", "2026-12-17", "09:00")];
    assert.deepEqual(conflitos({ id: "z", data: "2026-12-17", hora: "09:00", duracaoMinutos: 60 }, lista), []);
    assert.deepEqual(conflitos({ data: "2026-12-17", hora: "09:00", duracaoMinutos: 60 }, lista).map((x) => x.id), ["z"]);
  });

  it("dia inteiro pega a tarde", () => {
    assert.equal(conflitos({ data: "2026-12-17", hora: "08:00", duracaoMinutos: 480 }, existentes).length, 1);
  });
});

describe("agrupamento por dia", () => {
  it("ordem cronológica e grupos com rótulo", () => {
    const g = agruparPorDia([c("3", "2026-12-17", "08:00"), c("1", "2026-12-15", "14:00"), c("2", "2026-12-15", "09:00")], "2026-12-15");
    assert.deepEqual(g.map((x) => x.rotulo), ["Hoje", "Qui, 17/12"]);
    assert.deepEqual(g[0].itens.map((x) => x.id), ["2", "1"]);
  });
});

describe("validação", () => {
  const base = {
    titulo: "Instalação de chuveiro", tipo: "servico", data: "2026-12-17", hora: "14:00", duracaoMinutos: null,
    clienteNome: "", clienteTelefone: "", endereco: "", orcamentoId: null, observacoes: "", lembrete: "1h",
  };
  it("só título, data e hora bastam", () => assert.deepEqual(validarCompromisso(base), {}));
  it("erros por campo", () => {
    const e = validarCompromisso({ ...base, titulo: " ", hora: "25:00", clienteTelefone: "123" });
    assert.ok(e.titulo && e.hora && e.telefone);
  });
});

describe("links de ação rápida", () => {
  it("telefone internacional", () => {
    assert.equal(telefoneInternacional("(61) 99999-8888"), "5561999998888");
    assert.equal(telefoneInternacional("+55 61 3333-4444"), "556133334444");
    assert.equal(telefoneInternacional("999"), null);
    assert.equal(linkLigar("61999998888"), "tel:+5561999998888");
  });

  it("WhatsApp com mensagem pronta", () => {
    const msg = mensagemConfirmacao({ clienteNome: "João Silva", data: "2026-12-17", hora: "14:00", eletricista: "Francisco" });
    assert.equal(msg, "Olá, João! Confirmando nosso horário em 17/12/2026 às 14h. — Francisco");
    assert.equal(
      linkWhatsApp("61999998888", msg),
      `https://wa.me/5561999998888?text=${encodeURIComponent(msg)}`,
    );
    assert.equal(linkWhatsApp("", msg), null);
  });

  it("mapa", () => {
    assert.equal(linkMapa("SQS 308, Asa Sul"), "https://www.google.com/maps/search/?api=1&query=SQS%20308%2C%20Asa%20Sul");
    assert.equal(linkMapa("  "), null);
  });

  it("endereço curto mostra o bairro", () => {
    assert.equal(enderecoCurto("SQS 308 Bloco A, Asa Sul, Brasília"), "Asa Sul");
  });
});

describe("lembretes", () => {
  const comp = {
    id: "1", titulo: "Instalação de chuveiro", data: "2026-12-17", hora: "14:00", clienteNome: "João",
    endereco: "", status: "agendado", lembrete: "1h", lembreteEnviadoEm: null as string | null,
  };
  const inicio = instante("2026-12-17", "14:00");

  it("momento do lembrete", () => {
    assert.equal(momentoDoLembrete(comp), inicio - 3_600_000);
    assert.equal(momentoDoLembrete({ ...comp, lembrete: "nenhum" }), null);
  });

  it("pendente só entre o horário do lembrete e o início", () => {
    assert.equal(lembretesPendentes([comp], inicio - 3_700_000).length, 0); // cedo demais
    assert.equal(lembretesPendentes([comp], inicio - 3_600_000).length, 1);
    assert.equal(lembretesPendentes([comp], inicio).length, 0); // já começou
  });

  it("nunca envia duas vezes nem para cancelado", () => {
    assert.equal(lembretesPendentes([{ ...comp, lembreteEnviadoEm: "2026-12-17T16:00:00Z" }], inicio - 60_000).length, 0);
    assert.equal(lembretesPendentes([{ ...comp, status: "cancelado" }], inicio - 60_000).length, 0);
  });

  it("texto do aviso", () => {
    const a = montarAviso(comp, inicio - 3_600_000, "2026-12-17");
    assert.equal(a.titulo, "Em 1h: Instalação de chuveiro");
    assert.equal(a.corpo, "Hoje 14h · João");
  });

  it("arquivo de calendário com alarme", () => {
    const ics = arquivoCalendario({
      ...comp, duracaoMinutos: 90, clienteTelefone: "", observacoes: "Levar escada; trocar disjuntor",
    }, new Date("2026-12-15T12:00:00Z"));
    assert.match(ics, /DTSTART:20261217T170000Z/); // 14h em Brasília = 17h UTC
    assert.match(ics, /DTEND:20261217T183000Z/);
    assert.match(ics, /TRIGGER:-PT60M/);
    assert.match(ics, /Levar escada\\; trocar disjuntor/);
  });
});
