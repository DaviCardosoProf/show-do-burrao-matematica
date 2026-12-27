export type Track = "abertura" | "rodada" | "suspense" | "vitoria";
type Sample = "acerto" | "erro" | "carta" | "tempo" | "aplausos";
type Clip = Track | Sample;
export type Cue = Sample | "esgotado" | "pular" | "voto" | "proxima" | "ajuda";
const samples: Sample[] = ["acerto", "erro", "carta", "tempo", "aplausos"];
const levels: Record<Track, number> = {
  abertura: 0.78,
  rodada: 0.6,
  suspense: 0.65,
  vitoria: 0.92,
};
const mix: Record<Cue, [Sample, number, number, number?][]> = {
  acerto: [["acerto", 1, 1]],
  erro: [["erro", 1, 0.75]],
  carta: [["carta", 0.88, 0.8]],
  voto: [["tempo", 1.55, 0.4]],
  ajuda: [["carta", 1.14, 0.64]],
  tempo: [["tempo", 1, 0.68]],
  esgotado: [
    ["tempo", 0.86, 0.8],
    ["tempo", 0.58, 0.8, 0.12],
    ["erro", 0.68, 0.47, 0.18],
  ],
  aplausos: [["aplausos", 1, 0.63, 0.32]],
  proxima: [["carta", 1.32, 0.6]],
  pular: [
    ["carta", 1, 0.6],
    ["carta", 1.29, 0.56, 0.105],
  ],
};

function fade(node: GainNode, value: number, duration = 0.055) {
  const t = node.context.currentTime;
  node.gain.cancelScheduledValues(t);
  node.gain.setValueAtTime(node.gain.value, t);
  node.gain.linearRampToValueAtTime(value, t + duration);
}

