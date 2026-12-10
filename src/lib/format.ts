export const SCORE_TYPE_LABELS = {
  HIGHER_WINS: "Le plus grand score gagne",
  LOWER_WINS: "Le plus petit score gagne (temps…)",
  RANK: "Place saisie directement",
} as const;

export const STATUS_LABELS = {
  DRAFT: "Brouillon",
  UPCOMING: "À venir",
  IN_PROGRESS: "En cours",
  FINISHED: "Terminée",
} as const;

export const TOURNAMENT_STATUS_LABELS = {
  DRAFT: "Brouillon",
  ACTIVE: "Publié",
  FINISHED: "Terminé",
} as const;

export const FORMAT_LABELS = {
  RANKING: "Classement (scores ou places)",
  BRACKET: "Tableau à élimination directe",
  HEATS: "Poules puis finales (kart…)",
} as const;

/** Libellé court du format, pour un badge. */
export const FORMAT_BADGES = {
  RANKING: "Classement",
  BRACKET: "Tableau",
  HEATS: "Poules + finales",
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

/** « 24 déc. – 2 janv. 2027 » */
export function fmtDateRange(start: Date, end: Date) {
  const sameDay = toDateInput(start) === toDateInput(end);
  if (sameDay) return fmtDate(start);
  const short = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
  const long = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
  return `${short.format(start)} – ${long.format(end)}`;
}

/** Barème d'une manche, pour affichage. */
export function describeScoring(pointsTable: readonly number[]) {
  return pointsTable.length
    ? `Barème : ${pointsTable.map(fmtNumber).join(" · ")} pts`
    : "Points = joueurs classés − rang + 1";
}

/** Nom d'hôte d'un lien, pour un libellé de bouton (« skribbl.io »). */
export function linkHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Accepte uniquement les liens http(s) ; null sinon. */
export function parseHttpUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
