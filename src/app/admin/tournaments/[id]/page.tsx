import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { fmtDate, toDateInput } from "@/lib/format";
import { StatusBadge, TournamentStatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import {
  addTournamentSession,
  deleteTournament,
  saveTournament,
  setTournamentPlayers,
  setTournamentStatus,
} from "../../actions";

const NEXT_STATUS = {
  DRAFT: [{ status: "ACTIVE", label: "🚀 Publier le tournoi", primary: true }],
  ACTIVE: [
    { status: "FINISHED", label: "🏁 Clôturer le tournoi", primary: true },
    { status: "DRAFT", label: "Repasser en brouillon", primary: false },
  ],
  FINISHED: [{ status: "ACTIVE", label: "↩ Rouvrir le tournoi", primary: false }],
} as const;

export default async function AdminTournamentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: FlashParams;
}) {
  const id = Number((await params).id);
  const tournament = Number.isInteger(id)
    ? await db.tournament.findUnique({
        where: { id },
        include: {
          sessions: {
            orderBy: [{ date: "asc" }, { id: "asc" }],
            include: { _count: { select: { players: true, rounds: true } } },
          },
          players: true,
        },
      })
    : null;
  if (!tournament) notFound();
  const allPlayers = await db.player.findMany({ orderBy: { name: "asc" } });
  const registered = new Set(tournament.players.map((p) => p.playerId));
  const lastDate = tournament.sessions.at(-1)?.date ?? tournament.startDate;
  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");

  return (
    <>
      <div className="row-between wrap">
        <h1>
          {tournament.name} <TournamentStatusBadge status={tournament.status} />
        </h1>
        <div className="actions">
          <Link className="button" href={`/tournois/${tournament.id}`}>
            Page publique
          </Link>
          {NEXT_STATUS[tournament.status].map((n) => (
            <form key={n.status} action={setTournamentStatus}>
              <input type="hidden" name="id" value={tournament.id} />
              <input type="hidden" name="status" value={n.status} />
              <button type="submit" className={n.primary ? "primary" : ""}>
                {n.label}
              </button>
            </form>
          ))}
        </div>
      </div>
      <Flash {...await searchParams} />
      {tournament.status === "DRAFT" && (
        <p className="muted small">
          Brouillon : le tournoi et ses sessions sont invisibles du public. Préparez les sessions et leurs jeux,
          puis publiez-le : les collègues pourront alors s&apos;y inscrire (une seule inscription pour toutes les sessions).
        </p>
      )}

      <section className="card">
        <h2>Liens à partager</h2>
        <p className="small">
          <strong>Pour jouer</strong> : <span className="share-link">{appUrl}/jouer</span> — un seul lien pour tout le
          tournoi : il ouvre la session en cours et la liste de ses jeux. Chaque jeu a aussi sa propre page à
          partager (adresse dans la configuration du jeu, page de la session), avec le bouton pour le rejoindre en
          ligne.
        </p>
        <p className="small">
          <strong>Inscription et classement</strong> : <span className="share-link">{appUrl}/tournois/{tournament.id}</span>
        </p>
      </section>

      <section className="card">
        <h2>Informations</h2>
        <form action={saveTournament} className="stack">
          <input type="hidden" name="id" value={tournament.id} />
          <div className="inline-form">
            <label className="grow">
              Nom
              <input name="name" defaultValue={tournament.name} required />
            </label>
            <label>
              Début
              <input type="date" name="startDate" defaultValue={toDateInput(tournament.startDate)} required />
            </label>
            <label>
              Fin
              <input type="date" name="endDate" defaultValue={toDateInput(tournament.endDate)} required />
            </label>
          </div>
          <label>
            Description <span className="muted">(optionnel)</span>
            <textarea name="description" rows={3} defaultValue={tournament.description ?? ""} />
          </label>
          <div className="inline-form">
            <label>
              Sessions retenues au classement
              <input
                name="bestSessionsCount"
                type="number"
                min={1}
                defaultValue={tournament.bestSessionsCount ?? ""}
                placeholder="toutes"
                size={6}
              />
            </label>
            <span className="muted small grow">
              Vide = toutes les sessions comptent. Sinon, seules les N meilleures de chaque joueur sont additionnées.
            </span>
            <button type="submit">Enregistrer</button>
          </div>
        </form>
      </section>

      <section className="card" id="sessions">
        <h2>Sessions ({tournament.sessions.length})</h2>
        {tournament.sessions.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Date</th>
                  <th>Statut</th>
                  <th className="num">Inscrits</th>
                  <th className="num">Jeux</th>
                </tr>
              </thead>
              <tbody>
                {tournament.sessions.map((s) => (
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
        )}
        <form action={addTournamentSession} className="inline-form">
          <input type="hidden" name="tournamentId" value={tournament.id} />
          <label className="grow">
            Nouvelle session
            <input name="name" required placeholder="ex. Jour 1 — Réveillon" />
          </label>
          <label>
            Date
            <input type="date" name="date" required defaultValue={toDateInput(lastDate)} />
          </label>
          <button type="submit" className="primary">
            Ajouter la session
          </button>
        </form>
        <p className="hint">
          Une nouvelle session reprend tous les inscrits du tournoi. Les sessions existantes peuvent aussi être
          rattachées à ce tournoi depuis leur page.
        </p>
      </section>

      <section className="card" id="inscrits">
        <h2>Inscrits ({registered.size})</h2>
        <p className="muted small">
          Les collègues s&apos;inscrivent eux-mêmes une fois le tournoi publié. Ajouter ou retirer un joueur ici met à
          jour ses sessions pas encore commencées (les sessions en cours ou terminées ne changent pas).
        </p>
        {allPlayers.length === 0 ? (
          <p className="muted">Aucun joueur pour l&apos;instant.</p>
        ) : (
          <form action={setTournamentPlayers} className="stack">
            <input type="hidden" name="id" value={tournament.id} />
            <div className="checkbox-grid">
              {allPlayers.map((p) => (
                <label key={p.id} className="checkbox">
                  <input type="checkbox" name="playerIds" value={p.id} defaultChecked={registered.has(p.id)} />
                  <span>
                    {p.name}
                    {p.team && <span className="muted small"> · {p.team}</span>}
                    {p.gitlabUsername && <span className="muted small"> · GitLab</span>}
                  </span>
                </label>
              ))}
            </div>
            <div>
              <button type="submit">Mettre à jour les inscrits</button>
            </div>
          </form>
        )}
      </section>

      <details className="danger-zone">
        <summary>Zone dangereuse</summary>
        <form action={deleteTournament}>
          <input type="hidden" name="id" value={tournament.id} />
          <p className="small">Possible seulement si le tournoi ne contient plus aucune session.</p>
          <button type="submit" className="danger">
            Supprimer le tournoi
          </button>
        </form>
      </details>
    </>
  );
}
