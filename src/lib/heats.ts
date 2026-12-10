/**
 * Poules puis finales (Mario Kart…) — fonctions pures, sans accès à la base.
 *
 * Phase 1 : les joueurs sont répartis en poules ; chaque poule joue (une course, un grand prix…)
 *           et l'administrateur saisit un score (ou une place) par joueur.
 * Phase 2 : les joueurs sont redistribués par niveau dans des finales : les meilleurs de chaque
 *           poule en finale principale, les suivants en finale B, etc. Avec 2 poules et 2 finales,
 *           la 1re moitié de chaque poule joue la finale, l'autre moitié la finale des perdants.
 *
 * Classement final : tous les joueurs de la finale principale devant ceux de la finale B, etc. ;
 * dans une finale, selon le score de la finale.
 *
 * Un joueur sans score en poule n'a pas joué (absent) : il n'est pas qualifié et n'est pas classé.
 */
import type { ScoreType } from "./ranking";

export const HEATS_PHASE = 1;
export const FINALS_PHASE = 2;
export const MAX_HEATS = 8;

export interface HeatEntry {
  phase: number;
  /** n° de poule (phase 1) ou de finale (phase 2), à partir de 0 ; 0 = finale principale */
  group: number;
  playerId: number;
  value: number | null;
}

const EPSILON = 1e-9;

/** > 0 si a est meilleur que b. */
function better(a: number, b: number, scoreType: ScoreType): number {
  return scoreType === "HIGHER_WINS" ? a - b : b - a;
}

/**
 * Répartit les joueurs (dans l'ordre donné : tirage ou têtes de série) en `count` poules,
 * à la manière d'une distribution de cartes : poules équilibrées à un joueur près.
 */
export function assignHeats(playerIds: number[], count: number): HeatEntry[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_HEATS) {
    throw new Error(`Nombre de poules invalide (1 à ${MAX_HEATS}).`);
  }
  if (playerIds.length < count) throw new Error("Il faut au moins un joueur par poule.");
  return playerIds.map((playerId, i) => ({ phase: HEATS_PHASE, group: i % count, playerId, value: null }));
}

/** Rang olympique de chaque joueur classé dans un groupe (1, 1, 3…). Les joueurs sans score sont ignorés. */
export function rankGroup(entries: HeatEntry[], scoreType: ScoreType): Map<number, number> {
  const scored = entries
    .filter((e) => e.value !== null)
    .sort((a, b) => better(b.value!, a.value!, scoreType) || a.playerId - b.playerId);
  const ranks = new Map<number, number>();
  scored.forEach((e, i) => {
    const prev = scored[i - 1];
    const tie = prev && Math.abs(prev.value! - e.value!) < EPSILON;
    ranks.set(e.playerId, tie ? ranks.get(prev.playerId)! : i + 1);
  });
  return ranks;
}

interface Qualifier {
  playerId: number;
  heatRank: number;
  value: number;
}

/**
 * Ordre de qualification, toutes poules confondues : d'abord la place dans sa poule
 * (les 1ers de chaque poule, puis les 2es…), puis le score (comparable : même jeu).
 */
export function qualificationOrder(entries: HeatEntry[], scoreType: ScoreType): Qualifier[] {
  const heats = entries.filter((e) => e.phase === HEATS_PHASE);
  const out: Qualifier[] = [];
  for (const group of new Set(heats.map((e) => e.group))) {
    const inGroup = heats.filter((e) => e.group === group);
    for (const [playerId, heatRank] of rankGroup(inGroup, scoreType)) {
      out.push({ playerId, heatRank, value: inGroup.find((e) => e.playerId === playerId)!.value! });
    }
  }
  return out.sort(
    (a, b) => a.heatRank - b.heatRank || better(b.value, a.value, scoreType) || a.playerId - b.playerId,
  );
}

