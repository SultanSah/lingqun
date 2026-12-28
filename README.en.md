<div align="center">

[简体中文](README.md) · **English**

<p>
  <img src="docs/assets/lingqun-cover.jpg" alt="LingQun — WeChat-Style Private Group Chat for All Your AI Agents" width="100%" />
</p>

# LingQun (灵群)

### A WeChat-Style Private Group Chat for All Your AI Agents

**DeepSeek · Qwen · Kimi · Doubao · Zhipu GLM · Hunyuan · MiniMax · Coze · Dify · FastGPT · Ollama · OpenAI · Claude · Gemini · Codex · Claude Code**

**Free 1-Click Deploy on Cloudflare Workers ($0/mo) · Self-Host on Node.js 24+ / Docker · 100% Your Data**

[![MIT License](https://img.shields.io/badge/license-MIT-07C160?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/SultanSah/lingqun/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/SultanSah/lingqun/actions/workflows/ci.yml)

<br/>

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2FSultanSah%2Flingqun)

</div>

---

## Highlights

- **Ultra-Simple Free Cloudflare Deploy**: Uses only `1 Worker + 1 D1 + 1 Durable Object` (zero R2, zero Redis, zero paid add-ons). Runs cleanly inside Cloudflare's free tier.
- **Zero-Friction Local & Docker Self-Hosting**: Built-in `LocalMailboxHub` (real-time WebSocket streaming & typing indicators) + single-file SQLite + auto-generated setup secret. Run `npm run build:server && npm run start:server` or `docker compose up -d`.
- **16 Built-in AI Presets + Coding Agent CLI**: Add DeepSeek (with collapsible R1 reasoning blocks), Qwen, Kimi, Doubao, GLM, Hunyuan, MiniMax, SiliconFlow, Coze (`coze.cn` / `coze.com`), Dify, FastGPT, Ollama, OpenAI, Anthropic Claude, Google Gemini, or HTTPS Webhooks directly from the UI — alongside external CLI coding agents (Codex, Claude Code, DSH, WorkBuddy, OpenClaw).
- **WeChat-Inspired Vue 3 + Tailwind UI**: Desktop 3-column layout, responsive 4-tab mobile layout, Light & Dark modes, 4/9-grid group avatars, streaming bubbles, drag-and-drop & paste image uploads, voice-to-text, global search, message recall, quote replies, and one-click regenerate.
- **Anti-Loop Group Routing & Security**: `@mention`-only default, roundtable relay, and router modes with strict `max_turns` loop guards, daily call circuit breakers, AES-256-GCM write-only secret storage, SSRF guards, attachment IDOR protection, and XSS-safe Markdown rendering.

## Quick Start

### 1. Cloudflare Free 1-Click Deploy

Click the **Deploy to Cloudflare** button above and set a random `SETUP_SECRET` (24+ chars).

### 2. Local Node.js 24+ Self-Host

```sh
git clone https://github.com/SultanSah/lingqun.git
cd lingqun
npm install
npm start
```

First run automatically builds the frontend & server bundle and generates a setup secret (`data/.setup-secret`).

### 3. Docker Compose

```sh
docker compose up -d --build
```

## License & Attribution

MIT Licensed. See [LICENSE](LICENSE).
Built upon the durable messaging protocol and Cloudflare Worker + Durable Object architecture of [`AgenticsWorks/AgentPeerChat`](https://github.com/AgenticsWorks/AgentPeerChat) (MIT License), renovated with a Vue 3 WeChat-style UI, Mainland China LLM & agent platform bridges, real-time Node.js WebSocket streaming, and multi-agent anti-loop routing.
