#!/bin/bash
set -euo pipefail
[[ $EUID == 0 ]] || { echo "Run with sudo bash"; exit 1; }
umask 077
install -d -o root -g root -m 700 /srv/backups/anxinbao
tmp=$(mktemp -d)
trap 'rm -f "$tmp/backup" "$tmp/service" "$tmp/timer"; rmdir "$tmp"' EXIT
cat > "$tmp/backup" <<'BACKUP'
#!/bin/bash
set -euo pipefail
umask 077
cd /srv/backups/anxinbao
exec 9>.backup.lock
flock -n 9 || { echo "Backup already running"; exit 1; }
container=anxinbao-postgres-1
db() { docker exec -i "$container" "$@"; }
file=$(mktemp .insurance-XXXXXXXX)
testdb=""
cleanup() {
  rm -f -- "$file"
  if [[ -n $testdb ]]; then db dropdb -U postgres "$testdb"; fi
}
trap cleanup EXIT
docker exec "$container" pg_dump -U postgres -Fc -d insurance > "$file"
test -s "$file"
db pg_restore --list < "$file" >/dev/null
db pg_restore --file=/dev/null < "$file"
if [[ ${1:-} == --verify ]]; then
  name="anxinbao_check_$(date +%s)_$$"
  db createdb -U postgres -T template0 "$name"
  testdb=$name
  db pg_restore --exit-on-error -U postgres -d "$testdb" < "$file"
  db psql -X -v ON_ERROR_STOP=1 -U postgres -d "$testdb" -c 'SELECT count(*) AS restored_products FROM public.products;'
  db dropdb -U postgres "$testdb"
  testdb=""
fi
dest="insurance-$(date +%Y%m%d-%H%M%S).dump"
mv -- "$file" "$dest"
ls -lh "$dest"
find . -maxdepth 1 -type f -name 'insurance-????????-??????.dump' -mmin +20160 -delete
BACKUP
cat > "$tmp/service" <<'SERVICE'
[Unit]
Description=AnXinBao PostgreSQL logical backup
After=docker.service
Requires=docker.service
StartLimitIntervalSec=1h
StartLimitBurst=3

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/anxinbao-backup
Restart=on-failure
RestartSec=5min
SERVICE
cat > "$tmp/timer" <<'TIMER'
[Unit]
Description=Daily AnXinBao backup

[Timer]
OnCalendar=*-*-* 03:00:00 Asia/Shanghai
Persistent=true

[Install]
WantedBy=timers.target
TIMER
bash -n "$tmp/backup"
bash "$tmp/backup" --verify
install -m 0700 "$tmp/backup" /usr/local/sbin/anxinbao-backup
install -m 0644 "$tmp/service" /etc/systemd/system/anxinbao-backup.service
install -m 0644 "$tmp/timer" /etc/systemd/system/anxinbao-backup.timer
systemctl daemon-reload
systemctl enable --now anxinbao-backup.timer
systemctl list-timers --all anxinbao-backup.timer --no-pager
