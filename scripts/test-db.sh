#!/usr/bin/env bash
# Builds a throwaway database: Supabase shim → migrations → RLS tests → Supabase splinter linter.
# Needs a local Postgres. Usage: PGHOST=... PGPORT=... PGUSER=postgres scripts/test-db.sh
set -euo pipefail
DB=calc_test
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
run -f supabase/tests/supabase-shim.sql
for f in supabase/migrations/*.sql; do run -f "$f"; done
run -f supabase/tests/rls.test.sql 2>&1 | grep -E 'ok |FAIL|PASSED|ERROR' 
if [ -f supabase/tests/splinter.sql ]; then
  echo '--- splinter (Supabase security & performance linter)'
  run -At -f supabase/tests/splinter.sql > /tmp/splinter.out || true
  if [ -s /tmp/splinter.out ]; then cat /tmp/splinter.out; else echo 'splinter: no findings'; fi
fi
