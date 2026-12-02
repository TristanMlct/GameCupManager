import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <nav className="subnav">
        <Link href="/admin">Tableau de bord</Link>
        <Link href="/admin/tournaments">Tournois</Link>
        <Link href="/admin/sessions">Sessions</Link>
        <Link href="/admin/players">Joueurs</Link>
        <Link href="/admin/games">Catalogue de jeux</Link>
      </nav>
      {children}
    </>
  );
}
