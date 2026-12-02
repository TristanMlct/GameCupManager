import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { gitlabEnabled, safeNext } from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (!gitlabEnabled()) return NextResponse.redirect(new URL("/login", process.env.APP_URL));

  const state = randomBytes(24).toString("base64url");
  const url = new URL("/oauth/authorize", process.env.GITLAB_URL);
  url.searchParams.set("client_id", process.env.GITLAB_CLIENT_ID!);
  url.searchParams.set("redirect_uri", `${process.env.APP_URL}/api/auth/gitlab/callback`);
  url.searchParams.set("response_type", "code");
  // OpenID Connect : « profile » donne le nom et le nom d'utilisateur ; « email » n'est pas demandé.
  url.searchParams.set("scope", "openid profile");
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url);
  res.cookies.set("tm_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: 600,
  });
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (next) {
    res.cookies.set("tm_next", next, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_URL?.startsWith("https://") ?? false,
      path: "/",
      maxAge: 600,
    });
  }
  return res;
}
