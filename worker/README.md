# ysyx-shop-worker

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

### GitHub Actions 自动部署（推荐，不需要本地 wrangler）

仓库根目录的 `.github/workflows/deploy-worker.yml` 会通过 Cloudflare API 自动创建资源、迁移数据库、部署 Worker 并同步密钥。你只需要在 Cloudflare 创建 API Token，并把 Token 和运维密钥填到 GitHub Secrets：

0. **在 Cloudflare 控制台启用 R2（必须）**：Cloudflare 控制台 → **R2 Object Storage** → 按提示开通（需要绑定付款方式，免费额度 10GB/月）。R2 无法通过 API 自动开通；未开通时 Actions 会报 `Please enable R2 through the Cloudflare Dashboard. [code: 10042]`。D1 无需提前创建，工作流会自动创建。账号还需要 workers.dev 子域名：可在 Cloudflare **Workers & Pages** 引导注册，或在 GitHub 仓库 **Settings → Secrets and variables → Actions → Variables** 添加 `WORKERS_SUBDOMAIN`（如 `ysyx-shop`）让工作流通过 API 自动注册。
1. **创建 Cloudflare API Token**：Cloudflare **My Profile → API Tokens → Create Token**，使用 `Edit Cloudflare Workers` 模板，并确认包含 `Account → Workers Scripts → Edit`、`Account → D1 → Edit`、`Account → Workers R2 Storage → Edit`、`Account → Account Settings → Read` 权限。
2. **获取 Account ID**：Cloudflare 控制台地址 `dash.cloudflare.com/<ACCOUNT_ID>/...` 或 Workers & Pages 页面右侧的 Account ID。
3. **在 GitHub 仓库添加 Secrets**（**Settings → Secrets and variables → Actions → New repository secret**）：

   | Secret 名称 | 是否必填 | 说明 |
   | --- | --- | --- |
   | `CLOUDFLARE_API_TOKEN` | 必填 | 第 1 步的 API Token |
   | `CLOUDFLARE_ACCOUNT_ID` | 必填 | 第 2 步的 Account ID |
   | `ADMIN_USERNAME` | 必填 | 后台管理员用户名 |
   | `ADMIN_PASSWORD` | 必填 | 后台管理员密码 |
   | `SESSION_SECRET` | 必填 | 会话/取单密码哈希密钥，建议 32+ 位随机串（`openssl rand -hex 32`） |
   | `TURNSTILE_SITE_KEY` | 可选 | Turnstile Site Key（公开值，可放 Secret 或 Variable） |
   | `TURNSTILE_SECRET_KEY` | 可选 | Turnstile Secret Key；也可后续在后台填写 |
   | `PERPAY_GATEWAY_URL` | 可选 | 自部署 PerPay 服务的公网 HTTPS 根地址（例如 `https://pay.example.com`，不带路径；可放 Secret 或 Variable） |
   | `PERPAY_CLIENT_ID` | 可选 | PerPay 后台创建的 API 客户端 ID（可放 Secret 或 Variable） |
   | `PERPAY_API_SECRET` | 可选 | PerPay API 客户端密钥（43 位 base64url 字符串，放 Secret） |

4. **触发部署**：推送到 `main` 或 `master` 分支（`worker/**` 或 workflow 文件有改动时自动触发），或到 GitHub **Actions → Deploy Worker → Run workflow** 手动触发；首次部署可勾选 `seed_demo_data` 导入示例数据（只勾一次）。

工作流会自动完成：校验所需 Secrets → 检查/创建 D1 数据库 `ysyx-shop` 与 R2 存储桶 `ysyx-media` → 在 CI 工作区内把真实 `database_id`、桶名写入 `wrangler.jsonc`（不提交回仓库）并移除开发默认管理员/会话密钥 → 安装依赖、typecheck、运行测试 → 应用远程 D1 迁移（可选导入 seed）→ 同步 PerPay 支付渠道配置到 D1 → `wrangler deploy` → 把 `ADMIN_USERNAME`、`ADMIN_PASSWORD`、`SESSION_SECRET`（及可选 `TURNSTILE_SITE_KEY`、`TURNSTILE_SECRET_KEY`）写入 Worker Secrets。人机验证默认已开启游客下单、游客查单、后台登录三个场景，Site Key 与 Secret Key 都配置好（GitHub Secrets 或后台设置）后自动生效；缺少任一密钥时自动按关闭处理，避免锁死登录/下单。任一前置检查或测试失败都会停止，不会部署。

