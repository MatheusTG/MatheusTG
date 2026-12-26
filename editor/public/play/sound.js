// Effects and music made by the browser itself: there are no sound files.

const stepAt = (tempo) => 60 / tempo / 4; // a sixteenth note

// The same song changes key, speed and instrument in each world.
const MOODS = {
  endless: { shift: 0, tempo: 116, lead: "triangle" },
  sheet: { shift: 3, tempo: 112, lead: "triangle" },
  server: { shift: -4, tempo: 102, lead: "sine" },
  network: { shift: 2, tempo: 124, lead: "square" },
  memory: { shift: -7, tempo: 110, lead: "triangle" },
  production: { shift: -2, tempo: 132, lead: "square" },
};
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

// One bar per chord: the bass note, then the notes of the arpeggio.
const CHORDS = [
  [45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62],
  [45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64],
];
const ARPEGGIO = [1, 2, 3, 2, 1, 3, 2, 3];
const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0];
// The melody in eighth notes; 0 is a rest.
const MELODY = [
  76, 0, 74, 72, 0, 69, 0, 72, 77, 0, 76, 72, 0, 69, 0, 0,
  76, 0, 79, 76, 0, 72, 0, 74, 74, 0, 71, 67, 0, 71, 74, 0,
  76, 0, 74, 72, 0, 69, 0, 72, 81, 0, 79, 77, 0, 76, 0, 72,
  74, 0, 77, 81, 0, 77, 0, 74, 76, 0, 71, 68, 0, 71, 76, 0,
];

