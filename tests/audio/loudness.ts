// Mesure de sonie des sons synthétisés (étape 22). Se lance dans un navigateur : `npm run dev`, puis ouvrir
// http://localhost:5173/tests/audio/loudness.html (le résultat s'affiche et reste dans window.__loudness).
// Même code de synthèse que le jeu (src/audio/synth.ts), rendu hors ligne avec le volume général et le
// limiteur. Sonie = RMS le plus fort sur une fenêtre glissante de WINDOW_S secondes (dBFS) ; critère :
// écart entre le plus fort et le plus faible ≤ MAX_SPREAD_DB, crête < 0 dBFS.
import { SOUNDS, type SoundId } from '../../src/data/audio.ts';
import { createMaster, createNoise, renderSound } from '../../src/audio/synth.ts';

const SAMPLE_RATE = 44100;
const RENDER_SECONDS = 2.5;
const WINDOW_S = 0.4;
const HOP_S = 0.05;
const MAX_SPREAD_DB = 3;

export interface Measure {
  id: SoundId;
  peakDb: number;
  loudnessDb: number;
}

const db = (x: number): number => 20 * Math.log10(Math.max(x, 1e-9));

async function measure(id: SoundId): Promise<Measure> {
  const ctx = new OfflineAudioContext(1, Math.ceil(SAMPLE_RATE * RENDER_SECONDS), SAMPLE_RATE);
  const master = createMaster(ctx);
  const env = { noise: createNoise(ctx), random: () => 0.5 };
  const spec = SOUNDS[id];
  renderSound(ctx, master, spec, 0.05, spec.gain, env);
  const data = (await ctx.startRendering()).getChannelData(0);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const win = Math.floor(WINDOW_S * SAMPLE_RATE);
  const hop = Math.floor(HOP_S * SAMPLE_RATE);
  let best = 0;
  for (let start = 0; start + win <= data.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + win; i++) sum += (data[i] as number) ** 2;
    best = Math.max(best, Math.sqrt(sum / win));
  }
  return { id, peakDb: db(peak), loudnessDb: db(best) };
}

async function run(): Promise<void> {
  const results: Measure[] = [];
  for (const id of Object.keys(SOUNDS) as SoundId[]) results.push(await measure(id));
  const loud = results.map((r) => r.loudnessDb);
  const spread = Math.max(...loud) - Math.min(...loud);
  const peakMax = Math.max(...results.map((r) => r.peakDb));
  const lines = results.map(
    (r) =>
      `${r.id.padEnd(8)} crête ${r.peakDb.toFixed(2)} dBFS · sonie ${r.loudnessDb.toFixed(2)} dBFS`,
  );
  lines.push(
    `écart de sonie ${spread.toFixed(2)} dB (≤ ${MAX_SPREAD_DB} : ${spread <= MAX_SPREAD_DB ? 'OK' : 'ÉCHEC'})`,
    `crête max ${peakMax.toFixed(2)} dBFS (< 0 : ${peakMax < 0 ? 'OK' : 'ÉCHEC'})`,
  );
  const w = window as unknown as { __loudness: unknown };
  w.__loudness = { results, spread, peakMax };
  const out = document.getElementById('out');
  if (out !== null) out.textContent = lines.join('\n');
}

void run();
