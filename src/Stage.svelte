<script lang="ts">
  import {
    Pause,
    Play,
    Timer,
    Trophy,
    SkipForward,
    Users,
    GalleryHorizontalEnd,
    Layers,
    Check,
    X,
    Star,
    ArrowRight,
    Hand,
    Infinity as InfinityIcon,
    Flag,
    Clock3,
    CircleCheck,
    Megaphone,
    RefreshCw,
    CheckCircle2,
  } from "@lucide/svelte";
  import {
    type Board,
    type Action,
    type Aid,
    round,
    player,
    find,
    colors,
    done,
  } from "./game";
  import { category } from "./edition";
  import Face from "./Face.svelte";
  let {
    g,
    viewer,
    change,
    time,
    scores,
  }: {
    g: Board;
    viewer: boolean;
    change: (action: Action, n?: number) => void;
    time: number;
    scores: () => void;
  } = $props();
  let current = $derived(player(g)),
    review = $derived(g.phase === "review");
  let question = $derived(find(review ? g.mistakes[g.reviewIndex] : g.current));
  let result = $derived(review ? g.reviewChoice : (g.last?.choice ?? null));
  let success = $derived(result === question.answer);
  let timed = $derived(g.settings.seconds > 0);
  let short = $derived(
    question.text.length > 68 || question.options.some((t) => t.length > 30),
  );
  let total = $derived(g.votes.reduce((n, i) => n + i, 0));
  const aids: [Aid, string, typeof Star][] = [
    ["skip", "Pular", SkipForward],
    ["plates", "Placas", GalleryHorizontalEnd],
    ["cards", "Cartas", Layers],
    ["crowd", "Galera", Users],
  ];
</script>

