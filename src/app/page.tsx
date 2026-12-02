import Link from "next/link";
import { db } from "@/lib/db";
import { getGlobalView } from "@/lib/standings";
import { BEST_SESSIONS_COUNT } from "@/lib/config";
import { fmtDateRange, fmtNumber, medal } from "@/lib/format";
import { Flash, type FlashParams } from "@/components/Flash";
import { TournamentStatusBadge } from "@/components/StatusBadge";

export default async function HomePage({ searchParams }: { searchParams: FlashParams }) {
  const [{ standings, players, sessionNames, finishedCount }, tournaments] = await Promise.all([
    getGlobalView(),
    db.tournament.findMany({
      where: { status: "ACTIVE" },
      orderBy: { startDate: "asc" },
      include: { _count: { select: { sessions: { where: { status: { not: "DRAFT" } } } } } },
    }),
  ]);
  // Sans session libre terminée, le classement général n'a rien à montrer : on laisse la place aux tournois.
  const showGlobal = finishedCount > 0 || tournaments.length === 0;

  return (
    <>
      <Flash {...await searchParams} />
      {tournaments.map((t) => (
        <Link key={t.id} href={`/tournois/${t.id}`} className="card card-link hero">
          <div className="row-between wrap">
            <h2>🎄 {t.name}</h2>
            <TournamentStatusBadge status={t.status} />
          </div>
          <p className="muted sub">
            {fmtDateRange(t.startDate, t.endDate)} · {t._count.sessions} session{t._count.sessions > 1 ? "s" : ""}
          </p>
          {t.description && <p>{t.description}</p>}
          <p>
            <strong>Programme, inscriptions et classement →</strong>
          </p>
        </Link>
      ))}

      {showGlobal && (
        <>
      <h1>Classement général</h1>
      <p className="muted">
        Sessions hors tournoi : somme des {BEST_SESSIONS_COUNT} meilleures sessions de chaque joueur. Chaque
        session terminée rapporte des points selon la place finale : 25, 18, 15, 12, 10, 8, 6, 4, 2, 1, puis 1
        point de participation.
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
      )}
    </>
  );
}
