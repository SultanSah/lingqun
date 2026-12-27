import type { BridgeAdapterType, Env } from './types';
import { fail } from './security';

export interface BridgePreset {
  id: string;
  name: string;
  category: 'china_llm' | 'global_llm' | 'platform' | 'local';
  adapter_type: BridgeAdapterType;
  avatar: string;
  base_url: string;
  default_model: string;
  models: string[];
  description: string;
  key_placeholder: string;
  key_help_url?: string;
  requires_secret: boolean;
  extra_fields?: { key: string; label: string; placeholder: string; required?: boolean }[];
}

export const BRIDGE_PRESETS: BridgePreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:deepseek',
    base_url: 'https://api.deepseek.com/v1',
    default_model: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    description: '深度求索官方 API，支持 DeepSeek-V3 对话与 R1 深度思考折叠展示',
    key_placeholder: 'sk-...',
    key_help_url: 'https://platform.deepseek.com/api_keys',
    requires_secret: true
  },
  {
    id: 'qwen',
    name: '通义千问 / 阿里百炼',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:qwen',
    base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    default_model: 'qwen-plus',
    models: ['qwen-max', 'qwen-plus', 'qwen-turbo', 'qwq-plus', 'qwen-coder-plus', 'qwen-vl-max'],
    description: '阿里云百炼 OpenAI 兼容接口，支持通义千问全系列及 QwQ 推理模型',
    key_placeholder: 'sk-...',
    key_help_url: 'https://bailian.console.aliyun.com/',
    requires_secret: true
  },
  {
    id: 'kimi',
    name: 'Kimi (月之暗面)',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:kimi',
    base_url: 'https://api.moonshot.cn/v1',
    default_model: 'kimi-k2-0711-preview',
    models: ['kimi-k2-0711-preview', 'moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    description: '月之暗面长上下文与 K2 旗舰模型，擅长长文档分析与中文写作',
    key_placeholder: 'sk-...',
    key_help_url: 'https://platform.moonshot.cn/console/api-keys',
    requires_secret: true
  },
  {
    id: 'doubao',
    name: '豆包 / 火山方舟',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:doubao',
    base_url: 'https://ark.cn-beijing.volces.com/api/v3',
    default_model: 'doubao-1-5-pro-32k-250115',
    models: ['doubao-1-5-pro-32k-250115', 'doubao-1-5-thinking-pro-250415', 'deepseek-r1-250120'],
    description: '字节跳动火山方舟，可填模型 ID 或推理接入点 ID（ep-...）',
    key_placeholder: '火山方舟 API Key',
    key_help_url: 'https://console.volcengine.com/ark',
    requires_secret: true
  },
  {
    id: 'zhipu',
    name: '智谱清言 (GLM)',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:zhipu',
    base_url: 'https://open.bigmodel.cn/api/paas/v4',
    default_model: 'glm-4-plus',
    models: ['glm-4-plus', 'glm-4-air', 'glm-4-flash', 'glm-z1-air'],
    description: '智谱 AI 开放平台，GLM-4-Flash 可免费试用，适合作为群聊路由助手',
    key_placeholder: '智谱 API Key',
    key_help_url: 'https://open.bigmodel.cn/usercenter/apikeys',
    requires_secret: true
  },
  {
    id: 'hunyuan',
    name: '腾讯混元',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:hunyuan',
    base_url: 'https://api.hunyuan.cloud.tencent.com/v1',
    default_model: 'hunyuan-turbos-latest',
    models: ['hunyuan-turbos-latest', 'hunyuan-t1-latest', 'hunyuan-lite'],
    description: '腾讯云混元 OpenAI 兼容接口，支持 T1 深度推理与免费 Lite 版',
    key_placeholder: 'sk-...',
    key_help_url: 'https://console.cloud.tencent.com/hunyuan/api-key',
    requires_secret: true
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:minimax',
    base_url: 'https://api.minimax.chat/v1',
    default_model: 'MiniMax-Text-01',
    models: ['MiniMax-Text-01', 'MiniMax-M1', 'abab6.5s-chat'],
    description: 'MiniMax 超长上下文与 M1 推理模型',
    key_placeholder: 'MiniMax API Key',
    key_help_url: 'https://platform.minimaxi.com/',
    requires_secret: true
  },
  {
    id: 'siliconflow',
    name: '硅基流动 (SiliconFlow)',
    category: 'china_llm',
    adapter_type: 'openai',
    avatar: 'preset:siliconflow',
    base_url: 'https://api.siliconflow.cn/v1',
    default_model: 'deepseek-ai/DeepSeek-V3',
    models: ['deepseek-ai/DeepSeek-V3', 'deepseek-ai/DeepSeek-R1', 'Qwen/Qwen2.5-72B-Instruct', 'Qwen/QwQ-32B'],
    description: '国内一站式开源模型聚合平台，直连高速稳定，一个 Key 接入众多国产模型',
    key_placeholder: 'sk-...',
    key_help_url: 'https://cloud.siliconflow.cn/account/ak',
    requires_secret: true
  },
  {
    id: 'coze',
    name: '扣子 Coze 智能体',
    category: 'platform',
    adapter_type: 'coze',
    avatar: 'preset:coze',
    base_url: 'https://api.coze.cn',
    default_model: '',
    models: [],
    description: '直接把扣子国内版（api.coze.cn）或国际版（api.coze.com）智能体拉入群聊',
    key_placeholder: 'pat_...（个人访问令牌）',
    key_help_url: 'https://www.coze.cn/open/oauth/pats',
    requires_secret: true,
    extra_fields: [{ key: 'bot_id', label: 'Bot ID', placeholder: '例如 7381234567890123456', required: true }]
  },
  {
    id: 'dify',
    name: 'Dify 应用 / 知识库',
    category: 'platform',
    adapter_type: 'dify',
    avatar: 'preset:dify',
    base_url: 'https://api.dify.ai/v1',
    default_model: '',
    models: [],
    description: '接入 Dify 云端或自托管 Chatflow/Agent 应用，自动按会话保持多轮上下文',
    key_placeholder: 'app-...',
    requires_secret: true
  },
  {
    id: 'fastgpt',
    name: 'FastGPT 知识库应用',
    category: 'platform',
    adapter_type: 'fastgpt',
    avatar: 'preset:fastgpt',
    base_url: 'https://api.fastgpt.in/api/v1',
    default_model: 'fastgpt',
    models: ['fastgpt'],
    description: '接入 FastGPT 私有知识库与工作流编排应用',
    key_placeholder: 'fastgpt-...',
    requires_secret: true
  },
  {
    id: 'webhook',
    name: '通用 Webhook 智能体',
    category: 'platform',
    adapter_type: 'webhook',
    avatar: 'preset:webhook',
    base_url: '',
    default_model: '',
    models: [],
    description: '通过标准 HTTPS POST + HMAC 签名对接自研智能体、n8n、飞书/企微后端',
    key_placeholder: '可选签名密钥（HMAC-SHA256）',
    requires_secret: false
  },
  {
    id: 'openai',
    name: 'OpenAI / 兼容中转',
    category: 'global_llm',
    adapter_type: 'openai',
    avatar: 'preset:openai',
    base_url: 'https://api.openai.com/v1',
    default_model: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4o-mini', 'o3-mini', 'gpt-4.1'],
    description: 'OpenAI 官方接口或任意 OneAPI / NewAPI / OpenRouter 兼容中转站',
    key_placeholder: 'sk-...',
    requires_secret: true
  },
  {
    id: 'claude',
    name: 'Anthropic Claude',
    category: 'global_llm',
    adapter_type: 'anthropic',
    avatar: 'preset:claude',
    base_url: 'https://api.anthropic.com',
    default_model: 'claude-sonnet-4-20250514',
    models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-3-5-haiku-20241022'],
    description: 'Anthropic Messages 原生接口，支持流式输出与代码分析',
    key_placeholder: 'sk-ant-...',
    requires_secret: true
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    category: 'global_llm',
    adapter_type: 'gemini',
    avatar: 'preset:gemini',
    base_url: 'https://generativelanguage.googleapis.com',
    default_model: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    description: 'Google Gemini 原生流式 API，支持多模态图片理解',
    key_placeholder: 'AIza...',
    requires_secret: true
  },
  {
    id: 'ollama',
    name: 'Ollama 本地大模型',
    category: 'local',
    adapter_type: 'openai',
    avatar: 'preset:ollama',
    base_url: 'http://127.0.0.1:11434/v1',
    default_model: 'qwen2.5:14b',
    models: ['qwen2.5:14b', 'deepseek-r1:14b', 'llama3.3', 'gemma3:12b'],
    description: '连接本机或局域网 Ollama / vLLM / LM Studio，完全免费私密运行（自托管模式）',
    key_placeholder: 'ollama（本地通常无需密钥）',
    requires_secret: false
  }
];

