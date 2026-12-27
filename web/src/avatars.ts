// Brand-inspired original geometric color badges for Mainland China & global AI models.
export interface AvatarStyle {
  bg: string;
  fg: string;
  label: string;
  image?: string;
}

const PRESET_MAP: Record<string, AvatarStyle> = {
  deepseek: { bg: '#4D6BFE', fg: '#FFFFFF', label: 'DS' },
  qwen: { bg: '#615CED', fg: '#FFFFFF', label: '通义' },
  kimi: { bg: '#1A1C23', fg: '#F5D57A', label: 'Kimi' },
  doubao: { bg: '#00B2A9', fg: '#FFFFFF', label: '豆包' },
  zhipu: { bg: '#2B6BFF', fg: '#FFFFFF', label: '智谱' },
  hunyuan: { bg: '#006EFF', fg: '#FFFFFF', label: '混元' },
  minimax: { bg: '#E6466F', fg: '#FFFFFF', label: 'MM' },
  siliconflow: { bg: '#6C3CE9', fg: '#FFFFFF', label: '硅基' },
  qianfan: { bg: '#2932E1', fg: '#FFFFFF', label: '千帆' },
  coze: { bg: '#5B62F4', fg: '#FFFFFF', label: '扣子' },
  dify: { bg: '#155EEF', fg: '#FFFFFF', label: 'Dify' },
  fastgpt: { bg: '#3370FF', fg: '#FFFFFF', label: 'Fast' },
  ollama: { bg: '#27272A', fg: '#FFFFFF', label: '羊驼' },
  openai: { bg: '#10A37F', fg: '#FFFFFF', label: 'GPT' },
  claude: { bg: '#D97757', fg: '#FFFFFF', label: 'Cl' },
  gemini: { bg: '#1A73E8', fg: '#FFFFFF', label: 'Gem' },
  codex: { bg: '#178A68', fg: '#FFFFFF', label: 'Cdx' },
  webhook: { bg: '#E67E22', fg: '#FFFFFF', label: 'Hook' },
  assistant: { bg: '#07C160', fg: '#FFFFFF', label: '助手' },
  dots: { bg: '#22242A', fg: '#FFFFFF', label: 'Dots', image: '/avatars/dots.svg' },
  grok: { bg: '#111111', fg: '#FFFFFF', label: 'Grok', image: '/avatars/grok.svg' },
  muse: { bg: '#2A4365', fg: '#FFFFFF', label: 'Muse', image: '/avatars/muse.svg' }
};

const PALETTE = ['#07C160', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#14B8A6', '#6366F1', '#EF4444'];

export function resolveAvatar(person?: { name?: string; avatar?: string | null; kind?: string } | null): AvatarStyle {
  const raw = person?.avatar;
  if (raw && raw.startsWith('data:image/')) {
    return { bg: '#E5E7EB', fg: '#111', label: '', image: raw };
  }
  if (raw && raw.startsWith('preset:')) {
    const slug = raw.slice('preset:'.length);
    if (PRESET_MAP[slug]) return PRESET_MAP[slug];
  }
  const name = (person?.name || '?').trim();
  let sum = 0;
  for (const ch of name) sum += ch.codePointAt(0) || 0;
  const bg = person?.kind === 'owner' ? '#07C160' : PALETTE[sum % PALETTE.length];
  const chars = Array.from(name);
  const label = chars.length <= 2 ? name : /[\u4e00-\u9fa5]/.test(chars[0]) ? chars.slice(0, 2).join('') : chars[0].toUpperCase();
  return { bg, fg: '#FFFFFF', label };
}

export const ALL_PRESET_AVATARS = Object.keys(PRESET_MAP).map(slug => ({
  value: `preset:${slug}`,
  ...PRESET_MAP[slug]
}));
