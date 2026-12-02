import "server-only";
import type { Player } from "@prisma/client";
import { db } from "./db";
import { getUser } from "./auth";

/**
 * Joueur associé à un compte GitLab, créé à la première connexion.
 * Le nom vient du profil GitLab ; s'il est déjà pris par un autre joueur (saisi à la main
 * par un administrateur), on ajoute le nom d'utilisateur pour ne jamais se lier à un inconnu.
 */
export async function ensurePlayerForGitlabUser(username: string, name: string): Promise<Player> {
  const gitlabUsername = username.toLowerCase();
  const existing = await db.player.findUnique({ where: { gitlabUsername } });
  if (existing) return existing;

  const displayName = name.trim() || username;
  const taken = await db.player.findUnique({ where: { name: displayName } });
  return db.player.create({
    data: { name: taken ? `${displayName} (${username})` : displayName, gitlabUsername },
  });
}

/** Joueur de l'utilisateur connecté ; null s'il n'est pas connecté via GitLab (ex. mot de passe admin). */
export async function getCurrentPlayer(): Promise<Player | null> {
  const user = await getUser();
  if (!user || user.provider !== "gitlab") return null;
  return db.player.findUnique({ where: { gitlabUsername: user.username.toLowerCase() } });
}