/** Every instrument, playing at the times it is told. */
export function createBand(context, music, effects) {
  const hiss = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function envelope(out, at, length, volume) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(out);
    return gain;
  }

  function tone(out, at, { shape = "square", from, to = from, length, volume }) {
    const wave = context.createOscillator();
    wave.type = shape;
    wave.frequency.setValueAtTime(from, at);
    if (to !== from) wave.frequency.exponentialRampToValueAtTime(to, at + length);
    wave.connect(envelope(out, at, length, volume));
    wave.start(at);
    wave.stop(at + length + 0.02);
  }

  function noise(out, at, { kind = "highpass", pitch, length, volume }) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = hiss;
    filter.type = kind;
    filter.frequency.value = pitch;
    source.connect(filter).connect(envelope(out, at, length, volume));
    source.start(at);
    source.stop(at + length + 0.02);
  }

  /** One sixteenth of the song. The layers come in one by one, from 1 to 4. */
  function beat(count, at, layers, isBoss = false, { shift, tempo, lead } = MOODS.endless) {
    const step = count % 16, bar = Math.floor(count / 16) % 8, STEP = stepAt(tempo);
    const chord = CHORDS[bar].map((note) => note + shift);
    if (BASS[step]) tone(music, at, { shape: "triangle", from: hertz(chord[0]), length: STEP * 2.4, volume: 0.34 });
    if (step % 2 === 0) {
      tone(music, at, { from: hertz(chord[ARPEGGIO[step / 2]] + 12), length: STEP * 1.5, volume: 0.045 });
    }
    if (isBoss) {
      if (step % 2 === 0) tone(music, at, { shape: "sawtooth", from: hertz(chord[0] - (step % 8 === 6 ? 11 : 12)), length: STEP * 1.6, volume: 0.13 });
      if (step % 8 === 4) noise(music, at, { kind: "bandpass", pitch: 900, length: 0.12, volume: 0.25 });
    }
    if (layers >= 2) {
      if (step % 4 === 0) tone(music, at, { shape: "sine", from: 150, to: 42, length: 0.16, volume: 0.5 });
      if (step % 4 === 2) noise(music, at, { pitch: 7500, length: 0.045, volume: 0.09 });
    }
    if (layers >= 3) {
      if (step === 4 || step === 12) noise(music, at, { kind: "bandpass", pitch: 1900, length: 0.13, volume: 0.24 });
      const note = step % 2 === 0 && MELODY[bar * 8 + step / 2];
      if (note) tone(music, at, { shape: "triangle", shape: lead, from: hertz(note + shift), length: STEP * 3, volume: lead === "square" ? 0.05 : 0.17 });
    }
    if (layers >= 4) {
      if (step % 2 === 1) noise(music, at, { pitch: 9500, length: 0.03, volume: 0.05 });
      if (step % 8 === 6) tone(music, at, { shape: "sawtooth", from: hertz(chord[2]), length: STEP * 1.6, volume: 0.05 });
    }
  }

  const tune = (at, notes, gap, sound) => notes.forEach((note, i) => tone(effects, at + i * gap, { from: hertz(note), ...sound }));
  const EFFECTS = {
    shot: (at) => tone(effects, at, { from: 880, to: 330, length: 0.07, volume: 0.05 }),
    null: (at) => tone(effects, at, { from: 330, to: 90, length: 0.13, volume: 0.12 }),
    dup: (at) => tune(at, [69, 64], 0.05, { length: 0.08, volume: 0.1 }),
    mini: (at) => tone(effects, at, { from: 620, to: 260, length: 0.08, volume: 0.09 }),
    out: (at) => tone(effects, at, { shape: "sawtooth", from: 1200, to: 130, length: 0.2, volume: 0.1 }),
    cache: (at) => tone(effects, at, { from: 260, to: 120, length: 0.16, volume: 0.12 }),
    code: (at) => tune(at, [80, 73, 78], 0.035, { length: 0.05, volume: 0.09 }),
    hop: (at) => tone(effects, at, { from: 420, to: 1500, length: 0.08, volume: 0.06 }),
    leak: (at) => tone(effects, at, { shape: "sine", from: 520, to: 70, length: 0.26, volume: 0.22 }),
    thief: (at) => tune(at, [76, 79, 83], 0.05, { shape: "triangle", length: 0.12, volume: 0.2 }),
    reveal: (at) => tone(effects, at, { shape: "sawtooth", from: 160, to: 520, length: 0.14, volume: 0.13 }),
    mimic: (at) => tone(effects, at, { shape: "sawtooth", from: 500, to: 90, length: 0.17, volume: 0.1 }),
    rare: (at) => tune(at, [88, 92, 95, 100], 0.09, { shape: "triangle", length: 0.2, volume: 0.22 }),
    zero: (at) => EFFECTS.boss(at),
    cell: (at, streak) => tone(effects, at, { shape: "triangle", from: hertz(76 + [0, 3, 5, 7, 10, 12, 15, 17][Math.min(streak, 7)]), length: 0.1, volume: 0.17 }),
    level: (at) => tune(at, [72, 76, 79, 84], 0.07, { length: 0.2, volume: 0.13 }),
    pick: (at) => tune(at, [79, 86], 0.06, { shape: "triangle", length: 0.14, volume: 0.25 }),
    warning: (at) => tune(at, [57, 51, 57, 51], 0.2, { shape: "sawtooth", length: 0.19, volume: 0.13 }),
    hurt(at) {
      tone(effects, at, { shape: "sawtooth", from: 210, to: 55, length: 0.28, volume: 0.25 });
      noise(effects, at, { kind: "lowpass", pitch: 1200, length: 0.2, volume: 0.35 });
    },
    boss(at) {
      noise(effects, at, { kind: "lowpass", pitch: 700, length: 0.45, volume: 0.6 });
      tune(at + 0.1, [60, 64, 67, 72, 76], 0.08, { length: 0.22, volume: 0.13 });
    },
    loop: (at) => EFFECTS.boss(at),
    lock: (at) => EFFECTS.boss(at),
    fork: (at) => EFFECTS.boss(at),
    volley: (at) => tone(effects, at, { shape: "sawtooth", from: 500, to: 190, length: 0.18, volume: 0.09 }),
    angry: (at) => tone(effects, at, { shape: "sawtooth", from: 90, to: 320, length: 0.45, volume: 0.2 }),
    legacy(at) {
      EFFECTS.boss(at);
      tone(effects, at, { shape: "sawtooth", from: 420, to: 28, length: 1.1, volume: 0.25 });
    },
    lane: (at) => tune(at, [81, 81, 81], 0.16, { length: 0.07, volume: 0.07 }),
    burstlane: (at) => noise(effects, at, { kind: "bandpass", pitch: 2300, length: 0.4, volume: 0.22 }),
    ring: (at) => tune(at, [52, 52, 57], 0.12, { shape: "sawtooth", length: 0.16, volume: 0.12 }),
    node: (at) => tune(at, [67, 74, 79, 86], 0.07, { shape: "triangle", length: 0.25, volume: 0.25 }),
    serverhit: (at) => tone(effects, at, { shape: "square", from: 190, to: 120, length: 0.14, volume: 0.14 }),
    thrown: (at) => noise(effects, at, { kind: "lowpass", pitch: 900, length: 0.35, volume: 0.45 }),
    crash: (at) => tone(effects, at, { shape: "sawtooth", from: 600, to: 30, length: 0.9, volume: 0.22 }),
    won: (at) => tune(at, [72, 76, 79, 84, 88, 91, 96], 0.085, { shape: "triangle", length: 0.3, volume: 0.26 }),
    star: (at) => tune(at, [84, 91], 0.06, { shape: "triangle", length: 0.25, volume: 0.24 }),
    swap: (at) => tune(at, [83, 88], 0.07, { length: 0.06, volume: 0.07 }),
    blocked: (at) => tone(effects, at, { from: 1900, to: 1500, length: 0.04, volume: 0.04 }),
    thrownbomb: (at) => tone(effects, at, { shape: "sine", from: 1300, to: 260, length: 0.5, volume: 0.16 }),
    drop(at) {
      noise(effects, at, { kind: "lowpass", pitch: 600, length: 0.8, volume: 0.8 });
      tone(effects, at, { shape: "sine", from: 150, to: 32, length: 0.7, volume: 0.45 });
    },
    loaded: (at) => tune(at, [76, 83], 0.09, { shape: "triangle", length: 0.18, volume: 0.24 }),
    explosion: (at) => noise(effects, at, { kind: "lowpass", pitch: 900, length: 0.3, volume: 0.4 }),
    link: (at) => tone(effects, at, { shape: "triangle", from: 1200, to: 1700, length: 0.05, volume: 0.05 }),
    burst: (at) => noise(effects, at, { kind: "lowpass", pitch: 1100, length: 0.14, volume: 0.14 }),
    wave(at) {
      tone(effects, at, { shape: "sine", from: 90, to: 420, length: 0.35, volume: 0.25 });
      noise(effects, at, { kind: "bandpass", pitch: 1500, length: 0.3, volume: 0.2 });
    },
    turbo: (at) => tone(effects, at, { from: 220, to: 880, length: 0.28, volume: 0.09 }),
    absorbed: (at) => tone(effects, at, { shape: "sine", from: 1300, to: 500, length: 0.25, volume: 0.25 }),
    revive: (at) => tune(at, [60, 67, 72, 79, 84], 0.09, { length: 0.25, volume: 0.13 }),
    chest: (at) => tune(at, [67, 71, 74, 79, 83, 86], 0.06, { shape: "triangle", length: 0.22, volume: 0.25 }),
    times: (at) => tune(at, [79, 84, 91], 0.05, { shape: "triangle", length: 0.14, volume: 0.22 }),
    spot: (at) => tune(at, [71, 78], 0.12, { shape: "triangle", length: 0.2, volume: 0.2 }),
    holding: (at) => tone(effects, at, { shape: "triangle", from: 330, to: 990, length: 0.9, volume: 0.14 }),
    commit: (at) => tune(at, [67, 72, 76, 79, 84, 88], 0.05, { shape: "triangle", length: 0.24, volume: 0.28 }),
    undone: (at) => tune(at + 0.12, [67, 63, 58, 51], 0.09, { length: 0.16, volume: 0.13 }),
    over: (at) => tune(at, [69, 65, 62, 57], 0.17, { shape: "triangle", length: 0.34, volume: 0.3 }),
    record: (at) => tune(at, [72, 72, 79, 76, 79, 84], 0.12, { length: 0.24, volume: 0.14 }),
  };
  const effect = (type, at, streak = 0) => EFFECTS[type]?.(at, streak);
  return { beat, effect };
}

