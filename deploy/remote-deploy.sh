#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/nha-tho-web"
BACKUP_DIR="/opt/nha-tho-backups"
ARCHIVE_PATH="${1:-/tmp/nha-tho-web-ci.tar.gz}"
DOMAIN_NAME="${2:-}"
STAGE_DIR="/tmp/nha-tho-stage-$$"

trap 'rm -rf "$STAGE_DIR" "$ARCHIVE_PATH"' EXIT

if [ -n "$DOMAIN_NAME" ]; then
  DOMAIN_NAME="$(printf '%s' "$DOMAIN_NAME" | tr '[:upper:]' '[:lower:]' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
  if [ "${#DOMAIN_NAME}" -gt 253 ] || ! printf '%s' "$DOMAIN_NAME" | grep -Eq '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'; then
    echo "!!! Invalid DOMAIN_NAME '$DOMAIN_NAME'. Aborting deploy." >&2
    exit 1
  fi
fi

echo ">>> [1/5] Preparing staging & backing up live database outside web volume..."
sudo install -d -m 700 "$BACKUP_DIR"
sudo mkdir -p "$APP_DIR/data/tts_cache" "$APP_DIR/data/public_assets" "$APP_DIR/data/.secrets" "$APP_DIR/public/music"

# Migrate any legacy backups out of $APP_DIR/data/backups so DB dumps never live inside container bind-mount
if [ -d "$APP_DIR/data/backups" ]; then
  sudo find "$APP_DIR/data/backups" -maxdepth 1 -type f -exec mv -f {} "$BACKUP_DIR/" \; 2>/dev/null || true
  sudo chmod 600 "$BACKUP_DIR"/* 2>/dev/null || true
  sudo rm -rf "$APP_DIR/data/backups"
fi

TS="$(date +%Y%m%d_%H%M%S)"

if sudo docker ps --format '{{.Names}}' | grep -qx 'nha-tho-web-postgres'; then
  TMP_PG_DUMP="/tmp/pg_${TS}_$$.sql.gz"
  if (umask 077 && sudo docker exec nha-tho-web-postgres sh -c 'pg_dump -U "${POSTGRES_USER:-nhatho}" "${POSTGRES_DB:-nha_tho_web}"' | gzip > "$TMP_PG_DUMP" 2>/dev/null); then
    sudo mv "$TMP_PG_DUMP" "$BACKUP_DIR/nha_tho_pg_${TS}.sql.gz"
    sudo chmod 600 "$BACKUP_DIR/nha_tho_pg_${TS}.sql.gz"
    (sudo ls -1t "$BACKUP_DIR"/nha_tho_pg_*.sql.gz 2>/dev/null || true) | tail -n +6 | xargs -r sudo rm -f
    echo "    Saved PostgreSQL backup: $BACKUP_DIR/nha_tho_pg_${TS}.sql.gz"
  else
    rm -f "$TMP_PG_DUMP"
  fi
fi

if [ -f "$APP_DIR/data/web_church.sqlite" ]; then
  sudo cp -f "$APP_DIR/data/web_church.sqlite" "$BACKUP_DIR/web_church_${TS}.sqlite"
  sudo chmod 600 "$BACKUP_DIR/web_church_${TS}.sqlite"
  (sudo ls -1t "$BACKUP_DIR"/web_church_*.sqlite 2>/dev/null || true) | tail -n +6 | xargs -r sudo rm -f
fi

echo ">>> [2/5] Extracting new release bundle..."
mkdir -p "$STAGE_DIR"
tar -xzf "$ARCHIVE_PATH" -C "$STAGE_DIR"

# Sync all root config & *.js modules dynamically while NEVER deleting live data/ or public/music/
sudo rm -f "$APP_DIR"/*.js
for f in package.json package-lock.json Dockerfile .dockerignore .env.example; do
  if [ -f "$STAGE_DIR/$f" ]; then
    sudo cp -f "$STAGE_DIR/$f" "$APP_DIR/$f"
  fi
done
sudo cp -f "$STAGE_DIR"/*.js "$APP_DIR/"

if [ -d "$STAGE_DIR/admin_views" ]; then
  sudo rm -rf "$APP_DIR/admin_views"
  sudo cp -a "$STAGE_DIR/admin_views" "$APP_DIR/admin_views"
fi

if [ -d "$STAGE_DIR/public" ]; then
  for item in "$STAGE_DIR/public"/*; do
    [ -e "$item" ] || continue
    base="$(basename "$item")"
    if [ "$base" = "music" ]; then continue; fi
    sudo rm -rf "$APP_DIR/public/$base"
    sudo cp -a "$item" "$APP_DIR/public/$base"
  done
fi

# Optional music sync: copies new/updated tracks without deleting admin-uploaded tracks on VM
if [ -d "$STAGE_DIR/public/music" ]; then
  echo "    Syncing music directory..."
  sudo cp -a "$STAGE_DIR/public/music/." "$APP_DIR/public/music/"
fi

if [ -f "$STAGE_DIR/deploy/docker-compose.prod.yml" ]; then
  sudo cp -f "$STAGE_DIR/deploy/docker-compose.prod.yml" "$APP_DIR/docker-compose.yml"
fi

# Ensure $APP_DIR/.env exists with strong CSPRNG secrets and migrate pre-.env Postgres containers safely
ENV_FILE="$APP_DIR/.env"
if ! sudo test -f "$ENV_FILE"; then
  sudo install -m 600 /dev/null "$ENV_FILE"
else
  sudo chmod 600 "$ENV_FILE"
fi

get_env_val() {
  local key="$1"
  sudo grep -E "^${key}=" "$ENV_FILE" 2>/dev/null | tail -n 1 | cut -d'=' -f2- | tr -d '\r' || true
}

set_env_val() {
  local key="$1"
  local val="$2"
  local tmp_env="/tmp/nha_tho_env_$$"
  (
    umask 077
    if sudo test -f "$ENV_FILE"; then
      sudo grep -Ev "^${key}=" "$ENV_FILE" > "$tmp_env" || true
    else
      : > "$tmp_env"
    fi
    printf '%s=%s\n' "$key" "$val" >> "$tmp_env"
    sudo mv "$tmp_env" "$ENV_FILE"
    sudo chmod 600 "$ENV_FILE"
  )
}

rand_hex() {
  local bytes="$1"
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$bytes"
  else
    head -c "$bytes" /dev/urandom | od -An -tx1 | tr -d ' \n'
  fi
}

CUR_PG_PASS="$(get_env_val POSTGRES_PASSWORD)"
if [ -z "$CUR_PG_PASS" ] || [ "$CUR_PG_PASS" = "nhatho_secret_2026" ]; then
  NEW_PG_PASS="$(rand_hex 24)"
  if sudo docker ps --format '{{.Names}}' | grep -qx 'nha-tho-web-postgres'; then
    echo "    Rotating live PostgreSQL role password away from legacy default..."
    sudo docker exec nha-tho-web-postgres sh -c "psql -U \"\${POSTGRES_USER:-nhatho}\" -d \"\${POSTGRES_DB:-nha_tho_web}\" -v ON_ERROR_STOP=1 -c \"ALTER USER \\\"\${POSTGRES_USER:-nhatho}\\\" WITH PASSWORD '${NEW_PG_PASS}';\"" >/dev/null
  fi
  set_env_val "POSTGRES_PASSWORD" "$NEW_PG_PASS"
fi

CUR_REDIS_PASS="$(get_env_val REDIS_PASSWORD)"
if [ -z "$CUR_REDIS_PASS" ]; then
  set_env_val "REDIS_PASSWORD" "$(rand_hex 24)"
fi

CUR_BROWSER_SECRET="$(get_env_val BROWSER_TOKEN_SECRET)"
if [ -z "$CUR_BROWSER_SECRET" ]; then
  set_env_val "BROWSER_TOKEN_SECRET" "$(rand_hex 32)"
fi

if [ -n "$DOMAIN_NAME" ]; then
  set_env_val "DOMAIN_NAME" "$DOMAIN_NAME"
fi

# Ensure non-root container user (node = UID 1000) owns writable bind-mounted directories
sudo chmod 700 "$APP_DIR/data/.secrets"
sudo chown -R 1000:1000 "$APP_DIR/data" "$APP_DIR/public/music"

if [ -n "$DOMAIN_NAME" ]; then
  echo ">>> Configuring Caddy automatic HTTPS + HSTS for domain: $DOMAIN_NAME"
  sudo tee "$APP_DIR/Caddyfile" >/dev/null <<EOF
${DOMAIN_NAME}, www.${DOMAIN_NAME} {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
	}
	request_body {
		max_size 50MB
	}
	reverse_proxy nha-tho-web:3889
}
EOF
elif [ ! -f "$APP_DIR/Caddyfile" ] && [ -f "$STAGE_DIR/deploy/Caddyfile.default" ]; then
  sudo cp -f "$STAGE_DIR/deploy/Caddyfile.default" "$APP_DIR/Caddyfile"
fi

echo ">>> [3/5] Rebuilding & restarting Docker containers (Postgres + Redis + Web + Caddy)..."
cd "$APP_DIR"
sudo docker compose up -d --build --remove-orphans

if [ -n "$DOMAIN_NAME" ]; then
  sudo docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile || sudo docker compose restart caddy
fi

echo ">>> [4/5] Pruning old unused Docker images & BuildKit cache..."
sudo docker image prune -af >/dev/null 2>&1 || true
sudo docker builder prune -f --keep-storage=512MB >/dev/null 2>&1 || true

echo ">>> [5/5] Verifying live health check..."
for i in $(seq 1 35); do
  if HEALTH_JSON="$(sudo docker exec nha-tho-web-3d node -e "fetch('http://127.0.0.1:3889/api/health').then(r=>r.text().then(t=>{if(!r.ok)process.exit(1);process.stdout.write(t)})).catch(()=>process.exit(1))" 2>/dev/null)"; then
    if [ -z "$DOMAIN_NAME" ]; then
      curl -fsS http://127.0.0.1/api/health >/dev/null 2>&1 || { sleep 2; continue; }
    fi
    echo "    Health OK: $HEALTH_JSON"
    sudo docker compose ps
    df -h / | tail -n 1 | awk '{print "    Disk usage: " $3 " / " $2 " (" $5 ")"}'
    exit 0
  fi
  sleep 2
done

echo "!!! Health check failed! Showing recent logs:"
sudo docker compose logs --tail=80
exit 1
