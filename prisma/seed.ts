/**
 * Données de démonstration : `npm run db:seed`
 * Attention : vide la base avant de la remplir.
 */
import { PrismaClient, type ScoreType } from "@prisma/client";
import { generateBracket, setMatchResult, type BracketMatch } from "../src/lib/bracket";

const db = new PrismaClient();

const PLAYERS = [
  ["Alice Martin", "R&D"], ["Bruno Leroy", "R&D"], ["Chloé Bernard", "Marketing"],
  ["David Petit", "Support"], ["Emma Moreau", "Finance"], ["Farid Haddad", "R&D"],
  ["Gaëlle Roux", "RH"], ["Hugo Fournier", "Support"], ["Inès Garnier", "Marketing"],
  ["Julien Faure", "Direction"],
] as const;

const GAMES: {
  name: string;
  scoreType: ScoreType;
  unit?: string;
  description: string;
  externalUrl?: string;
  defaultFormat?: "RANKING" | "BRACKET" | "HEATS";
}[] = [
  { name: "Course de kart", scoreType: "RANK", description: "Grand prix sur console, place à l'arrivée" },
  { name: "Quiz culture G", scoreType: "HIGHER_WINS", unit: "pts", description: "20 questions" },
  { name: "Lancer de fléchettes", scoreType: "HIGHER_WINS", unit: "pts", description: "3 volées" },
  { name: "Puzzle chrono", scoreType: "LOWER_WINS", unit: "s", description: "Puzzle 100 pièces" },
  { name: "Mini-golf de bureau", scoreType: "LOWER_WINS", unit: "coups", description: "5 trous" },
  { name: "Quiz en ligne", scoreType: "HIGHER_WINS", unit: "pts", description: "Quiz sur smartphone", externalUrl: "https://kahoot.it" },
  { name: "Babyfoot (tableau)", scoreType: "HIGHER_WINS", unit: "buts", description: "Matchs en 10 buts, élimination directe", defaultFormat: "BRACKET" },
];

// Générateur pseudo-aléatoire déterministe
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function fakeValue(scoreType: ScoreType, skill: number, i: number, n: number) {
  if (scoreType === "RANK") return i + 1; // les places sont attribuées après tri
  if (scoreType === "HIGHER_WINS") return Math.round(skill * 80 + rand() * 40);
  void n;
  return Math.round((200 - skill * 80 + rand() * 60) * 10) / 10;
}

