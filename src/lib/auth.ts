import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";

/**
 * Authentification des administrateurs.
 * Les pages publiques (classements) ne demandent aucune connexion.
 *
 * - Via le GitLab interne (OAuth) : seuls les comptes listés dans ADMIN_USERNAMES.
 * - Via un mot de passe (ADMIN_PASSWORD) : pratique en développement ou en secours.
 */

const COOKIE = "tm_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 jours

export interface Admin {
  username: string;
  name: string;
}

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

export async function createSession(admin: Admin) {
  const token = await new SignJWT({ name: admin.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.username)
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

export async function getAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return { username: payload.sub, name: String(payload.name ?? payload.sub) };
  } catch {
    return null;
  }
}

/** À appeler en tête de chaque page et action d'administration. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/login");
  return admin;
}
