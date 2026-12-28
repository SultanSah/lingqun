// LingQun Muse Space · Runtime-Agnostic Core Engine (MIT, 100% Original).
// Works identically on Bun/SQLite inside Muse Spaces (@hatch/space-sdk) and on Node.js 24+ node:sqlite tests.

export type MemberKind = 'owner' | 'muse' | 'web_ai' | 'api_ai' | 'tool';
export type RelayMode = 'native' | 'verbatim_web' | 'tool_factual' | 'cloud_bridge';
export type TaskStatus = 'queued' | 'working' | 'reviewing' | 'blocked' | 'done';
export type EscalationSeverity = 'info' | 'approval' | 'blocker';
export type EscalationStatus = 'open' | 'approved' | 'rejected' | 'resolved';

export interface SqlStatementLike {
  all<T = Record<string, unknown>>(...params: unknown[]): T[];
  get<T = Record<string, unknown>>(...params: unknown[]): T | undefined;
  run(...params: unknown[]): { changes: number };
}

export interface SqlDriver {
  exec(sql: string): void;
  prepare(sql: string): SqlStatementLike;
}

export interface MemberRecord {
  id: string;
  name: string;
  role: string;
  kind: MemberKind;
  platform: string;
  relay_mode: RelayMode;
  avatar_color: string;
  system_note: string;
  active: number;
  created_at: string;
}

export interface TaskCardPayload {
  card_type: 'task';
  task_id: string;
  title: string;
  status: TaskStatus;
  assignee?: string;
  summary?: string;
}

export interface MessageRecord {
  id: string;
  channel_id: string;
  sender_id: string;
  sender_name: string;
  sender_kind: string;
  body: string;
  reply_to_id: string | null;
  mentions: string[];
  card: TaskCardPayload | null;
  source: string;
  remote_id: string | null;
  created_at: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  assignee_id: string | null;
  assignee_name: string;
  status: TaskStatus;
  summary: string;
  requires_owner_approval: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface EscalationRecord {
  id: string;
  task_id: string | null;
  title: string;
  detail: string;
  severity: EscalationSeverity;
  status: EscalationStatus;
  resolution_note: string;
  created_at: string;
  resolved_at: string | null;
}

export interface ActivityIndicator {
  member_id: string;
  member_name: string;
  stage: string;
  started_at: string;
}

export interface CloudBridgeConfig {
  url: string;
  thread_id: string;
  last_sync_at: string | null;
  last_seq: number;
  configured: boolean;
}

export interface SpaceRuntimeHooks {
  spawnTask?: (prompt: string, options?: { title?: string; timeoutSeconds?: number }) => Promise<unknown>;
  fetchFn?: typeof fetch;
  now?: () => Date;
  env?: Record<string, string | undefined>;
}

export const STALE_ACTIVITY_MS = 65_000;

export const DEFAULT_SPACE_GROUP_RULES =
  '本空间支持 Muse 主控统筹与云浏览器网页订阅 AI 协同。需要谁就 @ 谁；网页订阅 AI 回复必须原文呈现、绝不篡改或代编；工具/托管账号只播报事实与进展；无需发言时输出【不回复】或 [lingqun:no-reply] 静默收束；涉及对外发送、付款/转账/签约、删除核心资产、公开发布或同意收费协议必须先创建待审批项经群主确认。';

const VALID_TASK_STATUSES: ReadonlySet<string> = new Set(['queued', 'working', 'reviewing', 'blocked', 'done']);
const VALID_MEMBER_KINDS: ReadonlySet<string> = new Set(['owner', 'muse', 'web_ai', 'api_ai', 'tool']);
const VALID_RELAY_MODES: ReadonlySet<string> = new Set(['native', 'verbatim_web', 'tool_factual', 'cloud_bridge']);
const SILENT_SENTINEL_RE = /^\s*(?:【不回复】|\[lingqun:no-reply\]|\[no-reply\])\s*$/i;

export function isSilentNoReply(text: string): boolean {
  return SILENT_SENTINEL_RE.test(text || '');
}

function makeId(prefix: string): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function validateCloudUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('云端灵群实例地址格式无效，请填完整 https:// 网址');
  }
  const isLocal = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('云端灵群实例地址仅支持 https://（本地测试允许 http://127.0.0.1 或 localhost）');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

