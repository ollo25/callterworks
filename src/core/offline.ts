// Rattrapage du temps non simulé (onglet caché, image très en retard) : crédite le revenu par seconde
// de economy.ts, sans plafond ni réduction. Le hors ligne plafonné viendra plus tard dans ce fichier.
import { DEFAULT_KINEMATICS, type Kinematics } from './motion.ts';
import { incomePerSecond } from './economy.ts';
import type { GameState } from './state.ts';

/** Ajoute incomePerSecond × seconds à l'argent. Durée nulle, négative ou non finie : rien ne change. */
export function catchUp(
  state: GameState,
  seconds: number,
  k: Kinematics = DEFAULT_KINEMATICS,
): void {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  state.coins = state.coins.add(incomePerSecond(state, k).mul(seconds));
}
