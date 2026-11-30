import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionView } from "@/lib/standings";
import { SCORE_TYPE_LABELS, fmtInput, fmtNumber, toDateInput } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import { SessionStandingsTable } from "@/components/SessionStandings";
import {
  addRound,
  deleteRound,
  deleteSession,
  moveRound,
  saveResults,
  setSessionPlayers,
  setSessionStatus,
  updateRound,
  updateSession,
} from "../../actions";

const NEXT_STATUS = {
  DRAFT: { status: "IN_PROGRESS", label: "▶ Démarrer la session (la rendre publique)" },
  IN_PROGRESS: { status: "FINISHED", label: "🏁 Terminer la session (compte au général)" },
  FINISHED: { status: "IN_PROGRESS", label: "↩ Rouvrir la session" },
} as const;

const PLACEHOLDER = { HIGHER_WINS: "score", LOWER_WINS: "ex. 1:23,4", RANK: "place" } as const;

export default async function AdminSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: FlashParams;
}) {
  const id = Number((await params).id);
  const view = Number.isInteger(id) ? await getSessionView(id) : null;
  if (!view) notFound();
  const { session } = view;
  const [allPlayers, games] = await Promise.all([
    db.player.findMany({ orderBy: { name: "asc" } }),
    db.game.findMany({ orderBy: { name: "asc" } }),
  ]);
  const registered = new Set(session.players.map((p) => p.playerId));
  const registeredPlayers = allPlayers.filter((p) => registered.has(p.id));
  const next = NEXT_STATUS[session.status];

  return (
    <>
      <div className="row-between wrap">
        <h1>
          {session.name} <StatusBadge status={session.status} />
        </h1>
        <div className="actions">
          {session.status !== "DRAFT" && (
            <>
              <Link className="button" href={`/sessions/${session.id}`}>
                Page publique
              </Link>
              <Link className="button" href={`/sessions/${session.id}/live`}>
                📺 Écran live
              </Link>
            </>
          )}
          <form action={setSessionStatus}>
            <input type="hidden" name="id" value={session.id} />
            <input type="hidden" name="status" value={next.status} />
            <button type="submit" className="primary">
              {next.label}
            </button>
          </form>
        </div>
      </div>
      <Flash {...await searchParams} />

      {/* ---------------- Informations ---------------- */}
      <section className="card">
        <h2>Informations</h2>
        <form action={updateSession} className="inline-form">
          <input type="hidden" name="id" value={session.id} />
          <label className="grow">
            Nom
            <input name="name" defaultValue={session.name} required />
          </label>
          <label>
            Date
            <input type="date" name="date" defaultValue={toDateInput(session.date)} required />
          </label>
          <button type="submit">Enregistrer</button>
        </form>
      </section>

      {/* ---------------- Joueurs ---------------- */}
      <section className="card" id="joueurs">
        <h2>Joueurs inscrits ({registered.size})</h2>
        {allPlayers.length === 0 ? (
          <p className="muted">
            Aucun joueur. <Link href="/admin/players">Créer des joueurs</Link>
          </p>
        ) : (
          <form action={setSessionPlayers} className="stack">
            <input type="hidden" name="id" value={session.id} />
            <div className="checkbox-grid">
              {allPlayers.map((p) => (
                <label key={p.id} className="checkbox">
                  <input type="checkbox" name="playerIds" value={p.id} defaultChecked={registered.has(p.id)} />
                  <span>
                    {p.name}
                    {p.team && <span className="muted small"> · {p.team}</span>}
                  </span>
                </label>
              ))}
            </div>
            <div className="row">
              <button type="submit">Mettre à jour les inscrits</button>
              <span className="muted small">
                Retirer un joueur efface ses scores dans cette session. <Link href="/admin/players">Gérer les joueurs</Link>
              </span>
            </div>
          </form>
        )}
      </section>

      {/* ---------------- Jeux ---------------- */}
      <section className="card" id="jeux">
        <h2>Jeux de la session ({view.rounds.length})</h2>
        {view.rounds.length > 0 && (
          <table>
            <thead>
              <tr>
                <th className="num">#</th>
                <th>Jeu</th>
                <th>Type</th>
                <th>Coefficient</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {view.rounds.map((r, i) => (
                <tr key={r.id}>
                  <td className="num">{r.position}</td>
                  <td>
                    <a href={`#manche-${r.id}`}>{r.game.name}</a>
                  </td>
                  <td className="muted small">{SCORE_TYPE_LABELS[r.game.scoreType]}</td>
                  <td>
                    <form action={updateRound} className="row nowrap">
                      <input type="hidden" name="id" value={r.id} />
                      <input name="coefficient" defaultValue={fmtInput(r.coefficient)} className="coef" aria-label="Coefficient" />
                      <button type="submit">OK</button>
                    </form>
                  </td>
                  <td className="actions">
                    <form action={moveRound}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="dir" value="up" />
                      <button type="submit" disabled={i === 0} aria-label="Monter">
                        ↑
                      </button>
                    </form>
                    <form action={moveRound}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="dir" value="down" />
                      <button type="submit" disabled={i === view.rounds.length - 1} aria-label="Descendre">
                        ↓
                      </button>
                    </form>
                    <form action={deleteRound}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" className="danger">
                        Retirer
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {games.length === 0 ? (
          <p className="muted">
            Le catalogue est vide. <Link href="/admin/games">Créer des jeux</Link>
          </p>
        ) : (
          <form action={addRound} className="inline-form">
            <input type="hidden" name="sessionId" value={session.id} />
            <label className="grow">
              Ajouter un jeu
              <select name="gameId" required>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Coefficient
              <input name="coefficient" defaultValue="1" size={4} />
            </label>
            <button type="submit">Ajouter</button>
          </form>
        )}
      </section>

      {/* ---------------- Scores ---------------- */}
      <h2>Saisie des scores</h2>
      {registeredPlayers.length === 0 || view.rounds.length === 0 ? (
        <p className="empty">Inscrivez des joueurs et ajoutez des jeux pour saisir les scores.</p>
      ) : (
        <>
          <p className="muted small">
            Laisser vide si le joueur n&apos;a pas joué. Les temps peuvent être saisis en secondes (83,4) ou en
            minutes:secondes (1:23,4).
          </p>
          <div className="grid">
            {view.rounds.map((r) => {
              const values = new Map(r.results.map((res) => [res.playerId, res.value]));
              const ranks = new Map(r.ranked.map((x) => [x.playerId, x]));
              return (
                <form key={r.id} action={saveResults} className="card score-card" id={`manche-${r.id}`}>
                  <input type="hidden" name="roundId" value={r.id} />
                  <h3>
                    {r.position}. {r.game.name}
                    {r.coefficient !== 1 && <span className="badge">×{fmtNumber(r.coefficient)}</span>}
                  </h3>
                  <p className="muted small">
                    {SCORE_TYPE_LABELS[r.game.scoreType]}
                    {r.game.unit && ` · ${r.game.unit}`}
                  </p>
                  <table className="compact">
                    <tbody>
                      {registeredPlayers.map((p) => {
                        const rk = ranks.get(p.id);
                        return (
                          <tr key={p.id}>
                            <td>
                              <label htmlFor={`s-${r.id}-${p.id}`}>{p.name}</label>
                            </td>
                            <td>
                              <input
                                id={`s-${r.id}-${p.id}`}
                                name={`score_${p.id}`}
                                defaultValue={values.has(p.id) ? fmtInput(values.get(p.id)!) : ""}
                                placeholder={PLACEHOLDER[r.game.scoreType]}
                                inputMode="decimal"
                                autoComplete="off"
                                size={8}
                              />
                            </td>
                            <td className="num muted small">
                              {rk && `${rk.rank}e · ${fmtNumber(rk.points * r.coefficient)} pts`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <button type="submit" className="primary">
                    Enregistrer les scores
                  </button>
                </form>
              );
            })}
          </div>
        </>
      )}

      {/* ---------------- Aperçu ---------------- */}
      <h2>Aperçu du classement</h2>
      <SessionStandingsTable view={view} />

      <details className="danger-zone">
        <summary>Zone dangereuse</summary>
        <form action={deleteSession}>
          <input type="hidden" name="id" value={session.id} />
          <p className="small">Supprime la session, ses jeux et tous ses scores. Action irréversible.</p>
          <button type="submit" className="danger">
            Supprimer définitivement la session
          </button>
        </form>
      </details>
    </>
  );
}
