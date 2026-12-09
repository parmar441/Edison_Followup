#!/usr/bin/env bash
# set-render-env.sh — upload environment variables from local .env files to a Render service.
#
# Usage:
#   ./scripts/set-render-env.sh                          # uses atlas-credentials.env
#   ./scripts/set-render-env.sh atlas-credentials.env other.env
#
# Needs RENDER_API_KEY (Render > Account Settings > API Keys), in the environment or in .render.env.
# RENDER_SERVICE_ID is optional: if unset, the service is looked up by RENDER_SERVICE_NAME (default edison-followup).
# Existing variables with other names are left untouched; matching names are overwritten.
# Values are never printed.

set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
[ -f .render.env ] && set -a && . ./.render.env && set +a

: "${RENDER_API_KEY:?Set RENDER_API_KEY in .render.env (Render > Account Settings > API Keys)}"
SERVICE_NAME="${RENDER_SERVICE_NAME:-edison-followup}"
API="https://api.render.com/v1"
AUTH=(-H "Authorization: Bearer $RENDER_API_KEY" -H "Accept: application/json")

FILES=("$@")
[ ${#FILES[@]} -eq 0 ] && FILES=(atlas-credentials.env)

if [ -z "${RENDER_SERVICE_ID:-}" ]; then
  RENDER_SERVICE_ID=$(curl -fsS "${AUTH[@]}" "$API/services?name=$SERVICE_NAME&limit=20" \
    | python3 -c 'import sys,json
name=sys.argv[1]
for item in json.load(sys.stdin):
    s=item.get("service",item)
    if s.get("name")==name: print(s["id"]); break' "$SERVICE_NAME")
  [ -n "$RENDER_SERVICE_ID" ] || { echo "No Render service named '$SERVICE_NAME' found." >&2; exit 1; }
fi
echo "==> Service $SERVICE_NAME ($RENDER_SERVICE_ID)"

COUNT=0
for f in "${FILES[@]}"; do
  [ -f "$f" ] || { echo "Missing file: $f" >&2; exit 1; }
  # Parse KEY=VALUE lines (skip comments/blanks, strip optional quotes) and emit JSON per variable.
  while IFS=$'\t' read -r KEY BODY; do
    curl -fsS -o /dev/null -X PUT "${AUTH[@]}" -H "Content-Type: application/json" \
      "$API/services/$RENDER_SERVICE_ID/env-vars/$KEY" -d "$BODY"
    echo "   set $KEY"
    COUNT=$((COUNT + 1))
  done < <(python3 - "$f" <<'PY'
import sys, json, re
for line in open(sys.argv[1]):
    line = line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    k, v = line.split("=", 1)
    k = k.strip().removeprefix("export ").strip()
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        v = v[1:-1]
    if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", k) and v:
        print(k + "\t" + json.dumps({"value": v}))
PY
)
done

echo "==> Updated $COUNT variable(s). Redeploying so the app picks them up"
curl -fsS -o /dev/null -X POST "${AUTH[@]}" -H "Content-Type: application/json" \
  "$API/services/$RENDER_SERVICE_ID/deploys" -d '{"clearCache":"do_not_clear"}'
echo "==> Deploy started; check the Render dashboard for progress."
