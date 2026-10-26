// Géométrie de la tour et gravité. Données pures : aucune logique.
// Lu par core/ (durée des chutes) et render/ (positions). 1 case = 1 unité ≈ 5 cm (échelle d'un jouet).

/** Hauteur entre deux étages, en cases. */
export const FLOOR_HEIGHT = 2;
/** Hauteur du distributeur au-dessus de floors[0], et du collecteur sous le dernier étage, en cases. */
export const DROP_HEIGHT = 1;
/** Gravité en cases/s² : 9,81 m/s² ÷ 0,05 m ≈ 196. Réglage de sensation (?g=X pour essayer). */
export const GRAVITY_CELLS_PER_SECOND_SQUARED = 196;
/** Profondeur de la goulotte de secours sous un étage cassé, en cases (< DROP_HEIGHT et FLOOR_HEIGHT). */
export const CHUTE_DEPTH = 0.4;
