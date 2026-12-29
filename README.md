# ysyx店铺 · Cloudflare Workers 版

本项目是基于原版 [dujiao-next](https://github.com/dujiao-next/dujiao-next) 修改而来的 Cloudflare Workers 个人数字商品店铺，遵循 **GPL-3.0 license**（见仓库根目录 [LICENSE](./LICENSE)）。

本仓库只保留部署到 Cloudflare Workers 所需的代码（`worker/` 目录）：原版 dujiao-next 的 Go 后端、前端源码、构建脚本等均不在本仓库中；前台静态资源（`worker/public/`）已随仓库提供，可直接部署。

## 主要改动

- 后端从 Go（Gin + GORM）重写为 Cloudflare Workers + D1 + R2 + Static Assets，去掉了用户账号体系，只保留游客下单 / 查单与单管理员后台登录。
- 前台基于原版前端裁剪并适配 Worker 接口：只保留简体中文、品牌改为「ysyx店铺」、移除 GitHub 链接与版权行、使用护眼暖色背景。
- 后台为 `worker/public/admin/` 下的轻量单页管理界面（无构建依赖）。
- 支付渠道保留 `manual`（人工收款）、`epay`、`epusdt`、`paypal`、`perpay`（自部署支付宝个人收款，主动查单）。
- `/api/v1/public/*` 边缘缓存带版本号失效，后台修改横幅 / 商品 / 设置后前台立即生效。

## 目录

```text
.
├── .github/workflows/deploy-worker.yml  # GitHub Actions 自动部署 Worker
├── LICENSE          # GPL-3.0 license 全文
├── README.md        # 本文件
└── worker/          # 部署到 Cloudflare Workers 的全部代码
    ├── src/         # Worker 源码（Hono + D1 + R2）
    ├── migrations/  # D1 表结构迁移
    ├── seed.sql     # 示例数据（横幅、分类、演示商品与卡密、公告等）
    ├── public/      # 前台静态资源、后台界面（public/admin）、演示图片
    ├── test/        # 单元测试
    ├── wrangler.jsonc
    └── README.md    # 部署、支付渠道、Turnstile 等详细说明
```

## 快速开始

```bash
cd worker
pnpm install
pnpm run db:migrate:local
pnpm run db:seed:local
pnpm exec wrangler dev --port 8788 --ip 127.0.0.1
```

- 前台：<http://127.0.0.1:8788/>
- 后台：<http://127.0.0.1:8788/admin/>（默认管理员 `admin` / `admin123456`，来自 `wrangler.jsonc` 的本地开发默认值）

## 部署到 Cloudflare

### 方式一：GitHub Actions 全自动部署（推荐，不需要本地安装或登录 wrangler）

配置文件：`.github/workflows/deploy-worker.yml`。你只需要准备一个 Cloudflare 账号并把 API Token 配到 GitHub，工作流会通过 Cloudflare API 自动创建 D1 数据库和 R2 存储桶、写入真实 `database_id`、执行数据库迁移、部署 Worker 并同步运行时密钥。不需要在本地执行 `wrangler`。

#### 一、首次准备（只需要在 GitHub 和 Cloudflare 上操作）

0. **先在 Cloudflare 控制台开通 R2（必须）**：登录 Cloudflare → 左侧菜单 **R2 Object Storage** → 按页面提示开通（需要绑定付款方式；免费额度 10GB/月，通常不会扣费）。R2 无法通过 API 自动开通；如果未开通，Actions 会报错 `Please enable R2 through the Cloudflare Dashboard. [code: 10042]`。D1 不需要提前开通，工作流会自动创建。同时需要有一个 **workers.dev 子域名**（账号级，一次性）：可以在 Cloudflare 控制台 **Workers & Pages** 按引导注册，或者不注册，直接在下文第 3 步里添加一个 GitHub Actions Variable `WORKERS_SUBDOMAIN`（例如 `ysyx-shop`，小写字母/数字/连字符），工作流会通过 API 自动注册。

1. **创建 Cloudflare API Token**：登录 Cloudflare → 右上角头像 → **My Profile → API Tokens → Create Token**，选择 `Edit Cloudflare Workers` 模板；确认/补充以下账户权限：
   - `Account → Workers Scripts → Edit`
   - `Account → D1 → Edit`
   - `Account → Workers R2 Storage → Edit`
   - `Account → Account Settings → Read`

   创建后复制 Token（只显示一次）。

2. **获取 Cloudflare Account ID**：登录 Cloudflare 控制台后地址栏 `dash.cloudflare.com/<ACCOUNT_ID>/...` 中的那串字符，或 Workers & Pages 页面右侧的 Account ID。

3. **在 GitHub 仓库添加 Secrets**：打开仓库 **Settings → Secrets and variables → Actions → New repository secret**，逐个添加：

   | Secret 名称 | 是否必填 | 值 |
   | --- | --- | --- |
   | `CLOUDFLARE_API_TOKEN` | 必填 | 第 1 步创建的 Cloudflare API Token |
   | `CLOUDFLARE_ACCOUNT_ID` | 必填 | 第 2 步获取的 Cloudflare Account ID |
   | `ADMIN_USERNAME` | 必填 | 后台管理员用户名 |
   | `ADMIN_PASSWORD` | 必填 | 后台管理员密码 |
   | `SESSION_SECRET` | 必填 | 会话/取单密码哈希密钥，建议 32 位以上随机串（可用 `openssl rand -hex 32` 生成） |
   | `TURNSTILE_SITE_KEY` | 可选 | Turnstile Site Key（公开值，可放 Secret 或 Variable）；与 Secret Key 都配置后默认自动开启游客下单/游客查单/后台登录人机验证 |
   | `TURNSTILE_SECRET_KEY` | 可选 | Turnstile Secret Key；也可后续在后台「站点设置 → 人机验证」中填写 |
   | `PERPAY_GATEWAY_URL` | 可选 | 自部署 PerPay 服务的公网 HTTPS 根地址（例如 `https://pay.example.com`，不带路径；可放 Secret 或 Variable） |
   | `PERPAY_CLIENT_ID` | 可选 | PerPay 后台创建的 API 客户端 ID（可放 Secret 或 Variable） |
   | `PERPAY_API_SECRET` | 可选 | PerPay API 客户端密钥（43 位 base64url 字符串，放 Secret）；三项都配置后工作流会自动在 D1 创建/更新并启用 PerPay 支付渠道 |

   如果需要工作流自动注册 workers.dev 子域名，再切换到 **Variables** 标签页添加一个 Repository variable（不是 Secret）：

   | Variable 名称 | 值 |
   | --- | --- |
   | `WORKERS_SUBDOMAIN` | 期望的 workers.dev 子域名前缀，例如 `ysyx-shop`（小写字母、数字、连字符） |
   | `PERPAY_SUBJECT` | 可选，PerPay 支付主题（最多 200 字符；不填使用 PerPay 默认值） |

4. **触发部署**：
   - 把代码推送到 GitHub 的 `main` 或 `master` 分支（`worker/**` 或 workflow 文件有改动时自动触发）；
   - 或打开 GitHub **Actions → Deploy Worker → Run workflow** 手动触发；首次部署想导入示例商品/公告数据，可勾选 `seed_demo_data`（只勾一次，重复导入可能产生重复数据）。

5. **查看结果**：在 **Actions → Deploy Worker** 查看运行日志，成功后到 Cloudflare **Workers & Pages → ysyx-shop** 查看访问地址；后台为 `https://<你的 Worker 域名>/admin/`，用 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 登录。

#### 二、工作流自动做了什么

1. 检查必需的 Secrets 是否已配置（缺失直接失败，不会用默认密码上线）。
2. 通过 Cloudflare API 检查 D1 数据库 `ysyx-shop` 和 R2 存储桶 `ysyx-media`，不存在时自动创建。
3. 在 CI 工作区内把真实的 D1 `database_id`、R2 桶名写入 `wrangler.jsonc`，并移除配置里的开发默认管理员/会话密钥（不会提交回仓库，仓库里的占位值保持不变）。
4. 执行 `pnpm install --frozen-lockfile`、`pnpm run typecheck`、`pnpm run test`。
5. 对远程 D1 执行 `wrangler d1 migrations apply`（每次运行会自动应用尚未执行的迁移）。
6. 同步 PerPay 支付渠道：配置了 `PERPAY_GATEWAY_URL`、`PERPAY_CLIENT_ID`、`PERPAY_API_SECRET` 时，自动在 D1 中创建/更新 PerPay 渠道（`支付宝（PerPay 经营码）`，`provider_type=perpay`）并启用；三项都没配置时只保留一个未启用的渠道占位，可在后台手动配置。只配置其中一部分或格式错误会以明确错误提示停止，避免把不可用的渠道启用起来。
7. 检查 workers.dev 子域名：已注册则跳过；未注册且配置了 `WORKERS_SUBDOMAIN` 时通过 Cloudflare API 自动注册；都没有则以明确错误提示停止。
8. 执行 `wrangler deploy` 部署 Worker。
9. 把 GitHub Secrets 中的 `ADMIN_USERNAME`、`ADMIN_PASSWORD`、`SESSION_SECRET`（以及可选的 `TURNSTILE_SITE_KEY`、`TURNSTILE_SECRET_KEY`）同步为 Worker 运行时 Secret。人机验证默认已开启游客下单、游客查单、后台登录三个场景，Site Key 和 Secret Key 都配置好（通过 GitHub Secrets 或后台设置）后立即生效；缺少任一密钥时会自动按关闭处理，避免未配置密钥导致无法登录/下单。

#### 三、之后的日常部署

- 修改 `worker/` 下的代码后推送到 `main` 或 `master` 即可自动部署，或手动 Run workflow。
- 修改管理员密码/会话密钥：更新 GitHub 里的对应 Secret，再手动 Run workflow 一次即可同步到 Worker。
- `worker/migrations/` 新增迁移文件后直接推送即可，工作流会自动应用；其他配置（支付渠道、商品、横幅、Turnstile）仍在网站后台修改，不需要重新部署。
- 部署好 PerPay 服务后：在 PerPay 后台创建业务网站 API 客户端，拿到 `client_id` 和 `api_secret`，把 PerPay 的公网 HTTPS 地址、`client_id`、`api_secret` 分别填入 `PERPAY_GATEWAY_URL`、`PERPAY_CLIENT_ID`、`PERPAY_API_SECRET`，再手动 Run workflow 一次即可自动启用 PerPay 渠道；之后到后台「系统设置 → 默认支付渠道」选择「支付宝（PerPay 经营码）」即可默认走 PerPay（不选则默认人工收款，顾客仍可自行切换渠道）。PerPay 服务必须能被 Cloudflare Worker 通过公网 HTTPS 访问，`127.0.0.1` 只适用于本地调试。
- 如果资源名不是默认的 `ysyx-shop` / `ysyx-media`，同时修改 `.github/workflows/deploy-worker.yml` 里的 `DB_NAME`、`BUCKET_NAME` 和 `worker/wrangler.jsonc` 中的名称。
- 如果你的 GitHub 默认分支不是 `main` 或 `master`，修改 workflow 中的 `on.push.branches`。

### 方式二：本地手动部署

1. 把 `worker/wrangler.jsonc` 中的 D1 `database_id` 替换为 `pnpm exec wrangler d1 create ysyx-shop` 输出的真实 ID，并创建 R2 存储桶 `pnpm exec wrangler r2 bucket create ysyx-media`。
2. 用 `wrangler secret put ADMIN_USERNAME` / `ADMIN_PASSWORD` / `SESSION_SECRET` 设置生产密钥，不要沿用 `wrangler.jsonc` 中的开发默认值。
3. 执行数据库迁移：`cd worker && pnpm run db:migrate:remote`（可选：导入 `seed.sql`）。
4. 部署：`cd worker && pnpm run deploy`。

更详细的说明（支付渠道配置、PerPay 查单、Turnstile 人机验证、请求额度优化等）见 [worker/README.md](./worker/README.md)。

## 开源许可

本项目修改自 [dujiao-next/dujiao-next](https://github.com/dujiao-next/dujiao-next)，原项目与本项目均以 [GPL-3.0 license](./LICENSE) 发布。分发本项目或基于本项目的衍生作品时，请保留相同的开源许可并注明来源。
