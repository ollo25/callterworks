// Mesure de sonie : rend chaque son avec OfflineAudioContext (même moteur que le jeu), après le limiteur.
// Sonie = RMS maximal sur une fenêtre glissante (LOUDNESS.windowSeconds), en dBFS. Ce n'est PAS du LUFS.
// Résultat affiché et dans window.__loudness.
import { allFiles, createEngine, loadBuffers } from '../../src/audio/engine.ts';
import type { BufferMap } from '../../src/audio/engine.ts';
import { CUES, GAME_AUDIO, LOUDNESS, MASTER_VOLUME } from '../../src/data/audio.ts';
import type { CueName } from '../../src/data/audio.ts';

const SAMPLE_RATE = 44100;
const HOP_SECONDS = 0.05;

interface Level {
  loudnessDb: number;
  peakDb: number;
}

const toDb = (x: number): number => (x > 0 ? 10 * Math.log10(x) : -Infinity);

function measure(buffer: AudioBuffer): Level {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) =>
    buffer.getChannelData(c),
  );
  const n = buffer.length;
  let peak = 0;
  // Somme cumulée de x² (moyenne des canaux) pour un RMS glissant en O(n).
  const cumulative = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    let sq = 0;
    for (const ch of channels) {
      const v = ch[i] ?? 0;
      sq += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    cumulative[i + 1] = (cumulative[i] ?? 0) + sq / channels.length;
  }
  const win = Math.round(LOUDNESS.windowSeconds * buffer.sampleRate);
  const hop = Math.round(HOP_SECONDS * buffer.sampleRate);
  let maxMs = 0;
  for (let s = 0; s + win <= n; s += hop)
    maxMs = Math.max(maxMs, ((cumulative[s + win] ?? 0) - (cumulative[s] ?? 0)) / win);
  return { loudnessDb: toDb(maxMs), peakDb: 20 * Math.log10(Math.max(peak, 1e-12)) };
}

const newOffline = (): OfflineAudioContext =>
  new OfflineAudioContext(
    2,
    Math.round((LOUDNESS.leadInSeconds + LOUDNESS.renderSeconds) * SAMPLE_RATE),
    SAMPLE_RATE,
  );

async function renderFile(buffers: BufferMap, file: string): Promise<Level> {
  const ctx = newOffline();
  const src = ctx.createBufferSource();
  src.buffer = buffers.get(file) ?? null;
  // Sans limiteur : le gain d'égalisation se calcule avant lui (le limiteur de Chrome écrase les sons pointus).
  const gain = ctx.createGain();
  gain.gain.value = MASTER_VOLUME;
  gain.connect(ctx.destination);
  src.connect(gain);
  src.start(0);
  return measure(await ctx.startRendering());
}

async function renderCue(
  buffers: BufferMap,
  name: CueName,
  value: number,
  seed: number,
): Promise<Level> {
  const ctx = newOffline();
  const engine = createEngine(ctx, buffers, seed);
  // Départ décalé : un DynamicsCompressorNode écrase de ~14 dB un son lancé à t = 0 d'un contexte neuf (mesuré).
  engine.play(name, value, LOUDNESS.leadInSeconds);
  return measure(await ctx.startRendering());
}

