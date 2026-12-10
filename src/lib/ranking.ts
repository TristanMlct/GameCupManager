/**
 * Calcul des classements — fonctions pures, sans accès à la base.
 *
 *  1. Manche  : on trie les scores selon le type de jeu ; rang « olympique »
 *               (ex æquo = même rang, le suivant saute : 1, 1, 3).
 *               Points de manche = N − rang + 1 (N = joueurs ayant un score),
 *               ou, si la manche définit un barème, les points de la place.
 *  2. Session : somme des points de manche × coefficient. Un participant sans aucun score
 *               dans la session est absent : il n'est pas classé et ne marque rien.
 *  3. Global  : chaque session terminée rapporte des points selon la place
 *               finale (25-18-15-…), on additionne les meilleures sessions.
 */
import {
  SESSION_PARTICIPATION_POINTS,
  SESSION_RANK_POINTS,
} from "./config";

export type ScoreType = "HIGHER_WINS" | "LOWER_WINS" | "RANK";

/**
 * Comment lire les valeurs d'une manche. « PLACED » (interne, ex. tableau à élimination directe) :
 * la valeur est déjà la place finale, ex æquo et trous compris (1, 2, 3, 3, 5…), et n'est pas recalculée.
 */
export type RoundScoring = ScoreType | "PLACED";

const EPSILON = 1e-9;

export const round2 = (x: number) => Math.round(x * 100) / 100;

/** Attribue un rang olympique à une liste déjà triée. */
function assignRanks<T>(sorted: T[], same: (a: T, b: T) => boolean): (T & { rank: number })[] {
  const out: (T & { rank: number })[] = [];
  sorted.forEach((item, i) => {
    const rank = i > 0 && same(sorted[i - 1], item) ? out[i - 1].rank : i + 1;
    out.push({ ...item, rank });
  });
  return out;
}

// ---------------------------------------------------------------------------
// Manche
// ---------------------------------------------------------------------------

export interface RoundResultInput {
  playerId: number;
  value: number;
}

export interface RoundResultRanked extends RoundResultInput {
  rank: number;
  points: number;
}

/**
 * `pointsTable` : points par place (1er, 2e…). Les places au-delà du barème rapportent 0.
 * Vide ou absent : N − rang + 1 (N = nombre de joueurs classés).
 */
