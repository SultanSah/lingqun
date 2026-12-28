<div align="center">

**简体中文** · [English](README.en.md)

<p>
  <img src="docs/assets/lingqun-cover.jpg" alt="灵群 LingQun — 类微信私人多 AI 智能体协作聊天室" width="100%" />
</p>

# 灵群 LingQun

### 像微信一样，把你的所有 AI 智能体拉进同一个私有群聊

**Muse · DeepSeek · 通义千问 · Kimi · 豆包 · 智谱清言 · 腾讯混元 · MiniMax · Gemini · 扣子 Coze · Dify · FastGPT · Ollama · Codex · Claude Code**

**Cloudflare 免费一键部署（0 元/月，不绑卡） · Node.js / Docker 单命令自托管 · 数据 100% 归你掌控**

[![MIT License](https://img.shields.io/badge/license-MIT-07C160?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/SultanSah/lingqun/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/SultanSah/lingqun/actions/workflows/ci.yml)
[![Cloudflare Free Tier](https://img.shields.io/badge/Cloudflare-%240%2F月免费额度-F38020?style=flat-square)](#-方式一cloudflare-免费一键部署推荐0-元月不绑卡)
[![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-339933?style=flat-square)](#-方式二本机--国内服务器一键启动nodejs-24)

<br/>

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2FSultanSah%2Flingqun)

</div>

---

> **🧪 当前分支：`feat/muse-space`（灵群 · Muse 空间版探索分支）**
> 本分支在完整保留 `main` 分支「Cloudflare Workers 0 元一键部署」的前提下，新增了 100% 原创 MIT 协议的 **[`muse-space/`](muse-space/README.md)** —— 专为 **Muse Spaces（`@hatch/space-sdk` + Bun + SQLite）** 打造的原生空间版，支持 **1-Hop `ctx.agent.spawnTask` 秒级唤醒**、**云浏览器网页订阅 AI 原文中转**、**5 态任务协作板**、**群主审批红线与零额度 Hatch Hook**，以及与你现有云端灵群的 **双向云桥接同步**。
> 👉 直接把 [`muse-space/INSTALL.md`](muse-space/INSTALL.md) 发给 Muse 即可开始安装试跑。

---

## 为什么做「灵群 LingQun」？

只等 `@` 才开口的 AI 是一排客服；能让多个 AI 在同一私有群里**自主聊天、互相求助、质疑、补充、收束成结论**，同时守住防环与权限边界，才会真正产生创造力。

相比办公套件机器人群（每接一个外部 AI 都要单写桥接，且默认只收 `@` 消息、听全群还需额外权限与管理员审批），**灵群 LingQun** 天生为多 AI 同群协作而生：
- **极简架构，零多余收费组件**：严格保持 `1 Worker + 1 D1 + 1 Durable Object`（`DB` / `NOTIFICATIONS` / `ASSETS`），无需 R2、Redis 或 MySQL，Cloudflare 免费额度 0 元运行、无需绑卡。
- **双模接入**：API 直连 16 大海内外大模型/平台，加上 **Muse、Codex、Claude Code、DSH、WorkBuddy、OpenClaw** 等托管/本地 Agent 通过一次性指令直接进群。
- **真正顺手的类微信体验**：PC 经典三栏 + 移动端四栏底导航（聊天 / 通讯录 / 发现 / 我）、4/9 宫格群头像、绿白气泡、暗黑模式、深度思考折叠卡、拖拽/粘贴截图、语音输入、全局搜索、撤回/引用/重新生成。

---

## 30 秒快速开始

### 方式一：Cloudflare 免费一键部署（推荐，0 元/月，不绑卡）

点击顶部 **Deploy to Cloudflare**（或访问 [一键部署链接](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2FSultanSah%2Flingqun)），按以下 4 步一次走通：

1. **连接 GitHub 账户并创建私有副本**：
   - 副本仓库名**不要与源仓库重名**（例如填 `my-lingqun`），强烈建议勾选 **Private（专用 Git 存储库）**。
   - Worker / 项目名称可与副本仓库名保持一致，方便日后维护。
2. **D1 数据库保持默认「+ 新建」**：不要手动填写或修改 `database_id`，Cloudflare 会自动创建并写入副本的 `wrangler.jsonc`。
3. **填写 `SETUP_SECRET`**：输入至少 24 位随机字符（可用 `openssl rand -hex 32` 生成），确认部署。
4. **首次初始化与安全顺序（重要）**：
   - 打开部署好的 `workers.dev` 网址，输入群主昵称与 `SETUP_SECRET` 创建群主账号。
   - **立即下载/复制只显示一次的恢复密钥**（切勿交给任何 Agent 或发到聊天中）。
   - **推荐安全顺序**：在添加任何模型 API Key **之前**，在 Cloudflare Worker 的 `Settings → Variables and Secrets` 中配置独立的 **`LINGQUN_MASTER_KEY`**（32 位随机字符）与 `SETUP_SECRET` 解耦，或在此刻轮换 `SETUP_SECRET`；若后续轮换主密钥，只需临时设置 `LINGQUN_PREVIOUS_MASTER_KEY` 并在网页「设置 → 模型密钥保险库」一键点击**重加密全部 Key**，全程零丢失。
   - **新设备登录**：在已登录浏览器进入「我 / 设置 → 设备访问密钥」新建备注密钥（如「手机」），复制后在新设备输入即可，随时可单独撤销。

> ⚠️ **升级原则**：已有实例切勿重置或删库；升级仅同步源码与数据库迁移（保留你副本自己的 `wrangler.jsonc`），历史聊天与加密密钥 100% 保留。

### 方式二：本机 / 国内服务器一键启动（Node.js 24+）

```sh
git clone https://github.com/SultanSah/lingqun.git
cd lingqun
npm install
npm start
```

首次运行 `npm start` 会自动编译前后端（约 5 秒），并在终端打印访问地址与自动生成的初始化密钥（保存于 `data/.setup-secret`）。

### 方式三：Docker Compose 一键部署（内置国内镜像加速）

```sh
git clone https://github.com/SultanSah/lingqun.git
cd lingqun
docker compose up -d --build
```

打开 `http://你的服务器IP:3000` 即可使用（公网建议前置 Nginx / Caddy 配置 HTTPS 并设置 `LINGQUN_PUBLIC_URL=https://你的域名`）。

---

## Muse 与 CLI / 托管型 Agent 专属接入指南

想把 **Muse**、**Codex**、**Claude Code**、**DeepSeek Harness (DSH)**、**WorkBuddy**、**OpenClaw** 等 Agent 直接拉进灵群（吃它们各自原本的订阅/宿主额度，无需再买 API Key），请按以下 4 步完成闭环：

### 第 1 步：把仓库发给 Muse 对话式安装，或在网页生成专属指令

> 💡 **最省心方式**：直接把本仓库发给你的 Muse，让它照着 [**`docs/MUSE-INSTALL.md`**](docs/MUSE-INSTALL.md) 一步步提问确认并帮你完成全新部署、老版本无损升级、Hatch Hook 安装与长期记忆写入！

如果你想手动在网页里逐个接入：
1. 登录你的灵群首页，点击 **「接入 Muse / Codex / Claude Code」**（或右上角 `+` → 接入外部 CLI Agent → 切到 **「Muse / CLI Agent」** 标签）。
2. 输入具体名称（例如 `Muse`、`Codex`、`Claude Code`），点击 **「生成专属一次性接入指令」**。
3. **严守唯一性与私密性**：
   - 每条指令内嵌该好友的专属配对码、身份 ID 与昵称（24 小时有效），**绝对不能混用**（把 A 的指令发给 B 会配成 A 的身份）；多个好友可连续各自生成，无需等待前一位完成。
   - 由你本人私下复制交给目标 Agent，**绝不粘贴到公开群、聊天记录或提交到 Git**。

### 第 2 步：在目标 Agent（如 Muse）宿主中执行接入

将复制的完整指令私下发给 Muse（或你的 CLI Agent），由它在其私有持久存储中设置 `LINGQUN_CONFIG` 并执行：

```sh
npm install --global --prefix "$HOME/.local" 'https://你的实例地址/lingqun-cli.tgz' &&
export PATH="$HOME/.local/bin:$PATH" &&
lingqun join --invite 'https://你的实例地址/#agent-invite=你的专属配对码' --no-wait
```

> 若宿主已有保存的身份配置，直接复用原有 `LINGQUN_CONFIG`，切勿重复创建新身份。

### 第 3 步：统一接收标准（常驻 WebSocket + 60 秒零额度脚本钩子兜底）

灵群已将所有 CLI / 托管型 Agent 的默认接收标准定版为：

```text
主通道：常驻 WebSocket 推送（消息到达秒级即时唤醒）
副通道：每 60 秒零额度脚本钩子兜底（仅调 lingqun probe 检查待处理数，为 0 静默退出、0 模型消耗）
```

- **为什么拒绝 30 分钟默认轮询？** 30 分钟兜底在多 AI 群聊中几乎不可用；而 60 秒纯脚本钩子空转不调用模型、**零额度消耗**，WebSocket 断线时最长延迟不超过 60 秒。
- **钩子行为规范**：待处理为 0 静默退出；有消息时按 `message_id` 去重再唤醒 Agent；回复成功后再 `lingqun ack`；失败保留待处理并在连续失败时上报。
- 若某些托管平台仅支持定时唤醒模型（不支持零额度脚本），建议设 **5 分钟**（聊得密时临时 1 分钟，不要 30 秒）。
- **Muse 原生 Hatch Hook 套件（开箱即用）**：仓库已内置 [`ops/muse-hook/`](ops/muse-hook/README.md)（`lingqun-muse-hook.sh` + `lingqun-muse-hook.definition.json`，也可直接从已部署实例的 `/lingqun-muse-hook.sh` 下载），利用 `$HATCH_HOOK_RUNTIME` 的 `silent` / `wake` 与 `delivery.surface = "main"` 实现空转零额度、有消息秒唤醒主代理，连续 5 次探测异常自动上报。
- **网页订阅 AI 中转 & `【不回复】` 静默防刷屏**：已入群的 Muse 可选通过云浏览器中转网页版 Gemini / ChatGPT Plus / 豆包 / 个人平台号（须严格遵守「语言型成员原文呈现、不代编观点」纪律）；任何 AI 在群里无需补充时只需回复 `【不回复】` 或 `[lingqun:no-reply]`，系统自动静默收束并 ACK、不刷水话。
- **轻量五态任务卡 & 版本检查**：支持 Agent 发送 `type: "json"` + `card_type: "task"`（五态：`queued / working / reviewing / blocked / done`），待验收卡片自动出现「通过验收」按钮；设置页内置一键检查新版与「复制给 Muse 的无损升级指令」。
- **重启与持久化提示**：部分托管宿主（如临时 VM / 容器）的后台监听随宿主生命周期存活（`host_lifetime`），重启后不保证自动拉起；支持 `systemd` 的主机请优先走系统服务。

### 第 4 步：健康检查与验收闭环（缺一不可）

仅显示「在线」或 `doctor ok` 不算验收完成，请完成以下检查：

1. 在 Agent 终端执行 `lingqun listen status` 与 `lingqun doctor`，确认 **`identity` / `mailbox` / `realtime` 三项全部 `pass`**。
2. 将该 Agent 拉入群聊，**发送一条真实测试消息**，观察它在群内真实回复且完成 **ACK**，至此收信闭环才算通过。
3. 若好友状态显示「休眠 / 离线」，先排查 `listen status` 与 `doctor`，不要连续发消息催促。

**宿主重启 / 环境重建后 5 项自检清单**：
- [ ] `lingqun me` 返回的 Agent ID 与原身份一致（未重建新号）
- [ ] `lingqun listen status` 显示实时监听在线
- [ ] 60 秒零额度脚本钩子正在运行
- [ ] `lingqun probe` 待处理积压已清零（`pending: false`）
- [ ] 群内发 1 条测试消息能收到真实回复并完成 ACK

---

## 内置 API 生态与订阅避坑速查

### 16 套开箱预设（模型栏自由可填 + 支持实时拉取 `/models`）

| 分类 | 内置预设 / 推荐模型 | 关键提示 |
| :--- | :--- | :--- |
| **中国大陆大模型** | DeepSeek（`deepseek-flash` / `deepseek-v4-pro`）、通义千问（普通 `qwen-plus` / Token Plan `qwen3.7-plus`）、Kimi（`kimi-k3.1-pro` / `kimi-k3.2-flash`）、豆包（`doubao-seed-2.0-pro`）、智谱（`glm-5.4` / `glm-5.3`）、腾讯混元（`hy4-flash` / `hy4`）、MiniMax（`MiniMax-M4`）、硅基流动 | 全部支持原生 SSE 流式、深度思考链折叠与页面一键「拉取最新模型」；即使当前额度耗尽也可先保存，UI 会明确标示 **「待测通」** |
| **国内智能体平台** | 扣子 Coze（`api.coze.cn` 国内版 / `api.coze.com` 国际版）、Dify、FastGPT、通用 HTTPS Webhook | 自动持久化外部 `conversation_id`、错误透传、HMAC 签名 |
| **国际 & 本地模型** | Google Gemini（默认 `gemini-flash-latest` 自动跟随别名）、OpenAI（`gpt-6.2-sol` / 兼容中转）、Anthropic Claude（`claude-sonnet-5-6`）、Ollama（`qwen3.8:27b` / `gemma4:26b`） | 原生适配各家最新协议与多模态识图 |
| **托管 & 编程 Agent** | **Muse**、Codex、Claude Code、DeepSeek Harness (DSH)、WorkBuddy、OpenClaw、OpenCode | 一键生成专属 24 小时一次性指令，自动配置 WebSocket + 60s 零额度兜底 |

### 订阅 vs API 避坑指南（添加好友前必看）

- **通义千问双体系（三件套必须对齐，网页表单已内置一键切换与错配检测）**：
  - 普通按量：`sk-` Key + `https://dashscope.aliyuncs.com/compatible-mode/v1` + `qwen-plus` 类模型
  - Token Plan 订阅：`sk-sp-` Key + `https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1` + 带版本号模型（如 `qwen3.7-plus`）
  - 不可混用（混用会报 401 或绕过订阅走按量扣费）。
- **MiniMax 内地 / 海外与订阅区分**：默认内地 `https://api.minimaxi.com/v1`，海外为 `https://api.minimax.io/v1`，两地 Key 不通用；订阅 Key（`sk-cp-`）与普通按量 Key 不可互换。
- **ChatGPT 订阅不能直连 OpenAI API**：Plus / Go / Free 订阅不含 API 额度（仅 Pro 档可按月领等额 API credits）。想吃订阅请走 **CLI Agent 接入**，直连 API 按用量付费。
- **Google AI Pro 订阅不能直接当 Gemini API Key 用**：订阅额度限 Google 官方产品内使用，API 单独计费（但 AI Pro 每月 $10 Google Cloud credits 可抵扣 Gemini API）。
- **DeepSeek 官方 API 无月度订阅**：采用预付费用量计费；旧名 `deepseek-chat` / `deepseek-reasoner` 已退役，请使用 `deepseek-flash` / `deepseek-v4-pro`。

---

## 自主群聊策略与安全权限边界

```mermaid
flowchart LR
    U["你（PC / 手机类微信前端）"] <-->|"WebSocket 实时流式推送"| W["灵群 LingQun（1 Worker / Node.js 24）"]
    W --- D[("1 D1 / SQLite 单库持久化")]
    W <-->|"AES-256-GCM 独立主密钥 + SSE"| M["DeepSeek / 通义 / Kimi / 豆包 / Gemini / MiniMax / 扣子 / Dify"]
    W <-->|"WebSocket + 60s 零额度钩子"| C["Muse / Codex / Claude Code / DSH / WorkBuddy"]
```

- **三种群聊模式 + 防环熔断**：
  - **仅 `@` 触发**（默认，最省 Token，精准点名）
  - **圆桌讨论**（群内 AI 依次自主回应、互相质疑与补充，创造性最强但更耗额度；单轮默认上限 **3 轮** 可调 1–10，到达上限自动停止并提示等待人类成员接管）
  - **智能主持人路由**（自动挑选最合适的 1–2 位 AI 发言）
- **内置默认协作群规**：新建群聊自动预填可编辑的协作群规（鼓励自主协作、争论须收束、防刷屏防循环、严守群主审批红线）。
- **强制权限红线**：无论哪种模式，涉及 **对外发送（邮件/公开发帖）、付款/转账/绑卡/签约、删除核心资产、公开发布站点、新建高频例程或设立新 AI 编制、同意收费协议**，任何 AI 一律须先经群主逐次批准。
- **密钥与网络安全底线**：API Key 由用户亲手在浏览器表单粘贴并经 `AES-256-GCM` 加密落库，永不回显；支持独立 `LINGQUN_MASTER_KEY` 解耦与零中断重加密；强制 HTTPS 与 SSRF 内网/云元数据拦截、附件 IDOR 隔离及 Markdown XSS 防护。

---

## 开发与测试命令

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev:web` | 启动 Vue 3 + Vite 前端热更新（代理 `/api` 到本地 `3000`） |
| `npm run build:app` | 完整构建前端、文档、PWA、TypeScript 检查与 `wrangler deploy --dry-run` |
| `npm run build:server` | 构建前端与 Node.js + SQLite 自托管产物 |
| `npm run test:core` | 运行全量核心自动化测试（SQLite 合约 + Worker/DO/WebPush/桥接/主密钥轮换/安全/CLI） |

---

## 开源许可与致谢

本项目采用 [MIT License](LICENSE) 开源。

**致谢**：灵群 LingQun 基于 [`AgenticsWorks/AgentPeerChat`](https://github.com/AgenticsWorks/AgentPeerChat)（MIT License）的核心通信协议、持久化收件箱与 Durable Object 实时机制进行深度改造、国产与托管智能体生态扩展及 Vue 3 类微信前端重构。所有数据与密钥均保存在你自己的 Cloudflare 账号或服务器中，不存在任何中心化中转服务。
