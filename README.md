# 🏆 Tournoi mini-jeux

Plateforme interne pour organiser des tournois de mini-jeux : sessions avec plusieurs joueurs,
plusieurs jeux par session, classement par session et classement général.

Les jeux se déroulent **en dehors** de la plateforme (babyfoot, quiz, kart…) : un administrateur
saisit les scores, la plateforme calcule et affiche les classements.

## Fonctionnalités (V1)

- **Public** (sans connexion) : classement général, liste des sessions, classement détaillé
  d'une session, **écran live** à projeter (rafraîchi toutes les 10 s).
- **Administration** (connexion GitLab ou mot de passe) :
  - catalogue de jeux réutilisables, avec leur type de score ;
  - gestion des joueurs (nom, équipe/service) ;
  - sessions : inscriptions, jeux (ordre, coefficient), saisie des scores, statut
    *Brouillon → En cours → Terminée*.

## Règles de classement

| Niveau | Calcul |
|---|---|
| **Jeu (manche)** | Les scores sont triés selon le type du jeu : *le plus grand gagne*, *le plus petit gagne* (temps…) ou *place saisie directement*. Points = nombre de joueurs classés − rang + 1 (1er sur 10 → 10 pts, 10e → 1 pt), × coefficient du jeu. Un joueur sans score marque 0. |
| **Session** | Somme des points des jeux. La place finale rapporte des points au général : **25, 18, 15, 12, 10, 8, 6, 4, 2, 1**, puis 1 point de participation. |
| **Général** | Somme des **3 meilleures sessions terminées** de chaque joueur. |

- **Ex æquo** : même rang et mêmes points ; le rang suivant est sauté (1, 1, 3).
- **Départage au général** : meilleure session, puis 2e meilleure, etc., puis nombre de sessions jouées.
- Seules les sessions **terminées** comptent au général ; une session en cours affiche des points « provisoires ».

Le barème et le nombre de sessions retenues se règlent dans `src/lib/config.ts`
(`BEST_SESSIONS_COUNT` est aussi réglable par variable d'environnement). Toute la logique de
calcul est dans `src/lib/ranking.ts`, testée dans `src/lib/ranking.test.ts`.

## Stack

Next.js 16 (App Router, Server Actions) · TypeScript · Prisma 6 · PostgreSQL 16 · Vitest.
Pas de framework CSS ; l'interface fonctionne sans JavaScript côté client (hormis le rafraîchissement de l'écran live).

## Développement local

Prérequis : Node 22 et Docker (pour PostgreSQL).

```bash
cp .env.example .env          # mettre ADMIN_PASSWORD=admin (le reste convient en local)
docker compose up -d db       # PostgreSQL sur localhost:5432
npm install
npm run db:migrate            # crée les tables
npm run db:seed               # (optionnel) données de démo — VIDE la base
npm run dev                   # http://localhost:3000
```

Commandes utiles : `npm test`, `npm run typecheck`, `npm run build`.

## Connexion administrateur

Les classements sont publics. L'administration demande une connexion, au choix :

### Via le GitLab interne (recommandé)

1. Dans GitLab : *Admin Area → Applications* (application d'instance) ou
   *Préférences → Applications* (application personnelle) → nouvelle application :
   - **Redirect URI** : `https://<url-de-l-app>/api/auth/gitlab/callback`
   - **Confidential** : oui · **Scope** : `read_user`
2. Renseigner `GITLAB_URL`, `GITLAB_CLIENT_ID`, `GITLAB_CLIENT_SECRET`, `APP_URL`.
3. Lister les administrateurs dans `ADMIN_USERNAMES` (noms d'utilisateur GitLab, séparés par des virgules).

### Par mot de passe

Définir `ADMIN_PASSWORD`. Pratique en développement ou comme accès de secours ;
laisser vide en production si GitLab est configuré.

## Déploiement

### CI GitLab

`.gitlab-ci.yml` contient deux jobs :

- **test** (chaque push et MR) : vérification des types + tests unitaires ;
- **build-image** (branche par défaut et tags) : construit l'image Docker et la pousse dans le
  registry du projet (`$CI_REGISTRY_IMAGE:latest`, `:<sha>`, `:<tag>`).
  Nécessite un runner Docker en mode *privileged* (docker-in-docker) et le Container Registry
  activé sur le projet.

> Réseau interne : si les runners n'ont pas accès à Internet, prévoir un miroir npm
> (`npm_config_registry`), le Dependency Proxy GitLab pour les images Docker, et
> `PRISMA_ENGINES_MIRROR` pour les binaires Prisma.

### Sur un serveur

```bash
cp .env.example .env    # compléter (AUTH_SECRET : openssl rand -base64 32)
APP_IMAGE=registry.mon-entreprise.local/groupe/tournoi-minijeux:latest docker compose up -d
```

Les migrations de base sont appliquées automatiquement au démarrage du conteneur.
Sans registry, `docker compose up -d --build` construit l'image localement.

Pensez à sauvegarder le volume `pgdata` (ou `pg_dump`) régulièrement.

## Structure

```
prisma/schema.prisma        Modèle : Player, Game, Session, SessionPlayer, Round, Result
prisma/seed.ts              Données de démonstration
src/lib/ranking.ts          Calcul des classements (fonctions pures)
src/lib/standings.ts        Chargement depuis la base + calcul
src/lib/auth.ts             Sessions admin (cookie signé), OAuth GitLab
src/app/                    Pages publiques (/, /sessions, /sessions/[id], /sessions/[id]/live)
src/app/admin/              Administration + actions serveur (actions.ts)
```

## Pistes pour la suite

- Saisons (classement général par trimestre / année)
- Fiche joueur : historique, statistiques, meilleur jeu
- Import CSV des joueurs ou synchronisation depuis un groupe GitLab
- Administrateurs désignés par groupe GitLab plutôt que par liste
- Duels / tableaux à élimination directe, épreuves par équipes
- Badges et records par jeu

## Note sécurité

`npm audit` signale des vulnérabilités dans des dépendances de la **CLI Prisma**
(`@prisma/config` → `effect`, `deepmerge-ts`). Elles ne concernent que l'outillage de
migration, pas le code exécuté par l'application. À résorber lors du passage à Prisma 7+.
