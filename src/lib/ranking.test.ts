import { describe, expect, it } from "vitest";
import {
  computeTournamentStandings,
  computeSessionStandings,
  parsePointsTable,
  parseScore,
  rankRound,
  sessionRankPoints,
  type SessionParticipation,
} from "./ranking";

describe("rankRound", () => {
  it("le plus grand score gagne", () => {
    const r = rankRound(
      [
        { playerId: 1, value: 10 },
        { playerId: 2, value: 30 },
        { playerId: 3, value: 20 },
      ],
      "HIGHER_WINS",
    );
    expect(r.map((x) => [x.playerId, x.rank, x.points])).toEqual([
      [2, 1, 3],
      [3, 2, 2],
      [1, 3, 1],
    ]);
  });

  it("le plus petit score gagne (temps)", () => {
    const r = rankRound(
      [
        { playerId: 1, value: 65.2 },
        { playerId: 2, value: 59.9 },
      ],
      "LOWER_WINS",
    );
    expect(r[0]).toMatchObject({ playerId: 2, rank: 1, points: 2 });
  });

  it("place saisie directement", () => {
    const r = rankRound(
      [
        { playerId: 1, value: 2 },
        { playerId: 2, value: 1 },
      ],
      "RANK",
    );
    expect(r[0]).toMatchObject({ playerId: 2, rank: 1 });
  });

  it("ex æquo : même rang, même points, le suivant saute", () => {
    const r = rankRound(
      [
        { playerId: 1, value: 50 },
        { playerId: 2, value: 50 },
        { playerId: 3, value: 10 },
      ],
      "HIGHER_WINS",
    );
    expect(r.map((x) => [x.rank, x.points])).toEqual([
      [1, 3],
      [1, 3],
      [3, 1],
    ]);
  });
});

describe("computeSessionStandings", () => {
  it("additionne les points pondérés et classe", () => {
    const s = computeSessionStandings(
      [1, 2, 3],
      [
        {
          id: 10,
          coefficient: 1,
          scoreType: "HIGHER_WINS",
          results: [
            { playerId: 1, value: 3 },
            { playerId: 2, value: 2 },
            { playerId: 3, value: 1 },
          ],
        },
        {
          id: 11,
          coefficient: 2,
          scoreType: "LOWER_WINS",
          results: [
            { playerId: 3, value: 10 },
            { playerId: 2, value: 20 },
          ],
        },
      ],
    );
    // J1 : 3 + 0 = 3 ; J2 : 2 + 1×2 = 4 ; J3 : 1 + 2×2 = 5
    expect(s.map((x) => [x.playerId, x.points, x.rank, x.rankPoints])).toEqual([
      [3, 5, 1, 25],
      [2, 4, 2, 18],
      [1, 3, 3, 15],
    ]);
    expect(s[2].byRound).toEqual({ 10: 3 });
  });

  it("un joueur inscrit sans aucun score est absent : non classé, 0 point au tournoi", () => {
    const s = computeSessionStandings([1, 2], [
      { id: 1, coefficient: 1, scoreType: "HIGHER_WINS", results: [{ playerId: 1, value: 5 }] },
    ]);
    expect(s[0]).toMatchObject({ playerId: 1, rank: 1, rankPoints: 25 });
    expect(s[1]).toMatchObject({ playerId: 2, points: 0, rank: null, rankPoints: 0 });
  });

  it("un score nul compte comme une participation", () => {
    const s = computeSessionStandings([1, 2], [
      {
        id: 1,
        coefficient: 1,
        scoreType: "HIGHER_WINS",
        pointsTable: [1],
        results: [
          { playerId: 1, value: 5 },
          { playerId: 2, value: 0 },
        ],
      },
    ]);
    expect(s[1]).toMatchObject({ playerId: 2, points: 0, rank: 2, rankPoints: 18 });
  });

  it("aucun score saisi : tout le monde est absent", () => {
    const s = computeSessionStandings([1, 2], [{ id: 1, coefficient: 1, scoreType: "HIGHER_WINS", results: [] }]);
    expect(s.every((x) => x.rank === null && x.rankPoints === 0)).toBe(true);
  });

  it("ignore les scores de joueurs non inscrits", () => {
    const s = computeSessionStandings([1], [
      {
        id: 1,
        coefficient: 1,
        scoreType: "HIGHER_WINS",
        results: [
          { playerId: 1, value: 5 },
          { playerId: 99, value: 50 },
        ],
      },
    ]);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ playerId: 1, points: 1, rank: 1 });
  });

  it("ex æquo en session : même place et mêmes points au général", () => {
    const s = computeSessionStandings([1, 2, 3], [
      {
        id: 1,
        coefficient: 1,
        scoreType: "HIGHER_WINS",
        results: [
          { playerId: 1, value: 5 },
          { playerId: 2, value: 5 },
          { playerId: 3, value: 1 },
        ],
      },
    ]);
    expect(s.map((x) => [x.rank, x.rankPoints])).toEqual([
      [1, 25],
      [1, 25],
      [3, 15],
    ]);
  });
});

