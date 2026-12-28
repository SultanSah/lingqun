<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Principal, Thread } from '../types';
import { api } from '../api';
import { DEFAULT_GROUP_RULES, formatWxTime } from '../utils';
import AvatarBadge from './AvatarBadge.vue';
import { BellOff, Pin, Plus, Search, Shield, X } from 'lucide-vue-next';

const props = defineProps<{
  thread: Thread;
  members: Principal[];
  allPrincipals: Principal[];
  me: Principal;
  onlineMap: Record<string, boolean | null>;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'updated'): void;
  (e: 'toggle-pin'): void;
  (e: 'toggle-mute'): void;
  (e: 'jump-to', messageId: string): void;
  (e: 'open-direct', principalId: string): void;
  (e: 'toast', text: string): void;
}>();

const title = ref(props.thread.title);
const announcement = ref(props.thread.announcement || '');
const routingMode = ref<'mentions' | 'roundtable' | 'router'>(props.thread.routing_mode || 'mentions');
const maxTurns = ref<number>(props.thread.max_turns || 3);
const routerPrincipalId = ref<string>(props.thread.router_principal_id || '');
const saving = ref(false);
const addingMember = ref(false);
const searchText = ref('');
const searchResults = ref<{ id: string; sender_name: string; content: unknown; created_at: string }[]>([]);
const searching = ref(false);

const agentMembers = computed(() => props.members.filter(m => m.kind === 'agent' && m.active));

watch(() => props.thread.id, () => {
  title.value = props.thread.title;
  announcement.value = props.thread.announcement || '';
  routingMode.value = props.thread.routing_mode || 'mentions';
  maxTurns.value = props.thread.max_turns || 3;
  routerPrincipalId.value = props.thread.router_principal_id || '';
  searchResults.value = [];
  searchText.value = '';
});

const availableToAdd = computed(() =>
  props.allPrincipals.filter(p => p.active && !props.members.some(m => m.id === p.id))
);

async function saveGroupSettings() {
  if (props.thread.kind !== 'group') return;
  saving.value = true;
  try {
    await api(`/threads/${props.thread.id}`, {
      method: 'PATCH',
      data: {
        title: title.value.trim() || props.thread.title,
        announcement: announcement.value,
        routing_mode: routingMode.value,
        max_turns: maxTurns.value,
        router_principal_id: routingMode.value === 'router' ? (routerPrincipalId.value || null) : null
      }
    });
    emit('updated');
    emit('toast', '群设置已保存');
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : '保存失败');
  } finally {
    saving.value = false;
  }
}

async function addParticipant(principalId: string) {
  try {
    await api(`/threads/${props.thread.id}/members`, { method: 'POST', data: { members: [principalId] } });
    addingMember.value = false;
    emit('updated');
    emit('toast', '已邀请加入群聊');
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : '邀请失败');
  }
}

async function runSearch() {
  const q = searchText.value.trim();
  if (!q) { searchResults.value = []; return; }
  searching.value = true;
  try {
    const res = await api<{ items: { id: string; sender_name: string; content: unknown; created_at: string }[] }>(
      `/search?q=${encodeURIComponent(q)}&thread_id=${encodeURIComponent(props.thread.id)}`
    );
    searchResults.value = res.items;
  } catch (err) {
    emit('toast', err instanceof Error ? err.message : '搜索失败');
  } finally {
    searching.value = false;
  }
}
</script>

