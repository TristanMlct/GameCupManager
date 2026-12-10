import "server-only";
import { db } from "./db";

/**
 * Inscriptions : un joueur s'inscrit à un **tournoi** ; il est alors ajouté par défaut à toutes ses
 * sessions pas encore commencées (brouillon ou à venir). Les sessions déjà commencées ou terminées
 * ne bougent pas (leur classement est figé) : un administrateur peut ajuster session par session.
 */

const NOT_STARTED = ["DRAFT", "UPCOMING"] as const;

/** Inscrit des joueurs à un tournoi et à ses sessions pas encore commencées. */
export async function addPlayersToTournament(tournamentId: number, playerIds: number[]) {
  if (playerIds.length === 0) return;
  const sessions = await db.session.findMany({
    where: { tournamentId, status: { in: [...NOT_STARTED] } },
    select: { id: true },
  });
  await db.$transaction([
    db.tournamentPlayer.createMany({
      data: playerIds.map((playerId) => ({ tournamentId, playerId })),
      skipDuplicates: true,
    }),
    // Les inscrits à une session changent : un tableau ou des poules déjà tirés ne seraient plus valables.
    db.bracketMatch.deleteMany({ where: { round: { sessionId: { in: sessions.map((s) => s.id) } } } }),
    db.heatEntry.deleteMany({ where: { round: { sessionId: { in: sessions.map((s) => s.id) } } } }),
    db.teamMember.deleteMany({ where: { round: { sessionId: { in: sessions.map((s) => s.id) } } } }),
    ...sessions.map((s) =>
      db.sessionPlayer.createMany({
        data: playerIds.map((playerId) => ({ sessionId: s.id, playerId })),
        skipDuplicates: true,
      }),
    ),
  ]);
}

/** Désinscrit des joueurs d'un tournoi et de ses sessions pas encore commencées. */
export async function removePlayersFromTournament(tournamentId: number, playerIds: number[]) {
  if (playerIds.length === 0) return;
  const sessions = await db.session.findMany({
    where: { tournamentId, status: { in: [...NOT_STARTED] } },
    select: { id: true },
  });
  const sessionIds = sessions.map((s) => s.id);
  await db.$transaction([
    db.bracketMatch.deleteMany({ where: { round: { sessionId: { in: sessionIds } } } }),
    db.heatEntry.deleteMany({ where: { round: { sessionId: { in: sessionIds } } } }),
    db.teamMember.deleteMany({ where: { round: { sessionId: { in: sessionIds } } } }),
    db.result.deleteMany({ where: { round: { sessionId: { in: sessionIds } }, playerId: { in: playerIds } } }),
    db.sessionPlayer.deleteMany({ where: { sessionId: { in: sessionIds }, playerId: { in: playerIds } } }),
    db.tournamentPlayer.deleteMany({ where: { tournamentId, playerId: { in: playerIds } } }),
  ]);
}

/** Ajoute à une session tous les inscrits de son tournoi (création, rattachement). */
export async function addTournamentPlayersToSession(sessionId: number, tournamentId: number) {
  const registrations = await db.tournamentPlayer.findMany({ where: { tournamentId } });
  await db.sessionPlayer.createMany({
    data: registrations.map((r) => ({ sessionId, playerId: r.playerId, registeredAt: r.registeredAt })),
    skipDuplicates: true,
  });
}
