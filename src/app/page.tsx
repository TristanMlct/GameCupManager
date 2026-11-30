import Link from "next/link";
import { getGlobalView } from "@/lib/standings";
import { BEST_SESSIONS_COUNT } from "@/lib/config";
import { fmtNumber, medal } from "@/lib/format";

export default async function HomePage() {
  const { standings, players, sessionNames, finishedCount } = await getGlobalView();

  return (
    <>
      <h1>Classement général</h1>
      <p className="muted">
        Somme des {BEST_SESSIONS_COUNT} meilleures sessions de chaque joueur. Chaque session terminée rapporte
        des points selon la place finale : 25, 18, 15, 12, 10, 8, 6, 4, 2, 1, puis 1 point de participation.
      </p>

      {standings.length === 0 ? (
        <p className="empty">
          Aucune session terminée pour l&apos;instant. <Link href="/sessions">Voir les sessions</Link>
        </p>
      ) : (
        <div className="table-wrap">
          <table className="ranking">
            <thead>
              <tr>
                <th className="num">#</th>
                <th>Joueur</th>
                <th className="num">Total</th>
                <th>Sessions retenues</th>
                <th className="num">Jouées</th>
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
                      {player?.team && <span className="muted small"> · {player.team}</span>}
                    </td>
                    <td className="num total">{fmtNumber(s.total)}</td>
                    <td>
                      <div className="chips">
                        {s.best.map((b) => (
                          <Link key={b.sessionId} href={`/sessions/${b.sessionId}`} className="chip">
                            {sessionNames.get(b.sessionId)} · {b.rank}
                            <sup>e</sup> · <strong>{b.rankPoints} pts</strong>
                          </Link>
                        ))}
                      </div>
                    </td>
                    <td className="num">{s.sessionsPlayed}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">
        {finishedCount} session{finishedCount > 1 ? "s" : ""} terminée{finishedCount > 1 ? "s" : ""} prise
        {finishedCount > 1 ? "s" : ""} en compte.
      </p>
    </>
  );
}
