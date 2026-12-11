# 🏆 Tournoi mini-jeux

Plateforme interne pour organiser des tournois de mini-jeux : sessions avec plusieurs joueurs,
plusieurs jeux par session, regroupées en tournois ; un classement par session et par tournoi.

Les jeux se déroulent **en dehors** de la plateforme (babyfoot, quiz, kart…) : un administrateur
saisit les scores, la plateforme calcule et affiche les classements.

## Fonctionnalités

- **Public** (sans connexion) : tournois, classement de chaque tournoi, sessions, détail des
  jeux (tableaux compris), **écran live** à projeter (rafraîchi toutes les 10 s), page de chaque jeu
  (`/jeux/<n°>`, avec le lien pour le rejoindre en ligne), lien **`/jouer`** vers la session en cours.
- **Joueurs** (connexion avec le compte GitLab de l'entreprise, sans droit particulier) :
  inscription et désinscription **au tournoi** en libre-service. Le compte devient un joueur à la
  première connexion. Un inscrit joue par défaut toutes les sessions du tournoi.
- **Administration** (comptes de `ADMIN_USERNAMES`, ou mot de passe) :
  - **tournois** : plusieurs sessions (ex. une par jour entre Noël et le Nouvel An), statut
    *Brouillon → Publié → Terminé*, classement propre au tournoi ;
  - **sessions** (créées depuis un tournoi) : statut *Brouillon → À venir → En cours → Terminée*,
    participants (par défaut les inscrits du tournoi, ajustables), jeux, saisie des scores ;
  - **configuration de chaque jeu dans une session** : format (classement ou tableau),
    coefficient, barème de points par place, lien optionnel vers la plateforme externe ;
  - catalogue de jeux réutilisables : type de score, unité, et réglages par défaut (format, équipes,
    coefficient, barème, lien) repris à chaque ajout dans une session ; un jeu peut aussi être créé
    directement depuis une session ;
  - joueurs sans compte GitLab (saisis à la main).

## Tournois

Un tournoi regroupe des sessions. Cycle conseillé :

1. *Admin → Tournois* : créer le tournoi, ajouter ses sessions (une par jour), puis ajouter à chaque
   session ses jeux. Tout reste invisible tant que le tournoi est en **brouillon**.
2. **Publier** le tournoi : les collègues se connectent avec leur compte entreprise et s'inscrivent
   **au tournoi** (une seule fois). Ils jouent alors par défaut toutes ses sessions. Publier une
   session la rend « À venir » (visible) ; elle reste invisible tant qu'elle est en brouillon.
3. Le jour J : *Démarrer* la session, saisir les scores / jouer le tableau ou les poules, *Terminer*.
   Un joueur absent ce jour-là n'a rien à faire : sans aucun score dans la session, il n'est pas classé et
   ne marque aucun point au tournoi. Le décocher des participants n'est utile qu'avant de tirer un tableau
   ou des poules, pour ne pas l'y placer.
4. Le classement du tournoi se met à jour à chaque session terminée ; **Clôturer** le tournoi à la fin.

**Une page par jeu, et un lien pour tout le tournoi.** Chaque jeu d'une session a sa page publique
(`/jeux/<n°>`, adresse affichée dans sa configuration) : bouton « Rejoindre » vers le jeu en ligne si son
« Lien plateforme » est renseigné (salle skribbl, partie Petit Bac, blind test…), puis ses scores et son
classement, rafraîchis pendant la session. Partager aussi **`<url-de-l-app>/jouer`** une fois pour tout le
tournoi : il ouvre la session en cours et la liste de ses jeux (également sur l'accueil et la page du
tournoi) ; aucune session en cours : il mène au tournoi publié. Voir *Admin → Tournoi → Liens à partager*.

**Inscriptions et sessions.** S'inscrire (ou être ajouté par un administrateur) ajoute le joueur à
toutes les sessions **pas encore commencées** ; une session créée plus tard reprend tous les inscrits.
Les sessions en cours ou terminées ne changent jamais toutes seules : leur classement est figé. Un
inscrit tardif y est ajouté à la main par un administrateur. Les joueurs sans compte GitLab sont
inscrits par un administrateur (*Tournoi → Inscrits*).

Classement du tournoi : chaque session terminée rapporte des points selon la place finale
(25, 18, 15…), on additionne **toutes** les sessions, ou les N meilleures si le tournoi définit
« sessions retenues ». Il n'y a plus de classement général : chaque tournoi a le sien.

### Configuration d'un jeu dans une session

Ajouter un jeu à une session reprend les réglages par défaut du catalogue (ex. baby-foot : tableau en
2 contre 2 ; Mario Kart : poules puis finales). On les ajuste ensuite pour cette session seulement
(⚙ Configurer), sans toucher au catalogue ; le lien de plateforme de la session, s'il est renseigné
(salle du jour), remplace celui du catalogue.

| Réglage | Effet |
|---|---|
| **Format : classement** | on saisit un score (ou une place) par joueur, le type de score vient du catalogue |
| **Format : tableau à élimination directe** | tirage au sort ou ordre d'inscription, puis un score par match ; le vainqueur avance seul. Si le nombre de joueurs n'est pas une puissance de 2, les meilleures têtes de série passent le 1er tour |
| **Joueurs par équipe** (tableau) | 1 = individuel ; 2 = 2 contre 2 (baby-foot…), etc. Les équipes sont tirées avec le tableau (tirage au sort ou ordre d'inscription) et restent modifiables tant qu'aucun match n'est joué ; s'il reste des joueurs, ils complètent les premières équipes (une équipe de 3 qui tourne). Chaque joueur prend la place de son équipe |
| **Format : poules puis finales** | (Mario Kart…) joueurs répartis en poules (tirage ou ordre d'inscription, modifiable), un score par joueur et par poule, puis finales par niveau : les meilleurs de chaque poule en finale principale, les suivants en finale des perdants (ou B, C… si plus de finales) |
| **Coefficient** | multiplie les points du jeu |
| **Barème par place** | ex. `10, 7, 5, 3, 1` : points du 1er, 2e… ; au-delà : 0. Vide = joueurs classés − rang + 1 |
| **Lien plateforme** | bouton « Ouvrir sur … » côté public ; à défaut, le lien du jeu dans le catalogue |

Classement d'un tableau : vainqueur 1er, finaliste 2e, perdants des demi-finales ex æquo 3es,
des quarts 5es… En équipes, les places se comptent en joueurs : sur 4 équipes de 2, les vainqueurs
sont 1ers, les finalistes 3es, les demi-finalistes 5es (mêmes points qu'en individuel). Tant que le tableau n'est pas terminé, un joueur encore en lice est classé comme
s'il perdait son match en cours (place assurée) : le classement est provisoire.
Si les inscrits d'une session changent, ses tableaux et ses poules sont réinitialisés.

### Poules puis finales (Mario Kart…)

1. *Répartir en poules* : choisir le nombre de poules (ex. 2 poules de 6) ; la répartition peut être
   corrigée joueur par joueur tant que les finales ne sont pas lancées.
2. Saisir le score de chaque joueur dans sa poule (points de grand prix, temps ou place selon le type de
   score du jeu). Un joueur laissé vide n'a pas joué : il n'est pas qualifié.
3. *Lancer les finales* (par défaut, autant de finales que de poules) : les joueurs sont classés toutes
   poules confondues, d'abord par place dans leur poule (les 1ers, puis les 2es…), puis par score, et
   répartis dans l'ordre en finales de tailles égales. Avec 2 poules de 6 : les 3 premiers de chaque
   poule jouent la finale principale (places 1 à 6), les autres la finale des perdants (places 7 à 12).
4. Saisir les scores des finales. Classement du jeu : finale principale d'abord, puis les suivantes,
   chacune selon son score. Avant les finales, le classement provisoire suit les poules.

Pour corriger une poule après coup : *Supprimer les finales*, corriger, puis relancer les finales.

## Règles de classement

| Niveau | Calcul |
|---|---|
| **Jeu (manche)** | Les scores sont triés selon le type du jeu : *le plus grand gagne*, *le plus petit gagne* (temps…) ou *place saisie directement*. Points = nombre de joueurs classés − rang + 1 (1er sur 10 → 10 pts, 10e → 1 pt), × coefficient du jeu. Un joueur sans score marque 0. |
| **Session** | Somme des points des jeux. La place finale rapporte des points au tournoi : **25, 18, 15, 12, 10, 8, 6, 4, 2, 1**, puis 1 point de participation. Un participant **sans aucun score** dans la session est absent : non classé, 0 point, la session ne compte pas comme jouée. |
| **Tournoi** | Somme des points de toutes ses sessions terminées (ou des N meilleures, réglable par tournoi). |

- **Ex æquo** : même rang et mêmes points ; le rang suivant est sauté (1, 1, 3).
- **Départage au tournoi** : meilleure session, puis 2e meilleure, etc., puis nombre de sessions jouées.
- Seules les sessions **terminées** comptent au tournoi ; une session en cours affiche des points « provisoires ».

Le barème des places de session se règle dans `src/lib/config.ts` ; le nombre de sessions
retenues, dans chaque tournoi. Toute la logique de
calcul est dans `src/lib/ranking.ts`, testée dans `src/lib/ranking.test.ts`.

## Stack

Next.js 16 (App Router, Server Actions) · TypeScript · Prisma 6 · PostgreSQL 16 · Vitest.
Docker (Alpine) · Helm. Pas de framework CSS ; l'interface fonctionne sans JavaScript côté client (hormis le rafraîchissement de l'écran live).

## Lancer en local (Docker)

Seul Docker est nécessaire.

```bash
cp .env.example .env              # mettre au minimum ADMIN_PASSWORD="admin"
docker compose up -d --build      # http://localhost:3000
docker compose exec app ./docker-entrypoint.sh seed --force   # données de démo (VIDE la base)
```

Arrêter : `docker compose down` (les données sont conservées ; `down -v` pour tout effacer).

### Développement avec rechargement à chaud (Node 22)

```bash
docker compose up -d db           # PostgreSQL sur localhost:5432
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Commandes utiles : `npm test`, `npm run typecheck`, `npm run build`.

## Connexion

Les classements sont publics. Se connecter permet de s'inscrire aux sessions ; l'administration
est réservée à certains comptes.

### Via le GitLab interne (recommandé)

1. Dans GitLab : *Admin Area → Applications* (application d'instance) ou
   *Préférences → Applications* (application personnelle) → nouvelle application :
   - **Redirect URI** : `https://<url-de-l-app>/api/auth/gitlab/callback`
   - **Confidential** : oui · **Scopes** : `openid` et `profile` (ni `read_user`, ni `email` ne sont nécessaires)
2. Renseigner `GITLAB_URL`, `GITLAB_CLIENT_ID`, `GITLAB_CLIENT_SECRET`, `APP_URL`.
3. Tout compte GitLab peut se connecter et s'inscrire. Lister les **administrateurs** dans
   `ADMIN_USERNAMES` (noms d'utilisateur GitLab, séparés par des virgules) ; ce droit est relu à
   chaque requête (retirer un nom le révoque aussitôt).

### Par mot de passe

Définir `ADMIN_PASSWORD` (accès administrateur, sans joueur associé : il ne peut pas s'inscrire).
Pratique en développement ou comme accès de secours ;
laisser vide en production si GitLab est configuré.

## Image Docker

Une seule image (`node:22-alpine`, utilisateur non-root UID 1000, compatible système de
fichiers en lecture seule) pour tous les usages :

| Commande | Rôle |
|---|---|
| `start` (défaut) | applique les migrations (si `MIGRATE_ON_START=true`, défaut) puis démarre |
| `migrate` | applique les migrations, avec nouvelles tentatives tant que la base est injoignable (`MIGRATE_RETRIES`, défaut 30) |
| `seed --force` | charge les données de démo — **vide la base** |

Sonde de santé : `GET /api/health?live` (processus) et `GET /api/health` (base de données comprise).
Seuls `/tmp` et `/app/.next/cache` doivent être inscriptibles.

**Réseau d'entreprise avec proxy HTTPS** (erreur `unable to get local issuer certificate`
pendant `npm ci` ou `prisma generate`) : fournir le certificat racine de l'entreprise au build.
Il n'est utilisé que pendant le build et n'est pas copié dans l'image :

```bash
docker build --secret id=corp_ca,src=./ca-entreprise.pem -t IMAGE .
CORP_CA_FILE=./ca-entreprise.pem docker compose up -d --build   # avec docker compose
```

**Proxy HTTP explicite ou VPN** (erreur `ETIMEDOUT` pendant `npm ci` / `npm install`) :

```bash
# Le poste accède à Internet mais pas les conteneurs (VPN, MTU…) : utiliser le réseau de l'hôte
docker build --network host -t IMAGE .
# Proxy obligatoire : le transmettre au build (non conservé dans l'image)
docker build --build-arg HTTPS_PROXY=http://proxy:3128 --build-arg HTTP_PROXY=http://proxy:3128 -t IMAGE .
```

L'argument de build `NODE_IMAGE` permet d'utiliser un miroir interne de l'image Node
(ex. Dependency Proxy GitLab). Aucun paquet système n'est téléchargé pendant le build ;
seuls le registry npm et les binaires Prisma (`binaries.prisma.sh`, ou un miroir via
`PRISMA_ENGINES_MIRROR`) doivent être accessibles.

## Déploiement Kubernetes (Helm)

Aide-mémoire des commandes (mise à jour, sauvegarde, retour arrière, première installation) :
[`COMMANDES.md`](COMMANDES.md).

La chart est dans `helm/gamecupmanager`. Elle déploie :

- l'application (Deployment) — les **migrations** tournent dans un initContainer avant chaque démarrage ;
- un **PostgreSQL intégré** (StatefulSet + volume persistant), ou une **base externe**
  (`postgresql.enabled=false` + `externalDatabase.url` ou `externalDatabase.existingSecret`) ;
- Service, Ingress (optionnel), et un `helm test` qui vérifie `/api/health`.

Les secrets (`AUTH_SECRET`, mot de passe PostgreSQL) sont générés automatiquement s'ils ne
sont pas fournis et **conservés lors des mises à jour**. En GitOps (Argo CD…), où cette
conservation ne fonctionne pas, fournir des Secrets existants (`app.existingSecret`,
`postgresql.auth.existingSecret`).

Exemple complet : [`helm/values-production.example.yaml`](helm/values-production.example.yaml).
Toutes les options sont documentées dans [`values.yaml`](helm/gamecupmanager/values.yaml).

```bash
# Depuis le registry GitLab (chart publiée par la CI)
helm registry login registry.gitlab.example.com
helm upgrade --install gamecupmanager \
  oci://registry.gitlab.example.com/groupe/gamecupmanager/charts/gamecupmanager \
  --version 0.1.0 -n gamecupmanager --create-namespace -f values-production.yaml

# Ou depuis le dépôt
helm upgrade --install gamecupmanager ./helm/gamecupmanager -n gamecupmanager --create-namespace -f values-production.yaml

# Vérifier, puis (optionnel) charger les données de démo
helm test gamecupmanager -n gamecupmanager
kubectl -n gamecupmanager exec deploy/gamecupmanager -- ./docker-entrypoint.sh seed --force
```

Secrets gérés par la chart :

- **accès au registry GitLab** : `registryCredentials.create=true` avec un *deploy token*
  (scope `read_registry`) → la chart crée le secret `docker-registry` et l'ajoute aux
  `imagePullSecrets` ;
- **OAuth GitLab** : `app.gitlab.clientSecret` ;
- **mot de passe admin** (optionnel) : `app.adminPassword` ;
- `AUTH_SECRET` et mot de passe PostgreSQL : générés automatiquement.

Conseil : garder les valeurs secrètes dans un fichier `values-secrets.yaml` non versionné
(déjà dans `.gitignore`) et le passer en second `-f`.

## CI GitLab

| Job | Quand | Rôle |
|---|---|---|
| `test` | chaque pipeline | types + tests unitaires |
| `helm-lint` | chaque pipeline | `helm lint --strict` + rendu de plusieurs configurations |
| `build-image` | branche par défaut, tags `vX.Y.Z` | image → `$CI_REGISTRY_IMAGE:<sha ou tag>` (+ `latest` / `stable`) |
| `helm-publish` | idem | chart OCI → `$CI_REGISTRY_IMAGE/charts/gamecupmanager` |

Le déploiement n'est pas automatisé : il se fait à la main avec `helm` (section précédente),
à partir de la chart publiée. La version exacte est affichée à la fin du job `helm-publish`.

Versions : un tag `v1.2.0` publie la chart `1.2.0` avec l'image `:v1.2.0` ; la branche par
défaut publie `<version de Chart.yaml>-dev.<n° de pipeline>` avec l'image `:<sha>`.
L'`appVersion` de la chart pointe toujours vers l'image construite dans le même pipeline.

Prérequis côté GitLab :

- Container Registry activé sur le projet ;
- un runner Docker en mode *privileged* (docker-in-docker) pour `build-image`.

Réseau interne sans accès Internet : définir `NODE_IMAGE` (miroir ou Dependency Proxy),
remplacer `HELM_IMAGE` et les images `node`/`docker` du pipeline par leurs miroirs, et
configurer `npm_config_registry` / `PRISMA_ENGINES_MIRROR`.

Sauvegarde : avec le PostgreSQL intégré, prévoir un `pg_dump` régulier, par exemple
`kubectl -n gamecupmanager exec gamecupmanager-postgresql-0 -- pg_dump -U gamecup gamecup > backup.sql`.

## Structure

```
prisma/schema.prisma        Modèle : Player, Tournament, Game, Session, SessionPlayer, Round, Result, BracketMatch, HeatEntry, TeamMember
prisma/seed.ts              Données de démonstration
helm/gamecupmanager/        Chart Helm
docker-entrypoint.sh        Commandes de l'image : start, migrate, seed
src/lib/ranking.ts          Calcul des classements (fonctions pures)
src/lib/bracket.ts          Tableaux à élimination directe (fonctions pures, testées)
src/lib/heats.ts            Poules puis finales (fonctions pures, testées)
src/lib/teams.ts            Équipes d'un tableau (fonctions pures, testées)
src/lib/standings.ts        Chargement depuis la base + calcul
src/lib/auth.ts             Sessions admin (cookie signé), OAuth GitLab
src/app/                    Pages publiques (/, /jouer, /jeux/[id], /tournois, /tournois/[id], /sessions/[id], /sessions/[id]/live)
src/app/tournois/actions.ts Inscriptions en libre-service
src/app/admin/              Administration + actions serveur (actions.ts)
```

## Pistes pour la suite

- Classement sur plusieurs tournois (saison, année)
- Fiche joueur : historique, statistiques, meilleur jeu
- Import CSV des joueurs ou synchronisation depuis un groupe GitLab
- Administrateurs désignés par groupe GitLab plutôt que par liste
- Autres formats de tableau (double élimination, round-robin, match pour la 3e place), équipes pour les jeux au classement (blind test en équipes…)
- Notifications (rappel de session, ouverture des inscriptions)
- Badges et records par jeu

## Note sécurité

`npm audit` signale des vulnérabilités dans des dépendances de la **CLI Prisma**
(`@prisma/config` → `effect`, `deepmerge-ts`). Elles ne concernent que l'outillage de
migration, pas le code exécuté par l'application. À résorber lors du passage à Prisma 7+.
