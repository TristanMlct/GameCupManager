export const SCORE_TYPE_LABELS = {
  HIGHER_WINS: "Le plus grand score gagne",
  LOWER_WINS: "Le plus petit score gagne (temps…)",
  RANK: "Place saisie directement",
} as const;

export const STATUS_LABELS = {
  DRAFT: "Brouillon",
  IN_PROGRESS: "En cours",
  FINISHED: "Terminée",
} as const;

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export const fmtNumber = (n: number) => nf.format(n);

export function fmtScore(value: number, unit?: string | null) {
  return unit ? `${nf.format(value)} ${unit}` : nf.format(value);
}

export const fmtDate = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" }).format(d);

export const medal = (rank: number) => (rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "");

/** Valeur pour <input type="date"> */
export const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

/** Valeur pré-remplie d'un champ numérique (pas de séparateur de milliers). */
export const fmtInput = (n: number) => String(n).replace(".", ",");
