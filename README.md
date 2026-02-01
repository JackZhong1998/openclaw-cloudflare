# NowBuild · 与 OpenClaw 深度协作

基于 [Cloudflare Moltworker](https://blog.cloudflare.com/moltworker-self-hosted-ai-agent/) 的 **Agent 平台 SaaS**：用户自带 API Key（Claude / OpenAI）体验 OpenClaw 能力，在统一 Console 中查看状态、对话、文档，并支持人机协作（如 Browser Use 时真人登录 Google 等）。

## 功能概览

- **品牌**：平台名为 **NowBuild**
- **用户自带 API Key**：在「设置」中添加 Claude (Anthropic) / OpenAI API Key，用于体验 OpenClaw 的完整能力（对话、任务、浏览器能力等）；密钥按用户存储在 D1
- **统一 Console 页面**：
  - **对话**：主区域嵌入 OpenClaw Control UI（iframe），可直接与 AI 助手对话、下发任务
  - **状态**：查看 OpenClaw 连接状态（已就绪 / 无法连接）、Control UI 链接、刷新状态
  - **文档**：展示 OpenClaw 输出的文档、截图、导出文件等（当前为占位，后续可从 R2 / 容器同步）
  - **设置**：API Keys 管理（Claude、OpenAI）+ 通道配置（飞书、Telegram），以及「连接」推送到 Moltworker
  - **需要配合**：Human-in-the-loop 占位；当 OpenClaw 使用浏览器能力或需要真人登录第三方账号（如 Google）时，可在此列出待用户完成的操作，用户完成后再通知 OpenClaw 继续
- **认证**：Cloudflare Access 保护控制台与 API
- **Gateway 代理**：用户通过个人 token 访问 `/gateway?token=xxx`，请求被代理到您部署的 Moltworker（master token），多用户共用同一 Moltworker 实例

## 架构

```
用户浏览器
    ↓ Cloudflare Access
NowBuild Console Worker (本项目)
    ├── /              → 静态 SPA（NowBuild 控制台）
    ├── /api/me        → 当前用户、gateway_token、control_url
    ├── /api/status    → OpenClaw 连接状态
    ├── /api/documents → 文档列表（占位）
    ├── /api/pending-actions → 待配合操作（占位）
    ├── /api/api-keys  → 用户 API Key 管理
    ├── /api/channels  → 飞书/Telegram 通道配置
    ├── /api/connect   → 推送通道配置到 Moltworker
    └── /gateway/*     → 代理到 Moltworker（?token=用户token → master token）
                             ↓
                        Moltworker (需单独部署)
```

- 每个用户拥有独立的 **gateway_token** 与 **API Keys**（D1）
- 控制台主区为嵌入的 Control UI：`https://你的-worker.workers.dev/gateway?token=用户token`

## 前置条件

1. **Cloudflare 账号**，并已开通 [Workers Paid 计划](https://www.cloudflare.com/plans/developer-platform/)（若需使用 Moltworker Sandbox）
2. **已部署 Moltworker**：按 [moltworker README](https://github.com/cloudflare/moltworker) 部署 OpenClaw，得到 URL 与 Gateway Token（作为本项目的 `MOLTWORKER_MASTER_TOKEN`）
3. **Cloudflare Access**：保护 NowBuild 控制台与 API（推荐）

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 创建 D1 数据库

```bash
npx wrangler d1 create openclaw-console-db
```

在输出中复制 `database_id`，填入 `wrangler.jsonc` 的 `d1_databases[0].database_id`。

### 3. 执行 D1 迁移

```bash
# 本地开发
npm run db:local

# 生产
npm run db:migrate
```

迁移包含：`users`、`channel_config`、`user_api_keys`（用户 API Key 表）。

### 4. 配置 Cloudflare Access

- 在 [Zero Trust Dashboard](https://one.dash.cloudflare.com/) 中创建 Access 应用，保护 Worker 域名（如 `nowbuild.xxx.workers.dev`）
- 记下 **Team Domain** 和应用的 **Audience (AUD)**

### 5. 配置 Secrets

```bash
npx wrangler secret put CF_ACCESS_TEAM_DOMAIN   # 如 myteam.cloudflareaccess.com
npx wrangler secret put CF_ACCESS_AUD           # Access 应用的 AUD
npx wrangler secret put MOLTWORKER_URL         # 如 https://moltbot-sandbox.xxx.workers.dev
npx wrangler secret put MOLTWORKER_MASTER_TOKEN # Moltworker 的 MOLTBOT_GATEWAY_TOKEN
```

### 6. 本地开发

创建 `.dev.vars`（不提交到 Git）：

```bash
DEV_MODE=true
```

然后：

```bash
npm run dev    # 仅前端
# 或
npm run start  # wrangler dev（需先 npm run build）
```

### 7. 部署

```bash
npm run deploy
```

访问 `https://你的-worker.workers.dev`，通过 Cloudflare Access 登录后进入 **NowBuild** 控制台。

## 控制台使用说明

1. **设置 → API Keys**：添加 Claude 或 OpenAI API Key，用于 OpenClaw 调用大模型（密钥仅存于您的账户下，后续若实现按用户 Sandbox 可注入到您的实例）。
2. **对话**：主区域为 OpenClaw Control UI，可直接与 AI 对话、下发任务；首次使用需在 Moltworker Admin 中完成设备配对。
3. **状态**：查看当前 OpenClaw 是否可连、在新窗口打开 Control UI、刷新状态。
4. **文档**：占位，后续可从 R2 / 容器同步 OpenClaw 生成的文件与截图。
5. **需要配合**：占位；当 OpenClaw 使用 Browser Use 等能力并需要您登录 Google 或授权时，可在此展示待完成步骤，您完成后再通知继续。
6. **设置 → 通道配置**：配置飞书/Telegram 后点击「连接」可推送到 Moltworker（需 Moltworker 实现 `POST /api/channels`，见下）。

### 「连接」与 Moltworker 接口

- **URL**：`POST {MOLTWORKER_URL}/api/channels?token={MOLTWORKER_MASTER_TOKEN}`
- **Body**：`{ "gateway_token": "用户token", "platform": "telegram"|"feishu", "config": { ... } }`

若 Moltworker 未实现该接口，需在其部署中手动设置环境变量使通道生效。

## 环境变量与 Secrets

| 名称 | 类型 | 说明 |
|------|------|------|
| `CF_ACCESS_TEAM_DOMAIN` | Secret | Cloudflare Access 团队域名 |
| `CF_ACCESS_AUD` | Secret | Access 应用 AUD |
| `MOLTWORKER_URL` | Secret | 云端 Moltworker 地址 |
| `MOLTWORKER_MASTER_TOKEN` | Secret | Moltworker 的 MOLTBOT_GATEWAY_TOKEN |
| `DEV_MODE` | Var/Secret | 设为 `true` 时跳过 Access 校验（仅开发） |

## 安全说明

- Gateway token 仅用于访问 Control UI 与 WebSocket，请勿泄露
- 用户 API Key 与飞书/Telegram 凭证保存在 D1，仅通过受 Access 保护的 API 读写
- 生产环境务必启用 Cloudflare Access，并妥善保管 `MOLTWORKER_MASTER_TOKEN`

## 参考

- [Introducing Moltworker (Cloudflare Blog)](https://blog.cloudflare.com/moltworker-self-hosted-ai-agent/)
- [OpenClaw on Cloudflare Workers (moltworker)](https://github.com/cloudflare/moltworker)
- [OpenClaw](https://github.com/openclaw/openclaw)
- [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
