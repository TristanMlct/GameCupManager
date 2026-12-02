import Link from "next/link";
import { db } from "@/lib/db";
import { publicSessionWhere } from "@/lib/visibility";
import { fmtDate } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

export default async function SessionsPage() {
  const sessions = await db.session.findMany({
    where: publicSessionWhere,
    orderBy: { date: "desc" },
    include: { tournament: true, _count: { select: { players: true, rounds: true } } },
  });

  return (
    <>
      <h1>Sessions</h1>
      {sessions.length === 0 ? (
        <p className="empty">Aucune session publiée pour l&apos;instant.</p>
      ) : (
        <div className="grid">
          {sessions.map((s) => (
            <Link key={s.id} href={`/sessions/${s.id}`} className="card card-link">
              <div className="row-between">
                <h3>{s.name}</h3>
                <StatusBadge status={s.status} />
              </div>
              <p className="muted">
                {fmtDate(s.date)}
                {s.tournament && ` · ${s.tournament.name}`}
              </p>
              <p className="small">
                {s._count.players} joueurs · {s._count.rounds} jeux
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