PerPay 渠道同步规则：`PERPAY_GATEWAY_URL`、`PERPAY_CLIENT_ID`、`PERPAY_API_SECRET` 三项都配置时，工作流会在 D1 中创建或更新 `provider_type=perpay` 的渠道并启用（名称为「支付宝（PerPay 经营码）」，`channel_type=alipay`）；三项都留空时只保留/创建一个未启用的渠道占位，不修改你已在后台改过的 PerPay 配置；只配置了其中一部分或格式不正确时工作流会报错停止。可选的 `PERPAY_SUBJECT` 放 Repository variable。后续部署好自己的 PerPay 服务后，补全这三个 Secret 并手动 Run workflow 一次即可；然后到后台「系统设置 → 默认支付渠道」选择「支付宝（PerPay 经营码）」（不选则默认人工收款，顾客可在收银台切换）。PerPay 服务必须提供公网 HTTPS 根地址（`gateway_url`），仅本地调试可用 `http://127.0.0.1:6190`。

之后修改代码直接推送即可；修改管理员密码/会话密钥只需更新 GitHub 对应 Secret 后手动 Run workflow 一次；`migrations/` 有新增时工作流会自动应用。若使用非默认资源名/分支，请同步修改 workflow 中的 `DB_NAME`、`BUCKET_NAME` 与 `wrangler.jsonc`，以及 `on.push.branches`。

### 本地手动部署

1. 创建资源并替换 `wrangler.jsonc` 中的占位 ID：

   ```bash
   pnpm exec wrangler d1 create ysyx-shop          # 把输出的 database_id 填到 wrangler.jsonc
   pnpm exec wrangler r2 bucket create ysyx-media
   ```

2. 设置生产密钥（不要把真实密钥写进 `wrangler.jsonc`）：

   ```bash
   pnpm exec wrangler secret put ADMIN_USERNAME
   pnpm exec wrangler secret put ADMIN_PASSWORD   # 首次登录时用于自举管理员
   pnpm exec wrangler secret put SESSION_SECRET   # 游客取单密码哈希 / 会话密钥，建议 32+ 位随机串
   pnpm exec wrangler secret put TURNSTILE_SITE_KEY    # 可选：Turnstile Site Key（也可在后台上填）
   pnpm exec wrangler secret put TURNSTILE_SECRET_KEY  # 可选：Turnstile Secret Key（也可在后台上填）
   ```

   `wrangler.jsonc` 里的 `vars` 只是本地开发默认值；`secrets` 会覆盖同名 `vars`。

3. 迁移数据库并导入示例数据（可选）：

   ```bash
   pnpm run db:migrate:remote
   pnpm exec wrangler d1 execute ysyx-shop --remote --file=./seed.sql
   ```

4. 部署：

   ```bash
   pnpm run deploy
   ```

`wrangler.jsonc` 已配置 `crons: ["*/5 * * * *"]`，定时清理过期的待支付订单、超时未完成的建单、过期支付单、过期后台会话与限流记录。

## 支付渠道

