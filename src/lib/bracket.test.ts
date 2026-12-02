import { describe, expect, it } from "vitest";
import {
  bracketChampion,
  bracketPlacements,
  bracketSize,
  generateBracket,
  setMatchResult,
  stageLabel,
} from "./bracket";

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const get = (m: ReturnType<typeof generateBracket>, stage: number, index: number) =>
  m.find((x) => x.stage === stage && x.index === index)!;

describe("generateBracket", () => {
  it("8 joueurs : 4 + 2 + 1 matchs, têtes de série séparées", () => {
    const b = generateBracket(ids(8));
    expect(b).toHaveLength(7);
    expect(b.filter((m) => m.stage === 1).map((m) => [m.playerAId, m.playerBId])).toEqual([
      [1, 8],
      [4, 5],
      [2, 7],
      [3, 6],
    ]);
  });

  it("6 joueurs : les 2 premières têtes de série passent le 1er tour", () => {
    const b = generateBracket(ids(6));
    expect(bracketSize(6)).toBe(8);
    expect(get(b, 1, 0)).toMatchObject({ playerAId: 1, playerBId: null, winnerId: 1 });
    expect(get(b, 1, 2)).toMatchObject({ playerAId: 2, playerBId: null, winnerId: 2 });
    // les vainqueurs des byes sont déjà placés au tour suivant
    expect(get(b, 2, 0)).toMatchObject({ playerAId: 1, playerBId: null });
    expect(get(b, 2, 1).playerAId).toBe(2);
  });

  it("2 joueurs : une finale directe", () => {
    expect(generateBracket([10, 20])).toHaveLength(1);
  });

  it("refuse moins de 2 joueurs", () => {
    expect(() => generateBracket([1])).toThrow();
  });
});

describe("setMatchResult", () => {
  it("le vainqueur avance au tour suivant", () => {
    let b = generateBracket(ids(4)); // 1-4 et 2-3
    b = setMatchResult(b, 1, 0, 3, 1);
    expect(get(b, 1, 0).winnerId).toBe(1);
    expect(get(b, 2, 0)).toMatchObject({ playerAId: 1, playerBId: null });
    b = setMatchResult(b, 1, 1, 0, 2);
    expect(get(b, 2, 0)).toMatchObject({ playerAId: 1, playerBId: 3 });
  });

  it("refuse une égalité, un score incomplet ou un match pas prêt", () => {
    const b = generateBracket(ids(4));
    expect(() => setMatchResult(b, 1, 0, 2, 2)).toThrow(/Égalité/);
    expect(() => setMatchResult(b, 1, 0, 2, null)).toThrow();
    expect(() => setMatchResult(b, 2, 0, 1, 0)).toThrow(/deux joueurs/);
  });

  it("modifier un résultat en amont efface les scores devenus incohérents", () => {
    let b = generateBracket(ids(4));
    b = setMatchResult(b, 1, 0, 3, 1); // 1 gagne
    b = setMatchResult(b, 1, 1, 0, 2); // 3 gagne
    b = setMatchResult(b, 2, 0, 5, 2); // finale : 1 gagne
    expect(bracketChampion(b)).toBe(1);

    b = setMatchResult(b, 1, 0, 0, 3); // finalement 4 gagne
    expect(get(b, 2, 0)).toMatchObject({ playerAId: 4, playerBId: 3, scoreA: null, winnerId: null });
    expect(bracketChampion(b)).toBeNull();
  });

  it("corriger sans changer le vainqueur conserve la suite", () => {
    let b = generateBracket(ids(4));
    b = setMatchResult(b, 1, 0, 3, 1);
    b = setMatchResult(b, 1, 1, 0, 2);
    b = setMatchResult(b, 2, 0, 5, 2);
    b = setMatchResult(b, 1, 0, 9, 8);
    expect(bracketChampion(b)).toBe(1);
  });

  it("effacer un résultat avec deux null", () => {
    let b = generateBracket(ids(4));
    b = setMatchResult(b, 1, 0, 3, 1);
    b = setMatchResult(b, 1, 0, null, null);
    expect(get(b, 1, 0).winnerId).toBeNull();
    expect(get(b, 2, 0).playerAId).toBeNull();
  });
});

describe("bracketPlacements", () => {
  it("vide tant qu'aucun match n'est joué (les byes ne comptent pas)", () => {
    expect(bracketPlacements(generateBracket(ids(6)))).toEqual([]);
  });

  it("tableau terminé à 8 : 1, 2, 3, 3, 5, 5, 5, 5", () => {
    let b = generateBracket(ids(8)); // 1-8, 4-5, 2-7, 3-6
    for (const [i, a, c] of [[0, 1, 0], [1, 1, 0], [2, 1, 0], [3, 1, 0]] as const) b = setMatchResult(b, 1, i, a, c);
    // demies : 1-4 (1 gagne) et 2-3 (3 gagne) ; finale 1-3
    b = setMatchResult(b, 2, 0, 2, 1);
    b = setMatchResult(b, 2, 1, 0, 1);
    b = setMatchResult(b, 3, 0, 4, 3);
    const ranks = Object.fromEntries(bracketPlacements(b).map((p) => [p.playerId, p.rank]));
    expect(ranks).toEqual({ 1: 1, 3: 2, 2: 3, 4: 3, 5: 5, 6: 5, 7: 5, 8: 5 });
    expect(bracketChampion(b)).toBe(1);
  });

  it("provisoire : un joueur encore en lice est classé comme s'il perdait son prochain match", () => {
    let b = generateBracket(ids(4));
    b = setMatchResult(b, 1, 0, 3, 1);
    const ranks = Object.fromEntries(bracketPlacements(b).map((p) => [p.playerId, p.rank]));
    expect(ranks).toEqual({ 1: 2, 4: 3, 2: 3, 3: 3 });
  });
});

describe("stageLabel", () => {
  it("nomme les tours depuis la finale", () => {
    expect([1, 2, 3].map((s) => stageLabel(s, 3))).toEqual(["Quarts de finale", "Demi-finales", "Finale"]);
    expect(stageLabel(1, 4)).toBe("8es de finale");
  });
});
