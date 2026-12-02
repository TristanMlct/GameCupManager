"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCurrentPlayer } from "@/lib/players";
import { addPlayersToTournament, removePlayersFromTournament } from "@/lib/registrations";

/**
 * Inscription en libre-service : tout compte GitLab connecté s'inscrit lui-même à un tournoi publié.
 * Il rejoint ainsi par défaut toutes les sessions pas encore commencées.
 */

const back = (path: string, msg: { erreur?: string; ok?: string }): never => {
  revalidatePath("/", "layout");
  redirect(`${path}?${new URLSearchParams(msg as Record<string, string>)}`);
};

async function context(fd: FormData) {
  const id = Number(fd.get("tournamentId"));
  const path = Number.isInteger(id) ? `/tournois/${id}` : "/";
  await requireUser(path);
  const player = await getCurrentPlayer();
  if (!player) back(path, { erreur: "Connectez-vous avec votre compte GitLab pour vous inscrire." });
  const tournament = Number.isInteger(id) ? await db.tournament.findUnique({ where: { id } }) : null;
  if (!tournament || tournament.status === "DRAFT") back("/", { erreur: "Tournoi introuvable." });
  return { path, player: player!, tournament: tournament! };
}

export async function registerToTournament(fd: FormData) {
  const { path, player, tournament } = await context(fd);
  if (tournament.status !== "ACTIVE") back(path, { erreur: "Les inscriptions à ce tournoi sont closes." });
  await addPlayersToTournament(tournament.id, [player.id]);
  back(path, { ok: `Vous êtes inscrit à « ${tournament.name} ». Vous participez à toutes ses sessions.` });
}

export async function unregisterFromTournament(fd: FormData) {
  const { path, player, tournament } = await context(fd);
  if (tournament.status !== "ACTIVE") back(path, { erreur: "Ce tournoi est terminé." });
  await removePlayersFromTournament(tournament.id, [player.id]);
  back(path, {
    ok: "Vous êtes désinscrit. Les sessions déjà commencées conservent vos résultats ; un administrateur peut vous y retirer.",
  });
}
