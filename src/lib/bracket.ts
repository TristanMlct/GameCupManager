/**
 * Tableau à élimination directe — fonctions pures, sans accès à la base.
 *
 * Ce qui est réellement saisi : les joueurs du 1er tour et les scores de chaque match.
 * Tout le reste (qui joue au tour suivant, vainqueur, places) se déduit avec `resolveBracket`,
 * ce qui garantit qu'un tableau est toujours cohérent.
 *
 * Disposition : stage 1 = premier tour, dernier stage = finale. Le vainqueur du match
 * (stage, index) occupe la place A (index pair) ou B (index impair) du match (stage + 1, index / 2).
 * Si le nombre de joueurs n'est pas une puissance de 2, les meilleures têtes de série
 * sont exemptées du 1er tour (« bye »).
 */

export interface BracketMatch {
  stage: number;
  index: number;
  playerAId: number | null;
  playerBId: number | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: number | null;
}

export const MIN_BRACKET_PLAYERS = 2;
export const MAX_BRACKET_PLAYERS = 64;

/** Plus petite puissance de 2 ≥ n. */
export function bracketSize(n: number): number {
  let size = 2;
  while (size < n) size *= 2;
  return size;
}

export const stageCount = (size: number) => Math.log2(size);

/** Ordre des têtes de série dans le tableau : les meilleures ne se rencontrent qu'en fin de parcours. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const m = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, m - seed]);
  }
  return order;
}

/** Crée le tableau. `seededPlayerIds` : du mieux classé au moins bien classé. */
export function generateBracket(seededPlayerIds: number[]): BracketMatch[] {
  const n = seededPlayerIds.length;
  if (n < MIN_BRACKET_PLAYERS) throw new Error(`Il faut au moins ${MIN_BRACKET_PLAYERS} joueurs.`);
  if (n > MAX_BRACKET_PLAYERS) throw new Error(`Maximum ${MAX_BRACKET_PLAYERS} joueurs.`);

  const size = bracketSize(n);
  const slots = seedOrder(size).map((seed) => seededPlayerIds[seed - 1] ?? null);
  const matches: BracketMatch[] = [];
  for (let stage = 1, count = size / 2; count >= 1; stage++, count /= 2) {
    for (let index = 0; index < count; index++) {
      matches.push({
        stage,
        index,
        playerAId: stage === 1 ? slots[2 * index] : null,
        playerBId: stage === 1 ? slots[2 * index + 1] : null,
        scoreA: null,
        scoreB: null,
        winnerId: null,
      });
    }
  }
  return resolveBracket(matches);
}

/** Un match du 1er tour avec une place vide : le joueur présent passe sans jouer. */
export const isBye = (m: BracketMatch) =>
  m.stage === 1 && (m.playerAId === null) !== (m.playerBId === null);

/** Un match joué = deux scores saisis. */
export const isPlayed = (m: BracketMatch) => m.scoreA !== null && m.scoreB !== null;

/**
 * Recalcule joueurs, vainqueurs et propagation à partir des seuls joueurs du 1er tour et des scores.
 * Si les joueurs d'un match changent (résultat modifié en amont), ses scores sont effacés.
 */
export function resolveBracket(matches: BracketMatch[]): BracketMatch[] {
  const sorted = matches.map((m) => ({ ...m })).sort((a, b) => a.stage - b.stage || a.index - b.index);
  const at = new Map(sorted.map((m) => [`${m.stage}:${m.index}`, m]));

  for (const m of sorted) {
    if (m.stage > 1) {
      const a = at.get(`${m.stage - 1}:${2 * m.index}`)?.winnerId ?? null;
      const b = at.get(`${m.stage - 1}:${2 * m.index + 1}`)?.winnerId ?? null;
      if (a !== m.playerAId || b !== m.playerBId) {
        m.scoreA = m.scoreB = null;
      }
      m.playerAId = a;
      m.playerBId = b;
    }

    const ready = m.playerAId !== null && m.playerBId !== null;
    if (isBye(m)) {
      m.scoreA = m.scoreB = null;
      m.winnerId = m.playerAId ?? m.playerBId;
    } else if (!ready) {
      m.scoreA = m.scoreB = null;
      m.winnerId = null;
    } else if (isPlayed(m) && m.scoreA !== m.scoreB) {
      m.winnerId = m.scoreA! > m.scoreB! ? m.playerAId : m.playerBId;
    } else {
      m.winnerId = null;
    }
  }
  return sorted;
}

/**
 * Enregistre (ou efface, avec deux `null`) le score d'un match.
 * Lève une erreur si le match n'est pas jouable ou si le score est une égalité.
 */
export function setMatchResult(
  matches: BracketMatch[],
  stage: number,
  index: number,
  scoreA: number | null,
  scoreB: number | null,
): BracketMatch[] {
  const target = matches.find((m) => m.stage === stage && m.index === index);
  if (!target) throw new Error("Match introuvable.");
  if (target.playerAId === null || target.playerBId === null) {
    throw new Error("Ce match n'a pas encore ses deux joueurs.");
  }
  if ((scoreA === null) !== (scoreB === null)) throw new Error("Saisissez les deux scores.");
  if (scoreA !== null && scoreA === scoreB) throw new Error("Égalité impossible : un match a un vainqueur.");

  return resolveBracket(
    matches.map((m) => (m === target ? { ...m, scoreA, scoreB } : m)),
  );
}

export const bracketChampion = (matches: BracketMatch[]): number | null => {
  const last = Math.max(0, ...matches.map((m) => m.stage));
  return matches.find((m) => m.stage === last)?.winnerId ?? null;
};

/**
 * Place de chaque joueur d'après le tableau : vainqueur 1er, finaliste 2e, perdants des demies 3es
 * (ex æquo), des quarts 5es, etc. Un joueur encore en lice est classé comme s'il perdait son
 * match en cours (place assurée) : le classement est donc provisoire tant que le tableau n'est pas fini.
 * Renvoie une liste vide tant qu'aucun match n'a été joué.
 */
export function bracketPlacements(matches: BracketMatch[]): { playerId: number; rank: number }[] {
  if (!matches.some(isPlayed)) return [];
  const last = Math.max(...matches.map((m) => m.stage));

  const reached = new Map<number, number>();
  for (const m of matches) {
    for (const id of [m.playerAId, m.playerBId]) {
      if (id !== null) reached.set(id, Math.max(reached.get(id) ?? 0, m.stage));
    }
  }
  const champion = bracketChampion(matches);
  return [...reached.entries()].map(([playerId, stage]) => ({
    playerId,
    rank: playerId === champion ? 1 : 2 ** (last - stage) + 1,
  }));
}

export function stageLabel(stage: number, totalStages: number): string {
  const fromEnd = totalStages - stage;
  if (fromEnd === 0) return "Finale";
  if (fromEnd === 1) return "Demi-finales";
  if (fromEnd === 2) return "Quarts de finale";
  return `${2 ** fromEnd}es de finale`;
}
