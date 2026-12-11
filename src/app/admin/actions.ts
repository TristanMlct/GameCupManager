"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, type RoundFormat, type ScoreType, type SessionStatus, type TournamentStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { parsePointsTable, parseScore } from "@/lib/ranking";
import { parseHttpUrl } from "@/lib/format";
import {
  addPlayersToTournament,
  addTournamentPlayersToSession,
  removePlayersFromTournament,
} from "@/lib/registrations";
import {
  MAX_BRACKET_PLAYERS,
  MIN_BRACKET_PLAYERS,
  generateBracket,
  isPlayed,
  setMatchResult,
  type BracketMatch,
} from "@/lib/bracket";
import {
  FINALS_PHASE,
  HEATS_PHASE,
  assignHeats,
  buildFinals,
  type HeatEntry,
} from "@/lib/heats";
import { MAX_TEAM_SIZE, captains, makeTeams, normalizeTeams, type TeamMember } from "@/lib/teams";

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
const STATUSES: SessionStatus[] = ["DRAFT", "UPCOMING", "IN_PROGRESS", "FINISHED"];
const TOURNAMENT_STATUSES: TournamentStatus[] = ["DRAFT", "ACTIVE", "FINISHED"];
const FORMATS: RoundFormat[] = ["RANKING", "BRACKET", "HEATS"];

/** Lien externe optionnel : vide → null, invalide → undefined (à signaler). */
function optUrl(fd: FormData, key: string): string | null | undefined {
  const raw = str(fd, key);
  if (!raw) return null;
  return parseHttpUrl(raw) ?? undefined;
}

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

/** Champs d'un jeu du catalogue : identité et réglages par défaut (repris à l'ajout dans une session). */
function parseGame(fd: FormData, path: string) {
  const scoreType = str(fd, "scoreType") as ScoreType;
  const name = str(fd, "name");
  if (!name) back(path, { erreur: "Le nom est obligatoire." });
  if (!SCORE_TYPES.includes(scoreType)) back(path, { erreur: "Type de score invalide." });
  const config = parseRoundConfig(fd, path);
  return {
    data: {
      name,
      description: optStr(fd, "description"),
      unit: optStr(fd, "unit"),
      scoreType,
      externalUrl: config.externalUrl,
      defaultFormat: config.format,
      defaultTeamSize: config.teamSize,
      defaultCoefficient: config.coefficient,
      defaultPointsTable: config.pointsTable,
    },
    config,
  };
}

