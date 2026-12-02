import type { getSessionView } from "@/lib/standings";
import { describeScoring, fmtNumber, fmtScore, linkHost, medal } from "@/lib/format";
import { Bracket } from "./Bracket";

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
            <th className="num" title="Points rapportés au classement général">
              {finished ? "Pts général" : "Pts général (prov.)"}
            </th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s) => {
            const player = players.get(s.playerId);
            return (
              <tr key={s.playerId} className={s.rank <= 3 ? `podium-${s.rank}` : ""}>
                <td className="num rank">
                  {medal(s.rank)} {s.rank}
                </td>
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
                <td className="num">{s.rankPoints}</td>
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
export function RoundDetail({ round, players }: { round: View["rounds"][number]; players: View["players"] }) {
  const bracket = round.format === "BRACKET";
  return (
    <div className={`card ${bracket ? "span-all" : ""}`} id={`manche-${round.id}`}>
      <div className="row-between">
        <h3>
          {round.position}. {round.game.name}
        </h3>
        {round.coefficient !== 1 && <span className="badge">×{fmtNumber(round.coefficient)}</span>}
      </div>
      {round.game.description && <p className="muted small">{round.game.description}</p>}
      <p className="small">
        <ExternalLink url={round.link} />
      </p>
      {round.pointsTable.length > 0 && <p className="muted small">{describeScoring(round.pointsTable)}</p>}

      {bracket && round.matches.length > 0 && (
        <Bracket matches={round.matches} players={players} />
      )}
      {bracket && round.matches.length === 0 && <p className="muted small">Le tableau n&apos;a pas encore été tiré.</p>}

      {round.ranked.length === 0 ? (
        !bracket && <p className="muted small">Pas encore de score.</p>
      ) : (
        <table className="compact">
          <tbody>
            {round.ranked.map((r) => (
              <tr key={r.playerId}>
                <td className="num">{r.rank}</td>
                <td>{players.get(r.playerId)?.name}</td>
                <td className="num">
                  {bracket ? "" : round.scoreType === "RANK" ? `${r.value}e` : fmtScore(r.value, round.game.unit)}
                </td>
                <td className="num muted">{fmtNumber(r.points * round.coefficient)} pts</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {bracket && round.ranked.length > 0 && round.matches.some((m) => m.winnerId === null && m.playerAId && m.playerBId) && (
        <p className="muted small">Classement provisoire : il évolue au fil des matchs.</p>
      )}
    </div>
  );
}
