import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionView } from "@/lib/standings";
import { db } from "@/lib/db";
import { getAdmin, getUser } from "@/lib/auth";
import { getCurrentPlayer } from "@/lib/players";
import { isSessionPublic } from "@/lib/visibility";
import { fmtDate } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import { TournamentRegistration } from "@/components/Registration";
import { RoundDetail, SessionStandingsTable } from "@/components/SessionStandings";
import { PlayLinks, toPlayable } from "@/components/PlayLinks";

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
  const tournament = session.tournament;
  const isRegisteredToTournament =
    tournament && player
      ? Boolean(await db.tournamentPlayer.findUnique({
          where: { tournamentId_playerId: { tournamentId: tournament.id, playerId: player.id } },
        }))
      : false;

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

      {session.status !== "FINISHED" && (
        <PlayLinks
          title={session.status === "IN_PROGRESS" ? "Rejoindre les jeux" : "Liens des jeux"}
          rounds={session.rounds.map(toPlayable)}
        />
      )}

      {registered && (
        <div className="card register-box">
          <p>
            <span className="registered">✓ Vous participez à cette session.</span>
          </p>
        </div>
      )}
      {!registered && tournament?.status === "ACTIVE" && session.status !== "FINISHED" && (
        <div className="card register-box">
          <p>
            {isRegisteredToTournament
              ? "Vous êtes inscrit au tournoi, mais un administrateur vous a retiré de cette session."
              : "L'inscription se fait au niveau du tournoi : vous jouerez toutes ses sessions."}
          </p>
          {!isRegisteredToTournament && (
            <TournamentRegistration
              tournamentId={tournament.id}
              registered={false}
              open
              ctx={{ loggedIn: Boolean(user), hasPlayer: Boolean(player) }}
              returnTo={`/sessions/${session.id}`}
            />
          )}
        </div>
      )}

      {session.players.length > 0 && session.status !== "FINISHED" && (
        <details className="card">
          <summary>Participants ({session.players.length})</summary>
          <p className="small">{session.players.map((p) => p.player.name).join(" · ")}</p>
        </details>
      )}

      <h2>Classement de la session</h2>
      <p className="muted small">
        Sur chaque jeu, un joueur gagne autant de points que de joueurs classés derrière lui, plus un (sur 10
        joueurs : 10 pts au 1er, 1 pt au 10e), multipliés par le coefficient du jeu — sauf si le jeu définit son
        propre barème. Un joueur sans aucun score dans la session est absent : il n&apos;est pas classé et ne marque
        pas de point au tournoi.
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
