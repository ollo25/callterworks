// Tâche finale (docs/concept.md) : fixe, hors grille, sous le dernier étage. Données pures.
// La chaîne se termine quand la tâche est déclenchée (délai de chute : TIMING.taskFallTicks).
export const TASK = {
  name: 'Allumer une lampe',
  /** Durée pendant laquelle la lampe reste allumée après son déclenchement, en ticks. */
  litTicks: 16,
  /** Durée de la montée et de l'extinction de la lampe, en ticks. */
  rampTicks: 3,
} as const;
