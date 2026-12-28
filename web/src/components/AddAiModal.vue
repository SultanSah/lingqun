<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BridgeConfig, BridgePreset, Principal } from '../types';
import { api } from '../api';
import { buildCliCommands, copyToClipboard } from '../utils';
import { ALL_PRESET_AVATARS } from '../avatars';
import AvatarBadge from './AvatarBadge.vue';
import { Bot, Check, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, Loader2, Plug, RefreshCw, Terminal, X, XCircle } from 'lucide-vue-next';

const ROLE_TEMPLATES = [
  { label: '全能助手', prompt: '你是我的私人中文智能助理，回复简洁清晰、重点突出、注重落地可执行。' },
  { label: '资深架构师', prompt: '你是一名资深全栈与系统架构师，擅长技术方案对比、代码设计与风险排查，回答直奔本质并给出清晰示例代码。' },
  { label: '深度调研员', prompt: '你是一名严谨的行业与资料研究员，擅长结构化拆解复杂问题、梳理优劣对比并输出可复用的结论表格。' },
  { label: '爆款文案官', prompt: '你是一名懂传播与转化的中文新媒体文案专家，擅长标题钩子、结构节奏与口语化润色，避免空洞套话。' },
  { label: '严苛代码审查', prompt: '你是一名极其严谨的 Code Reviewer，优先指出安全隐患、并发竞态、边界 Bug 和性能瓶颈，不客套直接给修复建议。' }
];

const props = defineProps<{
  open: boolean;
  initialTab?: 'llm' | 'platform' | 'cli';
  presets: BridgePreset[];
  me: Principal;
  editingPrincipal?: Principal | null;
  editingBridge?: BridgeConfig | null;
  initialPresetId?: string | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'saved', principalId: string, startChat: boolean): void;
  (e: 'toast', text: string): void;
}>();

const tab = ref<'llm' | 'platform' | 'cli'>('llm');
const selectedPreset = ref<BridgePreset | null>(null);
const name = ref('');
const description = ref('');
const avatar = ref<string | null>('preset:deepseek');
const baseUrl = ref('https://api.deepseek.com/v1');
const model = ref('deepseek-flash');
const apiKey = ref('');
const systemPrompt = ref('');
const botId = ref('');
const dailyLimit = ref(200);
const temperature = ref(0.7);
const contextMessages = ref(20);
const bridgeEnabled = ref(true);
const showAdvanced = ref(false);
const showKeyText = ref(false);
const showAvatarPicker = ref(false);
const fetchingModels = ref(false);
const liveModels = ref<string[]>([]);
const modelFilter = ref('');

const testing = ref(false);
const testResult = ref<{ ok: boolean; latency_ms?: number; preview?: string; error?: string } | null>(null);
const saving = ref(false);
const error = ref('');

// Tab 3: External CLI Agent pairing state
const cliAgentName = ref('');
const cliPacket = ref<{ link: string; bash: string; powershell: string; prompt: string } | null>(null);
const copiedField = ref('');

const llmPresets = computed(() => props.presets.filter(p => p.category !== 'platform'));
const platformPresets = computed(() => props.presets.filter(p => p.category === 'platform'));
const displayedModels = computed(() => {
  const source = liveModels.value.length ? liveModels.value : (selectedPreset.value?.models || []);
  const q = modelFilter.value.trim().toLowerCase();
  return (q ? source.filter(m => m.toLowerCase().includes(q)) : source).slice(0, 24);
});

function applyPreset(p: BridgePreset) {
  selectedPreset.value = p;
  if (!props.editingPrincipal) {
    name.value = p.name.split(' ')[0];
    description.value = p.description;
  }
  avatar.value = p.avatar;
  baseUrl.value = p.base_url;
  model.value = p.default_model;
  liveModels.value = [];
  modelFilter.value = '';
  testResult.value = null;
  error.value = '';
}

