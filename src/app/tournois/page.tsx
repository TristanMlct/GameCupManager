import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDateRange } from "@/lib/format";
import { TournamentStatusBadge } from "@/components/StatusBadge";

export default async function TournamentsPage() {
  const tournaments = await db.tournament.findMany({
    where: { status: { not: "DRAFT" } },
    orderBy: { startDate: "desc" },
    include: { _count: { select: { sessions: { where: { status: { not: "DRAFT" } } } } } },
  });

  return (
    <>
      <h1>Tournois</h1>
      {tournaments.length === 0 ? (
        <p className="empty">Aucun tournoi pour l&apos;instant.</p>
      ) : (
        <div className="grid">
          {tournaments.map((t) => (
            <Link key={t.id} href={`/tournois/${t.id}`} className="card card-link">
              <div className="row-between">
                <h3>{t.name}</h3>
                <TournamentStatusBadge status={t.status} />
              </div>
              <p className="muted">{fmtDateRange(t.startDate, t.endDate)}</p>
              {t.description && <p className="small">{t.description}</p>}
              <p className="small muted">
                {t._count.sessions} session{t._count.sessions > 1 ? "s" : ""}
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
