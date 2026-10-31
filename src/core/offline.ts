// Rattrapage du temps non simulé (onglet caché, image très en retard) : crédite le gain exact de
// economy.advance (niveaux à l'usage compris, compteurs d'usage avancés), sans plafond ni réduction. Le hors ligne plafonné viendra plus tard dans ce fichier.
import { advance } from './economy.ts';
import type { GameState } from './state.ts';

/** Ajoute le gain exact sur `seconds` à l'argent. Durée nulle, négative ou non finie : rien ne change. */
export function catchUp(state: GameState, seconds: number): void {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  state.coins = state.coins.add(advance(state, seconds));
}
