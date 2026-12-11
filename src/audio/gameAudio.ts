// Branche les événements de sensation (render/feelEvents.ts) sur les sons. Aucun son n'est joué ailleurs.
//   openStart -> shake           sell -> sell            impact -> open
//   reveal trésor -> treasure    emptyLand -> empty      boutons (pointeur) -> click
//   trap -> trap, trapDisc -> trapTick (au plus trapTicksMax)   peek -> peek   purchase -> purchase   paint -> paint
//   Grande (événement grandeBought, drapeau `grande`) : achat -> grandeBuy, impact -> grandeOpen (au lieu de open),
//   reveal d'une poupée dans la Grande -> grandeReveal (le trésor garde `treasure`, les pièces leurs paliers)
//   orderStamp -> orderStamp / orderStampGold (palier = mult)   orderLeft -> orderLeft
//   vitrine : shelve -> shelveSlide, shelveLand -> shelveLand (shelveComplete pour la 5e case)
//   cession : cede -> cede, cedeHit -> petits sons d'arrivée (au plus cedeTicksMax) puis, à la dernière, coins (gros gain) + cedeEnd
//   (orderDelivered : muet, la vente joue déjà `sell`)
//   pièces : voir onCoinHit / coinsArrived
// Pièces (choix) : une vague de pièces ordinaires joue au plus `coinTicksMax` petits sons d'arrivée (répartis à
// intervalles réguliers), puis UN son gradué par le montant quand la dernière arrive. Trésor : la cascade de jetons est
// dans `treasure` (à la révélation) ; à l'arrivée des pièces, au plus `treasureTicksMax` tics `treasureTick` de plus
// en plus aigus, puis `treasureEnd` (son final unique, jamais utilisé pour des pièces ordinaires).
import type { FeelEvent } from '../render/feelEvents.ts';
import { GAME_AUDIO } from '../data/audio.ts';
import { initAudio, playCue } from './index.ts';
import { trapTickIndices, trapTickRate } from './trapTicks.ts';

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
      playCue(event.grande ? 'grandeOpen' : 'open');
      break;
    case 'reveal':
      if (event.content.kind === 'treasure') playCue('treasure');
      else if (event.grande && event.content.kind === 'doll') playCue('grandeReveal');
      break;
    case 'emptyLand':
      playCue('empty');
      break;
    case 'trap':
      playCue('trap');
      break;
    case 'trapDisc':
      // Petits sons des disques qui repartent : peu, plus graves au fil de la perte (voir trapTicks.ts).
      if (trapTickIndices(event.count).includes(event.index))
        playCue('trapTick', 0, trapTickRate(event.index, event.count));
      break;
    case 'peek':
      playCue('peek');
      break;
    case 'grandeBought':
      playCue('grandeBuy');
      break;
    case 'purchase':
      playCue('purchase');
      break;
    case 'paint':
      playCue('paint');
      break;
    case 'orderStamp':
      // Le multiplicateur (1 à 4) choisit le palier ; la commande dorée a son propre son.
      playCue(event.golden ? 'orderStampGold' : 'orderStamp', event.mult);
      break;
    case 'orderLeft':
      playCue('orderLeft');
      break;
    case 'shelve':
      playCue('shelveSlide');
      break;
    case 'shelveLand':
      playCue(event.completed ? 'shelveComplete' : 'shelveLand');
      break;
    case 'cede':
      playCue('cede');
      break;
    case 'cedeHit': {
      if (event.last) {
        // Seul usage de toNumber() ici : choisir un palier sonore (gros gain), pas compter l'argent.
        playCue('coins', event.gain.toNumber());
        playCue('cedeEnd');
        break;
      }
      const stride = Math.max(1, Math.ceil(event.count / GAME_AUDIO.cedeTicksMax));
      if (event.index % stride === 0) playCue('coins', GAME_AUDIO.coinTickValue);
      break;
    }
    case 'coinHit': {
      if (event.content.kind === 'treasure') {
        // Tics de compteur dont la hauteur monte avec l'avancement ; la dernière pièce laisse place au son final.
        const stride = Math.max(1, Math.ceil(event.count / GAME_AUDIO.treasureTicksMax));
        if (event.index % stride === 0 && !event.last) {
          const { first, last } = GAME_AUDIO.treasureTickRate;
          const progress = event.count > 1 ? event.index / (event.count - 1) : 1;
          playCue('treasureTick', 0, first + (last - first) * progress);
        }
        break;
      }
      if (event.content.kind !== 'coins') break;
      const stride = Math.max(1, Math.ceil(event.count / GAME_AUDIO.coinTicksMax));
      if (event.index % stride === 0 && !event.last) playCue('coins', GAME_AUDIO.coinTickValue);
      break;
    }
    case 'coinsArrived':
      // Seul usage de toNumber() ici : choisir un palier sonore, pas compter l'argent.
      if (event.content.kind === 'coins') playCue('coins', event.content.amount.toNumber());
      else if (event.content.kind === 'treasure') playCue('treasureEnd');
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
