import { stageLabel, type BracketMatch } from "@/lib/bracket";
import { fmtNumber } from "@/lib/format";

interface Props {
  matches: BracketMatch[];
  players: Map<number, { name: string }>;
  /** Mode administrateur : un champ de score par joueur et un bouton d'enregistrement par match */
  editable?: { roundId: number; action: (fd: FormData) => Promise<void> };
}

/** Tableau à élimination directe, un tour par colonne (de gauche à droite jusqu'à la finale). */
export function Bracket({ matches, players, editable }: Props) {
  const totalStages = Math.max(0, ...matches.map((m) => m.stage));
  const stages = Array.from({ length: totalStages }, (_, i) =>
    matches.filter((m) => m.stage === i + 1).sort((a, b) => a.index - b.index),
  );

  return (
    <div className="bracket" role="group" aria-label="Tableau à élimination directe">
      {stages.map((list, i) => (
        <div key={i} className="bracket-stage">
          <h4>{stageLabel(i + 1, totalStages)}</h4>
          <div className="bracket-matches">
            {list.map((m) => (
              <div key={m.index} className="bracket-slot">
                <MatchCard match={m} players={players} editable={editable} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function MatchCard({ match: m, players, editable }: Omit<Props, "matches"> & { match: BracketMatch }) {
  const formId = `m-${m.stage}-${m.index}`;
  const canEdit = editable && m.playerAId !== null && m.playerBId !== null;
  const rows = [
    { id: m.playerAId, score: m.scoreA, field: "scoreA" },
    { id: m.playerBId, score: m.scoreB, field: "scoreB" },
  ];
  const isBye = m.stage === 1 && (m.playerAId === null || m.playerBId === null);

  return (
    <div className={`bracket-match ${m.winnerId !== null ? "decided" : ""}`}>
      {rows.map((r, i) => (
        <div key={i} className={`bm-row ${r.id !== null && r.id === m.winnerId ? "win" : ""}`}>
          <span className="bm-name">
            {r.id !== null ? (
              players.get(r.id)?.name ?? "?"
            ) : (
              <span className="muted">{isBye ? "Qualifié d'office" : "À déterminer"}</span>
            )}
          </span>
          {canEdit && r.id !== null ? (
            <input
              form={formId}
              name={r.field}
              defaultValue={r.score ?? ""}
              inputMode="decimal"
              autoComplete="off"
              size={3}
              aria-label={`Score de ${players.get(r.id)?.name}`}
            />
          ) : (
            <span className="bm-score">{r.score !== null ? fmtNumber(r.score) : ""}</span>
          )}
        </div>
      ))}
      {canEdit && (
        <form id={formId} action={editable.action} className="bm-actions">
          <input type="hidden" name="roundId" value={editable.roundId} />
          <input type="hidden" name="stage" value={m.stage} />
          <input type="hidden" name="index" value={m.index} />
          <button type="submit" title="Enregistrer le score (deux champs vides = effacer)">
            OK
          </button>
        </form>
      )}
    </div>
  );
}
