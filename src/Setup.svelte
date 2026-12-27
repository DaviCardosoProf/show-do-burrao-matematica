<script lang="ts">
  import {
    ArrowLeft,
    Users,
    SlidersHorizontal,
    Plus,
    Minus,
    Pencil,
    Play,
    Trash2,
    Check,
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
    names,
    team,
    type Team,
    type Settings,
  } from "./game";
  import { category } from "./edition";
  import Dialog from "./kit/Dialog.svelte";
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
    draft = $state<Team>(team(0)),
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
    if (teams.some((t) => t.name === next.name))
      next.name = "Equipe " + (teams.length + 1);
    teams.push(next);
    adjust();
  }
  function save() {
    draft.name = draft.name.trim();
    if (
      !draft.name ||
      teams.some(
        (t, i) =>
          i !== editing && t.name.toLowerCase() === draft.name.toLowerCase(),
      )
    )
      return;
    const other = teams.find(
      (t, i) => t.color === draft.color && i !== editing,
    );
    if (other) other.color = teams[editing].color;
    teams[editing] = { ...draft };
    editing = -1;
  }
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  let duplicated = $derived(
    !draft.name.trim() ||
      teams.some(
        (t, i) =>
          i !== editing &&
          t.name.toLowerCase() === draft.name.trim().toLowerCase(),
      ),
  );
</script>

<section class="setup enter">
  <div class="heading row">
    <button class="flat icon" aria-label="Voltar ao início" onclick={back}>
      <ArrowLeft />
    </button>
    <h1>Preparar partida</h1>
    <div class="host" aria-hidden="true"></div>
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
            draft = { ...t };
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
  <Dialog title="Editar equipe" close={() => (editing = -1)}>
    <form
      class="stack editor"
      onsubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div class="row">
        <Face team={draft} /><label class="grow">
          Nome<input
            class="fill"
            bind:value={draft.name}
            maxlength="23"
            required
          />
        </label>
      </div>
      {#if duplicated}<p role="alert">
          Use um nome diferente para cada equipe.
        </p>{/if}
      <b>Personagem</b>
      <div class="choices">
        {#each portraits as label, face}<button
            type="button"
            aria-label={label}
            aria-pressed={draft.face === face}
            onclick={() => (draft.face = face)}
          >
            <Face team={{ ...draft, face }} />
          </button>{/each}
      </div>
      <b>Cor da equipe</b>
      <div class="choices">
        {#each colors as color, k}<button
            type="button"
            class="color"
            style:background={color}
            aria-label={names[k]}
            aria-pressed={draft.color === k}
            onclick={() => (draft.color = k)}
          >
            {#if draft.color === k}<Check />{/if}
          </button>{/each}
      </div>
      <button class="primary" disabled={duplicated}>Salvar equipe</button>
      {#if teams.length > 2}<button
          type="button"
          class="flat"
          onclick={() => {
            teams.splice(editing, 1);
            editing = -1;
            adjust();
          }}
        >
          <Trash2 />Remover equipe
        </button>{/if}
    </form>
  </Dialog>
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