// One mixer belongs to the teacher window. The projector never creates an AudioContext.
export class Studio {
  private native?: HTMLAudioElement;
  private oneShots = new Set<HTMLAudioElement>();
  private ctx?: AudioContext;
  private music?: GainNode;
  private effects?: GainNode;
  private current?: { source: AudioBufferSourceNode; fader: GainNode };
  private buffers = new Map<Clip, Promise<AudioBuffer>>();
  private wanted: Track | null = null;
  private playing: Track | null = null;
  private revision = 0;
  private master = true;
  private musicLevel = 0;
  private effectLevel = 0;
  private warned = false;
  private heard = false;
  private pendingEffects = 0;
  private report: () => void;
  constructor(report: () => void) {
    this.report = report;
  }
  private fail() {
    if (!this.warned) {
      this.warned = true;
      this.report();
    }
  }
  private buffer(clip: Clip) {
    const cache = this.buffers.get(clip);
    if (cache) return cache;
    const ctx = this.ctx!;
    const task = fetch("/audio/" + clip + ".mp3")
      .then((r) => {
        if (!r.ok) throw Error("Áudio indisponível");
        return r.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .catch((e) => {
        this.buffers.delete(clip);
        throw e;
      });
    this.buffers.set(clip, task);
    return task;
  }
  // Must run inside a real user gesture, including on iOS.
  unlock() {
    if (!this.master || (!this.musicLevel && !this.effectLevel)) return;
    try {
      if (typeof AudioContext === "undefined") {
        this.native ??= new Audio();
        this.sync();
        return;
      }
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext());
        this.music = ctx.createGain();
        this.effects = ctx.createGain();
        this.music.connect(ctx.destination);
        this.effects.connect(ctx.destination);
        this.music.gain.value = this.musicLevel;
        this.effects.gain.value = this.effectLevel;
        for (const name of samples) void this.buffer(name).catch(() => {});
      }
      if (this.ctx.state !== "running")
        void this.ctx.resume().catch(() => this.fail());
      this.sync();
    } catch {
      this.fail();
    }
  }
  settings(enabled: boolean, music: number, effects: number) {
    this.master = enabled;
    this.musicLevel = music / 100;
    this.effectLevel = effects / 100;
    if (!enabled || !effects) {
      this.pendingEffects++;
      for (const sound of this.oneShots) sound.pause();
      this.oneShots.clear();
    }
    if (this.music) fade(this.music, enabled ? this.musicLevel : 0);
    if (this.effects) fade(this.effects, enabled ? this.effectLevel : 0);
    this.sync();
  }
  track(next: Track | null) {
    if (next !== "vitoria") this.heard = false;
    this.wanted = next;
    this.sync();
  }
  private sync() {
    const ctx = this.ctx;
    const next = this.master && this.musicLevel ? this.wanted : null;
    if (this.native) {
      const audio = this.native;
      if (next) audio.volume = this.musicLevel * levels[next];
      if (next === this.playing) return;
      audio.pause();
      this.playing = next;
      if (!next || (next === "vitoria" && this.heard)) return;
      audio.src = "/audio/" + next + ".mp3";
      audio.loop = next !== "vitoria";
      void audio
        .play()
        .then(() => {
          if (this.playing === "vitoria" && next === "vitoria")
            this.heard = true;
        })
        .catch((e) => {
          if (e.name !== "AbortError" && this.playing === next) {
            this.playing = null;
            this.fail();
          }
        });
      return;
    }
    if (!ctx) return;
    if (next === this.playing) return;
    const revision = ++this.revision;
    if (this.current) {
      fade(this.current.fader, 0, 0.18);
      this.current.source.stop(ctx.currentTime + 0.22);
      this.current = undefined;
    }
    this.playing = next;
    if (!next || (next === "vitoria" && this.heard)) return;
    void this.buffer(next)
      .then((data) => {
        if (revision !== this.revision) return;
        const source = ctx.createBufferSource(),
          fader = ctx.createGain();
        source.buffer = data;
        source.loop = next !== "vitoria";
        if (!source.loop) this.heard = true;
        fader.gain.value = 0;
        source.connect(fader).connect(this.music!);
        this.current = { source, fader };
        source.onended = () => {
          source.disconnect();
          fader.disconnect();
          if (this.current?.source === source) this.current = undefined;
        };
        fade(fader, levels[next], next === "vitoria" ? 0.04 : 0.27);
        source.start();
      })
      .catch(() => {
        if (revision === this.revision) {
          this.playing = null;
          this.fail();
        }
      });
  }
  cue(name: Cue) {
    const ctx = this.ctx;
    if (!this.master || !this.effectLevel) return;
    if (this.native) {
      const version = this.pendingEffects;
      for (const [clip, rate, amount, delay = 0] of mix[name]) {
        const play = () => {
          if (version !== this.pendingEffects) return;
          const fx = new Audio("/audio/" + clip + ".mp3");
          this.oneShots.add(fx);
          fx.onended = () => {
            this.oneShots.delete(fx);
          };
          fx.volume = this.effectLevel * amount;
          fx.playbackRate = rate;
          fx.preservesPitch = false;
          void fx.play().catch((e) => {
            this.oneShots.delete(fx);
            if (e.name !== "AbortError") this.fail();
          });
        };
        if (delay) setTimeout(play, delay * 1000);
        else play();
      }
      return;
    }
    if (!ctx) return;
    const version = this.pendingEffects,
      at = ctx.currentTime;
    for (const [clip, rate, amount, delay = 0] of mix[name]) {
      void this.buffer(clip)
        .then((data) => {
          if (version !== this.pendingEffects || ctx.currentTime - at > 0.55)
            return;
          const source = ctx.createBufferSource(),
            g = ctx.createGain();
          source.buffer = data;
          source.playbackRate.value = rate;
          g.gain.value = amount;
          source.connect(g).connect(this.effects!);
          source.onended = () => {
            source.disconnect();
            g.disconnect();
          };
          source.start(Math.max(ctx.currentTime, at + delay));
        })
        .catch(() => this.fail());
    }
  }
  dispose() {
    this.pendingEffects++;
    this.revision++;
    this.native?.pause();
    for (const sound of this.oneShots) sound.pause();
    this.oneShots.clear();
    this.buffers.clear();
    void this.ctx?.close().catch(() => {});
  }
}
