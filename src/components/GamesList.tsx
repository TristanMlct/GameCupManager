import Link from "next/link";
import { linkHost } from "@/lib/format";

export interface GameItem {
  id: number;
  position: number;
  gameName: string;
  /** Lien de la manche, sinon celui du jeu */
  link: string | null;
}

/** Les jeux d'une session, chacun menant à sa page (où se trouve le bouton pour rejoindre le jeu en ligne). */
export function GamesList({ title, rounds, sessionHref }: { title: string; rounds: GameItem[]; sessionHref?: string }) {
  if (rounds.length === 0) return null;
  return (
    <div className="card games-list" id="jouer">
      <div className="row-between wrap">
        <h2>🎮 {title}</h2>
        {sessionHref && (
          <Link href={sessionHref} className="small">
            Classement de la session →
          </Link>
        )}
      </div>
      <ul>
        {rounds.map((r) => (
          <li key={r.id}>
            <Link href={`/jeux/${r.id}`}>
              {r.position}. <strong>{r.gameName}</strong>
            </Link>
            <span className="row">
              {r.link && <span className="muted small">en ligne · {linkHost(r.link)}</span>}
              <Link className={`button ${r.link ? "primary" : ""}`} href={`/jeux/${r.id}`}>
                {r.link ? "Page du jeu et lien →" : "Page du jeu →"}
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lien effectif d'une manche chargée avec son jeu. */
export const toGameItem = (r: {
  id: number;
  position: number;
  externalUrl: string | null;
  game: { name: string; externalUrl: string | null };
}): GameItem => ({ id: r.id, position: r.position, gameName: r.game.name, link: r.externalUrl ?? r.game.externalUrl });
