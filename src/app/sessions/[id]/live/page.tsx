import { notFound } from "next/navigation";
import { getSessionView } from "@/lib/standings";
import { getAdmin } from "@/lib/auth";
import { isSessionPublic } from "@/lib/visibility";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SessionStandingsTable } from "@/components/SessionStandings";

export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const view = Number.isInteger(id) ? await getSessionView(id) : null;
  if (!view || (!isSessionPublic(view.session) && !(await getAdmin()))) notFound();

  const played = view.rounds.filter((r) => r.ranked.length > 0);
  const last = played.at(-1);

  return (
    <div className="live">
      <AutoRefresh seconds={10} />
      <h1 className="live-title">{view.session.name}</h1>
      <p className="live-sub">
        {played.length} / {view.rounds.length} jeux joués
        {last && <> · dernier : {last.game.name}</>}
      </p>
      {view.session.status === "IN_PROGRESS" && view.rounds.some((r) => r.link) && (
        <div className="live-links">
          {view.rounds
            .filter((r) => r.link)
            .map((r) => (
              <span key={r.id}>
                {r.game.name} : <strong>{r.link!.replace(/^https?:\/\//, "").replace(/\/$/, "")}</strong>
              </span>
            ))}
        </div>
      )}
      <SessionStandingsTable view={view} big />
    </div>
  );
}
