import { describe, expect, it } from "vitest";
import { bracketPlacements, generateBracket, setMatchResult } from "./bracket";
import { captains, expandTeamPlacements, makeTeams, normalizeTeams, teamName, teamsOf } from "./teams";

describe("makeTeams", () => {
  it("forme des équipes de 2 dans l'ordre donné", () => {
    expect(teamsOf(makeTeams([1, 2, 3, 4, 5, 6], 2))).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
  });

  it("nombre impair : les joueurs restants complètent les premières équipes", () => {
    expect(teamsOf(makeTeams([1, 2, 3, 4, 5, 6, 7, 8, 9], 2))).toEqual([[1, 2, 9], [3, 4], [5, 6], [7, 8]]);
  });

  it("refuse moins de deux équipes complètes", () => {
    expect(() => makeTeams([1, 2, 3], 2)).toThrow();
    expect(() => makeTeams([1, 2, 3, 4], 1)).toThrow();
  });
});

it("le capitaine ne dépend pas de l'ordre de lecture", () => {
  const a = [
    { playerId: 14, team: 0 },
    { playerId: 11, team: 0 },
    { playerId: 20, team: 1 },
    { playerId: 15, team: 1 },
  ];
  expect(captains(a)).toEqual([11, 15]);
  expect(captains([...a].reverse())).toEqual([11, 15]);
});

describe("normalizeTeams", () => {
  it("renumérote les équipes sans trou", () => {
    const m = normalizeTeams([
      { playerId: 1, team: 2 },
      { playerId: 2, team: 5 },
      { playerId: 3, team: 2 },
    ]);
    expect(teamsOf(m)).toEqual([[1, 3], [2]]);
  });

  it("refuse une seule équipe", () => {
    expect(() => normalizeTeams([{ playerId: 1, team: 0 }, { playerId: 2, team: 0 }])).toThrow();
  });
});

describe("expandTeamPlacements", () => {
  it("chaque membre prend la place de son équipe, comptée en joueurs", () => {
    const members = makeTeams([1, 2, 3, 4, 5, 6, 7, 8], 2); // équipes [1,2] [3,4] [5,6] [7,8]
    let bracket = generateBracket(captains(members)); // têtes de série 1, 3, 5, 7
    // demi-finales : (1 vs 7) et (3 vs 5) ; 1 et 3 gagnent, puis 3 gagne la finale
    bracket = setMatchResult(bracket, 1, 0, 10, 4);
    bracket = setMatchResult(bracket, 1, 1, 10, 6);
    bracket = setMatchResult(bracket, 2, 0, 8, 10);
    expect(expandTeamPlacements(bracketPlacements(bracket), members)).toEqual([
      { playerId: 3, rank: 1 },
      { playerId: 4, rank: 1 },
      { playerId: 1, rank: 3 },
      { playerId: 2, rank: 3 },
      { playerId: 5, rank: 5 },
      { playerId: 6, rank: 5 },
      { playerId: 7, rank: 5 },
      { playerId: 8, rank: 5 },
    ]);
  });

  it("équipe de 3 : les équipes suivantes sont décalées d'autant", () => {
    const members = makeTeams([1, 2, 3, 4, 5], 2); // [1,2,5] [3,4]
    expect(expandTeamPlacements([{ playerId: 1, rank: 1 }, { playerId: 3, rank: 2 }], members)).toEqual([
      { playerId: 1, rank: 1 },
      { playerId: 2, rank: 1 },
      { playerId: 5, rank: 1 },
      { playerId: 3, rank: 4 },
      { playerId: 4, rank: 4 },
    ]);
  });
});

it("teamName", () => {
  const players = new Map([
    [1, { name: "Alice" }],
    [2, { name: "Bob" }],
  ]);
  expect(teamName([1, 2], players)).toBe("Alice & Bob");
});
