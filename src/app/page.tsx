import Link from "next/link";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/auth";
import { fmtDateRange } from "@/lib/format";
import { Flash, type FlashParams } from "@/components/Flash";
import { TournamentStatusBadge } from "@/components/StatusBadge";
import { GamesList, toGameItem } from "@/components/GamesList";
import { getSessionsInProgress } from "@/lib/play";

export default async function HomePage({ searchParams }: { searchParams: FlashParams }) {
  const admin = await getAdmin();
  const tournaments = await db.tournament.findMany({
    where: { status: { not: "DRAFT" } },
    orderBy: { startDate: "desc" },
    include: {
      _count: { select: { players: true, sessions: { where: { status: { not: "DRAFT" } } } } },
    },
  });
  const active = tournaments.filter((t) => t.status === "ACTIVE");
  const inProgress = await getSessionsInProgress();
  const finished = tournaments.filter((t) => t.status === "FINISHED");

  return (
    <>
      <h1>Tournois</h1>
      <Flash {...await searchParams} />

      {inProgress.map((s) => (
        <GamesList
          key={s.id}
          title={`En cours : ${s.name}`}
          rounds={s.rounds.map(toGameItem)}
          sessionHref={`/sessions/${s.id}`}
        />
      ))}

      {tournaments.length === 0 && (
        <p className="empty">
          Aucun tournoi pour l&apos;instant.
          {admin && (
            <>
              {" "}
              <Link href="/admin/tournaments">Créer un tournoi</Link>
            </>
          )}
        </p>
      )}

      {active.map((t) => (
        <Link key={t.id} href={`/tournois/${t.id}`} className="card card-link hero">
          <div className="row-between wrap">
            <h2>🎄 {t.name}</h2>
            <TournamentStatusBadge status={t.status} />
          </div>
          <p className="muted sub">
            {fmtDateRange(t.startDate, t.endDate)} · {t._count.sessions} session{t._count.sessions > 1 ? "s" : ""} ·{" "}
            {t._count.players} inscrit{t._count.players > 1 ? "s" : ""}
          </p>
          {t.description && <p>{t.description}</p>}
          <p>
            <strong>Programme, inscription et classement →</strong>
          </p>
        </Link>
      ))}

      {finished.length > 0 && (
        <>
          <h2>Tournois terminés</h2>
          <div className="grid">
            {finished.map((t) => (
              <Link key={t.id} href={`/tournois/${t.id}`} className="card card-link">
                <div className="row-between">
                  <h3>{t.name}</h3>
                  <TournamentStatusBadge status={t.status} />
                </div>
                <p className="muted">{fmtDateRange(t.startDate, t.endDate)}</p>
                <p className="small muted">
                  {t._count.sessions} session{t._count.sessions > 1 ? "s" : ""} · {t._count.players} participant
                  {t._count.players > 1 ? "s" : ""}
                </p>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