/** Scénarios du jeu : suites de sons qui se chevauchent (nom, valeur, instant en s). */
const SCENARIOS: Record<string, [CueName, number, number, number?][]> = {
  'trésor complet (shake, open, treasure, 8 tics montants, final)': [
    ['shake', 0, 0],
    ['open', 0, 0.25],
    ['treasure', 0, 0.6],
    ...Array.from({ length: 8 }, (_, i): [CueName, number, number, number] => [
      'treasureTick',
      0,
      GAME_AUDIO.treasureScenario.firstTick + i * GAME_AUDIO.treasureScenario.tickInterval,
      GAME_AUDIO.treasureTickRate.first +
        ((GAME_AUDIO.treasureTickRate.last - GAME_AUDIO.treasureTickRate.first) * i) / 7,
    ]),
    ['treasureEnd', 0, GAME_AUDIO.treasureScenario.final],
  ],
  'ouverture trésor (shake, open, treasure)': [
    ['shake', 0, 0],
    ['open', 0, 0.25],
    ['treasure', 0, 0.6],
  ],
  'ouverture pièces (shake, open, 6 petits, gros)': [
    ['shake', 0, 0],
    ['open', 0, 0.25],
    ['coins', 0, 0.6],
    ['coins', 0, 0.8],
    ['coins', 0, 1.0],
    ['coins', 0, 1.2],
    ['coins', 0, 1.4],
    ['coins', 0, 1.6],
    ['coins', 60, 1.7],
  ],
  'pire cas naïf : 40 sons de pièce à 0,03 s (limite de voix 6)': Array.from(
    { length: 40 },
    (_, i): [CueName, number, number] => ['coins', 0, 0.03 * i],
  ),
  'rafale de 40 pièces, 6 sons gros palier à 0,2 s': Array.from(
    { length: 6 },
    (_, i): [CueName, number, number] => ['coins', 60, 0.2 * i],
  ),
};

async function renderScenario(
  buffers: BufferMap,
  calls: [CueName, number, number, number?][],
  seed: number,
): Promise<Level> {
  const ctx = newOffline();
  const engine = createEngine(ctx, buffers, seed);
  for (const [name, value, at, rate] of calls)
    engine.play(name, value, LOUDNESS.leadInSeconds + at, rate);
  return measure(await ctx.startRendering());
}

const fmt = (x: number): string => x.toFixed(1);