{#key g.phase + "-" + question.id}
  <section
    class={["stage", "enter", { short }]}
    style:--team={colors[current.color]}
  >
    <div class="hud between">
      {#if review}
        <span class="badge">
          <RefreshCw />Revisão {g.reviewIndex + 1} de {g.mistakes.length}
        </span>
        <b>Sem pontuação</b>
      {:else}
        <div class="row turn">
          <span class="badge">
            <span>Rodada</span>
            {round(g)} de {g.settings.rounds}
          </span>
          <div class="team"><Face team={current} /><b>{current.name}</b></div>
        </div>
        <div class="row tools">
          {#if viewer}<b class="miniScore"><Trophy />{current.score} pts</b>
          {:else}<button
              class="miniScore"
              aria-label={"Ver placar · " + current.score + " pts"}
              title="Ver placar"
              onclick={scores}
            >
              <Trophy />{current.score} pts
            </button>{/if}
          {#if g.phase === "play"}
            <div
              class={["clock", { urgent: timed && time <= 5000 }]}
              role="timer"
              aria-label={timed
                ? Math.ceil(time / 1000) + " segundos"
                : "Sem limite"}
              style:--percent={(timed
                ? time / (g.settings.seconds * 1000)
                : 1) *
                360 +
                "deg"}
            >
              {#if timed}{Math.ceil(time / 1000)}<small>
                  s
                </small>{:else}<InfinityIcon />{/if}
            </div>
            {#if !viewer}<button
                class="icon"
                title="Pausar"
                aria-label="Pausar"
                onclick={() => change("pause")}
              >
                <Pause fill="currentColor" />
              </button>{/if}
          {:else if g.phase !== "reveal"}<span class="stopped">
              <Pause fill="currentColor" />Tempo pausado
            </span>{/if}
        </div>
      {/if}
    </div>
    {#if g.phase === "pause"}
      <div class="pauseView center stack">
        <Pause fill="currentColor" />
        <h1>Partida pausada</h1>
        {#if !viewer}<button
            class="primary big"
            onclick={() => change("resume")}
          >
            <Play fill="currentColor" />Continuar
          </button>{/if}
      </div>
    {:else if g.phase === "cards"}
      <div class="interlude center">
        <div class="tag center">Ajuda · Cartas</div>
        <h1>
          {g.flipped < 0
            ? "Escolha uma carta"
            : [
                "Nenhuma eliminada",
                "Uma eliminada",
                "Duas eliminadas",
                "Três eliminadas",
              ][g.flipped]}
        </h1>
        <p>
          {g.flipped < 0
            ? "A carta pode eliminar até três respostas erradas."
            : g.flipped
              ? "As alternativas apagadas saem da disputa."
              : "As quatro alternativas continuam valendo."}
        </p>
        <div class="deck">
          {#each [0, 1, 2, 3] as n}
            <button
              class={[
                "playingCard",
                { picked: g.pick === n, shown: g.pick === n && g.flipped >= 0 },
              ]}
              aria-pressed={g.pick === n}
              aria-label={"Carta " + (n + 1)}
              disabled={viewer || g.flipped >= 0}
              onclick={() => change("pick", n)}
            >
              {#if g.pick === n && g.flipped >= 0}<strong>
                  {g.flipped}
                </strong>{:else}<Star fill="currentColor" />{/if}<b>{n + 1}</b>
            </button>
          {/each}
        </div>
        {#if !viewer}
          {#if g.flipped === -1}<button
              class="primary big"
              disabled={g.pick < 0}
              onclick={() => change("flip")}
            >
              <Layers />Virar carta
            </button>
          {:else}<button class="primary big" onclick={() => change("resume")}>
              <Play fill="currentColor" />Retomar pergunta
            </button>{/if}
        {/if}
      </div>
    {:else if g.phase === "crowd" || g.phase === "plates"}
      <div class="interlude stack center">
        <div class="tag center">
          {g.phase === "crowd" ? "Ajuda da galera" : "Ajuda · Placas"}
        </div>
        <h1>
          {g.phase === "crowd" ? "Ouçam a turma!" : "Levantem as placas!"}
        </h1>
        <p class="cue">{question.text}</p>
        <div class={["poll", { crowd: g.phase === "crowd" }]}>
          {#each question.options as text, i}
            <button
              style:--votes={(total ? g.votes[i] / total : 0) * 100 + "%"}
              class={{ gone: g.eliminated.includes(i) }}
              disabled={viewer ||
                g.eliminated.includes(i) ||
                g.phase === "crowd"}
              onclick={() => change("vote", i)}
            >
              <b>{i + 1}</b><span>{text}</span>{#if g.phase === "plates"}<small>
                  {g.votes[i]}
                  {g.votes[i] === 1 ? "voto" : "votos"}
                </small>{/if}
            </button>
          {/each}
        </div>
        <p>
          {g.phase === "crowd"
            ? "Qual pista na pergunta ajuda a descartar uma resposta?"
            : viewer
              ? "Mostrem o número da resposta que escolheram."
              : "Toque na alternativa para somar um voto. A equipe decide a resposta."}
        </p>
        {#if !viewer}<div class="row wrap center">
            {#if g.phase === "plates"}<button
                disabled={!total}
                onclick={() => change("resetVotes")}
              >
                Zerar votos
              </button>{/if}
            <button class="primary big" onclick={() => change("resume")}>
              <Play fill="currentColor" />Retomar pergunta
            </button>
          </div>{/if}
      </div>
    {:else if result !== null}
      <div class={["explanation", { success }]}>
        <div class="resultTitle row center" role="status">
          {#if success}<CheckCircle2 />{:else if result === -1}<Clock3
            />{:else}<X />{/if}
          <h1>
            {success
              ? "Resposta certa!"
              : result === -1
                ? "Tempo esgotado!"
                : review
                  ? "Vamos entender?"
                  : "Quase lá!"}
          </h1>
          {#if !review}<strong>+{g.last?.points} pts</strong>{/if}
        </div>
        <div class="answerScene">
          <div class="panel solution">
            <p>{question.text}</p>
            {#if !success && result >= 0}<div class="pickedWrong">
                A equipe escolheu <b>{question.options[result]}</b>
              </div>{/if}
            <div
              class={[
                "solutionWord",
                { illustrated: question.id === 15 || question.id === 124 },
              ]}
            >
              <span class="num">{question.answer + 1}</span>
              {#if question.id === 15}O<em>
                  V
                </em>O{:else if question.id === 124}IV <ArrowRight />
                <em>V</em>{:else}{question.options[question.answer]}{/if}
            </div>
            <h2>{question.explanation}</h2>
          </div>
          <div class="host" aria-hidden="true"></div>
        </div>
        {#if !viewer}<button
            class="primary big advance"
            onclick={() => change("next")}
          >
            {review
              ? g.reviewIndex + 1 === g.mistakes.length
                ? "Voltar ao placar"
                : "Próxima revisão"
              : done(g)
                ? "Ver placar final"
                : "Próxima equipe"}<ArrowRight />
          </button>
        {/if}
      </div>
    {:else}
      <div class="panel prompt">
        <div class="tag center">{category(question.category)}</div>
        <h1>{question.text}</h1>
      </div>
      <div class="options">
        {#each question.options as text, i}
          <button
            class={["option", { gone: !review && g.eliminated.includes(i) }]}
            disabled={viewer || (!review && g.eliminated.includes(i))}
            onclick={() => change("answer", i)}
          >
            <span class="num">{i + 1}</span><span>{text}</span>
          </button>
        {/each}
      </div>
      {#if !review}
        {#if g.settings.helps}<div class="helps">
            {#each aids as [id, label, Icon]}
              <button
                title={id === "crowd" ? "Ajuda da galera" : label}
                disabled={viewer || current.used.includes(id)}
                class={{ used: current.used.includes(id) }}
                onclick={() => change(id)}
              >
                <Icon /><span>
                  {label}
                </span>{#if current.used.includes(id)}<Check />{/if}
              </button>
            {/each}
          </div>{/if}
        {#if g.flipped !== -1}<small class="center">
            {g.flipped === 0
              ? "A carta manteve as quatro alternativas."
              : g.flipped === 1
                ? "Uma alternativa eliminada."
                : g.flipped + " alternativas eliminadas."}
          </small>{/if}
      {/if}
    {/if}
  </section>
{/key}
