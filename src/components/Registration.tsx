import Link from "next/link";
import { registerToSession, unregisterFromSession } from "@/app/tournois/actions";

export interface RegistrationContext {
  loggedIn: boolean;
  /** Joueur lié au compte GitLab (null pour un accès par mot de passe) */
  hasPlayer: boolean;
}

/** Bouton d'inscription / désinscription à une session, selon l'état de l'utilisateur. */
export function RegisterButton({
  sessionId,
  status,
  registered,
  ctx,
  returnTo,
}: {
  sessionId: number;
  status: string;
  registered: boolean;
  ctx: RegistrationContext;
  returnTo: string;
}) {
  if (status !== "OPEN") {
    return registered ? <span className="registered">✓ Inscrit</span> : null;
  }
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
      <form action={registered ? unregisterFromSession : registerToSession}>
        <input type="hidden" name="sessionId" value={sessionId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <button type="submit" className={registered ? "" : "primary"}>
          {registered ? "Se désinscrire" : "S'inscrire"}
        </button>
      </form>
    </div>
  );
}
