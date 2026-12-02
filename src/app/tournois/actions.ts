"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, safeNext } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCurrentPlayer } from "@/lib/players";

/**
 * Inscriptions en libre-service : tout compte GitLab connecté s'inscrit lui-même.
 * Possible uniquement tant que la session est « Inscriptions ouvertes ».
 */

const back = (path: string, msg: { erreur?: string; ok?: string }): never => {
  revalidatePath("/", "layout");
  redirect(`${path}?${new URLSearchParams(msg as Record<string, string>)}`);
};

/** Page de retour : chemin interne sans query. */
const returnPath = (fd: FormData) => safeNext(String(fd.get("returnTo") ?? ""))?.split("?")[0] ?? "/tournois";

async function currentPlayer(path: string) {
  await requireUser(path);
  const player = await getCurrentPlayer();
  if (!player) {
    return back(path, { erreur: "Connectez-vous avec votre compte GitLab pour vous inscrire." });
  }
  return player;
}

const sessionId = (fd: FormData) => Number(fd.get("sessionId"));
const tournamentId = (fd: FormData) => Number(fd.get("tournamentId"));

export async function registerToSession(fd: FormData) {
  const path = returnPath(fd);
  const player = await currentPlayer(path);
  const session = Number.isInteger(sessionId(fd))
    ? await db.session.findUnique({ where: { id: sessionId(fd) }, include: { tournament: true } })
    : null;
  if (!session || session.tournament?.status === "DRAFT") back(path, { erreur: "Session introuvable." });
  if (session!.status !== "OPEN") back(path, { erreur: "Les inscriptions ne sont pas ouvertes pour cette session." });

  await db.sessionPlayer.createMany({
    data: [{ sessionId: session!.id, playerId: player.id }],
    skipDuplicates: true,
  });
  back(path, { ok: `Vous êtes inscrit à « ${session!.name} ».` });
}

export async function unregisterFromSession(fd: FormData) {
  const path = returnPath(fd);
  const player = await currentPlayer(path);
  const session = Number.isInteger(sessionId(fd))
    ? await db.session.findUnique({ where: { id: sessionId(fd) } })
    : null;
  if (!session) back(path, { erreur: "Session introuvable." });
  if (session!.status !== "OPEN") {
    back(path, { erreur: "La session a commencé : contactez un administrateur pour vous désinscrire." });
  }
  await db.sessionPlayer.deleteMany({ where: { sessionId: session!.id, playerId: player.id } });
  back(path, { ok: `Vous êtes désinscrit de « ${session!.name} ».` });
}

/** Inscription (ou désinscription) à toutes les sessions encore ouvertes d'un tournoi. */
async function toggleAll(fd: FormData, register: boolean) {
  const path = returnPath(fd);
  const player = await currentPlayer(path);
  const tournament = Number.isInteger(tournamentId(fd))
    ? await db.tournament.findUnique({
        where: { id: tournamentId(fd) },
        include: { sessions: { where: { status: "OPEN" } } },
      })
    : null;
  if (!tournament || tournament.status === "DRAFT") back(path, { erreur: "Tournoi introuvable." });

  const open = tournament!.sessions;
  if (open.length === 0) back(path, { erreur: "Aucune session ouverte aux inscriptions pour le moment." });

  if (register) {
    await db.sessionPlayer.createMany({
      data: open.map((s) => ({ sessionId: s.id, playerId: player.id })),
      skipDuplicates: true,
    });
    back(path, { ok: `Vous êtes inscrit à ${open.length} session(s).` });
  }
  await db.sessionPlayer.deleteMany({
    where: { playerId: player.id, sessionId: { in: open.map((s) => s.id) } },
  });
  back(path, { ok: `Vous êtes désinscrit de ${open.length} session(s).` });
}

export const registerToTournament = async (fd: FormData) => toggleAll(fd, true);
export const unregisterFromTournament = async (fd: FormData) => toggleAll(fd, false);
