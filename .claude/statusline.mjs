// Barre d'état de Claude Code : affiche l'utilisation du quota et l'écrit dans .claude/usage.json
// pour que l'agent principal puisse décider de s'arrêter (voir CLAUDE.md, « Arrêt selon le quota »).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  // entrée absente ou invalide : on affiche quand même quelque chose
}
const five = input?.rate_limits?.five_hour;
const seven = input?.rate_limits?.seven_day;
if (five || seven) {
  const out = {
    fiveHourPercent: five?.used_percentage ?? null,
    fiveHourResetsAt: five?.resets_at ?? null,
    sevenDayPercent: seven?.used_percentage ?? null,
    sevenDayResetsAt: seven?.resets_at ?? null,
    updatedAt: Math.floor(Date.now() / 1000),
  };
  try {
    writeFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'usage.json'),
      JSON.stringify(out, null, 2),
    );
  } catch {
    // ne jamais casser la barre d'état
  }
  const f = five?.used_percentage;
  const s = seven?.used_percentage;
  process.stdout.write(`quota 5 h : ${f ?? '?'} % · 7 j : ${s ?? '?'} %`);
} else {
  process.stdout.write('quota : pas encore connu');
}
