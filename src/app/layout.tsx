import type { Metadata } from "next";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { logout } from "./login/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tournoi mini-jeux",
  description: "Sessions de mini-jeux et classements",
};

// Toutes les pages lisent la base : pas de pré-rendu au build.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <html lang="fr">
      <body>
        <header className="topbar">
          <div className="container topbar-inner">
            <Link href="/" className="brand">
              🏆 Tournoi mini-jeux
            </Link>
            <nav>
              <Link href="/">Classement général</Link>
              <Link href="/tournois">Tournois</Link>
              <Link href="/sessions">Sessions</Link>
              {user ? (
                <>
                  {user.isAdmin && <Link href="/admin">Administration</Link>}
                  <form action={logout}>
                    <button type="submit" className="link" title={`Connecté : ${user.name}`}>
                      Déconnexion ({user.name})
                    </button>
                  </form>
                </>
              ) : (
                <Link href="/login">Connexion</Link>
              )}
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