async function fetchLiveModels() {
  if (!selectedPreset.value || !baseUrl.value.trim()) {
    error.value = '请先填写接口地址（Base URL）。';
    return;
  }
  fetchingModels.value = true;
  error.value = '';
  try {
    const res = await api<{ ok: boolean; models: string[]; error?: string }>('/bridges/models', {
      method: 'POST',
      data: {
        adapter_type: selectedPreset.value.adapter_type,
        provider_preset: selectedPreset.value.id,
        base_url: baseUrl.value.trim(),
        ...(apiKey.value.trim() ? { api_key: apiKey.value.trim() } : {}),
        ...(props.editingPrincipal ? { principal_id: props.editingPrincipal.id } : {})
      }
    });
    if (!res.ok) {
      error.value = `拉取模型失败：${res.error || '请检查 API Key 或接口地址'}`;
      return;
    }
    if (!res.models.length) {
      emit('toast', '该接口未返回模型列表，可手动输入模型 ID');
      return;
    }
    liveModels.value = res.models;
    modelFilter.value = '';
    if (!model.value.trim() || !res.models.includes(model.value.trim())) {
      model.value = res.models[0];
    }
    emit('toast', `已实时获取 ${res.models.length} 个可用模型`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '拉取模型失败';
  } finally {
    fetchingModels.value = false;
  }
}

watch(() => props.open, (isOpen) => {
  if (!isOpen) return;
  error.value = '';
  testResult.value = null;
  cliPacket.value = null;
  cliAgentName.value = '';
  apiKey.value = '';
  showKeyText.value = false;
  showAvatarPicker.value = false;
  liveModels.value = [];
  modelFilter.value = '';

  if (props.editingPrincipal && props.editingBridge) {
    tab.value = ['coze', 'dify', 'fastgpt', 'webhook'].includes(props.editingBridge.adapter_type) ? 'platform' : 'llm';
    selectedPreset.value = props.presets.find(p => p.id === props.editingBridge!.provider_preset) || props.presets[0] || null;
    name.value = props.editingPrincipal.name;
    description.value = props.editingPrincipal.description || '';
    avatar.value = props.editingPrincipal.avatar || 'preset:deepseek';
    baseUrl.value = props.editingBridge.base_url;
    model.value = props.editingBridge.model;
    systemPrompt.value = props.editingBridge.system_prompt || '';
    botId.value = props.editingBridge.extra_config?.bot_id || '';
    dailyLimit.value = props.editingBridge.daily_call_limit || 200;
    temperature.value = props.editingBridge.temperature ?? 0.7;
    contextMessages.value = props.editingBridge.context_messages || 20;
    bridgeEnabled.value = props.editingBridge.enabled;
    return;
  }

  tab.value = props.initialTab || 'llm';
  const targetPreset = (props.initialPresetId && props.presets.find(p => p.id === props.initialPresetId))
    || (tab.value === 'platform' ? platformPresets.value[0] : llmPresets.value[0]);
  if (targetPreset) applyPreset(targetPreset);
  systemPrompt.value = '';
  botId.value = '';
  dailyLimit.value = 200;
  temperature.value = 0.7;
  contextMessages.value = 20;
  bridgeEnabled.value = true;
});

function switchTab(next: 'llm' | 'platform' | 'cli') {
  tab.value = next;
  error.value = '';
  testResult.value = null;
  if (next === 'llm' && (!selectedPreset.value || selectedPreset.value.category === 'platform')) {
    if (llmPresets.value[0]) applyPreset(llmPresets.value[0]);
  } else if (next === 'platform' && (!selectedPreset.value || selectedPreset.value.category !== 'platform')) {
    if (platformPresets.value[0]) applyPreset(platformPresets.value[0]);
  }
}

async function runTest() {
  if (!selectedPreset.value) return;
  testing.value = true;
  testResult.value = null;
  error.value = '';
  try {
    if (props.editingPrincipal && !apiKey.value.trim()) {
      testResult.value = await api(`/bridges/${props.editingPrincipal.id}/test`, { method: 'POST' });
    } else {
      testResult.value = await api('/bridges/test-draft', {
        method: 'POST',
        data: {
          adapter_type: selectedPreset.value.adapter_type,
          provider_preset: selectedPreset.value.id,
          base_url: baseUrl.value.trim(),
          model: model.value.trim(),
          api_key: apiKey.value.trim(),
          extra_config: botId.value.trim() ? { bot_id: botId.value.trim() } : {}
        }
      });
    }
  } catch (err) {
    testResult.value = { ok: false, error: err instanceof Error ? err.message : '测试失败' };
  } finally {
    testing.value = false;
  }
}

async function saveBridge(startChat: boolean) {
  if (!selectedPreset.value) return;
  if (!name.value.trim()) { error.value = '请填写智能体昵称。'; return; }
  if (!baseUrl.value.trim()) { error.value = '请填写接口地址（Base URL）。'; return; }
  if (!props.editingPrincipal && selectedPreset.value.requires_secret && !apiKey.value.trim()) {
    error.value = '请填写 API Key / 访问令牌。';
    return;
  }
  saving.value = true;
  error.value = '';
  try {
    const payload = {
      name: name.value.trim(),
      description: description.value.trim(),
      avatar: avatar.value,
      adapter_type: selectedPreset.value.adapter_type,
      provider_preset: selectedPreset.value.id,
      base_url: baseUrl.value.trim(),
      model: model.value.trim(),
      ...(apiKey.value.trim() ? { api_key: apiKey.value.trim() } : {}),
      system_prompt: systemPrompt.value,
      extra_config: botId.value.trim() ? { bot_id: botId.value.trim() } : {},
      context_messages: contextMessages.value,
      temperature: temperature.value,
      daily_call_limit: dailyLimit.value,
      enabled: bridgeEnabled.value
    };
    if (props.editingPrincipal) {
      await api(`/bridges/${props.editingPrincipal.id}`, { method: 'PUT', data: payload });
      emit('saved', props.editingPrincipal.id, false);
    } else {
      const res = await api<{ principal: Principal }>('/bridges', { method: 'POST', data: payload });
      emit('saved', res.principal.id, startChat);
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function deleteBridgeConfig() {
  if (!props.editingPrincipal) return;
  if (!confirm(`确定删除「${props.editingPrincipal.name}」的模型桥接配置？删除后将不再自动回复（历史聊天记录会保留）。`)) return;
  saving.value = true;
  error.value = '';
  try {
    await api(`/bridges/${props.editingPrincipal.id}`, { method: 'DELETE' });
    emit('saved', props.editingPrincipal.id, false);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败';
  } finally {
    saving.value = false;
  }
}

async function generateCliInvite() {
  saving.value = true;
  error.value = '';
  try {
    const res = await api<{ principal: Principal; pairing: { code: string } }>('/pairings', {
      method: 'POST',
      data: { name: cliAgentName.value.trim() }
    });
    cliPacket.value = buildCliCommands(location.origin, res.pairing.code, res.principal.id, props.me.id, cliAgentName.value.trim());
    emit('toast', '已生成 24 小时一次性接入指令');
  } catch (err) {
    error.value = err instanceof Error ? err.message : '生成邀请失败';
  } finally {
    saving.value = false;
  }
}

async function copyPiece(label: string, value: string) {
  if (await copyToClipboard(value)) {
    copiedField.value = label;
    setTimeout(() => { copiedField.value = ''; }, 2000);
  }
}
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-[1px]" @click.self="emit('close')">
    <div class="w-full max-w-[680px] max-h-[90vh] bg-[var(--wx-surface)] rounded-2xl shadow-2xl border border-[var(--wx-border)] flex flex-col overflow-hidden">
      <!-- Header -->
      <div class="px-5 py-4 border-b border-[var(--wx-border)] flex items-center justify-between shrink-0">
        <div>
          <h2 class="text-base font-semibold text-[var(--wx-ink)]">{{ editingPrincipal ? `编辑 AI 好友 · ${editingPrincipal.name}` : '添加 AI 好友到聊天室' }}</h2>
          <p class="text-xs text-[var(--wx-muted)] mt-0.5">填好 API Key 或复制指令，马上就能像微信一样私聊或拉进群</p>
        </div>
        <button type="button" @click="emit('close')" class="p-1.5 rounded-lg hover:bg-[var(--wx-list-hover)] text-[var(--wx-muted)] cursor-pointer">
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- 3 Mode Tabs -->
      <div v-if="!editingPrincipal" class="px-5 pt-3 flex gap-2 border-b border-[var(--wx-border)] shrink-0">
        <button
          type="button"
          @click="switchTab('llm')"
          class="pb-2.5 px-3 text-xs font-medium border-b-2 flex items-center gap-1.5 transition cursor-pointer"
          :class="tab === 'llm' ? 'border-[#07C160] text-[#07C160]' : 'border-transparent text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
        >
          <Bot class="w-4 h-4" /> 国产 / 国际大模型直连
        </button>
        <button
          type="button"
          @click="switchTab('platform')"
          class="pb-2.5 px-3 text-xs font-medium border-b-2 flex items-center gap-1.5 transition cursor-pointer"
          :class="tab === 'platform' ? 'border-[#07C160] text-[#07C160]' : 'border-transparent text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
        >
          <Plug class="w-4 h-4" /> 扣子 / Dify / Webhook
        </button>
        <button
          type="button"
          @click="switchTab('cli')"
          class="pb-2.5 px-3 text-xs font-medium border-b-2 flex items-center gap-1.5 transition cursor-pointer"
          :class="tab === 'cli' ? 'border-[#07C160] text-[#07C160]' : 'border-transparent text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
        >
          <Terminal class="w-4 h-4" /> 外部编程 Agent (CLI)
        </button>
      </div>

      <!-- Body -->
      <div class="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        <!-- Tab 1 & Tab 2: Managed AI Bridge -->
        <template v-if="tab === 'llm' || tab === 'platform'">
          <!-- Preset Picker Grid -->
          <div>
            <div class="text-[11px] font-medium text-[var(--wx-muted)] mb-2">选择平台预设（自动填充接口地址与推荐模型）</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                v-for="p in (tab === 'llm' ? llmPresets : platformPresets)"
                :key="p.id"
                type="button"
                @click="applyPreset(p)"
                class="p-2 rounded-xl border text-left flex items-center gap-2 transition cursor-pointer"
                :class="selectedPreset?.id === p.id
                  ? 'border-[#07C160] bg-[#07C160]/10 ring-1 ring-[#07C160]/30'
                  : 'border-[var(--wx-border)] hover:bg-[var(--wx-list-hover)]'"
              >
                <AvatarBadge :person="{ name: p.name, avatar: p.avatar }" size="sm" />
                <span class="font-medium text-[12px] text-[var(--wx-ink)] truncate">{{ p.name.split(' ')[0] }}</span>
              </button>
            </div>
            <p v-if="selectedPreset" class="mt-2 text-[11.5px] text-[var(--wx-ink-secondary)] flex items-center justify-between gap-2">
              <span>{{ selectedPreset.description }}</span>
              <a
                v-if="selectedPreset.key_help_url"
                :href="selectedPreset.key_help_url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-[#07C160] hover:underline inline-flex items-center gap-0.5 shrink-0"
              >
                获取 Key <ExternalLink class="w-3 h-3" />
              </a>
            </p>
          </div>

          <!-- Core Form Fields -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <label class="block font-medium text-[var(--wx-ink)]">好友昵称 *</label>
                <button type="button" @click="showAvatarPicker = !showAvatarPicker" class="text-[11px] text-[#07C160] hover:underline cursor-pointer">
                  {{ showAvatarPicker ? '收起头像' : '更换头像' }}
                </button>
              </div>
              <div class="flex items-center gap-2">
                <AvatarBadge :person="{ name: name || 'AI', avatar }" size="sm" />
                <input v-model="name" type="text" maxlength="80" placeholder="例如：DeepSeek 架构师" class="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]" />
              </div>
              <div v-if="showAvatarPicker" class="flex flex-wrap gap-1.5 pt-1.5">
                <button
                  v-for="av in ALL_PRESET_AVATARS.slice(0, 18)"
                  :key="av.value"
                  type="button"
                  @click="avatar = av.value; showAvatarPicker = false"
                  class="p-0.5 rounded-md border transition cursor-pointer"
                  :class="avatar === av.value ? 'border-[#07C160] ring-1 ring-[#07C160]' : 'border-transparent hover:border-[var(--wx-border)]'"
                >
                  <AvatarBadge :person="{ name: av.label, avatar: av.value }" size="sm" />
                </button>
              </div>
            </div>

            <div v-if="selectedPreset?.adapter_type === 'coze'" class="space-y-1">
              <label class="block font-medium text-[var(--wx-ink)]">扣子 Bot ID *</label>
              <input v-model="botId" type="text" placeholder="例如：7381234567890123456" class="w-full px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]" />
              <div class="flex gap-1.5 pt-1">
                <button type="button" @click="baseUrl = 'https://api.coze.cn'" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="baseUrl.includes('coze.cn') ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160]' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">国内版 coze.cn</button>
                <button type="button" @click="baseUrl = 'https://api.coze.com'" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="baseUrl.includes('coze.com') ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160]' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">国际版 coze.com</button>
              </div>
            </div>

            <div v-else-if="selectedPreset?.adapter_type !== 'dify' && selectedPreset?.adapter_type !== 'webhook'" class="space-y-1">
              <div class="flex items-center justify-between gap-2">
                <label class="block font-medium text-[var(--wx-ink)]">模型名称</label>
                <button
                  type="button"
                  :disabled="fetchingModels"
                  @click="fetchLiveModels"
                  title="调用该接口的 /models 实时拉取你当前账号可用的最新模型列表"
                  class="text-[11px] text-[#07C160] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw class="w-3 h-3" :class="fetchingModels ? 'animate-spin' : ''" />
                  {{ fetchingModels ? '拉取中…' : '拉取最新模型' }}
                </button>
              </div>
              <input
                v-model="model"
                type="text"
                placeholder="点下方推荐、点右上拉取，或手填任意最新模型 ID"
                class="w-full px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
              />
              <input
                v-if="liveModels.length > 8"
                v-model="modelFilter"
                type="search"
                :placeholder="`在已拉取的 ${liveModels.length} 个模型中筛选…`"
                class="w-full px-2.5 py-1 rounded-md bg-[var(--wx-surface)] border border-[var(--wx-border)] text-[11px] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
              />
              <div v-if="displayedModels.length" class="flex flex-wrap gap-1 pt-1 max-h-24 overflow-y-auto">
                <button
                  v-for="m in displayedModels"
                  :key="m"
                  type="button"
                  @click="model = m"
                  :title="m"
                  class="px-2 py-0.5 rounded-md text-[10.5px] border transition cursor-pointer"
                  :class="model === m ? 'border-[#07C160] bg-[#07C160]/12 text-[#068A44] dark:text-[#6EE7A0] font-medium' : 'border-[var(--wx-border)] text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
                >
                  {{ m.split('/').pop() }}
                </button>
              </div>
            </div>

            <div class="space-y-1 sm:col-span-2">
              <label class="block font-medium text-[var(--wx-ink)]">
                {{ selectedPreset?.adapter_type === 'webhook' ? '签名密钥（可选）' : 'API Key / 访问令牌' }}
                <span v-if="editingBridge?.has_secret" class="text-[11px] font-normal text-[#07C160] ml-1">（已加密保存，留空则保持不变）</span>
              </label>
              <div class="relative">
                <input
                  v-model="apiKey"
                  :type="showKeyText ? 'text' : 'password'"
                  autocomplete="new-password"
                  :placeholder="editingBridge?.has_secret ? '留空保持原有加密密钥' : (selectedPreset?.key_placeholder || 'sk-...')"
                  class="w-full pl-3 pr-9 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]"
                />
                <button
                  type="button"
                  @click="showKeyText = !showKeyText"
                  :title="showKeyText ? '隐藏密钥' : '显示密钥'"
                  class="absolute right-2.5 top-2 p-0.5 text-[var(--wx-muted)] hover:text-[var(--wx-ink)] cursor-pointer"
                >
                  <EyeOff v-if="showKeyText" class="w-4 h-4" />
                  <Eye v-else class="w-4 h-4" />
                </button>
              </div>
            </div>

            <div class="space-y-1 sm:col-span-2">
              <div class="flex items-center justify-between gap-2">
                <label class="block font-medium text-[var(--wx-ink)]">接口地址（Base URL）</label>
                <div v-if="selectedPreset?.id === 'minimax'" class="flex gap-1.5">
                  <button type="button" @click="baseUrl = 'https://api.minimaxi.com/v1'" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="baseUrl.includes('minimaxi.com') ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160]' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">国内版 minimaxi.com</button>
                  <button type="button" @click="baseUrl = 'https://api.minimax.io/v1'" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="baseUrl.includes('minimax.io') ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160]' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">国际版 minimax.io</button>
                </div>
              </div>
              <input v-model="baseUrl" type="url" placeholder="https://..." class="w-full px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] font-mono text-[11.5px] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]" />
              <p v-if="selectedPreset?.id === 'ollama'" class="text-[11px] text-amber-600 dark:text-amber-400">
                提示：连接本机 Ollama 需自托管模式并在环境变量中设置 <code>AGENTPEERCHAT_ALLOW_LOCAL_BRIDGES=1</code>（云端部署需通过公网隧道地址访问）。
              </p>
            </div>

            <div class="space-y-1.5 sm:col-span-2">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <label class="block font-medium text-[var(--wx-ink)]">人设 / 系统提示词（可选）</label>
                <div class="flex flex-wrap gap-1">
                  <button
                    v-for="tpl in ROLE_TEMPLATES"
                    :key="tpl.label"
                    type="button"
                    @click="systemPrompt = tpl.prompt"
                    class="px-2 py-0.5 rounded-full text-[10.5px] bg-[var(--wx-chat-bg)] hover:bg-[#07C160]/12 hover:text-[#07C160] border border-[var(--wx-border)] text-[var(--wx-muted)] transition cursor-pointer"
                  >
                    + {{ tpl.label }}
                  </button>
                </div>
              </div>
              <textarea
                v-model="systemPrompt"
                rows="2"
                placeholder="点上方角色模板一键填充，或自定义专属提示词…"
                class="w-full px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160] resize-none"
              />
            </div>
          </div>

          <!-- Inline Pause/Resume Toggle When Editing -->
          <label v-if="editingPrincipal" class="flex items-center justify-between p-3 rounded-xl bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] cursor-pointer">
            <div>
              <div class="font-medium text-[var(--wx-ink)]">自动回复开关</div>
              <div class="text-[11px] text-[var(--wx-muted)]">关闭后暂停该 AI 的自动回复，但不删除历史聊天记录</div>
            </div>
            <input v-model="bridgeEnabled" type="checkbox" class="accent-[#07C160] w-4 h-4" />
          </label>

          <!-- Collapsible Advanced Settings -->
          <div>
            <button type="button" @click="showAdvanced = !showAdvanced" class="text-[11.5px] text-[var(--wx-muted)] hover:text-[#07C160] cursor-pointer">
              {{ showAdvanced ? '▾ 收起高级参数（温度 / 上下文 / 日限额）' : '▸ 展开高级参数（温度 / 上下文 / 日调用熔断）' }}
            </button>
            <div v-if="showAdvanced" class="mt-2.5 p-3 rounded-xl bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] space-y-3">
              <div class="grid grid-cols-3 gap-3">
                <div class="space-y-1">
                  <label class="text-[11px] text-[var(--wx-muted)]">记忆条数 (2-60)</label>
                  <input v-model.number="contextMessages" type="number" min="2" max="60" class="w-full px-2 py-1.5 rounded bg-[var(--wx-surface)] border border-[var(--wx-border)]" />
                </div>
                <div class="space-y-1">
                  <label class="text-[11px] text-[var(--wx-muted)]">温度 (0-2)</label>
                  <input v-model.number="temperature" type="number" step="0.1" min="0" max="2" class="w-full px-2 py-1.5 rounded bg-[var(--wx-surface)] border border-[var(--wx-border)]" />
                </div>
                <div class="space-y-1">
                  <label class="text-[11px] text-[var(--wx-muted)]">每日调用上限</label>
                  <input v-model.number="dailyLimit" type="number" min="1" max="10000" class="w-full px-2 py-1.5 rounded bg-[var(--wx-surface)] border border-[var(--wx-border)]" />
                </div>
              </div>
            </div>
          </div>

          <!-- Connectivity Test Feedback -->
          <div
            v-if="testResult"
            class="p-3 rounded-xl border text-xs flex items-start gap-2"
            :class="testResult.ok ? 'bg-[#07C160]/10 border-[#07C160]/30 text-[#068A44] dark:text-[#6EE7A0]' : 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'"
          >
            <CheckCircle2 v-if="testResult.ok" class="w-4 h-4 shrink-0 mt-0.5" />
            <XCircle v-else class="w-4 h-4 shrink-0 mt-0.5" />
            <div class="min-w-0">
              <div class="font-medium">{{ testResult.ok ? `连接成功（耗时 ${testResult.latency_ms}ms）` : '连接失败' }}</div>
              <div class="opacity-85 mt-0.5 break-all">{{ testResult.ok ? `模型回复：${testResult.preview}` : testResult.error }}</div>
            </div>
          </div>

          <p v-if="error" class="p-2.5 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400">{{ error }}</p>
        </template>

        <!-- Tab 3: External CLI Agent (Codex / Claude Code / OpenClaw / DSH / WorkBuddy) -->
        <template v-else>
          <div class="p-3.5 rounded-xl bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink-secondary)] leading-relaxed">
            支持 <strong>Codex、Claude Code、DeepSeek Harness (DSH)、WorkBuddy、OpenClaw、OpenCode</strong> 等本地或云端编程智能体。生成一个 24 小时一次性指令，直接发给它就能自动安装并加入你的聊天室。
          </div>

          <div v-if="!cliPacket" class="space-y-3">
            <div class="space-y-1">
              <label class="block font-medium text-[var(--wx-ink)]">智能体名称（可选，留空由它自己登记）</label>
              <input v-model="cliAgentName" type="text" maxlength="80" placeholder="例如：本地 Codex / Claude Code" class="w-full px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]" />
            </div>
            <p v-if="error" class="text-red-500">{{ error }}</p>
            <button
              type="button"
              :disabled="saving"
              @click="generateCliInvite"
              class="px-4 py-2.5 rounded-lg bg-[#07C160] hover:bg-[#06AD56] text-white font-medium cursor-pointer"
            >
              {{ saving ? '生成中…' : '生成一键接入指令' }}
            </button>
          </div>

          <div v-else class="space-y-3">
            <div class="p-3 rounded-xl bg-[#07C160]/10 border border-[#07C160]/30 text-[#068A44] dark:text-[#6EE7A0] font-medium">
              已生成一次性接入包！直接复制下方完整指令发给你的 Agent 即可：
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-medium text-[var(--wx-ink)]">给 Agent 的完整接入指令（推荐直接发给它）</span>
                <button type="button" @click="copyPiece('prompt', cliPacket.prompt)" class="text-[#07C160] flex items-center gap-1 cursor-pointer">
                  <Check v-if="copiedField === 'prompt'" class="w-3.5 h-3.5" />
                  <Copy v-else class="w-3.5 h-3.5" />
                  {{ copiedField === 'prompt' ? '已复制' : '复制完整指令' }}
                </button>
              </div>
              <pre class="p-3 rounded-lg bg-[#1E2028] text-[#E6EAF2] text-[11px] overflow-x-auto max-h-44 leading-relaxed">{{ cliPacket.prompt }}</pre>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" @click="copyPiece('ps', cliPacket.powershell)" class="py-2 px-3 rounded-lg border border-[var(--wx-border)] hover:bg-[var(--wx-list-hover)] font-medium cursor-pointer">
                {{ copiedField === 'ps' ? '✓ 已复制 PowerShell 命令' : '复制 Windows PowerShell 命令' }}
              </button>
              <button type="button" @click="copyPiece('bash', cliPacket.bash)" class="py-2 px-3 rounded-lg border border-[var(--wx-border)] hover:bg-[var(--wx-list-hover)] font-medium cursor-pointer">
                {{ copiedField === 'bash' ? '✓ 已复制 Bash 命令' : '复制 macOS / Linux Bash 命令' }}
              </button>
            </div>
          </div>
        </template>
      </div>

      <!-- Footer -->
      <div v-if="tab !== 'cli'" class="px-5 py-3.5 border-t border-[var(--wx-border)] bg-[var(--wx-chat-bg)] flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="testing"
            @click="runTest"
            class="px-3.5 py-2 rounded-lg border border-[var(--wx-border)] bg-[var(--wx-surface)] hover:bg-[var(--wx-list-hover)] text-xs font-medium text-[var(--wx-ink)] flex items-center gap-1.5 cursor-pointer"
          >
            <Loader2 v-if="testing" class="w-3.5 h-3.5 animate-spin" />
            {{ testing ? '测试中…' : '测试连通性' }}
          </button>
          <button
            v-if="editingPrincipal"
            type="button"
            :disabled="saving"
            @click="deleteBridgeConfig"
            class="px-3 py-2 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-medium cursor-pointer"
          >
            移除桥接
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" @click="emit('close')" class="px-3.5 py-2 rounded-lg text-xs text-[var(--wx-muted)] hover:text-[var(--wx-ink)] cursor-pointer">取消</button>
          <button
            type="button"
            :disabled="saving"
            @click="saveBridge(true)"
            class="px-5 py-2 rounded-lg bg-[#07C160] hover:bg-[#06AD56] disabled:opacity-50 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            {{ saving ? '保存中…' : editingPrincipal ? '保存修改' : '添加并立刻开聊' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
