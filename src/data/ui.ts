// Interface HTML : tailles de texte (px, lisibles à 1280×800) et dimensions. Données pures.

export const UI_SIZES = {
  counterFont: 24,
  labelFont: 18,
  panelFont: 15,
  statusFont: 13,
  buttonFont: 20,
  buttonSubFont: 14,
  buttonWidth: 200,
  buttonHeight: 62,
  floatFont: 28,
  treasureFont: 34,
  bubbleFont: 15,
  waitFont: 18,
  quipFont: 15,
  /** « renoncé : N » sous le résultat d'une ouverture (≥ 14 px). */
  forgoneFont: 16,
  /** Boutique : nom et prix (≥ 16 px), effet (≥ 13 px), largeur et hauteur minimales d'une carte. */
  shopNameFont: 16,
  shopEffectFont: 13,
  shopPriceFont: 16,
  shopCardWidth: 270,
  shopCardHeight: 76,
  /** Bouton Loupe (≥ 120 × 56 px, texte ≥ 16 px). */
  peekWidth: 160,
  peekFont: 17,
  tipFont: 15,
  /** Carte de commande (≥ 360 × 64 px) : titre, ligne « couche / × M » (≥ 16 px), délai (≥ 12 px). */
  orderWidth: 360,
  orderFont: 18,
  orderSubFont: 16,
  orderLeftFont: 13,
  /** Bouton Peindre (≥ 120 × 56 px, texte ≥ 16 px), pots et recharge (≥ 12 px). */
  paintWidth: 132,
  paintFont: 17,
  paintSubFont: 12,
  /** Boutons Secouer et Garder (≥ 120 × 56 px, texte ≥ 16 px), sous-titre (≥ 12 px). */
  shakeWidth: 150,
  keepWidth: 210,
  actionFont: 17,
  actionSubFont: 13,
} as const;

/** Carte verrouillée de la boutique : hauteur (px) de la barre d'avancement et épaisseur du contour pointillé. */
export const UI_LOCK = { barHeight: 8, border: 3 } as const;

/**
 * Arrivée des poupées (fiche progression-15-min §R2.5) : notes au-dessus de la file et de la poupée en approche (taille
 * de police px, décalage vers le haut en px au-dessus de la tête), attente ancrée (px, ≥ 16) et mot « tapis arrêté » (px, ≥ 12).
 */
export const UI_ARRIVAL = {
  noteFont: 16,
  noteLift: 10,
  /** Écart (px) au-dessus des points de note où la ligne « ce que dit la poupée gardée » se pose. */
  infoLift: 30,
  waitLift: 40,
  beltFont: 14,
  tags: 8,
  /** Marge (px) minimale entre une étiquette de poupée et un panneau : elle descend sous le panneau plutôt que de le recouvrir. */
  panelMargin: 6,
} as const;

/** Étiquette d'aide sous la poupée du socle : masquée après `maxOpenings` ouvertures ; `frontOffset` = écart (unités de la scène) devant le bord du socle. */
export const UI_HINT = { maxOpenings: 3, frontOffset: 0.5 } as const;

/** Carte de commande : durée (s) du message « Livré » ou « Le client est parti » avant le retour de la carte. */
export const UI_ORDER = {
  noticeSeconds: 1.6,
  /** Carte dorée : marge (px) et bande à rayures (px de couleur dorée, px de période) autour du contenu. */
  goldenPadding: 5,
  goldenStripe: 8,
  goldenPeriod: 12,
  /** Poupée qui correspond : épaisseur du contour (px), durée (s) et agrandissement maximal du battement. */
  matchBorder: 5,
  matchPulseSeconds: 0.9,
  matchPulseScale: 1.03,
  /** Bouton « Livrer » : épaisseur (px) du contour double. */
  deliverBorder: 6,
} as const;

/** Barre « prochaine livraison » : largeur et hauteur (px). */
export const UI_BAR = { width: 180, height: 8 } as const;

