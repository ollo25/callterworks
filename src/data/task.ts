// Tâche finale (docs/concept.md) : fixe, hors grille, sous le dernier étage. Données pures.
// La chaîne se termine quand la tâche est déclenchée (délai de chute : TIMING.taskFallTicks).
export const TASK = {
  name: 'Allumer une lampe',
  /** Durée pendant laquelle la lampe reste allumée après son déclenchement, en ticks. */
  litTicks: 30,
} as const;
