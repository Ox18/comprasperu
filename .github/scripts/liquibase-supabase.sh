#!/usr/bin/env bash
# Corre Liquibase contra Supabase sin que la clave aparezca en el log.
#   DB_URL=postgresql://usuario:clave@host:5432/postgres  .github/scripts/liquibase-supabase.sh validate status update
set -euo pipefail
test -n "${DB_URL:-}" || { echo "Falta el secreto SUPABASE_POOLER_URL"; exit 1; }

# 1) Primero se ocultan la clave (decodificada) y el usuario en el log; recién después se usan.
# 2) Los valores no pasan por GITHUB_ENV ni por la línea de comandos: van a un archivo temporal de solo lectura.
VARS=$(mktemp); chmod 600 "$VARS"; trap 'rm -f "$VARS"' EXIT
python3 - "$VARS" <<'PY'
import os, shlex, sys, urllib.parse as u
p = u.urlsplit(os.environ["DB_URL"])
pw, user = u.unquote(p.password or ""), u.unquote(p.username or "")
for secret in (pw, user):
    if secret:
        sys.stdout.write("::add-mask::" + secret + "\n")
sys.stdout.flush()
url = f"jdbc:postgresql://{p.hostname}:{p.port or 5432}{p.path or '/postgres'}?sslmode={os.environ.get('PGSSLMODE', 'require')}"
with open(sys.argv[1], "w") as f:
    f.write(f"LIQUIBASE_COMMAND_URL={url}\nLIQUIBASE_COMMAND_USERNAME={user}\nLIQUIBASE_COMMAND_PASSWORD={pw}\n")
PY

for cmd in "$@"; do
  echo "::group::liquibase $cmd"
  docker run --rm --env-file "$VARS" -v "$PWD/db-core-comprasperu:/liquibase/changelog" "$LIQUIBASE_IMAGE" \
    --changelog-file=changelog.yaml --search-path=/liquibase/changelog "$cmd"
  echo "::endgroup::"
done
