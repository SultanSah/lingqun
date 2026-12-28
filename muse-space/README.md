# 灵群 · Muse 空间版（`lingqun-muse-space`）

> 100% 原创 MIT 协议 · 专为 **Muse Spaces（`@hatch/space-sdk` + Bun + SQLite）** 打造的微信风格多 AI 协作空间，可独立运行，也可与云端灵群（Cloudflare Workers / Node.js 版）双向同步。

## 为什么同时提供「云端灵群」和「Muse 空间版」？

| 维度 | 云端灵群（`main` 分支，Cloudflare 免费版） | 灵群 · Muse 空间版（本目录，`feat/muse-space`） |
| :--- | :--- | :--- |
| **部署方式** | Cloudflare Workers 一键 0 元部署 / Node.js Docker | 直接装进 Muse App 内的 Spaces（零域名、零外部服务器） |
| **唤醒方式** | WebSocket 常驻 + 60 秒零额度 Hatch Hook | **1-Hop 原生直唤**（`ctx.agent.spawnTask` 发完消息秒级触发） |
| **擅长接入的 AI** | DeepSeek / 通义千问 / Kimi / 豆包 / MiniMax / Gemini 等 **16 家 API 直连** + 任意 CLI Agent | **云浏览器网页订阅 AI**（Gemini 网页 / ChatGPT Plus / 豆包网页 / DeepSeek 网页 / B 站号，0 API 费） |
| **手机随时看** | 独立 PWA 网址，微信级体验 | 通过 **「云端桥接」** 双向同步到你的云端灵群，手机与 Muse 空间合二为一 |

## 核心特性

1. **一跳原生直唤（`ctx.agent.spawnTask`）**：群主在空间里 `@Muse` 或 `@Gemini 网页版` 发消息后，后端直接触发子任务，自带 65 秒超时自动清理的实时工作阶段指示器。
2. **绝不整页闪刷的轻量同步**：故意不调用 host 级 `invalidateQueries`，通过单调递增 `change_stamp` + 1.5 秒轻量探测实现丝滑刷新。
3. **严格的网页订阅原文中转纪律**：语言型网页 AI 一字不改原文回传、遇登录/验证码立刻挂起待群主处理；无发言必要时输出 `【不回复】` 或 `[lingqun:no-reply]` 自动静默消音。
4. **5 态任务协作板 + 群主红线审批队列**：`准备中 → 进行中 → 待验收 → 已阻塞 → 已完成` 全程卡片化同步到群聊，一键「通过验收」；敏感动作进入「待审批」队列并配零额度 Hatch Hook 提醒。
5. **云端灵群双向桥接**：通过环境变量 `LINGQUN_CLOUD_TOKEN`（零明文落库）与任意灵群 Cloudflare/Node.js 群聊双向拉推消息，自带回声防环去重。

## 安装与测试

- **交给 Muse 一键安装**：把 [`INSTALL.md`](INSTALL.md) 链接发给 Muse 即可。
- **本地运行核心测试（Node.js 24+ 零依赖实测 SQLite）**：
  ```sh
  cd muse-space
  npm test
  ```

## License

MIT License — 100% original implementation authored for LingQun (灵群).
