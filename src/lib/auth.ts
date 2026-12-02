import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";

/**
 * Authentification. Les pages publiques (classements) ne demandent aucune connexion.
 *
 * - Via le GitLab interne (OAuth) : tout compte de l'entreprise peut se connecter et s'inscrire
 *   aux sessions ; seuls les comptes listés dans ADMIN_USERNAMES administrent.
 * - Via un mot de passe (ADMIN_PASSWORD) : accès administrateur, pratique en développement ou en secours.
 */

const COOKIE = "tm_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 jours

export type Provider = "gitlab" | "password";

export interface User {
  username: string;
  name: string;
  provider: Provider;
  isAdmin: boolean;
}

export type Admin = User;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET doit faire au moins 32 caractères");
  return new TextEncoder().encode(s);
}

export const gitlabEnabled = () =>
  Boolean(process.env.GITLAB_URL && process.env.GITLAB_CLIENT_ID && process.env.GITLAB_CLIENT_SECRET);

export const passwordEnabled = () => Boolean(process.env.ADMIN_PASSWORD);

export function isAllowedAdmin(username: string): boolean {
  const allowed = (process.env.ADMIN_USERNAMES ?? "")
    .split(",")
    .map((u) => u.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(username.toLowerCase());
}

export async function createSession(user: { username: string; name: string; provider: Provider }) {
  const token = await new SignJWT({ name: user.name, provider: user.provider })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.username)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Utilisateur connecté (administrateur ou simple joueur), ou null. */
export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const provider = payload.provider;
    if (!payload.sub || (provider !== "gitlab" && provider !== "password")) return null;
    return {
      username: payload.sub,
      name: String(payload.name ?? payload.sub),
      provider,
      // Le droit d'administration est relu à chaque requête : retirer un nom de ADMIN_USERNAMES
      // le révoque immédiatement.
      isAdmin: provider === "password" || isAllowedAdmin(payload.sub),
    };
  } catch {
    return null;
  }
}

export async function getAdmin(): Promise<Admin | null> {
  const user = await getUser();
  return user?.isAdmin ? user : null;
}

/** À appeler en tête de chaque page et action d'administration. */
export async function requireAdmin(): Promise<Admin> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!user.isAdmin) redirect("/?erreur=" + encodeURIComponent("Accès réservé aux administrateurs."));
  return user;
}

/** Chemin interne sûr pour une redirection après connexion (jamais d'URL externe). */
export function safeNext(raw: string | null | undefined): string | null {
  return raw && /^\/(?![/\\])/.test(raw) ? raw : null;
}

/** Exige une connexion ; `next` = page où revenir ensuite. */
export async function requireUser(next: string): Promise<User> {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