describe("sessionRankPoints", () => {
  it("suit le barème puis 1 point de participation", () => {
    expect(sessionRankPoints(1)).toBe(25);
    expect(sessionRankPoints(10)).toBe(1);
    expect(sessionRankPoints(42)).toBe(1);
  });
});

describe("computeTournamentStandings", () => {
  const p = (sessionId: number, playerId: number, rank: number): SessionParticipation => ({
    sessionId,
    playerId,
    rank,
    rankPoints: sessionRankPoints(rank),
  });

  it("ne retient que les 3 meilleures sessions", () => {
    const g = computeTournamentStandings([p(1, 1, 1), p(2, 1, 2), p(3, 1, 3), p(4, 1, 10)], 3);
    expect(g[0].total).toBe(25 + 18 + 15);
    expect(g[0].best.map((b) => b.sessionId)).toEqual([1, 2, 3]);
    expect(g[0].sessionsPlayed).toBe(4);
  });

  it("par défaut, toutes les sessions comptent", () => {
    const g = computeTournamentStandings([p(1, 1, 1), p(2, 1, 2), p(3, 1, 3), p(4, 1, 10)]);
    expect(g[0].total).toBe(25 + 18 + 15 + 1);
    expect(g[0].best).toHaveLength(4);
  });

  it("moins de sessions que le nombre retenu : on additionne celles qui existent", () => {
    const g = computeTournamentStandings([p(1, 1, 1)]);
    expect(g[0].total).toBe(25);
  });

  it("égalité de total : départage par la meilleure session", () => {
    // J1 : 25 + 15 = 40 ; J2 : 18 + 18 + 4 = 40 → J1 devant (25 > 18)
    const g = computeTournamentStandings([p(1, 1, 1), p(2, 1, 3), p(1, 2, 2), p(2, 2, 2), p(3, 2, 8)], 3);
    expect(g.map((x) => [x.playerId, x.total, x.rank])).toEqual([
      [1, 40, 1],
      [2, 40, 2],
    ]);
  });

  it("égalité parfaite : départage au nombre de sessions, sinon même rang", () => {
    const g1 = computeTournamentStandings([p(1, 1, 1), p(1, 2, 1), p(2, 2, 11)], 1);
    expect(g1.map((x) => [x.playerId, x.rank])).toEqual([
      [2, 1],
      [1, 2],
    ]);
    const g2 = computeTournamentStandings([p(1, 1, 1), p(1, 2, 1)]);
    expect(g2.map((x) => x.rank)).toEqual([1, 1]);
  });
});

