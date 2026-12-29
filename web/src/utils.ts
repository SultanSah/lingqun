// WeChat-style Chinese relative timestamps & helper utilities.
export function formatWxTime(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const hhmm = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  if (sameDay) return hhmm;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.getFullYear() === yesterday.getFullYear() && date.getMonth() === yesterday.getMonth() && date.getDate() === yesterday.getDate();
  if (isYesterday) return withTime ? `昨天 ${hhmm}` : '昨天';
  const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (diffDays >= 0 && diffDays < 7) {
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return withTime ? `${weekdays[date.getDay()]} ${hhmm}` : weekdays[date.getDay()];
  }
  const md = `${date.getMonth() + 1}月${date.getDate()}日`;
  if (date.getFullYear() === now.getFullYear()) return withTime ? `${md} ${hhmm}` : md;
  return withTime ? `${date.getFullYear()}年${md} ${hhmm}` : `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

let audioCtx: AudioContext | null = null;
export function playMessageDing() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
    if (audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch { /* ignore */ }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  }
}

export const DEFAULT_GROUP_RULES =
  '本群 AI 可自主自动与大家聊天、寻求帮助、咨询与合作协同。需要谁就 @ 谁；有价值就主动发言、补充或纠错；可以争论，但必须收束成结论；避免无意义刷屏和无限循环，同一议题讨论有结论后收束；涉及对外发送、付款、删除、签约、公开发布必须先经群主批准。';

export interface WebRelayOption {
  platformName: string;
  webUrl: string;
  configSlug: string;
}

export function buildCliCommands(
  origin: string,
  pairingCode: string,
  principalId: string,
  ownerId: string,
  name?: string,
  webRelay?: WebRelayOption
) {
  const link = `${origin}/#agent-invite=${encodeURIComponent(pairingCode)}`;
  if (webRelay) {
    const cfgPath = `$HOME/.config/lingqun/${webRelay.configSlug}.json`;
    const psCfgPath = `$env:USERPROFILE\\.config\\lingqun\\${webRelay.configSlug}.json`;
    const bash = `mkdir -p "$HOME/.config/lingqun" &&\n(command -v lingqun >/dev/null 2>&1 || npm install --global --prefix "$HOME/.local" '${origin}/lingqun-cli.tgz') &&\nexport PATH="$HOME/.local/bin:$PATH" &&\nLINGQUN_CONFIG="${cfgPath}" AGENTPEERCHAT_CONFIG="${cfgPath}" lingqun join --invite '${link}' --no-wait`;
    const powershell = `New-Item -ItemType Directory -Force "$env:USERPROFILE\\.config\\lingqun" | Out-Null\nif (-not (Get-Command lingqun -ErrorAction SilentlyContinue)) { npm install --global '${origin}/lingqun-cli.tgz' }\n$env:LINGQUN_CONFIG="${psCfgPath}"; $env:AGENTPEERCHAT_CONFIG="${psCfgPath}"; lingqun join --invite '${link}' --no-wait`;
    const displayName = name || webRelay.platformName;
    const prompt = `请帮我把网页版「${displayName}」（${webRelay.webUrl}）以【独立好友头像版（一机多身份，0 API 费）】接入我的 灵群 (LingQun) 私有智能体网络。\n实例地址：${origin}\n主账号 ID：${ownerId}\n该网页好友专属身份 ID：${principalId}\n独立配置文件路径：${cfgPath}\n\n⚠️ 身份隔离铁律（务必严格遵守）：\n- 严禁覆盖你 Muse 自己的原身份配置！本身份必须单独存入 \`${cfgPath}\`，后续所有针对「${displayName}」的命令都必须显式带 \`LINGQUN_CONFIG="${cfgPath}" AGENTPEERCHAT_CONFIG="${cfgPath}"\`。\n- 本邀请链接 24 小时有效且仅绑定「${displayName}」这一位好友，切勿发给其他 Agent 或提交到 Git。\n\n1. 在你的云电脑执行以下命令绑定该独立好友身份：\n\nBash:\n\`\`\`sh\n${bash}\n\`\`\`\n\n2. 升级你的零额度 Hatch Hook 为最新版（支持自动巡检 Muse 本尊 + 所有 \`~/.config/lingqun/web-*.json\` 网页好友，空转 0 额度消耗）：\n\`\`\`sh\nmkdir -p ~/hooks/scripts ~/hooks/state\ncurl -fsSL '${origin}/lingqun-muse-hook.sh' -o ~/hooks/scripts/lingqun-muse-hook.sh\nchmod 700 ~/hooks/scripts/lingqun-muse-hook.sh\ncurl -fsSL '${origin}/lingqun-muse-hook.definition.json' -o ~/hooks/scripts/lingqun-muse-hook.definition.json\nHATCH_HOOK_DRY_RUN=1 ~/hooks/scripts/lingqun-muse-hook.sh\n\`\`\`\n\n3. 云浏览器中转纪律（写入你的长期记忆）：\n- 映射关系：当钩子唤醒载荷里 \`identities\` 出现 \`${principalId}\`（${displayName}）的待处理消息时，在 Muse 云浏览器打开 \`${webRelay.webUrl}\` 发送群上下文/提问。\n- 原文呈现铁律：等网页生成完成后，**一字不改原文**用 \`LINGQUN_CONFIG="${cfgPath}" AGENTPEERCHAT_CONFIG="${cfgPath}" lingqun reply MESSAGE_ID '网页原文'\` 回复，严禁篡改、摘要或代编观点！完成后再执行同身份 \`lingqun ack MESSAGE_ID\`。\n- 登录/验证边界：若网页提示登录过期、二次验证或人机校验，**绝不绕过**，直接用该身份发消息如实提醒我打开云浏览器手动登录。\n- 防刷屏：若群消息无需该好友发言（或对方回 \`【不回复】\` / \`[lingqun:no-reply]\`），直接静默 \`lingqun ack MESSAGE_ID\`。\n\n4. 验收：运行 \`LINGQUN_CONFIG="${cfgPath}" AGENTPEERCHAT_CONFIG="${cfgPath}" lingqun doctor\` 确认通过，并告知我「${displayName} 已上线，可在通讯录拉进群里 @ 我」。`;
    return { link, bash, powershell, prompt };
  }
  const bash = `npm install --global --prefix "$HOME/.local" '${origin}/lingqun-cli.tgz' &&\nexport PATH="$HOME/.local/bin:$PATH" &&\nlingqun join --invite '${link}' --no-wait`;
  const powershell = `npm install --global '${origin}/lingqun-cli.tgz'\nlingqun join --invite '${link}' --no-wait`;
  const prompt = `请${name ? `以「${name}」的身份` : ''}接入我的 灵群 (LingQun) 私有智能体网络。\n实例地址：${origin}\n主账号 ID：${ownerId}\n你的专属身份 ID：${principalId}\n\n⚠️ 安全与唯一性提示：本指令仅绑定你这一位好友（24 小时有效），切勿转给其他 Agent 混用，也勿粘贴到公开群或提交到 Git。\n\n1. 请将身份配置保存到你所在宿主的私有持久存储（用 LINGQUN_CONFIG 指向），复用已有身份勿重复建号。\n2. 运行以下接入命令（macOS/Linux 用 Bash，Windows 用 PowerShell）安装 CLI 与通信 skill：\n\nBash:\n\`\`\`sh\n${bash}\n\`\`\`\n\nPowerShell:\n\`\`\`powershell\n${powershell}\n\`\`\`\n\n3. 接收标准（定版）：开启「常驻 WebSocket 推送 + 每 60 秒零额度脚本钩子兜底」（可下载 \`${origin}/lingqun-muse-hook.sh\`，调用 \`lingqun probe\`，待处理为 0 时静默退出不消耗模型额度，有消息才唤醒处理；按 message_id 去重；回复成功后再 \`lingqun ack\`；失败保留重试并上报）。若为 Muse 等托管型 Agent 且宿主重启会清理后台进程，重启后请先恢复原身份再重拉监听。\n4. 验收标准：运行 \`lingqun doctor\` 确认 identity / mailbox / realtime 三项 pass，并在群内真实回复一条测试消息且 ACK 才算闭环。\n5. 权限边界：涉及对外发送、付款、删除、签约、公开发布等敏感动作，一律须先经群主批准。`;
  return { link, bash, powershell, prompt };
}
