import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionView } from "@/lib/standings";
import { getAdmin } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { RoundDetail, SessionStandingsTable } from "@/components/SessionStandings";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const view = Number.isInteger(id) ? await getSessionView(id) : null;
  const admin = await getAdmin();
  if (!view || (view.session.status === "DRAFT" && !admin)) notFound();
  const { session } = view;

  return (
    <>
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

      <h2>Classement de la session</h2>
      <p className="muted small">
        Sur chaque jeu, un joueur gagne autant de points que de joueurs classés derrière lui, plus un (sur 10
        joueurs : 10 pts au 1er, 1 pt au 10e), multipliés par le coefficient du jeu.
      </p>
      <SessionStandingsTable view={view} />

      <h2>Détail par jeu</h2>
      {view.rounds.length === 0 ? (
        <p className="empty">Aucun jeu dans cette session.</p>
      ) : (
        <div className="grid">
          {view.rounds.map((r) => (
            <RoundDetail key={r.id} round={r} players={view.players} />
          ))}
        </div>
      )}
    </>
  );
}
