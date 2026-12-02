import { redirect } from "next/navigation";
import { getUser, gitlabEnabled, passwordEnabled, safeNext } from "@/lib/auth";
import { passwordLogin } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; next?: string }>;
}) {
  const { erreur, next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const user = await getUser();
  if (user) redirect(next ?? (user.isAdmin ? "/admin" : "/"));
  const gitlab = gitlabEnabled();
  const password = passwordEnabled();
  const gitlabHref = `/api/auth/gitlab/login${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="narrow">
      <h1>Connexion</h1>
      <p className="muted">
        Connectez-vous avec votre compte entreprise pour vous inscrire aux sessions des tournois. Les
        classements restent consultables sans connexion.
      </p>
      {erreur && <p className="alert">{erreur}</p>}

      {gitlab && (
        <a className="button primary block" href={gitlabHref}>
          Se connecter avec GitLab
        </a>
      )}

      {password && (
        <form action={passwordLogin} className="card stack">
          <p className="muted small">{gitlab ? "ou " : ""}accès administrateur par mot de passe</p>
          {next && <input type="hidden" name="next" value={next} />}
          <label>
            Mot de passe
            <input type="password" name="password" required autoFocus={!gitlab} />
          </label>
          <button type="submit" className={gitlab ? "" : "primary"}>
            Se connecter
          </button>
        </form>
      )}

      {!gitlab && !password && (
        <p className="alert">
          Aucune méthode de connexion n&apos;est configurée. Renseignez GITLAB_URL / GITLAB_CLIENT_ID /
          GITLAB_CLIENT_SECRET ou ADMIN_PASSWORD.
        </p>
      )}
    </div>
  );
}
