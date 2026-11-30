import { redirect } from "next/navigation";
import { getAdmin, gitlabEnabled, passwordEnabled } from "@/lib/auth";
import { passwordLogin } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  if (await getAdmin()) redirect("/admin");
  const { erreur } = await searchParams;
  const gitlab = gitlabEnabled();
  const password = passwordEnabled();

  return (
    <div className="narrow">
      <h1>Connexion administrateur</h1>
      <p className="muted">Les classements sont publics ; la connexion sert uniquement à gérer les tournois.</p>
      {erreur && <p className="alert">{erreur}</p>}

      {gitlab && (
        <a className="button primary block" href="/api/auth/gitlab/login">
          Se connecter avec GitLab
        </a>
      )}

      {password && (
        <form action={passwordLogin} className="card stack">
          {gitlab && <p className="muted small">ou avec le mot de passe administrateur</p>}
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
