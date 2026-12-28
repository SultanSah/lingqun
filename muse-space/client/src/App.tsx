import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  ListChecks,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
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

const TASK_STATUS_META: Record<TaskStatus, { label: string; cls: string }> = {
  queued: { label: '准备中', cls: 'bg-gray-200 text-gray-700' },
  working: { label: '进行中', cls: 'bg-blue-100 text-blue-700' },
  reviewing: { label: '待验收', cls: 'bg-amber-100 text-amber-800' },
  blocked: { label: '已阻塞', cls: 'bg-red-100 text-red-700' },
  done: { label: '已完成', cls: 'bg-[#07C160]/15 text-[#068A44]' },
};

const RELAY_BADGE: Record<string, string> = {
  native: 'Muse 原生',
  verbatim_web: '网页订阅原文中转',
  tool_factual: '工具/账号事实播报',
  cloud_bridge: '云端灵群同步',
};

const QUICK_PRESETS = [
  { name: 'DeepSeek 网页版', platform: 'deepseek-web', kind: 'web_ai', relay_mode: 'verbatim_web', role: '代码与深度推理（吃网页免费额度）', avatar_color: '#4D6BFE' },
  { name: 'B站账号助手', platform: 'bilibili', kind: 'tool', relay_mode: 'tool_factual', role: '数据巡检与草稿播报（发布须群主审批）', avatar_color: '#FB7299' },
  { name: 'Claude 网页版', platform: 'claude-web', kind: 'web_ai', relay_mode: 'verbatim_web', role: '长文写作与架构审查（网页订阅中转）', avatar_color: '#D97757' },
] as const;