async function main(): Promise<void> {
  const decoder = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  const buffers = await loadBuffers(decoder, allFiles(), import.meta.env.BASE_URL);

  const files: Record<string, Level & { suggestedGainDb: number; seconds: number }> = {};
  for (const file of allFiles()) {
    const level = await renderFile(buffers, file);
    files[file] = {
      ...level,
      suggestedGainDb: Math.min(
        LOUDNESS.targetDb - level.loudnessDb,
        LOUDNESS.preLimiterPeakDb - level.peakDb,
      ),
      seconds: buffers.get(file)?.duration ?? 0,
    };
  }

  const rows: { cue: string; tier: number; family: string; levels: Level[] }[] = [];
  for (const [name, def] of Object.entries(CUES) as [CueName, (typeof CUES)[CueName]][]) {
    for (let ti = 0; ti < def.tiers.length; ti++) {
      const tier = def.tiers[ti];
      if (!tier) continue;
      const levels: Level[] = [];
      for (const seed of LOUDNESS.seeds)
        levels.push(await renderCue(buffers, name, tier.minValue, seed));
      rows.push({ cue: name, tier: tier.minValue, family: def.family, levels });
    }
  }

  const scenarios: Record<string, { loudnessMaxDb: number; peakMaxDb: number }> = {};
  for (const [label, calls] of Object.entries(SCENARIOS)) {
    const levels: Level[] = [];
    for (const seed of LOUDNESS.seeds) levels.push(await renderScenario(buffers, calls, seed));
    scenarios[label] = {
      loudnessMaxDb: Math.max(...levels.map((l) => l.loudnessDb)),
      peakMaxDb: Math.max(...levels.map((l) => l.peakDb)),
    };
  }

  const families: Record<
    string,
    { min: number; max: number; spread: number; peakMax: number; ok: boolean }
  > = {};
  for (const r of rows) {
    const f = (families[r.family] ??= {
      min: Infinity,
      max: -Infinity,
      spread: 0,
      peakMax: -Infinity,
      ok: true,
    });
    for (const l of r.levels) {
      f.min = Math.min(f.min, l.loudnessDb);
      f.max = Math.max(f.max, l.loudnessDb);
      f.peakMax = Math.max(f.peakMax, l.peakDb);
    }
  }
  for (const f of Object.values(families)) {
    f.spread = f.max - f.min;
    f.ok = f.spread <= LOUDNESS.toleranceDb && f.peakMax <= LOUDNESS.peakMaxDb;
  }
  const ok = Object.values(families).every((f) => f.ok);
  const peakMax = Math.max(...rows.flatMap((r) => r.levels.map((l) => l.peakDb)));

  const result = {
    ok,
    peakMaxDb: peakMax,
    families,
    scenarios,
    files,
    cues: rows.map((r) => ({
      cue: r.cue,
      tier: r.tier,
      family: r.family,
      loudnessMeanDb: r.levels.reduce((a, l) => a + l.loudnessDb, 0) / r.levels.length,
      loudnessMinDb: Math.min(...r.levels.map((l) => l.loudnessDb)),
      loudnessMaxDb: Math.max(...r.levels.map((l) => l.loudnessDb)),
      peakMaxDb: Math.max(...r.levels.map((l) => l.peakDb)),
    })),
  };
  (window as unknown as { __loudness: unknown }).__loudness = result;

  const out = document.getElementById('out');
  const summary = document.getElementById('summary');
  if (summary) {
    summary.textContent = `${ok ? 'OK' : 'ÉCHEC'} : crête max ${fmt(peakMax)} dBFS (limite ${LOUDNESS.peakMaxDb}), tolérance ${LOUDNESS.toleranceDb} dB par famille.`;
  }
  if (out) {
    let html =
      '<h2>Familles (toutes les lectures, ' +
      LOUDNESS.seeds.length +
      ' graines)</h2><table><tr><th>famille</th><th>min</th><th>max</th><th>écart</th><th>crête max</th><th>verdict</th></tr>';
    for (const [name, f] of Object.entries(families)) {
      html += `<tr><td>${name}</td><td>${fmt(f.min)}</td><td>${fmt(f.max)}</td><td>${fmt(f.spread)}</td><td>${fmt(f.peakMax)}</td><td class="${f.ok ? '' : 'fail'}">${f.ok ? 'OK' : 'ÉCHEC'}</td></tr>`;
    }
    html +=
      '</table><h2>Scénarios (sons qui se chevauchent)</h2><table><tr><th>scénario</th><th>sonie max</th><th>crête max</th></tr>';
    for (const [label, sc] of Object.entries(scenarios)) {
      html += `<tr><td>${label}</td><td>${fmt(sc.loudnessMaxDb)}</td><td>${fmt(sc.peakMaxDb)}</td></tr>`;
    }
    html +=
      '</table><h2>Sons (dBFS)</h2><table><tr><th>son</th><th>palier</th><th>famille</th><th>moy.</th><th>min</th><th>max</th><th>crête</th></tr>';
    for (const c of result.cues) {
      html += `<tr><td>${c.cue}</td><td>${c.tier}</td><td>${c.family}</td><td>${fmt(c.loudnessMeanDb)}</td><td>${fmt(c.loudnessMinDb)}</td><td>${fmt(c.loudnessMaxDb)}</td><td>${fmt(c.peakMaxDb)}</td></tr>`;
    }
    html +=
      '</table><h2>Fichiers seuls (après volume général, sans limiteur, sans égalisation)</h2><table><tr><th>fichier</th><th>durée s</th><th>sonie</th><th>crête</th><th>gain suggéré dB</th></tr>';
    for (const [file, l] of Object.entries(files)) {
      html += `<tr><td>${file}</td><td>${l.seconds.toFixed(2)}</td><td>${fmt(l.loudnessDb)}</td><td>${fmt(l.peakDb)}</td><td>${fmt(l.suggestedGainDb)}</td></tr>`;
    }
    out.innerHTML = html + '</table>';
  }
}

main().catch((error: unknown) => {
  const summary = document.getElementById('summary');
  if (summary) summary.textContent = 'Erreur : ' + String(error);
  (window as unknown as { __loudnessError: string }).__loudnessError = String(error);
});
