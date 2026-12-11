import { FORMAT_LABELS, SCORE_TYPE_LABELS, fmtInput } from "@/lib/format";
import { MAX_TEAM_SIZE } from "@/lib/teams";

export interface RoundConfig {
  coefficient: number;
  teamSize: number;
  format: keyof typeof FORMAT_LABELS;
  pointsTable: number[];
  externalUrl: string | null;
}

/** Ce qu'est le jeu : nom, façon de départager, unité, description (catalogue). */
export function GameIdentityFields({
  game,
}: {
  game?: { name: string; scoreType: keyof typeof SCORE_TYPE_LABELS; unit: string | null; description: string | null };
}) {
  return (
    <>
      <label>
        Nom
        <input name="name" required defaultValue={game?.name} placeholder="ex. Mario Kart" />
      </label>
      <label>
        Type de score
        <select name="scoreType" defaultValue={game?.scoreType ?? "HIGHER_WINS"}>
          {Object.entries(SCORE_TYPE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Unité <span className="muted">(optionnel)</span>
        <input name="unit" defaultValue={game?.unit ?? ""} placeholder="pts, buts, s…" size={6} />
      </label>
      <label className="grow">
        Description <span className="muted">(optionnel)</span>
        <input name="description" defaultValue={game?.description ?? ""} placeholder="Règles en une phrase" />
      </label>
    </>
  );
}

/**
 * Comment le jeu se joue : format, équipes, coefficient, barème, lien. Ce sont les réglages d'un jeu
 * dans une session, et, dans le catalogue, ses réglages par défaut (repris à l'ajout dans une session).
 */
export function RoundFields({
  round,
  gameLink,
  linkLabel = "Lien plateforme",
}: {
  round?: RoundConfig;
  /** Lien du catalogue, affiché en indication quand la session n'en définit pas */
  gameLink?: string | null;
  linkLabel?: string;
}) {
  return (
    <>
      <label>
        Format
        <select name="format" defaultValue={round?.format ?? "RANKING"}>
          {Object.entries(FORMAT_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Joueurs par équipe <span className="muted">(tableau)</span>
        <select name="teamSize" defaultValue={round?.teamSize ?? 1}>
          {Array.from({ length: MAX_TEAM_SIZE }, (_, k) => k + 1).map((k) => (
            <option key={k} value={k}>
              {k === 1 ? "Individuel" : `${k} contre ${k}`}
            </option>
          ))}
        </select>
      </label>
      <label>
        Coefficient
        <input name="coefficient" defaultValue={round ? fmtInput(round.coefficient) : "1"} size={4} className="coef" />
      </label>
      <label className="grow">
        Barème par place <span className="muted">(optionnel)</span>
        <input
          name="pointsTable"
          defaultValue={round?.pointsTable.join(", ") ?? ""}
          placeholder="ex. 10, 7, 5, 3, 1 — vide : joueurs classés − rang + 1"
        />
      </label>
      <label className="grow">
        {linkLabel} <span className="muted">(optionnel)</span>
        <input
          name="externalUrl"
          type="url"
          defaultValue={round?.externalUrl ?? ""}
          placeholder={gameLink ?? "https://… (salle, partie, tableau externe)"}
        />
      </label>
    </>
  );
}

/** Réglages par défaut d'un jeu du catalogue, sous la forme attendue par <RoundFields />. */
export const gameDefaults = (g: {
  defaultFormat: RoundConfig["format"];
  defaultTeamSize: number;
  defaultCoefficient: number;
  defaultPointsTable: number[];
  externalUrl: string | null;
}): RoundConfig => ({
  format: g.defaultFormat,
  teamSize: g.defaultTeamSize,
  coefficient: g.defaultCoefficient,
  pointsTable: g.defaultPointsTable,
  externalUrl: g.externalUrl,
});
