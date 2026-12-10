import Link from "next/link";
import type { getSessionView } from "@/lib/standings";
import { FINALS_PHASE } from "@/lib/heats";
import { describeScoring, fmtNumber, fmtScore, linkHost, medal } from "@/lib/format";
import { Bracket } from "./Bracket";
import { Heats } from "./Heats";

type View = NonNullable<Awaited<ReturnType<typeof getSessionView>>>;

/** Classement de la session : une ligne par joueur, une colonne par jeu. */
export function SessionStandingsTable({ view, big = false }: { view: View; big?: boolean }) {
  const { session, standings, players, rounds } = view;
  const finished = session.status === "FINISHED";

  if (standings.length === 0) return <p className="empty">Aucun joueur inscrit.</p>;

  return (
    <div className="table-wrap">
      <table className={`ranking ${big ? "big" : ""}`}>
        <thead>
          <tr>
            <th className="num">#</th>
            <th>Joueur</th>
            {!big &&
              rounds.map((r) => (
                <th key={r.id} className="num" title={r.game.name}>
                  {r.game.name}
                  {r.coefficient !== 1 && <span className="muted small"> ×{fmtNumber(r.coefficient)}</span>}
                </th>
              ))}
            <th className="num">Points</th>
            <th className="num" title="Points rapportés au classement du tournoi">
              {finished ? "Pts tournoi" : "Pts tournoi (prov.)"}
            </th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s) => {
            const player = players.get(s.playerId);
            return (
              <tr
                key={s.playerId}
                className={s.rank === null ? "absent" : s.rank <= 3 ? `podium-${s.rank}` : ""}
                title={s.rank === null ? "Aucun score dans cette session : non classé" : undefined}
              >
                <td className="num rank">{s.rank === null ? <span className="muted">–</span> : <>{medal(s.rank)} {s.rank}</>}</td>
                <td>
                  <strong>{player?.name}</strong>
                  {player?.team && !big && <span className="muted small"> · {player.team}</span>}
                </td>
                {!big &&
                  rounds.map((r) => (
                    <td key={r.id} className="num">
                      {s.byRound[r.id] !== undefined ? fmtNumber(s.byRound[r.id]) : <span className="muted">–</span>}
                    </td>
                  ))}
                <td className="num total">{fmtNumber(s.points)}</td>
                <td className="num">{s.rank === null ? <span className="muted">–</span> : s.rankPoints}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Lien vers la plateforme externe du jeu. */
export function ExternalLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <a className="ext-link" href={url} target="_blank" rel="noopener noreferrer">
      Ouvrir sur {linkHost(url)} ↗
    </a>
  );
}

/** Détail d'une manche : tableau éventuel, scores bruts, rang et points. */
export function RoundDetail({
  round,
  players,
  standalone = false,
}: {
  round: View["rounds"][number];
  players: View["players"];
  /** Sur la page du jeu : pas de lien vers elle-même, le bouton « Rejoindre » est déjà affiché */
  standalone?: boolean;
}) {
  const bracket = round.format === "BRACKET";
  const heats = round.format === "HEATS";
  /** Places déduites (tableau, poules) : pas de score brut à afficher */
  const placed = bracket || heats;
  const provisional =
    (bracket && round.matches.some((m) => m.winnerId === null && m.playerAId && m.playerBId)) ||
    (heats &&
      (!round.heatEntries.some((e) => e.phase === FINALS_PHASE) ||
        round.heatEntries.some((e) => e.phase === FINALS_PHASE && e.value === null)));
  return (
    <div className={`card ${placed ? "span-all" : ""}`} id={`manche-${round.id}`}>
      <div className="row-between">
        <h3>
          {standalone ? (
            "Scores et classement"
          ) : (
            <Link href={`/jeux/${round.id}`}>
              {round.position}. {round.game.name}
            </Link>
          )}
        </h3>
        {round.coefficient !== 1 && <span className="badge">×{fmtNumber(round.coefficient)}</span>}
      </div>
      {!standalone && round.game.description && <p className="muted small">{round.game.description}</p>}
      {!standalone && (
        <p className="small">
          <Link href={`/jeux/${round.id}`}>Page du jeu{round.link ? " (lien pour jouer)" : ""} →</Link>
        </p>
      )}
      {round.pointsTable.length > 0 && <p className="muted small">{describeScoring(round.pointsTable)}</p>}

      {bracket && round.matches.length > 0 && (
        <Bracket matches={round.matches} players={round.bracketPlayers} />
      )}
      {bracket && round.matches.length === 0 && <p className="muted small">Le tableau n&apos;a pas encore été tiré.</p>}

      {heats && round.heatEntries.length > 0 && (
        <Heats entries={round.heatEntries} players={players} scoreType={round.game.scoreType} unit={round.game.unit} />
      )}
      {heats && round.heatEntries.length === 0 && (
        <p className="muted small">Les poules n&apos;ont pas encore été tirées.</p>
      )}

      {heats && round.ranked.length > 0 && <h4 className="heats-title">Classement du jeu</h4>}
      {round.ranked.length === 0 ? (
        !placed && <p className="muted small">Pas encore de score.</p>
      ) : (
        <table className="compact">
          <tbody>
            {round.ranked.map((r) => (
              <tr key={r.playerId}>
                <td className="num">{r.rank}</td>
                <td>{players.get(r.playerId)?.name}</td>
                <td className="num">
                  {placed ? "" : round.scoreType === "RANK" ? `${r.value}e` : fmtScore(r.value, round.game.unit)}
                </td>
                <td className="num muted">{fmtNumber(r.points * round.coefficient)} pts</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {provisional && round.ranked.length > 0 && (
        <p className="muted small">
          Classement provisoire : il évolue au fil {heats ? "des poules et des finales" : "des matchs"}.
        </p>
      )}
    </div>
  );
}
