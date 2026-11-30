"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, type ScoreType, type SessionStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseScore } from "@/lib/ranking";

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

/** Renvoie vers la page avec un message (affiché par <Flash />). */
function back(path: string, msg: { erreur?: string; ok?: string }, anchor?: string): never {
  const qs = new URLSearchParams(msg as Record<string, string>).toString();
  redirect(`${path}?${qs}${anchor ? `#${anchor}` : ""}`);
}

function done(path: string, ok?: string, anchor?: string): never {
  revalidatePath("/", "layout");
  if (ok) back(path, { ok }, anchor);
  redirect(`${path}${anchor ? `#${anchor}` : ""}`);
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const optStr = (fd: FormData, key: string) => str(fd, key) || null;
const int = (fd: FormData, key: string) => {
  const n = Number(fd.get(key));
  if (!Number.isInteger(n)) throw new Error(`Paramètre ${key} invalide`);
  return n;
};

const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const isFkError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003";

const SCORE_TYPES: ScoreType[] = ["HIGHER_WINS", "LOWER_WINS", "RANK"];
const STATUSES: SessionStatus[] = ["DRAFT", "IN_PROGRESS", "FINISHED"];

// ---------------------------------------------------------------------------
// Joueurs
// ---------------------------------------------------------------------------

export async function savePlayer(fd: FormData) {
  await requireAdmin();
  const path = "/admin/players";
  const id = fd.get("id") ? int(fd, "id") : null;
  const data = { name: str(fd, "name"), team: optStr(fd, "team") };
  if (!data.name) back(path, { erreur: "Le nom est obligatoire." });

  try {
    if (id) await db.player.update({ where: { id }, data });
    else await db.player.create({ data });
  } catch (e) {
    if (isUniqueError(e)) back(path, { erreur: `Un joueur « ${data.name} » existe déjà.` });
    throw e;
  }
  done(path, id ? "Joueur modifié." : `Joueur « ${data.name} » ajouté.`);
}

export async function deletePlayer(fd: FormData) {
  await requireAdmin();
  const path = "/admin/players";
  try {
    await db.player.delete({ where: { id: int(fd, "id") } });
  } catch (e) {
    if (isFkError(e)) back(path, { erreur: "Ce joueur a participé à des sessions : suppression impossible." });
    throw e;
  }
  done(path, "Joueur supprimé.");
}

// ---------------------------------------------------------------------------
// Jeux
// ---------------------------------------------------------------------------

export async function saveGame(fd: FormData) {
  await requireAdmin();
  const path = "/admin/games";
  const id = fd.get("id") ? int(fd, "id") : null;
  const scoreType = str(fd, "scoreType") as ScoreType;
  const data = {
    name: str(fd, "name"),
    description: optStr(fd, "description"),
    unit: optStr(fd, "unit"),
    scoreType,
  };
  if (!data.name) back(path, { erreur: "Le nom est obligatoire." });
  if (!SCORE_TYPES.includes(scoreType)) back(path, { erreur: "Type de score invalide." });

  try {
    if (id) await db.game.update({ where: { id }, data });
    else await db.game.create({ data });
  } catch (e) {
    if (isUniqueError(e)) back(path, { erreur: `Un jeu « ${data.name} » existe déjà.` });
    throw e;
  }
  done(path, id ? "Jeu modifié." : `Jeu « ${data.name} » ajouté.`);
}

export async function deleteGame(fd: FormData) {
  await requireAdmin();
  const path = "/admin/games";
  try {
    await db.game.delete({ where: { id: int(fd, "id") } });
  } catch (e) {
    if (isFkError(e)) back(path, { erreur: "Ce jeu est utilisé dans des sessions : suppression impossible." });
    throw e;
  }
  done(path, "Jeu supprimé.");
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

function parseDate(raw: string) {
  const d = new Date(`${raw}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function createSession(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const date = parseDate(str(fd, "date"));
  if (!name || !date) back("/admin/sessions", { erreur: "Nom et date obligatoires." });
  const session = await db.session.create({ data: { name, date } });
  done(`/admin/sessions/${session.id}`, "Session créée. Ajoutez maintenant les joueurs et les jeux.");
}

export async function updateSession(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const path = `/admin/sessions/${id}`;
  const name = str(fd, "name");
  const date = parseDate(str(fd, "date"));
  if (!name || !date) back(path, { erreur: "Nom et date obligatoires." });
  await db.session.update({ where: { id }, data: { name, date } });
  done(path, "Session enregistrée.");
}

export async function setSessionStatus(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const status = str(fd, "status") as SessionStatus;
  if (!STATUSES.includes(status)) throw new Error("Statut invalide");
  await db.session.update({ where: { id }, data: { status } });
  done(`/admin/sessions/${id}`, "Statut mis à jour.");
}

export async function deleteSession(fd: FormData) {
  await requireAdmin();
  await db.session.delete({ where: { id: int(fd, "id") } });
  done("/admin/sessions", "Session supprimée.");
}

/** Remplace la liste des inscrits. Les scores des joueurs retirés sont effacés. */
export async function setSessionPlayers(fd: FormData) {
  await requireAdmin();
  const sessionId = int(fd, "id");
  const playerIds = fd.getAll("playerIds").map(Number).filter(Number.isInteger);

  await db.$transaction([
    db.result.deleteMany({ where: { round: { sessionId }, playerId: { notIn: playerIds } } }),
    db.sessionPlayer.deleteMany({ where: { sessionId, playerId: { notIn: playerIds } } }),
    db.sessionPlayer.createMany({
      data: playerIds.map((playerId) => ({ sessionId, playerId })),
      skipDuplicates: true,
    }),
  ]);
  done(`/admin/sessions/${sessionId}`, `${playerIds.length} joueur(s) inscrit(s).`);
}

// ---------------------------------------------------------------------------
// Manches (jeux d'une session)
// ---------------------------------------------------------------------------

function parseCoefficient(fd: FormData) {
  const c = parseScore(str(fd, "coefficient") || "1");
  return c !== null && Number.isFinite(c) && c > 0 ? c : null;
}

export async function addRound(fd: FormData) {
  await requireAdmin();
  const sessionId = int(fd, "sessionId");
  const path = `/admin/sessions/${sessionId}`;
  const coefficient = parseCoefficient(fd);
  if (!coefficient) back(path, { erreur: "Coefficient invalide (nombre positif attendu)." });

  const last = await db.round.aggregate({ where: { sessionId }, _max: { position: true } });
  await db.round.create({
    data: { sessionId, gameId: int(fd, "gameId"), coefficient, position: (last._max.position ?? 0) + 1 },
  });
  done(path, "Jeu ajouté à la session.");
}

export async function updateRound(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const round = await db.round.findUniqueOrThrow({ where: { id } });
  const path = `/admin/sessions/${round.sessionId}`;
  const coefficient = parseCoefficient(fd);
  if (!coefficient) back(path, { erreur: "Coefficient invalide (nombre positif attendu)." });
  await db.round.update({ where: { id }, data: { coefficient } });
  done(path, "Coefficient mis à jour.");
}

async function renumber(orderedIds: number[]) {
  await db.$transaction(
    orderedIds.map((id, i) => db.round.update({ where: { id }, data: { position: i + 1 } })),
  );
}

export async function moveRound(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const dir = str(fd, "dir") === "up" ? -1 : 1;
  const round = await db.round.findUniqueOrThrow({ where: { id } });
  const ids = (
    await db.round.findMany({ where: { sessionId: round.sessionId }, orderBy: { position: "asc" } })
  ).map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
  await renumber(ids);
  done(`/admin/sessions/${round.sessionId}`, undefined, "jeux");
}

export async function deleteRound(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const round = await db.round.delete({ where: { id } });
  const ids = (
    await db.round.findMany({ where: { sessionId: round.sessionId }, orderBy: { position: "asc" } })
  ).map((r) => r.id);
  await renumber(ids);
  done(`/admin/sessions/${round.sessionId}`, "Jeu retiré de la session (scores supprimés).");
}

// ---------------------------------------------------------------------------
// Scores
// ---------------------------------------------------------------------------

/** Enregistre tous les scores d'une manche. Champ vide = n'a pas joué. */
export async function saveResults(fd: FormData) {
  await requireAdmin();
  const roundId = int(fd, "roundId");
  const round = await db.round.findUniqueOrThrow({
    where: { id: roundId },
    include: { session: { include: { players: { include: { player: true } } } } },
  });
  const path = `/admin/sessions/${round.sessionId}`;

  const upserts: { playerId: number; value: number }[] = [];
  const removals: number[] = [];
  const invalid: string[] = [];

  for (const { player } of round.session.players) {
    const raw = fd.get(`score_${player.id}`);
    if (raw === null) continue; // champ absent du formulaire : on ne touche à rien
    const value = parseScore(String(raw));
    if (value === null) removals.push(player.id);
    else if (Number.isNaN(value)) invalid.push(player.name);
    else upserts.push({ playerId: player.id, value });
  }

  const anchor = `manche-${roundId}`;
  if (invalid.length) back(path, { erreur: `Score invalide pour : ${invalid.join(", ")}.` }, anchor);

  await db.$transaction([
    db.result.deleteMany({ where: { roundId, playerId: { in: removals } } }),
    ...upserts.map(({ playerId, value }) =>
      db.result.upsert({
        where: { roundId_playerId: { roundId, playerId } },
        create: { roundId, playerId, value },
        update: { value },
      }),
    ),
  ]);
  done(path, `Scores enregistrés (${upserts.length}).`, anchor);
}
