import "server-only";
import { db } from "./db";
import {
  computeGlobalStandings,
  computeSessionStandings,
  rankRound,
  type SessionParticipation,
} from "./ranking";

const sessionInclude = {
  players: { include: { player: true } },
  rounds: {
    orderBy: { position: "asc" as const },
    include: { game: true, results: true },
  },
};

async function loadSession(id: number) {
  return db.session.findUnique({ where: { id }, include: sessionInclude });
}

export type LoadedSession = NonNullable<Awaited<ReturnType<typeof loadSession>>>;

function standingsOf(session: LoadedSession) {
  return computeSessionStandings(
    session.players.map((p) => p.playerId),
    session.rounds.map((r) => ({
      id: r.id,
      coefficient: r.coefficient,
      scoreType: r.game.scoreType,
      results: r.results,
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
    rounds: session.rounds.map((r) => ({
      ...r,
      ranked: rankRound(
        r.results.filter((res) => registered.has(res.playerId)),
        r.game.scoreType,
      ),
    })),
  };
}

/** Classement général : meilleures sessions terminées de chaque joueur. */
export async function getGlobalView() {
  const sessions = await db.session.findMany({
    where: { status: "FINISHED" },
    include: sessionInclude,
    orderBy: { date: "asc" },
  });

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
    standings: computeGlobalStandings(participations),
    players,
    sessionNames,
    finishedCount: sessions.length,
  };
}
