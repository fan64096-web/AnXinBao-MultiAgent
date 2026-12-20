#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo bash'; exit 1; }
dir=/opt/infrastructure/nginx
install -d -m 755 "$dir"
cd "$dir"
if [[ -e compose.yaml || -e conf.d || -e tls || -e public-ip.template ]]; then
  echo "Existing gateway files found. No changes made."; exit 1
fi
if [[ -n $(ss -H -ltn 'sport = :80') ]]; then
  echo 'Port 80 already in use. No changes made.'; exit 1
fi
curl -fsS --max-time 8 http://127.0.0.1:8080/api/v1/products -o /dev/null
mkdir -m 755 conf.d
mkdir -m 700 tls
cat > compose.yaml <<'YAML'
name: edge
services:
  gateway:
    image: nginx:stable-alpine
    network_mode: host
    restart: unless-stopped
    volumes:
      - ./conf.d:/etc/nginx/conf.d:ro
      - ./tls:/etc/nginx/tls:ro
YAML
cat > conf.d/00-limits.conf <<'NGINX'
limit_req_zone $binary_remote_addr zone=chat:1m rate=6r/m;
limit_req_zone $binary_remote_addr zone=auth:1m rate=10r/m;
limit_req_status 429;
server_tokens off;
NGINX
cat > conf.d/anxinbao.inc <<'NGINX'
proxy_http_version 1.1;
proxy_set_header Connection "";
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_read_timeout 300s;
proxy_buffering off;
location ~ ^/api/v1/chat/?$ {
    limit_req zone=chat burst=3 nodelay;
    proxy_pass http://127.0.0.1:8080;
}
location ~ ^/api/v1/auth/(login|register)/?$ {
    limit_req zone=auth burst=4 nodelay;
    proxy_pass http://127.0.0.1:8080;
}
location / {
    proxy_pass http://127.0.0.1:8080;
}
NGINX
cat > conf.d/anxinbao.conf <<'NGINX'
server {
    listen 127.0.0.1:80;
    server_name localhost 127.0.0.1;
    include /etc/nginx/conf.d/anxinbao.inc;
}
NGINX
# Inactive. Requires ICP approval and a trusted certificate for the public IPv4.
cat > public-ip.template <<'NGINX'
server {
    listen 80;
    server_name PUBLIC_IPV4;
    return 308 https://PUBLIC_IPV4$request_uri;
}
server {
    listen 443 ssl;
    server_name PUBLIC_IPV4;
    ssl_certificate /etc/nginx/tls/fullchain.pem;
    ssl_certificate_key /etc/nginx/tls/privkey.pem;
    if ($host != PUBLIC_IPV4) { return 404; }
    include /etc/nginx/conf.d/anxinbao.inc;
}
NGINX
docker compose config -q
docker compose run --rm --no-deps gateway nginx -t
docker compose up -d
curl -fsS --max-time 5 --retry 5 --retry-connrefused http://127.0.0.1/ -o /dev/null -w 'Homepage: %{http_code}\n'
curl -fsS --max-time 10 http://127.0.0.1/api/v1/products | python3 -c 'import json,sys; rows=json.load(sys.stdin); assert isinstance(rows,list); print("Products:",len(rows))'
ss -ltn 'sport = :80'
