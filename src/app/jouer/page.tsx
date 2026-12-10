import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionsInProgress } from "@/lib/play";
import { fmtDate } from "@/lib/format";
import { GamesList, toGameItem } from "@/components/GamesList";

export const dynamic = "force-dynamic";

/**
 * Lien unique à partager pendant tout un tournoi : il mène à la session en cours (la liste de
 * ses jeux en haut de page). Plusieurs sessions en cours : on les liste ; aucune : le tournoi.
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
            <GamesList title={s.name} rounds={s.rounds.map(toGameItem)} sessionHref={`/sessions/${s.id}`} />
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
