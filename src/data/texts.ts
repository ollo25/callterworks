// Textes de l'interface (français). Données pures.
import { PAINT } from './balance.ts';

/** Nombre décimal à la française (« 3,5 »), pour les textes dérivés des réglages de data/. */
export function frDecimal(x: number): string {
  return String(x).replace('.', ',');
}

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
  openHint: 'Double-clic ou Espace : ouvrir',

  oneHand: 'Une main à la fois',
  holdIcon: '⏸',
  holdNext: 'La suivante attend',
  holdClosed: 'poupées fermées devant toi',
  counterTag: 'Comptoir : vendre ici',
  heartRow: 'Le cœur',
  treasureRow: 'Trésor',
  treasureFloat: 'TRÉSOR',
  iconTreasure: '★',
  bubbleInside: 'Dedans :',
  bubbleDollArticle: 'une',
  bubbleCoins: 'pièces',
  bubbleEmpty: 'vide',
  nextIn: 'Prochaine poupée dans',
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
  // Piège (fiche piege.md §3) : ligne du panneau, mot et montant qui jaillissent, bulles.
  trapRow: 'Piège',
  trapTakes: 'reprend',
  iconTrap: '▼',
  trapFloat: 'Piège',
  trapNothing: 'Il n’a rien trouvé',
  minus: '−',
  bubbleTrap: 'un piège',
  trapTip: 'Piège : il reprend le prix de la poupée ouverte. La loupe le voit.',
  /** « renoncé : N » sous le résultat d'une ouverture qui rapporte moins que la vente (fiche boucle-de-base §R3.2 C). */
  forgone: 'renoncé :',
  // Loupe (fiche loupe.md §3).
  loupe: 'Loupe',
  keyPeek: 'L',
  peekTitle: 'Loupe :',
  peekHeart: 'le cœur,',
  peekCoins: 'pièces',
  peekTrap: 'un piège',
  peekEmpty: 'vide',
  peekDollArticle: 'une',
  peekRechargeIn: '+1 dans',
  peekDollsOne: 'poupée',
  peekDollsMany: 'poupées',
  peekFull: 'pleine',
  peekHeartSub: 'le cœur ne se lit pas',
  peekDone: 'déjà regardée',
  peekEmptyCharges: 'plus de charge',
  iconPeeked: '◎',
  // Carnet de commandes (fiche commandes.md §3).
  iconClient: '☻',
  orderOrBetter: 'ou mieux',
  orderLayer: 'couche',
  orderHeart: 'le cœur',
  orderTimes: '×',
  orderLeftOne: 'encore 1 poupée',
  orderLeftMany: 'poupées',
  orderLeftPrefix: 'encore',
  orderNextPrefix: 'Prochain client dans',
  orderGolden: 'dorée',
  orderNeedsPaint: 'poupée peinte',
  orderMatch: '✓ commande',
  orderLeftNotice: 'Le client est parti',
  orderDeliveredNotice: 'Livré',
  deliver: 'Livrer',
  deliverSub: 'commande ×',
  // Peinture dorée (fiche peinture-doree.md §3).
  paint: 'Peindre',
  keyPaint: 'P',
  paintBadge: `× ${frDecimal(PAINT.factor)}`,
  paintLosesSub: 'perd la peinture',
  paintDone: 'peinte',
  paintFull: 'plein',
  paintNoPot: 'aucun pot',
  paintRechargeIn: '+1 dans',
  emptyPainted: 'Vide — pot perdu',
  // Boutique (fiche progression-15-min.md §2).
  shopBuy: 'Acheter',
  shopMissing: 'encore',
  shopBought: 'Acheté',
  /** Carte verrouillée (progression-15-min §R2.2) : le mot et la barre d'avancement (jamais la couleur seule). */
  shopSoon: 'arrive bientôt',
  // La Grande (fiche la-grande.md §3) : carte « Objectif », étiquette, bulle du 1er achat.
  grandeName: 'La Grande',
  keyGrande: 'G',
  grandeEffectAll: 'Tout dedans ×',
  grandeEffectSells: 'se revend',
  grandeTag: '· la Grande',
  /** Marque du multiplicateur après un montant révélé dans la Grande (« × 96 »), et « vaut N » d'une poupée qui en sort. */
  grandeMult: '×',
  grandeWorth: 'vaut',
  grandeTipBefore: 'La Grande : tout ce qu’elle contient ×',
  grandeTipAfter: '. Vendre te rembourse.',
  dotFull: '●',
  dotEmpty: '○',
  iconDoll: '◆',
  iconCoins: '●',
  iconEmpty: '○',
} as const;
