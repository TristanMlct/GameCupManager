import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/auth";
import { getSessionView } from "@/lib/standings";
import { isSessionPublic } from "@/lib/visibility";
import { fmtDate, linkHost } from "@/lib/format";
import { AutoRefresh } from "@/components/AutoRefresh";
import { StatusBadge } from "@/components/StatusBadge";
import { RoundDetail } from "@/components/SessionStandings";

/**
 * Page d'un jeu d'une session : le lien à partager pour ce jeu. Bouton pour rejoindre le jeu en
 * ligne, puis scores et classement du jeu (rafraîchis pendant la session).
 */
export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const ref = Number.isInteger(id) ? await db.round.findUnique({ where: { id }, select: { sessionId: true } }) : null;
  const view = ref ? await getSessionView(ref.sessionId) : null;
  const admin = await getAdmin();
  if (!view || (!isSessionPublic(view.session) && !admin)) notFound();
  const { session, rounds } = view;
  const i = rounds.findIndex((r) => r.id === id);
  const round = rounds[i];
  const prev = rounds[i - 1];
  const next = rounds[i + 1];
  const live = session.status === "IN_PROGRESS";

  return (
    <>
      {live && <AutoRefresh seconds={30} />}
      <p className="muted small">
        {session.tournament && (
          <>
            <Link href={`/tournois/${session.tournament.id}`}>{session.tournament.name}</Link> ›{" "}
          </>
        )}
        <Link href={`/sessions/${session.id}`}>{session.name}</Link> · {fmtDate(session.date)}
      </p>
      <div className="row-between wrap">
        <h1>
          {round.game.name} <StatusBadge status={session.status} />
        </h1>
        {admin && (
          <Link className="button" href={`/admin/sessions/${session.id}#manche-${round.id}`}>
            Gérer
          </Link>
        )}
      </div>
      <p className="muted">
        Jeu {round.position} sur {rounds.length} de la session
        {round.game.description && <> · {round.game.description}</>}
      </p>

      {round.link && session.status !== "FINISHED" && (
        <div className="card join-box">
          <div>
            <strong>Ce jeu se joue en ligne.</strong>
            <p className="muted small">Le lien s&apos;ouvre dans un nouvel onglet ; revenez ici pour voir les scores.</p>
          </div>
          <a className="button primary big" href={round.link} target="_blank" rel="noopener noreferrer">
            Rejoindre sur {linkHost(round.link)} ↗
          </a>
        </div>
      )}

      <RoundDetail round={round} players={view.players} standalone />

      <nav className="row-between wrap game-nav">
        {prev ? <Link href={`/jeux/${prev.id}`}>← {prev.position}. {prev.game.name}</Link> : <span />}
        <Link href={`/sessions/${session.id}`}>Tous les jeux de la session</Link>
        {next ? <Link href={`/jeux/${next.id}`}>{next.position}. {next.game.name} →</Link> : <span />}
      </nav>
    </>
  );
}
