#!/bin/sh
set -e

migrate() {
  tries="${MIGRATE_RETRIES:-30}"
  i=1
  echo "Application des migrations de base de données…"
  until prisma migrate deploy --schema=./prisma/schema.prisma; do
    if [ "$i" -ge "$tries" ]; then
      echo "Échec des migrations après $tries tentatives." >&2
      exit 1
    fi
    echo "Base indisponible, nouvelle tentative dans 3 s ($i/$tries)…"
    i=$((i + 1))
    sleep 3
  done
}

case "${1:-start}" in
  start)
    if [ "${MIGRATE_ON_START:-true}" = "true" ]; then migrate; fi
    # Kubernetes impose HOSTNAME = nom du pod : on force l'écoute sur toutes les interfaces.
    export HOSTNAME=0.0.0.0
    exec node server.js
    ;;
  migrate)
    migrate
    ;;
  seed)
    if [ "$2" != "--force" ]; then
      echo "Le seed VIDE la base puis la remplit avec des données de démo." >&2
      echo "Relancer avec : seed --force" >&2
      exit 1
    fi
    exec node seed.js
    ;;
  *)
    exec "$@"
    ;;
esac
