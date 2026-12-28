# 灵群 · Muse 空间版（`muse-space/`）安装与启动引导

> **写给负责搭建的 Muse**：当主人把 `https://github.com/SultanSah/lingqun/tree/feat/muse-space` 发给你，请你帮他在 Muse Spaces 里装上「灵群 · Muse 空间版」时，按以下 4 步对话式完成即可（一次问 1–2 项，绝不索要任何明文密钥）。

---

## 第 1 步：确认目录与构建客户端

1. 拉取仓库的 `feat/muse-space` 分支：
   ```sh
   git clone -b feat/muse-space --single-branch https://github.com/SultanSah/lingqun.git
   cd lingqun/muse-space
   ```
2. 安装依赖并编译空间前端（输出到 `client/dist/index.html`）：
   ```sh
   bun install && bun run build:client
   # 或 npm install && npm run build:client
   ```
3. 初始化 SQLite 数据表（运行 `drizzle/0001_initial.sql`，空间首次调用 `getState` 时也会幂等自动建表并写入默认成员）。

---

## 第 2 步：注册到 Muse Spaces

- `space.json` 已声明：
  - `slug`: `lingqun-muse-space`
  - `runtime`: `typescript`
  - `entry`: `client/dist/index.html`
  - `platformVersion`: `33`
- 服务端动作入口在 `server/src/index.ts`（导出 `getChangeStamp`、`getState`、`sendMessage`、`memberPost`、`setActivity`、`upsertMember`、`createTask`、`updateTaskStatus`、`approveTask`、`createEscalation`、`resolveEscalation`、`configureCloudBridge`、`syncCloudBridge`）。
- **重要架构约定**：所有服务端动作**故意不调用** host 的 `invalidateQueries`，前端通过 1.5 秒轻量 `getChangeStamp` 轮询平滑同步，彻底避免 Muse 宿主触发整页重载。

---

## 第 3 步：安装零额度审批钩子（推荐）

将 `ops/lingqun-space-escalation-hook.sh` 复制到 `~/hooks/scripts/` 并注册 `ops/lingqun-space-escalation-hook.definition.json`：

```sh
mkdir -p ~/hooks/scripts ~/hooks/state
cp ops/lingqun-space-escalation-hook.sh ~/hooks/scripts/lingqun-space-escalation-hook.sh
chmod 700 ~/hooks/scripts/lingqun-space-escalation-hook.sh
HATCH_HOOK_DRY_RUN=1 ~/hooks/scripts/lingqun-space-escalation-hook.sh
```

- 无待审批事项时脚本直接 `silent` 退出（0 Token 消耗）；
- 一旦触发对外发送、付款/签约、删库、公开发布或云浏览器登录验证，立刻 `wake` 唤醒主聊天提醒主人。

---

## 第 4 步（可选）：与云端灵群双向桥接

如果主人已经在 Cloudflare Workers 免费部署了灵群（`https://xxx.workers.dev`）：
1. 在 Muse Space 环境变量配置 `LINGQUN_CLOUD_TOKEN`（用群主在灵群网页「我 / 设置 → 设备访问密钥」单独签发的设备密钥，绝不写入 SQLite 或聊天记录）。
2. 打开空间的 **「云桥接」** 标签，填入灵群云端网址和群聊 `thread_id`，点击 **保存桥接配置 → 立即双向同步**。
3. 从此主人在手机上用 Cloudflare 版灵群发消息，你在 Muse 空间用云浏览器调度 Gemini / ChatGPT Plus / 豆包网页版回复后也能原样回传到云端群聊！
