import bank from "../perguntas.json";
export { bank };
export type Question = (typeof bank)[number];
const lookup = new Map(bank.map((q) => [q.id, q]));
export function find(id: number) {
  return lookup.get(id)!;
}
export const colors = [
  "#53bcff",
  "#ff736d",
  "#51eca9",
  "#ffa54e",
  "#cc91ff",
  "#ff89cc",
  "#52e6ff",
  "#ffdd42",
  "#b6ed54",
  "#f5f8ff",
];
export const colorNames = [
  "Azul",
  "Vermelha",
  "Verde",
  "Laranja",
  "Roxa",
  "Rosa",
  "Ciano",
  "Amarela",
  "Lima",
  "Branca",
];
export const portraits = [
  "Albert Einstein",
  "Marie Curie",
  "Isaac Newton",
  "Ada Lovelace",
  "Galileu Galilei",
  "Pitágoras",
  "Hipátia de Alexandria",
  "Arquimedes",
  "Al-Khwarizmi",
  "Srinivasa Ramanujan",
  "Carl Friedrich Gauss",
  "Katherine Johnson",
  "Nikola Tesla",
  "Rosalind Franklin",
  "Alan Turing",
  "René Descartes",
  "Emmy Noether",
  "Leonhard Euler",
  "Charles Darwin",
  "Mae Jemison",
];
export type Team = { name: string; face: number; color: number };
export function team(index: number): Team {
  return { name: "Equipe " + colorNames[index], face: index, color: index };
}
export type Settings = {
  category: string;
  rounds: number;
  seconds: number;
  points: number;
  helps: boolean;
  first: number;
};
export const defaults: Settings = {
  category: "",
  rounds: 5,
  seconds: 30,
  points: 10,
  helps: true,
  first: 0,
};
export const questions = (category: string) =>
  bank.filter((q) => !category || category === q.category);
export const limit = (options: Settings, n: number) =>
  Math.floor(questions(options.category).length / n) - Number(options.helps);
export type Phase =
  "play" | "pause" | "cards" | "plates" | "crowd" | "reveal" | "end" | "review";
export type Aid = "skip" | "cards" | "plates" | "crowd";
export type Player = Team & { score: number; used: Aid[] };
export type Entry = {
  id: number;
  player: number;
  round: number;
  choice: number;
  points: number;
  seconds: number | null;
};
export type Board = {
  phase: Phase;
  turn: number;
  players: Player[];
  settings: Settings;
  current: number;
  remaining: number;
  deadline: number;
  eliminated: number[];
  pick: number;
  flipped: number;
  votes: number[];
  last: Entry | null;
  reviewChoice: number | null;
  reviewIndex: number;
  mistakes: number[];
};
export type Game = Board & {
  log: Entry[];
  deck: number[];
  cards: number[];
  skipped: number[];
};
export const round = (g: Board) => Math.floor(g.turn / g.players.length) + 1;
export const player = (g: Board) => g.players[g.turn % g.players.length];
export const remaining = (g: Board, now = Date.now()) =>
  g.deadline ? Math.max(0, g.deadline - now) : g.remaining;
export const rank = (g: Board) =>
  g.players.slice().sort((a, b) => b.score - a.score);
export const done = (g: Board) =>
  g.turn + 1 >= g.players.length * g.settings.rounds;
