import { db } from "@/lib/db";
import { SCORE_TYPE_LABELS } from "@/lib/format";
import { Flash, type FlashParams } from "@/components/Flash";
import { deleteGame, saveGame } from "../actions";

function ScoreTypeSelect({ value }: { value?: string }) {
  return (
    <select name="scoreType" defaultValue={value ?? "HIGHER_WINS"} aria-label="Type de score">
      {Object.entries(SCORE_TYPE_LABELS).map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </select>
  );
}

export default async function GamesPage({ searchParams }: { searchParams: FlashParams }) {
  const games = await db.game.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { rounds: true } } },
  });

  return (
    <>
      <h1>Catalogue de jeux</h1>
      <p className="muted">
        Les jeux sont réutilisables d&apos;une session à l&apos;autre. Le type de score indique comment
        départager les joueurs ; le lien de la plateforme (optionnel) est proposé par défaut aux joueurs, et
        chaque session peut le remplacer (salle, partie…). Le barème et le format (classement ou tableau)
        se règlent par jeu dans chaque session.
      </p>
      <Flash {...await searchParams} />

      <form action={saveGame} className="card inline-form">
        <label>
          Nom
          <input name="name" required placeholder="ex. Course de kart" />
        </label>
        <label>
          Type de score
          <ScoreTypeSelect />
        </label>
        <label>
          Unité <span className="muted">(optionnel)</span>
          <input name="unit" placeholder="pts, s, m…" size={6} />
        </label>
        <label className="grow">
          Description <span className="muted">(optionnel)</span>
          <input name="description" placeholder="Règles en une phrase" />
        </label>
        <label className="grow">
          Plateforme <span className="muted">(lien, optionnel)</span>
          <input name="externalUrl" type="url" placeholder="https://…" />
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
              <th>Type de score</th>
              <th>Unité</th>
              <th>Description</th>
              <th>Plateforme</th>
              <th className="num">Utilisé</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => {
              const f = `g-${g.id}`;
              return (
                <tr key={g.id}>
                  <td>
                    <form action={saveGame} id={f}>
                      <input type="hidden" name="id" value={g.id} />
                    </form>
                    <input form={f} name="name" defaultValue={g.name} required aria-label="Nom" />
                  </td>
                  <td>
                    <select form={f} name="scoreType" defaultValue={g.scoreType} aria-label="Type de score">
                      {Object.entries(SCORE_TYPE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input form={f} name="unit" defaultValue={g.unit ?? ""} size={6} aria-label="Unité" />
                  </td>
                  <td>
                    <input form={f} name="description" defaultValue={g.description ?? ""} aria-label="Description" />
                  </td>
                  <td>
                    <input form={f} name="externalUrl" type="url" defaultValue={g.externalUrl ?? ""} aria-label="Lien de la plateforme" placeholder="https://…" />
                  </td>
                  <td className="num">{g._count.rounds}×</td>
                  <td className="actions">
                    <button type="submit" form={f}>
                      Enregistrer
                    </button>
                    {g._count.rounds === 0 && (
                      <form action={deleteGame}>
                        <input type="hidden" name="id" value={g.id} />
                        <button type="submit" className="danger">
                          Supprimer
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {games.length === 0 && <p className="empty">Aucun jeu pour l&apos;instant.</p>}
    </>
  );
}
