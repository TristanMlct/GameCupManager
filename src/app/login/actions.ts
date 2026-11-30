"use server";

import { timingSafeEqual, createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { createSession, destroySession, passwordEnabled } from "@/lib/auth";

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function passwordLogin(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const expected = process.env.ADMIN_PASSWORD ?? "";
  if (!passwordEnabled() || !timingSafeEqual(digest(password), digest(expected))) {
    redirect("/login?erreur=" + encodeURIComponent("Mot de passe incorrect."));
  }
  await createSession({ username: "admin", name: "Administrateur" });
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
