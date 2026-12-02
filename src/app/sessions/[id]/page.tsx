import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionView } from "@/lib/standings";
import { getAdmin, getUser } from "@/lib/auth";
import { getCurrentPlayer } from "@/lib/players";
import { isSessionPublic } from "@/lib/visibility";
import { fmtDate } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import { RegisterButton } from "@/components/Registration";
import { RoundDetail, SessionStandingsTable } from "@/components/SessionStandings";

export default async function SessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: FlashParams;
}) {
  const id = Number((await params).id);
  const view = Number.isInteger(id) ? await getSessionView(id) : null;
  const admin = await getAdmin();
  if (!view || (!isSessionPublic(view.session) && !admin)) notFound();
  const { session } = view;

  const user = await getUser();
  const player = await getCurrentPlayer();
  const registered = player ? session.players.some((p) => p.playerId === player.id) : false;
  const returnTo = `/sessions/${session.id}`;

  return (
    <>
      {session.tournament && (
        <p className="muted small">
          <Link href={`/tournois/${session.tournament.id}`}>← {session.tournament.name}</Link>
        </p>
      )}
      <div className="row-between wrap">
        <div>
          <h1>
            {session.name} <StatusBadge status={session.status} />
          </h1>
          <p className="muted">
            {fmtDate(session.date)} · {session.players.length} joueurs · {session.rounds.length} jeux
          </p>
        </div>
        <div className="actions">
          <Link className="button" href={`/sessions/${session.id}/live`}>
            📺 Écran live
          </Link>
          {admin && (
            <Link className="button" href={`/admin/sessions/${session.id}`}>
              Gérer
            </Link>
          )}
        </div>
      </div>
      <Flash {...await searchParams} />

      {(session.status === "OPEN" || registered) && (
        <div className="card register-box">
          <p>
            {session.status === "OPEN"
              ? "Les inscriptions sont ouvertes pour cette session."
              : "Vous participez à cette session."}
          </p>
          <RegisterButton
            sessionId={session.id}
            status={session.status}
            registered={registered}
            ctx={{ loggedIn: Boolean(user), hasPlayer: Boolean(player) }}
            returnTo={returnTo}
          />
        </div>
      )}

      {session.players.length > 0 && session.status === "OPEN" && (
        <details className="card">
          <summary>Inscrits ({session.players.length})</summary>
          <p className="small">{session.players.map((p) => p.player.name).join(" · ")}</p>
        </details>
      )}

      <h2>Classement de la session</h2>
      <p className="muted small">
        Sur chaque jeu, un joueur gagne autant de points que de joueurs classés derrière lui, plus un (sur 10
        joueurs : 10 pts au 1er, 1 pt au 10e), multipliés par le coefficient du jeu — sauf si le jeu définit son
        propre barème.
      </p>
      <SessionStandingsTable view={view} />

      <h2>Détail par jeu</h2>
      {view.rounds.length === 0 ? (
        <p className="empty">Aucun jeu dans cette session.</p>
      ) : (
        <div className="grid wide">
          {view.rounds.map((r) => (
            <RoundDetail key={r.id} round={r} players={view.players} />
          ))}
        </div>
      )}
    </>
  );
}