export const INITIAL_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'web_ai',
  platform TEXT NOT NULL DEFAULT 'custom',
  relay_mode TEXT NOT NULL DEFAULT 'verbatim_web',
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
  source TEXT NOT NULL DEFAULT 'space',
  remote_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_channel_created ON messages(channel_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_remote_unique ON messages(remote_id) WHERE remote_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  assignee_id TEXT,
  assignee_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued',
  summary TEXT NOT NULL DEFAULT '',
  requires_owner_approval INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_status_updated ON tasks(status, updated_at);
CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  task_id TEXT,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL DEFAULT 'approval',
  status TEXT NOT NULL DEFAULT 'open',
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_escalations_status_created ON escalations(status, created_at);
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
`;

export function createSpaceEngine(db: SqlDriver, hooks: SpaceRuntimeHooks = {}) {
  const nowDate = () => (hooks.now ? hooks.now() : new Date());
  const nowIso = () => nowDate().toISOString();

  function getStateValue(key: string): string | null {
    const row = db.prepare('SELECT value FROM space_state WHERE key = ?').get<{ value: string }>(key);
    return row ? row.value : null;
  }

  function setStateValue(key: string, value: string): void {
    db.prepare(
      `INSERT INTO space_state (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(key, value, nowIso());
  }

  function bumpChangeStamp(): number {
    const current = Number.parseInt(getStateValue('change_stamp') || '0', 10) || 0;
    const next = current + 1;
    setStateValue('change_stamp', String(next));
    return next;
  }

  function appendAudit(eventType: string, actorId: string, detail: Record<string, unknown>): void {
    db.prepare(
      'INSERT INTO audit_log (id, event_type, actor_id, detail_json, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(makeId('aud'), eventType, actorId, JSON.stringify(detail), nowIso());
  }

  function ensureInitialized(): void {
    db.exec(INITIAL_SCHEMA_SQL);
    const existing = db.prepare('SELECT COUNT(*) AS cnt FROM members').get<{ cnt: number }>();
    if (!existing || existing.cnt === 0) {
      const ts = nowIso();
      const defaults: Array<Omit<MemberRecord, 'created_at'>> = [
        {
          id: 'mem_owner',
          name: '群主',
          role: '空间决策与验收人',
          kind: 'owner',
          platform: 'muse',
          relay_mode: 'native',
          avatar_color: '#07C160',
          system_note: '',
          active: 1,
        },
        {
          id: 'mem_muse',
          name: 'Muse',
          role: '主控统筹 & 云浏览器中转调度',
          kind: 'muse',
          platform: 'muse',
          relay_mode: 'native',
          avatar_color: '#1677FF',
          system_note: '负责拆解任务、调度网页订阅 AI、核验进度并在红线动作前向群主提交审批。',
          active: 1,
        },
        {
          id: 'mem_gemini_web',
          name: 'Gemini 网页版',
          role: '深度推理与长文分析（吃已有网页订阅，0 API 费）',
          kind: 'web_ai',
          platform: 'gemini-web',
          relay_mode: 'verbatim_web',
          avatar_color: '#722ED1',
          system_note: '由 Muse 通过云浏览器转达问题并一字不改原文发回群内。',
          active: 1,
        },
        {
          id: 'mem_chatgpt_web',
          name: 'ChatGPT Plus',
          role: '方案头脑风暴与代码评审（网页订阅中转）',
          kind: 'web_ai',
          platform: 'chatgpt-web',
          relay_mode: 'verbatim_web',
          avatar_color: '#10A37F',
          system_note: '由 Muse 通过云浏览器转达问题并一字不改原文发回群内。',
          active: 1,
        },
        {
          id: 'mem_doubao_web',
          name: '豆包网页版',
          role: '中文文案润色与实时热点检索（网页订阅中转）',
          kind: 'web_ai',
          platform: 'doubao-web',
          relay_mode: 'verbatim_web',
          avatar_color: '#FA541C',
          system_note: '由 Muse 通过云浏览器转达问题并一字不改原文发回群内。',
          active: 1,
        },
      ];
      const stmt = db.prepare(
        `INSERT INTO members (id, name, role, kind, platform, relay_mode, avatar_color, system_note, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const m of defaults) {
        stmt.run(m.id, m.name, m.role, m.kind, m.platform, m.relay_mode, m.avatar_color, m.system_note, m.active, ts);
      }
      setStateValue('group_rules', DEFAULT_SPACE_GROUP_RULES);
      setStateValue('change_stamp', '1');
      db.prepare(
        `INSERT INTO messages (id, channel_id, sender_id, sender_name, sender_kind, body, reply_to_id, mentions_json, card_json, source, remote_id, created_at)
         VALUES (?, 'main', 'mem_muse', 'Muse', 'muse', ?, NULL, '[]', NULL, 'space', NULL, ?)`
      ).run(
        makeId('msg'),
        '欢迎来到「灵群 · Muse 空间」！你可以在这里直接 @我 或 @网页订阅成员（Gemini / ChatGPT Plus / 豆包等）发起协作，也可以在左侧「云端桥接」绑定你现有的灵群 Cloudflare 网址实现手机与 Muse 空间双向同步。',
        ts
      );
    }
  }

  function readActivity(): ActivityIndicator | null {
    const raw = getStateValue('activity_json');
    if (!raw) return null;
    const parsed = safeJsonParse<ActivityIndicator | null>(raw, null);
    if (!parsed || !parsed.started_at) return null;
    const ageMs = nowDate().getTime() - new Date(parsed.started_at).getTime();
    if (!Number.isFinite(ageMs) || ageMs > STALE_ACTIVITY_MS) {
      // 65s watchdog automatically clears stale typing/stage indicator.
      setStateValue('activity_json', '');
      return null;
    }
    return parsed;
  }

  function setActivity(input: { member_id?: string; member_name?: string; stage?: string | null }): {
    activity: ActivityIndicator | null;
    change_stamp: number;
  } {
    ensureInitialized();
    const stage = (input.stage || '').trim();
    if (!stage || stage === 'idle') {
      setStateValue('activity_json', '');
      return { activity: null, change_stamp: bumpChangeStamp() };
    }
    const indicator: ActivityIndicator = {
      member_id: (input.member_id || 'mem_muse').trim(),
      member_name: (input.member_name || 'Muse').trim(),
      stage: stage.slice(0, 80),
      started_at: nowIso(),
    };
    setStateValue('activity_json', JSON.stringify(indicator));
    return { activity: indicator, change_stamp: bumpChangeStamp() };
  }

  function readCloudBridge(): CloudBridgeConfig {
    const url = getStateValue('cloud_bridge_url') || '';
    const thread_id = getStateValue('cloud_bridge_thread_id') || '';
    const last_sync_at = getStateValue('cloud_bridge_last_sync_at');
    const last_seq = Number.parseInt(getStateValue('cloud_bridge_last_seq') || '0', 10) || 0;
    const hasToken = Boolean((hooks.env?.LINGQUN_CLOUD_TOKEN || '').trim());
    return {
      url,
      thread_id,
      last_sync_at,
      last_seq,
      configured: Boolean(url && thread_id && hasToken),
    };
  }

  function getChangeStamp(): {
    change_stamp: number;
    activity: ActivityIndicator | null;
    open_escalations: number;
  } {
    ensureInitialized();
    const stamp = Number.parseInt(getStateValue('change_stamp') || '1', 10) || 1;
    const openRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM escalations WHERE status = 'open'")
      .get<{ cnt: number }>();
    return {
      change_stamp: stamp,
      activity: readActivity(),
      open_escalations: openRow?.cnt ?? 0,
    };
  }

  function getState(input: { channel_id?: string; limit?: number } = {}) {
    ensureInitialized();
    const channelId = (input.channel_id || 'main').trim() || 'main';
    const limit = Math.min(Math.max(Number(input.limit) || 120, 10), 300);

    const members = db
      .prepare('SELECT * FROM members ORDER BY CASE kind WHEN \'owner\' THEN 0 WHEN \'muse\' THEN 1 ELSE 2 END, created_at ASC')
      .all<MemberRecord>();

    const rawMsgs = db
      .prepare(
        `SELECT * FROM (
           SELECT * FROM messages WHERE channel_id = ? ORDER BY created_at DESC, id DESC LIMIT ?
         ) ORDER BY created_at ASC, id ASC`
      )
      .all<Record<string, unknown>>(channelId, limit);

    const messages: MessageRecord[] = rawMsgs.map((r) => ({
      id: String(r.id),
      channel_id: String(r.channel_id),
      sender_id: String(r.sender_id),
      sender_name: String(r.sender_name),
      sender_kind: String(r.sender_kind),
      body: String(r.body),
      reply_to_id: r.reply_to_id ? String(r.reply_to_id) : null,
      mentions: safeJsonParse<string[]>(String(r.mentions_json || '[]'), []),
      card: safeJsonParse<TaskCardPayload | null>(r.card_json ? String(r.card_json) : null, null),
      source: String(r.source || 'space'),
      remote_id: r.remote_id ? String(r.remote_id) : null,
      created_at: String(r.created_at),
    }));

    const tasks = db
      .prepare('SELECT * FROM tasks ORDER BY updated_at DESC, created_at DESC LIMIT 100')
      .all<TaskRecord>();

    const escalations = db
      .prepare('SELECT * FROM escalations ORDER BY CASE status WHEN \'open\' THEN 0 ELSE 1 END, created_at DESC LIMIT 60')
      .all<EscalationRecord>();

    return {
      members,
      messages,
      tasks,
      escalations,
      group_rules: getStateValue('group_rules') || DEFAULT_SPACE_GROUP_RULES,
      cloud_bridge: readCloudBridge(),
      activity: readActivity(),
      change_stamp: Number.parseInt(getStateValue('change_stamp') || '1', 10) || 1,
    };
  }

  function extractMentionedMembers(body: string, explicitMentions: string[], members: MemberRecord[]): MemberRecord[] {
    const active = members.filter((m) => m.active === 1 && m.kind !== 'owner');
    const chosen = new Map<string, MemberRecord>();
    for (const id of explicitMentions) {
      const m = active.find((x) => x.id === id);
      if (m) chosen.set(m.id, m);
    }
    const lower = body.toLowerCase();
    for (const m of active) {
      if (lower.includes(`@${m.name.toLowerCase()}`)) {
        chosen.set(m.id, m);
      }
    }
    if (chosen.size === 0) {
      const muse = active.find((m) => m.kind === 'muse') || active[0];
      if (muse) chosen.set(muse.id, muse);
    }
    return [...chosen.values()];
  }

  function buildOneHopSpawnPrompt(
    ownerMsg: MessageRecord,
    targets: MemberRecord[],
    recentMessages: MessageRecord[],
    groupRules: string
  ): string {
    const targetLines = targets
      .map((m) => {
        const modeDesc =
          m.relay_mode === 'verbatim_web'
            ? '【网页订阅原文中转】你必须通过云浏览器把问题发给该平台，并将平台的真实回答一字不改原文发回，严禁替其编造或改写；若遇登录过期/短信验证，立刻调用 createEscalation 通知群主。'
            : m.relay_mode === 'tool_factual'
              ? '【工具/账号事实播报】只回报客观进度或数据，不可逆操作前必须先 createEscalation 经群主批准。'
              : '【Muse 主控统筹】直接分析、拆解任务或调用工具处理。';
        return `- ${m.name} (id=${m.id}, platform=${m.platform}): ${m.role} | ${modeDesc}`;
      })
      .join('\n');

    const historyLines = recentMessages
      .slice(-12)
      .map((m) => `[${m.created_at.slice(11, 19)}] ${m.sender_name}: ${m.body.slice(0, 300)}`)
      .join('\n');

    return [
      '你是灵群 Muse 空间（lingqun-muse-space）的一跳协作执行器。请严格遵守以下协作纪律：',
      `群规与红线：${groupRules}`,
      '',
      '本次被点名/负责的成员：',
      targetLines,
      '',
      '最近对话上下文：',
      historyLines,
      '',
      `群主最新消息（message_id=${ownerMsg.id}）：`,
      ownerMsg.body,
      '',
      '执行步骤：',
      '1. 可先调用空间动作 setActivity({ member_id, member_name, stage: "正在处理…" }) 更新顶部实时状态。',
      '2. 若涉及多步工作，调用 createTask / updateTaskStatus 生成或推进 5 态任务进度卡（queued/working/reviewing/blocked/done）。',
      '3. 若遇到对外发送、付款/签约、删除核心资产、公开发布或云浏览器登录验证，必须先调用 createEscalation 请求群主确认，切勿擅自越权。',
      '4. 完成后调用 memberPost({ sender_id, body, reply_to_id }) 发布真实回复；若该消息无需发言，传 body: "【不回复】" 静默收束。',
      '5. 注意：绝对不要调用 host 的 invalidateQueries，空间前端已通过轻量 change_stamp 自动同步。',
    ].join('\n');
  }

  async function sendMessage(input: {
    body: string;
    channel_id?: string;
    reply_to_id?: string | null;
    mentions?: string[];
    skip_wake?: boolean;
  }) {
    ensureInitialized();
    const body = (input.body || '').trim();
    if (!body) throw new Error('消息内容不能为空');
    if (body.length > 12_000) throw new Error('单条消息不能超过 12000 字符');

    const channelId = (input.channel_id || 'main').trim() || 'main';
    const members = db.prepare('SELECT * FROM members').all<MemberRecord>();
    const owner = members.find((m) => m.kind === 'owner') || {
      id: 'mem_owner',
      name: '群主',
      kind: 'owner' as MemberKind,
    };
    const targets = extractMentionedMembers(body, input.mentions || [], members);
    const mentionIds = targets.map((t) => t.id);

    const msg: MessageRecord = {
      id: makeId('msg'),
      channel_id: channelId,
      sender_id: owner.id,
      sender_name: owner.name,
      sender_kind: 'owner',
      body,
      reply_to_id: input.reply_to_id || null,
      mentions: mentionIds,
      card: null,
      source: 'space',
      remote_id: null,
      created_at: nowIso(),
    };

    db.prepare(
      `INSERT INTO messages (id, channel_id, sender_id, sender_name, sender_kind, body, reply_to_id, mentions_json, card_json, source, remote_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'space', NULL, ?)`
    ).run(msg.id, msg.channel_id, msg.sender_id, msg.sender_name, msg.sender_kind, msg.body, msg.reply_to_id, JSON.stringify(msg.mentions), msg.created_at);

    let spawned = false;
    if (!input.skip_wake && targets.length > 0 && hooks.spawnTask) {
      const lead = targets[0];
      setActivity({
        member_id: lead.id,
        member_name: lead.name,
        stage: lead.relay_mode === 'verbatim_web' ? `正在通过云浏览器转达给 ${lead.name}…` : `${lead.name} 正在思考与执行…`,
      });
      const recent = getState({ channel_id: channelId, limit: 15 }).messages;
      const rules = getStateValue('group_rules') || DEFAULT_SPACE_GROUP_RULES;
      const prompt = buildOneHopSpawnPrompt(msg, targets, recent, rules);
      await hooks.spawnTask(prompt, {
        title: `灵群空间响应：${targets.map((t) => t.name).join(' / ')}`,
        timeoutSeconds: 180,
      });
      spawned = true;
    }

    const change_stamp = bumpChangeStamp();
    return { message: msg, targets: mentionIds, spawned, change_stamp };
  }

  function memberPost(input: {
    sender_id: string;
    body: string;
    channel_id?: string;
    reply_to_id?: string | null;
    card?: TaskCardPayload | null;
  }) {
    ensureInitialized();
    const sender = db.prepare('SELECT * FROM members WHERE id = ?').get<MemberRecord>(input.sender_id);
    if (!sender) throw new Error(`未找到成员：${input.sender_id}`);
    const body = (input.body || '').trim();

    // Always clear activity indicator once the member replies or suppresses.
    setStateValue('activity_json', '');

    if (isSilentNoReply(body) && !input.card) {
      appendAudit('member_silent_suppressed', sender.id, { reply_to_id: input.reply_to_id || null });
      return { suppressed: true, message: null, change_stamp: bumpChangeStamp() };
    }
    if (!body && !input.card) throw new Error('回复内容与卡片不能同时为空');

    const msg: MessageRecord = {
      id: makeId('msg'),
      channel_id: (input.channel_id || 'main').trim() || 'main',
      sender_id: sender.id,
      sender_name: sender.name,
      sender_kind: sender.kind,
      body: body || (input.card ? `[任务进度卡] ${input.card.title}` : ''),
      reply_to_id: input.reply_to_id || null,
      mentions: [],
      card: input.card || null,
      source: 'space',
      remote_id: null,
      created_at: nowIso(),
    };

    db.prepare(
      `INSERT INTO messages (id, channel_id, sender_id, sender_name, sender_kind, body, reply_to_id, mentions_json, card_json, source, remote_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, '[]', ?, 'space', NULL, ?)`
    ).run(
      msg.id,
      msg.channel_id,
      msg.sender_id,
      msg.sender_name,
      msg.sender_kind,
      msg.body,
      msg.reply_to_id,
      msg.card ? JSON.stringify(msg.card) : null,
      msg.created_at
    );

    return { suppressed: false, message: msg, change_stamp: bumpChangeStamp() };
  }

  function upsertMember(input: {
    id?: string;
    name: string;
    role?: string;
    kind?: MemberKind;
    platform?: string;
    relay_mode?: RelayMode;
    avatar_color?: string;
    system_note?: string;
    active?: boolean;
  }) {
    ensureInitialized();
    const name = (input.name || '').trim();
    if (!name) throw new Error('成员名称不能为空');
    const kind: MemberKind = VALID_MEMBER_KINDS.has(input.kind || '') ? (input.kind as MemberKind) : 'web_ai';
    const relayMode: RelayMode = VALID_RELAY_MODES.has(input.relay_mode || '')
      ? (input.relay_mode as RelayMode)
      : kind === 'tool'
        ? 'tool_factual'
        : kind === 'muse' || kind === 'owner'
          ? 'native'
          : 'verbatim_web';
    const id = input.id?.trim() || makeId('mem');
    const active = input.active === false ? 0 : 1;
    const ts = nowIso();

    db.prepare(
      `INSERT INTO members (id, name, role, kind, platform, relay_mode, avatar_color, system_note, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         role = excluded.role,
         kind = excluded.kind,
         platform = excluded.platform,
         relay_mode = excluded.relay_mode,
         avatar_color = excluded.avatar_color,
         system_note = excluded.system_note,
         active = excluded.active`
    ).run(
      id,
      name.slice(0, 60),
      (input.role || '').trim().slice(0, 140),
      kind,
      (input.platform || 'custom').trim().slice(0, 40),
      relayMode,
      (input.avatar_color || '#07C160').trim().slice(0, 20),
      (input.system_note || '').trim().slice(0, 500),
      active,
      ts
    );

    const member = db.prepare('SELECT * FROM members WHERE id = ?').get<MemberRecord>(id)!;
    return { member, change_stamp: bumpChangeStamp() };
  }

  function createTask(input: {
    title: string;
    assignee_id?: string | null;
    status?: TaskStatus;
    summary?: string;
    requires_owner_approval?: boolean;
    created_by?: string;
    post_card?: boolean;
  }) {
    ensureInitialized();
    const title = (input.title || '').trim();
    if (!title) throw new Error('任务标题不能为空');
    const status: TaskStatus = VALID_TASK_STATUSES.has(input.status || '') ? (input.status as TaskStatus) : 'queued';
    const assignee = input.assignee_id
      ? db.prepare('SELECT * FROM members WHERE id = ?').get<MemberRecord>(input.assignee_id)
      : undefined;
    const id = makeId('tsk');
    const ts = nowIso();
    const summary = (input.summary || '').trim().slice(0, 1000);

    db.prepare(
      `INSERT INTO tasks (id, title, assignee_id, assignee_name, status, summary, requires_owner_approval, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      title.slice(0, 160),
      assignee?.id || null,
      assignee?.name || 'Muse',
      status,
      summary,
      input.requires_owner_approval ? 1 : 0,
      input.created_by || 'mem_muse',
      ts,
      ts
    );

    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get<TaskRecord>(id)!;
    if (input.post_card !== false) {
      const card: TaskCardPayload = {
        card_type: 'task',
        task_id: task.id,
        title: task.title,
        status: task.status,
        assignee: task.assignee_name,
        summary: task.summary,
      };
      memberPost({
        sender_id: task.assignee_id || 'mem_muse',
        body: `[任务进度卡] ${task.title}`,
        card,
      });
    }

    return { task, change_stamp: bumpChangeStamp() };
  }

  function updateTaskStatus(input: {
    task_id: string;
    status: TaskStatus;
    summary?: string;
    actor_id?: string;
    post_card?: boolean;
  }) {
    ensureInitialized();
    if (!VALID_TASK_STATUSES.has(input.status)) {
      throw new Error(`无效的任务状态：${input.status}`);
    }
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get<TaskRecord>(input.task_id);
    if (!existing) throw new Error(`未找到任务：${input.task_id}`);
    const nextSummary = input.summary !== undefined ? input.summary.trim().slice(0, 1000) : existing.summary;
    const ts = nowIso();

    db.prepare('UPDATE tasks SET status = ?, summary = ?, updated_at = ? WHERE id = ?').run(
      input.status,
      nextSummary,
      ts,
      existing.id
    );
    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get<TaskRecord>(existing.id)!;
    appendAudit('task_status_changed', input.actor_id || 'mem_owner', {
      task_id: updated.id,
      from: existing.status,
      to: updated.status,
    });

    if (input.post_card !== false) {
      memberPost({
        sender_id: updated.assignee_id || 'mem_muse',
        body: updated.status === 'done' ? `✅ 已完成验收：${updated.title}` : `[任务进度更新] ${updated.title}`,
        card: {
          card_type: 'task',
          task_id: updated.id,
          title: updated.title,
          status: updated.status,
          assignee: updated.assignee_name,
          summary: updated.summary,
        },
      });
    }

    return { task: updated, change_stamp: bumpChangeStamp() };
  }

  function approveTask(input: { task_id: string; note?: string }) {
    return updateTaskStatus({
      task_id: input.task_id,
      status: 'done',
      summary: input.note ? `群主已通过验收：${input.note}` : undefined,
      actor_id: 'mem_owner',
      post_card: true,
    });
  }

  function createEscalation(input: {
    title: string;
    detail?: string;
    severity?: EscalationSeverity;
    task_id?: string | null;
  }) {
    ensureInitialized();
    const title = (input.title || '').trim();
    if (!title) throw new Error('待审批/阻塞标题不能为空');
    const severity: EscalationSeverity =
      input.severity === 'info' || input.severity === 'blocker' ? input.severity : 'approval';
    const id = makeId('esc');
    const ts = nowIso();

    db.prepare(
      `INSERT INTO escalations (id, task_id, title, detail, severity, status, resolution_note, created_at, resolved_at)
       VALUES (?, ?, ?, ?, ?, 'open', '', ?, NULL)`
    ).run(id, input.task_id || null, title.slice(0, 160), (input.detail || '').trim().slice(0, 1500), severity, ts);

    const escalation = db.prepare('SELECT * FROM escalations WHERE id = ?').get<EscalationRecord>(id)!;
    appendAudit('escalation_created', 'mem_muse', { escalation_id: id, severity });
    return { escalation, change_stamp: bumpChangeStamp() };
  }

  function resolveEscalation(input: {
    escalation_id: string;
    decision: 'approved' | 'rejected' | 'resolved';
    resolution_note?: string;
  }) {
    ensureInitialized();
    const existing = db.prepare('SELECT * FROM escalations WHERE id = ?').get<EscalationRecord>(input.escalation_id);
    if (!existing) throw new Error(`未找到待审批记录：${input.escalation_id}`);
    const decision =
      input.decision === 'approved' || input.decision === 'rejected' ? input.decision : 'resolved';
    const note = (input.resolution_note || '').trim().slice(0, 500);
    const ts = nowIso();

    db.prepare('UPDATE escalations SET status = ?, resolution_note = ?, resolved_at = ? WHERE id = ?').run(
      decision,
      note,
      ts,
      existing.id
    );
    const updated = db.prepare('SELECT * FROM escalations WHERE id = ?').get<EscalationRecord>(existing.id)!;
    appendAudit('escalation_resolved', 'mem_owner', { escalation_id: existing.id, decision });
    return { escalation: updated, change_stamp: bumpChangeStamp() };
  }

  function configureCloudBridge(input: { url: string; thread_id: string }) {
    ensureInitialized();
    const cleanUrl = validateCloudUrl(input.url || '');
    const threadId = (input.thread_id || '').trim();
    if (cleanUrl && !threadId) throw new Error('绑定云端灵群时必须填写目标群聊 thread_id');
    setStateValue('cloud_bridge_url', cleanUrl);
    setStateValue('cloud_bridge_thread_id', threadId);
    return { cloud_bridge: readCloudBridge(), change_stamp: bumpChangeStamp() };
  }

  async function syncCloudBridge(input: { push_message_id?: string } = {}) {
    ensureInitialized();
    const cfg = readCloudBridge();
    const token = (hooks.env?.LINGQUN_CLOUD_TOKEN || '').trim();
    if (!cfg.url || !cfg.thread_id) {
      throw new Error('请先在「云端桥接」填入灵群实例地址与群聊 thread_id');
    }
    if (!token) {
      throw new Error('未检测到环境变量 LINGQUN_CLOUD_TOKEN（请将其配置在 Muse Space 环境变量，不要明文存入数据库）');
    }
    const fetchImpl = hooks.fetchFn || globalThis.fetch;
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    let pushed = 0;
    if (input.push_message_id) {
      const localMsg = db.prepare('SELECT * FROM messages WHERE id = ?').get<Record<string, unknown>>(input.push_message_id);
      if (localMsg && localMsg.source === 'space') {
        const res = await fetchImpl(`${cfg.url}/api/v1/threads/${encodeURIComponent(cfg.thread_id)}/messages`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            type: 'text',
            content: `[Muse 空间 · ${localMsg.sender_name}] ${localMsg.body}`,
            idempotency_key: `muse-space-${localMsg.id}`,
          }),
        });
        if (!res.ok) throw new Error(`推送消息到云端灵群失败：HTTP ${res.status}`);
        pushed += 1;
      }
    }

    // Pull latest thread messages from LingQun Cloud (keyset / seq bounded)
    const pullRes = await fetchImpl(
      `${cfg.url}/api/v1/threads/${encodeURIComponent(cfg.thread_id)}/messages?limit=30`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!pullRes.ok) throw new Error(`拉取云端灵群消息失败：HTTP ${pullRes.status}`);
    const payload = (await pullRes.json()) as {
      items?: Array<{
        id: string;
        seq?: number;
        sender_id?: string;
        sender_name?: string;
        content?: unknown;
        created_at?: string;
      }>;
    };
    const items = Array.isArray(payload.items) ? payload.items : [];
    let pulled = 0;
    let maxSeq = cfg.last_seq;

    const insertStmt = db.prepare(
      `INSERT OR IGNORE INTO messages
         (id, channel_id, sender_id, sender_name, sender_kind, body, reply_to_id, mentions_json, card_json, source, remote_id, created_at)
       VALUES (?, 'main', ?, ?, 'cloud', ?, NULL, '[]', NULL, 'cloud_sync', ?, ?)`
    );

    for (const item of items) {
      if (!item?.id) continue;
      if (typeof item.seq === 'number' && item.seq > maxSeq) maxSeq = item.seq;
      const bodyText =
        typeof item.content === 'string' ? item.content : JSON.stringify(item.content ?? '');
      if (bodyText.startsWith('[Muse 空间 · ')) continue; // Prevent echo loop
      const r = insertStmt.run(
        makeId('cmsg'),
        item.sender_id || 'cloud_user',
        item.sender_name || item.sender_id || '云端成员',
        bodyText.slice(0, 8000),
        item.id,
        item.created_at || nowIso()
      );
      if (r.changes > 0) pulled += 1;
    }

    setStateValue('cloud_bridge_last_sync_at', nowIso());
    setStateValue('cloud_bridge_last_seq', String(maxSeq));
    const change_stamp = pulled > 0 || pushed > 0 ? bumpChangeStamp() : Number.parseInt(getStateValue('change_stamp') || '1', 10);

    return {
      ok: true,
      pulled,
      pushed,
      last_seq: maxSeq,
      cloud_bridge: readCloudBridge(),
      change_stamp,
    };
  }

  return {
    ensureInitialized,
    getChangeStamp,
    getState,
    sendMessage,
    memberPost,
    setActivity,
    upsertMember,
    createTask,
    updateTaskStatus,
    approveTask,
    createEscalation,
    resolveEscalation,
    configureCloudBridge,
    syncCloudBridge,
  };
}
