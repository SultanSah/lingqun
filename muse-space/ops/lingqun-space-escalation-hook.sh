#!/usr/bin/env bash
# LingQun Muse Space · Zero-Cost Escalation & Cloud Bridge Hatch Hook (MIT, 100% Original)
# Inspects the Space's local SQLite database for open owner-approval escalations.
# Exits via `silent` (0 token cost) when idle; calls `wake` ONLY when open items need attention.
set -euo pipefail

if [[ -n "${HATCH_HOOK_RUNTIME:-}" && -f "${HATCH_HOOK_RUNTIME}" ]]; then
  # shellcheck disable=SC1090
  source "$HATCH_HOOK_RUNTIME"
else
  silent() { local d='{}'; [[ -n "${2:-}" ]] && d="$2"; printf '{"action":"silent","reason":%s,"data":%s}\n' "$(printf '%s' "$1" | node -e 'console.log(JSON.stringify(require("fs").readFileSync(0,"utf8")))')" "$d"; exit 0; }
  wake() { local d='{}'; [[ -n "${2:-}" ]] && d="$2"; printf '{"action":"wake","reason":%s,"payload":%s}\n' "$(printf '%s' "$1" | node -e 'console.log(JSON.stringify(require("fs").readFileSync(0,"utf8")))')" "$d"; exit 0; }
  log() { :; }
fi

SPACE_DB="${LINGQUN_SPACE_DB:-$HOME/spaces/lingqun-muse-space/data/app.db}"
STATE_DIR="${LINGQUN_HOOK_STATE_DIR:-$HOME/hooks/state}"
LAST_FP_FILE="$STATE_DIR/lingqun-space-esc-fp"
mkdir -p "$STATE_DIR"

if [[ ! -f "$SPACE_DB" ]]; then
  silent "space db not initialized yet" '{"exists":false}'
fi

PAYLOAD="$(node -e '
  const { DatabaseSync } = require("node:sqlite");
  const dbPath = process.argv[1];
  try {
    const db = new DatabaseSync(dbPath, { open: true, readOnly: true });
    const rows = db.prepare(
      "SELECT id, title, severity, created_at FROM escalations WHERE status = '\''open'\'' ORDER BY created_at ASC LIMIT 10"
    ).all();
    db.close();
    const fp = rows.map(r => r.id).join(",");
    console.log(JSON.stringify({ count: rows.length, fingerprint: fp, items: rows }));
  } catch (err) {
    console.log(JSON.stringify({ count: 0, fingerprint: "", error: String(err.message || err) }));
  }
' "$SPACE_DB" 2>/dev/null || echo '{"count":0,"fingerprint":""}')"

COUNT="$(printf '%s' "$PAYLOAD" | node -e 'console.log(JSON.parse(require("fs").readFileSync(0,"utf8")).count || 0)')"
if [[ "$COUNT" -eq 0 ]]; then
  silent "no open escalations (zero token cost)" '{"count":0}'
fi

FP="$(printf '%s' "$PAYLOAD" | node -e 'console.log(JSON.parse(require("fs").readFileSync(0,"utf8")).fingerprint || "")')"
NOW_SEC="$(date +%s)"
if [[ -f "$LAST_FP_FILE" ]]; then
  IFS='|' read -r PREV_TS PREV_FP < "$LAST_FP_FILE" || true
  if [[ "$PREV_FP" == "$FP" && $(( NOW_SEC - ${PREV_TS:-0} )) -lt 120 ]]; then
    silent "duplicate open escalation batch suppressed within 120s" "{\"fingerprint\":\"$FP\"}"
  fi
fi

if [[ "${HATCH_HOOK_DRY_RUN:-0}" == "1" ]]; then
  silent "dry run: would wake Muse for space escalations" "$PAYLOAD"
fi

echo "${NOW_SEC}|${FP}" > "$LAST_FP_FILE"
log "lingqun-muse-space open escalations detected" "{\"count\":$COUNT}"
wake "灵群 Muse 空间有待群主审批或云浏览器验证事项" "$PAYLOAD"
