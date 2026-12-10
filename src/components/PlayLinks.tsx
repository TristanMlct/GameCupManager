import Link from "next/link";
import { linkHost } from "@/lib/format";

export interface PlayableRound {
  id: number;
  position: number;
  gameName: string;
  /** Lien de la manche, sinon celui du jeu */
  link: string | null;
}

/** Les liens pour rejoindre les jeux en ligne d'une session : rien si aucun jeu n'a de lien. */
export function PlayLinks({
  title,
  rounds,
  sessionHref,
}: {
  title: string;
  rounds: PlayableRound[];
  /** Lien vers la session (classement), affiché quand le bloc est hors de la page de la session */
  sessionHref?: string;
}) {
  const playable = rounds.filter((r) => r.link);
  if (playable.length === 0) return null;
  return (
    <div className="card play-links" id="jouer">
      <div className="row-between wrap">
        <h2>🎮 {title}</h2>
        {sessionHref && (
          <Link href={sessionHref} className="small">
            Classement de la session →
          </Link>
        )}
      </div>
      <ul>
        {playable.map((r) => (
          <li key={r.id}>
            <span>
              {r.position}. <strong>{r.gameName}</strong>
            </span>
            <a className="button primary" href={r.link!} target="_blank" rel="noopener noreferrer">
              Rejoindre sur {linkHost(r.link!)} ↗
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lien effectif d'une manche chargée avec son jeu. */
export const toPlayable = (r: {
  id: number;
  position: number;
  externalUrl: string | null;
  game: { name: string; externalUrl: string | null };
}): PlayableRound => ({ id: r.id, position: r.position, gameName: r.game.name, link: r.externalUrl ?? r.game.externalUrl });
