import type { Prisma } from "@prisma/client";

/**
 * Une session est publique si elle n'est pas en brouillon et si son tournoi (s'il y en a un)
 * est publié. Les administrateurs voient tout.
 */
export const publicSessionWhere: Prisma.SessionWhereInput = {
  status: { not: "DRAFT" },
  OR: [{ tournamentId: null }, { tournament: { status: { not: "DRAFT" } } }],
};

export const isSessionPublic = (s: { status: string; tournament?: { status: string } | null }) =>
  s.status !== "DRAFT" && s.tournament?.status !== "DRAFT";