const sameLevel = (a: Qualifier, b: Qualifier) => a.heatRank === b.heatRank && Math.abs(a.value - b.value) < EPSILON;

/**
 * Compose les finales à partir des scores des poules : les joueurs classés sont répartis, dans
 * l'ordre de qualification, en `count` finales de tailles équilibrées (les plus grandes en premier).
 */
export function buildFinals(entries: HeatEntry[], scoreType: ScoreType, count: number): HeatEntry[] {
  const order = qualificationOrder(entries, scoreType);
  if (!Number.isInteger(count) || count < 1 || count > MAX_HEATS) {
    throw new Error(`Nombre de finales invalide (1 à ${MAX_HEATS}).`);
  }
  if (order.length < count * 2) {
    throw new Error(`Pas assez de joueurs classés en poule pour ${count} finale(s) : il en faut au moins deux par finale.`);
  }
  const base = Math.floor(order.length / count);
  const extra = order.length % count;
  const finals: HeatEntry[] = [];
  let i = 0;
  for (let group = 0; group < count; group++) {
    const size = base + (group < extra ? 1 : 0);
    for (const q of order.slice(i, i + size)) {
      finals.push({ phase: FINALS_PHASE, group, playerId: q.playerId, value: null });
    }
    i += size;
  }
  return finals;
}

/**
 * Place de chaque joueur classé (rangs olympiques : ex æquo et trous, ex. 1, 2, 2, 4).
 *  - Finales lancées : finale principale d'abord, puis finale B…, chacune selon son score ;
 *    un finaliste sans score est classé dernier de sa finale (place assurée), le classement est
 *    alors provisoire.
 *  - Sinon (poules en cours) : classement provisoire selon l'ordre de qualification.
 * Renvoie une liste vide tant qu'aucun score n'a été saisi.
 */
export function heatPlacements(entries: HeatEntry[], scoreType: ScoreType): { playerId: number; rank: number }[] {
  const finals = entries.filter((e) => e.phase === FINALS_PHASE);

  if (finals.length === 0) {
    const order = qualificationOrder(entries, scoreType);
    const out: { playerId: number; rank: number }[] = [];
    order.forEach((q, i) => {
      const rank = i > 0 && sameLevel(order[i - 1], q) ? out[i - 1].rank : i + 1;
      out.push({ playerId: q.playerId, rank });
    });
    return out;
  }

  const out: { playerId: number; rank: number }[] = [];
  let offset = 0;
  const groups = [...new Set(finals.map((e) => e.group))].sort((a, b) => a - b);
  for (const group of groups) {
    const inGroup = finals.filter((e) => e.group === group);
    const ranks = rankGroup(inGroup, scoreType);
    for (const e of inGroup) {
      out.push({ playerId: e.playerId, rank: offset + (ranks.get(e.playerId) ?? ranks.size + 1) });
    }
    offset += inGroup.length;
  }
  return out.sort((a, b) => a.rank - b.rank || a.playerId - b.playerId);
}

export const heatLabel = (group: number) => `Poule ${group + 1}`;

/** « Finale », « Finale B »… ; avec deux finales, la seconde est la finale des perdants. */
export function finalLabel(group: number, count: number): string {
  if (group === 0) return count > 1 ? "Finale principale" : "Finale";
  if (count === 2) return "Finale des perdants";
  return `Finale ${String.fromCharCode(65 + group)}`;
}

/** Places en jeu dans chaque finale, pour affichage : « places 1 à 6 ». */
export function finalPlaces(entries: HeatEntry[]): Map<number, [number, number]> {
  const finals = entries.filter((e) => e.phase === FINALS_PHASE);
  const out = new Map<number, [number, number]>();
  let offset = 0;
  for (const group of [...new Set(finals.map((e) => e.group))].sort((a, b) => a - b)) {
    const size = finals.filter((e) => e.group === group).length;
    out.set(group, [offset + 1, offset + size]);
    offset += size;
  }
  return out;
}
