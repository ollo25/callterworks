// Textes de l'interface (français). Données pures.

export const TEXTS = {
  counter: 'Pièces',
  layer: 'Couche',
  layerCore: 'Le cœur : dernière couche',
  dollRow: 'Poupée plus petite',
  coinsRow: 'Pièces',
  emptyRow: 'Vide',
  worth: 'vaut',
  to: 'à',
  inside: 'Dedans',
  sell: 'Vendre',
  open: 'Ouvrir',
  giveUp: 'renonce à',
  busy: '…',
  held: 'retenu',
  rush: '»',
  rushSub: 'plus vite',
  keySell: '←',
  keyOpen: 'Espace',
  queue: 'File',
  queueFull: 'File pleine : tapis arrêté',
  heartRow: 'Le cœur',
  treasureRow: 'Trésor',
  treasureFloat: 'TRÉSOR',
  iconTreasure: '★',
  bubbleInside: 'Dedans :',
  bubbleDollArticle: 'une',
  bubbleCoins: 'pièces',
  bubbleEmpty: 'vide',
  nextIn: 'Prochaine poupée dans',
  nextShort: 'Prochaine',
  secondsUnit: 's',
  nextDelivery: 'Prochaine livraison',
  empty: 'Vide',
  /** Mot affiché pour le vide au cœur (la dernière couche). */
  emptyHeart: 'Le cœur est vide',
  /**
   * Phrases drôles sous « Vide » (déception douce), rangées par famille (voir EMPTY_QUIP) : aucune ne parle d'une
   * qualité que la poupée n'a pas. Tournent dans l'ordre, sans hasard.
   */
  emptyQuips: {
    modest: ['Même pas un bouton.', 'Elle ne payait pas de mine.', 'Rien à voir, circulez.'],
    nice: ['Belle façade, rien derrière.', 'Que du vent.', 'Ça sonne creux.'],
    luxe: ['Du luxe, mais sans rien dedans.', 'Elle avait tout dépensé.', 'Tout dans l’emballage.'],
    heart: [
      'Tout ce chemin pour du vent.',
      'Le courant d’air est gratuit.',
      'Un cœur creux, ça arrive.',
    ],
  },
  dotFull: '●',
  dotEmpty: '○',
  iconDoll: '◆',
  iconCoins: '●',
  iconEmpty: '○',
} as const;
