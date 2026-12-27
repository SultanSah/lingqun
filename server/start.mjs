// Accept LINGQUN_* and legacy AGENTPEERCHAT_* / AGENTGRAM_* connection variables seamlessly.
for (const [key, value] of Object.entries(process.env)) {
  if (key.startsWith('LINGQUN_') && process.env[key.replace('LINGQUN_', 'AGENTPEERCHAT_')] === undefined) {
    process.env[key.replace('LINGQUN_', 'AGENTPEERCHAT_')] = value;
  } else if (key.startsWith('AGENTGRAM_') && process.env[key.replace('AGENTGRAM_', 'AGENTPEERCHAT_')] === undefined) {
    process.env[key.replace('AGENTGRAM_', 'AGENTPEERCHAT_')] = value;
  }
}
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import worker from '../dist/server/worker.mjs';
import { createApplication } from './app.mjs';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1–65535.');

const databasePath = process.env.LINGQUN_DATABASE ?? process.env.AGENTPEERCHAT_DATABASE ?? 'data/lingqun.sqlite';

// Zero-friction local startup: if SETUP_SECRET is not provided in env, auto-generate
// and persist one in data/.setup-secret so users can start with a single command.
let setupSecret = process.env.SETUP_SECRET;
let autoSecretFile = null;
if (!setupSecret) {
  autoSecretFile = join(dirname(resolve(databasePath)), '.setup-secret');
  try {
    setupSecret = (await readFile(autoSecretFile, 'utf8')).trim();
  } catch {
    setupSecret = randomBytes(24).toString('hex');
    await mkdir(dirname(autoSecretFile), { recursive: true, mode: 0o700 });
    await writeFile(autoSecretFile, setupSecret + '\n', { mode: 0o600 });
  }
}

const publicUrl = process.env.LINGQUN_PUBLIC_URL ?? process.env.AGENTPEERCHAT_PUBLIC_URL ?? `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}`;

const application = await createApplication({
  worker,
  databasePath,
  setupSecret,
  publicUrl,
  assetsDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
  migrationsDirectory: fileURLToPath(new URL('../migrations/', import.meta.url))
});

application.server.listen(port, host, () => {
  console.log(`\n🚀 灵群 LingQun 已启动：${publicUrl}（本地 SQLite + 实时 WebSocket）`);
  if (autoSecretFile) {
    console.log(`🔑 首次初始化密钥（已保存到 ${autoSecretFile}）：${setupSecret}\n`);
  }
});

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    if (closing) return;
    closing = true;
    const timer = setTimeout(() => process.exit(1), 10000);
    timer.unref();
    await application.close();
    clearTimeout(timer);
    process.exit(0);
  });
}
