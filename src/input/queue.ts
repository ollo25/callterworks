// File des appuis du joueur entre deux ticks (pure, testable). Un déplacement (souris) ou une inclinaison de stick (manette)
// remplace le précédent s'il n'est pas encore joué ; quand la file est pleine les appuis ordinaires sont perdus, mais jamais
// ceux qui terminent un geste (poser, annuler, saisir) : les perdre laisserait une poupée saisie ou un geste à moitié fait.
import type { Command } from '../core/game.ts';

/** Commandes qui ne sont jamais rejetées, même file pleine. */
const NEVER_DROPPED: ReadonlySet<Command> = new Set<Command>([
  'drop',
  'cancel',
  'grabSelected',
  'grabToggle',
]);

/** Ajoute `command` à `queue` (au plus `max` appuis ordinaires). Renvoie vrai si elle a été gardée. */
export function enqueue(queue: Command[], command: Command, max: number): boolean {
  const last = queue[queue.length - 1];
  if (
    typeof command === 'object' &&
    (command.kind === 'move' || command.kind === 'push') &&
    typeof last === 'object' &&
    last.kind === command.kind
  ) {
    queue[queue.length - 1] = command;
    return true;
  }
  if (queue.length < max || NEVER_DROPPED.has(command)) {
    queue.push(command);
    return true;
  }
  return false;
}