export async function saveGame(fd: FormData) {
  await requireAdmin();
  const path = "/admin/games";
  const id = fd.get("id") ? int(fd, "id") : null;
  const { data } = parseGame(fd, path);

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
// Tournois
// ---------------------------------------------------------------------------

function parseDate(raw: string) {
  const d = new Date(`${raw}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function saveTournament(fd: FormData) {
  await requireAdmin();
  const id = fd.get("id") ? int(fd, "id") : null;
  const path = id ? `/admin/tournaments/${id}` : "/admin/tournaments";
  const name = str(fd, "name");
  const startDate = parseDate(str(fd, "startDate"));
  const endDate = parseDate(str(fd, "endDate"));
  if (!name || !startDate || !endDate) back(path, { erreur: "Nom et dates obligatoires." });
  if (endDate < startDate) back(path, { erreur: "La date de fin précède la date de début." });

  const bestRaw = str(fd, "bestSessionsCount");
  const best = bestRaw === "" ? null : Number(bestRaw);
  if (best !== null && (!Number.isInteger(best) || best < 1)) {
    back(path, { erreur: "Nombre de sessions retenues invalide (entier ≥ 1, ou vide pour toutes)." });
  }

  const data = { name, description: optStr(fd, "description"), startDate, endDate, bestSessionsCount: best };
  if (id) {
    await db.tournament.update({ where: { id }, data });
    done(path, "Tournoi enregistré.");
  }
  const t = await db.tournament.create({ data });
  done(`/admin/tournaments/${t.id}`, "Tournoi créé. Ajoutez-lui des sessions, puis publiez-le.");
}

export async function setTournamentStatus(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const status = str(fd, "status") as TournamentStatus;
  if (!TOURNAMENT_STATUSES.includes(status)) throw new Error("Statut invalide");
  await db.tournament.update({ where: { id }, data: { status } });
  done(`/admin/tournaments/${id}`, "Statut du tournoi mis à jour.");
}

export async function deleteTournament(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  try {
    await db.tournament.delete({ where: { id } });
  } catch (e) {
    if (isFkError(e)) {
      back(`/admin/tournaments/${id}`, {
        erreur: "Ce tournoi contient des sessions : supprimez-les ou détachez-les d'abord.",
      });
    }
    throw e;
  }
  done("/admin/tournaments", "Tournoi supprimé.");
}

/** Remplace la liste des inscrits du tournoi (joueurs sans compte GitLab, corrections). */
export async function setTournamentPlayers(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const wanted = new Set(fd.getAll("playerIds").map(Number).filter(Number.isInteger));
  const current = new Set((await db.tournamentPlayer.findMany({ where: { tournamentId: id } })).map((r) => r.playerId));
  await removePlayersFromTournament(id, [...current].filter((p) => !wanted.has(p)));
  await addPlayersToTournament(id, [...wanted].filter((p) => !current.has(p)));
  done(`/admin/tournaments/${id}`, `${wanted.size} joueur(s) inscrit(s) au tournoi.`, "inscrits");
}

export async function addTournamentSession(fd: FormData) {
  await requireAdmin();
  const tournamentId = int(fd, "tournamentId");
  const path = `/admin/tournaments/${tournamentId}`;
  const name = str(fd, "name");
  const date = parseDate(str(fd, "date"));
  if (!name || !date) back(path, { erreur: "Nom et date obligatoires." });
  const session = await db.session.create({ data: { name, date, tournamentId } });
  await addTournamentPlayersToSession(session.id, tournamentId);
  done(`/admin/sessions/${session.id}`, "Session créée avec les inscrits du tournoi. Ajoutez maintenant les jeux.");
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export async function updateSession(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const path = `/admin/sessions/${id}`;
  const name = str(fd, "name");
  const date = parseDate(str(fd, "date"));
  if (!name || !date) back(path, { erreur: "Nom et date obligatoires." });
  const data: Prisma.SessionUncheckedUpdateInput = { name, date };
  if (fd.has("tournamentId")) {
    const raw = str(fd, "tournamentId");
    data.tournamentId = raw === "" ? null : Number(raw);
    if (data.tournamentId !== null && !(await db.tournament.findUnique({ where: { id: data.tournamentId } }))) {
      back(path, { erreur: "Tournoi introuvable." });
    }
  }
  const before = await db.session.findUniqueOrThrow({ where: { id } });
  await db.session.update({ where: { id }, data });
  if (data.tournamentId && data.tournamentId !== before.tournamentId) {
    await addTournamentPlayersToSession(id, data.tournamentId as number);
  }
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

  // Tableaux et poules sont construits à partir des inscrits : si la liste change, ils sont réinitialisés.
  const before = new Set((await db.sessionPlayer.findMany({ where: { sessionId } })).map((p) => p.playerId));
  const changed = before.size !== playerIds.length || playerIds.some((id) => !before.has(id));
  const hadBrackets =
    changed &&
    (await db.bracketMatch.count({ where: { round: { sessionId } } })) +
      (await db.heatEntry.count({ where: { round: { sessionId } } })) >
      0;

  await db.$transaction([
    ...(changed
      ? [
          db.bracketMatch.deleteMany({ where: { round: { sessionId } } }),
          db.heatEntry.deleteMany({ where: { round: { sessionId } } }),
          db.teamMember.deleteMany({ where: { round: { sessionId } } }),
        ]
      : []),
    db.result.deleteMany({ where: { round: { sessionId }, playerId: { notIn: playerIds } } }),
    db.sessionPlayer.deleteMany({ where: { sessionId, playerId: { notIn: playerIds } } }),
    db.sessionPlayer.createMany({
      data: playerIds.map((playerId) => ({ sessionId, playerId })),
      skipDuplicates: true,
    }),
  ]);
  done(
    `/admin/sessions/${sessionId}`,
    `${playerIds.length} joueur(s) inscrit(s).` +
      (hadBrackets ? " Les tableaux et poules existants ont été réinitialisés : générez-les à nouveau." : ""),
  );
}

// ---------------------------------------------------------------------------
// Manches (jeux d'une session)
// ---------------------------------------------------------------------------

function parseCoefficient(fd: FormData) {
  const c = parseScore(str(fd, "coefficient") || "1");
  return c !== null && Number.isFinite(c) && c > 0 ? c : null;
}

/** Réglages d'une manche communs à la création et à la modification. */
function parseRoundConfig(fd: FormData, path: string) {
  const coefficient = parseCoefficient(fd);
  if (!coefficient) back(path, { erreur: "Coefficient invalide (nombre positif attendu)." });

  const pointsTable = parsePointsTable(str(fd, "pointsTable"));
  if (pointsTable.some(Number.isNaN)) {
    back(path, { erreur: "Barème invalide : listez des nombres positifs séparés par des virgules (ex. 10, 7, 5, 3, 1)." });
  }

  const externalUrl = optUrl(fd, "externalUrl");
  if (externalUrl === undefined) back(path, { erreur: "Lien invalide (http:// ou https:// attendu)." });

  const format = (str(fd, "format") || "RANKING") as RoundFormat;
  if (!FORMATS.includes(format)) back(path, { erreur: "Format invalide." });

  const teamSize = Number(str(fd, "teamSize") || "1");
  if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > MAX_TEAM_SIZE) {
    back(path, { erreur: `Joueurs par équipe invalide (1 à ${MAX_TEAM_SIZE}).` });
  }

  return { coefficient, pointsTable, externalUrl, format, teamSize: format === "BRACKET" ? teamSize : 1 };
}

/** Ajoute un jeu en fin de session, avec les réglages donnés, puis renvoie vers sa saisie. */
async function appendRound(sessionId: number, gameId: number, config: RoundConfigInput, created?: string): Promise<never> {
  const last = await db.round.aggregate({ where: { sessionId }, _max: { position: true } });
  const round = await db.round.create({
    data: { sessionId, gameId, position: (last._max.position ?? 0) + 1, ...config },
  });
  const next =
    config.format === "BRACKET"
      ? "Générez son tableau dans la section « Saisie des scores »."
      : config.format === "HEATS"
        ? "Répartissez les joueurs en poules dans la section « Saisie des scores »."
        : "";
  done(`/admin/sessions/${sessionId}`, `${created ?? "Jeu ajouté à la session."} ${next}`.trim(), `manche-${round.id}`);
}

type RoundConfigInput = {
  format: RoundFormat;
  teamSize: number;
  coefficient: number;
  pointsTable: number[];
  externalUrl: string | null;
};

/** Ajoute un jeu du catalogue à une session, avec les réglages par défaut du jeu. */
export async function addRound(fd: FormData) {
  await requireAdmin();
  const sessionId = int(fd, "sessionId");
  const game = await db.game.findUniqueOrThrow({ where: { id: int(fd, "gameId") } });
  await appendRound(sessionId, game.id, {
    format: game.defaultFormat,
    teamSize: game.defaultTeamSize,
    coefficient: game.defaultCoefficient,
    pointsTable: game.defaultPointsTable,
    // Lien : celui du catalogue s'applique tant que la session n'en définit pas d'autre.
    externalUrl: null,
  });
}

/** Crée un jeu dans le catalogue depuis une session (avec ces réglages par défaut) et l'y ajoute. */
export async function createGameAndAddRound(fd: FormData) {
  await requireAdmin();
  const sessionId = int(fd, "sessionId");
  const path = `/admin/sessions/${sessionId}`;
  const { data, config } = parseGame(fd, path);
  let gameId: number;
  try {
    gameId = (await db.game.create({ data })).id;
  } catch (e) {
    if (isUniqueError(e)) {
      back(path, { erreur: `Le jeu « ${data.name} » existe déjà dans le catalogue : choisissez-le dans la liste.` }, "jeux");
    }
    throw e;
  }
  await appendRound(sessionId, gameId, { ...config, externalUrl: null }, `Jeu « ${data.name} » créé et ajouté à la session.`);
}

export async function updateRound(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const round = await db.round.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { results: true, matches: true, heatEntries: true } } },
  });
  const path = `/admin/sessions/${round.sessionId}`;
  const config = parseRoundConfig(fd, path);

  const { results, matches, heatEntries } = round._count;
  if (config.teamSize !== round.teamSize && matches > 0) {
    back(
      path,
      { erreur: "Impossible de changer la taille des équipes : le tableau est déjà tiré. Supprimez-le d'abord." },
      "jeux",
    );
  }
  if (config.format !== round.format && results + matches + heatEntries > 0) {
    back(
      path,
      { erreur: "Impossible de changer le format : ce jeu contient déjà des scores, un tableau ou des poules. Retirez-le puis ajoutez-le à nouveau." },
      "jeux",
    );
  }
  await db.round.update({ where: { id }, data: config });
  done(path, "Jeu mis à jour.", "jeux");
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

// ---------------------------------------------------------------------------
// Tableaux à élimination directe
// ---------------------------------------------------------------------------

/** Remplace tout le tableau d'une manche (atomique) ; `members` : nouvelles équipes, si elles changent. */
async function saveBracket(roundId: number, matches: BracketMatch[], members?: TeamMember[]) {
  await db.$transaction([
    ...(members
      ? [
          db.teamMember.deleteMany({ where: { roundId } }),
          db.teamMember.createMany({ data: members.map((m) => ({ roundId, ...m })) }),
        ]
      : []),
    db.bracketMatch.deleteMany({ where: { roundId } }),
    db.bracketMatch.createMany({
      data: matches.map((m) => ({
        roundId,
        stage: m.stage,
        index: m.index,
        playerAId: m.playerAId,
        playerBId: m.playerBId,
        scoreA: m.scoreA,
        scoreB: m.scoreB,
        winnerId: m.winnerId,
      })),
    }),
  ]);
}

export async function createBracket(fd: FormData) {
  await requireAdmin();
  const roundId = int(fd, "roundId");
  const round = await db.round.findUniqueOrThrow({
    where: { id: roundId },
    include: {
      matches: true,
      session: { include: { players: { orderBy: { registeredAt: "asc" } } } },
    },
  });
  const path = `/admin/sessions/${round.sessionId}`;
  const anchor = `manche-${roundId}`;

  if (round.format !== "BRACKET") back(path, { erreur: "Ce jeu n'est pas un tableau à élimination directe." }, anchor);
  if (round.session.status === "FINISHED") back(path, { erreur: "La session est terminée : rouvrez-la d'abord." }, anchor);
  if (round.matches.some(isPlayed) && str(fd, "confirm") !== "yes") {
    back(path, { erreur: "Des matchs sont déjà joués : cochez la confirmation pour effacer le tableau." }, anchor);
  }

  const ids = round.session.players.map((p) => p.playerId);
  const size = round.teamSize;
  const entrants = size > 1 ? Math.floor(ids.length / size) : ids.length;
  if (entrants < MIN_BRACKET_PLAYERS || entrants > MAX_BRACKET_PLAYERS) {
    back(
      path,
      {
        erreur:
          size > 1
            ? `Un tableau en équipes de ${size} demande entre ${MIN_BRACKET_PLAYERS * size} et ${MAX_BRACKET_PLAYERS * size} joueurs inscrits.`
            : `Un tableau demande entre ${MIN_BRACKET_PLAYERS} et ${MAX_BRACKET_PLAYERS} joueurs inscrits.`,
      },
      anchor,
    );
  }

  // « registration » : ordre d'inscription = ordre des têtes de série (et des équipes) ; sinon tirage au sort.
  if (str(fd, "seeding") !== "registration") {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  const members = size > 1 ? makeTeams(ids, size) : [];
  await saveBracket(roundId, generateBracket(size > 1 ? captains(members) : ids), members);
  done(path, size > 1 ? `Équipes tirées et tableau généré (${entrants} équipes).` : "Tableau généré.", anchor);
}

/** Modifie la composition des équipes (champ `team_<joueur>`), tant qu'aucun match n'est joué. */
export async function setTeams(fd: FormData) {
  await requireAdmin();
  const roundId = int(fd, "roundId");
  const round = await db.round.findUniqueOrThrow({ where: { id: roundId }, include: { matches: true, teamMembers: true } });
  const path = `/admin/sessions/${round.sessionId}`;
  const anchor = `manche-${roundId}`;
  if (round.teamMembers.length === 0) back(path, { erreur: "Ce tableau n'est pas en équipes." }, anchor);
  if (round.matches.some(isPlayed)) {
    back(path, { erreur: "Des matchs sont déjà joués : les équipes ne peuvent plus changer (régénérez le tableau)." }, anchor);
  }
  let members: TeamMember[];
  try {
    members = normalizeTeams(
      round.teamMembers.map((m) => {
        const t = Number(fd.get(`team_${m.playerId}`));
        return { playerId: m.playerId, team: Number.isInteger(t) && t >= 0 ? t : m.team };
      }),
    );
  } catch (e) {
    back(path, { erreur: e instanceof Error ? e.message : "Équipes invalides." }, anchor);
  }
  await saveBracket(roundId, generateBracket(captains(members)), members);
  done(path, "Équipes modifiées, tableau mis à jour.", anchor);
}

export async function deleteBracket(fd: FormData) {
  await requireAdmin();
  const roundId = int(fd, "roundId");
  const round = await db.round.findUniqueOrThrow({ where: { id: roundId } });
  await db.$transaction([
    db.bracketMatch.deleteMany({ where: { roundId } }),
    db.teamMember.deleteMany({ where: { roundId } }),
  ]);
  done(`/admin/sessions/${round.sessionId}`, "Tableau supprimé.", `manche-${roundId}`);
}

/** Score d'un match ; les deux champs vides effacent le résultat. */
export async function saveMatch(fd: FormData) {
  await requireAdmin();
  const roundId = int(fd, "roundId");
  const round = await db.round.findUniqueOrThrow({ where: { id: roundId }, include: { matches: true } });
  const path = `/admin/sessions/${round.sessionId}`;
  const anchor = `manche-${roundId}`;

  const scoreA = parseScore(str(fd, "scoreA"));
  const scoreB = parseScore(str(fd, "scoreB"));
  if ((scoreA !== null && Number.isNaN(scoreA)) || (scoreB !== null && Number.isNaN(scoreB))) {
    back(path, { erreur: "Score invalide." }, anchor);
  }

  let updated: BracketMatch[];
  try {
    updated = setMatchResult(round.matches, int(fd, "stage"), int(fd, "index"), scoreA, scoreB);
  } catch (e) {
    back(path, { erreur: e instanceof Error ? e.message : "Score refusé." }, anchor);
  }
  await saveBracket(roundId, updated);
  done(path, "Score enregistré.", anchor);
}

// ---------------------------------------------------------------------------
// Poules puis finales (Mario Kart…)
// ---------------------------------------------------------------------------

async function loadHeatsRound(roundId: number) {
  const round = await db.round.findUniqueOrThrow({
    where: { id: roundId },
    include: {
      game: true,
      heatEntries: true,
      session: { include: { players: { orderBy: { registeredAt: "asc" } } } },
    },
  });
  const path = `/admin/sessions/${round.sessionId}`;
  const anchor = `manche-${roundId}`;
  if (round.format !== "HEATS") back(path, { erreur: "Ce jeu n'est pas au format poules puis finales." }, anchor);
  if (round.session.status === "FINISHED") back(path, { erreur: "La session est terminée : rouvrez-la d'abord." }, anchor);
  return { round, path, anchor };
}

async function saveHeatEntries(roundId: number, phase: number, entries: HeatEntry[]) {
  await db.$transaction([
    db.heatEntry.deleteMany({ where: { roundId, phase } }),
    db.heatEntry.createMany({ data: entries.map((e) => ({ roundId, ...e })) }),
  ]);
}

/** Répartit les participants en poules (tirage au sort ou ordre d'inscription). Efface poules et finales. */
export async function generateHeats(fd: FormData) {
  await requireAdmin();
  const { round, path, anchor } = await loadHeatsRound(int(fd, "roundId"));
  if (round.heatEntries.some((e) => e.value !== null) && str(fd, "confirm") !== "yes") {
    back(path, { erreur: "Des scores sont déjà saisis : cochez la confirmation pour refaire les poules." }, anchor);
  }
  const count = int(fd, "count");
  const ids = round.session.players.map((p) => p.playerId);
  if (str(fd, "seeding") !== "registration") {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  let entries: HeatEntry[];
  try {
    entries = assignHeats(ids, count);
  } catch (e) {
    back(path, { erreur: e instanceof Error ? e.message : "Répartition impossible." }, anchor);
  }
  await db.$transaction([
    db.heatEntry.deleteMany({ where: { roundId: round.id } }),
    db.heatEntry.createMany({ data: entries.map((e) => ({ roundId: round.id, ...e })) }),
  ]);
  done(path, `Joueurs répartis en ${count} poule(s).`, anchor);
}

/**
 * Enregistre les scores d'une phase (champ `score_<joueur>`, vide = pas encore joué / absent) et,
 * pour les poules, la poule de chaque joueur (`group_<joueur>`). Les poules sont figées une fois
 * les finales lancées.
 */
export async function saveHeatScores(fd: FormData) {
  await requireAdmin();
  const { round, path, anchor } = await loadHeatsRound(int(fd, "roundId"));
  const phase = int(fd, "phase") === FINALS_PHASE ? FINALS_PHASE : HEATS_PHASE;
  if (phase === HEATS_PHASE && round.heatEntries.some((e) => e.phase === FINALS_PHASE)) {
    back(path, { erreur: "Les finales sont lancées : supprimez-les pour modifier les poules." }, anchor);
  }
  const current = round.heatEntries.filter((e) => e.phase === phase);
  const heatCount = Math.max(0, ...current.map((e) => e.group)) + 1;
  const invalid: number[] = [];
  const updated: HeatEntry[] = current.map((e) => {
    const raw = fd.get(`score_${e.playerId}`);
    let value = e.value;
    if (raw !== null) {
      const v = parseScore(String(raw));
      if (v !== null && Number.isNaN(v)) invalid.push(e.playerId);
      else value = v;
    }
    let group = e.group;
    if (phase === HEATS_PHASE && fd.has(`group_${e.playerId}`)) {
      const g = Number(fd.get(`group_${e.playerId}`));
      if (Number.isInteger(g) && g >= 0 && g < heatCount) group = g;
    }
    return { phase, group, playerId: e.playerId, value };
  });
  if (invalid.length) back(path, { erreur: `Score invalide pour ${invalid.length} joueur(s).` }, anchor);
  await saveHeatEntries(round.id, phase, updated);
  done(path, phase === HEATS_PHASE ? "Poules enregistrées." : "Finales enregistrées.", anchor);
}

/** Compose les finales d'après les scores des poules : les meilleurs en finale principale, etc. */
export async function generateFinals(fd: FormData) {
  await requireAdmin();
  const { round, path, anchor } = await loadHeatsRound(int(fd, "roundId"));
  let finals: HeatEntry[];
  try {
    finals = buildFinals(round.heatEntries, round.game.scoreType, int(fd, "count"));
  } catch (e) {
    back(path, { erreur: e instanceof Error ? e.message : "Finales impossibles." }, anchor);
  }
  await saveHeatEntries(round.id, FINALS_PHASE, finals);
  done(path, "Finales lancées : saisissez leurs scores.", anchor);
}

/** Supprime les finales (et leurs scores) pour pouvoir corriger les poules. */
export async function deleteFinals(fd: FormData) {
  await requireAdmin();
  const { round, path, anchor } = await loadHeatsRound(int(fd, "roundId"));
  await db.heatEntry.deleteMany({ where: { roundId: round.id, phase: FINALS_PHASE } });
  done(path, "Finales supprimées.", anchor);
}
