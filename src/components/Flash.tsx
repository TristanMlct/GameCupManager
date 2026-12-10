export function Flash({ erreur, ok, info }: { erreur?: string; ok?: string; info?: string }) {
  if (erreur) return <p className="alert">{erreur}</p>;
  if (ok) return <p className="success">{ok}</p>;
  if (info) return <p className="info">{info}</p>;
  return null;
}

export type FlashParams = Promise<{ erreur?: string; ok?: string; info?: string }>;
