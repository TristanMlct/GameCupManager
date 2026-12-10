import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionView } from "@/lib/standings";
import {
  FORMAT_BADGES,
  FORMAT_LABELS,
  SCORE_TYPE_LABELS,
  describeScoring,
  fmtInput,
  fmtNumber,
  toDateInput,
} from "@/lib/format";
import { MAX_BRACKET_PLAYERS, MIN_BRACKET_PLAYERS, isPlayed } from "@/lib/bracket";
import { StatusBadge } from "@/components/StatusBadge";
import { Flash, type FlashParams } from "@/components/Flash";
import { Bracket } from "@/components/Bracket";
import { Heats } from "@/components/Heats";
import { FINALS_PHASE, MAX_HEATS } from "@/lib/heats";
import { MAX_TEAM_SIZE, teamName, teamsOf } from "@/lib/teams";
import { ExternalLink, SessionStandingsTable } from "@/components/SessionStandings";
import {
  addRound,
  createBracket,
  deleteBracket,
  deleteFinals,
  generateFinals,
  generateHeats,
  saveHeatScores,
  setTeams,
  deleteRound,
  deleteSession,
  moveRound,
  saveMatch,
  saveResults,
  setSessionPlayers,
  setSessionStatus,
  updateRound,
  updateSession,
} from "../../actions";

/** Transitions de statut proposées ; la première est l'action principale. */
const TRANSITIONS = {
  DRAFT: [
    { status: "UPCOMING", label: "📣 Publier la session (à venir)" },
    { status: "IN_PROGRESS", label: "▶ Démarrer directement" },
  ],
  UPCOMING: [
    { status: "IN_PROGRESS", label: "▶ Démarrer la session" },
    { status: "DRAFT", label: "Repasser en brouillon" },
  ],
  IN_PROGRESS: [{ status: "FINISHED", label: "🏁 Terminer la session (compte au classement)" }],
  FINISHED: [{ status: "IN_PROGRESS", label: "↩ Rouvrir la session" }],
} as const;

type RoundConfig = {
  coefficient: number;
  teamSize: number;
  format: keyof typeof FORMAT_LABELS;
  pointsTable: number[];
  externalUrl: string | null;
};