后台「支付渠道」支持 `manual`（人工收款）、`epay`（易支付 v1，MD5 签名）、`epusdt`（GMPay）、`paypal`（REST v2 Orders）、`perpay`（[PerPay](https://github.com/PerPay) 自部署支付宝个人收款，原生 API + 主动查单）；`okpay` 仅保留 provider 选项，创建支付会返回失败。各渠道配置字段见后台渠道表单中的提示。

`manual` 渠道可配置买家在支付页看到的收款说明：

```json
{ "remark": "请转账到支付宝 xxx，备注订单号；联系微信 xxx", "qr_image": "/uploads/media/pay.png" }
```

`remark` 会显示在支付页；`qr_image` 可选，支持站内 `/uploads/...` 路径或 `https://` 图片地址。买家转账后，管理员在后台订单详情点「标记已付款」完成确认并发货。

`perpay` 渠道配置：

```json
{ "gateway_url": "http://127.0.0.1:6190", "client_id": "业务网站 client id", "api_secret": "业务网站 API 签名密钥" }
```

- `gateway_url` 只接受 loopback 上的 HTTP（本地）或 HTTPS；生产用 PerPay 的公网 HTTPS 根地址（不带路径、查询参数或账号密码）。
- GitHub Actions 部署可在仓库 Secrets 中配置 `PERPAY_GATEWAY_URL`、`PERPAY_CLIENT_ID`、`PERPAY_API_SECRET`（可选 Variable `PERPAY_SUBJECT`），工作流会在部署时自动创建/更新并启用该渠道；也可以直接到后台「支付渠道」手动新增或编辑 `perpay` 渠道（新增时把 `gateway_url` 从示例的 `http://127.0.0.1:6190` 改成你的 PerPay 公网 HTTPS 地址）。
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

- 默认配置：验证方式 `Cloudflare Turnstile`，默认勾选「游客下单时校验」「游客查单时校验」「后台登录时校验」。Site Key 与 Secret Key 可通过 GitHub Secrets 的 `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`（Site Key 放 Variable 也可以）提供，也可在后台设置页填写；两者都可用后验证自动生效。缺少任一密钥时会自动按关闭处理（前台不显示组件、后端不校验），避免未配置密钥时锁死登录/下单。若后台以前保存过关闭状态，需要在后台重新选择开启并保存。
- `secret_key`（或环境变量 / GitHub Secret `TURNSTILE_SECRET_KEY`）只留在服务端，`/api/v1/public/config` 不会返回它；如果已通过环境变量配置 Secret Key，后台设置页会提示可留空、无需重复填写。`site_key` 也可通过环境变量 `TURNSTILE_SITE_KEY` 提供。开启任意场景但站内和环境变量都没有 Site Key / Secret Key 时后台会拒绝保存，避免对应操作全部失败。
- 校验逻辑：`POST /api/v1/guest/orders`、`POST /api/v1/guest/orders/create-and-pay`（场景 `guest_create_order`）、`GET /api/v1/guest/orders`（场景 `guest_order_lookup`，从查询参数 `captcha_token` 取 token）与 `POST /api/v1/admin/login`（场景 `login`，从 `captcha_payload.turnstile_token` 或 `turnstile_token` 取 token）在限流之后调用 `POST https://challenges.cloudflare.com/turnstile/v0/siteverify`（`secret` + `response` + `remoteip`），`success !== true` 返回 400 `error.captcha_failed`。未开启对应场景时完全不校验，行为和以前一致；查单页与后台登录页每次提交/查询后会重置验证组件并重新获取 token（后台登录页每次加载都会读取最新验证码配置）。
- **中国大陆网络**：Turnstile 的浏览器脚本 `api.js` 由 Cloudflare 提供，大陆网络是否可达取决于当地线路（本项目未做实测）。前台配置里的 `script_url` 留空使用官方 `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`；如果加载失败，前端会自动再尝试官方地址一次。若官方地址在你的用户那边不可用，可把 `api.js` 反代到你自己的域名后把地址填进「前端脚本地址」，前台会优先加载它。服务端 `verify_url` 由 Worker 在 Cloudflare 网络内发起请求，通常保持留空即可。
- 自测清单：① 打开卖家后台保存配置；② 匿名打开 `/checkout`，确认出现 Turnstile 组件并能拿到 token；③ 不带 `captcha_payload` 直接 `curl -X POST /api/v1/guest/orders`、不带 `captcha_token` 直接 `curl /api/v1/guest/orders`、不带 `captcha_payload` 直接 `curl -X POST /api/v1/admin/login` 应返回 400「人机验证未通过」；④ 挡住请求后到 Cloudflare 后台观察 Workers 请求数是否回落。
- **本地测试**：`seed.sql` 不写入验证码配置，默认就是开启状态（三个场景已勾选），但缺少密钥时按关闭处理，所以本地默认看不到验证码。本地联调时在后台「站点设置 → 人机验证」保留默认勾选，填入 Cloudflare 官方测试密钥即可：Site Key `1x00000000000000000000AA`、Secret Key `1x0000000000000000000000000000000AA`（该测试密钥对任意 token 都返回通过，仅用于本地验证组件与链路，线上必须换成自己的真实密钥）。保存后打开商品 → 立即购买进入 `/checkout`，在「购买方式」下方「验证码」一栏即可看到 Turnstile 组件；打开 `/guest/orders`，在查询按钮下方同样会出现「验证码」组件；退出后台后打开 `/admin/` 登录页，同样会在登录按钮上方看到「人机验证」组件（测试密钥组件会显示“仅用于测试，始终通过”）。注意前台 `localStorage` 的站点配置缓存 5 分钟，本地切换后清掉 `dj-site-config-v2` 或等缓存过期再刷新。

**减少请求的做法**

- 静态资源（`/assets/*`、`/admin/assets/*` 等已存在的文件）由 Cloudflare Static Assets 直接返回，不经过 Worker。
- `/api/v1/public/*`（config/products/categories/posts/banners 等）和 `/uploads/*`、`/sitemap.xml` 走 `caches.default` 边缘缓存并带 `Cache-Control`，命中时不再查 D1 / 读 R2；`/config` 命中缓存时按当前时间重写 `server_time`。注意：命中边缘缓存仍会进入 Worker，Worker 请求数照常计费，省的是 D1 / R2 配额和 CPU。
- 前台 `/public/config` 在浏览器 `localStorage` 缓存 5 分钟，TTL 内硬刷新不再发请求；管理员强制刷新（`loadConfig(true)`）会带 `_t` 参数绕过缓存。
- 结算页预下单只在邮箱/取单密码「具备」时触发，不再每敲一个字符就 `POST /guest/orders/preview`。
- 支付页轮询 10 秒一次，标签页不可见时暂停。

## 与旧版 Go 后端的差异

本仓库不包含原版 Go 后端与前端源码（仅保留部署 Worker 所需的代码与静态资源）；Worker 版只保留个人店所需能力：商品 / 分类 / SKU、游客下单与查单、支付（manual / epay / epusdt / paypal / perpay）、卡密自动发货与人工交付、内容页（公告 / 横幅）、站点设置、单管理员后台登录、R2 图片上传、sitemap、操作日志。用户账号、分销、钱包、会员等级、优惠券、礼品卡、上游对接、采购对账、Telegram Bot 等模块未迁移。