describe("parseScore", () => {
  it.each([
    ["12", 12],
    ["12,5", 12.5],
    [" 7.25 ", 7.25],
    ["1:23", 83],
    ["1:23,5", 83.5],
    ["1:02:03", 3723],
    ["-3", -3],
  ])("%s → %d", (input, expected) => expect(parseScore(input)).toBe(expected));

  it("vide → null, invalide → NaN", () => {
    expect(parseScore("  ")).toBeNull();
    expect(parseScore("abc")).toBeNaN();
    expect(parseScore("1:x")).toBeNaN();
  });
});

describe("barème personnalisé par manche", () => {
  const results = [
    { playerId: 1, value: 10 },
    { playerId: 2, value: 30 },
    { playerId: 3, value: 20 },
    { playerId: 4, value: 5 },
  ];

  it("attribue les points de la place, 0 au-delà du barème", () => {
    const r = rankRound(results, "HIGHER_WINS", [10, 6, 3]);
    expect(r.map((x) => [x.playerId, x.points])).toEqual([
      [2, 10],
      [3, 6],
      [1, 3],
      [4, 0],
    ]);
  });

  it("barème vide ou absent : N − rang + 1", () => {
    expect(rankRound(results, "HIGHER_WINS", [])[0].points).toBe(4);
    expect(rankRound(results, "HIGHER_WINS")[0].points).toBe(4);
  });

  it("ex æquo : même place, mêmes points", () => {
    const r = rankRound(
      [
        { playerId: 1, value: 5 },
        { playerId: 2, value: 5 },
        { playerId: 3, value: 1 },
      ],
      "HIGHER_WINS",
      [10, 6, 3],
    );
    expect(r.map((x) => x.points)).toEqual([10, 10, 3]);
  });

  it("est pris en compte dans le classement de session, avec le coefficient", () => {
    const s = computeSessionStandings([1, 2], [
      { id: 1, coefficient: 2, scoreType: "HIGHER_WINS", pointsTable: [5, 1], results: [
        { playerId: 1, value: 1 },
        { playerId: 2, value: 2 },
      ] },
    ]);
    expect(s.map((x) => [x.playerId, x.points])).toEqual([
      [2, 10],
      [1, 2],
    ]);
  });
});

describe("parsePointsTable", () => {
  it("accepte virgules, points-virgules et espaces", () => {
    expect(parsePointsTable("10, 7; 5 3")).toEqual([10, 7, 5, 3]);
    expect(parsePointsTable("")).toEqual([]);
  });
  it("signale les valeurs invalides", () => {
    expect(parsePointsTable("10, abc").some(Number.isNaN)).toBe(true);
    expect(parsePointsTable("-1").some(Number.isNaN)).toBe(true);
  });
});

describe("places déjà connues (tableau)", () => {
  it("conserve les ex æquo et les trous de la place, sans les recalculer", () => {
    // 8 joueurs : 1 champion, 1 finaliste, 2 demi-finalistes, 4 quarts
    const places = [1, 2, 3, 3, 5, 5, 5, 5].map((value, i) => ({ playerId: i + 1, value }));
    const r = rankRound(places, "PLACED");
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3, 3, 5, 5, 5, 5]);
    expect(r.map((x) => x.points)).toEqual([8, 7, 6, 6, 4, 4, 4, 4]);
  });

  it("provisoire : 3 joueurs encore en lice (place assurée 3) devant 5 éliminés ou en attente (5)", () => {
    const places = [3, 3, 3, 5, 5, 5, 5, 5].map((value, i) => ({ playerId: i + 1, value }));
    expect(rankRound(places, "PLACED").map((x) => x.points)).toEqual([6, 6, 6, 4, 4, 4, 4, 4]);
  });

  it("applique le barème par place", () => {
    const places = [1, 2, 3, 3].map((value, i) => ({ playerId: i + 1, value }));
    expect(rankRound(places, "PLACED", [10, 6, 3]).map((x) => x.points)).toEqual([10, 6, 3, 3]);
  });
});
