import "server-only";
import { db } from "./db";
import { publicSessionWhere } from "./visibility";

/** Sessions publiques en cours, avec leurs jeux : ce qui se joue maintenant. */
export function getSessionsInProgress() {
  return db.session.findMany({
    where: { AND: [publicSessionWhere, { status: "IN_PROGRESS" }] },
    orderBy: [{ date: "asc" }, { id: "asc" }],
    include: { tournament: true, rounds: { orderBy: { position: "asc" }, include: { game: true } } },
  });
}