export function shuffle<T>(items: T[]) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const n = Math.floor(Math.random() * (i + 1));
    [a[i], a[n]] = [a[n], a[i]];
  }
  return a;
}
function deal(g: Game, now: number) {
  const id = g.deck.shift();
  if (id === undefined)
    throw Error("Não há perguntas suficientes para esta partida.");
  g.current = id;
  g.phase = "play";
  g.last = null;
  g.remaining = g.settings.seconds * 1000;
  g.deadline = g.remaining ? now + g.remaining : 0;
  g.eliminated = [];
  g.pick = -1;
  g.flipped = -1;
  g.cards = [];
  g.votes = [0, 0, 0, 0];
}
export function start(
  teams: Team[],
  options: Settings,
  now = Date.now(),
): Game {
  if (
    teams.length < 2 ||
    teams.length > 5 ||
    !Number.isInteger(options.rounds) ||
    options.rounds < 1 ||
    options.rounds > limit(options, teams.length)
  )
    throw Error("Confira a quantidade de equipes e rodadas.");
  const players = teams.map((t) => ({
    ...t,
    name: t.name.trim(),
    score: 0,
    used: [],
  }));
  if (
    players.some((p) => !p.name) ||
    new Set(players.map((p) => p.name.toLocaleLowerCase("pt-BR"))).size !==
      players.length
  )
    throw Error("Dê um nome diferente a cada equipe.");
  const deck = shuffle(questions(options.category).map((q) => q.id));
  if (options.first && deck.includes(options.first))
    deck.unshift(...deck.splice(deck.indexOf(options.first), 1));
  const g: Game = {
    players,
    settings: { ...options },
    deck,
    turn: 0,
    phase: "play",
    log: [],
    skipped: [],
    current: 0,
    remaining: 0,
    deadline: 0,
    eliminated: [],
    pick: -1,
    flipped: -1,
    cards: [],
    votes: [],
    last: null,
    reviewChoice: null,
    reviewIndex: 0,
    mistakes: [],
  };
  deal(g, now);
  return g;
}
function stopClock(g: Game, now: number) {
  g.remaining = remaining(g, now);
  g.deadline = 0;
}
function answer(g: Game, choice: number, now: number) {
  stopClock(g, now);
  const correct = choice === find(g.current).answer,
    points = correct ? g.settings.points : 0;
  player(g).score += points;
  if (!correct) g.mistakes.push(g.current);
  const item = {
    id: g.current,
    player: g.turn % g.players.length,
    round: round(g),
    choice,
    points,
    seconds: g.settings.seconds
      ? Math.round((g.settings.seconds * 1000 - g.remaining) / 1000)
      : null,
  };
  g.last = item;
  g.log.push(item);
  g.phase = "reveal";
}
export type Action =
  | "resetVotes"
  | "tick"
  | "answer"
  | "pause"
  | "resume"
  | "next"
  | "finish"
  | "review"
  | "pick"
  | "flip"
  | "vote"
  | Aid;
