import Link from "next/link";
import { registerToTournament, unregisterFromTournament } from "@/app/tournois/actions";

export interface RegistrationContext {
  loggedIn: boolean;
  /** Joueur lié au compte GitLab (null pour un accès par mot de passe) */
  hasPlayer: boolean;
}

/** Inscription / désinscription au tournoi, selon l'état de l'utilisateur. */
export function TournamentRegistration({
  tournamentId,
  registered,
  open,
  ctx,
  returnTo,
}: {
  tournamentId: number;
  registered: boolean;
  /** Inscriptions possibles (tournoi publié et pas terminé) */
  open: boolean;
  ctx: RegistrationContext;
  returnTo: string;
}) {
  if (!open) return registered ? <span className="registered">✓ Inscrit</span> : null;

  if (!ctx.loggedIn) {
    return (
      <Link className="button primary" href={`/login?next=${encodeURIComponent(returnTo)}`}>
        Se connecter pour s&apos;inscrire
      </Link>
    );
  }
  if (!ctx.hasPlayer) return <span className="muted small">Inscription réservée aux comptes GitLab</span>;

  return (
    <div className="row">
      {registered && <span className="registered">✓ Inscrit</span>}
      <form action={registered ? unregisterFromTournament : registerToTournament}>
        <input type="hidden" name="tournamentId" value={tournamentId} />
        <button type="submit" className={registered ? "" : "primary"}>
          {registered ? "Se désinscrire" : "S'inscrire au tournoi"}
        </button>
      </form>
    </div>
  );
}
