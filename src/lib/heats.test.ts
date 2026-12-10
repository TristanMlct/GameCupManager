import { describe, expect, it } from "vitest";
import {
  FINALS_PHASE,
  HEATS_PHASE,
  assignHeats,
  buildFinals,
  finalLabel,
  finalPlaces,
  heatPlacements,
  qualificationOrder,
  type HeatEntry,
} from "./heats";

const heat = (group: number, playerId: number, value: number | null): HeatEntry => ({
  phase: HEATS_PHASE,
  group,
  playerId,
  value,
});
const fin = (group: number, playerId: number, value: number | null): HeatEntry => ({
  phase: FINALS_PHASE,
  group,
  playerId,
  value,
});

// Deux poules de 4 (points de grand prix, le plus grand gagne).
const heats = [
  heat(0, 1, 60),
  heat(0, 2, 45),
  heat(0, 3, 30),
  heat(0, 4, 10),
  heat(1, 5, 55),
  heat(1, 6, 50),
  heat(1, 7, 20),
  heat(1, 8, 15),
];

describe("assignHeats", () => {
  it("distribue les joueurs dans les poules comme des cartes", () => {
    const e = assignHeats([1, 2, 3, 4, 5], 2);
    expect(e.map((x) => [x.playerId, x.group])).toEqual([
      [1, 0],
      [2, 1],
      [3, 0],
      [4, 1],
      [5, 0],
    ]);
  });

  it("refuse plus de poules que de joueurs", () => {
    expect(() => assignHeats([1], 2)).toThrow();
  });
});

describe("qualificationOrder", () => {
  it("les 1ers de chaque poule, puis les 2es… départagés par le score", () => {
    expect(qualificationOrder(heats, "HIGHER_WINS").map((q) => q.playerId)).toEqual([1, 5, 6, 2, 3, 7, 8, 4]);
  });

  it("ignore les joueurs sans score (absents)", () => {
    const order = qualificationOrder([heat(0, 1, 10), heat(0, 2, null), heat(1, 3, 5)], "HIGHER_WINS");
    expect(order.map((q) => q.playerId)).toEqual([1, 3]);
  });

  it("place saisie directement : la place compte, pas de score à comparer", () => {
    const order = qualificationOrder(
      [heat(0, 1, 2), heat(0, 2, 1), heat(1, 3, 1), heat(1, 4, 2)],
      "RANK",
    );
    expect(order.map((q) => [q.playerId, q.heatRank])).toEqual([
      [2, 1],
      [3, 1],
      [1, 2],
      [4, 2],
    ]);
  });
});

describe("buildFinals", () => {
  it("2 poules, 2 finales : la meilleure moitié de chaque poule en finale principale", () => {
    const finals = buildFinals(heats, "HIGHER_WINS", 2);
    const group = (g: number) => finals.filter((f) => f.group === g).map((f) => f.playerId).sort();
    expect(group(0)).toEqual([1, 2, 5, 6]);
    expect(group(1)).toEqual([3, 4, 7, 8]);
    expect(finals.every((f) => f.phase === FINALS_PHASE && f.value === null)).toBe(true);
  });

  it("nombre impair : la finale principale prend le joueur en plus, le meilleur des 3es", () => {
    const e = [...heats, heat(0, 9, 5)]; // poule 1 : 5 joueurs
    const finals = buildFinals(e, "HIGHER_WINS", 2);
    expect(finals.filter((f) => f.group === 0).map((f) => f.playerId).sort()).toEqual([1, 2, 3, 5, 6]);
  });

  it("les absents ne sont pas qualifiés", () => {
    const e = heats.map((x) => (x.playerId === 8 ? { ...x, value: null } : x));
    const finals = buildFinals(e, "HIGHER_WINS", 2);
    expect(finals).toHaveLength(7);
    expect(finals.some((f) => f.playerId === 8)).toBe(false);
  });

  it("refuse une finale de moins de deux joueurs", () => {
    expect(() => buildFinals([heat(0, 1, 3), heat(1, 2, 4), heat(1, 3, null)], "HIGHER_WINS", 2)).toThrow();
  });
});

describe("heatPlacements", () => {
  it("rien de saisi : pas de classement", () => {
    expect(heatPlacements(assignHeats([1, 2, 3, 4], 2), "HIGHER_WINS")).toEqual([]);
  });

  it("avant les finales : classement provisoire d'après les poules", () => {
    expect(heatPlacements(heats, "HIGHER_WINS").map((p) => [p.playerId, p.rank])).toEqual([
      [1, 1],
      [5, 2],
      [6, 3],
      [2, 4],
      [3, 5],
      [7, 6],
      [8, 7],
      [4, 8],
    ]);
  });

  it("après les finales : finale principale devant la finale des perdants, chacune selon son score", () => {
    const e = [
      ...heats,
      fin(0, 1, 30),
      fin(0, 2, 50),
      fin(0, 5, 40),
      fin(0, 6, 40),
      fin(1, 3, 10),
      fin(1, 4, 60),
      fin(1, 7, 20),
      fin(1, 8, 5),
    ];
    expect(heatPlacements(e, "HIGHER_WINS").map((p) => [p.playerId, p.rank])).toEqual([
      [2, 1],
      [5, 2],
      [6, 2],
      [1, 4],
      [4, 5],
      [7, 6],
      [3, 7],
      [8, 8],
    ]);
  });

  it("finale pas encore jouée : ses joueurs sont classés derniers de leur finale (place assurée)", () => {
    const e = [...heats, fin(0, 1, null), fin(0, 2, null), fin(1, 3, 10), fin(1, 4, 20)];
    expect(heatPlacements(e, "HIGHER_WINS").map((p) => [p.playerId, p.rank])).toEqual([
      [1, 1],
      [2, 1],
      [4, 3],
      [3, 4],
    ]);
  });

  it("le plus petit gagne (temps)", () => {
    const e = [heat(0, 1, 90), heat(0, 2, 80), fin(0, 1, 70), fin(0, 2, 75)];
    expect(heatPlacements(e, "LOWER_WINS").map((p) => p.playerId)).toEqual([1, 2]);
  });
});

describe("libellés", () => {
  it("finale principale, finale des perdants, puis lettres", () => {
    expect(finalLabel(0, 1)).toBe("Finale");
    expect([0, 1].map((g) => finalLabel(g, 2))).toEqual(["Finale principale", "Finale des perdants"]);
    expect(finalLabel(2, 3)).toBe("Finale C");
  });

  it("places en jeu dans chaque finale", () => {
    const places = finalPlaces([fin(0, 1, null), fin(0, 2, null), fin(0, 3, null), fin(1, 4, null), fin(1, 5, null)]);
    expect([...places.entries()]).toEqual([
      [0, [1, 3]],
      [1, [4, 5]],
    ]);
  });
});
