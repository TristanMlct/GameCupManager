import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/Flash";
import { deletePlayer, savePlayer } from "../actions";

export default async function PlayersPage({ searchParams }: { searchParams: FlashParams }) {
  const players = await db.player.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { sessions: true } } },
  });

  return (
    <>
      <h1>Joueurs</h1>
      <p className="muted">
        Les comptes GitLab deviennent des joueurs à leur première connexion et s&apos;inscrivent eux-mêmes aux
        sessions. Créez ici les joueurs sans compte.
      </p>
      <Flash {...await searchParams} />

      <form action={savePlayer} className="card inline-form">
        <label>
          Nom
          <input name="name" required placeholder="Prénom Nom" />
        </label>
        <label>
          Équipe / service <span className="muted">(optionnel)</span>
          <input name="team" placeholder="ex. R&D" />
        </label>
        <button type="submit" className="primary">
          Ajouter
        </button>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Équipe</th>
              <th>Compte</th>
              <th className="num">Sessions</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <td colSpan={2}>
                  <form action={savePlayer} id={`p-${p.id}`} className="row">
                    <input type="hidden" name="id" value={p.id} />
                    <input name="name" defaultValue={p.name} required aria-label="Nom" />
                    <input name="team" defaultValue={p.team ?? ""} aria-label="Équipe" placeholder="—" />
                  </form>
                </td>
                <td className="muted small">{p.gitlabUsername ? `GitLab : ${p.gitlabUsername}` : "—"}</td>
                <td className="num">{p._count.sessions}</td>
                <td className="actions">
                  <button type="submit" form={`p-${p.id}`}>
                    Enregistrer
                  </button>
                  {p._count.sessions === 0 && (
                    <form action={deletePlayer}>
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className="danger">
                        Supprimer
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {players.length === 0 && <p className="empty">Aucun joueur pour l&apos;instant.</p>}
    </>
  );
}
