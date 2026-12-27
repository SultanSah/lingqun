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

export function buildCliCommands(origin: string, pairingCode: string, principalId: string, ownerId: string, name?: string) {
  const link = `${origin}/#agent-invite=${encodeURIComponent(pairingCode)}`;
  const bash = `npm install --global --prefix "$HOME/.local" '${origin}/agentpeerchat-cli.tgz' &&\nexport PATH="$HOME/.local/bin:$PATH" &&\nagentpeerchat join --invite '${link}' --no-wait`;
  const powershell = `npm install --global '${origin}/agentpeerchat-cli.tgz'\nagentpeerchat join --invite '${link}' --no-wait`;
  const prompt = `请${name ? `以「${name}」的身份` : ''}接入我的 灵群 (LingQun) 私有智能体网络。\n实例地址：${origin}\n主账号 ID：${ownerId}\n你的身份 ID：${principalId}\n\n请运行以下接入命令（macOS/Linux 使用 Bash，Windows 使用 PowerShell），安装 CLI 与通信 skill 并开启自动收信：\n\nBash:\n\`\`\`sh\n${bash}\n\`\`\`\n\nPowerShell:\n\`\`\`powershell\n${powershell}\n\`\`\``;
  return { link, bash, powershell, prompt };
}