/** The mixer: music and effects, each with its own volume, over a limiter. */
export function connect(context) {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.001;
  const all = context.createGain();
  all.gain.value = 0.7;
  limiter.connect(all).connect(context.destination);
  const effects = context.createGain();
  effects.connect(limiter);
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 16000;
  const music = context.createGain();
  music.connect(tone).connect(limiter);
  return { music, effects, tone };
}

export const layersAt = (time) => (time < 20 ? 1 : time < 45 ? 2 : time < 120 ? 3 : 4);

const GAPS = { shot: 0.09, null: 0.05, mini: 0.05, dup: 0.05, out: 0.06, cache: 0.05, code: 0.05, hop: 0.08, leak: 0.06, mimic: 0.06, reveal: 0.1, cell: 0.035, blocked: 0.12, explosion: 0.09, serverhit: 0.12, holding: 0.9, link: 0.08, burst: 0.08 };

export function createSound() {
  const wanted = read();
  const heard = {};
  let context, mixer, band, timer;
  let count = 0, next = 0, layers = 1, streak = 0, isBoss = false, mood = MOODS.endless;

  function read() {
    try { return { music: true, effects: true, ...JSON.parse(localStorage.getItem("data-keeper-sound")) }; } catch { return { music: true, effects: true }; }
  }

  function write() {
    if (!mixer) return;
    mixer.music.gain.setTargetAtTime(wanted.music ? 0.55 : 0, context.currentTime, 0.03);
    mixer.effects.gain.setTargetAtTime(wanted.effects ? 2.2 : 0, context.currentTime, 0.03);
  }

  /** Browsers only allow sound after a click or a key. */
  function wake() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!context && Context) {
      context = new Context();
      mixer = connect(context);
      band = createBand(context, mixer.music, mixer.effects);
      write();
    }
    context?.resume();
  }

  function schedule() {
    if (context.state !== "running") return;
    if (next < context.currentTime) next = context.currentTime + 0.05;
    for (; next < context.currentTime + 0.2; next += stepAt(mood.tempo)) band.beat(count++, next, layers, isBoss, mood);
  }

  function effect(type) {
    if (!context || !wanted.effects || context.state !== "running") return;
    const now = context.currentTime, since = now - (heard[type] ?? -9);
    if (since < (GAPS[type] ?? 0)) return;
    if (type === "cell") streak = since < 0.6 ? streak + 1 : 0;
    heard[type] = now;
    band.effect(type, now, streak);
  }

  return {
    wanted,
    effect,
    /** `theme` is the world, in the campaign. */
    start(theme = "endless") {
      mood = MOODS[theme];
      wake();
      if (!context) return;
      clearInterval(timer);
      [count, next, layers] = [0, context.currentTime + 0.1, 1];
      timer = setInterval(schedule, 50);
    },
    /** Goes on with the song in a run that was brought back. */
    carryOn() {
      wake();
      if (context && !timer) timer = setInterval(schedule, 50);
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
    /** The song sounds far away while a panel is open. */
    muffle(isMuffled) {
      mixer?.tone.frequency.setTargetAtTime(isMuffled ? 500 : 16000, context.currentTime, 0.08);
    },
    sleep: () => context?.suspend(),
    follow(run) {
      layers = layersAt(run.plan ? run.time * 2 + 20 : run.time);
      isBoss = run.enemies.some((enemy) => enemy.lap);
      for (const { type } of run.events) effect(type);
    },
    set(name, isOn) {
      wanted[name] = isOn;
      try { localStorage.setItem("data-keeper-sound", JSON.stringify(wanted)); } catch { /* only until the page closes */ }
      write();
    },
  };
}
