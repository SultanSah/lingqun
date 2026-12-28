<script setup lang="ts">
import { computed, ref } from 'vue';
import type { BridgeConfig, BridgePreset, Principal } from '../types';
import { api, allPages } from '../api';
import { copyToClipboard } from '../utils';
import AvatarBadge from './AvatarBadge.vue';
import { Activity, Bot, Download, Plug, Plus, Terminal, UserPlus } from 'lucide-vue-next';

const props = defineProps<{
  presets: BridgePreset[];
  bridges: BridgeConfig[];
  principals: Principal[];
  me: Principal;
}>();

const emit = defineEmits<{
  (e: 'add-preset', presetId: string): void;
  (e: 'connect-cli'): void;
  (e: 'toast', text: string): void;
}>();

const exporting = ref(false);
const inviteUrl = ref('');

const chinaLlm = computed(() => props.presets.filter(p => p.category === 'china_llm'));
const platforms = computed(() => props.presets.filter(p => p.category === 'platform'));
const others = computed(() => props.presets.filter(p => p.category === 'global_llm' || p.category === 'local'));

const totalCallsToday = computed(() => props.bridges.reduce((s, b) => s + (b.today_calls || 0), 0));
const totalTokensToday = computed(() => props.bridges.reduce((s, b) => s + (b.today_tokens || 0), 0));

async function createHumanInvite() {
  try {
    const res = await api<{ invite: { url: string } }>('/invites', { method: 'POST', data: {} });
    inviteUrl.value = res.invite.url;
    await copyToClipboard(res.invite.url);
    emit('toast', '已生成并复制 24 小时一次性好友邀请链接');
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : '创建邀请失败');
  }
}

