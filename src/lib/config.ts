/**
 * Règles de calcul des classements.
 * Centralisées ici pour pouvoir les ajuster sans toucher à la logique.
 */

/** Points attribués selon la place finale dans une session (barème type F1). */
export const SESSION_RANK_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

/** Points pour toute place au-delà du barème (récompense la participation). */
export const SESSION_PARTICIPATION_POINTS = 1;

/** Nombre de meilleures sessions retenues pour le classement général. */
export const BEST_SESSIONS_COUNT = (() => {
  const n = Number(process.env.BEST_SESSIONS_COUNT);
  return Number.isInteger(n) && n > 0 ? n : 3;
})();
