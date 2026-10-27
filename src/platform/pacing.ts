// Cadence d'images (fonction pure) : garde la phase d'une échéance au lieu de mesurer l'écart au
// dernier dessin, pour que la moyenne vaille la limite quelle que soit la fréquence de l'écran.

export interface Pacing {
  /** true = dessiner cette image. */
  draw: boolean;
  /** Échéance à conserver pour l'appel suivant. */
  nextDue: number;
}

/**
 * `now` et `nextDue` en ms ; `intervalMs` 0 = illimité (toujours dessiner). On dessine si
 * now ≥ nextDue − toleranceMs, puis l'échéance avance d'un intervalle ; en retard (retour de fond…)
 * elle est recalée sur now + intervalMs (pas de rafale), et jamais plus loin qu'un intervalle
 * (changement de limite).
 */
export function pace(
  now: number,
  nextDue: number,
  intervalMs: number,
  toleranceMs: number,
): Pacing {
  if (intervalMs <= 0) return { draw: true, nextDue: now };
  if (now < nextDue - toleranceMs)
    return { draw: false, nextDue: Math.min(nextDue, now + intervalMs) };
  let due = nextDue + intervalMs;
  if (due < now) due = now + intervalMs;
  return { draw: true, nextDue: due };
}
