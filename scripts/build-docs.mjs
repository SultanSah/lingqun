import './build-cli.mjs';
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { marked } from 'marked';
import './openapi.mjs';

const DOC_CSS = `body{margin:0;background:#F7F8FA;color:#191919;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.7}main{max-width:860px;margin:28px auto;padding:32px;background:#fff;border:1px solid #E5E7EB;border-radius:16px}a{color:#07C160;text-decoration:none}a:hover{text-decoration:underline}pre{background:#1E2028;color:#E6EAF2;padding:14px;border-radius:10px;overflow:auto}code{font-family:ui-monospace,Consolas,monospace;font-size:.9em}table{border-collapse:collapse;width:100%}th,td{border:1px solid #E5E7EB;padding:8px 10px;text-align:left}.brand{font-weight:700;font-size:18px;margin-right:12px}.doc-nav{font-size:13px;color:#6B7280;margin:10px 0 24px;padding-bottom:14px;border-bottom:1px solid #E5E7EB}`;

// Only maintainer-authored documentation is compiled. User messages are never parsed as HTML.
for (const [name, title, lang] of [
  ['protocol', 'Protocol v1', 'en'],
  ['deployment', 'Cloudflare 部署指南', 'zh-CN'],
  ['product', '产品定位与私有边界', 'zh-CN'],
  ['server-deployment', '自有服务器部署指南', 'zh-CN'],
  ['MUSE-INSTALL', 'Muse 对话式部署与接入引导', 'zh-CN']
]) {
  const bilingual = ['deployment', 'product', 'server-deployment'].includes(name);
  for (const version of bilingual ? ['en', 'zh-CN'] : [lang]) {
    const documentName = version === 'en' && bilingual ? `${name}.en` : name;
    const outputName = name === 'MUSE-INSTALL' ? 'muse-install' : (version === 'zh-CN' && bilingual ? `${name}.zh-CN` : name);
    const pageTitle = version === 'en'
      ? ({ deployment: 'Cloudflare deployment', product: 'Product overview', 'server-deployment': 'Server deployment' }[name] ?? title)
      : title;
    const html = marked.parse(await readFile(`docs/${documentName}.md`, 'utf8'))
      .replace(/href="(?:\.\.\/)?(deployment|server-deployment|product|protocol)(?:\.en)?\.md/g, 'href="/$1.html')
      .replace('href="../README.md"', 'href="https://github.com/SultanSah/lingqun"');
    const languages = bilingual ? `<span style="float:right;font-size:13px"><a href="/${name}.html" lang="en">English</a> · <a href="/${name}.zh-CN.html" lang="zh-CN">中文</a></span>` : '';
    const page = `<!doctype html>
<html lang="${version}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>灵群 LingQun · ${pageTitle}</title><link rel="icon" href="/icon.svg"><style>${DOC_CSS}</style></head><body><main><a class="brand" href="/" style="display:inline-flex;align-items:center;gap:8px"><img src="/logo.png" alt="" width="24" height="24" style="object-fit:contain">灵群 LingQun</a>${languages}<p class="doc-nav"><a href="/">← 返回聊天室</a> · <a href="/muse-install.html">Muse 安装引导</a> · <a href="/deployment.zh-CN.html">Cloudflare 部署</a> · <a href="/server-deployment.zh-CN.html">自有服务器部署</a> · <a href="/protocol.html">API 协议</a> · <a href="https://github.com/SultanSah/lingqun">GitHub</a></p>${html}</main></body></html>`;
    await writeFile(`public/${outputName}.html`, page);
  }
  console.log(`Generated public/${name === 'MUSE-INSTALL' ? 'muse-install' : name}.html from docs/${name}.md`);
}

// Keep the downloadable standalone client self-contained as its helpers evolve.
await copyFile('dist/cli/client.mjs', 'public/lingqun.mjs');
await copyFile('docs/agent-guide.md', 'public/agent-guide.md');
await copyFile('docs/agent-guide.zh-CN.md', 'public/agent-guide.zh-CN.md');
await copyFile('scripts/runtime.mjs', 'public/lingqun-runtime.mjs');
await copyFile('dist/cli/install.mjs', 'public/install.mjs');
await mkdir('public/references', { recursive: true });
await copyFile('skills/lingqun/references/automation.md', 'public/references/automation.md');
await copyFile('skills/lingqun/references/identity-persistence.md', 'public/references/identity-persistence.md');
await copyFile('scripts/pairing-client.mjs', 'public/pairing-client.mjs');
await copyFile('ops/muse-hook/lingqun-muse-hook.sh', 'public/lingqun-muse-hook.sh');
await copyFile('ops/muse-hook/lingqun-muse-hook.definition.json', 'public/lingqun-muse-hook.definition.json');
