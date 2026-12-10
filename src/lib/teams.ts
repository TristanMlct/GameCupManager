/**
 * Équipes d'un tableau à élimination directe (baby-foot en 2 contre 2…) — fonctions pures.
 *
 * Dans le tableau, une équipe est représentée par son « capitaine » (le membre au plus petit
 * identifiant) : la logique du tableau reste celle des matchs individuels. Chaque membre reçoit ensuite la place
 * de son équipe, comptée en joueurs (sur 4 équipes de 2 : vainqueurs 1ers, finalistes 3es,
 * demi-finalistes 5es), ce qui donne les mêmes points qu'en individuel.
 */

export const MAX_TEAM_SIZE = 4;

export interface TeamMember {
  playerId: number;
  /** n° d'équipe à partir de 0 ; l'équipe 0 est la tête de série n° 1 */
  team: number;
}

/**
 * Forme des équipes de `size` joueurs dans l'ordre donné (tirage ou ordre d'inscription).
 * Les joueurs restants (nombre non multiple de `size`) complètent les premières équipes,
 * qui jouent alors à tour de rôle (ex. 9 joueurs en 2 contre 2 : une équipe de 3).
 */
export function makeTeams(playerIds: number[], size: number): TeamMember[] {
  if (!Number.isInteger(size) || size < 2 || size > MAX_TEAM_SIZE) {
    throw new Error(`Taille d'équipe invalide (2 à ${MAX_TEAM_SIZE}).`);
  }
  const count = Math.floor(playerIds.length / size);
  if (count < 2) throw new Error(`Il faut au moins ${size * 2} joueurs pour former deux équipes de ${size}.`);
  return playerIds.map((playerId, i) => ({ playerId, team: i < count * size ? Math.floor(i / size) : i - count * size }));
}

/**
 * Membres de chaque équipe, par n° d'équipe, triés par identifiant : le résultat ne dépend pas
 * de l'ordre de lecture en base, donc le capitaine (premier membre) est toujours le même.
 */
export function teamsOf(members: TeamMember[]): number[][] {
  const count = Math.max(0, ...members.map((m) => m.team + 1));
  const teams: number[][] = Array.from({ length: count }, () => []);
  for (const m of members) teams[m.team].push(m.playerId);
  return teams.map((t) => t.sort((a, b) => a - b));
}

/**
 * Vérifie une composition saisie à la main et la renumérote sans trou (0, 1, 2…).
 * Lève une erreur s'il reste moins de deux équipes.
 */
export function normalizeTeams(members: TeamMember[]): TeamMember[] {
  const used = [...new Set(members.map((m) => m.team))].sort((a, b) => a - b);
  if (used.length < 2) throw new Error("Il faut au moins deux équipes.");
  const index = new Map(used.map((t, i) => [t, i]));
  return members.map((m) => ({ playerId: m.playerId, team: index.get(m.team)! }));
}

/** Capitaine de chaque équipe (plus petit identifiant), dans l'ordre des équipes : les têtes de série du tableau. */
export const captains = (members: TeamMember[]) => teamsOf(members).map((t) => t[0]);

/**
 * Convertit les places des capitaines (places d'équipe : 1, 2, 3, 3…) en places de joueurs :
 * chaque membre est classé derrière tous les joueurs des équipes mieux placées.
 */
export function expandTeamPlacements(
  teamPlacements: { playerId: number; rank: number }[],
  members: TeamMember[],
): { playerId: number; rank: number }[] {
  const teams = teamsOf(members);
  const teamOfCaptain = new Map(teams.map((t, i) => [t[0], i]));
  const rows = teamPlacements
    .filter((p) => teamOfCaptain.has(p.playerId))
    .map((p) => ({ teamRank: p.rank, players: teams[teamOfCaptain.get(p.playerId)!] }));

  return rows
    .flatMap((row) => {
      const ahead = rows.filter((r) => r.teamRank < row.teamRank).reduce((n, r) => n + r.players.length, 0);
      return row.players.map((playerId) => ({ playerId, rank: ahead + 1 }));
    })
    .sort((a, b) => a.rank - b.rank || a.playerId - b.playerId);
}

/** « Alice & Bob » */
export const teamName = (playerIds: number[], players: Map<number, { name: string }>) =>
  playerIds.map((id) => players.get(id)?.name ?? "?").join(" & ");