export function rankRound(
  results: RoundResultInput[],
  scoreType: RoundScoring,
  pointsTable?: readonly number[] | null,
): RoundResultRanked[] {
  // Pour HIGHER_WINS on trie décroissant ; pour LOWER_WINS et RANK, croissant.
  const dir = scoreType === "HIGHER_WINS" ? -1 : 1;
  const sorted = [...results].sort((a, b) => dir * (a.value - b.value) || a.playerId - b.playerId);
  const n = sorted.length;
  const ranked =
    scoreType === "PLACED"
      ? sorted.map((r) => ({ ...r, rank: r.value }))
      : assignRanks(sorted, (a, b) => Math.abs(a.value - b.value) < EPSILON);
  return ranked.map((r) => ({
    ...r,
    points: pointsTable?.length ? (pointsTable[r.rank - 1] ?? 0) : n - r.rank + 1,
  }));
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

export interface RoundInput {
  id: number;
  coefficient: number;
  scoreType: RoundScoring;
  /** Barème personnalisé (points par place) ; vide = N − rang + 1 */
  pointsTable?: readonly number[] | null;
  results: RoundResultInput[];
}

export interface SessionStanding {
  playerId: number;
  /** Place dans la session ; null = absent (aucun score dans aucun jeu de la session) */
  rank: number | null;
  /** Somme pondérée des points de manche */
  points: number;
  /** Points rapportés au classement du tournoi par la place finale (0 si absent) */
  rankPoints: number;
  /** Détail par manche (id de manche → points pondérés), absent si pas de score */
  byRound: Record<number, number>;
}

export function sessionRankPoints(rank: number): number {
  return SESSION_RANK_POINTS[rank - 1] ?? SESSION_PARTICIPATION_POINTS;
}

export function computeSessionStandings(playerIds: number[], rounds: RoundInput[]): SessionStanding[] {
  const totals = new Map<number, { points: number; byRound: Record<number, number> }>();
  for (const id of playerIds) totals.set(id, { points: 0, byRound: {} });

  for (const round of rounds) {
    // Seuls les joueurs inscrits à la session sont pris en compte.
    const results = round.results.filter((r) => totals.has(r.playerId));
    for (const r of rankRound(results, round.scoreType, round.pointsTable)) {
      const t = totals.get(r.playerId)!;
      const weighted = round2(r.points * round.coefficient);
      t.points = round2(t.points + weighted);
      t.byRound[round.id] = weighted;
    }
  }

  const rows = [...totals.entries()].map(([playerId, t]) => ({ playerId, ...t }));
  // Présent = au moins un score (même nul) dans un jeu de la session.
  const present = rows
    .filter((r) => Object.keys(r.byRound).length > 0)
    .sort((a, b) => b.points - a.points || a.playerId - b.playerId);
  const absent = rows
    .filter((r) => Object.keys(r.byRound).length === 0)
    .sort((a, b) => a.playerId - b.playerId);

  return [
    ...assignRanks(present, (a, b) => Math.abs(a.points - b.points) < EPSILON).map((s) => ({
      ...s,
      rankPoints: sessionRankPoints(s.rank),
    })),
    ...absent.map((s) => ({ ...s, rank: null, rankPoints: 0 })),
  ];
}

// ---------------------------------------------------------------------------
// Classement d'un tournoi
// ---------------------------------------------------------------------------

export interface SessionParticipation {
  sessionId: number;
  playerId: number;
  rank: number;
  rankPoints: number;
}

export interface TournamentStanding {
  playerId: number;
  rank: number;
  /** Somme des meilleures sessions */
  total: number;
  /** Les sessions retenues, de la meilleure à la moins bonne */
  best: SessionParticipation[];
  sessionsPlayed: number;
}

/**
 * Départage, dans l'ordre : total, meilleure session, 2e meilleure, …,
 * puis nombre de sessions jouées. Si tout est égal : même rang.
 */
function compareStandings(a: Omit<TournamentStanding, "rank">, b: Omit<TournamentStanding, "rank">): number {
  if (a.total !== b.total) return b.total - a.total;
  for (let i = 0; i < Math.max(a.best.length, b.best.length); i++) {
    const pa = a.best[i]?.rankPoints ?? 0;
    const pb = b.best[i]?.rankPoints ?? 0;
    if (pa !== pb) return pb - pa;
  }
  return b.sessionsPlayed - a.sessionsPlayed;
}

export function computeTournamentStandings(
  participations: SessionParticipation[],
  bestCount: number = Infinity,
): TournamentStanding[] {
  const byPlayer = new Map<number, SessionParticipation[]>();
  for (const p of participations) {
    const list = byPlayer.get(p.playerId) ?? [];
    list.push(p);
    byPlayer.set(p.playerId, list);
  }

  const rows = [...byPlayer.entries()].map(([playerId, list]) => {
    const best = [...list]
      .sort((a, b) => b.rankPoints - a.rankPoints || a.rank - b.rank)
      .slice(0, bestCount);
    return {
      playerId,
      total: best.reduce((sum, p) => sum + p.rankPoints, 0),
      best,
      sessionsPlayed: list.length,
    };
  });

  rows.sort((a, b) => compareStandings(a, b) || a.playerId - b.playerId);
  return assignRanks(rows, (a, b) => compareStandings(a, b) === 0);
}

/** Convertit « 10, 7; 5 3 » en [10, 7, 5, 3]. NaN si une valeur est invalide. */
export function parsePointsTable(raw: string): number[] {
  const parts = raw.split(/[\s,;]+/).filter(Boolean);
  return parts.map((p) => {
    const n = Number(p);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  });
}

// ---------------------------------------------------------------------------
// Saisie des scores
// ---------------------------------------------------------------------------

/**
 * Convertit une saisie en nombre. Accepte « 12 », « 12,5 », « 12.5 »
 * et les durées « 1:23 », « 1:23,45 » ou « 1:02:03 » (converties en secondes).
 * Retourne null si vide, NaN si invalide.
 */
export function parseScore(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (s === "") return null;
  if (s.includes(":")) {
    const parts = s.split(":");
    if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return NaN;
    return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