<template>
  <aside class="w-72 sm:w-80 h-full bg-[var(--wx-surface)] border-l border-[var(--wx-border)] flex flex-col shrink-0 z-20 shadow-[var(--wx-shadow-float)] sm:shadow-none">
    <div class="h-14 px-4 border-b border-[var(--wx-border)] wx-glass-header flex items-center justify-between shrink-0">
      <span class="text-sm font-semibold text-[var(--wx-ink)]">聊天信息</span>
      <button type="button" @click="emit('close')" class="p-1.5 rounded-lg hover:bg-[var(--wx-list-hover)] text-[var(--wx-muted)] transition cursor-pointer">
        <X class="w-4 h-4" />
      </button>
    </div>

    <div class="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
      <!-- WeChat Member Avatar Matrix Grid -->
      <section>
        <div class="text-[11px] text-[var(--wx-muted)] mb-2.5">聊天成员 ({{ members.length }})</div>
        <div class="grid grid-cols-4 gap-y-3 gap-x-2">
          <button
            v-for="m in members"
            :key="m.id"
            type="button"
            @click="m.id !== me.id && emit('open-direct', m.id)"
            class="flex flex-col items-center gap-1 group cursor-pointer"
            :title="m.id === me.id ? m.name : `点击与 ${m.name} 私聊`"
          >
            <AvatarBadge :person="m" size="md" :show-presence="true" :online="onlineMap[m.id] ?? null" />
            <span class="text-[11px] text-[var(--wx-ink-secondary)] truncate w-full text-center group-hover:text-[#07C160]">{{ m.name }}</span>
          </button>

          <button
            v-if="thread.kind === 'group'"
            type="button"
            @click="addingMember = !addingMember"
            class="flex flex-col items-center gap-1 cursor-pointer"
            title="添加群成员"
          >
            <div class="w-10 h-10 rounded-[6px] border border-dashed border-[var(--wx-muted)] flex items-center justify-center text-[var(--wx-muted)] hover:border-[#07C160] hover:text-[#07C160]">
              <Plus class="w-5 h-5" />
            </div>
            <span class="text-[11px] text-[var(--wx-muted)]">添加</span>
          </button>
        </div>

        <!-- Inline Add Member Picker -->
        <div v-if="addingMember" class="mt-3 p-2.5 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] space-y-1.5">
          <div class="text-[11px] font-medium text-[var(--wx-ink-secondary)]">选择要拉进群的联系人：</div>
          <p v-if="!availableToAdd.length" class="text-[11px] text-[var(--wx-muted)]">全部联系人都在群里了</p>
          <button
            v-for="p in availableToAdd"
            :key="p.id"
            type="button"
            @click="addParticipant(p.id)"
            class="w-full px-2 py-1.5 rounded flex items-center gap-2 hover:bg-[var(--wx-surface)] text-left cursor-pointer"
          >
            <AvatarBadge :person="p" size="xs" />
            <span class="truncate flex-1 text-[var(--wx-ink)]">{{ p.name }}</span>
            <span class="text-[10px] text-[#07C160]">+ 拉入</span>
          </button>
        </div>
      </section>

      <!-- Group Name, Announcement & AI Anti-Loop Routing -->
      <section v-if="thread.kind === 'group'" class="space-y-3 pt-4 border-t border-[var(--wx-border)]">
        <div class="space-y-1">
          <label class="block text-[11px] text-[var(--wx-muted)]">群聊名称</label>
          <input
            v-model="title"
            type="text"
            maxlength="120"
            class="w-full px-2.5 py-1.5 rounded-md bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-xs text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
          />
        </div>

        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2">
            <label class="block text-[11px] text-[var(--wx-muted)]">群公告 / 协作群规（自动喂给群内 AI）</label>
            <button type="button" @click="announcement = DEFAULT_GROUP_RULES" class="text-[10.5px] text-[#07C160] hover:underline cursor-pointer shrink-0">
              填入推荐群规
            </button>
          </div>
          <textarea
            v-model="announcement"
            rows="3"
            maxlength="1000"
            placeholder="例如：DeepSeek 负责架构方案，Kimi 负责调研，结论尽量简明扼要。"
            class="w-full px-2.5 py-1.5 rounded-md bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-xs text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160] resize-none"
          />
        </div>

        <div class="p-3 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] space-y-2.5">
          <div class="flex items-center gap-1.5 font-medium text-[var(--wx-ink)]">
            <Shield class="w-3.5 h-3.5 text-[#07C160]" /> AI 群聊触发与防环策略
          </div>
          <select
            v-model="routingMode"
            class="w-full px-2.5 py-1.5 rounded-md bg-[var(--wx-surface)] border border-[var(--wx-border)] text-xs text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
          >
            <option value="mentions">仅 @ 触发（默认最省 Token）</option>
            <option value="roundtable">圆桌讨论（AI 自主依次回应，创造性最强但更耗额度）</option>
            <option value="router">智能主持人路由（自动选最合适的 AI）</option>
          </select>
          <p class="text-[10.5px] text-[var(--wx-muted)] leading-relaxed">
            {{ routingMode === 'roundtable'
              ? '被 @ 者优先回应，未 @ 者依次协作补充；达上限后自动停止并等人类成员接管。'
              : routingMode === 'router'
                ? '由主持人 AI 判断每条消息最适合哪 1–2 位成员回复。'
                : '仅在被 @ 时才触发 AI 回复，最省额度、完全防刷屏。' }}
          </p>
          <div v-if="routingMode === 'router' && agentMembers.length" class="space-y-1">
            <label class="block text-[11px] text-[var(--wx-muted)]">指定主持人 AI（负责决定谁发言）</label>
            <select
              v-model="routerPrincipalId"
              class="w-full px-2.5 py-1.5 rounded-md bg-[var(--wx-surface)] border border-[var(--wx-border)] text-xs text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
            >
              <option value="">自动选择群内第一位 AI</option>
              <option v-for="ag in agentMembers" :key="ag.id" :value="ag.id">{{ ag.name }}</option>
            </select>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] text-[var(--wx-muted)]">单轮最大自动接力次数</span>
            <input v-model.number="maxTurns" type="number" min="1" max="10" class="w-14 px-2 py-1 rounded bg-[var(--wx-surface)] border border-[var(--wx-border)] text-center text-xs" />
          </div>
        </div>

        <button
          type="button"
          :disabled="saving"
          @click="saveGroupSettings"
          class="w-full py-2 rounded-xl wx-btn-primary font-medium text-xs cursor-pointer"
        >
          {{ saving ? '保存中…' : '保存群设置' }}
        </button>
      </section>

      <!-- Pin & Mute Switches -->
      <section class="pt-4 border-t border-[var(--wx-border)] space-y-2.5">
        <button
          type="button"
          @click="emit('toggle-pin')"
          class="w-full flex items-center justify-between py-1.5 text-[var(--wx-ink)] cursor-pointer"
        >
          <span class="flex items-center gap-2"><Pin class="w-3.5 h-3.5 text-[var(--wx-muted)]" /> 置顶聊天</span>
          <span class="w-9 h-5 rounded-full transition relative" :class="thread.pinned ? 'bg-[#07C160]' : 'bg-gray-300 dark:bg-gray-600'">
            <span class="w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all" :class="thread.pinned ? 'left-4.5' : 'left-0.5'" />
          </span>
        </button>
        <button
          type="button"
          @click="emit('toggle-mute')"
          class="w-full flex items-center justify-between py-1.5 text-[var(--wx-ink)] cursor-pointer"
        >
          <span class="flex items-center gap-2"><BellOff class="w-3.5 h-3.5 text-[var(--wx-muted)]" /> 消息免打扰</span>
          <span class="w-9 h-5 rounded-full transition relative" :class="thread.muted ? 'bg-[#07C160]' : 'bg-gray-300 dark:bg-gray-600'">
            <span class="w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all" :class="thread.muted ? 'left-4.5' : 'left-0.5'" />
          </span>
        </button>
      </section>

      <!-- Search In-Chat History -->
      <section class="pt-4 border-t border-[var(--wx-border)] space-y-2">
        <div class="text-[11px] text-[var(--wx-muted)]">查找聊天内容</div>
        <form class="flex gap-1.5" @submit.prevent="runSearch">
          <div class="relative flex-1">
            <Search class="w-3.5 h-3.5 text-[var(--wx-muted)] absolute left-2.5 top-2" />
            <input
              v-model="searchText"
              type="search"
              placeholder="输入关键词回车搜索"
              class="w-full pl-8 pr-2 py-1.5 rounded-md bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-xs text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
            />
          </div>
          <button type="submit" class="px-2.5 py-1.5 rounded-md bg-[var(--wx-chat-bg)] hover:bg-[var(--wx-list-hover)] border border-[var(--wx-border)] text-xs cursor-pointer">
            搜索
          </button>
        </form>
        <p v-if="searching" class="text-[11px] text-[var(--wx-muted)]">搜索中…</p>
        <div v-else-if="searchResults.length" class="space-y-1.5 max-h-56 overflow-y-auto">
          <button
            v-for="r in searchResults"
            :key="r.id"
            type="button"
            @click="emit('jump-to', r.id)"
            class="w-full p-2 rounded-md bg-[var(--wx-chat-bg)] hover:bg-[var(--wx-list-hover)] text-left space-y-0.5 cursor-pointer"
          >
            <div class="flex justify-between text-[10.5px] text-[var(--wx-muted)]">
              <span class="font-medium text-[var(--wx-ink-secondary)]">{{ r.sender_name }}</span>
              <span>{{ formatWxTime(r.created_at) }}</span>
            </div>
            <div class="text-[11.5px] text-[var(--wx-ink)] line-clamp-2">{{ typeof r.content === 'string' ? r.content : JSON.stringify(r.content) }}</div>
          </button>
        </div>
      </section>
    </div>
  </aside>
</template>
