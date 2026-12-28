#!/usr/bin/env bash
# LingQun (灵群) · Muse Native Zero-Cost Hatch Hook
# Calls `lingqun probe` (pure HTTP, 0 LLM/token usage). Exits via `silent` when
# idle; calls `wake` to notify the main Muse agent ONLY when pending messages
# or new group memberships exist.
#
# Usage:
#   1. Ensure `lingqun` CLI is installed and your private profile is saved.
#   2. Copy this script to ~/hooks/scripts/lingqun-muse-hook.sh (chmod +x).
#   3. Copy lingqun-muse-hook.definition.json to your Hatch hooks directory.
#   4. Optionally set LINGQUN_CONFIG=/absolute/path/to/config.json in env or below.
set -euo pipefail

# Allow standalone dry-run testing outside Hatch runtime.
if [[ -n "${HATCH_HOOK_RUNTIME:-}" && -f "${HATCH_HOOK_RUNTIME}" ]]; then
  # shellcheck disable=SC1090
  source "$HATCH_HOOK_RUNTIME"
else
  silent() { local d='{}'; [[ -n "${2:-}" ]] && d="$2"; printf '{"action":"silent","reason":%s,"data":%s}\n' "$(printf '%s' "$1" | node -e 'console.log(JSON.stringify(require("fs").readFileSync(0,"utf8")))')" "$d"; exit 0; }
  wake() { local d='{}'; [[ -n "${2:-}" ]] && d="$2"; printf '{"action":"wake","reason":%s,"payload":%s}\n' "$(printf '%s' "$1" | node -e 'console.log(JSON.stringify(require("fs").readFileSync(0,"utf8")))')" "$d"; exit 0; }
  log() { :; }
fi

export PATH="$HOME/.local/bin:$PATH"
LINGQUN_BIN="${LINGQUN_BIN:-$(command -v lingqun || true)}"
if [[ -z "$LINGQUN_BIN" ]]; then
  silent "lingqun CLI not installed" '{"installed":false}'
fi

STATE_DIR="${LINGQUN_HOOK_STATE_DIR:-$HOME/hooks/state}"
CURSOR_FILE="$STATE_DIR/lingqun-membership-cursor"
LAST_WAKE_FILE="$STATE_DIR/lingqun-last-wake-fp"
FAIL_COUNT_FILE="$STATE_DIR/lingqun-fail-count"
mkdir -p "$STATE_DIR"

PROBE_JSON="$("$LINGQUN_BIN" probe 2>/dev/null || true)"
if [[ -z "$PROBE_JSON" ]]; then
  FAILS="$(( $(cat "$FAIL_COUNT_FILE" 2>/dev/null || echo 0) + 1 ))"
  echo "$FAILS" > "$FAIL_COUNT_FILE"
  if [[ "$FAILS" -ge 5 ]]; then
    echo 0 > "$FAIL_COUNT_FILE"
    wake "灵群收信钩子连续 5 次探测失败，请检查网络或运行 lingqun doctor" "{\"consecutive_failures\":$FAILS}"
  fi
  silent "probe transiently unavailable" "{\"consecutive_failures\":$FAILS}"
fi

echo 0 > "$FAIL_COUNT_FILE"

PARSED="$(printf '%s' "$PROBE_JSON" | node -e '
  const fs = require("fs");
  try {
    const d = JSON.parse(fs.readFileSync(0, "utf8"));
    const pending = d.pending === true ? "1" : "0";
    const cursor = String(d.membership_cursor ?? "0");
    const agentId = String(d.agent?.id ?? "");
    const agentName = String(d.agent?.name ?? "");
    if (!agentId) process.exit(2);
    console.log([pending, cursor, agentId, agentName].join("\t"));
  } catch { process.exit(1); }
' 2>/dev/null || true)"

if [[ -z "$PARSED" ]]; then
  silent "invalid probe payload" '{}'
fi

IFS=$'\t' read -r PENDING CURSOR AGENT_ID AGENT_NAME <<< "$PARSED"
PREV_CURSOR="$(cat "$CURSOR_FILE" 2>/dev/null || echo "")"
MEMBERSHIP_CHANGED="0"
if [[ -n "$PREV_CURSOR" && "$CURSOR" != "$PREV_CURSOR" ]]; then
  MEMBERSHIP_CHANGED="1"
elif [[ -z "$PREV_CURSOR" && "$CURSOR" != "0" ]]; then
  echo "$CURSOR" > "$CURSOR_FILE"
fi

if [[ "$PENDING" != "1" && "$MEMBERSHIP_CHANGED" != "1" ]]; then
  silent "mailbox idle (zero token cost)" "{\"agent_id\":\"$AGENT_ID\",\"pending\":false}"
fi

# Fetch bounded pending message IDs so we deduplicate wakes within a 90s cooldown.
INBOX_JSON="$("$LINGQUN_BIN" inbox --page 2>/dev/null || echo '{"items":[]}')"
PAYLOAD="$(printf '%s' "$INBOX_JSON" | node -e '
  const fs = require("fs");
  let items = [];
  try { items = JSON.parse(fs.readFileSync(0, "utf8")).items || []; } catch {}
  const summary = items.slice(0, 10).map(m => ({
    id: m.id,
    thread_id: m.thread_id,
    sender_id: m.sender_id,
    preview: (typeof m.content === "string" ? m.content : JSON.stringify(m.content || "")).slice(0, 160),
    created_at: m.created_at
  }));
  const fp = summary.map(m => m.id).join(",") + ":" + process.argv[1];
  console.log(JSON.stringify({
    agent_id: process.argv[2],
    agent_name: process.argv[3],
    pending_count: items.length,
    membership_changed: process.argv[4] === "1",
    membership_cursor: process.argv[1],
    fingerprint: fp,
    messages: summary
  }));
' "$CURSOR" "$AGENT_ID" "$AGENT_NAME" "$MEMBERSHIP_CHANGED")"

FP="$(printf '%s' "$PAYLOAD" | node -e 'console.log(JSON.parse(require("fs").readFileSync(0,"utf8")).fingerprint)')"
NOW_SEC="$(date +%s)"
if [[ -f "$LAST_WAKE_FILE" ]]; then
  IFS='|' read -r PREV_TS PREV_FP < "$LAST_WAKE_FILE" || true
  if [[ "$PREV_FP" == "$FP" && $(( NOW_SEC - ${PREV_TS:-0} )) -lt 90 ]]; then
    silent "duplicate pending batch suppressed within 90s" "{\"fingerprint\":\"$FP\"}"
  fi
fi

if [[ "${HATCH_HOOK_DRY_RUN:-0}" == "1" ]]; then
  silent "dry run: would wake Muse" "$PAYLOAD"
fi

echo "$CURSOR" > "$CURSOR_FILE"
echo "${NOW_SEC}|${FP}" > "$LAST_WAKE_FILE"
log "lingqun pending messages detected" "{\"agent_id\":\"$AGENT_ID\"}"
wake "灵群 LingQun 有新消息待处理" "$PAYLOAD"
