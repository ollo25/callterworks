// Page d'écoute : un bouton par son du jeu (par palier), ses couches et ses fichiers, joués avec le moteur du jeu.
import { allFiles, createEngine, loadBuffers } from '../../src/audio/engine.ts';
import { trapTickIndices, trapTickRate } from '../../src/audio/trapTicks.ts';
import { ACTIVE_TONE, CUES, FILE_GAIN_DB, GAME_AUDIO, TONE_PRESETS } from '../../src/data/audio.ts';
import type { CueName, LayerDef, ToneName } from '../../src/data/audio.ts';

const status = document.getElementById('status');
const root = document.getElementById('cues');

function button(label: string, onClick: () => void, className = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = className;
  b.addEventListener('click', onClick);
  return b;
}

async function main(): Promise<void> {
  const ctx = new AudioContext();
  const buffers = await loadBuffers(ctx, allFiles(), import.meta.env.BASE_URL);
  const engine = createEngine(ctx, buffers);
  let tone: ToneName = ACTIVE_TONE;
  const play = (fn: () => void): void => {
    void ctx.resume().then(fn);
  };

  const playFile = (file: string): void => {
    const buffer = buffers.get(file);
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = TONE_PRESETS[tone].pitch;
    const g = ctx.createGain();
    g.gain.value = Math.pow(10, (FILE_GAIN_DB[file] ?? 0) / 20);
    src.connect(g).connect(engine.buses.effects);
    src.start();
  };

  const bindVolume = (id: string, bus: 'master' | 'effects'): void => {
    const input = document.getElementById(id);
    if (input instanceof HTMLInputElement) {
      input.addEventListener('input', () => engine.setBusVolume(bus, Number(input.value)));
    }
  };
  bindVolume('vol-master', 'master');
  bindVolume('vol-effects', 'effects');

  // Comparaison du ton général (A à D) : le choix s'applique à tous les sons de la page.
  const toneChoices = document.getElementById('tone-choices');
  const toneActions = document.getElementById('tone-actions');
  const toneState = document.getElementById('tone-state');
  const showTone = (): void => {
    if (toneState)
      toneState.textContent = `Ton écouté : ${TONE_PRESETS[tone].label}. Ton actif dans le jeu : ${TONE_PRESETS[ACTIVE_TONE].label}.`;
  };
  for (const name of Object.keys(TONE_PRESETS) as ToneName[]) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'tone';
    input.value = name;
    input.checked = name === tone;
    input.addEventListener('change', () => {
      tone = name;
      engine.setTone(name);
      showTone();
    });
    label.append(input, TONE_PRESETS[name].label);
    toneChoices?.append(label);
  }
  toneActions?.append(
    button(
      "Jouer l'ouverture",
      () =>
        play(() => {
          const t = ctx.currentTime + 0.05;
          engine.play('shake', 0, t);
          engine.play('open', 0, t + 0.25);
        }),
      'main',
    ),
  );
  showTone();

  if (!root) return;
  // Trésor complet : ce que le joueur entend à l'arrivée des pièces (tics de plus en plus aigus, puis le final).
  const { first, last } = GAME_AUDIO.treasureTickRate;
  const n = GAME_AUDIO.treasureTicksMax;
  const sc = GAME_AUDIO.treasureScenario;
  const tics = (at: number): void => {
    for (let i = 0; i < n; i++)
      engine.play(
        'treasureTick',
        0,
        at + sc.firstTick + i * sc.tickInterval,
        first + ((last - first) * i) / (n - 1),
      );
    engine.play('treasureEnd', 0, at + sc.final);
  };
  const full = document.createElement('section');
  const fullTitle = document.createElement('h2');
  fullTitle.textContent = 'trésor complet (scénario)';
  const fullRole = document.createElement('p');
  fullRole.className = 'role';
  fullRole.textContent =
    'Secousse, ouverture, révélation (treasure), puis les tics de compteur qui montent et le son final (treasureEnd).';
  const fullRow = document.createElement('div');
  fullRow.className = 'row';
  fullRow.append(
    button(
      'Jouer le trésor complet',
      () =>
        play(() => {
          const t = ctx.currentTime + 0.05;
          engine.play('shake', 0, t);
          engine.play('open', 0, t + 0.25);
          engine.play('treasure', 0, t + 0.6);
          tics(t);
        }),
      'main',
    ),
    button('Seulement tics + final', () => play(() => tics(ctx.currentTime + 0.05 - sc.firstTick))),
  );
  full.append(fullTitle, fullRole, fullRow);
  root.append(full);

  // Scénarios de l'étape 4 : ce que le joueur entend d'un seul tenant.
  const scenario = (
    title: string,
    roleText: string,
    buttons: [string, (t: number) => void][],
  ): void => {
    const sec = document.createElement('section');
    const h = document.createElement('h2');
    h.textContent = title;
    const p = document.createElement('p');
    p.className = 'role';
    p.textContent = roleText;
    const r = document.createElement('div');
    r.className = 'row';
    buttons.forEach(([label, fn], i) =>
      r.append(button(label, () => play(() => fn(ctx.currentTime + 0.05)), i === 0 ? 'main' : '')),
    );
    sec.append(h, p, r);
    root.append(sec);
  };
  const ts = GAME_AUDIO.trapScenario;
  const trapTicks = (at: number): void => {
    for (const i of trapTickIndices(ts.discs))
      engine.play('trapTick', 0, at + i * ts.discInterval, trapTickRate(i, ts.discs));
  };
  scenario(
    'piège complet (scénario)',
    'Secousse, ouverture, boing du ressort, puis les petits sons des disques qui repartent (peu, de plus en plus graves).',
    [
      [
        'Jouer le piège complet',
        (t) => {
          engine.play('shake', 0, t);
          engine.play('open', 0, t + 0.25);
          engine.play('trap', 0, t + 0.6);
          trapTicks(t + 0.6);
        },
      ],
      ['Seulement le boing', (t) => engine.play('trap', 0, t)],
    ],
  );
  scenario(
    'livraison de commande (scénario)',
    'Vente, puis le tampon sur la carte : multiplicateur 1 à 4.',
    [1, 2, 3, 4].map((m): [string, (t: number) => void] => [
      `Tampon × ${m}`,
      (t) => {
        engine.play('sell', 0, t);
        engine.play('orderStamp', m, t + 0.5);
      },
    ]),
  );
  scenario(
    'livraison dorée (scénario)',
    'Vente, tampon doré (× 2 puis × 4) et gros gain de pièces : le cas le plus chargé.',
    [2, 4].map((m): [string, (t: number) => void] => [
      `Doré × ${m}`,
      (t) => {
        engine.play('sell', 0, t);
        engine.play('orderStampGold', m, t + 0.5);
        engine.play('coins', 60, t + 0.55);
      },
    ]),
  );
  for (const [name, def] of Object.entries(CUES) as [CueName, (typeof CUES)[CueName]][]) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    title.textContent = `${name} (famille ${def.family})`;
    const role = document.createElement('p');
    role.className = 'role';
    role.textContent = def.role;
    section.append(title, role);

    for (const tier of def.tiers) {
      const row = document.createElement('div');
      row.className = 'row';
      const label = document.createElement('span');
      label.textContent =
        def.tiers.length > 1
          ? `palier dès ${tier.minValue} ${def.family === 'order' ? '(multiplicateur)' : 'pièces'}`
          : 'son complet';
      row.append(
        label,
        button('Jouer', () => play(() => engine.play(name, tier.minValue)), 'main'),
        button('×10', () => {
          play(() => {
            for (let i = 0; i < 10; i++)
              setTimeout(() => engine.play(name, tier.minValue), i * 300);
          });
        }),
      );
      section.append(row);

      tier.layers.forEach((layerDef, li) => {
        const layer: LayerDef = layerDef;
        const lrow = document.createElement('div');
        lrow.className = 'row';
        const lab = document.createElement('span');
        const rep = layer.repeat ? `, ×${layer.repeat.count}` : '';
        lab.textContent = `couche ${li + 1} (${layer.gainDb} dB${layer.delay ? `, +${layer.delay} s` : ''}${rep})`;
        lrow.append(lab);
        for (const file of layer.files)
          lrow.append(button(file.replace('.ogg', ''), () => play(() => playFile(file)), 'small'));
        section.append(lrow);
      });
    }
    root.append(section);
  }
  if (status)
    status.textContent = `${allFiles().length} fichiers chargés. Cliquez sur un bouton pour écouter.`;
}

main().catch((error: unknown) => {
  if (status) status.textContent = 'Erreur : ' + String(error);
});
