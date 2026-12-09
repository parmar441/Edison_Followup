#!/usr/bin/env bash
# deploy.sh — commit & push to GitHub, then trigger (and watch) a Render deploy.
#
# Usage:
#   ./scripts/deploy.sh                    # commit message defaults to a timestamp
#   ./scripts/deploy.sh "my commit msg"
#
# Render config is read from the environment or from .render.env (git-ignored):
#   RENDER_DEPLOY_HOOK_URL   Service > Settings > Deploy Hook   (simplest), OR
#   RENDER_API_KEY + RENDER_SERVICE_ID                          (lets the script wait for the result)
#   SKIP_RENDER_TRIGGER=1    Only push; use when Render "Auto-Deploy" is on, so you don't deploy twice.

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
[ -f .render.env ] && set -a && . ./.render.env && set +a

BRANCH="${DEPLOY_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
MSG="${1:-Deploy $(date '+%Y-%m-%d %H:%M:%S')}"

red()   { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
info()  { printf '\033[36m==> %s\033[0m\n' "$*"; }

# ---------- 1. Stage, with a secrets guard ----------
info "Staging changes"
git add -A

LEAKS=$(git diff --cached --name-only | grep -Ei '(\.env$|\.env\.|credentials|secret|\.pem$|\.key$)' | grep -v '\.example$' || true)
if [ -n "$LEAKS" ]; then
  git reset -q
  red "Refusing to commit files that look like secrets:"
  echo "$LEAKS"
  red "Add them to .gitignore (or rename to *.example) and re-run."
  exit 1
fi

# Catch credentials pasted directly into code
if git diff --cached -U0 | grep -Eq 'mongodb(\+srv)?://[^:/@ ]+:[^@ ]+@'; then
  git reset -q
  red "A MongoDB URI with an embedded password is in the staged changes. Read it from an env var instead."
  exit 1
fi

# ---------- 2. Commit & push ----------
if git diff --cached --quiet; then
  info "Nothing new to commit"
else
  git commit -m "$MSG"
fi

info "Pushing to origin/$BRANCH"
git push -u origin "$BRANCH"
COMMIT=$(git rev-parse HEAD)
green "Pushed $COMMIT"

# ---------- 3. Trigger Render ----------
if [ "${SKIP_RENDER_TRIGGER:-0}" = "1" ]; then
  green "Push done; Render auto-deploy will pick it up."
  exit 0
fi

if [ -n "${RENDER_API_KEY:-}" ] && [ -n "${RENDER_SERVICE_ID:-}" ]; then
  info "Triggering Render deploy via API"
  RESP=$(curl -fsS -X POST "https://api.render.com/v1/services/$RENDER_SERVICE_ID/deploys" \
    -H "Authorization: Bearer $RENDER_API_KEY" \
    -H "Accept: application/json" -H "Content-Type: application/json" \
    -d "{\"clearCache\":\"do_not_clear\",\"commitId\":\"$COMMIT\"}")
  DEPLOY_ID=$(printf '%s' "$RESP" | python3 -c 'import sys,json; print(json.load(sys.stdin)["id"])')
  info "Deploy $DEPLOY_ID started; waiting for it to finish"

  while :; do
    sleep 10
    STATUS=$(curl -fsS "https://api.render.com/v1/services/$RENDER_SERVICE_ID/deploys/$DEPLOY_ID" \
      -H "Authorization: Bearer $RENDER_API_KEY" -H "Accept: application/json" \
      | python3 -c 'import sys,json; print(json.load(sys.stdin)["status"])')
    echo "   status: $STATUS"
    case "$STATUS" in
      live)                                         green "Deploy is live"; exit 0 ;;
      build_failed|update_failed|canceled|deactivated|pre_deploy_failed)
                                                    red "Deploy ended with: $STATUS (see Render logs)"; exit 1 ;;
    esac
  done

elif [ -n "${RENDER_DEPLOY_HOOK_URL:-}" ]; then
  info "Triggering Render deploy hook"
  curl -fsS -X POST "$RENDER_DEPLOY_HOOK_URL" >/dev/null
  green "Deploy triggered; follow progress in the Render dashboard."

else
  red "No Render config found. Set RENDER_DEPLOY_HOOK_URL, or RENDER_API_KEY + RENDER_SERVICE_ID, in .render.env"
  red "(or SKIP_RENDER_TRIGGER=1 if Auto-Deploy is enabled). Code was pushed."
  exit 1
fi
