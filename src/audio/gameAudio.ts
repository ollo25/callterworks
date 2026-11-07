// Branche les événements de sensation (render/feelEvents.ts) sur les sons. Aucun son n'est joué ailleurs.
//   openStart -> shake           sell -> sell            impact -> open
//   reveal trésor -> treasure    emptyLand -> empty      boutons (pointeur) -> click
//   pièces : voir onCoinHit / coinsArrived
// Pièces (choix) : une vague de pièces ordinaires joue au plus `coinTicksMax` petits sons d'arrivée (répartis à
// intervalles réguliers, toujours la dernière), puis UN son gradué par le montant quand la dernière arrive. Le trésor
// n'a aucun son d'arrivée : sa cascade de jetons est dans le son `treasure` (40 pièces = bouillie sinon).
import type { FeelEvent } from '../render/feelEvents.ts';
import { GAME_AUDIO } from '../data/audio.ts';
import { initAudio, playCue } from './index.ts';

type Subscribe = (listener: (event: FeelEvent) => void) => () => void;

function onEvent(event: FeelEvent): void {
  switch (event.type) {
    case 'sell':
      playCue('sell');
      break;
    case 'openStart':
      playCue('shake');
      break;
    case 'impact':
      playCue('open');
      break;
    case 'reveal':
      if (event.content.kind === 'treasure') playCue('treasure');
      break;
    case 'emptyLand':
      playCue('empty');
      break;
    case 'coinHit': {
      if (event.content.kind !== 'coins') break;
      const stride = Math.max(1, Math.ceil(event.count / GAME_AUDIO.coinTicksMax));
      if (event.index % stride === 0 && !event.last) playCue('coins', GAME_AUDIO.coinTickValue);
      break;
    }
    case 'coinsArrived':
      // Seul usage de toNumber() ici : choisir un palier sonore, pas compter l'argent.
      if (event.content.kind === 'coins') playCue('coins', event.content.amount.toNumber());
      break;
  }
}

/** À appeler une fois au démarrage. Renvoie une fonction qui retire les écouteurs. */
export function bindGameAudio(subscribe: Subscribe, target: Window = window): () => void {
  const unsubscribe = subscribe(onEvent);
  // Le navigateur n'autorise le son qu'après un geste du joueur : on démarre au premier appui.
  const unlock = (): void => {
    void initAudio();
    target.removeEventListener('pointerdown', unlock, true);
    target.removeEventListener('keydown', unlock, true);
  };
  const click = (e: Event): void => {
    if (e.target instanceof Element && e.target.closest('button') !== null) playCue('click');
  };
  target.addEventListener('pointerdown', unlock, true);
  target.addEventListener('keydown', unlock, true);
  target.addEventListener('pointerdown', click, true);
  return () => {
    unsubscribe();
    target.removeEventListener('pointerdown', unlock, true);
    target.removeEventListener('keydown', unlock, true);
    target.removeEventListener('pointerdown', click, true);
  };
}
