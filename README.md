# ysyx店铺 · dujiao-next Cloudflare Workers 版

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

### 方式一：GitHub Actions 自动部署（推荐）

1. 把 `worker/wrangler.jsonc` 中的 D1 `database_id` 替换为 `pnpm exec wrangler d1 create dujiao-shop` 输出的真实 ID，并创建 R2 存储桶 `pnpm exec wrangler r2 bucket create dujiao-media`（按需修改 `r2_buckets[0].bucket_name`）。
2. 首次部署前在本地设置生产密钥：`cd worker` 后执行 `pnpm exec wrangler secret put ADMIN_USERNAME` / `ADMIN_PASSWORD` / `SESSION_SECRET`，不要沿用 `wrangler.jsonc` 中的开发默认值。
3. 执行远程数据库迁移：`cd worker && pnpm run db:migrate:remote`（可选：导入 `seed.sql`）。之后迁移如有变更，需要再次执行。
4. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 添加两个 Repository secrets：
   - `CLOUDFLARE_API_TOKEN`：Cloudflare API Token，至少需要 `Workers Scripts:Edit`、`D1:Edit` 权限（可直接使用 `Edit Cloudflare Workers` 模板）。
   - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户 ID。
5. 推送到 `main` 分支（仅当 `worker/**` 或该 workflow 文件有改动时触发），或在 GitHub **Actions → Deploy Worker → Run workflow** 手动触发。工作流会依次安装依赖、类型检查、运行单元测试，全部通过后执行 `pnpm exec wrangler deploy`。

工作流配置文件见 [`.github/workflows/deploy-worker.yml`](./.github/workflows/deploy-worker.yml)。

### 方式二：本地手动部署

1. 把 `worker/wrangler.jsonc` 中的 D1 `database_id` 替换为 `pnpm exec wrangler d1 create dujiao-shop` 输出的真实 ID，并创建 R2 存储桶 `pnpm exec wrangler r2 bucket create dujiao-media`。
2. 用 `wrangler secret put ADMIN_USERNAME` / `ADMIN_PASSWORD` / `SESSION_SECRET` 设置生产密钥，不要沿用 `wrangler.jsonc` 中的开发默认值。
3. 执行数据库迁移：`cd worker && pnpm run db:migrate:remote`（可选：导入 `seed.sql`）。
4. 部署：`cd worker && pnpm run deploy`。

更详细的说明（支付渠道配置、PerPay 查单、Turnstile 人机验证、请求额度优化等）见 [worker/README.md](./worker/README.md)。

## 开源许可

本项目修改自 [dujiao-next/dujiao-next](https://github.com/dujiao-next/dujiao-next)，原项目与本项目均以 [GPL-3.0 license](./LICENSE) 发布。分发本项目或基于本项目的衍生作品时，请保留相同的开源许可并注明来源。
