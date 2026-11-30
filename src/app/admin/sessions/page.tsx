import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDate, toDateInput } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import { createSession } from "../actions";

export default async function AdminSessionsPage({ searchParams }: { searchParams: FlashParams }) {
  const sessions = await db.session.findMany({
    orderBy: { date: "desc" },
    include: { _count: { select: { players: true, rounds: true } } },
  });

  return (
    <>
      <h1>Sessions</h1>
      <Flash {...await searchParams} />

      <form action={createSession} className="card inline-form">
        <label className="grow">
          Nom de la session
          <input name="name" required placeholder="ex. Tournoi de Noël" />
        </label>
        <label>
          Date
          <input type="date" name="date" required defaultValue={toDateInput(new Date())} />
        </label>
        <button type="submit" className="primary">
          Créer
        </button>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Session</th>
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