export default function App() {
  const [tab, setTab] = useState<TabKey>('chat');
  const [state, setState] = useState<SpaceStatePayload | null>(null);
  const [activity, setActivity] = useState<ActivityIndicator | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Composer state
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<MessageItem | null>(null);

  // Task creation form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('mem_muse');

  // Member creation form
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberPlatform, setNewMemberPlatform] = useState('gemini-web');

  // Cloud Bridge form
  const [bridgeUrl, setBridgeUrl] = useState('');
  const [bridgeThreadId, setBridgeThreadId] = useState('');
  const [syncingBridge, setSyncingBridge] = useState(false);

  const stampRef = useRef<number>(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);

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
        // Ignore transient poll errors; next tick retries cleanly.
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [refreshState]);

  useEffect(() => {
    if (tab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [state?.messages.length, tab]);

  const activeAiMembers = useMemo(
    () => (state?.members || []).filter((m) => m.active === 1 && m.kind !== 'owner'),
    [state?.members]
  );

  const openEscalationsCount = useMemo(
    () => (state?.escalations || []).filter((e) => e.status === 'open').length,
    [state?.escalations]
  );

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
    { key: 'chat', label: '群聊', icon: <MessageSquare className="w-5 h-5" /> },
    { key: 'tasks', label: '任务板', icon: <ListChecks className="w-5 h-5" />, badge: (state?.tasks || []).filter((t) => t.status === 'reviewing').length },
    { key: 'escalations', label: '待审批', icon: <ShieldAlert className="w-5 h-5" />, badge: openEscalationsCount },
    { key: 'members', label: '团队', icon: <Users className="w-5 h-5" /> },
    { key: 'bridge', label: '云桥接', icon: <Cloud className="w-5 h-5" /> },
  ];

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[#EDEDED] text-[#191919]">
      {/* Left WeChat-style Navigation Rail */}
      <aside className="w-16 sm:w-[68px] bg-[#2E2E2E] text-white flex flex-col items-center py-4 gap-3 shrink-0 select-none">
        <div
          title="灵群 · Muse 空间"
          className="w-10 h-10 rounded-xl bg-[#07C160] flex items-center justify-center font-bold text-lg shadow-sm"
        >
          灵
        </div>

        <nav className="flex-1 flex flex-col items-center gap-2 mt-2 w-full px-2">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`relative w-full py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] transition-colors cursor-pointer ${
                tab === item.key ? 'bg-white/15 text-[#07C160]' : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {Boolean(item.badge) && (
                <span className="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => void refreshState(false)}
          title="手动刷新"
          className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col bg-[#F5F5F5]">
        {/* Top Header */}
        <header className="h-14 px-5 bg-white border-b border-black/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold truncate">
                {tab === 'chat' && '灵群 · Muse 原生协作群'}
                {tab === 'tasks' && '5 态任务协作板'}
                {tab === 'escalations' && '群主审批与阻塞处理'}
                {tab === 'members' && 'AI 团队与网页订阅中转成员'}
                {tab === 'bridge' && '云端灵群双向桥接（Cloudflare / 自托管）'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-[#07C160]/12 text-[#068A44] text-[11px] font-medium shrink-0">
                1-Hop 原生直唤
              </span>
            </div>
            {activity && (
              <div className="flex items-center gap-1.5 text-[11.5px] text-[#07C160] mt-0.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{activity.stage}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-500 shrink-0">
            <span>成员 {activeAiMembers.length + 1}</span>
            {state?.cloud_bridge.configured && (
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                云桥已就绪
              </span>
            )}
          </div>
        </header>

        {/* Body */}
        {loading && !state ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#07C160]" />
            <span>正在连接灵群 Muse 空间…</span>
          </div>
        ) : tab === 'chat' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3.5">
              {(state?.messages || []).map((msg) => {
                const isMe = msg.sender_kind === 'owner';
                return (
                  <div key={msg.id} className={`flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: isMe ? '#07C160' : msg.sender_kind === 'muse' ? '#1677FF' : '#722ED1' }}
                    >
                      {msg.sender_name.slice(0, 2)}
                    </div>
                    <div className={`max-w-[78%] sm:max-w-[68%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      {!isMe && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="text-[11.5px] text-gray-500 font-medium">{msg.sender_name}</span>
                          {msg.source === 'cloud_sync' && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-50 text-blue-600">云端灵群</span>
                          )}
                        </div>
                      )}
                      <div
                        className={`px-3.5 py-2.5 rounded-lg text-[13.5px] leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                          isMe ? 'bg-[#95EC69] text-[#111]' : 'bg-white text-[#191919] border border-black/5'
                        }`}
                      >
                        {msg.card ? (
                          <div className="min-w-[230px] max-w-[340px] space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-gray-500">任务进度卡</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                  TASK_STATUS_META[msg.card.status]?.cls || TASK_STATUS_META.queued.cls
                                }`}
                              >
                                {TASK_STATUS_META[msg.card.status]?.label || msg.card.status}
                              </span>
                            </div>
                            <div className="text-[13.5px] font-semibold">{msg.card.title}</div>
                            {msg.card.assignee && <div className="text-[11.5px] text-gray-500">负责人：{msg.card.assignee}</div>}
                            {msg.card.summary && <div className="text-[12px] text-gray-700">{msg.card.summary}</div>}
                            {msg.card.status === 'reviewing' && (
                              <button
                                type="button"
                                onClick={() => void handleApproveTask(msg.card!.task_id)}
                                className="w-full py-1.5 px-3 rounded-md bg-[#07C160] hover:bg-[#06AD56] text-white text-xs font-medium cursor-pointer"
                              >
                                通过验收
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
                        className="mt-1 text-[10.5px] text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        引用 · {msg.created_at.slice(11, 16)}
                      </button>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <div className="bg-white border-t border-black/10 px-4 py-3 space-y-2 shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-gray-400">点名：</span>
                {activeAiMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => insertMention(m)}
                    className="px-2 py-0.5 rounded-full text-[11px] bg-gray-100 hover:bg-[#07C160]/15 hover:text-[#068A44] text-gray-700 transition-colors cursor-pointer"
                  >
                    @{m.name}
                  </button>
                ))}
              </div>
              {replyTo && (
                <div className="flex items-center justify-between px-2.5 py-1 rounded bg-gray-100 text-[11.5px] text-gray-600">
                  <span className="truncate">引用 {replyTo.sender_name}：{replyTo.body.slice(0, 60)}</span>
                  <button type="button" onClick={() => setReplyTo(null)} className="ml-2 text-gray-400 hover:text-gray-700 cursor-pointer">
                    取消
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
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
                  className="flex-1 resize-none rounded-lg border border-black/10 bg-[#FAFAFA] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#07C160]"
                />
                <button
                  type="button"
                  disabled={sending || !draft.trim()}
                  onClick={() => void handleSend()}
                  className="h-10 px-4 rounded-lg bg-[#07C160] hover:bg-[#06AD56] disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  发送
                </button>
              </div>
            </div>
          </div>
        ) : tab === 'tasks' ? (
          <div className="flex-1 overflow-y-auto p-5 max-w-4xl w-full mx-auto space-y-4">
            <form onSubmit={(e) => void handleCreateTask(e)} className="bg-white p-4 rounded-xl border border-black/8 flex flex-wrap gap-2">
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="新建协作任务标题（会自动在群聊发出任务进度卡）"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-black/10 text-xs focus:outline-none focus:border-[#07C160]"
              />
              <select
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-black/10 text-xs bg-white"
              >
                {activeAiMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#07C160] text-white text-xs font-medium flex items-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> 新建任务
              </button>
            </form>

            <div className="grid gap-3">
              {(state?.tasks || []).length === 0 && (
                <div className="bg-white p-8 rounded-xl border border-black/8 text-center text-xs text-gray-400">
                  暂无任务。你可以在上方新建，或在群聊里 @Muse 拆解任务自动生成 5 态任务卡。
                </div>
              )}
              {(state?.tasks || []).map((t) => (
                <div key={t.id} className="bg-white p-4 rounded-xl border border-black/8 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${TASK_STATUS_META[t.status].cls}`}>
                        {TASK_STATUS_META[t.status].label}
                      </span>
                      <span className="text-sm font-semibold truncate">{t.title}</span>
                    </div>
                    <div className="text-xs text-gray-500">负责人：{t.assignee_name || 'Muse'} {t.summary ? `· ${t.summary}` : ''}</div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(['queued', 'working', 'reviewing', 'blocked', 'done'] as TaskStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={t.status === st}
                        onClick={() => void handleTaskTransition(t.id, st)}
                        className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                          t.status === st
                            ? 'bg-[#07C160] text-white border-[#07C160]'
                            : 'bg-white text-gray-600 border-black/10 hover:bg-gray-50'
                        }`}
                      >
                        {TASK_STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'escalations' ? (
          <div className="flex-1 overflow-y-auto p-5 max-w-3xl w-full mx-auto space-y-3">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                所有涉及对外发送、付款/签约、删除核心资产、公开发布或云浏览器登录验证的动作，都会在此挂起等待群主逐次审批。配合 <code>ops/lingqun-space-escalation-hook.sh</code> 可实现零额度唤醒通知。
              </span>
            </div>
            {(state?.escalations || []).length === 0 && (
              <div className="bg-white p-8 rounded-xl border border-black/8 text-center text-xs text-gray-400">
                当前没有待审批或阻塞事项，所有协作运行平稳。
              </div>
            )}
            {(state?.escalations || []).map((esc) => (
              <div key={esc.id} className="bg-white p-4 rounded-xl border border-black/8 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{esc.title}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    esc.status === 'open' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {esc.status === 'open' ? '待群主确认' : esc.status === 'approved' ? '已批准' : esc.status === 'rejected' ? '已驳回' : '已处理'}
                  </span>
                </div>
                {esc.detail && <p className="text-xs text-gray-600 whitespace-pre-wrap">{esc.detail}</p>}
                {esc.status === 'open' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleResolveEscalation(esc, 'approved')}
                      className="px-3 py-1.5 rounded-lg bg-[#07C160] text-white text-xs font-medium cursor-pointer"
                    >
                      批准执行
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveEscalation(esc, 'rejected')}
                      className="px-3 py-1.5 rounded-lg bg-red-500 text-white text-xs font-medium cursor-pointer"
                    >
                      驳回
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveEscalation(esc, 'resolved')}
                      className="px-3 py-1.5 rounded-lg border border-black/15 text-xs text-gray-700 cursor-pointer"
                    >
                      我已完成登录/验证
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : tab === 'members' ? (
          <div className="flex-1 overflow-y-auto p-5 max-w-4xl w-full mx-auto space-y-4">
            <div className="bg-white p-4 rounded-xl border border-black/8 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#07C160]" /> 一键添加常用网页订阅 / 托管账号成员
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => void handleQuickPreset(p)}
                    className="px-3 py-1.5 rounded-lg border border-black/10 hover:border-[#07C160] text-xs bg-[#FAFAFA] cursor-pointer"
                  >
                    + {p.name}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleAddMember(e)} className="bg-white p-4 rounded-xl border border-black/8 grid sm:grid-cols-5 gap-2">
              <input
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="自定义成员名"
                className="px-3 py-2 rounded-lg border border-black/10 text-xs"
              />
              <select
                value={newMemberPlatform}
                onChange={(e) => setNewMemberPlatform(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-black/10 text-xs bg-white"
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
                className="px-3 py-2 rounded-lg border border-black/10 text-xs sm:col-span-2"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#07C160] text-white text-xs font-medium cursor-pointer">
                添加成员
              </button>
            </form>

            <div className="grid sm:grid-cols-2 gap-3">
              {(state?.members || []).map((m) => (
                <div key={m.id} className="bg-white p-4 rounded-xl border border-black/8 flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: m.avatar_color || '#07C160' }}
                  >
                    {m.name.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">{m.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10.5px] text-gray-600">
                        {RELAY_BADGE[m.relay_mode] || m.relay_mode}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500">{m.role || '未填写职责'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 max-w-3xl w-full mx-auto space-y-4">
            <div className="bg-white p-5 rounded-xl border border-black/8 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Cloud className="w-4 h-4 text-[#07C160]" /> 连接你现有的灵群云端实例（手机随时同步）
              </div>
              <p className="text-gray-600 leading-relaxed">
                把你在 Cloudflare Workers 免费部署的灵群地址和目标群聊 <code>thread_id</code> 填在下方，并在 Muse Space 环境变量配置 <code>LINGQUN_CLOUD_TOKEN</code>（绝不存进 SQLite 明文），即可实现「手机微信式灵群 ↔ Muse 空间云浏览器网页 AI」双向协同！
              </p>
              <form onSubmit={(e) => void handleSaveCloudBridge(e)} className="space-y-2.5">
                <input
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  placeholder="灵群云端网址，例如 https://my-lingqun.yourname.workers.dev"
                  className="w-full px-3 py-2 rounded-lg border border-black/10"
                />
                <input
                  value={bridgeThreadId}
                  onChange={(e) => setBridgeThreadId(e.target.value)}
                  placeholder="目标群聊 thread_id，例如 thr_xxxxxxxx"
                  className="w-full px-3 py-2 rounded-lg border border-black/10"
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#07C160] text-white font-medium cursor-pointer">
                    保存桥接配置
                  </button>
                  <button
                    type="button"
                    disabled={syncingBridge}
                    onClick={() => void handleSyncCloudBridge()}
                    className="px-4 py-2 rounded-lg border border-black/15 hover:bg-gray-50 font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {syncingBridge ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    立即双向同步
                  </button>
                </div>
              </form>
              {state?.cloud_bridge.last_sync_at && (
                <div className="flex items-center gap-1.5 text-emerald-700 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  上次同步：{state.cloud_bridge.last_sync_at}（seq: {state.cloud_bridge.last_seq}）
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#191919]/90 text-white text-xs shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
