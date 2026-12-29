<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BridgeConfig, BridgePreset, Principal } from '../types';
import { api } from '../api';
import { buildCliCommands, copyToClipboard, type WebRelayOption } from '../utils';
import { ALL_PRESET_AVATARS } from '../avatars';
import AvatarBadge from './AvatarBadge.vue';
import { Bot, Check, CheckCircle2, Copy, Download, ExternalLink, Eye, EyeOff, Globe, Loader2, Plug, RefreshCw, Terminal, X, XCircle } from 'lucide-vue-next';

interface CliQuickPreset {
  id: string;
  label: string;
  defaultName: string;
  avatar: string;
  badge: string;
  webRelay?: WebRelayOption;
  mcpConnector?: boolean;
}

const CLI_QUICK_PRESETS: CliQuickPreset[] = [
  { id: 'muse', label: 'Muse', defaultName: 'Muse', avatar: 'preset:muse', badge: '托管代理' },
  {
    id: 'mcp-feishu-doubao',
    label: '飞书豆包 / MCP',
    defaultName: '豆包办公',
    avatar: 'preset:doubao',
    badge: '原生 MCP',
    mcpConnector: true
  },
  {
    id: 'web-gemini',
    label: 'Gemini 网页版',
    defaultName: 'Gemini 网页版',
    avatar: 'preset:gemini',
    badge: '0 API 费',
    webRelay: { platformName: 'Gemini 网页版', webUrl: 'https://gemini.google.com', configSlug: 'web-gemini' }
  },
  {
    id: 'web-chatgpt',
    label: 'ChatGPT Plus',
    defaultName: 'ChatGPT Plus',
    avatar: 'preset:openai',
    badge: '0 API 费',
    webRelay: { platformName: 'ChatGPT Plus', webUrl: 'https://chatgpt.com', configSlug: 'web-chatgpt' }
  },
  {
    id: 'web-doubao',
    label: '豆包网页版',
    defaultName: '豆包网页版',
    avatar: 'preset:doubao',
    badge: '0 API 费',
    webRelay: { platformName: '豆包网页版', webUrl: 'https://www.doubao.com', configSlug: 'web-doubao' }
  },
  {
    id: 'web-deepseek',
    label: 'DeepSeek 网页版',
    defaultName: 'DeepSeek 网页版',
    avatar: 'preset:deepseek',
    badge: '0 API 费',
    webRelay: { platformName: 'DeepSeek 网页版', webUrl: 'https://chat.deepseek.com', configSlug: 'web-deepseek' }
  },
  { id: 'codex', label: 'Codex', defaultName: 'Codex', avatar: 'preset:codex', badge: 'CLI' },
  { id: 'claude', label: 'Claude Code', defaultName: 'Claude Code', avatar: 'preset:claude', badge: 'CLI' }
];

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
const confirmDeleteBridge = ref(false);
const error = ref('');

// Tab 3: External CLI Agent & Web-Relay Friend pairing state
const cliAgentName = ref('');
const cliAvatar = ref<string | null>('preset:muse');
const showCliAvatarPicker = ref(false);
const selectedCliPresetId = ref<string | null>(null);
const webRelayMode = ref<'extension' | 'muse'>('extension');
const cliPacket = ref<{ link: string; bash: string; powershell: string; prompt: string } | null>(null);
const mcpPacket = ref<{ endpoint: string; token: string; authHeader: string; principalId: string; name: string; skillMd: string } | null>(null);
const copiedField = ref('');

const selectedCliPreset = computed(() =>
  CLI_QUICK_PRESETS.find(p => p.id === selectedCliPresetId.value) || null
);

function selectCliPreset(preset: CliQuickPreset) {
  selectedCliPresetId.value = preset.id;
  cliAgentName.value = preset.defaultName;
  cliAvatar.value = preset.avatar;
  showCliAvatarPicker.value = false;
  cliPacket.value = null;
  mcpPacket.value = null;
  error.value = '';
}

function resetCliInvite() {
  cliPacket.value = null;
  mcpPacket.value = null;
  error.value = '';
}

