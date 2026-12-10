import Link from "next/link";
import { notFound } from "next/navigation";
import { getTournamentView } from "@/lib/standings";
import { getAdmin, getUser } from "@/lib/auth";
import { getCurrentPlayer } from "@/lib/players";
import { db } from "@/lib/db";
import { fmtDate, fmtDateRange, fmtNumber, medal } from "@/lib/format";
import { Flash, type FlashParams } from "@/components/Flash";
import { TournamentRegistration } from "@/components/Registration";
import { StatusBadge, TournamentStatusBadge } from "@/components/StatusBadge";
import { GamesList, toGameItem } from "@/components/GamesList";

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
  const registered = player ? participants.has(player.id) : false;
  const sessions = tournament.sessions.filter((s) => s.status !== "DRAFT" || admin);
  const ctx = { loggedIn: Boolean(user), hasPlayer: Boolean(player) };
  const returnTo = `/tournois/${id}`;
  const open = tournament.status === "ACTIVE";
  const best = tournament.bestSessionsCount;

  return (
    <>
      <p className="muted small">
        <Link href="/">← Tous les tournois</Link>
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

      {sessions
        .filter((s) => s.status === "IN_PROGRESS")
        .map((s) => (
          <GamesList
            key={s.id}
            title={`En cours : ${s.name}`}
            rounds={s.rounds.map(toGameItem)}
            sessionHref={`/sessions/${s.id}`}
          />
        ))}

      {(open || registered) && (
        <div className="card register-box">
          <p>
            {registered ? (
              <>
                <strong>Vous êtes inscrit.</strong> Vous participez à toutes les sessions du tournoi, sauf indication
                contraire d&apos;un administrateur.
              </>
            ) : (
              <>
                <strong>Inscrivez-vous au tournoi</strong> avec votre compte entreprise : vous jouerez par défaut
                toutes ses sessions. {participants.size > 0 && `${participants.size} inscrit${participants.size > 1 ? "s" : ""} pour l'instant.`}
              </>
            )}
          </p>
          <TournamentRegistration
            tournamentId={id}
            registered={registered}
            open={open}
            ctx={ctx}
            returnTo={returnTo}
          />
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
                  {fmtDate(s.date)} · {s.players.length} participant{s.players.length > 1 ? "s" : ""}
                  {s.rounds.length > 0 && <> · {s.rounds.map((r) => r.game.name).join(", ")}</>}
                </p>
              </div>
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
          <summary>Inscrits ({participants.size})</summary>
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
