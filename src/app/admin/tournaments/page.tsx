import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDateRange, toDateInput } from "@/lib/format";
import { TournamentStatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import { saveTournament } from "../actions";

export default async function AdminTournamentsPage({ searchParams }: { searchParams: FlashParams }) {
  const tournaments = await db.tournament.findMany({
    orderBy: { startDate: "desc" },
    include: { _count: { select: { sessions: true } } },
  });
  const today = toDateInput(new Date());

  return (
    <>
      <h1>Tournois</h1>
      <p className="muted">
        Un tournoi regroupe plusieurs sessions (par exemple une par jour pendant les fêtes) et a son propre
        classement.
      </p>
      <Flash {...await searchParams} />

      <form action={saveTournament} className="card inline-form">
        <label className="grow">
          Nom du tournoi
          <input name="name" required placeholder="ex. Tournoi des fêtes 2026" />
        </label>
        <label>
          Début
          <input type="date" name="startDate" required defaultValue={today} />
        </label>
        <label>
          Fin
          <input type="date" name="endDate" required defaultValue={today} />
        </label>
        <button type="submit" className="primary">
          Créer
        </button>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tournoi</th>
              <th>Dates</th>
              <th>Statut</th>
              <th className="num">Sessions</th>
            </tr>
          </thead>
          <tbody>
            {tournaments.map((t) => (
              <tr key={t.id}>
                <td>
                  <Link href={`/admin/tournaments/${t.id}`}>
                    <strong>{t.name}</strong>
                  </Link>
                </td>
                <td>{fmtDateRange(t.startDate, t.endDate)}</td>
                <td>
                  <TournamentStatusBadge status={t.status} />
                </td>
                <td className="num">{t._count.sessions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tournaments.length === 0 && <p className="empty">Aucun tournoi pour l&apos;instant.</p>}
    </>
  );
}
