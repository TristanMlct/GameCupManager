import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";

export default async function AdminSessionsPage({ searchParams }: { searchParams: FlashParams }) {
  const sessions = await db.session.findMany({
    orderBy: { date: "desc" },
    include: { tournament: true, _count: { select: { players: true, rounds: true } } },
  });

  return (
    <>
      <h1>Sessions</h1>
      <Flash {...await searchParams} />

      <p className="muted">
        Les sessions se créent depuis un <Link href="/admin/tournaments">tournoi</Link>. Une session sans tournoi (ancienne)
        n&apos;apparaît dans aucun classement : rattachez-la à un tournoi depuis sa page.
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Session</th>
              <th>Tournoi</th>
              <th>Date</th>
              <th>Statut</th>
              <th className="num">Joueurs</th>
              <th className="num">Jeux</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link href={`/admin/sessions/${s.id}`}>
                    <strong>{s.name}</strong>
                  </Link>
                </td>
                <td className="muted">{s.tournament?.name ?? "—"}</td>
                <td>{fmtDate(s.date)}</td>
                <td>
                  <StatusBadge status={s.status} />
                </td>
                <td className="num">{s._count.players}</td>
                <td className="num">{s._count.rounds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sessions.length === 0 && <p className="empty">Aucune session pour l&apos;instant.</p>}
    </>
  );
}
