import "server-only";
import { db } from "./db";
import { bracketPlacements } from "./bracket";
import { heatPlacements } from "./heats";
import { expandTeamPlacements, teamName, teamsOf } from "./teams";
import {
  computeTournamentStandings,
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
    include: { game: true, results: true, matches: true, heatEntries: true, teamMembers: true },
  },
};

async function loadSession(id: number) {
  return db.session.findUnique({ where: { id }, include: sessionInclude });
}

export type LoadedSession = NonNullable<Awaited<ReturnType<typeof loadSession>>>;

type LoadedRound = LoadedSession["rounds"][number];

/**
 * Scores pris en compte pour une manche : ceux saisis, ou, pour un tableau à élimination
 * directe et pour des poules puis finales, les places déduites (déjà connues, ex æquo compris).
 */
function effectiveRound(r: LoadedRound): { scoreType: RoundScoring; results: { playerId: number; value: number }[] } {
  if (r.format === "BRACKET") {
    // En équipes, le tableau oppose les capitaines : chaque membre prend la place de son équipe.
    const placements = bracketPlacements(r.matches);
    return {
      scoreType: "PLACED",
      results: (r.teamMembers.length ? expandTeamPlacements(placements, r.teamMembers) : placements).map((p) => ({
        playerId: p.playerId,
        value: p.rank,
      })),
    };
  }
  if (r.format === "HEATS") {
    return {
      scoreType: "PLACED",
      results: heatPlacements(r.heatEntries, r.game.scoreType).map((p) => ({ playerId: p.playerId, value: p.rank })),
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
        /** Noms affichés dans le tableau : en équipes, le capitaine porte le nom de l'équipe (« Alice & Bob ») */
        bracketPlayers: r.teamMembers.length
          ? new Map([
              ...players,
              ...teamsOf(r.teamMembers).map((t) => [t[0], { ...players.get(t[0])!, name: teamName(t, players) }] as const),
            ])
          : players,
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

/** Classement du tournoi à partir de ses sessions terminées. */
function rankSessions(sessions: LoadedSession[], bestCount?: number) {

  // Un absent (aucun score dans la session) ne marque rien et la session ne compte pas comme jouée.
  const participations: SessionParticipation[] = sessions.flatMap((s) =>
    standingsOf(s).flatMap((st) =>
      st.rank === null
        ? []
        : [{ sessionId: s.id, playerId: st.playerId, rank: st.rank, rankPoints: st.rankPoints }],
    ),
  );

  const players = new Map(
    sessions.flatMap((s) => s.players.map((p) => [p.playerId, p.player] as const)),
  );
  const sessionNames = new Map(sessions.map((s) => [s.id, s.name]));

  return {
    standings: computeTournamentStandings(participations, bestCount),
    players,
    sessionNames,
    finishedCount: sessions.length,
  };
}

/** Tournoi + ses sessions + classement du tournoi (sessions terminées ; toutes retenues par défaut). */
export async function getTournamentView(id: number) {
  const tournament = await db.tournament.findUnique({
    where: { id },
    include: {
      sessions: { include: sessionInclude, orderBy: [{ date: "asc" }, { id: "asc" }] },
      players: { include: { player: true }, orderBy: { registeredAt: "asc" } },
    },
  });
  if (!tournament) return null;

  const { standings, players, sessionNames, finishedCount } = rankSessions(
    tournament.sessions.filter((s) => s.status === "FINISHED"),
    tournament.bestSessionsCount ?? Infinity,
  );
  // Les inscrits au tournoi (ils peuvent ne pas encore avoir joué).
  const participants = new Map(tournament.players.map((p) => [p.playerId, p.player] as const));
  return { tournament, standings, players, participants, sessionNames, finishedCount };
}
