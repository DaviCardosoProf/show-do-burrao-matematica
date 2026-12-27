import {
  $,
  all,
  esc,
  icon,
  btn,
  header,
  modal,
  notice,
  actions,
  storage,
  mix,
  time,
  beep,
} from './ui.js';
import { avatar, createTeam, editor, resize, finish, exportGame } from './teams.js';
const math = document.body.classList.contains('math'),
  slug = math ? 'show-do-burrao-matematica' : 'show-do-burrao',
  home = math ? 'show-do-burrao/matematica' : slug;
const viewer = new URLSearchParams(location.search).get('tela') === 'jogadores',
  title = math ? 'Show do Burrão · Matemática' : 'Show do Burrão';
const storeKey = slug + '-partida-v1',
  liveKey = slug + '-tela-v1';
const channel = 'BroadcastChannel' in window ? new BroadcastChannel(liveKey) : null;
const aids = [
  ['next', 'Pular'],
  ['cards', 'Cartas'],
  ['users', 'Placas'],
  ['megaphone', 'Galera'],
];
let game = null,
  bank = [],
  pool = [],
  teams = [createTeam(0), createTeam(1)],
  sound = storage.get(slug + '-som') ?? true,
  display = null,
  lastSecond = -1;
const main = $('main');
const ring = (f) => {
  if (sound) beep(f);
};
function top() {
  header(
    home,
    title,
    viewer
      ? ''
      : btn('screen', 'screen', 'Tela dos jogadores') +
          btn('sound', sound ? 'sound' : 'mute', sound ? 'Desligar som' : 'Ligar som', 'square') +
          btn('help', 'help', 'Como jogar', 'square'),
  );
}
function lobby() {
  game = null;
  top();
  main.innerHTML =
    '<section class="intro"><div class="copy"><div class="poster" aria-hidden="true"></div><div class="word"><div class="tag">Quiz em equipes</div><h1>Show do<br><em>Burrão</em></h1>' +
    (math ? '<b class="ribbon">Edição Matemática</b>' : '') +
    '</div><div class="facts"><span>' +
    icon('cards') +
    bank.length +
    ' perguntas</span><span>' +
    icon('users') +
    '2 a 5 equipes</span><span>' +
    icon('star') +
    '4 ajudas</span></div></div><form class="panel" id="config"><div id="teams"></div><div class="fields"><label class="field">Categoria<select id="category"><option value="">Misturadas</option>' +
    [...new Set(bank.map((q) => q.category))]
      .map(
        (c) =>
          '<option value="' +
          esc(c) +
          '">' +
          esc(math && c === 'Conhecimentos' ? 'Matemática' : c) +
          '</option>',
      )
      .join('') +
    '</select></label><label class="field">Tempo por pergunta<select id="seconds">' +
    [15, 30, 45, 60, 90, 120, 0]
      .map(
        (n) =>
          '<option value="' +
          n +
          '" ' +
          (n === 60 ? 'selected' : '') +
          '>' +
          (n ? n + ' segundos' : 'Sem limite') +
          '</option>',
      )
      .join('') +
    '</select></label><label class="field">Rodadas por equipe<select id="rounds"></select></label><div class="field summary">Nesta partida<strong id="total"></strong></div></div><button class="btn submit filled big" id="begin">' +
    icon('play') +
    'Iniciar partida</button>' +
    (storage.get(storeKey) ? btn('resume', 'reset', 'Retomar partida', 'submit') : '') +
    '</form></section>';
  editor(teams, 2, 5);
  $('#category').onchange = limits;
  $('#rounds').onchange = total;
  limits();
  $('#config').onsubmit = (e) => {
    e.preventDefault();
    if (!+$('#rounds').value) return;
    const players = teams.map((t) => ({ ...t, name: t.name.trim(), score: 0, used: [] }));
    if (new Set(players.map((t) => t.name.toLowerCase())).size !== players.length)
      return notice('Escolha nomes diferentes para as equipes.');
    const begin = () => {
      game = {
        players,
        deck: mix(pool.map((q) => q.id)),
        turn: 0,
        rounds: +$('#rounds').value,
        clock: +$('#seconds').value * 1000,
        log: [],
        ended: false,
      };
      question();
    };
    if (storage.get(storeKey))
      modal('Iniciar outra partida?', '<p>A partida salva será substituída.</p>', 'Iniciar', begin);
    else begin();
  };
  publish({ phase: 'idle' });
}
function limits() {
  pool = bank.filter((q) => !$('#category').value || q.category === $('#category').value);
  const max = Math.floor(pool.length / teams.length) - 1;
  const old = +$('#rounds').value || 3;
  $('#rounds').innerHTML = Array.from(
    { length: Math.max(max, 0) },
    (_, i) => '<option>' + (i + 1) + '</option>',
  ).join('');
  $('#rounds').value = String(Math.min(old, max));
  $('#begin').disabled = max < 1;
  total();
}
function total() {
  const n = +$('#rounds').value * teams.length;
  $('#total').textContent = n ? n + ' perguntas' : 'Use menos equipes';
}
function player() {
  return game.players[game.turn % game.players.length];
}
function question() {
  game.q = game.deck.shift();
  game.answer = null;
  game.gone = [];
  game.hint = '';
  game.left = game.clock;
  game.until = game.clock ? Date.now() + game.clock : 0;
  game.paused = false;
  lastSecond = -1;
  render();
}
function remaining(g) {
  return g.until ? Math.max(0, g.until - Date.now()) : g.left;
}
function pause() {
  if (!game || game.ended || game.answer !== null) return;
  if (!game.paused) {
    game.left = remaining(game);
    game.until = 0;
    game.paused = true;
  } else {
    game.paused = false;
    game.until = game.clock ? Date.now() + game.left : 0;
  }
  render();
}
function answer(n) {
  if (!game || game.ended || game.paused || game.answer !== null || game.gone.includes(n)) return;
  const q = bank.find((x) => x.id === game.q),
    p = player();
  if (game.clock && !remaining(game)) n = -1;
  game.answer = n;
  game.left = remaining(game);
  game.until = 0;
  const correct = n === q.answer;
  if (correct) p.score += 10;
  game.log.push([
    1 + Math.floor(game.turn / game.players.length),
    p.name,
    q.id,
    q.text,
    q.options[n] ?? 'Tempo esgotado',
    q.options[q.answer],
    correct ? 10 : 0,
  ]);
  ring(correct ? 880 : 170);
  render();
}
function help(i) {
  if (!game || game.ended || game.paused || game.answer !== null || player().used.includes(i))
    return;
  if (game.clock && !remaining(game)) return answer(-1);
  player().used.push(i);
  if (i === 0) return question();
  if (i === 1) {
    const correct = bank.find((x) => x.id === game.q).answer;
    game.gone = mix([0, 1, 2, 3].filter((x) => x !== correct)).slice(
      0,
      Math.floor(Math.random() * 4),
    );
    game.hint = [
      'Nenhuma alternativa eliminada.',
      'Uma alternativa eliminada.',
      'Duas alternativas eliminadas.',
      'Três alternativas eliminadas.',
    ][game.gone.length];
  } else
    game.hint =
      i === 2
        ? 'Placas! Cada colega mostra a letra que considera correta.'
        : 'Ajuda da galera! A torcida pode discutir a resposta.';
  render();
}
function publish(data) {
  display = data;
  storage.set(liveKey, data);
  channel?.postMessage(data);
}
function render() {
  if (!game) return;
  storage.set(storeKey, game);
  let v = {
    phase: game.ended ? 'end' : 'play',
    players: game.players,
    turn: game.turn,
    rounds: game.rounds,
  };
  if (!game.ended) {
    const q = bank.find((q) => q.id === game.q);
    Object.assign(v, {
      text: q.text,
      category: q.category,
      options: q.options,
      answer: game.answer,
      clock: game.clock,
      until: game.until,
      left: game.left,
      paused: game.paused,
      hint: game.hint,
      gone: game.gone,
    });
    if (game.answer !== null) Object.assign(v, { correct: q.answer, explanation: q.explanation });
  }
  publish(v);
  paint(v);
}
function paint(v) {
  display = v;
  if (!v || v.phase === 'idle') {
    main.innerHTML =
      '<div class="waiting"><div class="tag">Tela dos jogadores</div><h1>' +
      title +
      '</h1><p>Aguardando o início da partida…</p></div>';
    return;
  }
  if (v.phase === 'end') {
    main.innerHTML = finish(v.players, viewer);
    return;
  }
  const active = v.turn % v.players.length,
    p = v.players[active],
    answered = v.answer !== null;
  const label = answered
    ? v.answer === -1
      ? 'Tempo esgotado'
      : v.answer === v.correct
        ? 'Acertou! +10 pontos'
        : 'Não foi dessa vez'
    : v.paused
      ? 'Pausa'
      : 'Vez de ' + esc(p.name);
  main.innerHTML =
    '<div class="quiz"><div class="scoreboard">' +
    v.players
      .map(
        (t, i) =>
          '<div class="team ' +
          (i === active ? 'active' : '') +
          '" style="--c:' +
          t.color +
          '">' +
          avatar(t) +
          '<span>' +
          esc(t.name) +
          '</span><b>' +
          t.score +
          '</b></div>',
      )
      .join('') +
    '</div><section class="panel question"><div class="between"><div class="tag">Rodada ' +
    (Math.floor(v.turn / v.players.length) + 1) +
    ' de ' +
    v.rounds +
    ' · ' +
    esc(v.category) +
    '</div><div class="clock">' +
    icon('time') +
    '<span id="counter"></span></div></div><div class="progress"><i></i></div><h2 class="turn" style="color:' +
    p.color +
    '">' +
    label +
    '</h2>' +
    (v.paused
      ? '<h1>Partida pausada</h1>'
      : '<h1>' +
        esc(v.text) +
        '</h1><div class="answers">' +
        v.options
          .map(
            (o, i) =>
              '<button class="choice ' +
              (answered && i === v.correct
                ? 'correct'
                : answered && i === v.answer
                  ? 'wrong'
                  : '') +
              '" data-do="option" data-i="' +
              i +
              '" ' +
              (viewer || answered || v.gone.includes(i) ? 'disabled' : '') +
              '><b>' +
              'ABCD'[i] +
              '</b><span>' +
              (v.gone.includes(i) ? 'Eliminada' : esc(o)) +
              '</span>' +
              (answered && i === v.correct ? '<strong>✓</strong>' : '') +
              '</button>',
          )
          .join('') +
        '</div>') +
    (answered
      ? '<p class="explain" role="status"><b>Resposta ' +
        'ABCD'[v.correct] +
        '.</b> ' +
        esc(v.explanation) +
        '</p>'
      : v.hint && !v.paused
        ? '<p class="explain" role="status">' + esc(v.hint) + '</p>'
        : '') +
    '</section>' +
    (viewer
      ? ''
      : '<div class="between command"><div class="row aids">' +
        aids
          .map(([k, l], i) =>
            btn('hint' + i, k, l).replace(
              '<button',
              '<button ' + (v.paused || answered || p.used.includes(i) ? 'disabled' : ''),
            ),
          )
          .join('') +
        '</div><div class="row">' +
        btn('end', '', 'Encerrar') +
        (answered
          ? btn(
              'advance',
              'next',
              v.turn + 1 >= v.players.length * v.rounds ? 'Ver resultado' : 'Próxima pergunta',
              'filled',
            )
          : btn('pause', v.paused ? 'play' : 'pause', v.paused ? 'Retomar' : 'Pausar', 'filled')) +
        '</div></div>') +
    '</div>';
  updateClock();
}
function updateClock() {
  if (display?.phase !== 'play' || !$('#counter')) return;
  const ms = remaining(display),
    sec = Math.ceil(ms / 1000);
  $('#counter').textContent = display.clock ? time(ms) : '∞';
  $('.progress i').style.width = (display.clock ? (100 * ms) / display.clock : 100) + '%';
  $('.clock').classList.toggle('urgent', !!display.clock && ms <= 5000);
  if (!viewer && game?.until && game.answer === null) {
    if (!ms) return answer(-1);
    if (sec <= 5 && sec !== lastSecond) ring(430);
    lastSecond = sec;
  }
}
function advance() {
  if (!game || game.ended || game.answer === null) return;
  if (++game.turn >= game.players.length * game.rounds) {
    game.ended = true;
    render();
  } else question();
}
function openProjector() {
  const win = window.open('?tela=jogadores', slug + '-projecao');
  if (!win) notice('Permita a abertura de janelas para exibir o telão.');
}
function dispatch(id, b) {
  if (id === 'screen') return openProjector();
  if (id === 'sound') {
    sound = !sound;
    storage.set(slug + '-som', sound);
    top();
    ring(600);
    return;
  }
  if (id === 'help')
    return modal(
      'Como jogar',
      '<p>Defina nomes e toque nos avatares para personalizar as equipes. O apresentador marca uma alternativa por vez. Cada acerto vale 10 pontos.</p><p>Use a tela dos jogadores em outra janela do mesmo navegador e computador. Arraste-a para o projetor.</p><p>Cada equipe pode pular uma questão, sortear cartas para eliminar até três alternativas erradas, consultar placas e ouvir a torcida. Cada ajuda vale uma vez por partida.</p><p>Use 1 a 4 para responder, espaço para pausar ou retomar e Enter para avançar.</p>',
    );
  if (id === 'add' || id === 'remove') {
    resize(teams, id, 2, 5);
    limits();
    return;
  }
  if (id === 'resume') {
    game = storage.get(storeKey);
    if (game.until) {
      game.left = Math.max(0, game.until - Date.now());
      game.until = 0;
      game.paused = true;
    }
    render();
    return;
  }
  if (id === 'option') answer(+b.dataset.i);
  if (id.startsWith('hint')) help(+id.slice(-1));
  if (id === 'pause') pause();
  if (id === 'advance') advance();
  if (id === 'end') {
    const running = !game.paused && game.answer === null;
    if (running) pause();
    modal(
      'Encerrar a partida?',
      '<p>O placar atual será o resultado final.</p>',
      'Encerrar',
      () => {
        game.ended = true;
        render();
      },
    );
  }
  if (id === 'new') {
    storage.set(storeKey, null);
    lobby();
  }
  if (id === 'csv')
    exportGame(slug, game.players, [
      ['Rodada', 'Equipe', 'ID', 'Pergunta', 'Resposta', 'Gabarito', 'Pontos'],
      ...game.log,
    ]);
}
top();
if (viewer) {
  document.body.classList.add('viewer');
  paint(storage.get(liveKey));
  if (channel) channel.onmessage = (e) => paint(e.data);
  else
    addEventListener('storage', (e) => {
      if (e.key === liveKey) paint(storage.get(liveKey));
    });
  actions(() => {});
} else {
  try {
    const response = await fetch('./perguntas.json');
    if (!response.ok) throw Error();
    bank = await response.json();
    lobby();
  } catch {
    main.textContent = 'Não foi possível carregar as perguntas. Atualize a página.';
  }
  actions(dispatch);
  addEventListener('keydown', (e) => {
    if (!game || game.ended || $('dialog').open || e.repeat || e.altKey || e.ctrlKey || e.metaKey)
      return;
    if (/^[1-4]$/.test(e.key)) answer(+e.key - 1);
    if (e.code === 'Space' && game.answer === null) {
      e.preventDefault();
      pause();
    }
    if (e.key === 'Enter' && game.answer !== null) {
      e.preventDefault();
      advance();
    }
  });
  addEventListener('pagehide', () => {
    if (game && !game.ended && !game.paused && game.answer === null) pause();
  });
}
setInterval(updateClock, 200);
