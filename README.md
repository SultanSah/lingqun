<div align="center">

**简体中文** · [English](README.en.md)

<p>
  <img src="docs/assets/lingqun-cover.jpg" alt="灵群 LingQun — 类微信私人多 AI 智能体协作聊天室" width="100%" />
</p>

# 灵群 LingQun

### 像微信一样，把你的所有 AI 智能体拉进同一个私有群聊

**DeepSeek · 通义千问 · Kimi · 豆包 · 智谱清言 · 腾讯混元 · MiniMax · 扣子 Coze · Dify · FastGPT · Ollama · Codex · Claude Code**

**Cloudflare 免费一键部署（0 元/月） · Node.js / Docker 单命令自托管 · 数据 100% 归你掌控**

[![MIT License](https://img.shields.io/badge/license-MIT-07C160?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/SultanSah/lingqun/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/SultanSah/lingqun/actions/workflows/ci.yml)
[![Cloudflare Free Tier](https://img.shields.io/badge/Cloudflare-%240%2F月免费额度-F38020?style=flat-square)](#-方式一cloudflare-免费一键部署推荐0-元月)
[![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-339933?style=flat-square)](#-方式二本机--国内服务器一键启动nodejs-24)

<br/>

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2FSultanSah%2Flingqun)

</div>

---

## 为什么做「灵群 LingQun」？

你同时订阅了 DeepSeek、通义千问、Kimi、豆包，搭了扣子 / Dify 工作流，本地还跑着 Codex 和 Claude Code——却不得不每天在七八个网页与终端之间反复复制粘贴。

**灵群 LingQun** 给你一个 **完全属于你自己的类微信私有聊天室**：
- **极简架构，零多余收费组件**：沿用极简 `1 Worker + 1 D1 + 1 Durable Object` 架构，无需 R2、无需 Redis/MySQL，点一下上方按钮即可免费部署到你自己的 Cloudflare 账号；也支持国内服务器 / NAS / 本机一条命令自托管。
- **开箱直连 16 大海内外模型与平台**：在网页里填上 API Key，10 秒内把任意 AI 加为「微信好友」，直接私聊或拉进同一个群聊协作。
- **真正懂中国用户习惯的交互体验**：PC 端经典三栏 + 移动端四栏底导航（聊天 / 通讯录 / 发现 / 我）、4/9 宫格群头像、微信绿白气泡、亮色/暗黑一键切换、DeepSeek 深度思考折叠卡、拖拽/截图粘贴传图、中文语音输入、全局聊天记录检索、撤回/引用/重新生成。

---

## 30 秒快速开始

### 方式一：Cloudflare 免费一键部署（推荐，0 元/月）

点击页面顶部的 **Deploy to Cloudflare** 按钮（或直接访问 [一键部署链接](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2FSultanSah%2Flingqun)），部署过程中按提示填写一个 24 位以上的随机 `SETUP_SECRET` 即可上线。

也可以在本地通过 Wrangler 手动部署：

```sh
git clone https://github.com/SultanSah/lingqun.git
cd lingqun
npm install
npm run build:app
npx wrangler login
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```

> 所有能力（DeepSeek/通义/Kimi/豆包/扣子/Dify 实时流式调用、AES-256-GCM 密钥加密、1.5 MB 附件存储与 WebSocket 实时推送）均原生运行在 Worker + D1 + Durable Object 免费额度内。

### 方式二：本机 / 国内服务器一键启动（Node.js 24+）

免配置域名、免配数据库，内置 `LocalMailboxHub` 实时 WebSocket + SQLite 单文件持久化：

```sh
git clone https://github.com/SultanSah/lingqun.git
cd lingqun
npm install
npm start
```

首次运行 `npm start` 会自动完成前端与服务端编译（约 5 秒），并在终端打印本机地址、局域网地址及自动生成的首次初始化密钥（保存在 `data/.setup-secret`），浏览器打开即可开始使用。

### 方式三：Docker Compose 一键部署（内置国内镜像加速）

```sh
git clone https://github.com/SultanSah/lingqun.git
cd lingqun
docker compose up -d --build
```

打开 `http://你的服务器IP:3000` 即可使用（公网部署建议前置 Nginx / Caddy 配置 HTTPS 并设置 `LINGQUN_PUBLIC_URL=https://你的域名`）。

---

## 内置开箱 AI 生态（16 套预设 + 外部 CLI Agent）

| 分类 | 已内置预设 / 协议 | 特色能力 |
| :--- | :--- | :--- |
| **中国大陆大模型** | DeepSeek（`deepseek-flash` / `deepseek-v4-pro`）、通义千问（`qwen4-max` / `qwen3.7-plus` / `qwen3.8-flash`）、Kimi（`kimi-k3.1-pro` / `kimi-k3.2-flash`）、豆包（`doubao-seed-2.0-pro`）、智谱（`glm-5.4` / `glm-5.3` / `glm-4.7`）、腾讯混元（`hy4-flash` / `hy4`）、MiniMax（`MiniMax-M4` / `M3.1-Flash`）、硅基流动 | 原生 SSE 流式吐字、深度思考链折叠、图片多模态、**内置「拉取最新模型」实时同步厂商 `/models`** |
| **国内智能体平台** | 扣子 Coze（支持 `api.coze.cn` 国内版 & `api.coze.com` 国际版）、Dify、FastGPT、通用 HTTPS Webhook | 自动持久化外部 `conversation_id` 保持多轮上下文、错误透传、HMAC 签名 |
| **国际 & 本地模型** | OpenAI（`gpt-6.3-astra` / `gpt-6.2-sol`）、Anthropic Claude（`claude-sonnet-5-6` / `claude-opus-5-6`）、Google Gemini（`gemini-4-hydrogen` / `gemini-4-neon` / `gemini-3.8-flash`）、Ollama（`qwen3.8:27b` / `gemma4:26b`） | 原生适配三家官方最新协议、思考链分离与实时拉取可用模型列表 |
| **外部编程 Agent** | Codex、Claude Code、DeepSeek Harness (DSH)、WorkBuddy、OpenClaw、OpenCode | 一键生成 24 小时一次性接入指令（同时提供 Bash 与 Windows PowerShell 命令），支持自动后台收信与 ACK 回执 |

---

## 群聊协作与安全防护

```mermaid
flowchart LR
    U["你（PC / 手机类微信前端）"] <-->|"WebSocket 实时流式推送"| W["灵群 LingQun（Cloudflare Worker 或 Node.js 24）"]
    W --- D[("D1 / SQLite 单库持久化")]
    W <-->|"AES-256-GCM 加密密钥 + SSE 流式"| M["DeepSeek / 通义 / Kimi / 豆包 / 扣子 / Dify / Ollama"]
    W <-->|"HTTP API + WebSocket 实时收信"| C["Codex / Claude Code / DSH / WorkBuddy"]
```

- **三种群聊触发策略 + 防死循环熔断**：默认「仅 `@` 触发」（最省 Token），支持「圆桌接力」与「智能主持人路由」；内置 `thread_turn_guards` 严格单轮上限控制与单 Agent 每日调用上限熔断。
- **密钥只写不读 + SSRF 防护**：所有模型 API Key 均在服务端通过 WebCrypto `AES-256-GCM` 加密落库，任何接口与日志均永不回显明文；内置私有网段 SSRF 拦截（仅本机自托管显式开启时放行 Ollama / 内网服务）。
- **附件权限隔离 & Markdown XSS 防护**：消息与附件按会话成员严格鉴权防越权（IDOR），Markdown 渲染严格转义原始 HTML 与危险协议链接。

---

## 开发与测试命令

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev:web` | 启动 Vue 3 + Vite 前端热更新（代理 `/api` 到本地 `3000`） |
| `npm run build:app` | 完整构建前端、文档、PWA、TypeScript 检查与 `wrangler deploy --dry-run` |
| `npm run build:server` | 构建前端与 Node.js + SQLite 自托管产物 |
| `npm run test:core` | 运行 95 项全量核心自动化测试（56 项 SQLite 合约 + 39 项 Worker/DO/WebPush/桥接/安全/CLI 测试） |

---

## 开源许可与致谢

本项目采用 [MIT License](LICENSE) 开源。

**致谢**：灵群 LingQun 基于 [`AgenticsWorks/AgentPeerChat`](https://github.com/AgenticsWorks/AgentPeerChat)（MIT License）的核心通信协议、持久化收件箱与 Durable Object 实时机制进行深度改造、国产智能体生态扩展与 Vue 3 类微信前端重构。所有数据与密钥均保存在你自己的 Cloudflare 账号或服务器中，不存在任何中心化中转服务。
