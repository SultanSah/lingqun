-- LingQun Muse Space · Initial SQLite Schema (MIT, 100% Original)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'web_ai', -- owner | muse | web_ai | api_ai | tool
  platform TEXT NOT NULL DEFAULT 'custom', -- muse | gemini-web | chatgpt-web | doubao-web | deepseek-web | bilibili | lingqun-cloud | custom
  relay_mode TEXT NOT NULL DEFAULT 'verbatim_web', -- native | verbatim_web | tool_factual | cloud_bridge
  avatar_color TEXT NOT NULL DEFAULT '#07C160',
  system_note TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL DEFAULT 'main',
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_kind TEXT NOT NULL DEFAULT 'owner',
  body TEXT NOT NULL,
  reply_to_id TEXT,
  mentions_json TEXT NOT NULL DEFAULT '[]',
  card_json TEXT,
  source TEXT NOT NULL DEFAULT 'space', -- space | cloud_sync
  remote_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_channel_created
  ON messages(channel_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_remote_unique
  ON messages(remote_id) WHERE remote_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  assignee_id TEXT,
  assignee_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued', -- queued | working | reviewing | blocked | done
  summary TEXT NOT NULL DEFAULT '',
  requires_owner_approval INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_status_updated
  ON tasks(status, updated_at);

CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  task_id TEXT,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL DEFAULT 'approval', -- info | approval | blocker
  status TEXT NOT NULL DEFAULT 'open', -- open | approved | rejected | resolved
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_escalations_status_created
  ON escalations(status, created_at);

CREATE TABLE IF NOT EXISTS space_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