// Only the host can advance the match. Expiration takes precedence over late input.
export function act(
  g: Game,
  action: Action,
  value = 0,
  now = Date.now(),
): boolean {
  const valid = Number.isInteger(value) && value >= 0 && value < 4;
  const p = player(g);
  if (g.phase === "play" && g.settings.seconds && remaining(g, now) === 0) {
    answer(g, -1, now);
    return true;
  }
  if (action === "finish") {
    stopClock(g, now);
    g.phase = "end";
    return true;
  }
  switch (g.phase) {
    case "play":
      if (action === "answer" && valid && !g.eliminated.includes(value)) {
        answer(g, value, now);
        return true;
      }
      if (action === "pause") {
        stopClock(g, now);
        g.phase = "pause";
        return true;
      }
      if (
        (action === "skip" ||
          action === "cards" ||
          action === "plates" ||
          action === "crowd") &&
        g.settings.helps &&
        !p.used.includes(action)
      ) {
        if (action === "skip" && !g.deck.length) return false;
        p.used.push(action);
        if (action === "skip") {
          g.skipped.push(g.current);
          deal(g, now);
          return true;
        }
        stopClock(g, now);
        g.phase = action;
        if (action === "cards") g.cards = shuffle([0, 1, 2, 3]);
        return true;
      }
      break;
    case "cards":
      if (action === "pick" && valid && g.flipped < 0) {
        g.pick = value;
        return true;
      }
      if (action === "flip" && g.pick >= 0 && g.flipped < 0) {
        g.flipped = g.cards[g.pick];
        g.eliminated = shuffle(
          [0, 1, 2, 3].filter((i) => i !== find(g.current).answer),
        ).slice(0, g.flipped);
        return true;
      }
      if (g.flipped < 0) return false;
      break;
    case "plates":
      if (action === "resetVotes") {
        g.votes.fill(0);
        return true;
      }
      if (action === "vote" && valid && !g.eliminated.includes(value)) {
        g.votes[value] = Math.min(999, g.votes[value] + 1);
        return true;
      }
      break;
    case "reveal":
      if (action === "next") {
        if (done(g)) g.phase = "end";
        else {
          g.turn++;
          deal(g, now);
        }
        return true;
      }
      break;
    case "end":
      if (action === "review" && g.mistakes.length) {
        g.phase = "review";
        g.reviewIndex = 0;
        g.reviewChoice = null;
        return true;
      }
      break;
    case "review":
      if (action === "answer" && valid && g.reviewChoice === null) {
        g.reviewChoice = value;
        return true;
      }
      if (action === "next" && g.reviewChoice !== null) {
        if (g.reviewIndex + 1 === g.mistakes.length) g.phase = "end";
        else {
          g.reviewIndex++;
          g.reviewChoice = null;
        }
        return true;
      }
      break;
  }
  if (
    action === "resume" &&
    ["pause", "cards", "plates", "crowd"].includes(g.phase)
  ) {
    g.phase = "play";
    g.deadline = g.settings.seconds ? now + g.remaining : 0;
    return true;
  }
  return false;
}
export function projector(g: Game): Board {
  const { deck, cards, log, skipped, ...view } = g;
  return { ...view, settings: { ...view.settings, first: 0 } };
}
export function csv(g: Game) {
  const quote = (v: string | number) => {
    let s = String(v);
    if (typeof v === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" +
    [
      ["Equipe", "Pontos", "Acertos", "Perguntas", "Pulos"],
      ...rank(g).map((t) => {
        const rows = g.log.filter((l) => g.players[l.player].name === t.name);
        return [
          t.name,
          t.score,
          rows.filter((l) => l.points > 0).length,
          rows.length,
          Number(t.used.includes("skip")),
        ];
      }),
      [],
      [
        "Rodada",
        "Equipe",
        "ID",
        "Pergunta",
        "Resposta",
        "Gabarito",
        "Pontos",
        "Tempo (s)",
        "Explicação",
      ],
      ...g.log.map((e) => {
        const q = find(e.id);
        return [
          e.round,
          g.players[e.player].name,
          q.id,
          q.text,
          q.options[e.choice] ?? "Tempo esgotado",
          q.options[q.answer],
          e.points,
          e.seconds ?? "",
          q.explanation,
        ];
      }),
    ]
      .map((row) => row.map(quote).join(";"))
      .join("\r\n")
  );
}
type Legacy = {
  players: { name: string; score: number; used: number[] }[];
  q: number;
  deck: number[];
  rounds: number;
  turn: number;
  clock: number;
  left: number;
  until: number;
  answer: number | null;
  ended: boolean;
  gone: number[];
  log: [number, string, number, string, string, string, number][];
};
export function restore(
  raw: Game | Legacy | null,
  now = Date.now(),
): Game | null {
  try {
    if (
      !raw ||
      !Array.isArray(raw.players) ||
      raw.players.length < 2 ||
      raw.players.length > 5
    )
      return null;
    if ("phase" in raw) {
      if (
        !find(raw.current) ||
        !raw.deck.every((id) => find(id)) ||
        !raw.log.every((e) => find(e.id) && raw.players[e.player])
      )
        return null;
      const g = structuredClone(raw);
      if (g.phase === "play") act(g, "pause", 0, now);
      return g;
    }
    if (!find(raw.q)) return null;
    const g = start(
      raw.players.map((p, i) => ({ ...team(i), name: p.name })),
      { ...defaults, rounds: raw.rounds, seconds: raw.clock / 1000 },
    );
    const aids: Aid[] = ["skip", "cards", "plates", "crowd"];
    raw.players.forEach((p, i) => {
      g.players[i].score = p.score;
      g.players[i].used = p.used.map((n) => aids[n]);
    });
    g.log = raw.log.map(([round, name, id, , option, , points]) => ({
      round,
      player: g.players.findIndex((p) => p.name === name),
      id,
      choice: find(id).options.indexOf(option),
      points,
      seconds: null,
    }));
    g.turn = raw.turn;
    g.deck = raw.deck;
    g.current = raw.q;
    g.eliminated = raw.gone ?? [];
    g.deadline = 0;
    g.remaining = raw.until ? Math.max(0, raw.until - now) : raw.left;
    g.phase = raw.ended ? "end" : raw.answer === null ? "pause" : "reveal";
    // Legacy saves keep the previous answer in the log during the next turn.
    g.last = raw.answer === null ? null : (g.log.at(-1) ?? null);
    g.mistakes = g.log.filter((e) => !e.points).map((e) => e.id);
    return g;
  } catch {
    return null;
  }
}
