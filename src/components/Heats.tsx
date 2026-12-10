import {
  FINALS_PHASE,
  HEATS_PHASE,
  finalLabel,
  finalPlaces,
  heatLabel,
  rankGroup,
  type HeatEntry,
} from "@/lib/heats";
import type { ScoreType } from "@/lib/ranking";
import { fmtInput, fmtScore } from "@/lib/format";

interface Props {
  entries: HeatEntry[];
  players: Map<number, { name: string }>;
  scoreType: ScoreType;
  unit?: string | null;
  /** Mode administrateur : champs de score (et de poule, tant que les finales ne sont pas lancées) */
  editable?: { roundId: number; action: (fd: FormData) => Promise<void> };
}

const PLACEHOLDER = { HIGHER_WINS: "score", LOWER_WINS: "ex. 1:23,4", RANK: "place" } as const;

/** Poules puis finales : une carte par poule, puis une carte par finale. */
export function Heats({ entries, players, scoreType, unit, editable }: Props) {
  const heats = entries.filter((e) => e.phase === HEATS_PHASE);
  const finals = entries.filter((e) => e.phase === FINALS_PHASE);
  const heatCount = Math.max(0, ...heats.map((e) => e.group + 1));
  const finalCount = Math.max(0, ...finals.map((e) => e.group + 1));
  const places = finalPlaces(entries);
  const finalOf = new Map(finals.map((e) => [e.playerId, e.group]));
  const name = (id: number) => players.get(id)?.name ?? "?";

  const phase = (phaseNo: number, list: HeatEntry[], count: number, locked: boolean) => {
    const groups = Array.from({ length: count }, (_, g) => list.filter((e) => e.group === g));
    const edit = editable && !locked;
    const cards = (
      <div className="heats">
        {groups.map((group, g) => {
          const ranks = rankGroup(group, scoreType);
          const sorted = [...group].sort((a, b) =>
            edit
              ? name(a.playerId).localeCompare(name(b.playerId), "fr")
              : (ranks.get(a.playerId) ?? Infinity) - (ranks.get(b.playerId) ?? Infinity) ||
                name(a.playerId).localeCompare(name(b.playerId), "fr"),
          );
          const range = places.get(g);
          return (
            <div key={g} className="heat">
              <h4>
                {phaseNo === HEATS_PHASE ? heatLabel(g) : finalLabel(g, count)}
                {phaseNo === FINALS_PHASE && range && (
                  <span className="muted small"> · places {range[0]} à {range[1]}</span>
                )}
              </h4>
              <table className="compact">
                <tbody>
                  {sorted.map((e) => {
                    const rank = ranks.get(e.playerId);
                    const final = finalOf.get(e.playerId);
                    return (
                      <tr key={e.playerId}>
                        <td className="num muted small">{rank ?? "–"}</td>
                        <td>
                          <label htmlFor={edit ? `h-${phaseNo}-${e.playerId}` : undefined}>{name(e.playerId)}</label>
                          {phaseNo === HEATS_PHASE && final !== undefined && (
                            <span className={`badge ${final === 0 ? "badge-qualified" : ""}`}>
                              → {finalLabel(final, finalCount)}
                            </span>
                          )}
                        </td>
                        {edit && phaseNo === HEATS_PHASE && count > 1 && (
                          <td>
                            <select name={`group_${e.playerId}`} defaultValue={e.group} aria-label={`Poule de ${name(e.playerId)}`}>
                              {Array.from({ length: count }, (_, k) => (
                                <option key={k} value={k}>
                                  {heatLabel(k)}
                                </option>
                              ))}
                            </select>
                          </td>
                        )}
                        <td className="num">
                          {edit ? (
                            <input
                              id={`h-${phaseNo}-${e.playerId}`}
                              name={`score_${e.playerId}`}
                              defaultValue={e.value !== null ? fmtInput(e.value) : ""}
                              placeholder={PLACEHOLDER[scoreType]}
                              inputMode="decimal"
                              autoComplete="off"
                              size={6}
                            />
                          ) : e.value === null ? (
                            <span className="muted">–</span>
                          ) : scoreType === "RANK" ? (
                            `${fmtScore(e.value)}e`
                          ) : (
                            fmtScore(e.value, unit)
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    );
    if (!edit) return cards;
    return (
      <form action={editable.action} className="stack">
        <input type="hidden" name="roundId" value={editable.roundId} />
        <input type="hidden" name="phase" value={phaseNo} />
        {cards}
        <div>
          <button type="submit" className="primary">
            {phaseNo === HEATS_PHASE ? "Enregistrer les poules" : "Enregistrer les finales"}
          </button>
        </div>
      </form>
    );
  };

  return (
    <>
      {finals.length > 0 && (
        <>
          <h4 className="heats-title">Finales</h4>
          {phase(FINALS_PHASE, finals, finalCount, false)}
        </>
      )}
      {heats.length > 0 && (
        <>
          <h4 className="heats-title">Poules</h4>
          {phase(HEATS_PHASE, heats, heatCount, finals.length > 0)}
        </>
      )}
    </>
  );
}
