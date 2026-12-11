import { db } from "@/lib/db";
import { FORMAT_BADGES, SCORE_TYPE_LABELS, describeScoring, fmtNumber } from "@/lib/format";
import { Flash, type FlashParams } from "@/components/Flash";
import { GameIdentityFields, RoundFields, gameDefaults } from "@/components/GameFields";
import { ExternalLink } from "@/components/SessionStandings";
import { deleteGame, saveGame } from "../actions";

export default async function GamesPage({ searchParams }: { searchParams: FlashParams }) {
  const games = await db.game.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { rounds: true } } },
  });

  return (
    <>
      <h1>Catalogue de jeux</h1>
      <p className="muted">
        Un jeu se décrit une fois ici : comment départager les joueurs, et ses réglages par défaut (format,
        équipes, barème, lien). Quand on l&apos;ajoute à une session, ces réglages sont repris tels quels ; on peut
        les ajuster pour une session sans toucher au catalogue. Un jeu peut aussi être créé directement depuis une
        session.
      </p>
      <Flash {...await searchParams} />

      <details className="card" open={games.length === 0}>
        <summary>
          <strong>+ Nouveau jeu</strong>
        </summary>
        <form action={saveGame} className="inline-form" style={{ marginTop: "0.6rem" }}>
          <GameIdentityFields />
          <RoundFields linkLabel="Lien plateforme par défaut" />
          <button type="submit" className="primary">
            Ajouter au catalogue
          </button>
        </form>
      </details>

      {games.length === 0 ? (
        <p className="empty">Aucun jeu pour l&apos;instant.</p>
      ) : (
        <div className="card">
          {games.map((g) => (
            <details key={g.id} className="round-config" id={`jeu-${g.id}`}>
              <summary>
                <strong>{g.name}</strong>
                <span className="badge">{FORMAT_BADGES[g.defaultFormat]}</span>
                {g.defaultFormat === "BRACKET" && g.defaultTeamSize > 1 && (
                  <span className="badge">
                    {g.defaultTeamSize} contre {g.defaultTeamSize}
                  </span>
                )}
                {g.defaultCoefficient !== 1 && <span className="badge">×{fmtNumber(g.defaultCoefficient)}</span>}
                <span className="muted small grow">
                  {SCORE_TYPE_LABELS[g.scoreType]}
                  {g.unit && ` (${g.unit})`} · {describeScoring(g.defaultPointsTable)} · utilisé {g._count.rounds}×
                </span>
                <ExternalLink url={g.externalUrl} />
                <span className="small">⚙ Modifier</span>
              </summary>
              <form action={saveGame} className="inline-form">
                <input type="hidden" name="id" value={g.id} />
                <GameIdentityFields game={g} />
                <RoundFields round={gameDefaults(g)} linkLabel="Lien plateforme par défaut" />
                <button type="submit">Enregistrer</button>
              </form>
              <p className="muted small">
                Les réglages par défaut s&apos;appliquent aux prochains ajouts dans une session ; les sessions où le
                jeu est déjà présent gardent les leurs (sauf le lien, si la session n&apos;en définit pas).
              </p>
              {g._count.rounds === 0 && (
                <form action={deleteGame} style={{ marginTop: "0.6rem" }}>
                  <input type="hidden" name="id" value={g.id} />
                  <button type="submit" className="danger">
                    Supprimer
                  </button>
                </form>
              )}
            </details>
          ))}
        </div>
      )}
    </>
  );
}