/**
 * Textes qui jaillissent (« +N », « Vide ») : montée en px, et instants (en % de la durée) où le texte
 * est complètement visible puis commence à s'effacer.
 */
export const UI_FLOAT = {
  /** Position verticale (en % de l'écran) des textes qui jaillissent : au-dessus de la poupée, pour ne pas la cacher. */
  top: 26,
  risePx: 70,
  holdVisibleAt: 10,
  holdFadeFrom: 80,
  /** Le mot « TRÉSOR » : échelle relative de sa police (34 px × 1,25 = 42 px), pour que le « +N » (53 px) reste le plus gros. */
  treasureWordScale: 1.25,
  /** Phrase du vide : temps (s) pendant lequel le texte reste après la fin de l'ouverture, pour qu'on ait le temps de la lire. */
  emptyLinger: 0.5,
  /** Position verticale (en % de l'écran) du mot « TRÉSOR » et de son « +N » : plus haut que les pièces. */
  treasureTop: 17,
  treasureAmountTop: 32,
  /** Dans la Grande (plus haute) : « +N » et « vaut N » (en % de l'écran), au-dessus de sa tête ; « +N » du trésor, plus haut aussi. */
  grandeAmountTop: 15,
  grandeTreasureAmountTop: 27,
  /** Mot « Piège » et son montant « −N » (en % de l'écran) : au-dessus du ressort qui jaillit de la poupée. */
  trapWordTop: 12,
  trapAmountTop: 19,
  /**
   * « renoncé : N » (en % de l'écran) : sous le résultat, par sorte de résultat — pièces (« +N »), trésor (« +N » sous le mot
   * TRÉSOR), piège (« −N »), vide (mot et phrase).
   */
  forgoneTop: { coins: 34, treasure: 27, trap: 26, empty: 37 },
  /**
   * « Vide » : le texte tombe de travers (départ en px, arrivée en px, amplitude de l'oscillation en degrés).
   * Il oscille : première bascule à `swing1At` % de la durée (part `swing1Share` de l'amplitude, sens opposé), deuxième
   * à `swing2At` % (part `swing2Share`), droit dès `restAt` %.
   */
  droop: {
    startPx: -16,
    endPx: 10,
    degrees: 4,
    swing1At: 30,
    swing1Share: 0.6,
    swing2At: 45,
    swing2Share: 0.3,
    restAt: 60,
  },
} as const;

/**
 * Bulle « Dedans » après une vente : pixels par unité de hauteur de poupée (silhouette), largeur relative ; place :
 * décalage (px) à droite du milieu de l'écran et hauteur (% de l'écran). Sous le socle, à gauche de la boutique : à 1280×800
 * elle tient entre x 640 et 975 et y 464 et 583, sans toucher la carte Objectif ni les cartes de la boutique (x ≥ 996, y ≥ 415).
 */
export const UI_BUBBLE = { pxPerUnit: 70, widthRatio: 0.76, offsetX: 0, topPercent: 58 } as const;

/**
 * Tampon « Livré » sur la carte de commande : il tombe (échelle de départ, inclinaison finale en degrés), dépasse
 * un peu sa taille, puis se pose (durée en s, part de la durée au dépassement, échelle du dépassement, bordure en px).
 * La carte fait un petit rebond au même instant (échelle).
 */
export const UI_STAMP = {
  fromScale: 2.6,
  tiltDegrees: -7,
  seconds: 0.32,
  overshootAt: 55,
  overshootScale: 0.92,
  settleAt: 78,
  settleScale: 1.06,
  border: 3,
  cardBump: 1.07,
  cardBumpSeconds: 0.3,
  /** Le tampon grossit avec la graduation de la commande (de 0 à 1) : échelle finale en plus. */
  gradeScale: 0.25,
  /** Client parti : discret, la carte glisse (px) et s'estompe sans tampon. */
  leaveSlidePx: 16,
  leaveSeconds: 1.2,
  /** Sûreté : au bout de ce délai (s), le tampon tombe même si l'événement d'arrivée n'est pas venu. */
  waitSeconds: 1.2,
} as const;