/** Réglages d'un jeu dans une session : identiques à la création et à la modification. */
function RoundFields({ round, gameLink }: { round?: RoundConfig; gameLink?: string | null }) {
  return (
    <>
      <label>
        Format
        <select name="format" defaultValue={round?.format ?? "RANKING"}>
          {Object.entries(FORMAT_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Joueurs par équipe <span className="muted">(tableau)</span>
        <select name="teamSize" defaultValue={round?.teamSize ?? 1}>
          {Array.from({ length: MAX_TEAM_SIZE }, (_, k) => k + 1).map((k) => (
            <option key={k} value={k}>
              {k === 1 ? "Individuel" : `${k} contre ${k}`}
            </option>
          ))}
        </select>
      </label>
      <label>
        Coefficient
        <input name="coefficient" defaultValue={round ? fmtInput(round.coefficient) : "1"} size={4} className="coef" />
      </label>
      <label className="grow">
        Barème par place <span className="muted">(optionnel)</span>
        <input
          name="pointsTable"
          defaultValue={round?.pointsTable.join(", ") ?? ""}
          placeholder="ex. 10, 7, 5, 3, 1 — vide : joueurs classés − rang + 1"
        />
      </label>
      <label className="grow">
        Lien plateforme <span className="muted">(optionnel)</span>
        <input
          name="externalUrl"
          type="url"
          defaultValue={round?.externalUrl ?? ""}
          placeholder={gameLink ?? "https://… (salle, partie, tableau externe)"}
        />
      </label>
    </>
  );
}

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
  const transitions = TRANSITIONS[session.status];
  const tournaments = await db.tournament.findMany({ orderBy: { startDate: "desc" } });
  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");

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
          {transitions.map((t, i) => (
            <form key={t.status} action={setSessionStatus}>
              <input type="hidden" name="id" value={session.id} />
              <input type="hidden" name="status" value={t.status} />
              <button type="submit" className={i === 0 ? "primary" : ""}>
                {t.label}
              </button>
            </form>
          ))}
        </div>
      </div>
      {session.tournament && (
        <p className="muted small">
          Tournoi : <Link href={`/admin/tournaments/${session.tournament.id}`}>{session.tournament.name}</Link>
          {session.tournament.status === "DRAFT" && " (brouillon : la session reste invisible tant que le tournoi n'est pas publié)"}
        </p>
      )}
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
          <label>
            Tournoi
            <select name="tournamentId" defaultValue={session.tournamentId ?? ""}>
              <option value="">Aucun (session libre)</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Enregistrer</button>
        </form>
      </section>

      {/* ---------------- Joueurs ---------------- */}
      <section className="card" id="joueurs">
        <h2>Participants ({registered.size})</h2>
        {session.tournament && (
          <p className="muted small">
            Par défaut, tous les inscrits au tournoi participent. Un joueur sans aucun score dans la session est
            considéré absent : non classé, 0 point au tournoi. Avant de tirer un tableau ou des poules, décochez les
            absents du jour pour ne pas les y placer.{" "}
            <Link href={`/admin/tournaments/${session.tournament.id}#inscrits`}>Gérer les inscrits du tournoi</Link>
          </p>
        )}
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
              <button type="submit">Mettre à jour les participants</button>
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
        <p className="muted small">
          Chaque jeu a sa page publique, avec son adresse à partager (dans ⚙ Configurer). Jeu en ligne (Petit Bac,
          skribbl, GeoGuessr, blind test…) : renseignez son « Lien plateforme » (la salle du jour) ; sa page affiche
          alors un bouton « Rejoindre ». La page de la session, celle du tournoi et le lien <code>/jouer</code>
          listent les jeux du jour.
        </p>
        {view.rounds.map((r, i) => (
          <details key={r.id} className="round-config" id={`jeu-${r.id}`}>
            <summary>
              <strong>
                {r.position}. {r.game.name}
              </strong>
              <span className="badge">{FORMAT_BADGES[r.format]}</span>
              {r.format === "BRACKET" && r.teamSize > 1 && (
                <span className="badge">
                  {r.teamSize} contre {r.teamSize}
                </span>
              )}
              {r.coefficient !== 1 && <span className="badge">×{fmtNumber(r.coefficient)}</span>}
              <span className="muted small grow">{describeScoring(r.pointsTable)}</span>
              <ExternalLink url={r.link} />
              <span className="small">⚙ Configurer</span>
            </summary>
            <form action={updateRound} className="inline-form">
              <input type="hidden" name="id" value={r.id} />
              <RoundFields round={r} gameLink={r.game.externalUrl} />
              <button type="submit">Enregistrer</button>
            </form>
            <p className="small">
              Page du jeu à partager : <span className="share-link">{appUrl}/jeux/{r.id}</span>{" "}
              <Link href={`/jeux/${r.id}`}>Ouvrir</Link>
            </p>
            <div className="actions" style={{ justifyContent: "flex-start", marginTop: "0.6rem" }}>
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
                  Retirer de la session
                </button>
              </form>
            </div>
          </details>
        ))}
        {games.length === 0 ? (
          <p className="muted">
            Le catalogue est vide. <Link href="/admin/games">Créer des jeux</Link>
          </p>
        ) : (
          <form action={addRound} className="inline-form card-sub">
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
            <RoundFields />
            <button type="submit" className="primary">
              Ajouter
            </button>
          </form>
        )}
      </section>

      {/* ---------------- Scores ---------------- */}
      <h2>Saisie des scores et tableaux</h2>
      {registeredPlayers.length === 0 || view.rounds.length === 0 ? (
        <p className="empty">Inscrivez des joueurs et ajoutez des jeux pour saisir les scores.</p>
      ) : (
        <>
          <p className="muted small">
            Laisser vide si le joueur n&apos;a pas joué (sans aucun score dans la session, il est absent). Les temps peuvent être saisis en secondes (83,4) ou en
            minutes:secondes (1:23,4).
          </p>
          <div className="grid">
            {view.rounds.map((r) => {
              if (r.format === "BRACKET") {
                const started = r.matches.some(isPlayed);
                const n = registeredPlayers.length;
                const size = r.teamSize;
                const entrants = size > 1 ? Math.floor(n / size) : n;
                const canGenerate = entrants >= MIN_BRACKET_PLAYERS && entrants <= MAX_BRACKET_PLAYERS;
                const teams = teamsOf(r.teamMembers);
                const generate = (label: string, confirm: boolean) => (
                  <form action={createBracket} className="inline-form">
                    <input type="hidden" name="roundId" value={r.id} />
                    <label>
                      Têtes de série
                      <select name="seeding" defaultValue="random">
                        <option value="random">Tirage au sort</option>
                        <option value="registration">Ordre d&apos;inscription</option>
                      </select>
                    </label>
                    {confirm && (
                      <label className="checkbox">
                        <input type="checkbox" name="confirm" value="yes" /> Confirmer l&apos;effacement des scores
                      </label>
                    )}
                    <button type="submit" className={r.matches.length ? "danger" : "primary"} disabled={!canGenerate}>
                      {label}
                    </button>
                  </form>
                );
                return (
                  <div key={r.id} className="card span-all" id={`manche-${r.id}`}>
                    <h3>
                      {r.position}. {r.game.name}
                      <span className="badge">Tableau</span>
                      {size > 1 && (
                        <span className="badge">
                          {size} contre {size}
                        </span>
                      )}
                      {r.coefficient !== 1 && <span className="badge">×{fmtNumber(r.coefficient)}</span>}
                    </h3>
                    <p className="muted small">
                      Saisissez le score des deux joueurs : le plus grand gagne et avance automatiquement (deux champs
                      vides effacent le résultat). Classement : vainqueur 1er, finaliste 2e, perdants des demi-finales
                      ex æquo 3es, etc. {r.link && <ExternalLink url={r.link} />}
                      {size > 1 &&
                        ` En équipes : les équipes de ${size} sont tirées avec le tableau (s'il reste des joueurs, ils
                        complètent les premières équipes, qui tournent) ; chaque joueur prend la place de son équipe.`}
                    </p>
                    {!canGenerate && (
                      <p className="alert">
                        {size > 1
                          ? `Un tableau en équipes de ${size} demande entre ${MIN_BRACKET_PLAYERS * size} et ${MAX_BRACKET_PLAYERS * size} joueurs inscrits`
                          : `Un tableau demande entre ${MIN_BRACKET_PLAYERS} et ${MAX_BRACKET_PLAYERS} joueurs inscrits`}{" "}
                        ({n} actuellement).
                      </p>
                    )}
                    {r.matches.length === 0 ? (
                      generate(
                        size > 1
                          ? `Tirer les équipes et le tableau (${n} joueurs → ${entrants} équipes)`
                          : `Générer le tableau (${n} joueurs)`,
                        false,
                      )
                    ) : (
                      <>
                        <Bracket matches={r.matches} players={r.bracketPlayers} editable={{ roundId: r.id, action: saveMatch }} />
                        {teams.length > 0 && !started && (
                          <details className="card-sub">
                            <summary>Modifier les équipes ({teams.length})</summary>
                            <form action={setTeams} className="stack">
                              <input type="hidden" name="roundId" value={r.id} />
                              <div className="checkbox-grid">
                                {teams.flatMap((team, t) =>
                                  team.map((playerId) => (
                                    <label key={playerId}>
                                      {view.players.get(playerId)?.name}
                                      <select name={`team_${playerId}`} defaultValue={t}>
                                        {teams.map((other, k) => (
                                          <option key={k} value={k}>
                                            Équipe {k + 1} ({teamName(other, view.players)})
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                  )),
                                )}
                              </div>
                              <div className="row">
                                <button type="submit">Enregistrer les équipes</button>
                                <span className="muted small">
                                  Possible tant qu&apos;aucun match n&apos;est joué. L&apos;équipe 1 reste tête de série n° 1, etc.
                                </span>
                              </div>
                            </form>
                          </details>
                        )}
                        <details className="danger-zone">
                          <summary>Régénérer ou supprimer le tableau</summary>
                          {generate("Régénérer le tableau", started)}
                          <form action={deleteBracket} style={{ marginTop: "0.6rem" }}>
                            <input type="hidden" name="roundId" value={r.id} />
                            <button type="submit" className="danger">
                              Supprimer le tableau
                            </button>
                          </form>
                        </details>
                      </>
                    )}
                  </div>
                );
              }
              if (r.format === "HEATS") {
                const n = registeredPlayers.length;
                const heatCount = Math.max(0, ...r.heatEntries.filter((e) => e.phase !== FINALS_PHASE).map((e) => e.group + 1));
                const hasFinals = r.heatEntries.some((e) => e.phase === FINALS_PHASE);
                const scored = r.heatEntries.some((e) => e.value !== null);
                const counts = (max: number) =>
                  Array.from({ length: Math.max(1, Math.min(MAX_HEATS, max)) }, (_, k) => k + 1);
                const generate = (label: string, confirm: boolean) => (
                  <form action={generateHeats} className="inline-form">
                    <input type="hidden" name="roundId" value={r.id} />
                    <label>
                      Nombre de poules
                      <select name="count" defaultValue={Math.min(2, n) || 1}>
                        {counts(n).map((k) => (
                          <option key={k} value={k}>
                            {k} poule{k > 1 ? "s" : ""} ({Math.ceil(n / k)} joueurs max.)
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Répartition
                      <select name="seeding" defaultValue="random">
                        <option value="random">Tirage au sort</option>
                        <option value="registration">Ordre d&apos;inscription</option>
                      </select>
                    </label>
                    {confirm && (
                      <label className="checkbox">
                        <input type="checkbox" name="confirm" value="yes" /> Confirmer l&apos;effacement des scores
                      </label>
                    )}
                    <button type="submit" className={r.heatEntries.length ? "danger" : "primary"} disabled={n < 1}>
                      {label}
                    </button>
                  </form>
                );
                return (
                  <div key={r.id} className="card span-all" id={`manche-${r.id}`}>
                    <h3>
                      {r.position}. {r.game.name}
                      <span className="badge">Poules + finales</span>
                      {r.coefficient !== 1 && <span className="badge">×{fmtNumber(r.coefficient)}</span>}
                    </h3>
                    <p className="muted small">
                      1. Répartir les joueurs en poules, saisir le score de chaque poule ({SCORE_TYPE_LABELS[r.game.scoreType].toLowerCase()}
                      {r.game.unit && `, en ${r.game.unit}`}) — un joueur laissé vide est considéré absent. 2. Lancer les
                      finales : les meilleurs de chaque poule jouent la finale principale, les suivants la finale des
                      perdants (ou B, C… avec plus de finales). 3. Saisir les scores des finales. Classement : finale
                      principale d&apos;abord, puis les suivantes. {r.link && <ExternalLink url={r.link} />}
                    </p>
                    {r.heatEntries.length === 0 ? (
                      generate(`Répartir en poules (${n} joueurs)`, false)
                    ) : (
                      <>
                        <Heats
                          entries={r.heatEntries}
                          players={view.players}
                          scoreType={r.game.scoreType}
                          unit={r.game.unit}
                          editable={{ roundId: r.id, action: saveHeatScores }}
                        />
                        {!hasFinals && (
                          <form action={generateFinals} className="inline-form card-sub">
                            <input type="hidden" name="roundId" value={r.id} />
                            <label>
                              Nombre de finales
                              <select name="count" defaultValue={Math.max(1, heatCount)}>
                                {counts(Math.floor(n / 2)).map((k) => (
                                  <option key={k} value={k}>
                                    {k === 1 ? "1 finale (tout le monde)" : k === 2 ? "2 : finale + finale des perdants" : `${k} finales`}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button type="submit" className="primary" disabled={!scored}>
                              🏁 Lancer les finales
                            </button>
                            {!scored && <span className="muted small">Saisissez d&apos;abord les scores des poules.</span>}
                          </form>
                        )}
                        <details className="danger-zone">
                          <summary>{hasFinals ? "Supprimer les finales ou refaire les poules" : "Refaire les poules"}</summary>
                          {hasFinals && (
                            <form action={deleteFinals}>
                              <p className="small">Supprime les finales et leurs scores ; les poules redeviennent modifiables.</p>
                              <input type="hidden" name="roundId" value={r.id} />
                              <button type="submit" className="danger">
                                Supprimer les finales
                              </button>
                            </form>
                          )}
                          {generate("Refaire les poules (efface tout)", scored)}
                        </details>
                      </>
                    )}
                  </div>
                );
              }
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