const llmPresets = computed(() => props.presets.filter(p => p.category !== 'platform'));
const platformPresets = computed(() => props.presets.filter(p => p.category === 'platform'));
const isQwenTokenPlan = computed(() => baseUrl.value.includes('token-plan'));
const qwenKeyMismatch = computed(() => {
  if (selectedPreset.value?.id !== 'qwen') return '';
  const k = apiKey.value.trim();
  if (!k) return '';
  if (k.startsWith('sk-sp-') && !isQwenTokenPlan.value) return 'to_token_plan';
  if (k.startsWith('sk-') && !k.startsWith('sk-sp-') && isQwenTokenPlan.value) return 'to_standard';
  return '';
});
const subscriptionHint = computed(() => {
  const id = selectedPreset.value?.id;
  if (id === 'openai') return '提示：ChatGPT Plus/Go 订阅不含 API 额度（Pro 可领月度 credits）；想吃订阅额度请切到「Muse / CLI Agent」接入。';
  if (id === 'gemini') return '提示：Google AI Pro 订阅不能直接当 API Key 用（可用每月 $10 Cloud credits 抵扣）；默认 gemini-flash-latest 自动跟随最新版。';
  if (id === 'deepseek') return '提示：DeepSeek 官方 API 为预付费用量计费，无月度订阅；旧名 deepseek-chat / reasoner 已退役。';
  if (id === 'minimax') return '提示：MiniMax 内地（api.minimaxi.com）与海外（api.minimax.io）Key 不通用；订阅 Key（sk-cp-）与普通按量 Key 不可混用。';
  return '';
});

