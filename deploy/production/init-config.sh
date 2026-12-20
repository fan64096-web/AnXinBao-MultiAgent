#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
dir=/etc/apps/anxinbao
test -d "$dir"
set -C
if [ ! -e "$dir/db.env" ]; then
  admin=$(openssl rand -hex 32)
  app=$(openssl rand -hex 32)
  printf 'POSTGRES_PASSWORD=%s\nDB_PASSWORD=%s\n' "$admin" "$app" > "$dir/db.env"
fi
if [ ! -e "$dir/app.env" ]; then
  jwt=$(openssl rand -hex 48)
  sed "s/^JWT_SECRET=.*/JWT_SECRET=$jwt/" app.env.example > "$dir/app.env"
fi
