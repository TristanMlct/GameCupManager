import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionsInProgress } from "@/lib/play";
import { fmtDate } from "@/lib/format";
import { PlayLinks, toPlayable } from "@/components/PlayLinks";

export const dynamic = "force-dynamic";

/**
 * Lien unique à partager pendant tout un tournoi : il mène à la session en cours (ses liens
 * de jeu en haut de page). Plusieurs sessions en cours : on les liste ; aucune : le programme.
 */
export default async function PlayPage() {
  const sessions = await getSessionsInProgress();
  if (sessions.length === 1) redirect(`/sessions/${sessions[0].id}#jouer`);

  if (sessions.length > 1) {
    return (
      <>
        <h1>🎮 Jouer maintenant</h1>
        {sessions.map((s) => (
          <div key={s.id}>
            <PlayLinks title={s.name} rounds={s.rounds.map(toPlayable)} sessionHref={`/sessions/${s.id}`} />
            {!s.rounds.some((r) => r.externalUrl ?? r.game.externalUrl) && (
              <p className="card">
                <Link href={`/sessions/${s.id}`}>{s.name}</Link> est en cours (pas de jeu en ligne).
              </p>
            )}
          </div>
        ))}
      </>
    );
  }

  const tournaments = await db.tournament.findMany({ where: { status: "ACTIVE" }, orderBy: { startDate: "asc" } });
  if (tournaments.length === 1) redirect(`/tournois/${tournaments[0].id}?info=${encodeURIComponent("Aucune session en cours pour l'instant : revenez sur ce lien au début de la prochaine.")}`);
  const next = await db.session.findFirst({
    where: { status: "UPCOMING", tournament: { status: "ACTIVE" } },
    orderBy: { date: "asc" },
  });
  return (
    <>
      <h1>🎮 Jouer maintenant</h1>
      <p className="empty">
        Aucune session en cours.
        {next && (
          <>
            {" "}
            Prochaine : <Link href={`/sessions/${next.id}`}>{next.name}</Link>, le {fmtDate(next.date)}.
          </>
        )}{" "}
        <Link href="/">Voir les tournois</Link>
      </p>
    </>
  );
}