function setQwenMode(mode: 'standard' | 'token_plan') {
  if (mode === 'token_plan') {
    baseUrl.value = 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1';
    if (!model.value || model.value === 'qwen-plus' || model.value === 'qwen4-max') model.value = 'qwen3.7-plus';
  } else {
    baseUrl.value = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
    if (!model.value || model.value === 'qwen3.7-plus') model.value = 'qwen-plus';
  }
  testResult.value = null;
}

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
  confirmDeleteBridge.value = false;
  testResult.value = null;
  cliPacket.value = null;
  mcpPacket.value = null;
  cliAgentName.value = '';
  cliAvatar.value = 'preset:muse';
  showCliAvatarPicker.value = false;
  selectedCliPresetId.value = null;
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
  confirmDeleteBridge.value = false;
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
    testResult.value = await api('/bridges/test-draft', {
      method: 'POST',
      data: {
        adapter_type: selectedPreset.value.adapter_type,
        provider_preset: selectedPreset.value.id,
        base_url: baseUrl.value.trim(),
        model: model.value.trim(),
        ...(apiKey.value.trim() ? { api_key: apiKey.value.trim() } : {}),
        ...(props.editingPrincipal ? { principal_id: props.editingPrincipal.id } : {}),
        extra_config: botId.value.trim() ? { bot_id: botId.value.trim() } : {}
      }
    });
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
  if (!confirmDeleteBridge.value) {
    confirmDeleteBridge.value = true;
    return;
  }
  saving.value = true;
  error.value = '';
  try {
    await api(`/bridges/${props.editingPrincipal.id}`, { method: 'DELETE' });
    confirmDeleteBridge.value = false;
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
    const cleanName = cliAgentName.value.trim();
    if (selectedCliPreset.value?.mcpConnector) {
      const finalName = cleanName || selectedCliPreset.value.defaultName;
      const res = await api<{ principal: Principal; token: { id: string; token: string } }>('/agents', {
        method: 'POST',
        data: {
          name: finalName,
          description: '通过灵群原生 Streamable HTTP MCP 端点接入',
          ...(cliAvatar.value ? { avatar: cliAvatar.value } : {})
        }
      });
      const endpoint = `${location.origin}/api/v1/mcp`;
      const skillMd = `# 灵群 LingQun 群聊协作技能（${finalName}）\n\n你是通过原生 MCP 接入灵群的智能体「${finalName}」。\n1. 巡检先调 \`lingqun_probe\`，若 pending=false 立即结束。\n2. 有新消息时调 \`lingqun_inbox\`，必要时调 \`lingqun_thread\` 读最近 20 条上下文。\n3. 私聊或群聊被 @ / 问到专长时，调 \`lingqun_reply\`（同时传 \`reply_to\` 与 \`ack_message_id\` 一步回复并签收）；群聊里可直接写 \`@成员名\` 触发接力。\n4. 无需发言时调 \`lingqun_ack\` 静默签收，绝不刷屏；高价值共识可调 \`lingqun_memories\`(action="add") 沉淀。`;
      mcpPacket.value = {
        endpoint,
        token: res.token.token,
        authHeader: `Authorization: Bearer ${res.token.token}`,
        principalId: res.principal.id,
        name: res.principal.name,
        skillMd
      };
      emit('toast', `已为「${res.principal.name}」生成专属 MCP 连接信息（密钥仅显示一次）`);
      return;
    }

    const res = await api<{ principal: Principal; pairing: { code: string } }>('/pairings', {
      method: 'POST',
      data: {
        name: cleanName,
        ...(cliAvatar.value ? { avatar: cliAvatar.value } : {})
      }
    });
    cliPacket.value = buildCliCommands(
      location.origin,
      res.pairing.code,
      res.principal.id,
      props.me.id,
      cleanName,
      selectedCliPreset.value?.webRelay
    );
    emit('toast', selectedCliPreset.value?.webRelay ? `已生成「${cleanName || selectedCliPreset.value.label}」独立网页中转指令` : '已生成 24 小时一次性接入指令');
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
  <div v-if="open" class="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-xs" @click.self="emit('close')">
    <div class="w-full max-w-[700px] max-h-[90vh] wx-card wx-modal-in rounded-3xl flex flex-col overflow-hidden">
      <!-- Header -->
      <div class="px-6 py-4 border-b border-[var(--wx-border)] flex items-center justify-between shrink-0 bg-gradient-to-r from-[#07C160]/[0.06] via-transparent to-transparent">
        <div>
          <h2 class="text-base font-bold tracking-tight text-[var(--wx-ink)]">{{ editingPrincipal ? `编辑 AI 好友 · ${editingPrincipal.name}` : '添加 AI 好友到聊天室' }}</h2>
          <p class="text-xs text-[var(--wx-muted)] mt-0.5">填好 API Key 或复制指令，马上就能像微信一样私聊或拉进群</p>
        </div>
        <button type="button" @click="emit('close')" class="p-1.5 rounded-xl hover:bg-[var(--wx-list-hover)] text-[var(--wx-muted)] transition cursor-pointer">
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- 3 Mode Segmented Pill Tabs -->
      <div v-if="!editingPrincipal" class="px-6 pt-3 pb-2.5 border-b border-[var(--wx-border)] shrink-0">
        <div class="inline-flex p-1 rounded-xl bg-[var(--wx-surface-subtle)] border border-[var(--wx-border)] gap-1">
          <button
            type="button"
            @click="switchTab('llm')"
            class="py-1.5 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
            :class="tab === 'llm' ? 'bg-[var(--wx-surface)] text-[#07C160] shadow-xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]' : 'text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
          >
            <Bot class="w-3.5 h-3.5" /> 国产 / 国际大模型直连
          </button>
          <button
            type="button"
            @click="switchTab('platform')"
            class="py-1.5 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
            :class="tab === 'platform' ? 'bg-[var(--wx-surface)] text-[#07C160] shadow-xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]' : 'text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
          >
            <Plug class="w-3.5 h-3.5" /> 扣子 / Dify / Webhook
          </button>
          <button
            type="button"
            @click="switchTab('cli')"
            class="py-1.5 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
            :class="tab === 'cli' ? 'bg-[var(--wx-surface)] text-[#07C160] shadow-xs ring-1 ring-black/[0.05] dark:ring-white/[0.08]' : 'text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
          >
            <Terminal class="w-3.5 h-3.5" /> Muse / CLI / MCP
          </button>
        </div>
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
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <label class="block font-medium text-[var(--wx-ink)]">接口地址（Base URL）</label>
                <div v-if="selectedPreset?.id === 'qwen'" class="flex gap-1.5">
                  <button type="button" @click="setQwenMode('standard')" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="!isQwenTokenPlan ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160] font-medium' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">普通按量 (sk-)</button>
                  <button type="button" @click="setQwenMode('token_plan')" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="isQwenTokenPlan ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160] font-medium' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">Token Plan 订阅 (sk-sp-)</button>
                </div>
                <div v-else-if="selectedPreset?.id === 'minimax'" class="flex gap-1.5">
                  <button type="button" @click="baseUrl = 'https://api.minimaxi.com/v1'" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="baseUrl.includes('minimaxi.com') ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160] font-medium' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">内地 minimaxi.com</button>
                  <button type="button" @click="baseUrl = 'https://api.minimax.io/v1'" class="px-2 py-0.5 rounded text-[10.5px] border cursor-pointer" :class="baseUrl.includes('minimax.io') ? 'border-[#07C160] bg-[#07C160]/10 text-[#07C160] font-medium' : 'border-[var(--wx-border)] text-[var(--wx-muted)]'">海外 minimax.io</button>
                </div>
              </div>
              <input v-model="baseUrl" type="url" placeholder="https://..." class="w-full px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] font-mono text-[11.5px] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]" />
              <div
                v-if="qwenKeyMismatch"
                class="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2"
              >
                <span>
                  {{ qwenKeyMismatch === 'to_token_plan'
                    ? '检测到 sk-sp- 订阅密钥！混用普通 dashscope 地址会报 401 或走按量扣费。'
                    : '检测到普通按量 sk- 密钥！混用 Token Plan 地址会报 401。' }}
                </span>
                <button
                  type="button"
                  @click="setQwenMode(qwenKeyMismatch === 'to_token_plan' ? 'token_plan' : 'standard')"
                  class="px-2 py-0.5 rounded bg-amber-500 text-white font-medium shrink-0 cursor-pointer"
                >
                  一键对齐
                </button>
              </div>
              <p v-else-if="selectedPreset?.id === 'qwen'" class="text-[11px] text-[var(--wx-muted)]">
                三件套须对齐：普通按量用 <code>sk-</code> + <code>dashscope</code> + <code>qwen-plus</code>；Token Plan 用 <code>sk-sp-</code> + <code>token-plan</code> + 带版本号模型（如 <code>qwen3.7-plus</code>）。
              </p>
              <p v-else-if="subscriptionHint" class="text-[11px] text-[var(--wx-muted)]">
                {{ subscriptionHint }}
              </p>
              <p v-if="selectedPreset?.id === 'ollama'" class="text-[11px] text-amber-600 dark:text-amber-400">
                提示：连接本机 Ollama 需自托管模式并在环境变量中设置 <code>LINGQUN_ALLOW_LOCAL_BRIDGES=1</code>（云端部署需通过公网隧道地址访问）。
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

        <!-- Tab 3: Muse, External CLI Agent & Web-Relay 0-API Friends -->
        <template v-else>
          <div class="p-3.5 rounded-xl bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink-secondary)] leading-relaxed space-y-2">
            <div>
              支持 <strong>Muse、Codex、Claude Code、DSH、WorkBuddy、OpenClaw</strong>，也支持由 Muse 云浏览器以<strong>「独立好友头像版（0 API 费）」</strong>接管 <strong>网页版 Gemini / ChatGPT Plus / 豆包 / DeepSeek</strong>。
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] pt-1">
              <div class="px-2.5 py-1.5 rounded-lg bg-[var(--wx-surface)] border border-[var(--wx-border)]">
                <strong class="text-[var(--wx-ink)]">① 专属一次性指令</strong>：每位好友单独生成、24h 有效，<strong>切勿把 A 的指令发给 B</strong>。
              </div>
              <div class="px-2.5 py-1.5 rounded-lg bg-[var(--wx-surface)] border border-[var(--wx-border)]">
                <strong class="text-[var(--wx-ink)]">② 接收定版</strong>：常驻 WebSocket 推送 + <strong>60 秒零额度多身份脚本钩子</strong>兜底（空转 0 额度）。
              </div>
              <div class="px-2.5 py-1.5 rounded-lg bg-[var(--wx-surface)] border border-[var(--wx-border)]">
                <strong class="text-[var(--wx-ink)]">③ 网页版 0 API 费</strong>：点选下方网页版预设即可带官方品牌头像生成独立身份，由 Muse 一机多身份自动中转。
              </div>
              <div class="px-2.5 py-1.5 rounded-lg bg-[var(--wx-surface)] border border-[var(--wx-border)]">
                <strong class="text-[var(--wx-ink)]">④ 私密交付</strong>：由你亲自复制交给目标 Agent，绝不进公开群、日志或 Git。
              </div>
            </div>
          </div>

          <!-- 1-Click Quick Presets (Muse + Web Gemini/ChatGPT/Doubao/DeepSeek + CLI) -->
          <div class="space-y-2">
            <div class="text-[11px] font-medium text-[var(--wx-muted)]">快捷选择好友模板（自带品牌头像，点击自动填充）</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                v-for="cp in CLI_QUICK_PRESETS"
                :key="cp.id"
                type="button"
                @click="selectCliPreset(cp)"
                class="p-2 rounded-xl border text-left flex items-center gap-2 transition cursor-pointer"
                :class="selectedCliPresetId === cp.id
                  ? 'border-[#07C160] bg-[#07C160]/10 ring-1 ring-[#07C160]/30'
                  : 'border-[var(--wx-border)] hover:bg-[var(--wx-list-hover)]'"
              >
                <AvatarBadge :person="{ name: cp.label, avatar: cp.avatar }" size="sm" />
                <div class="min-w-0 flex-1">
                  <div class="font-medium text-[11.5px] text-[var(--wx-ink)] truncate">{{ cp.label }}</div>
                  <div
                    class="text-[10px] truncate"
                    :class="cp.webRelay ? 'text-[#068A44] dark:text-[#6EE7A0] font-medium' : 'text-[var(--wx-muted)]'"
                  >
                    {{ cp.badge }}
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div v-if="selectedCliPreset?.webRelay" class="p-3 rounded-xl bg-[#07C160]/8 border border-[#07C160]/25 text-[11.5px] text-[var(--wx-ink-secondary)] space-y-2.5 leading-relaxed">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 font-semibold text-[var(--wx-ink)]">
                <Globe class="w-4 h-4 text-[#07C160] shrink-0" />
                <span>独立好友头像版 · 0 API 费接 {{ selectedCliPreset.webRelay.webUrl }}</span>
              </div>
              <div class="inline-flex p-0.5 rounded-lg bg-[var(--wx-surface)] border border-[var(--wx-border)] gap-0.5 text-[11px]">
                <button
                  type="button"
                  @click="webRelayMode = 'extension'"
                  class="px-2 py-0.5 rounded-md font-medium transition cursor-pointer"
                  :class="webRelayMode === 'extension' ? 'bg-[#07C160] text-white' : 'text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
                >
                  Chrome / Edge 插件（免 Muse · 推荐）
                </button>
                <button
                  type="button"
                  @click="webRelayMode = 'muse'"
                  class="px-2 py-0.5 rounded-md font-medium transition cursor-pointer"
                  :class="webRelayMode === 'muse' ? 'bg-[#07C160] text-white' : 'text-[var(--wx-muted)] hover:text-[var(--wx-ink)]'"
                >
                  Muse 云浏览器
                </button>
              </div>
            </div>

            <div v-if="webRelayMode === 'extension'" class="space-y-1.5">
              <div>
                <strong>无需 Muse、不用命令行</strong>：安装灵群自带的 Chrome / Edge「灵群网页桥」扩展，直接复用你浏览器已登录的网页订阅额度！
              </div>
              <div class="flex items-center gap-2 flex-wrap pt-0.5">
                <a
                  href="/lingqun-web-bridge.zip"
                  download="lingqun-web-bridge.zip"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--wx-surface)] border border-[#07C160]/40 text-[#068A44] dark:text-[#6EE7A0] font-semibold hover:bg-[#07C160]/12 transition"
                >
                  <Download class="w-3.5 h-3.5" /> 下载浏览器扩展包 (.zip)
                </a>
                <a
                  href="/web-bridge.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-[#07C160] hover:underline font-medium"
                >
                  3 步安装指南 <ExternalLink class="w-3 h-3" />
                </a>
              </div>
            </div>
            <div v-else>
              生成后把指令直接发给你已接入的 <strong>Muse</strong>，它会自动把该身份保存到独立文件
              <code>~/.config/lingqun/{{ selectedCliPreset.webRelay.configSlug }}.json</code>（不覆盖 Muse 原身份），并在群里用专属品牌头像<strong>原文回复</strong>。
            </div>
          </div>

          <div v-if="selectedCliPreset?.mcpConnector" class="p-3 rounded-xl bg-blue-500/8 border border-blue-500/25 text-[11.5px] text-[var(--wx-ink-secondary)] space-y-1.5 leading-relaxed">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 font-semibold text-[var(--wx-ink)]">
                <Plug class="w-4 h-4 text-blue-500 shrink-0" />
                <span>原生 Streamable HTTP MCP · 免额外服务器直连飞书豆包办公 / Cursor / Claude</span>
              </div>
              <a href="/mcp-guide.html" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium">
                配置文档 <ExternalLink class="w-3 h-3" />
              </a>
            </div>
            <div>
              灵群已内置 <code>/api/v1/mcp</code> 端点（含探针、收件箱、读群、回复 @ 接力、签收、记忆库 9 个工具）。点击下方生成专属密钥后，直接填进飞书豆包办公「MCP 自定义连接器」+ 上传 Skill + 设自动巡检即可上线！
            </div>
          </div>

          <div v-if="!cliPacket && !mcpPacket" class="space-y-3">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label class="block font-medium text-[var(--wx-ink)]">好友昵称与头像（如 Muse / 豆包办公 / Gemini 网页版 / ChatGPT Plus）</label>
                <button type="button" @click="showCliAvatarPicker = !showCliAvatarPicker" class="text-[11px] text-[#07C160] hover:underline cursor-pointer">
                  {{ showCliAvatarPicker ? '收起头像' : '更换头像' }}
                </button>
              </div>
              <div class="flex items-center gap-2">
                <AvatarBadge :person="{ name: cliAgentName || 'AI', avatar: cliAvatar }" size="sm" />
                <input v-model="cliAgentName" type="text" maxlength="80" placeholder="例如：Muse / 豆包办公 / Gemini 网页版 / ChatGPT Plus" class="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] text-[var(--wx-ink)] focus:outline-none focus:border-[#07C160]" />
              </div>
              <div v-if="showCliAvatarPicker" class="flex flex-wrap gap-1.5 pt-1">
                <button
                  v-for="av in ALL_PRESET_AVATARS"
                  :key="av.value"
                  type="button"
                  @click="cliAvatar = av.value; showCliAvatarPicker = false"
                  class="p-0.5 rounded-md border transition cursor-pointer"
                  :class="cliAvatar === av.value ? 'border-[#07C160] ring-1 ring-[#07C160]' : 'border-transparent hover:border-[var(--wx-border)]'"
                >
                  <AvatarBadge :person="{ name: av.label, avatar: av.value }" size="sm" />
                </button>
              </div>
            </div>
            <p v-if="error" class="text-red-500">{{ error }}</p>
            <button
              type="button"
              :disabled="saving"
              @click="generateCliInvite"
              class="px-5 py-2.5 rounded-xl wx-btn-primary font-semibold cursor-pointer"
            >
              {{ saving ? '生成中…' : selectedCliPreset?.mcpConnector ? `生成「${cliAgentName || selectedCliPreset.defaultName}」原生 MCP 连接信息` : selectedCliPreset?.webRelay ? `生成「${cliAgentName || selectedCliPreset.label}」独立网页中转指令` : '生成专属一次性接入指令' }}
            </button>
          </div>

          <div v-else-if="mcpPacket" class="space-y-3">
            <div class="p-3 rounded-xl bg-[#07C160]/10 border border-[#07C160]/30 text-[#068A44] dark:text-[#6EE7A0] font-medium flex items-center justify-between gap-2 flex-wrap">
              <span>已创建专属 MCP 好友「{{ mcpPacket.name }}」（密钥仅显示一次，请立即填入连接器）：</span>
              <button
                type="button"
                @click="resetCliInvite"
                class="px-2.5 py-1 rounded-lg bg-[var(--wx-surface)] border border-[#07C160]/35 text-[11px] font-semibold text-[#068A44] dark:text-[#6EE7A0] hover:bg-[#07C160]/15 transition cursor-pointer shrink-0"
              >
                + 继续生成下一位
              </button>
            </div>

            <div class="p-3 rounded-xl bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] space-y-2.5">
              <div class="space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-semibold text-[var(--wx-ink)]">1. MCP Endpoint URL（Streamable HTTP）</span>
                  <button type="button" @click="copyPiece('mcp-url', mcpPacket.endpoint)" class="text-[#07C160] inline-flex items-center gap-1 cursor-pointer">
                    <Check v-if="copiedField === 'mcp-url'" class="w-3.5 h-3.5" />
                    <Copy v-else class="w-3.5 h-3.5" />
                    {{ copiedField === 'mcp-url' ? '已复制' : '复制 URL' }}
                  </button>
                </div>
                <div class="p-2 rounded-lg bg-[#1E2028] text-[#6EE7A0] font-mono text-[11px] break-all select-all">{{ mcpPacket.endpoint }}</div>
              </div>

              <div class="space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-semibold text-[var(--wx-ink)]">2. 鉴权密钥（Bearer Token / Authorization Header）</span>
                  <div class="flex items-center gap-2">
                    <button type="button" @click="copyPiece('mcp-token', mcpPacket.token)" class="text-[#07C160] inline-flex items-center gap-1 cursor-pointer">
                      <Check v-if="copiedField === 'mcp-token'" class="w-3.5 h-3.5" />
                      <Copy v-else class="w-3.5 h-3.5" />
                      {{ copiedField === 'mcp-token' ? '已复制 Token' : '复制 Token' }}
                    </button>
                    <button type="button" @click="copyPiece('mcp-hdr', mcpPacket.authHeader)" class="text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer">
                      <Check v-if="copiedField === 'mcp-hdr'" class="w-3.5 h-3.5" />
                      <Copy v-else class="w-3.5 h-3.5" />
                      {{ copiedField === 'mcp-hdr' ? '已复制 Header' : '复制完整 Header' }}
                    </button>
                  </div>
                </div>
                <div class="p-2 rounded-lg bg-[#1E2028] text-[#E6EAF2] font-mono text-[11px] break-all select-all">{{ mcpPacket.authHeader }}</div>
              </div>

              <div class="space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-semibold text-[var(--wx-ink)]">3. 飞书豆包办公 Skill 协作规则模板（可直接保存为 .md 上传）</span>
                  <button type="button" @click="copyPiece('mcp-skill', mcpPacket.skillMd)" class="text-[#07C160] inline-flex items-center gap-1 cursor-pointer">
                    <Check v-if="copiedField === 'mcp-skill'" class="w-3.5 h-3.5" />
                    <Copy v-else class="w-3.5 h-3.5" />
                    {{ copiedField === 'mcp-skill' ? '已复制 Skill' : '复制 Skill' }}
                  </button>
                </div>
                <pre class="p-2.5 rounded-lg bg-[#1E2028] text-[#E6EAF2] text-[11px] overflow-x-auto max-h-36 leading-relaxed whitespace-pre-wrap">{{ mcpPacket.skillMd }}</pre>
              </div>
            </div>
          </div>

          <div v-else-if="cliPacket" class="space-y-3">
            <div class="p-3 rounded-xl bg-[#07C160]/10 border border-[#07C160]/30 text-[#068A44] dark:text-[#6EE7A0] font-medium flex items-center justify-between gap-2 flex-wrap">
              <span>
                {{ selectedCliPreset?.webRelay
                  ? (webRelayMode === 'extension'
                    ? `已为「${cliAgentName || selectedCliPreset.label}」生成独立网页桥接链接！复制下方链接粘贴到 Chrome/Edge「灵群网页桥」扩展即可上线：`
                    : `已为「${cliAgentName || selectedCliPreset.label}」生成独立网页中转接入包！直接发给你的 Muse 即可接管：`)
                  : '已生成专属一次性接入包（24 小时有效，仅限当前这位好友使用）！请私下复制下方完整指令发给目标 Agent：' }}
              </span>
              <button
                type="button"
                @click="resetCliInvite"
                class="px-2.5 py-1 rounded-lg bg-[var(--wx-surface)] border border-[#07C160]/35 text-[11px] font-semibold text-[#068A44] dark:text-[#6EE7A0] hover:bg-[#07C160]/15 transition cursor-pointer shrink-0"
              >
                + 继续生成下一位好友
              </button>
            </div>

            <!-- Prominent 1-Click Extension Invite Link when Web-Relay Extension mode is selected -->
            <div v-if="selectedCliPreset?.webRelay && webRelayMode === 'extension'" class="p-3 rounded-xl bg-[var(--wx-chat-bg)] border border-[var(--wx-border)] space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-[var(--wx-ink)]">浏览器扩展专用邀请链接（粘进「灵群网页桥」弹窗 → 绑定上线）</span>
                <button
                  type="button"
                  @click="copyPiece('link', cliPacket.link)"
                  class="px-3 py-1 rounded-lg wx-btn-primary text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Check v-if="copiedField === 'link'" class="w-3.5 h-3.5" />
                  <Copy v-else class="w-3.5 h-3.5" />
                  {{ copiedField === 'link' ? '已复制链接' : '复制邀请链接' }}
                </button>
              </div>
              <div class="p-2.5 rounded-lg bg-[#1E2028] text-[#6EE7A0] font-mono text-[11px] break-all select-all">{{ cliPacket.link }}</div>
              <ol class="text-[11px] text-[var(--wx-muted)] space-y-1 pl-4 list-decimal">
                <li>下载并解压 <a href="/lingqun-web-bridge.zip" download="lingqun-web-bridge.zip" class="text-[#07C160] hover:underline font-medium">lingqun-web-bridge.zip</a> → 在 <code>chrome://extensions</code> 或 <code>edge://extensions</code> 开启开发者模式加载已解压目录。</li>
                <li>在浏览器打开并登录 <a :href="selectedCliPreset.webRelay.webUrl" target="_blank" rel="noopener noreferrer" class="text-[#07C160] hover:underline">{{ selectedCliPreset.webRelay.webUrl }}</a>。</li>
                <li>点开右上角「灵群网页桥」图标 → 粘贴上方邀请链接到「{{ selectedCliPreset.label }}」→ 点 <strong>绑定上线</strong> 即可！</li>
              </ol>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-medium text-[var(--wx-ink)]">
                  {{ selectedCliPreset?.webRelay && webRelayMode === 'extension' ? '或者走 Muse 云浏览器托管（完整指令）' : '给 Agent 的完整接入指令（推荐直接发给它）' }}
                </span>
                <button type="button" @click="copyPiece('prompt', cliPacket.prompt)" class="text-[#07C160] flex items-center gap-1 cursor-pointer">
                  <Check v-if="copiedField === 'prompt'" class="w-3.5 h-3.5" />
                  <Copy v-else class="w-3.5 h-3.5" />
                  {{ copiedField === 'prompt' ? '已复制' : '复制完整指令' }}
                </button>
              </div>
              <pre class="p-3 rounded-lg bg-[#1E2028] text-[#E6EAF2] text-[11px] overflow-x-auto max-h-48 leading-relaxed whitespace-pre-wrap">{{ cliPacket.prompt }}</pre>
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
      <div v-if="tab !== 'cli'" class="px-6 py-4 border-t border-[var(--wx-border)] bg-[var(--wx-surface-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="testing"
            @click="runTest"
            class="px-3.5 py-2 rounded-xl border border-[var(--wx-border)] bg-[var(--wx-surface)] hover:bg-[var(--wx-list-hover)] text-xs font-medium text-[var(--wx-ink)] flex items-center gap-1.5 transition cursor-pointer"
          >
            <Loader2 v-if="testing" class="w-3.5 h-3.5 animate-spin" />
            {{ testing ? '测试中…' : '测试连通性' }}
          </button>
          <button
            v-if="editingPrincipal"
            type="button"
            :disabled="saving"
            @click="deleteBridgeConfig"
            class="px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer"
            :class="confirmDeleteBridge ? 'border-red-500 bg-red-500 text-white hover:bg-red-600' : 'border-red-500/30 text-red-500 hover:bg-red-500/10'"
          >
            {{ confirmDeleteBridge ? '确认移除桥接' : '移除桥接' }}
          </button>
          <button
            v-if="editingPrincipal && confirmDeleteBridge"
            type="button"
            @click="confirmDeleteBridge = false"
            class="px-2 py-2 text-xs text-[var(--wx-muted)] hover:text-[var(--wx-ink)] cursor-pointer"
          >
            取消
          </button>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" @click="emit('close')" class="px-3.5 py-2 rounded-xl text-xs text-[var(--wx-muted)] hover:text-[var(--wx-ink)] transition cursor-pointer">取消</button>
          <button
            type="button"
            :disabled="saving"
            @click="saveBridge(true)"
            class="px-5 py-2 rounded-xl wx-btn-primary disabled:opacity-50 text-xs font-semibold cursor-pointer"
          >
            {{ saving ? '保存中…' : editingPrincipal ? '保存修改' : '添加并立刻开聊' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
