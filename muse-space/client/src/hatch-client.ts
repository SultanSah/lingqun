// Clean RPC adapter for Muse Spaces (`@hatch/space-sdk` client bridge or `/api/actions/<name>`).
// Never triggers host-level full-page invalidation; pairs with lightweight 1.5s `getChangeStamp` polling.

export type MemberKind = 'owner' | 'muse' | 'web_ai' | 'api_ai' | 'tool';
export type RelayMode = 'native' | 'verbatim_web' | 'tool_factual' | 'cloud_bridge';
export type TaskStatus = 'queued' | 'working' | 'reviewing' | 'blocked' | 'done';

export interface MemberItem {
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

export interface MessageItem {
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

export interface TaskItem {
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

export interface EscalationItem {
  id: string;
  task_id: string | null;
  title: string;
  detail: string;
  severity: 'info' | 'approval' | 'blocker';
  status: 'open' | 'approved' | 'rejected' | 'resolved';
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

export interface CloudBridgeInfo {
  url: string;
  thread_id: string;
  last_sync_at: string | null;
  last_seq: number;
  configured: boolean;
}

export interface SpaceStatePayload {
  members: MemberItem[];
  messages: MessageItem[];
  tasks: TaskItem[];
  escalations: EscalationItem[];
  group_rules: string;
  cloud_bridge: CloudBridgeInfo;
  activity: ActivityIndicator | null;
  change_stamp: number;
}

interface HatchBridgeGlobal {
  callAction?: <T>(name: string, input?: Record<string, unknown>) => Promise<T>;
}

export async function callSpaceAction<T>(name: string, input: Record<string, unknown> = {}): Promise<T> {
  const win = window as unknown as { __HATCH_SPACE__?: HatchBridgeGlobal; hatch?: HatchBridgeGlobal };
  const bridge = win.__HATCH_SPACE__ || win.hatch;
  if (bridge?.callAction) {
    return bridge.callAction<T>(name, input);
  }
  const res = await fetch(`./api/actions/${encodeURIComponent(name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(input),
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  if (!res.ok) {
    const errMsg = (data as { error?: string; message?: string } | null)?.error || (data as { message?: string } | null)?.message || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}
