# dujiao-shop-worker

基于原版 [dujiao-next](https://github.com/dujiao-next/dujiao-next) 修改的 Cloudflare Workers 个人数字商品店铺（遵循 GPL-3.0 license）：Workers + D1 + R2 + Static Assets，前台为裁剪后的原版前端（纯游客下单 / 查单，无用户账号体系，仅简体中文），后台为 `public/admin` 下的轻量管理界面（单管理员，需要登录）。

## 目录

- `src/index.ts`：Worker 入口（路由挂载、`/uploads/*`、`/robots.txt`、`/sitemap.xml`、SPA 回退、定时维护任务）
- `src/lib/`：`core`（错误文案 / 金额 / 编码）、`crypto`（MD5 / HMAC / PBKDF2）、`auth`（游客与管理员鉴权、限流）、`settings`、`catalog`、`orders`、`payments`
- `src/routes/`：`public`、`guest`、`notify`（支付回调）、`admin`
- `migrations/0001_init.sql`：D1 表结构
- `seed.sql`：示例数据（首页横幅、4 个分类、11 个演示商品与卡密、支付渠道示例、4 条公告；演示封面图在 `public/demo/`）
- `public/`：前台构建产物 + `public/admin/` 后台界面（无构建依赖，原生 JS）
- `test/`：金额 / 签名 / 支付回调的单元测试（`pnpm run test`）

## 本地开发

```bash
cd worker
pnpm install
pnpm run db:migrate:local
pnpm run db:seed:local
pnpm exec wrangler dev --port 8788 --ip 127.0.0.1
```

- 前台：<http://127.0.0.1:8788/>
- 后台：<http://127.0.0.1:8788/admin/>
- 默认管理员：`admin` / `admin123456`（由 `wrangler.jsonc` 的 `vars` 自举；上线前务必改成自己的值/密钥，见下文）

本地数据保存在 `worker/.wrangler/state/`（D1 与 R2 都由 wrangler 模拟）。

## 部署到 Cloudflare

### GitHub Actions 自动部署

仓库根目录的 `.github/workflows/deploy-worker.yml` 会在推送到 `main`（`worker/**` 有改动时）或手动 `workflow_dispatch` 时自动部署：

1. 按下方第 1～3 步准备好 Cloudflare 资源、`wrangler.jsonc` 中的 `database_id`、生产密钥和远程数据库迁移。
2. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 添加：
   - `CLOUDFLARE_API_TOKEN`：Cloudflare API Token，至少需要 `Workers Scripts:Edit`、`D1:Edit` 权限（可使用 `Edit Cloudflare Workers` 模板）。
   - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户 ID。
3. 工作流会依次执行 `pnpm install --frozen-lockfile`、`pnpm run typecheck`、`pnpm run test`，全部通过后执行 `pnpm exec wrangler deploy`。任一检查失败都不会部署。

注意：自动部署只负责发布 Worker 代码，不会自动执行 D1 迁移或写入密钥；`migrations/` 有新增时请先在本地运行 `pnpm run db:migrate:remote`。

### 本地手动部署

1. 创建资源并替换 `wrangler.jsonc` 中的占位 ID：

   ```bash
   pnpm exec wrangler d1 create dujiao-shop          # 把输出的 database_id 填到 wrangler.jsonc
   pnpm exec wrangler r2 bucket create dujiao-media
   ```

2. 设置生产密钥（不要把真实密钥写进 `wrangler.jsonc`）：

   ```bash
   pnpm exec wrangler secret put ADMIN_USERNAME
   pnpm exec wrangler secret put ADMIN_PASSWORD   # 首次登录时用于自举管理员
   pnpm exec wrangler secret put SESSION_SECRET   # 游客取单密码哈希 / 会话密钥，建议 32+ 位随机串
   pnpm exec wrangler secret put TURNSTILE_SECRET_KEY  # 可选：Turnstile Secret Key（不设则在后台上填）
   ```

   `wrangler.jsonc` 里的 `vars` 只是本地开发默认值；`secrets` 会覆盖同名 `vars`。

3. 迁移数据库并导入示例数据（可选）：

   ```bash
   pnpm run db:migrate:remote
   pnpm exec wrangler d1 execute dujiao-shop --remote --file=./seed.sql
   ```

4. 部署：

   ```bash
   pnpm run deploy
   ```

`wrangler.jsonc` 已配置 `crons: ["*/5 * * * *"]`，定时清理过期的待支付订单、超时未完成的建单、过期支付单、过期后台会话与限流记录。

## 支付渠道

后台「支付渠道」支持 `manual`（人工收款）、`epay`（易支付 v1，MD5 签名）、`epusdt`（GMPay）、`paypal`（REST v2 Orders）、`perpay`（[PerPay](https://github.com/PerPay) 自部署支付宝个人收款，原生 API + 主动查单）；`okpay` 仅保留 provider 选项，创建支付会返回失败。各渠道配置字段见后台渠道表单中的提示。

`perpay` 渠道配置：

```json
{ "gateway_url": "http://127.0.0.1:6190", "client_id": "业务网站 client id", "api_secret": "业务网站 API 签名密钥" }
```

- `gateway_url` 只接受 loopback 上的 HTTP（本地）或 HTTPS；生产用 PerPay 的公网域名。
- 下单时 Worker 调 `POST /api/v1/orders`（不传 `notify_url` / `return_url`，避开 PerPay 对回调域名的 HTTPS 校验），把 `checkout_url` 作为 `pay_url` 返回给前台。
- 收款确认由 Worker 主动查单完成：支付页每 10 秒（标签页切到后台时暂停、切回来自动补查）`POST /api/v1/guest/payments/:id/capture`、订单详情页与后台「查询支付状态」、以及 cron 每 5 分钟的 `syncPendingPerpayPayments` 兜底。
- PerPay 会在原价上加几分钱做对账标识（如 0.01 → 0.06），前台展示的 `payable_amount` 即收银台要求实付的金额，务必按该金额扫码支付。

支付回调地址：

- epay：`{站点}/api/v1/payments/notify/epay`
- epusdt：`{站点}/api/v1/payments/notify/epusdt`
- paypal：在后台渠道配置 `return_url` / `cancel_url`（默认 `{站点}/pay?guest=1&order_no=...`，前端会调用 `POST /api/v1/guest/payments/:id/capture` 完成扣款）

## 请求额度与 Cloudflare Turnstile

免费版 Workers 每天 100,000 次请求，本仓库针对它做了两件事：少发请求、拦住刷请求。

**Cloudflare Turnstile（人机验证）**

后台「站点设置 → 人机验证（Cloudflare Turnstile）」可配置：

- 验证方式选 `Cloudflare Turnstile`，按需勾选场景「游客下单时校验」「游客查单时校验」，填 Cloudflare 控制台给的 Site Key 与 Secret Key。
- `secret_key`（或环境变量 `TURNSTILE_SECRET_KEY`）只留在服务端，`/api/v1/public/config` 不会返回它；开启任意场景但没填 Key 时后台会拒绝保存，避免对应操作全部失败。
- 校验逻辑：`POST /api/v1/guest/orders`、`POST /api/v1/guest/orders/create-and-pay`（场景 `guest_create_order`）与 `GET /api/v1/guest/orders`（场景 `guest_order_lookup`，从查询参数 `captcha_token` 取 token）在限流之后调用 `POST https://challenges.cloudflare.com/turnstile/v0/siteverify`（`secret` + `response` + `remoteip`），`success !== true` 返回 400 `error.captcha_failed`。未开启对应场景时完全不校验，行为和以前一致；查单页每次查询后会重置验证组件并重新获取 token。
- **中国大陆网络**：Turnstile 的浏览器脚本 `api.js` 由 Cloudflare 提供，大陆网络是否可达取决于当地线路（本项目未做实测）。前台配置里的 `script_url` 留空使用官方 `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`；如果加载失败，前端会自动再尝试官方地址一次。若官方地址在你的用户那边不可用，可把 `api.js` 反代到你自己的域名后把地址填进「前端脚本地址」，前台会优先加载它。服务端 `verify_url` 由 Worker 在 Cloudflare 网络内发起请求，通常保持留空即可。
- 自测清单：① 打开卖家后台保存配置；② 匿名打开 `/checkout`，确认出现 Turnstile 组件并能拿到 token；③ 不带 `captcha_payload` 直接 `curl -X POST /api/v1/guest/orders`、不带 `captcha_token` 直接 `curl /api/v1/guest/orders` 应返回 400「人机验证未通过」；④ 挡住请求后到 Cloudflare 后台观察 Workers 请求数是否回落。
- **本地测试**：`seed.sql` 默认把验证方式设为 `none`，所以本地默认看不到验证码。本地联调时在后台「站点设置 → 人机验证」选择 `Cloudflare Turnstile`、勾选「游客下单时校验」「游客查单时校验」，填入 Cloudflare 官方测试密钥即可：Site Key `1x00000000000000000000AA`、Secret Key `1x0000000000000000000000000000000AA`（该测试密钥对任意 token 都返回通过，仅用于本地验证组件与链路，线上必须换成自己的真实密钥）。保存后打开商品 → 立即购买进入 `/checkout`，在「购买方式」下方「验证码」一栏即可看到 Turnstile 组件；打开 `/guest/orders`，在查询按钮下方同样会出现「验证码」组件（测试密钥组件会显示“仅用于测试，始终通过”）。注意前台 `localStorage` 的站点配置缓存 5 分钟，本地切换后清掉 `dj-site-config-v2` 或等缓存过期再刷新。

**减少请求的做法**

- 静态资源（`/assets/*`、`/admin/assets/*` 等已存在的文件）由 Cloudflare Static Assets 直接返回，不经过 Worker。
- `/api/v1/public/*`（config/products/categories/posts/banners 等）和 `/uploads/*`、`/sitemap.xml` 走 `caches.default` 边缘缓存并带 `Cache-Control`，命中时不再查 D1 / 读 R2；`/config` 命中缓存时按当前时间重写 `server_time`。注意：命中边缘缓存仍会进入 Worker，Worker 请求数照常计费，省的是 D1 / R2 配额和 CPU。
- 前台 `/public/config` 在浏览器 `localStorage` 缓存 5 分钟，TTL 内硬刷新不再发请求；管理员强制刷新（`loadConfig(true)`）会带 `_t` 参数绕过缓存。
- 结算页预下单只在邮箱/取单密码「具备」时触发，不再每敲一个字符就 `POST /guest/orders/preview`。
- 支付页轮询 10 秒一次，标签页不可见时暂停。

## 与旧版 Go 后端的差异

本仓库不包含原版 Go 后端与前端源码（仅保留部署 Worker 所需的代码与静态资源）；Worker 版只保留个人店所需能力：商品 / 分类 / SKU、游客下单与查单、支付（manual / epay / epusdt / paypal / perpay）、卡密自动发货与人工交付、内容页（公告 / 横幅）、站点设置、单管理员后台登录、R2 图片上传、sitemap、操作日志。用户账号、分销、钱包、会员等级、优惠券、礼品卡、上游对接、采购对账、Telegram Bot 等模块未迁移。
