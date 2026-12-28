import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Cloud,
  ListChecks,
  Loader2,
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  SendHorizontal,
  ShieldAlert,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  callSpaceAction,
  type ActivityIndicator,
  type EscalationItem,
  type MemberItem,
  type MessageItem,
  type SpaceStatePayload,
  type TaskStatus,
} from './hatch-client';

type TabKey = 'chat' | 'tasks' | 'escalations' | 'members' | 'bridge';

const TASK_STATUS_META: Record<TaskStatus, { label: string; cls: string; bar: string; pct: string }> = {
  queued: { label: '准备中', cls: 'bg-gray-500/12 text-gray-600 dark:text-gray-300', bar: 'bg-gray-400', pct: '18%' },
  working: { label: '进行中', cls: 'bg-blue-500/14 text-blue-600 dark:text-blue-400', bar: 'bg-blue-500', pct: '52%' },
  reviewing: { label: '待验收', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', bar: 'bg-amber-500', pct: '82%' },
  blocked: { label: '已阻塞', cls: 'bg-red-500/14 text-red-600 dark:text-red-400', bar: 'bg-red-500', pct: '45%' },
  done: { label: '已完成', cls: 'bg-[#07C160]/15 text-[#068A44] dark:text-[#6EE7A0]', bar: 'bg-[#07C160]', pct: '100%' },
};

const RELAY_BADGE: Record<string, string> = {
  native: 'Muse 原生',
  verbatim_web: '网页订阅原文中转',
  tool_factual: '工具/账号事实播报',
  cloud_bridge: '云端灵群同步',
};

const PLATFORM_GRADIENT: Record<string, { gradient: string; dot: string }> = {
  muse: { gradient: 'linear-gradient(135deg, #2590FF 0%, #165DFF 100%)', dot: '#2590FF' },
  'gemini-web': { gradient: 'linear-gradient(135deg, #4796FF 0%, #1B5FD4 55%, #6B5CFF 100%)', dot: '#6B5CFF' },
  'chatgpt-web': { gradient: 'linear-gradient(135deg, #19C398 0%, #0B8264 100%)', dot: '#10A37F' },
  'doubao-web': { gradient: 'linear-gradient(135deg, #17D1C6 0%, #00949E 100%)', dot: '#00B2A9' },
  'deepseek-web': { gradient: 'linear-gradient(135deg, #5B7BFF 0%, #334CE8 100%)', dot: '#4D6BFE' },
  'claude-web': { gradient: 'linear-gradient(135deg, #EB8E6F 0%, #C25E3E 100%)', dot: '#D97757' },
  bilibili: { gradient: 'linear-gradient(135deg, #FF759F 0%, #E6466F 100%)', dot: '#FB7299' },
  'lingqun-cloud': { gradient: 'linear-gradient(135deg, #12D670 0%, #059E4F 100%)', dot: '#07C160' },
};

function memberStyle(member?: { kind?: string; platform?: string; avatar_color?: string }) {
  if (member?.kind === 'owner') {
    return { gradient: 'linear-gradient(135deg, #14D470 0%, #059D4E 100%)', dot: '#07C160' };
  }
  if (member?.platform && PLATFORM_GRADIENT[member.platform]) {
    return PLATFORM_GRADIENT[member.platform];
  }
  const color = member?.avatar_color || '#07C160';
  return { gradient: `linear-gradient(135deg, ${color} 0%, ${color}DD 100%)`, dot: color };
}

const QUICK_PRESETS = [
  { name: 'DeepSeek 网页版', platform: 'deepseek-web', kind: 'web_ai', relay_mode: 'verbatim_web', role: '代码与深度推理（吃网页免费额度）', avatar_color: '#4D6BFE' },
  { name: 'B站账号助手', platform: 'bilibili', kind: 'tool', relay_mode: 'tool_factual', role: '数据巡检与草稿播报（发布须群主审批）', avatar_color: '#FB7299' },
  { name: 'Claude 网页版', platform: 'claude-web', kind: 'web_ai', relay_mode: 'verbatim_web', role: '长文写作与架构审查（网页订阅中转）', avatar_color: '#D97757' },
] as const;

export default function App() {
  const [tab, setTab] = useState<TabKey>('chat');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lingqun.space.theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [state, setState] = useState<SpaceStatePayload | null>(null);
  const [activity, setActivity] = useState<ActivityIndicator | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<MessageItem | null>(null);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('mem_muse');

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberPlatform, setNewMemberPlatform] = useState('gemini-web');

  const [bridgeUrl, setBridgeUrl] = useState('');
  const [bridgeThreadId, setBridgeThreadId] = useState('');
  const [syncingBridge, setSyncingBridge] = useState(false);

  const stampRef = useRef<number>(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkMode ? '#0D100F' : '#EEF2F0');
    try {
      localStorage.setItem('lingqun.space.theme', darkMode ? 'dark' : 'light');
    } catch { /* ignore */ }
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const refreshState = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const next = await callSpaceAction<SpaceStatePayload>('getState', { channel_id: 'main', limit: 150 });
      setState(next);
      setActivity(next.activity);
      stampRef.current = next.change_stamp;
      setBridgeUrl((prev) => prev || next.cloud_bridge.url);
      setBridgeThreadId((prev) => prev || next.cloud_bridge.thread_id);
    } catch (err) {
      if (!silent) showToast(err instanceof Error ? err.message : '加载空间状态失败');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void refreshState(false);
  }, [refreshState]);

  // Lightweight 1.5s change_stamp polling — avoids Muse host invalidateQueries full-page remounts.
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const probe = await callSpaceAction<{
          change_stamp: number;
          activity: ActivityIndicator | null;
          open_escalations: number;
        }>('getChangeStamp');
        setActivity(probe.activity);
        if (probe.change_stamp !== stampRef.current) {
          await refreshState(true);
        }
      } catch {
        // Retry cleanly on next tick.
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [refreshState]);

  useEffect(() => {
    if (tab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [state?.messages.length, tab]);

  const membersById = useMemo(
    () => new Map((state?.members || []).map((m) => [m.id, m])),
    [state?.members]
  );

  const activeAiMembers = useMemo(
    () => (state?.members || []).filter((m) => m.active === 1 && m.kind !== 'owner'),
    [state?.members]
  );

  const openEscalationsCount = useMemo(
    () => (state?.escalations || []).filter((e) => e.status === 'open').length,
    [state?.escalations]
  );

  const taskStats = useMemo(() => {
    const list = state?.tasks || [];
    return {
      total: list.length,
      working: list.filter((t) => t.status === 'working').length,
      reviewing: list.filter((t) => t.status === 'reviewing').length,
      done: list.filter((t) => t.status === 'done').length,
    };
  }, [state?.tasks]);

  async function handleSend() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await callSpaceAction('sendMessage', {
        body: text,
        channel_id: 'main',
        reply_to_id: replyTo?.id || null,
      });
      setDraft('');
      setReplyTo(null);
      await refreshState(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发送失败');
    } finally {
      setSending(false);
    }
  }

  async function handleApproveTask(taskId: string) {
    try {
      await callSpaceAction('approveTask', { task_id: taskId });
      await refreshState(true);
      showToast('已通过验收并更新任务状态');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '验收失败');
    }
  }

  async function handleTaskTransition(taskId: string, status: TaskStatus) {
    try {
      await callSpaceAction('updateTaskStatus', { task_id: taskId, status });
      await refreshState(true);
      showToast(`已更新状态为「${TASK_STATUS_META[status].label}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新任务失败');
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      await callSpaceAction('createTask', {
        title: newTaskTitle.trim(),
        assignee_id: newTaskAssignee || 'mem_muse',
        status: 'queued',
      });
      setNewTaskTitle('');
      await refreshState(true);
      showToast('已创建任务并推送任务卡到群聊');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建任务失败');
    }
  }

  async function handleResolveEscalation(item: EscalationItem, decision: 'approved' | 'rejected' | 'resolved') {
    try {
      await callSpaceAction('resolveEscalation', { escalation_id: item.id, decision });
      await refreshState(true);
      showToast(decision === 'approved' ? '已批准该操作' : decision === 'rejected' ? '已驳回该请求' : '已标记处理完成');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '审批操作失败');
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const isTool = newMemberPlatform === 'bilibili';
    try {
      await callSpaceAction('upsertMember', {
        name: newMemberName.trim(),
        role: newMemberRole.trim() || (isTool ? '工具/账号事实播报成员' : '网页订阅 AI 协作成员'),
        kind: isTool ? 'tool' : 'web_ai',
        platform: newMemberPlatform,
        relay_mode: isTool ? 'tool_factual' : 'verbatim_web',
      });
      setNewMemberName('');
      setNewMemberRole('');
      await refreshState(true);
      showToast('已加入团队成员');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '添加失败');
    }
  }

  async function handleQuickPreset(preset: (typeof QUICK_PRESETS)[number]) {
    try {
      await callSpaceAction('upsertMember', { ...preset });
      await refreshState(true);
      showToast(`已添加「${preset.name}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '添加预设失败');
    }
  }

  async function handleSaveCloudBridge(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callSpaceAction('configureCloudBridge', {
        url: bridgeUrl.trim(),
        thread_id: bridgeThreadId.trim(),
      });
      await refreshState(true);
      showToast('已保存云端灵群桥接配置');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败');
    }
  }

  async function handleSyncCloudBridge() {
    setSyncingBridge(true);
    try {
      const res = await callSpaceAction<{ pulled: number; pushed: number }>('syncCloudBridge');
      await refreshState(true);
      showToast(`同步完成：拉取 ${res.pulled} 条，推送 ${res.pushed} 条`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '云端同步失败');
    } finally {
      setSyncingBridge(false);
    }
  }

  function insertMention(member: MemberItem) {
    setDraft((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${member.name} `);
  }

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'chat', label: '群聊', icon: <MessageSquare className="w-[19px] h-[19px]" /> },
    { key: 'tasks', label: '任务板', icon: <ListChecks className="w-[19px] h-[19px]" />, badge: taskStats.reviewing },
    { key: 'escalations', label: '待审批', icon: <ShieldAlert className="w-[19px] h-[19px]" />, badge: openEscalationsCount },
    { key: 'members', label: '团队', icon: <Users className="w-[19px] h-[19px]" /> },
    { key: 'bridge', label: '云桥接', icon: <Cloud className="w-[19px] h-[19px]" /> },
  ];

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[var(--lq-chat-bg)] text-[var(--lq-ink)]">
      {/* Left Satin Jade-Obsidian Navigation Rail (Aligned 1:1 with LingQun Main) */}
      <aside className="w-[66px] lq-rail text-white flex flex-col items-center py-4 gap-2 shrink-0 select-none">
        <button
          type="button"
          onClick={() => setTab('chat')}
          title="灵群 · Muse 空间"
          className="w-10 h-10 rounded-xl bg-white/[0.94] dark:bg-white/[0.09] ring-1 ring-white/25 p-1.5 flex items-center justify-center shadow-[0_4px_14px_rgba(7,193,96,0.28)] hover:scale-105 transition-all cursor-pointer shrink-0"
        >
          <img src="./logo.png" alt="灵群 LingQun" className="w-full h-full object-contain" />
        </button>

        <div className="w-6 h-px bg-white/10 my-1" />

        <nav className="flex-1 flex flex-col items-center gap-1.5 w-full px-2">
          {navItems.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`relative w-full py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white/[0.11] text-[#09D46A] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-[var(--lq-rail-icon)] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {active && (
                  <span className="absolute -left-[8px] top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-r-full bg-[#07C160] shadow-[0_0_8px_#07C160]" />
                )}
                {item.icon}
                <span>{item.label}</span>
                {Boolean(item.badge) && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FA5151] text-white text-[9.5px] font-bold flex items-center justify-center shadow-sm">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            title={darkMode ? '切换浅色模式' : '切换曜石暗黑模式'}
            className="w-10 h-9 rounded-xl flex items-center justify-center text-[var(--lq-rail-icon)] hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
          >
            {darkMode ? <Sun className="w-[18px] h-[18px] text-amber-300" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>
          <button
            type="button"
            onClick={() => void refreshState(false)}
            title="手动刷新"
            className="w-10 h-9 rounded-xl flex items-center justify-center text-[var(--lq-rail-icon)] hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
          >
            <RefreshCw className="w-[17px] h-[17px]" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col bg-[var(--lq-chat-bg)]">
        {/* Frosted Glass Top Header */}
        <header className="h-14 px-5 border-b border-[var(--lq-border)] lq-glass-header flex items-center justify-between gap-3 shrink-0 z-10">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold tracking-tight text-[var(--lq-ink)] truncate">
                {tab === 'chat' && '灵群 · Muse 原生协作群'}
                {tab === 'tasks' && '5 态任务协作板'}
                {tab === 'escalations' && '群主审批与阻塞处理'}
                {tab === 'members' && 'AI 团队与网页订阅中转成员'}
                {tab === 'bridge' && '云端灵群双向桥接（Cloudflare / 自托管）'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-[#07C160]/12 text-[#068A44] dark:text-[#6EE7A0] text-[10.5px] font-semibold shrink-0">
                1-Hop 原生直唤
              </span>
            </div>
            {activity && (
              <div className="flex items-center gap-1.5 text-[11.5px] text-[#07C160] mt-0.5">
                <span className="lq-typing-dots"><span /><span /><span /></span>
                <span className="truncate">{activity.stage}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--lq-muted)] shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] font-medium tabular-nums">
              成员 {activeAiMembers.length + 1}
            </span>
            {state?.cloud_bridge.configured && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#07C160]/14 text-[#068A44] dark:text-[#6EE7A0] font-medium">
                云桥已就绪
              </span>
            )}
          </div>
        </header>

        {/* Body */}
        {loading && !state ? (
          <div className="flex-1 flex flex-col items-center justify-center lq-aurora-bg text-xs text-[var(--lq-ink-secondary)] gap-3">
            <div className="relative">
              <div className="absolute -inset-2 rounded-3xl bg-[#07C160]/18 blur-md animate-pulse" />
              <div className="relative w-14 h-14 rounded-2xl bg-[var(--lq-surface)] border border-[#07C160]/25 flex items-center justify-center p-2.5 shadow-md">
                <img src="./logo.png" alt="灵群" className="w-full h-full object-contain" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#07C160]" />
              <span>正在连接灵群 Muse 空间…</span>
            </div>
          </div>
        ) : tab === 'chat' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Messages Stream on Fine Dot Canvas */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 lq-canvas-bg">
              {(state?.messages || []).map((msg) => {
                const isMe = msg.sender_kind === 'owner';
                const member = membersById.get(msg.sender_id);
                const mStyle = memberStyle(member || { kind: msg.sender_kind });
                const cardStatus = msg.card ? (TASK_STATUS_META[msg.card.status] || TASK_STATUS_META.queued) : null;
                return (
                  <div key={msg.id} className={`lq-msg-in flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div
                      className="w-10 h-10 rounded-[9px] flex items-center justify-center text-white text-[12px] font-semibold shrink-0 ring-1 ring-inset ring-white/20 shadow-[0_2px_6px_-1px_rgba(0,0,0,0.16)] mt-0.5 select-none"
                      style={{ background: mStyle.gradient }}
                    >
                      {msg.sender_name.slice(0, 2)}
                    </div>
                    <div className={`max-w-[78%] sm:max-w-[68%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      {!isMe && (
                        <div className="flex items-center gap-1.5 mb-1.5 px-0.5">
                          <span className="text-[11.5px] text-[var(--lq-ink-secondary)] font-medium">{msg.sender_name}</span>
                          {member?.relay_mode && member.relay_mode !== 'native' && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-black/[0.045] dark:bg-white/[0.08] border border-[var(--lq-border)] text-[var(--lq-muted)]">
                              {RELAY_BADGE[member.relay_mode] || member.relay_mode}
                            </span>
                          )}
                          {msg.source === 'cloud_sync' && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-blue-500/12 text-blue-600 dark:text-blue-400 font-medium">
                              云端灵群
                            </span>
                          )}
                        </div>
                      )}
                      <div
                        className={`px-4 py-2.5 rounded-[14px] text-[13.5px] leading-[1.68] whitespace-pre-wrap break-words ${
                          isMe ? 'lq-bubble-right rounded-tr-[5px]' : 'lq-bubble-left rounded-tl-[5px]'
                        }`}
                      >
                        {msg.card && cardStatus ? (
                          <div className="min-w-[244px] max-w-[348px] -mx-0.5 space-y-2.5">
                            <div className="h-1 w-full rounded-full overflow-hidden bg-black/[0.06] dark:bg-white/[0.08]">
                              <div className={`h-full rounded-full transition-all ${cardStatus.bar}`} style={{ width: cardStatus.pct }} />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--lq-muted)]">
                                <ClipboardList className="w-3.5 h-3.5 text-[#07C160]" /> 任务进度卡
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${cardStatus.cls}`}>
                                {cardStatus.label}
                              </span>
                            </div>
                            <div className="text-[14px] font-semibold leading-snug tracking-tight">{msg.card.title}</div>
                            {msg.card.assignee && (
                              <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-black/[0.045] dark:bg-white/[0.07] text-[11px] text-[var(--lq-ink-secondary)]">
                                负责人：{msg.card.assignee}
                              </div>
                            )}
                            {msg.card.summary && <div className="text-[12.5px] opacity-85 leading-relaxed">{msg.card.summary}</div>}
                            {msg.card.status === 'reviewing' && (
                              <button
                                type="button"
                                onClick={() => void handleApproveTask(msg.card!.task_id)}
                                className="w-full py-2 px-3 rounded-xl lq-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>通过验收</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          msg.body
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyTo(msg)}
                        className="mt-1 px-1 text-[10.5px] text-[var(--lq-muted)] hover:text-[#07C160] transition cursor-pointer tabular-nums"
                      >
                        引用 · {msg.created_at.slice(11, 16)}
                      </button>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Composer Deck */}
            <div className="bg-[var(--lq-input-bg)] border-t border-[var(--lq-border)] px-4 py-3 space-y-2 shrink-0 shadow-[0_-4px_18px_-8px_rgba(12,24,18,0.06)]">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10.5px] font-medium text-[var(--lq-muted)] shrink-0">点名:</span>
                {activeAiMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => insertMention(m)}
                    className="px-2.5 py-0.5 rounded-full text-[11px] border border-[var(--lq-border)] bg-[var(--lq-surface)] text-[var(--lq-ink-secondary)] hover:border-[#07C160]/60 hover:text-[var(--lq-ink)] transition-all shrink-0 cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: memberStyle(m).dot }} />
                    <span>@{m.name}</span>
                  </button>
                ))}
              </div>
              {replyTo && (
                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-black/[0.045] dark:bg-white/[0.07] border-l-2 border-[#07C160] text-[11.5px] text-[var(--lq-ink-secondary)]">
                  <span className="truncate">引用 {replyTo.sender_name}：{replyTo.body.slice(0, 60)}</span>
                  <button type="button" onClick={() => setReplyTo(null)} className="ml-2 text-[var(--lq-muted)] hover:text-red-500 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2.5">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  rows={2}
                  placeholder="发消息给 Muse 或点上方 @成员（Enter 发送，Shift+Enter 换行）…"
                  className="flex-1 resize-none rounded-xl border border-[var(--lq-border)] bg-[var(--lq-surface)] px-3.5 py-2.5 text-[13.5px] text-[var(--lq-ink)] placeholder:text-[var(--lq-muted)] focus:outline-none focus:border-[#07C160] focus:ring-2 focus:ring-[#07C160]/15 transition"
                />
                <button
                  type="button"
                  disabled={sending || !draft.trim()}
                  onClick={() => void handleSend()}
                  className={`h-10 px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    sending || !draft.trim()
                      ? 'bg-black/[0.06] dark:bg-white/[0.08] text-[var(--lq-muted)] cursor-not-allowed'
                      : 'lq-btn-primary'
                  }`}
                >
                  {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><span>发送</span><SendHorizontal className="w-3.5 h-3.5" /></>}
                </button>
              </div>
            </div>
          </div>
        ) : tab === 'tasks' ? (
          <div className="flex-1 overflow-y-auto lq-aurora-bg p-5">
            <div className="max-w-4xl w-full mx-auto space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: '全部任务', value: taskStats.total, cls: 'text-[var(--lq-ink)]' },
                  { label: '进行中', value: taskStats.working, cls: 'text-blue-500' },
                  { label: '待群主验收', value: taskStats.reviewing, cls: 'text-amber-500' },
                  { label: '已完成', value: taskStats.done, cls: 'text-[#07C160]' },
                ].map((s) => (
                  <div key={s.label} className="lq-card rounded-2xl px-4 py-3">
                    <div className="text-[11px] text-[var(--lq-muted)]">{s.label}</div>
                    <div className={`text-xl font-bold tabular-nums mt-0.5 ${s.cls}`}>{s.value}</div>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void handleCreateTask(e)} className="lq-card p-4 rounded-2xl flex flex-wrap gap-2">
                <input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="新建协作任务标题（会自动在群聊发出 5 态任务进度卡）"
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] text-xs text-[var(--lq-ink)] focus:outline-none focus:border-[#07C160]"
                />
                <select
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] text-xs text-[var(--lq-ink)]"
                >
                  {activeAiMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <button type="submit" className="px-4 py-2 rounded-xl lq-btn-primary text-xs font-semibold flex items-center gap-1 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> 新建任务
                </button>
              </form>

              <div className="grid gap-3">
                {(state?.tasks || []).length === 0 && (
                  <div className="lq-card p-10 rounded-2xl text-center text-xs text-[var(--lq-muted)]">
                    暂无任务。你可以在上方新建，或在群聊里 @Muse 拆解任务自动生成 5 态任务卡。
                  </div>
                )}
                {(state?.tasks || []).map((t) => {
                  const meta = TASK_STATUS_META[t.status];
                  return (
                    <div key={t.id} className="lq-card rounded-2xl overflow-hidden">
                      <div className="h-1 w-full bg-black/[0.05] dark:bg-white/[0.06]">
                        <div className={`h-full transition-all ${meta.bar}`} style={{ width: meta.pct }} />
                      </div>
                      <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${meta.cls}`}>
                              {meta.label}
                            </span>
                            <span className="text-sm font-semibold text-[var(--lq-ink)] truncate">{t.title}</span>
                          </div>
                          <div className="text-xs text-[var(--lq-muted)]">
                            负责人：{t.assignee_name || 'Muse'} {t.summary ? `· ${t.summary}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(['queued', 'working', 'reviewing', 'blocked', 'done'] as TaskStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={t.status === st}
                              onClick={() => void handleTaskTransition(t.id, st)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                                t.status === st
                                  ? 'bg-[#07C160] text-white border-[#07C160] shadow-xs'
                                  : 'bg-[var(--lq-surface-subtle)] text-[var(--lq-ink-secondary)] border-[var(--lq-border)] hover:border-[#07C160]/50'
                              }`}
                            >
                              {TASK_STATUS_META[st].label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : tab === 'escalations' ? (
          <div className="flex-1 overflow-y-auto lq-aurora-bg p-5">
            <div className="max-w-3xl w-full mx-auto space-y-3.5">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span className="leading-relaxed">
                  所有涉及对外发送、付款/签约、删除核心资产、公开发布或云浏览器登录验证的动作，都会在此挂起等待群主逐次审批。配合 <code className="px-1 py-0.5 rounded bg-black/10 dark:bg-white/10">ops/lingqun-space-escalation-hook.sh</code> 可实现零额度唤醒通知。
                </span>
              </div>
              {(state?.escalations || []).length === 0 && (
                <div className="lq-card p-10 rounded-2xl text-center text-xs text-[var(--lq-muted)]">
                  当前没有待审批或阻塞事项，所有协作运行平稳。
                </div>
              )}
              {(state?.escalations || []).map((esc) => (
                <div key={esc.id} className="lq-card p-5 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--lq-ink)]">{esc.title}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      esc.status === 'open' ? 'bg-red-500/14 text-red-600 dark:text-red-400' : 'bg-[#07C160]/15 text-[#068A44] dark:text-[#6EE7A0]'
                    }`}>
                      {esc.status === 'open' ? '待群主确认' : esc.status === 'approved' ? '已批准' : esc.status === 'rejected' ? '已驳回' : '已处理'}
                    </span>
                  </div>
                  {esc.detail && <p className="text-xs text-[var(--lq-ink-secondary)] whitespace-pre-wrap leading-relaxed">{esc.detail}</p>}
                  {esc.status === 'open' && (
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => void handleResolveEscalation(esc, 'approved')}
                        className="px-3.5 py-2 rounded-xl lq-btn-primary text-xs font-semibold cursor-pointer"
                      >
                        批准执行
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveEscalation(esc, 'rejected')}
                        className="px-3.5 py-2 rounded-xl bg-red-500/14 text-red-600 dark:text-red-400 hover:bg-red-500 hover:text-white text-xs font-semibold transition cursor-pointer"
                      >
                        驳回
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveEscalation(esc, 'resolved')}
                        className="px-3.5 py-2 rounded-xl border border-[var(--lq-border)] bg-[var(--lq-surface-subtle)] hover:bg-[var(--lq-hover)] text-xs font-medium text-[var(--lq-ink)] transition cursor-pointer"
                      >
                        我已完成登录/验证
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'members' ? (
          <div className="flex-1 overflow-y-auto lq-aurora-bg p-5">
            <div className="max-w-4xl w-full mx-auto space-y-4">
              <div className="lq-card p-5 rounded-2xl space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--lq-ink)]">
                  <span className="w-6 h-6 rounded-lg bg-[#07C160]/14 text-[#07C160] flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5" />
                  </span>
                  一键添加常用网页订阅 / 托管账号成员
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => void handleQuickPreset(p)}
                      className="px-3.5 py-2 rounded-xl border border-[var(--lq-border)] bg-[var(--lq-surface-subtle)] hover:border-[#07C160] hover:text-[#07C160] text-xs font-medium transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.avatar_color }} />
                      <span>+ {p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={(e) => void handleAddMember(e)} className="lq-card p-4 rounded-2xl grid sm:grid-cols-5 gap-2">
                <input
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="自定义成员名"
                  className="px-3 py-2 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] text-xs text-[var(--lq-ink)] focus:outline-none focus:border-[#07C160]"
                />
                <select
                  value={newMemberPlatform}
                  onChange={(e) => setNewMemberPlatform(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] text-xs text-[var(--lq-ink)]"
                >
                  <option value="gemini-web">Gemini 网页订阅</option>
                  <option value="chatgpt-web">ChatGPT Plus 网页</option>
                  <option value="doubao-web">豆包网页</option>
                  <option value="deepseek-web">DeepSeek 网页</option>
                  <option value="bilibili">B站/托管账号</option>
                  <option value="custom">其他自定义</option>
                </select>
                <input
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value)}
                  placeholder="角色分工说明"
                  className="px-3 py-2 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] text-xs text-[var(--lq-ink)] sm:col-span-2 focus:outline-none focus:border-[#07C160]"
                />
                <button type="submit" className="px-4 py-2 rounded-xl lq-btn-primary text-xs font-semibold cursor-pointer">
                  添加成员
                </button>
              </form>

              <div className="grid sm:grid-cols-2 gap-3">
                {(state?.members || []).map((m) => {
                  const st = memberStyle(m);
                  return (
                    <div key={m.id} className="lq-card rounded-2xl overflow-hidden hover:-translate-y-0.5 transition-transform duration-150">
                      <div className="h-1.5 w-full" style={{ background: st.gradient }} />
                      <div className="p-4 flex items-start gap-3">
                        <div
                          className="w-11 h-11 rounded-[10px] flex items-center justify-center text-white text-xs font-bold shrink-0 ring-1 ring-inset ring-white/20 shadow-sm"
                          style={{ background: st.gradient }}
                        >
                          {m.name.slice(0, 2)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[var(--lq-ink)]">{m.name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.08] text-[10.5px] text-[var(--lq-ink-secondary)]">
                              {RELAY_BADGE[m.relay_mode] || m.relay_mode}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--lq-muted)] leading-relaxed">{m.role || '未填写职责'}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto lq-aurora-bg p-5">
            <div className="max-w-3xl w-full mx-auto space-y-4">
              <div className="lq-card rounded-3xl overflow-hidden text-xs">
                <div className="h-1.5 w-full bg-gradient-to-r from-[#07C160] via-[#17D1C6] to-[#4D6BFE]" />
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--lq-ink)]">
                      <span className="w-8 h-8 rounded-xl bg-[#07C160]/14 text-[#07C160] flex items-center justify-center">
                        <Cloud className="w-4 h-4" />
                      </span>
                      连接你现有的灵群云端实例（手机随时同步）
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        state?.cloud_bridge.configured
                          ? 'bg-[#07C160]/15 text-[#068A44] dark:text-[#6EE7A0]'
                          : 'bg-amber-500/14 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {state?.cloud_bridge.configured ? '已配置就绪' : '待绑定环境变量与群聊'}
                    </span>
                  </div>
                  <p className="text-[var(--lq-ink-secondary)] leading-relaxed">
                    把你在 Cloudflare Workers 免费部署的灵群地址和目标群聊 <code className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08]">thread_id</code> 填在下方，并在 Muse Space 环境变量配置 <code className="px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/[0.08]">LINGQUN_CLOUD_TOKEN</code>（绝不存进 SQLite 明文），即可实现「手机微信式灵群 ↔ Muse 空间云浏览器网页 AI」双向协同！
                  </p>
                  <form onSubmit={(e) => void handleSaveCloudBridge(e)} className="space-y-3">
                    <input
                      value={bridgeUrl}
                      onChange={(e) => setBridgeUrl(e.target.value)}
                      placeholder="灵群云端网址，例如 https://my-lingqun.yourname.workers.dev"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] text-[var(--lq-ink)] focus:outline-none focus:border-[#07C160]"
                    />
                    <input
                      value={bridgeThreadId}
                      onChange={(e) => setBridgeThreadId(e.target.value)}
                      placeholder="目标群聊 thread_id，例如 thr_xxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--lq-surface-subtle)] border border-[var(--lq-border)] font-mono text-[var(--lq-ink)] focus:outline-none focus:border-[#07C160]"
                    />
                    <div className="flex items-center gap-2.5 flex-wrap pt-1">
                      <button type="submit" className="px-4 py-2 rounded-xl lq-btn-primary font-semibold cursor-pointer">
                        保存桥接配置
                      </button>
                      <button
                        type="button"
                        disabled={syncingBridge}
                        onClick={() => void handleSyncCloudBridge()}
                        className="px-4 py-2 rounded-xl border border-[var(--lq-border)] bg-[var(--lq-surface-subtle)] hover:bg-[var(--lq-hover)] font-medium text-[var(--lq-ink)] flex items-center gap-1.5 transition cursor-pointer"
                      >
                        {syncingBridge ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        立即双向同步
                      </button>
                    </div>
                  </form>
                  {state?.cloud_bridge.last_sync_at && (
                    <div className="flex items-center gap-1.5 text-[#068A44] dark:text-[#6EE7A0] pt-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      上次同步：{state.cloud_bridge.last_sync_at}（seq: {state.cloud_bridge.last_seq}）
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#141A17]/92 dark:bg-[#232B27]/95 backdrop-blur-md text-white text-xs font-medium shadow-[var(--lq-shadow-float)] border border-white/12 flex items-center gap-2 pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-[#07C160] shadow-[0_0_8px_#07C160] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
