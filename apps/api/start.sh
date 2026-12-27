#!/bin/sh
# Azure SQL can refuse connections for a moment (restart, scaling, resume after a pause), so migrations are retried.
attempt=1
until npx prisma migrate deploy; do
  if [ "$attempt" -ge 6 ]; then
    echo "Migrations failed after $attempt attempts" >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  sleep 10
done
exec node dist/server.js
