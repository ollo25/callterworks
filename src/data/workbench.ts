// L'établi (fiche arbre-de-competences.md §2.2 à §2.4, étape 7) : socle, feutre à placement libre, comptoir, gestes.
// Données pures, unités de la scène (x vers la droite, z vers la caméra). Le rendu, le core et l'entrée lisent les mêmes valeurs.

/**
 * Le socle (bout du tapis, un lieu de jeu complet) : centre et rayon. Une poupée lâchée dans ce rayon revient au socle si
 * celui-ci est libre, sinon le geste est annulé.
 */
export const SOCLE = { x: 0, z: 0, radius: 1.1 } as const;

/**
 * Le 2e socle (nœud M3 « Deux mains »), à gauche du socle, côté tapis : une cible fixe comme le socle. Avec M3 la tête du
 * tapis s'y pose quand le socle est pris ; une poupée lâchée dans `radius` s'y pose si elle est libre ; l'aimant doux l'y
 * attire dans `magnetRadius`. Sans M3 l'interface n'en dessine que la silhouette.
 */
export const SOCLE2 = { x: -1.8, z: 0, radius: 0.6, magnetRadius: 0.85 } as const;

/**
 * Le feutre (l'espace de l'établi, socle compris) : un rectangle. Une poupée lâchée dedans y reste exactement où on l'a
 * lâchée ; lâchée dehors, elle revient d'où elle est partie.
 */
export const FELT = { xMin: -2.5, xMax: 2.8, zMin: -2.0, zMax: 2.2 } as const;

/**
 * Le comptoir (cible « vendre »), collé à droite du socle : centre, rayon de la zone où lâcher vend, rayon d'aimant (la
 * poupée y est attirée doucement, seulement vers cette cible), et dimensions de l objet dessiné (largeur, profondeur ; épaisseur : data/board.ts).
 */
export const COUNTER = {
  x: 1.9,
  z: 0,
  radius: 0.75,
  magnetRadius: 1.15,
  width: 1.3,
  depth: 1.3,
} as const;

/**
 * Les coins de garde (nœuds M1 et M2) : zones au bord du feutre où l'on pose une poupée pour la garder. Une poupée posée
 * dans le rayon de la zone s'y centre (aimant) et ne compte plus dans la règle d'arrivée. `slots` : centres, dans l'ordre
 * d'ouverture (M1 ouvre le 1er, M2 le 2e).
 */
export const GUARD = {
  radius: 0.55,
  magnetRadius: 0.85,
  slots: [
    { x: -1.3, z: -1.45 },
    { x: -1.3, z: 1.65 },
  ],
} as const;

/**
 * Gestes (fiche §2.3). `dragThresholdPx` : un maintien suivi d'un déplacement de plus de ce nombre de pixels est un
 * déplacement, en dessous c'est un clic. `doubleClickMs` : écart maximal entre deux clics sur la même poupée pour
 * ouvrir. `keyStepDivisions` : une flèche en mode saisie déplace la poupée de 1 / ce nombre du feutre.
 */
export const GESTURES = {
  dragThresholdPx: 6,
  doubleClickMs: 400,
  keyStepDivisions: 8,
} as const;

/**
 * Manette (API Gamepad, correspondance « standard ») : indices des boutons, zone morte du stick et vitesse de la poupée
 * saisie (largeurs de feutre par seconde à pleine inclinaison).
 */
export const PAD = {
  buttons: {
    open: 0,
    cancel: 1,
    sell: 2,
    selectPrev: 4,
    selectNext: 5,
    grab: 7,
    peek: 12,
    paint: 13,
    grande: 15,
    /** Bouton Y : garder la poupée visée au coin de garde libre le plus proche. */
    keep: 3,
    /** Gâchette gauche : secouer la poupée visée. */
    shake: 6,
    /** Bouton Menu (« start », indice 9 de la correspondance standard) : ouvre et ferme le panneau de l'arbre. */
    tree: 9,
    /** Croix gauche (indice 14) : dans le panneau de l'arbre, curseur à gauche (croix haut / bas / droite : 12 / 13 / 15). */
    dpadLeft: 14,
    /** Croix gauche aussi : livrer la poupée gardée ou visée qui remplit la commande (hors du panneau de l'arbre). */
    deliver: 14,
    /** Clic du stick droit (indice 11) : céder la Superbe demandée au collectionneur (nœud C4). */
    collector: 11,
  },
  /**
   * Appuis longs (s). Avec la vitrine (nœud V1), le bouton Y tenu `showcase` secondes range la Superbe visée ; relâché avant, il
   * garde au coin (au relâchement). Sans V1, Y garde dès l'appui.
   */
  holdSeconds: { showcase: 0.6 },
  axes: { stickX: 0, stickY: 1 },
  /** Un bouton « analogique » (gâchette) compte comme appuyé au-delà de cette valeur. */
  pressedAbove: 0.5,
  deadZone: 0.25,
  stickSpeed: 0.6,
} as const;

/**
 * La vitrine (nœud V1) : cinq cases en colonne à droite du comptoir, hors du feutre ; la case n° k (k = 0 à 4) est celle de la
 * couche k + 1 (la couche 1 au fond). Une poupée lâchée dans `radius` d'une case est rangée si c'est une Superbe de sa couche
 * (voir `store` du core) ; la Superbe d'une case se glisse sur la carte du collectionneur pour être cédée.
 */
export const VITRINE_CASES: readonly { readonly x: number; readonly z: number }[] = [
  { x: 3.4, z: -1.6 },
  { x: 3.4, z: -0.85 },
  { x: 3.4, z: -0.1 },
  { x: 3.4, z: 0.65 },
  { x: 3.4, z: 1.4 },
];

/**
 * Dessin de la vitrine : rayon d'une case (aussi la zone où lâcher range), épaisseur du socle d'une case, et taille de la poupée
 * rangée. La miniature garde la même hauteur À L'ÉCRAN (`screenHeight`, part de la hauteur de la fenêtre : 0,094 = 75 px à
 * 800 px) quelle que soit la plongée de la caméra, pour rester lisible (≥ 70 px à 1280×800) sans déborder sur les cartes aux couches
 * profondes : sa hauteur dans la scène en découle (`vitrineDollHeight`, render/workbench.ts). `dollHeight` : hauteur de repli (unités
 * de la scène) quand la projection n'est pas calculable, et référence des effets.
 */
export const VITRINE_LOOK = { radius: 0.36, dollHeight: 0.97, disc: 0.05, screenHeight: 0.094 } as const;
