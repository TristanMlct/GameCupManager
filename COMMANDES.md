# Commandes de déploiement

Aide-mémoire pour déployer la plateforme sur Kubernetes. Détails et options : [README](README.md),
sections *Déploiement Kubernetes (Helm)* et *CI GitLab*.

Valeurs à adapter partout :

| Valeur d'exemple | À remplacer par |
|---|---|
| `gitlab.example.com/groupe/gamecupmanager` | le projet sur le GitLab interne |
| `registry.gitlab.example.com` | le registry de ce GitLab |
| `gamecupmanager` | le namespace Kubernetes (et le nom de la release Helm) |
| `0.3.0` | la version déployée |

---

## 1. Mise à jour (cas courant)

### 1.1 Envoyer le code sur le GitLab interne

À faire une seule fois, si le dépôt GitLab n'est pas déjà un remote :

```bash
git remote add gitlab git@gitlab.example.com:groupe/gamecupmanager.git
```

Récupérer la dernière version, puis la publier avec un tag : la CI construit alors l'image `:v0.3.0` et
la chart `0.3.0`.

```bash
git fetch origin main
```

```bash
git push gitlab origin/main:main
```

```bash
git tag v0.3.0 origin/main
```

```bash
git push gitlab v0.3.0
```

Attendre la fin du pipeline du tag dans GitLab (*Build → Pipelines*). Les jobs `test`, `build-image` et
`helm-publish` doivent être verts ; la dernière ligne de `helm-publish` donne la version de la chart.

> Sans tag, un push sur `main` publie aussi une chart, en version `<version de Chart.yaml>-dev.<n° de pipeline>` ;
> c'est cette version qu'il faut alors passer à `--version`.

### 1.2 Sauvegarder la base

Cette version contient des migrations : elles s'appliquent toutes seules au démarrage (initContainer
`migrate`), mais une sauvegarde avant est plus prudente.

```bash
kubectl -n gamecupmanager exec gamecupmanager-postgresql-0 -- pg_dump -U gamecup gamecup > backup-$(date +%F).sql
```

### 1.3 Déployer

```bash
helm registry login registry.gitlab.example.com
```

```bash
helm upgrade --install gamecupmanager oci://registry.gitlab.example.com/groupe/gamecupmanager/charts/gamecupmanager --version 0.3.0 -n gamecupmanager --create-namespace -f values-production.yaml -f values-secrets.yaml
```

### 1.4 Vérifier

```bash
kubectl -n gamecupmanager rollout status deploy/gamecupmanager
```

```bash
helm test gamecupmanager -n gamecupmanager
```

```bash
kubectl -n gamecupmanager logs deploy/gamecupmanager -c migrate
```

Les logs de `migrate` doivent indiquer les migrations appliquées (ou « No pending migrations »). Puis
ouvrir `https://<url-de-l-app>/api/health` : la réponse attendue est
`{"status":"ok","database":"ok","version":"…"}`, où `version` est le tag ou le commit déployé.

Pour comparer directement avec le dernier commit local :

```bash
git rev-parse --short HEAD
```

> Image construite à la main (sans la CI) : passer `--build-arg APP_VERSION=$(git rev-parse --short HEAD)`
> à `docker build`, sinon `version` vaut `inconnue`.

### 1.5 En cas de problème : revenir en arrière

```bash
helm history gamecupmanager -n gamecupmanager
```

```bash
helm rollback gamecupmanager <révision-précédente> -n gamecupmanager
```

Les migrations ne font qu'ajouter (colonnes, tables, valeurs) : l'ancienne version fonctionne avec la base
migrée tant qu'aucun jeu n'a été créé au format « poules puis finales ». Sinon, restaurer la sauvegarde :

```bash
kubectl -n gamecupmanager exec -i gamecupmanager-postgresql-0 -- psql -U gamecup -d postgres -c "DROP DATABASE gamecup WITH (FORCE);" -c "CREATE DATABASE gamecup OWNER gamecup;"
```

```bash
kubectl -n gamecupmanager exec -i gamecupmanager-postgresql-0 -- psql -U gamecup gamecup < backup-AAAA-MM-JJ.sql
```

---

## 2. Première installation (en plus des étapes ci-dessus)

1. **Application OAuth GitLab** (*Préférences → Applications*, ou *Admin Area → Applications*) :
   redirect URI `https://<url-de-l-app>/api/auth/gitlab/callback`, confidentielle, scopes `openid` et
   `profile`. Noter l'*Application ID* et le *Secret*.
2. **Deploy token** du projet (*Settings → Repository → Deploy tokens*), scope `read_registry` : il permet
   au cluster de télécharger l'image.
3. **Fichiers de valeurs**, à ne pas versionner (déjà dans `.gitignore`) :

   ```bash
   cp helm/values-production.example.yaml values-production.yaml
   ```

   Dans `values-production.yaml` : `image.repository`, `app.url`, `app.gitlab.url`, `app.gitlab.clientId`,
   `app.adminUsernames` (comptes GitLab administrateurs) et `ingress.hosts`. Dans `values-secrets.yaml` :

   ```yaml
   registryCredentials:
     username: "gitlab+deploy-token-1"
     password: "<deploy-token>"
   app:
     gitlab:
       clientSecret: "<secret-oauth>"
   ```

4. Si le GitLab interne utilise un certificat d'entreprise, créer la ConfigMap puis décommenter
   `app.extraCA` dans `values-production.yaml` :

   ```bash
   kubectl create namespace gamecupmanager
   ```

   ```bash
   kubectl -n gamecupmanager create configmap corp-ca --from-file=ca.crt=./ca-entreprise.crt
   ```

5. Déployer et vérifier comme en 1.3 et 1.4 (pas de sauvegarde à faire la première fois).

---

## 3. Après le déploiement : préparer les deux semaines

Dans *Administration*, connecté avec un compte de `app.adminUsernames` :

1. **Jeux** (*Catalogue de jeux*, ou *+ Nouveau jeu* directement depuis une session) : *Baby-foot*,
   *Mario Kart*, *Blind test*, *Petit Bac*, *Skribbl*, *GeoGuessr*…, type « le plus grand score gagne »,
   unité `pts` ou `buts`, avec leur format par défaut : *Tableau* en *2 contre 2* pour le baby-foot,
   *Poules puis finales* pour Mario Kart, *Classement* pour les autres.
2. **Tournois** : créer « Semaine 1 » et « Semaine 2 », puis leurs 4 sessions (une par jour). Ajouter à
   chaque session ses jeux depuis la liste : leurs réglages par défaut sont repris, rien d'autre à régler.
3. **Publier** les tournois, puis partager l'adresse d'inscription et `https://<url-de-l-app>/jouer`
   (*Tournoi → Liens à partager*).
4. Chaque jour : renseigner le lien de la salle des jeux en ligne (*⚙ Configurer* le jeu), décocher les
   absents avant de tirer un tableau ou des poules, *Démarrer*, saisir les scores, puis *Terminer*.