/** « −N » du piège : secousse horizontale amortie (amplitude en px, durée en s, nombre d'allers-retours). */
export const UI_LOSS_SHAKE = { px: 7, seconds: 0.55, swings: 4 } as const;

/**
 * Achat en boutique : la carte achetée se tamponne « Acheté » (même chute que le tampon de commande), reste un
 * instant, puis monte et s'efface (durée totale en s, part où elle commence à partir, montée en px).
 */
export const UI_PURCHASE = {
  seconds: 0.9,
  stampAt: 18,
  leaveFrom: 55,
  risePx: 36,
  stampFont: 26,
  tiltDegrees: -9,
} as const;

/**
 * Panneau de l'arbre (fiche arbre-de-competences.md §3 : environ 35 % de la largeur) et bouton qui l'ouvre. Tailles de texte en
 * px (toutes >= 12 px à 1280x800), largeur du panneau, épaisseurs de contour (achetable = plein et épais, trop cher = fin,
 * objectif = pointillé, curseur = double), décalage d'un nœud enfant, hauteur de la barre d'objectif.
 */
export const UI_TREE = {
  panelWidth: 480,
  titleFont: 18,
  sectionFont: 14,
  nameFont: 15,
  effectFont: 13,
  statusFont: 14,
  pathFont: 13,
  badgeFont: 12,
  keysFont: 13,
  /** Contours (px) des cartes : acheté, achetable, trop cher, objectif / parent manquant (pointillé), curseur. */
  ownedBorder: 3,
  availableBorder: 5,
  poorBorder: 2,
  dashedBorder: 3,
  cursorOutline: 4,
  nestedIndent: 12,
  barHeight: 7,
  /** Bouton « Arbre » en bas à droite : largeur et hauteur minimale (px). */
  buttonWidth: 270,
  buttonHeight: 52,
  /** Marge intérieure (px) du panneau ; le rappel des touches collé en bas déborde d'autant, avec `keysPaddingY` et `keysGap` (px). */
  panelPadding: 10,
  keysGap: 8,
  keysPaddingY: 6,
} as const;

/**
 * Vitrine (V1), collectionneur (C4) et maudites (A4) : police des étiquettes de case (px, ≥ 12), écart (px) entre une case et son
 * étiquette, largeur du bouton « Ranger », de la carte du collectionneur et du panneau des malus, police du bandeau « maudite ».
 */
export const UI_VITRINE = {
  tagFont: 14,
  /** Écart (px) entre le ventre d'une miniature (ou de la suivante) et son étiquette. */
  tagGap: 8,
  /** Largeur maximale (px) du titre de la vitrine, qui passe à la ligne au-delà (il se pose à gauche de la 1re miniature). */
  headWidth: 230,
  /** Largeur maximale (px) de l'étiquette de la poupée visée (elle passe à la ligne au-delà). */
  labelMaxWidth: 440,
  /** Marge (px) gardée entre une étiquette de la vitrine et le bord droit de l'écran. */
  edgeMargin: 8,
  storeWidth: 170,
  collectorWidth: 620,
  /** Distance (px) du bord droit de l'écran à la rangée de boutons du bas : laisse la place à la carte de la Grande et au bouton « Arbre ». */
  actionsRight: 296,
  /** Carte du collectionneur : distance au bas de l'écran, largeur de la colonne du bouton « Céder » et écart entre les deux colonnes (px). */
  collectorBottom: 124,
  collectorButtonWidth: 200,
  collectorGap: 14,
  collectorTitleFont: 15,
  collectorGainFont: 18,
  malusWidth: 360,
  /** Panneau des malus : distance au bord gauche (px), haut quand la carte de commande n'existe pas encore, écart sous elle. */
  malusLeft: 20,
  malusTop: 84,
  malusGap: 8,
  malusFont: 14,
  curseFont: 14,
} as const;
