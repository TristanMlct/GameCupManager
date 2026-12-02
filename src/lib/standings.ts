import "server-only";
import { db } from "./db";
import { bracketPlacements } from "./bracket";
import {
  computeGlobalStandings,
  computeSessionStandings,
  rankRound,
  type RoundScoring,
  type SessionParticipation,
} from "./ranking";

const sessionInclude = {
  tournament: true,
  players: { include: { player: true }, orderBy: { registeredAt: "asc" as const } },
  rounds: {
    orderBy: { position: "asc" as const },
    include: { game: true, results: true, matches: true },
  },
};

async function loadSession(id: number) {
  return db.session.findUnique({ where: { id }, include: sessionInclude });
}

export type LoadedSession = NonNullable<Awaited<ReturnType<typeof loadSession>>>;

type LoadedRound = LoadedSession["rounds"][number];

/**
 * Scores pris en compte pour une manche : ceux saisis, ou, pour un tableau à élimination
 * directe, les places déduites du tableau (places déjà connues, ex æquo compris).
 */
function effectiveRound(r: LoadedRound): { scoreType: RoundScoring; results: { playerId: number; value: number }[] } {
  if (r.format === "BRACKET") {
    return {
      scoreType: "PLACED",
      results: bracketPlacements(r.matches).map((p) => ({ playerId: p.playerId, value: p.rank })),
    };
  }
  return { scoreType: r.game.scoreType, results: r.results };
}

function standingsOf(session: LoadedSession) {
  return computeSessionStandings(
    session.players.map((p) => p.playerId),
    session.rounds.map((r) => ({
      id: r.id,
      coefficient: r.coefficient,
      pointsTable: r.pointsTable,
      ...effectiveRound(r),
    })),
  );
}

/** Session complète + classement de la session + détail classé de chaque manche. */
export async function getSessionView(id: number) {
  const session = await loadSession(id);
  if (!session) return null;

  const players = new Map(session.players.map((p) => [p.playerId, p.player]));
  const registered = new Set(players.keys());

  return {
    session,
    players,
    standings: standingsOf(session),
    rounds: session.rounds.map((r) => {
      const eff = effectiveRound(r);
      return {
        ...r,
        /** Lecture des scores effective (PLACED pour un tableau : la valeur est la place) */
        scoreType: eff.scoreType,
        /** Lien vers la plateforme externe : celui de la manche, sinon celui du jeu */
        link: r.externalUrl ?? r.game.externalUrl ?? null,
        /** Nombre de tours du tableau (0 s'il n'y en a pas) */
        stages: Math.max(0, ...r.matches.map((m) => m.stage)),
        ranked: rankRound(
          eff.results.filter((res) => registered.has(res.playerId)),
          eff.scoreType,
          r.pointsTable,
        ),
      };
    }),
  };
}

/** Classements (participations → classement) à partir de sessions terminées. */
function rankSessions(sessions: LoadedSession[], bestCount?: number) {

  const participations: SessionParticipation[] = sessions.flatMap((s) =>
    standingsOf(s).map((st) => ({
      sessionId: s.id,
      playerId: st.playerId,
      rank: st.rank,
      rankPoints: st.rankPoints,
    })),
  );

  const players = new Map(
    sessions.flatMap((s) => s.players.map((p) => [p.playerId, p.player] as const)),
  );
  const sessionNames = new Map(sessions.map((s) => [s.id, s.name]));

  return {
    standings: computeGlobalStandings(participations, bestCount),
    players,
    sessionNames,
    finishedCount: sessions.length,
  };
}

/** Classement général des sessions libres (hors tournoi) : meilleures sessions terminées de chaque joueur. */
export async function getGlobalView() {
  const sessions = await db.session.findMany({
    where: { status: "FINISHED", tournamentId: null },
    include: sessionInclude,
    orderBy: { date: "asc" },
  });
  return rankSessions(sessions);
}

/** Tournoi + ses sessions + classement du tournoi (sessions terminées ; toutes retenues par défaut). */
export async function getTournamentView(id: number) {
  const tournament = await db.tournament.findUnique({
    where: { id },
    include: { sessions: { include: sessionInclude, orderBy: [{ date: "asc" }, { id: "asc" }] } },
  });
  if (!tournament) return null;

  const { standings, players, sessionNames, finishedCount } = rankSessions(
    tournament.sessions.filter((s) => s.status === "FINISHED"),
    tournament.bestSessionsCount ?? Infinity,
  );
  // Les inscrits à au moins une session, y compris sur des sessions pas encore terminées.
  const participants = new Map(tournament.sessions.flatMap((s) => s.players.map((p) => [p.playerId, p.player] as const)));
  return { tournament, standings, players, participants, sessionNames, finishedCount };
}
