#!/usr/bin/env bash
# Uses the locally installed PostgreSQL (Homebrew by default): starts it if
# needed, creates the database if missing, runs migrations, and seeds it.
# Safe to rerun: migrations are versioned and the seed only adds missing records.
set -euo pipefail

cd "$(dirname "$0")/.."

PORT="${LOCAL_DB_PORT:-5432}"
DB="${LOCAL_DB_NAME:-pcss_clubs}"
DB_USER="${LOCAL_DB_USER:-$(id -un)}"
HOST=127.0.0.1

# Make Homebrew's keg-only PostgreSQL binaries visible if they are not on PATH.
for dir in /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin /opt/homebrew/bin /usr/local/bin /Applications/Postgres.app/Contents/Versions/latest/bin; do
  [ -d "$dir" ] && PATH="$dir:$PATH"
done

if ! command -v psql >/dev/null || ! command -v pg_isready >/dev/null; then
  cat >&2 <<'MSG'
PostgreSQL is not installed. Install it, then rerun this command:
  brew install postgresql@16      (Homebrew)
  or download Postgres.app: https://postgresapp.com
MSG
  exit 1
fi

ready() { pg_isready -h "$HOST" -p "$PORT" >/dev/null 2>&1; }

# A running local server can take a moment to answer after startup. Avoid
# trying to start the same data directory again during that window.
for _ in 1 2 3; do
  ready && break
  sleep 1
done

if ! ready; then
  for data in "${PGDATA:-}" /opt/homebrew/var/postgresql@* /opt/homebrew/var/postgres /usr/local/var/postgresql@* /usr/local/var/postgres; do
    if [ -n "$data" ] && [ -f "$data/PG_VERSION" ] && [ -f "$data/postmaster.pid" ]; then
      echo "PostgreSQL has a server PID file in $data, but $HOST:$PORT is unreachable from this shell." >&2
      pg_isready -h "$HOST" -p "$PORT" >&2 || true
      echo "Check LOCAL_DB_PORT and local network access. If the server is stopped, inspect the PID file before restarting it." >&2
      exit 1
    fi
  done
  echo "PostgreSQL is not running; starting it..."
  started=0
  if command -v brew >/dev/null; then
    formula="$(brew list --formula 2>/dev/null | grep -E '^postgresql(@[0-9]+)?$' | head -1 || true)"
    if [ -n "$formula" ] && brew services start "$formula" >/dev/null 2>&1; then started=1; fi
  fi
  if [ "$started" = 0 ] && command -v pg_ctl >/dev/null; then
    for data in "${PGDATA:-}" /opt/homebrew/var/postgresql@* /opt/homebrew/var/postgres /usr/local/var/postgresql@* /usr/local/var/postgres; do
      if [ -n "$data" ] && [ -f "$data/PG_VERSION" ]; then
        pg_ctl -D "$data" -o "-p $PORT" -l "$data/server.log" start >/dev/null && started=1
        break
      fi
    done
  fi
  if [ "$started" = 0 ]; then
    echo "Could not start PostgreSQL automatically. Start it (for example: brew services start postgresql@14) and rerun." >&2
    exit 1
  fi
  for _ in $(seq 1 30); do
    ready && break
    sleep 1
  done
  ready || { echo "PostgreSQL did not become ready." >&2; exit 1; }
fi

PSQL=(psql -h "$HOST" -p "$PORT" -U "$DB_USER" -v ON_ERROR_STOP=1)

if ! "${PSQL[@]}" -d postgres -c 'SELECT 1' >/dev/null 2>&1; then
  echo "Cannot connect as '$DB_USER'. Set LOCAL_DB_USER (and PGPASSWORD if a password is required)." >&2
  exit 1
fi

if [ "$("${PSQL[@]}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB}'")" != "1" ]; then
  echo "Creating database ${DB}..."
  "${PSQL[@]}" -d postgres -c "CREATE DATABASE \"${DB}\"" >/dev/null
fi

if [ -n "${PGPASSWORD:-}" ]; then AUTH="${DB_USER}:${PGPASSWORD}"; else AUTH="$DB_USER"; fi
URL="postgresql://${AUTH}@${HOST}:${PORT}/${DB}"

export DATABASE_URL_DIRECT="$URL"
npm run db:migrate

COUNT="$("${PSQL[@]}" -d "$DB" -tAc "SELECT (SELECT count(*) FROM schools) + (SELECT count(*) FROM clubs)")"
if [ "$COUNT" = "0" ]; then
  echo "Database is empty; seeding..."
else
  echo "Found ${COUNT} existing records; seed will only add missing ones."
fi
npm run db:seed

echo
echo "Local database ready. Add to .env.local:"
echo "  DATABASE_URL=${URL}"
echo "  DATABASE_URL_DIRECT=${URL}"
