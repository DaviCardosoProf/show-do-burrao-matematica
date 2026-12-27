<script lang="ts">
  import { onMount, tick } from "svelte";
  import {
    Volume2,
    VolumeX,
    Maximize,
    Minimize,
    Monitor,
    MonitorPlay,
    CircleHelp,
    Play,
    History,
    Users,
    Sparkles,
    Layers,
    ArrowRight,
    X,
    Flag,
    RotateCcw,
    Download,
    BookOpen,
    Trophy,
    Check,
    Star,
  } from "@lucide/svelte";
  import Dialog from "./kit/Dialog.svelte";
  import { read, pref, full, download } from "./kit/io";
  import { Studio, type Track } from "./audio";
  import { Music2, AudioLines, Timer } from "@lucide/svelte";
  import { math, slug, name, guide } from "./edition";
  import {
    bank,
    find,
    team,
    defaults,
    act,
    rank,
    projector,
    remaining,
    restore,
    round,
    start,
    csv,
    type Game,
    type Team,
    type Settings,
    type Board,
    type Action,
  } from "./game";
  import Setup from "./Setup.svelte";
  import Stage from "./Stage.svelte";
  import Face from "./Face.svelte";
  const params = new URLSearchParams(location.search);
  const viewer = params.get("tela") === "jogadores";
  const key = slug + "-partida-v2",
    bus = slug + "-projecao-v2";
  let sound = $state(read(slug + "-som", true)),
    fullscreen = $state(false);
  let ready = $state(false),
    setup = $state(false),
    message = $state(""),
    modal = $state("");
  let game = $state.raw<Game | null>(null),
    screen = $state.raw<Board | null>(null);
  let saved = $state.raw<Game | null>(null);
  let options = $state<Settings>({ ...defaults }),
    teams = $state<Team[]>([team(0), team(1), team(2)]);
  let view = $derived<Board | null>(viewer ? screen : game);
  let timer: ReturnType<typeof setTimeout>,
    channel: BroadcastChannel | undefined,
    window2: Window | null = null;
  let rows = $derived(view ? rank(view) : []);
  let time = $state(0),
    interrupted = $state(false);
  const guideTitle = "Como jogar";
  function notify(m: string) {
    message = m;
    clearTimeout(timer);
    timer = setTimeout(() => (message = ""), 3200);
  }
  const studio = viewer
    ? null
    : new Studio(() =>
        notify("Não foi possível tocar o áudio. A partida pode continuar."),
      );
  const savedLevel = (id: string, initial: number) => {
    const n = read(slug + id, initial);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : initial;
  };
  let music = $state(savedLevel("-musica", 32));
  let effects = $state(savedLevel("-efeitos", 64));
  let urgency = $state(read(slug + "-suspense", true));
  let hidden = $state(false);
  function volume() {
    studio?.settings(sound && !hidden, music, effects);
  }
  function toggleSound() {
    sound = !sound;
    if (sound && !music && !effects) {
      music = 32;
      effects = 64;
    }
    volume();
    studio?.unlock();
  }
  $effect(() => {
    if (viewer) return;
    pref(slug + "-som", sound);
    pref(slug + "-musica", music);
    pref(slug + "-efeitos", effects);
    pref(slug + "-suspense", urgency);
    volume();
  });
  const soundtrack = $derived.by((): Track | null => {
    if (modal === "audio" || !game) return "abertura";
    if (game.phase === "play")
      return urgency && game.settings.seconds > 0 && time <= 10000
        ? "suspense"
        : "rodada";
    if (game.phase === "cards" && game.flipped < 0) return "suspense";
    if (game.phase === "end") return "vitoria";
    return null;
  });
  $effect(() => {
    studio?.track(soundtrack);
  });
  function project() {
    if (viewer) return;
    const board = game ? projector(game) : null;
    pref(bus, board);
    channel?.postMessage({ board });
  }
  function receive(v: Board | null) {
    screen = v;
    time = v ? remaining(v) : 0;
  }
  function commit(g: Game) {
    game = g;
    saved = g;
    time = remaining(g);
    try {
      localStorage.setItem(key, JSON.stringify(g));
    } catch {
      notify("Sem espaço para salvar. Exporte o placar ao terminar.");
    }
    project();
  }
  function top() {
    tick().then(() => {
      document.querySelector("main")?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  function change(action: Action, value = 0) {
    if (viewer || !game) return;
    const g = structuredClone(game);
    if (!act(g, action, value)) return;
    const moved =
      g.phase !== game.phase ||
      g.turn !== game.turn ||
      g.current !== game.current ||
      action === "next";
    if (g.phase === "reveal" && game.phase !== "reveal")
      studio?.cue(
        g.last?.choice === -1 ? "esgotado" : g.last?.points ? "acerto" : "erro",
      );
    else if (g.phase === "end" && game.phase !== "review")
      studio?.cue("aplausos");
    else if (g.phase === "review" && action === "answer")
      studio?.cue(
        g.reviewChoice === find(g.mistakes[g.reviewIndex]).answer
          ? "acerto"
          : "erro",
      );
    else if (action === "vote" || action === "pick") studio?.cue("voto");
    else if (action === "flip") studio?.cue("carta");
    else if (action === "skip") studio?.cue("pular");
    else if (action === "cards" || action === "plates" || action === "crowd")
      studio?.cue("ajuda");
    else if (action === "next" || action === "resume") studio?.cue("proxima");
    commit(g);
    if (moved) top();
  }
  function clock() {
    if (!view || view.phase !== "play" || !view.deadline) return;
    const prev = Math.ceil(time / 1000);
    time = remaining(view);
    if (!time && !viewer) change("tick");
    else if (prev !== Math.ceil(time / 1000) && time > 0 && time <= 5000)
      studio?.cue("tempo");
  }
  function begin(confirmed = false) {
    if (saved && saved.phase !== "end" && !confirmed) {
      modal = "replace";
      return;
    }
    try {
      const g = start($state.snapshot(teams), $state.snapshot(options));
      modal = "";
      setup = false;
      message = "";
      commit(g);
      studio?.cue("proxima");
      top();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  function resume() {
    if (saved) {
      commit(saved);
      top();
    }
  }
  function home() {
    if (game) {
      teams = game.players.map(({ name, face, color }) => ({
        name,
        face,
        color,
      }));
      options = { ...game.settings, first: 0 };
    }
    game = null;
    setup = false;
    modal = "";
    project();
    top();
  }
  function show(kind: string) {
    interrupted = game?.phase === "play";
    if (interrupted) change("pause");
    modal = kind;
  }
  function close() {
    modal = "";
    if (interrupted && game?.phase === "pause") change("resume");
    interrupted = false;
  }
  function end() {
    modal = "";
    interrupted = false;
    change("finish");
    top();
  }
  function telão() {
    if (window2 && !window2.closed) {
      window2.focus();
      project();
      return;
    }
    project();
    window2 = window.open(
      "/?tela=jogadores",
      slug + "-tela",
      "popup,width=1190,height=740",
    );
    if (!window2) notify("Permita janelas pop-up para abrir o telão.");
    else notify("Arraste a outra janela para o projetor e use tela cheia.");
  }
  function handleKey(e: KeyboardEvent) {
    if (
      viewer ||
      !game ||
      modal ||
      e.repeat ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (e.key.toLowerCase() === "m") {
      toggleSound();
      return;
    }
    if (/^[1-4]$/.test(e.key)) {
      change(
        game.phase === "cards"
          ? "pick"
          : game.phase === "plates"
            ? "vote"
            : "answer",
        Number(e.key) - 1,
      );
      return;
    }
    if (e.key === "Escape" && game.phase === "play") {
      change("pause");
      return;
    }
    if (
      e.target instanceof HTMLButtonElement ||
      e.target instanceof HTMLAnchorElement
    )
      return;
    if (e.code === "Space" && ["play", "pause"].includes(game.phase)) {
      e.preventDefault();
      change(game.phase === "pause" ? "resume" : "pause");
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (game.phase === "cards" && game.flipped === -1) change("flip");
      else if (["cards", "crowd", "plates", "pause"].includes(game.phase))
        change("resume");
      else change("next");
    }
  }
  function leave() {
    if (game?.phase === "play") change("pause");
  }
  onMount(() => {
    ready = true;
    const gesture = () => studio?.unlock();
    const visibility = () => {
      hidden = document.hidden && (!window2 || window2.closed);
    };
    if (studio) {
      document.addEventListener("click", gesture, true);
      document.addEventListener("keydown", gesture, true);
      document.addEventListener("visibilitychange", visibility);
    }
    if ("BroadcastChannel" in window) channel = new BroadcastChannel(bus);
    if (viewer) {
      receive(read<Board | null>(bus, null));
      if (channel)
        channel.onmessage = (e) => {
          if ("board" in e.data) receive(e.data.board);
        };
      channel?.postMessage({ sync: true });
    } else {
      saved =
        restore(read(key, null)) ?? restore(read(slug + "-partida-v1", null));
      if (channel)
        channel.onmessage = (e) => {
          if (e.data?.sync) project();
        };
      project();
    }
    const update = (e: StorageEvent) => {
      if (viewer && e.key === bus) receive(read(bus, null));
    };
    window.addEventListener("storage", update);
    const check = setInterval(clock, 125);
    return () => {
      document.removeEventListener("click", gesture, true);
      document.removeEventListener("keydown", gesture, true);
      document.removeEventListener("visibilitychange", visibility);
      studio?.dispose();
      clearInterval(check);
      clearTimeout(timer);
      channel?.close();
      window.removeEventListener("storage", update);
    };
  });
</script>

<svelte:window onkeydown={handleKey} onpagehide={leave} />
<svelte:document
  onfullscreenchange={() => (fullscreen = !!document.fullscreenElement)}
/>
<div class="set" aria-hidden="true">
  <div class="lights"></div>
  <div class="floor"></div>
</div>
<header class="between">
  <div class="brand">
    <span>Show do <em>Burrão</em></span>{#if math}<small>
        Edição Matemática
      </small>{/if}
  </div>
  <div class="row tight">
    {#if !viewer}
      {#if game && game.phase !== "end"}<button
          class="flat icon"
          title="Encerrar partida"
          aria-label="Encerrar partida"
          onclick={() => show("end")}
        >
          <Flag />
        </button>{/if}
      <button
        class="project"
        title="Abrir telão"
        aria-label="Abrir telão"
        onclick={telão}
      >
        <MonitorPlay /><span>Abrir telão</span>
      </button>
      <button
        class="flat icon"
        title="Música e efeitos"
        aria-label="Música e efeitos"
        onclick={() => show("audio")}
      >
        {#if sound && (music || effects)}<Volume2 />{:else}<VolumeX />{/if}
      </button>
      <button
        class="flat icon"
        title={guideTitle}
        aria-label={guideTitle}
        onclick={() => show("guide")}
      >
        <CircleHelp />
      </button>
    {:else}<span class="tag desktop"><Monitor />Telão</span>{/if}
    <button
      class="flat icon"
      title="Tela cheia"
      aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
      onclick={full}
    >
      {#if fullscreen}<Minimize />{:else}<Maximize />{/if}
    </button>
  </div>
</header>
<main tabindex="-1" class={{ viewer }}>
  {#if !ready}
    <p class="center">Preparando o palco…</p>
  {:else if view}
    {#if view.phase === "end"}
      <section class="finish enter center">
        <div class="tag center"><Trophy />Placar final</div>
        <h1>
          {#if rows[0].score === rows[1].score}Empate em primeiro lugar!{:else}{rows[0]
              .name} venceu!{/if}
        </h1>
        <div class={["podium", { duo: rows.length === 2 }]}>
          {#each rows.slice(0, 3) as t}
            <div
              class={[
                "winner",
                {
                  first: t.score === rows[0].score,
                  second: rows.findIndex((a) => a.score === t.score) === 1,
                },
              ]}
            >
              <Face team={t} />
              <div class="step">
                <strong>
                  {rows.findIndex((a) => a.score === t.score) + 1}º
                </strong><b>{t.name}</b><span>{t.score} pts</span>
              </div>
            </div>
          {/each}
        </div>
        {#each rows.slice(3) as t}
          <div class="rankline row">
            <b>{rows.findIndex((a) => a.score === t.score) + 1}º</b><Face
              team={t}
            /><strong>{t.name}</strong><b>{t.score} pts</b>
          </div>
        {/each}
        {#if !viewer && game}
          <div class="row wrap center endButtons">
            <button
              class="primary big"
              onclick={() => {
                home();
                setup = true;
              }}
            >
              <RotateCcw />Jogar de novo
            </button>
            {#if game.mistakes.length}<button onclick={() => change("review")}>
                <BookOpen />Revisar erros ({game.mistakes.length})
              </button>{/if}
            <button onclick={() => show("history")}>
              <History />Histórico
            </button>
            <button
              onclick={() =>
                game &&
                download(slug + ".csv", csv(game), "text/csv;charset=utf-8")}
            >
              <Download />Exportar CSV
            </button>
            <button class="flat" onclick={home}>Início</button>
          </div>
        {/if}
      </section>
    {:else}
      <Stage g={view} {viewer} {change} {time} scores={() => show("scores")} />
    {/if}
  {:else if setup && !viewer}
    <Setup bind:teams bind:options back={home} begin={() => begin()} />
  {:else}
    <section class="welcome enter">
      <div class="headline">
        <div class="tag">
          <Star fill="currentColor" />{viewer
            ? "Telão da turma"
            : "Quiz em equipes"}
        </div>
        <h1>Show do <strong>Burrão</strong></h1>
        {#if math}<div class="ribbon">Edição Matemática</div>{/if}
      </div>
      <div class="host-art">
        <div class="halo"></div>
        <div class="host"></div>
        <div class="desk"><Star fill="currentColor" /></div>
      </div>
      <div class="intro">
        {#if viewer}<h2>Aguardando a partida…</h2>
          <p>Prepare as equipes!</p>
        {:else}
          <p>
            {math
              ? "Lógica, números e curiosidades. Qual equipe vai decifrar os desafios?"
              : "Pegadinhas, humor e conhecimento. Qual equipe vai levar o troféu?"}
          </p>
          <div class="row wrap launch">
            {#if saved}<button class="big primary" onclick={resume}>
                <History />{saved.phase === "end"
                  ? "Último placar"
                  : "Retomar partida"}
              </button>{/if}
            <button
              class={saved ? "big" : "primary big"}
              onclick={() => {
                setup = true;
                top();
              }}
            >
              <Play fill="currentColor" />{saved
                ? "Nova partida"
                : "Preparar partida"}
            </button>
            {#if !saved}<button class="big" onclick={() => show("guide")}>
                <BookOpen />Como jogar
              </button>{/if}
          </div>
          <div class="facts row">
            <span><Layers />{bank.length} perguntas</span><span>
              <Users />2 a 5 equipes
            </span><span><Sparkles />4 ajudas</span>
          </div>
        {/if}
      </div>
    </section>
  {/if}
</main>
{#if modal}
  <Dialog
    title={modal === "audio"
      ? "Música e efeitos"
      : modal === "guide"
        ? guideTitle
        : modal === "end"
          ? "Encerrar partida?"
          : modal === "history"
            ? "Histórico da partida"
            : modal === "scores"
              ? "Placar parcial"
              : "Começar outra partida?"}
    wide={modal === "history"}
    {close}
  >
    {#if modal === "audio"}
      <div class="stack mixer">
        <button
          class="flat switch between"
          role="switch"
          aria-checked={sound}
          onclick={toggleSound}
        >
          <span class="row">
            {#if sound}<Volume2 />{:else}<VolumeX />{/if}Som do jogo
          </span><i></i>
        </button>
        <label>
          <span class="between">
            <span class="row"><Music2 />Música</span><b>{music}%</b>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            disabled={!sound}
            aria-label="Volume da música"
            bind:value={music}
            oninput={() => studio?.unlock()}
          />
        </label>
        <label>
          <span class="between">
            <span class="row"><AudioLines />Efeitos</span><b>{effects}%</b>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            disabled={!sound}
            aria-label="Volume dos efeitos"
            bind:value={effects}
            onchange={() => {
              volume();
              studio?.unlock();
              studio?.cue("carta");
            }}
          />
        </label>
        <button
          class="flat switch between"
          role="switch"
          disabled={!sound || !music}
          aria-checked={urgency}
          onclick={() => (urgency = !urgency)}
        >
          <span class="row"><Timer />Suspense nos 10 s finais</span><i></i>
        </button>
        <p>
          Use M durante a partida para ligar ou desligar o som. O áudio sai
          apenas na janela do professor.
        </p>
        <div class="row">
          <button
            disabled={!sound || !effects}
            onclick={() => studio?.cue("acerto")}
          >
            Testar efeito
          </button><button class="primary" onclick={close}>
            {interrupted ? "Retomar" : "Concluir"}
          </button>
        </div>
      </div>
    {:else if modal === "guide"}
      <div class="stack help">
        <h3>1. Prepare o palco</h3>
        <p>
          Forme de duas a cinco equipes. Em cada rodada, todas respondem uma
          vez. O acerto soma os pontos escolhidos e o erro não desconta.
        </p>
        <h3>2. Ouça a equipe</h3>
        <p>
          Toque na resposta ou use 1 a 4. Espaço pausa e retoma. Enter avança
          depois da explicação. Cada ajuda pode ser usada uma vez por equipe.
        </p>
        <p>
          <b>Pular</b> troca a pergunta. <b>Cartas</b> elimina de zero a três
          alternativas erradas. Com <b>Placas</b>, conte os votos da turma. Na
          <b>Galera</b>, abra uma discussão.
        </p>
        <h3>3. Projete e revise</h3>
        <p>
          Use <b>Abrir telão</b> no computador. Mova a nova janela para o projetor
          no modo de área de trabalho estendida. A turma vê a partida, sem os controles
          do professor. Revise os erros ao final, sem mudar a pontuação.
        </p>
        <a href={guide} target="_blank" rel="noreferrer">
          Guia de aula e materiais ↗
        </a>
      </div>
    {:else if modal === "history" && game}
      <div class="stack history">
        {#each game.log as entry}
          <details>
            <summary>
              {entry.round}ª rodada · {game.players[entry.player].name} · {entry.points}
              pts
            </summary>
            <h3>{find(entry.id).text}</h3>
            <p>
              Resposta da equipe <b>
                {find(entry.id).options[entry.choice] ?? "Tempo esgotado"}
              </b>
            </p>
            <p>
              Gabarito <b>{find(entry.id).options[find(entry.id).answer]}</b>
            </p>
            <p>{find(entry.id).explanation}</p>
          </details>
        {:else}<p>Nenhuma resposta registrada.</p>{/each}
        {#if game.skipped.length}<h3>Perguntas puladas</h3>
          {#each game.skipped as id}<p>{find(id).text}</p>{/each}{/if}
      </div>
    {:else if modal === "scores" && view}
      <div class="stack">
        {#each rank(view) as t}<div class="rankline row">
            <Face team={t} /><strong>{t.name}</strong><b>{t.score} pts</b>
          </div>{/each}
      </div>
    {:else}
      <div class="stack">
        <p>
          {modal === "end"
            ? "As respostas já registradas vão definir o placar final."
            : "A partida em andamento será substituída."}
        </p>
        <button
          class="primary"
          onclick={() => (modal === "end" ? end() : begin(true))}
        >
          {modal === "end" ? "Ver placar final" : "Substituir partida"}
        </button><button onclick={close}>Cancelar</button>
      </div>
    {/if}
  </Dialog>
{/if}
{#if message}<div class="toast" role="status">{message}</div>{/if}
