#!/bin/sh
# Prova tabelle e ricerca in un Postgres temporaneo, con un YouTube finto. Non tocca Supabase.
set -e
qui=$(cd "$(dirname "$0")" && pwd); bin=${PGBIN:-$(pg_config --bindir)}; t=$(mktemp -d); trap '"$bin/pg_ctl" -D "$t/d" stop >/dev/null; rm -rf "$t"' EXIT
sed '/^create extension/d' "$qui/../parti/3-ricerca.sql" > "$t/ricerca-locale.sql"
"$bin/initdb" -D "$t/d" -A trust >/dev/null
"$bin/pg_ctl" -D "$t/d" -o "-k $t -p 5499 -c listen_addresses=" -l "$t/log" -w start >/dev/null
cd "$qui"
for f in tabelle ricerca calendario; do
  "$bin/psql" -h "$t" -p 5499 -d postgres -qc "create database $f" 
  sed "s#\\\\i ricerca-locale.sql#\\\\i $t/ricerca-locale.sql#; s#^create role anon;.*#do \$r\$ begin create role anon; create role authenticated; create role service_role bypassrls; exception when duplicate_object then null; end \$r\$;#" "$f.sql" > "$t/$f.sql"
  sed -i.bak "s#\\\\i ../parti/#\\\\i $qui/../parti/#" "$t/$f.sql"
  "$bin/psql" -h "$t" -p 5499 -d "$f" -q -f "$t/$f.sql" > "$t/$f.txt" 2>&1 || true
  grep -E 'ERRORE|ERROR' "$t/$f.txt" && exit 1
  echo "$f: $(grep -c 'NOTICE:  ok' "$t/$f.txt") prove passate"
done
