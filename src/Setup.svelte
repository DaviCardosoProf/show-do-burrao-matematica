<script lang="ts">
  import {
    ArrowLeft,
    Users,
    SlidersHorizontal,
    Plus,
    Minus,
    Pencil,
    Play,
    Shuffle,
    Search,
    BookOpen,
    ArrowRight,
    ChevronRight,
  } from "@lucide/svelte";
  import {
    bank,
    questions,
    limit,
    find,
    colors,
    portraits,
    team,
    type Team,
    type Settings,
  } from "./game";
  import { category } from "./edition";
  import Dialog from "./kit/Dialog.svelte";
  import TeamEditor from "./TeamEditor.svelte";
  import Face from "./Face.svelte";
  let {
    teams = $bindable(),
    options = $bindable(),
    back,
    begin,
  }: {
    teams: Team[];
    options: Settings;
    back: () => void;
    begin: () => void;
  } = $props();
  const categories = [...new Set(bank.map((q) => q.category))];
  let max = $derived(limit(options, teams.length));
  let editing = $state(-1),
    chooser = $state(false),
    query = $state("");
  function adjust() {
    options.rounds = Math.max(
      1,
      Math.min(limit(options, teams.length), options.rounds),
    );
  }
  function add() {
    if (teams.length === 5) return;
    const next = team(
      colors.findIndex((_, i) => !teams.some((t) => t.color === i)),
    );
    next.face = portraits.findIndex((_, i) => !teams.some((t) => t.face === i));
    let i = teams.length + 1;
    while (teams.some((t) => t.name.toLowerCase() === next.name.toLowerCase()))
      next.name = "Equipe " + i++;
    teams.push(next);
    adjust();
  }
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
</script>

<section class="setup enter">
  <div class="heading row">
    <button class="flat icon" aria-label="Voltar ao início" onclick={back}>
      <ArrowLeft />
    </button>
    <h1>Preparar partida</h1>
  </div>
  <div class="columns">
    <div class="card stack">
      <div class="between">
        <h2 class="row"><Users />Equipes</h2>
        <b>{teams.length} / 5</b>
      </div>
      {#each teams as t, i}
        <button
          class="teamEdit"
          style:--team={colors[t.color]}
          aria-label={"Editar " + t.name}
          onclick={() => {
            editing = i;
          }}
        >
          <Face team={t} /><span>{t.name}</span><Pencil />
        </button>
      {/each}
      {#if teams.length < 5}<button class="add" onclick={add}>
          <Plus />Adicionar equipe
        </button>{/if}
    </div>
    <div class="card stack settings">
      <h2 class="row"><SlidersHorizontal />Configurações</h2>
      <div class="fields">
        <label>
          Categoria<select
            value={options.category}
            onchange={(e) => {
              options.category = e.currentTarget.value;
              options.first = 0;
              adjust();
            }}
          >
            <option value="">Misturadas</option>{#each categories as c}<option
                value={c}
              >
                {category(c)}
              </option>{/each}
          </select>
        </label>
        <div>
          Rodadas
          <div class="between count">
            <button
              class="icon"
              disabled={options.rounds <= 1}
              aria-label="Diminuir rodadas"
              onclick={() => options.rounds--}
            >
              <Minus />
            </button><strong>{options.rounds}</strong><button
              class="icon"
              disabled={options.rounds >= max}
              aria-label="Aumentar rodadas"
              onclick={() => options.rounds++}
            >
              <Plus />
            </button>
          </div>
        </div>
        <label>
          Tempo<select bind:value={options.seconds}>
            {#each [15, 30, 45, 60, 90, 120, 0] as n}<option value={n}>
                {n ? n + " s" : "Sem limite"}
              </option>{/each}
          </select>
        </label>
        <label>
          Por acerto<select bind:value={options.points}>
            {#each [5, 10, 20, 50, 100] as n}<option value={n}>
                {n} pts
              </option>{/each}
          </select>
        </label>
      </div>
      <button
        role="switch"
        aria-checked={options.helps}
        class="flat between switch"
        onclick={() => {
          options.helps = !options.helps;
          adjust();
        }}
      >
        Ajudas por equipe<i></i>
      </button>
      <button
        class="firstQ"
        onclick={() => {
          query = "";
          chooser = true;
        }}
      >
        <BookOpen /><span>
          {options.first
            ? "Abertura · " + find(options.first).text
            : "Escolher pergunta de abertura"}
        </span><ChevronRight />
      </button>
      <button class="primary big" disabled={max < 1} onclick={begin}>
        <Play fill="currentColor" />Iniciar partida
      </button>
      <small class="center">
        {teams.length * options.rounds} perguntas · {options.rounds} por equipe{options.helps
          ? " · 4 ajudas por equipe"
          : ""}
      </small>
    </div>
  </div>
</section>
{#if editing >= 0}
  <TeamEditor
    initial={teams[editing]}
    others={teams.filter((_, i) => i !== editing)}
    close={() => (editing = -1)}
    commit={(choice) => {
      teams[editing] = choice;
      editing = -1;
    }}
    remove={teams.length > 2
      ? () => {
          teams.splice(editing, 1);
          editing = -1;
          adjust();
        }
      : undefined}
  />
{:else if chooser}
  <Dialog wide title="Pergunta de abertura" close={() => (chooser = false)}>
    <div class="stack chooser">
      <label class="row">
        <Search /><input
          class="grow"
          type="search"
          aria-label="Buscar pergunta"
          placeholder="Buscar no enunciado"
          bind:value={query}
        />
      </label>
      <button
        class="primary"
        onclick={() => {
          options.first = 0;
          chooser = false;
        }}
      >
        <Shuffle />Sortear todas
      </button>
      {#each questions(options.category).filter( (q) => norm(q.text).includes(norm(query)) ) as q}
        <button
          class="between"
          onclick={() => {
            options.first = q.id;
            chooser = false;
          }}
        >
          <span>
            <small>{category(q.category)} · {q.difficulty}</small>{q.text}
          </span><ArrowRight />
        </button>
      {:else}<p>Nenhuma pergunta encontrada nessa categoria.</p>{/each}
    </div>
  </Dialog>
{/if}
