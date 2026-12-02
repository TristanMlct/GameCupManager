import { NextResponse, type NextRequest } from "next/server";
import { createSession, gitlabEnabled, isAllowedAdmin, safeNext } from "@/lib/auth";
import { ensurePlayerForGitlabUser } from "@/lib/players";

function fail(reason: string) {
  const url = new URL("/login", process.env.APP_URL);
  url.searchParams.set("erreur", reason);
  const res = NextResponse.redirect(url);
  res.cookies.delete("tm_oauth_state");
  res.cookies.delete("tm_next");
  return res;
}

export async function GET(req: NextRequest) {
  if (!gitlabEnabled()) return fail("La connexion GitLab n'est pas configurée.");

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("tm_oauth_state")?.value) {
    return fail("Échec de la connexion GitLab (état invalide), veuillez réessayer.");
  }

  const tokenRes = await fetch(new URL("/oauth/token", process.env.GITLAB_URL), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GITLAB_CLIENT_ID!,
      client_secret: process.env.GITLAB_CLIENT_SECRET!,
      code,
      grant_type: "authorization_code",
      redirect_uri: `${process.env.APP_URL}/api/auth/gitlab/callback`,
    }),
  });
  if (!tokenRes.ok) return fail("GitLab a refusé l'échange du code d'autorisation.");
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  // Endpoint OpenID Connect (scopes « openid profile » suffisent, pas besoin de read_user).
  const userRes = await fetch(new URL("/oauth/userinfo", process.env.GITLAB_URL), {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!userRes.ok) return fail("Impossible de récupérer le profil GitLab.");
  const info = (await userRes.json()) as { preferred_username?: string; nickname?: string; name?: string };
  const username = info.preferred_username ?? info.nickname;
  if (!username) return fail("GitLab n'a pas fourni le nom d'utilisateur (scope « profile » requis).");
  const user = { username, name: info.name ?? username };

  // Tout compte de l'entreprise peut se connecter ; il devient joueur (inscription aux sessions).
  await ensurePlayerForGitlabUser(user.username, user.name);
  await createSession({ username: user.username, name: user.name, provider: "gitlab" });

  const next = safeNext(req.cookies.get("tm_next")?.value) ?? (isAllowedAdmin(user.username) ? "/admin" : "/");
  const res = NextResponse.redirect(new URL(next, process.env.APP_URL));
  res.cookies.delete("tm_oauth_state");
  res.cookies.delete("tm_next");
  return res;
}
