import { it, expect, describe } from "vitest";
import {
  bank,
  team,
  defaults,
  act,
  round,
  player,
  remaining,
  restore,
  start,
  find,
  limit,
  csv,
  projector,
  rank,
} from "../src/game";
import { math } from "../src/edition";
const teams = [team(0), team(1)];
const match = () => start(teams, { ...defaults, rounds: 1 }, 0);
describe("Ao vivo", () => {
  it("mantém os bancos originais e alternativas válidas", () => {
    expect(bank.length).toBe(math ? 66 : 81);
    expect(new Set(bank.map((q) => q.id)).size).toBe(bank.length);
    for (const q of bank) {
      expect(q.options).toHaveLength(4);
      expect(q.options[q.answer]).toBeTruthy();
      expect(q.explanation).toBeTruthy();
    }
  });
  it("não pontua em dobro e alterna as equipes", () => {
    const g = match();
    expect(act(g, "answer", find(g.current).answer, 25)).toBe(true);
    expect(act(g, "answer", 0)).toBe(false);
    expect(player(g).score).toBe(10);
    act(g, "next");
    expect(player(g).name).toBe(teams[1].name);
    act(g, "answer", find(g.current).answer);
    act(g, "next");
    expect(g.phase).toBe("end");
    expect(rank(g)[1].score).toBe(10);
  });
  it("reserva todos os pulos e evita repetições nas maiores partidas de cada categoria", () => {
    for (const category of new Set(["", ...bank.map((q) => q.category)])) {
      const list = Array.from({ length: 5 }, (_, i) => team(i));
      const rounds = limit({ ...defaults, category }, 5);
      const g = start(list, { ...defaults, rounds, category, seconds: 0 });
      const ids = new Set<number>();
      for (let n = 0; n < rounds * 5; n++) {
        expect(round(g)).toBe(Math.floor(n / 5) + 1);
        if (n < 5) {
          ids.add(g.current);
          expect(act(g, "skip")).toBe(true);
        }
        expect(act(g, "skip")).toBe(false);
        ids.add(g.current);
        act(g, "answer", 1);
        act(g, "next");
      }
      expect(g.phase).toBe("end");
      expect(ids.size).toBe(rounds * 5 + 5);
    }
  });
  it("pausa a contagem nas ajudas e não fornece as cartas ao telão", () => {
    const g = match();
    act(g, "cards", 0, 1000);
    expect(remaining(g, 52000)).toBe(29000);
    expect(projector(g)).not.toHaveProperty("cards");
    expect(projector(g)).not.toHaveProperty("deck");
    expect(act(g, "resume")).toBe(false);
    act(g, "pick", 2);
    act(g, "flip");
    expect(g.eliminated).not.toContain(find(g.current).answer);
    expect(act(g, "flip")).toBe(false);
    act(g, "resume", 0, 52000);
    expect(remaining(g, 53000)).toBe(28000);
    act(g, "plates", 0, 53000);
    act(g, "vote", find(g.current).answer);
    expect(g.votes[find(g.current).answer]).toBe(1);
    act(g, "resetVotes");
    expect(g.votes.reduce((n, v) => n + v)).toBe(0);
    act(g, "resume", 0, 55000);
    act(g, "crowd", 0, 56000);
    expect(g.remaining).toBe(27000);
  });
  it("expira pelo relógio e possibilita revisão sem mudar o placar", () => {
    const g = match();
    act(g, "answer", find(g.current).answer, 30000);
    expect(g.last?.choice).toBe(-1);
    act(g, "finish");
    act(g, "review");
    act(g, "answer", find(g.current).answer);
    act(g, "next");
    expect(g.phase).toBe("end");
    expect(g.log).toHaveLength(1);
    expect(player(g).score).toBe(0);
  });
  it("pode desativar as ajudas e fixar a abertura", () => {
    const g = start(teams, {
      ...defaults,
      helps: false,
      first: 15,
      points: 20,
      seconds: 0,
    });
    expect(g.current).toBe(15);
    expect(act(g, "cards")).toBe(false);
    act(g, "answer", find(15).answer);
    expect(player(g).score).toBe(20);
  });
  it("restaura também o formato anterior sem recontar pontos", () => {
    expect(restore(match(), 1000)?.phase).toBe("pause");
    const r = restore({
      players: teams.map((t) => ({ ...t, used: [0], score: 10 })),
      deck: [2, 3, 4],
      turn: 0,
      clock: 60000,
      rounds: 2,
      q: 1,
      answer: null,
      ended: false,
      log: [],
      gone: [],
      left: 15000,
      until: 0,
    });
    expect(r?.players[0].used).toContain("skip");
    expect(r?.phase).toBe("pause");
    expect(r?.remaining).toBe(15000);
  });
  it("retoma uma vez em aberto sem revelar a resposta da rodada anterior", () => {
    const [previous, current] = bank;
    const g = restore({
      players: teams.map((t) => ({ ...t, used: [], score: 0 })),
      deck: bank.slice(2).map((q) => q.id),
      q: current.id,
      turn: 1,
      rounds: 2,
      clock: 30000,
      left: 12000,
      until: 0,
      answer: null,
      ended: false,
      gone: [],
      log: [
        [
          1,
          teams[0].name,
          previous.id,
          previous.text,
          previous.options[previous.answer],
          previous.options[previous.answer],
          10,
        ],
      ],
    })!;
    expect(g.log).toHaveLength(1);
    expect(act(g, "resume", 0, 100)).toBe(true);
    expect(projector(g).last).toBeNull();
    expect(g.current).toBe(current.id);
    expect(act(g, "answer", current.answer, 130)).toBe(true);
    expect(g.log[1].id).toBe(current.id);
  });
  it("escapa nomes e inclui explicações no CSV", () => {
    const g = match();
    g.players[0].name = '=ABC"def';
    act(g, "answer", 1, 1000);
    expect(csv(g)).toContain("'=ABC" + '""def');
    expect(csv(g)).toContain("Explicação");
  });
});
