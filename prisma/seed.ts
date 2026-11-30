/**
 * Données de démonstration : `npm run db:seed`
 * Attention : vide la base avant de la remplir.
 */
import { PrismaClient, type ScoreType } from "@prisma/client";

const db = new PrismaClient();

const PLAYERS = [
  ["Alice Martin", "R&D"], ["Bruno Leroy", "R&D"], ["Chloé Bernard", "Marketing"],
  ["David Petit", "Support"], ["Emma Moreau", "Finance"], ["Farid Haddad", "R&D"],
  ["Gaëlle Roux", "RH"], ["Hugo Fournier", "Support"], ["Inès Garnier", "Marketing"],
  ["Julien Faure", "Direction"],
] as const;

const GAMES: { name: string; scoreType: ScoreType; unit?: string; description: string }[] = [
  { name: "Course de kart", scoreType: "RANK", description: "Grand prix sur console, place à l'arrivée" },
  { name: "Quiz culture G", scoreType: "HIGHER_WINS", unit: "pts", description: "20 questions" },
  { name: "Lancer de fléchettes", scoreType: "HIGHER_WINS", unit: "pts", description: "3 volées" },
  { name: "Puzzle chrono", scoreType: "LOWER_WINS", unit: "s", description: "Puzzle 100 pièces" },
  { name: "Mini-golf de bureau", scoreType: "LOWER_WINS", unit: "coups", description: "5 trous" },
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
  await db.result.deleteMany();
  await db.round.deleteMany();
  await db.sessionPlayer.deleteMany();
  await db.session.deleteMany();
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
    { name: "Tournoi de Noël", date: "2026-12-18", status: "IN_PROGRESS", games: [1, 0, 3, 2], players: 10, filled: 2 },
  ] as const;

  for (const [si, s] of sessions.entries()) {
    const roster = [...players].sort(() => rand() - 0.5).slice(0, s.players);
    const session = await db.session.create({
      data: {
        name: s.name,
        date: new Date(`${s.date}T12:00:00Z`),
        status: s.status,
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
  console.log(`Seed OK : ${players.length} joueurs, ${games.length} jeux, ${sessions.length} sessions.`);
}

main().finally(() => db.$disconnect());