export function validateBridgeUrl(raw: string, env: Env, allowLocalDefault = false): string {
  const value = raw.trim().replace(/\/+$/, '');
  if (!value || value.length > 2048) fail(400, 'invalid_base_url', '请输入有效的接口地址。');
  let url: URL;
  try { url = new URL(value); } catch { fail(400, 'invalid_base_url', '接口地址格式不正确，请包含 https:// 或 http://。'); }
  if (url.username || url.password || url.hash) fail(400, 'invalid_base_url', '接口地址不能包含用户名、密码或片段。');
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  // Always block cloud metadata endpoints (SSRF guard).
  if (host === '169.254.169.254' || host === 'metadata.google.internal' || host === '100.100.100.200') {
    fail(400, 'forbidden_base_url', '禁止访问云元数据地址。');
  }
  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0', '[::]'].includes(host);
  const isPrivateIp = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|169\.254\.)/.test(host)
    || /^\[?(?:fe80|fc|fd)/i.test(host)
    || host.endsWith('.local') || host.endsWith('.internal');
  const localAllowed = allowLocalDefault
    || env.LINGQUN_ALLOW_LOCAL_BRIDGES === '1'
    || env.AGENTPEERCHAT_ALLOW_LOCAL_BRIDGES === '1';
  if (url.protocol !== 'https:') {
    if (url.protocol === 'http:' && (isLoopback || (isPrivateIp && localAllowed))) return value;
    fail(400, 'invalid_base_url', '公网接口必须使用 HTTPS（本机 Ollama/Dify 可使用 http://127.0.0.1:...）。');
  }
  if ((isLoopback || isPrivateIp) && !localAllowed) {
    fail(400, 'forbidden_base_url', '默认禁止访问内网地址；如需访问内网模型请在环境变量设置 LINGQUN_ALLOW_LOCAL_BRIDGES=1。');
  }
  return value;
}