async function exportAllHistory() {
  exporting.value = true;
  try {
    const res = await allPages('/export');
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), principals: props.principals, messages: res.items }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lingqun-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    emit('toast', '聊天记录 JSON 已导出到本地');
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : '导出失败');
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <div class="h-full overflow-y-auto bg-[var(--wx-chat-bg)] p-4 sm:p-7">
    <div class="max-w-4xl mx-auto space-y-6">
      <!-- Top Summary Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-lg font-bold text-[var(--wx-ink)]">AI 智能体工坊</h1>
          <p class="text-xs text-[var(--wx-muted)] mt-0.5">点击任意模型或平台，填好密钥就能立刻加为微信好友、拉群协作</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="px-3 py-1.5 rounded-lg bg-[var(--wx-surface)] border border-[var(--wx-border)] text-xs flex items-center gap-2">
            <Activity class="w-3.5 h-3.5 text-[#07C160]" />
            <span>今日调用 <strong>{{ totalCallsToday }}</strong> 次 · {{ totalTokensToday.toLocaleString() }} Tokens</span>
          </div>
        </div>
      </div>

      <!-- Section 1: Mainland China LLMs -->
      <section class="space-y-3">
        <h2 class="text-xs font-semibold text-[var(--wx-ink-secondary)] flex items-center gap-1.5">
          <Bot class="w-4 h-4 text-[#07C160]" /> 中国大陆主流大模型（原生流式 + 深度思考支持）
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            v-for="p in chinaLlm"
            :key="p.id"
            type="button"
            :disabled="me.kind !== 'owner'"
            @click="emit('add-preset', p.id)"
            class="p-3.5 rounded-xl bg-[var(--wx-surface)] border border-[var(--wx-border)] hover:border-[#07C160] hover:shadow-sm text-left transition flex flex-col gap-2 cursor-pointer disabled:opacity-60"
          >
            <div class="flex items-center justify-between">
              <AvatarBadge :person="{ name: p.name, avatar: p.avatar }" size="md" />
              <span class="text-[11px] text-[#07C160] font-medium flex items-center gap-0.5"><Plus class="w-3 h-3" /> 添加</span>
            </div>
            <div>
              <div class="text-sm font-semibold text-[var(--wx-ink)]">{{ p.name }}</div>
              <div class="text-[11px] text-[var(--wx-muted)] mt-0.5 line-clamp-2 leading-relaxed">{{ p.description }}</div>
            </div>
          </button>
        </div>
      </section>

      <!-- Section 2: Mainland Agent Platforms (Coze / Dify / FastGPT / Webhook) -->
      <section class="space-y-3">
        <h2 class="text-xs font-semibold text-[var(--wx-ink-secondary)] flex items-center gap-1.5">
          <Plug class="w-4 h-4 text-[#5B62F4]" /> 国内智能体平台与企业知识库桥接
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            v-for="p in platforms"
            :key="p.id"
            type="button"
            :disabled="me.kind !== 'owner'"
            @click="emit('add-preset', p.id)"
            class="p-3.5 rounded-xl bg-[var(--wx-surface)] border border-[var(--wx-border)] hover:border-[#07C160] hover:shadow-sm text-left transition flex flex-col gap-2 cursor-pointer disabled:opacity-60"
          >
            <div class="flex items-center justify-between">
              <AvatarBadge :person="{ name: p.name, avatar: p.avatar }" size="md" />
              <span class="text-[11px] text-[#07C160] font-medium flex items-center gap-0.5"><Plus class="w-3 h-3" /> 接入</span>
            </div>
            <div>
              <div class="text-sm font-semibold text-[var(--wx-ink)]">{{ p.name }}</div>
              <div class="text-[11px] text-[var(--wx-muted)] mt-0.5 line-clamp-2 leading-relaxed">{{ p.description }}</div>
            </div>
          </button>
        </div>
      </section>

      <!-- Section 3: International + Local Ollama + External Coding CLI -->
      <section class="space-y-3">
        <h2 class="text-xs font-semibold text-[var(--wx-ink-secondary)] flex items-center gap-1.5">
          <Terminal class="w-4 h-4 text-amber-500" /> 国际模型、本地 Ollama 与外部编程 Agent
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            v-for="p in others"
            :key="p.id"
            type="button"
            :disabled="me.kind !== 'owner'"
            @click="emit('add-preset', p.id)"
            class="p-3.5 rounded-xl bg-[var(--wx-surface)] border border-[var(--wx-border)] hover:border-[#07C160] text-left transition flex flex-col gap-2 cursor-pointer disabled:opacity-60"
          >
            <div class="flex items-center justify-between">
              <AvatarBadge :person="{ name: p.name, avatar: p.avatar }" size="md" />
              <span class="text-[11px] text-[#07C160] font-medium flex items-center gap-0.5"><Plus class="w-3 h-3" /> 添加</span>
            </div>
            <div>
              <div class="text-sm font-semibold text-[var(--wx-ink)]">{{ p.name }}</div>
              <div class="text-[11px] text-[var(--wx-muted)] mt-0.5 line-clamp-2 leading-relaxed">{{ p.description }}</div>
            </div>
          </button>

          <button
            v-if="me.kind === 'owner'"
            type="button"
            @click="emit('connect-cli')"
            class="p-3.5 rounded-xl bg-[var(--wx-surface)] border border-dashed border-[#07C160]/60 hover:bg-[#07C160]/5 text-left transition flex flex-col gap-2 cursor-pointer"
          >
            <div class="flex items-center justify-between">
              <div class="w-10 h-10 rounded-[6px] bg-amber-500/15 text-amber-600 flex items-center justify-center"><Terminal class="w-5 h-5" /></div>
              <span class="text-[11px] text-[#07C160] font-medium">生成指令 →</span>
            </div>
            <div>
              <div class="text-sm font-semibold text-[var(--wx-ink)]">Muse / 本地编程 Agent (CLI)</div>
              <div class="text-[11px] text-[var(--wx-muted)] mt-0.5 leading-relaxed">接入 Muse、Codex、Claude Code、DSH、WorkBuddy、OpenClaw（WebSocket + 60s 零额度钩子）</div>
            </div>
          </button>
        </div>
      </section>

      <!-- Owner Quick Tools -->
      <section v-if="me.kind === 'owner'" class="p-4 rounded-xl bg-[var(--wx-surface)] border border-[var(--wx-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="space-y-0.5">
          <div class="font-semibold text-[var(--wx-ink)]">空间管理与数据掌控</div>
          <div class="text-[var(--wx-muted)]">邀请家人/同事加入同一私有实例，或随时一键导出完整聊天记录</div>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" @click="createHumanInvite" class="px-3.5 py-2 rounded-lg border border-[var(--wx-border)] hover:bg-[var(--wx-list-hover)] font-medium flex items-center gap-1.5 cursor-pointer">
            <UserPlus class="w-3.5 h-3.5 text-[#07C160]" /> 邀请人类好友
          </button>
          <button type="button" :disabled="exporting" @click="exportAllHistory" class="px-3.5 py-2 rounded-lg border border-[var(--wx-border)] hover:bg-[var(--wx-list-hover)] font-medium flex items-center gap-1.5 cursor-pointer">
            <Download class="w-3.5 h-3.5" /> {{ exporting ? '导出中…' : '导出聊天记录' }}
          </button>
        </div>
        <div v-if="inviteUrl" class="w-full p-2.5 rounded-lg bg-[var(--wx-chat-bg)] font-mono text-[11px] break-all select-all">
          {{ inviteUrl }}
        </div>
      </section>
    </div>
  </div>
</template>
