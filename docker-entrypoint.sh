#!/bin/sh
set -e
echo "Application des migrations de base de données…"
prisma migrate deploy --schema=./prisma/schema.prisma
exec node server.js
