import Link from "next/link";
import { notFound } from "next/navigation";
import { getTournamentView } from "@/lib/standings";
import { getAdmin, getUser } from "@/lib/auth";
import { getCurrentPlayer } from "@/lib/players";
import { db } from "@/lib/db";
import { fmtDate, fmtDateRange, fmtNumber, medal } from "@/lib/format";
import { Flash, type FlashParams } from "@/components/Flash";
import { RegisterButton } from "@/components/Registration";
import { StatusBadge, TournamentStatusBadge } from "@/components/StatusBadge";
import { registerToTournament, unregisterFromTournament } from "../actions";

export default async function TournamentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: FlashParams;
}) {
  const id = Number((await params).id);
  const view = Number.isInteger(id) ? await getTournamentView(id) : null;
  const admin = await getAdmin();
  if (!view || (view.tournament.status === "DRAFT" && !admin)) notFound();
  const { tournament, standings, players, participants, sessionNames, finishedCount } = view;

  const user = await getUser();
  const player = await getCurrentPlayer();
  const registeredIds = new Set(
    player
      ? (await db.sessionPlayer.findMany({ where: { playerId: player.id, session: { tournamentId: id } } })).map(
          (r) => r.sessionId,
        )
      : [],
  );
  const sessions = tournament.sessions.filter((s) => s.status !== "DRAFT" || admin);
  const openSessions = sessions.filter((s) => s.status === "OPEN");
  const ctx = { loggedIn: Boolean(user), hasPlayer: Boolean(player) };
  const returnTo = `/tournois/${id}`;
  const best = tournament.bestSessionsCount;

  return (
    <>
      <p className="muted small">
        <Link href="/tournois">← Tous les tournois</Link>
      </p>
      <div className="row-between wrap">
        <div>
          <h1>
            {tournament.name} <TournamentStatusBadge status={tournament.status} />
          </h1>
          <p className="muted">{fmtDateRange(tournament.startDate, tournament.endDate)}</p>
        </div>
        {admin && (
          <Link className="button" href={`/admin/tournaments/${id}`}>
            Gérer
          </Link>
        )}
      </div>
      {tournament.description && <p>{tournament.description}</p>}
      <Flash {...await searchParams} />

      {openSessions.length > 0 && (
        <div className="card register-box">
          <p>
            <strong>Inscriptions ouvertes</strong> pour {openSessions.length} session
            {openSessions.length > 1 ? "s" : ""}. Inscrivez-vous à toutes, ou choisissez session par session
            ci-dessous.
          </p>
          {!ctx.loggedIn ? (
            <Link className="button primary" href={`/login?next=${encodeURIComponent(returnTo)}`}>
              Se connecter pour s&apos;inscrire
            </Link>
          ) : ctx.hasPlayer ? (
            <div className="row">
              <form action={registerToTournament}>
                <input type="hidden" name="tournamentId" value={id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <button type="submit" className="primary">
                  S&apos;inscrire à toutes les sessions
                </button>
              </form>
              {openSessions.some((s) => registeredIds.has(s.id)) && (
                <form action={unregisterFromTournament}>
                  <input type="hidden" name="tournamentId" value={id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <button type="submit">Tout désinscrire</button>
                </form>
              )}
            </div>
          ) : (
            <span className="muted small">Inscription réservée aux comptes GitLab</span>
          )}
        </div>
      )}

      <h2>Sessions</h2>
      {sessions.length === 0 ? (
        <p className="empty">Le programme n&apos;est pas encore publié.</p>
      ) : (
        <div className="card">
          {sessions.map((s) => (
            <div key={s.id} className="session-row">
              <div>
                <h3>
                  <Link href={`/sessions/${s.id}`}>{s.name}</Link> <StatusBadge status={s.status} />
                </h3>
                <p className="muted small">
                  {fmtDate(s.date)} · {s.players.length} inscrit{s.players.length > 1 ? "s" : ""}
                  {s.rounds.length > 0 && <> · {s.rounds.map((r) => r.game.name).join(", ")}</>}
                </p>
              </div>
              <RegisterButton
                sessionId={s.id}
                status={s.status}
                registered={registeredIds.has(s.id)}
                ctx={ctx}
                returnTo={returnTo}
              />
            </div>
          ))}
        </div>
      )}

      <h2>Classement du tournoi</h2>
      <p className="muted small">
        Chaque session terminée rapporte des points selon la place finale (25, 18, 15, 12, 10, 8, 6, 4, 2, 1, puis
        1 point de participation).{" "}
        {best ? `On additionne les ${best} meilleures sessions de chaque joueur.` : "On additionne toutes les sessions."}
      </p>
      {standings.length === 0 ? (
        <p className="empty">Aucune session terminée pour l&apos;instant.</p>
      ) : (
        <div className="table-wrap">
          <table className="ranking">
            <thead>
              <tr>
                <th className="num">#</th>
                <th>Joueur</th>
                <th className="num">Total</th>
                <th>Sessions {best ? "retenues" : ""}</th>
                <th className="num">Jouées</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((s) => {
                const p = players.get(s.playerId);
                return (
                  <tr key={s.playerId} className={s.rank <= 3 ? `podium-${s.rank}` : ""}>
                    <td className="num rank">
                      {medal(s.rank)} {s.rank}
                    </td>
                    <td>
                      <strong>{p?.name}</strong>
                      {p?.team && <span className="muted small"> · {p.team}</span>}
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
        {finishedCount} session{finishedCount > 1 ? "s" : ""} terminée{finishedCount > 1 ? "s" : ""} sur{" "}
        {sessions.length}.
      </p>

      {participants.size > 0 && (
        <details className="card">
          <summary>Participants ({participants.size})</summary>
          <p className="small">
            {[...participants.values()]
              .sort((a, b) => a.name.localeCompare(b.name, "fr"))
              .map((p) => p.name)
              .join(" · ")}
          </p>
        </details>
      )}
    </>
  );
}
