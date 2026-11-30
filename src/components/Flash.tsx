export function Flash({ erreur, ok }: { erreur?: string; ok?: string }) {
  if (erreur) return <p className="alert">{erreur}</p>;
  if (ok) return <p className="success">{ok}</p>;
  return null;
}

export type FlashParams = Promise<{ erreur?: string; ok?: string }>;