async function main() {
  await db.bracketMatch.deleteMany();
  await db.heatEntry.deleteMany();
  await db.teamMember.deleteMany();
  await db.tournamentPlayer.deleteMany();
  await db.result.deleteMany();
  await db.round.deleteMany();
  await db.sessionPlayer.deleteMany();
  await db.session.deleteMany();
  await db.tournament.deleteMany();
  await db.game.deleteMany();
  await db.player.deleteMany();

  const players = await Promise.all(PLAYERS.map(([name, team]) => db.player.create({ data: { name, team } })));
  const skill = new Map(players.map((p) => [p.id, rand()]));
  const games = await Promise.all(GAMES.map((g) => db.game.create({ data: g })));

  const sessions = [
    { name: "Tournoi de la rentrée", date: "2026-09-18", status: "FINISHED", games: [0, 1, 2], players: 8, filled: 3 },
    { name: "Afterwork d'octobre", date: "2026-10-16", status: "FINISHED", games: [3, 4, 1, 0], players: 10, filled: 4 },
    { name: "Challenge Halloween", date: "2026-10-31", status: "FINISHED", games: [2, 3], players: 7, filled: 2 },
    { name: "Tournoi de novembre", date: "2026-11-27", status: "FINISHED", games: [0, 4, 1], players: 9, filled: 3 },
  ] as const;

  // Anciennes sessions : un tournoi terminé (les 3 meilleures sessions de chaque joueur comptent)
  const monthly = await db.tournament.create({
    data: {
      name: "Tournois mensuels 2026",
      description: "Une session par mois depuis la rentrée.",
      startDate: new Date("2026-09-18T12:00:00Z"),
      endDate: new Date("2026-11-27T12:00:00Z"),
      status: "FINISHED",
      bestSessionsCount: 3,
    },
  });
  await db.tournamentPlayer.createMany({ data: players.map((p) => ({ tournamentId: monthly.id, playerId: p.id })) });

  for (const [si, s] of sessions.entries()) {
    const roster = [...players].sort(() => rand() - 0.5).slice(0, s.players);
    const session = await db.session.create({
      data: {
        name: s.name,
        date: new Date(`${s.date}T12:00:00Z`),
        status: s.status,
        tournamentId: monthly.id,
        players: { create: roster.map((p) => ({ playerId: p.id })) },
      },
    });
    for (const [pos, gi] of s.games.entries()) {
      const game = games[gi];
      const round = await db.round.create({
        data: { sessionId: session.id, gameId: game.id, position: pos + 1, coefficient: pos === s.games.length - 1 && si % 2 ? 2 : 1 },
      });
      if (pos >= s.filled) continue;
      const ordered = [...roster].sort((a, b) => skill.get(b.id)! + rand() * 0.6 - (skill.get(a.id)! + rand() * 0.6));
      await db.result.createMany({
        data: ordered.map((p, i) => ({
          roundId: round.id,
          playerId: p.id,
          value: fakeValue(game.scoreType, skill.get(p.id)!, i, ordered.length),
        })),
      });
    }
  }
  // ---- Tournoi des fêtes : 3 sessions (terminée, en cours, inscriptions ouvertes) ----
  const quiz = games[5];
  const babyfoot = games[6];
  const tournament = await db.tournament.create({
    data: {
      name: "Tournoi des fêtes 2026",
      description: "Un tournoi sur plusieurs jours entre Noël et le Nouvel An : inscrivez-vous une fois pour participer à toutes les sessions !",
      startDate: new Date("2026-12-24T12:00:00Z"),
      endDate: new Date("2026-12-31T12:00:00Z"),
      status: "ACTIVE",
    },
  });
  // Les inscrits au tournoi : ils jouent par défaut toutes les sessions
  const festiveRoster = [...players].sort(() => rand() - 0.5).slice(0, 8);
  await db.tournamentPlayer.createMany({
    data: festiveRoster.map((p) => ({ tournamentId: tournament.id, playerId: p.id })),
  });

  const makeBracket = async (roundId: number, roster: { id: number }[], playedMatches: number) => {
    const seeded = [...roster].sort((a, b) => skill.get(b.id)! - skill.get(a.id)!).map((p) => p.id);
    let matches: BracketMatch[] = generateBracket(seeded);
    let played = 0;
    for (const stage of [...new Set(matches.map((m) => m.stage))]) {
      for (const m of matches.filter((x) => x.stage === stage)) {
        const cur = matches.find((x) => x.stage === m.stage && x.index === m.index)!;
        if (played >= playedMatches || cur.playerAId === null || cur.playerBId === null) continue;
        const aWins = skill.get(cur.playerAId)! + rand() * 0.5 > skill.get(cur.playerBId)! + rand() * 0.5;
        matches = setMatchResult(matches, cur.stage, cur.index, aWins ? 10 : Math.floor(rand() * 9), aWins ? Math.floor(rand() * 9) : 10);
        played++;
      }
    }
    await db.bracketMatch.createMany({
      data: matches.map((m) => ({ roundId, stage: m.stage, index: m.index, playerAId: m.playerAId, playerBId: m.playerBId, scoreA: m.scoreA, scoreB: m.scoreB, winnerId: m.winnerId })),
    });
  };

  const festive = [
    { name: "Jour 1 — Réveillon de Noël", date: "2026-12-24", status: "FINISHED", bracketPlayed: 99 },
    { name: "Jour 2 — Lendemain de fête", date: "2026-12-26", status: "IN_PROGRESS", bracketPlayed: 3 },
    { name: "Jour 3 — Réveillon du Nouvel An", date: "2026-12-31", status: "UPCOMING", bracketPlayed: 0 },
  ] as const;

  for (const [i, f] of festive.entries()) {
    const roster = festiveRoster;
    const session = await db.session.create({
      data: {
        name: f.name,
        date: new Date(`${f.date}T12:00:00Z`),
        status: f.status,
        tournamentId: tournament.id,
        players: { create: roster.map((p) => ({ playerId: p.id })) },
      },
    });
    const quizRound = await db.round.create({
      data: { sessionId: session.id, gameId: quiz.id, position: 1, pointsTable: i === 1 ? [10, 7, 5, 3, 2, 1] : [] },
    });
    const bracketRound = await db.round.create({
      data: { sessionId: session.id, gameId: babyfoot.id, position: 2, format: "BRACKET", coefficient: 2, externalUrl: i === 0 ? "https://challonge.com/fr" : null },
    });
    if (f.status === "UPCOMING") continue;
    const ordered = [...roster].sort((a, b) => skill.get(b.id)! + rand() * 0.6 - (skill.get(a.id)! + rand() * 0.6));
    if (f.status === "FINISHED" || i === 1) {
      await db.result.createMany({
        data: ordered.map((p, k) => ({ roundId: quizRound.id, playerId: p.id, value: fakeValue("HIGHER_WINS", skill.get(p.id)!, k, ordered.length) })),
      });
    }
    await makeBracket(bracketRound.id, roster, f.bracketPlayed);
  }

  console.log(`Seed OK : ${players.length} joueurs, ${games.length} jeux, ${sessions.length + festive.length} sessions, 2 tournois.`);
}

main().finally(() => db.$disconnect());
