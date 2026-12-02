import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { fmtDate, fmtDateRange } from "@/lib/format";
import { StatusBadge, TournamentStatusBadge } from "@/components/StatusBadge";

export default async function AdminHome() {
  const admin = await requireAdmin();
  const [players, games, tournaments, sessions] = await Promise.all([
    db.player.count(),
    db.game.count(),
    db.tournament.findMany({ where: { status: { not: "FINISHED" } }, orderBy: { startDate: "asc" } }),
    db.session.findMany({ where: { status: { not: "FINISHED" } }, orderBy: { date: "asc" } }),
  ]);

  return (
    <>
      <h1>Bonjour {admin.name} 👋</h1>
      <div className="grid">
        <Link href="/admin/players" className="card card-link stat">
          <span className="stat-value">{players}</span> joueurs
        </Link>
        <Link href="/admin/games" className="card card-link stat">
          <span className="stat-value">{games}</span> jeux au catalogue
        </Link>
        <Link href="/admin/tournaments" className="card card-link stat">
          <span className="stat-value">{tournaments.length}</span> tournois à venir ou en cours
        </Link>
        <Link href="/admin/sessions" className="card card-link stat">
          <span className="stat-value">{sessions.length}</span> sessions à venir ou en cours
        </Link>
      </div>

      {tournaments.length > 0 && (
        <>
          <h2>Tournois</h2>
          <ul className="list">
            {tournaments.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/tournaments/${t.id}`}>{t.name}</Link> <TournamentStatusBadge status={t.status} />{" "}
                <span className="muted">{fmtDateRange(t.startDate, t.endDate)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Sessions à venir ou en cours</h2>
      {sessions.length === 0 ? (
        <p className="empty">
          Rien de prévu. <Link href="/admin/sessions">Créer une session</Link>
        </p>
      ) : (
        <ul className="list">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/admin/sessions/${s.id}`}>{s.name}</Link> <StatusBadge status={s.status} />{" "}
              <span className="muted">{fmtDate(s.date)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
