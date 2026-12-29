-- seed.sql — 本地开发/演示用初始数据（幂等，可重复执行）
-- 管理员账号由首次登录时按 wrangler.jsonc 的 ADMIN_USERNAME / ADMIN_PASSWORD 自举创建。

-- ---------- 站点配置 ----------
INSERT OR IGNORE INTO settings (key, value, updated_at)
VALUES (
  'site_config',
  '{"languages":["zh-CN","zh-TW","en-US"],"currency":"CNY","storefront_template":"classic","default_theme":"light","template_mode":"card","brand":{"site_name":"ysyx店铺","site_url":"","site_icon":"","site_logo":"","site_description":{"zh-CN":"数字商品，即买即发 · 自动发货 · 7×24 小时不打烊","zh-TW":"數位商品，即買即發 · 自動發貨 · 7×24 小時不打烊","en-US":"Digital goods delivered instantly · automatic delivery around the clock"}},"contact":{"telegram":"","whatsapp":""},"seo":{"title":{"zh-CN":"ysyx店铺","zh-TW":"ysyx店铺","en-US":"ysyx店铺"},"keywords":{"zh-CN":"数字商品,游戏点卡,软件授权,自动发货,卡密","zh-TW":"數位商品,遊戲點卡,軟體授權,自動發貨,卡密","en-US":"digital goods, game cards, software licenses, instant delivery, license key"},"description":{"zh-CN":"数字商品，即买即发：游戏点卡、软件授权、会员订阅，卡密自动发货，7×24 小时不打烊。","zh-TW":"數位商品，即買即發：遊戲點卡、軟體授權、會員訂閱，卡密自動發貨，7×24 小時不打烊。","en-US":"Digital goods, delivered instantly: game cards, software licenses and memberships with automatic key delivery around the clock."}},"legal":{"terms":{"zh-CN":"本店为示例站点，商品仅供演示使用。","zh-TW":"本店為示例站點，商品僅供演示使用。","en-US":"This is a demo shop. Products are for demonstration only."},"privacy":{"zh-CN":"我们仅保存您的邮箱用于订单查询，不会用于其他用途。","zh-TW":"我們僅保存您的信箱用於訂單查詢，不會用於其他用途。","en-US":"We only store your email for order lookup and nothing else."}},"scripts":[],"footer_links":[],"nav_config":{"builtin":{"notice":true},"custom_items":[]}}',
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
);
INSERT OR IGNORE INTO settings (key, value, updated_at)
VALUES ('default_payment_channel_id', '1', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 首页横幅 ----------
INSERT OR IGNORE INTO banners (id, position, title_json, subtitle_json, image, mobile_image, link_type, link_value, open_in_new_tab, sort_order, is_active, start_at, end_at, created_at, updated_at) VALUES
  (1, 'home_hero',
   '{"zh-CN":"数字商品，即买即发","zh-TW":"數位商品，即買即發","en-US":"Digital goods, delivered instantly"}',
   '{"zh-CN":"卡密自动发货，7×24 小时不打烊","zh-TW":"卡密自動發貨，7×24 小時不打烊","en-US":"Automatic key delivery, around the clock"}',
   '/demo/hero.svg', '', 'none', '', 0, 10, 1, NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 分类 ----------
INSERT OR IGNORE INTO categories (id, parent_id, slug, name_json, icon, sort_order, is_active, created_at, updated_at) VALUES
  (1, 0, 'game-cards', '{"zh-CN":"游戏点卡","zh-TW":"遊戲點卡","en-US":"Game Cards"}', '', 70, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (2, 0, 'software-license', '{"zh-CN":"软件授权","zh-TW":"軟體授權","en-US":"Software Licenses"}', '', 60, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (3, 0, 'membership', '{"zh-CN":"会员订阅","zh-TW":"會員訂閱","en-US":"Memberships"}', '', 50, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (4, 0, 'manual-service', '{"zh-CN":"人工服务","zh-TW":"人工服務","en-US":"Manual Services"}', '', 40, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 商品 1：自动发卡（单规格，软件授权）----------
INSERT OR IGNORE INTO products (id, category_id, slug, seo_meta_json, title_json, description_json, content_json, instructions_json, price_amount, images_json, tags_json, purchase_type, min_purchase_quantity, max_purchase_quantity, stock_display_mode, fulfillment_type, manual_form_schema_json, payment_channel_ids_json, is_active, sort_order, created_at, updated_at) VALUES
  (1, 2, 'novatools-pro-license',
   '{}',
   '{"zh-CN":"NovaTools 专业版授权码","zh-TW":"NovaTools 專業版授權碼","en-US":"NovaTools Pro License Key"}',
   '{"zh-CN":"正版软件授权，支付成功后自动发放激活码，即买即用。","zh-TW":"正版軟體授權，付款成功後自動發放啟用碼，即買即用。","en-US":"Genuine software license. The activation key is issued automatically after payment."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会立即从卡密库存中取出授权码发送给您。\n- 授权码只在本订单中展示一次，请及时保存。\n- 订单查询：使用下单时填写的邮箱和取单密码在「查询订单」页面查看。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會立即從卡密庫存中取出授權碼發送給您。\n- 授權碼只在本訂單中展示一次，請及時保存。\n- 訂單查詢：使用下單時填寫的信箱和取單密碼在「查詢訂單」頁面查看。","en-US":"Product details:\n\n- After payment the system immediately sends a license key from stock.\n- The key is shown only in this order, so save it in time.\n- Order lookup: use the email and order password you entered when ordering."}',
   '{"zh-CN":"请妥善保存激活码，如有问题请联系店主。","zh-TW":"請妥善保存啟用碼，如有問題請聯繫店主。","en-US":"Please keep your license key safe and contact the shop owner if you have any questions."}',
   990, '["/demo/cover-license.svg"]', '["自动发货","软件授权"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 5, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO product_skus (id, product_id, sku_code, spec_values_json, price_amount, manual_stock_total, manual_stock_locked, manual_stock_sold, is_active, sort_order, created_at, updated_at) VALUES
  (1, 1, 'standard', '{}', 990, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO card_secret_batches (id, product_id, sku_id, batch_no, source, total_count, note, created_by, created_at, updated_at) VALUES
  (1, 1, 1, 'B-DEMO-0001', 'manual', 8, '演示卡密批次', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO card_secrets (id, product_id, sku_id, batch_id, secret, status, created_at, updated_at) VALUES
  (1, 1, 1, 1, 'DEMO-KEY-0001-AAAA-BBBB', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (2, 1, 1, 1, 'DEMO-KEY-0002-CCCC-DDDD', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (3, 1, 1, 1, 'DEMO-KEY-0003-EEEE-FFFF', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (4, 1, 1, 1, 'DEMO-KEY-0004-GGGG-HHHH', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (5, 1, 1, 1, 'DEMO-KEY-0005-IIII-JJJJ', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (6, 1, 1, 1, 'DEMO-KEY-0006-KKKK-LLLL', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (7, 1, 1, 1, 'DEMO-KEY-0007-MMMM-NNNN', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (8, 1, 1, 1, 'DEMO-KEY-0008-OOOO-PPPP', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 商品 2：人工交付（不限库存，需要填写联系方式）----------
INSERT OR IGNORE INTO products (id, category_id, slug, seo_meta_json, title_json, description_json, content_json, instructions_json, price_amount, images_json, tags_json, purchase_type, min_purchase_quantity, max_purchase_quantity, stock_display_mode, fulfillment_type, manual_form_schema_json, payment_channel_ids_json, is_active, sort_order, created_at, updated_at) VALUES
  (2, 4, 'remote-assist-service',
   '{}',
   '{"zh-CN":"人工服务 · 一对一远程协助","zh-TW":"人工服務 · 一對一遠端協助","en-US":"Manual Service · 1-on-1 Remote Assistance"}',
   '{"zh-CN":"下单后店主会主动联系您，一对一远程协助解决问题。","zh-TW":"下單後店主會主動聯絡您，一對一遠端協助解決問題。","en-US":"The shop owner contacts you after ordering and helps you remotely one-on-one."}',
   '{"zh-CN":"人工交付商品说明：\n\n1. 下单时请填写您的联系方式。\n2. 付款完成后，店主会在后台看到订单并主动联系您。\n3. 服务完成后，您可以在订单详情页查看交付结果。","zh-TW":"人工交付商品說明：\n\n1. 下單時請填寫您的聯絡方式。\n2. 付款完成後，店主會在後台看到訂單並主動聯絡您。\n3. 服務完成後，您可以在訂單詳情頁查看交付結果。","en-US":"How manual delivery works:\n\n1. Fill in your contact info when ordering.\n2. After payment the owner sees the order and contacts you.\n3. When the service is done, the result appears on the order detail page."}',
   '{"zh-CN":"如长时间未联系，请通过页面联系方式联系店主。","zh-TW":"如長時間未聯絡，請透過頁面聯絡方式聯繫店主。","en-US":"If you are not contacted in time, reach the owner via the contact info on the site."}',
   19900, '["/demo/cover-service.svg"]', '["一对一","人工服务"]', 'guest', 1, 5, 'exact', 'manual',
   '{"fields":[{"key":"contact","type":"text","required":true,"label":{"zh-CN":"联系方式","zh-TW":"聯絡方式","en-US":"Contact"},"placeholder":{"zh-CN":"微信 / QQ / 邮箱","zh-TW":"微信 / QQ / 信箱","en-US":"WeChat / QQ / Email"},"max_len":120},{"key":"remark","type":"textarea","required":false,"label":{"zh-CN":"需求说明","zh-TW":"需求說明","en-US":"Requirements"},"placeholder":{"zh-CN":"请简单描述您的需求（选填）","zh-TW":"請簡單描述您的需求（選填）","en-US":"Briefly describe what you need (optional)"},"max_len":500}]}',
   '[]', 1, 3, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO product_skus (id, product_id, sku_code, spec_values_json, price_amount, manual_stock_total, manual_stock_locked, manual_stock_sold, is_active, sort_order, created_at, updated_at) VALUES
  (2, 2, 'default', '{}', 19900, -1, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 商品 3：多规格自动发卡（月卡 / 年卡，库存展示为区间）----------
INSERT OR IGNORE INTO products (id, category_id, slug, seo_meta_json, title_json, description_json, content_json, instructions_json, price_amount, images_json, tags_json, purchase_type, min_purchase_quantity, max_purchase_quantity, stock_display_mode, fulfillment_type, manual_form_schema_json, payment_channel_ids_json, is_active, sort_order, created_at, updated_at) VALUES
  (3, 3, 'cloud-membership',
   '{}',
   '{"zh-CN":"云端会员 · 月卡 / 年卡","zh-TW":"雲端會員 · 月卡 / 年卡","en-US":"Cloud Membership · Monthly / Yearly"}',
   '{"zh-CN":"支持月卡与年卡两种规格，付款后自动发放会员激活码。","zh-TW":"支援月卡與年卡兩種規格，付款後自動發放會員啟用碼。","en-US":"Monthly and yearly plans available; the membership key is issued automatically after payment."}',
   '{"zh-CN":"商品说明：\n\n- 月卡有效期 30 天，年卡有效期 365 天。\n- 付款成功后自动发放激活码，在订单详情页查看。","zh-TW":"商品說明：\n\n- 月卡有效期 30 天，年卡有效期 365 天。\n- 付款成功後自動發放啟用碼，在訂單詳情頁查看。","en-US":"Product details:\n\n- The monthly plan lasts 30 days; the yearly plan lasts 365 days.\n- After payment the key is issued automatically and shown on the order page."}',
   '{"zh-CN":"卡密请在订单详情页查看。","zh-TW":"卡密請在訂單詳情頁查看。","en-US":"View your keys on the order detail page."}',
   2990, '["/demo/cover-membership.svg"]', '["自动发货","会员订阅"]', 'guest', 1, 10, 'range', 'auto', '{"fields":[]}', '[]', 1, 4, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO product_skus (id, product_id, sku_code, spec_values_json, price_amount, manual_stock_total, manual_stock_locked, manual_stock_sold, is_active, sort_order, created_at, updated_at) VALUES
  (3, 3, 'monthly', '{"plan":"月卡"}', 2990, 0, 0, 0, 1, 2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (4, 3, 'yearly', '{"plan":"年卡"}', 19900, 0, 0, 0, 1, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO card_secret_batches (id, product_id, sku_id, batch_no, source, total_count, note, created_by, created_at, updated_at) VALUES
  (2, 3, 3, 'B-DEMO-0002', 'manual', 7, '月卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (3, 3, 4, 'B-DEMO-0003', 'manual', 4, '年卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO card_secrets (id, product_id, sku_id, batch_id, secret, status, created_at, updated_at) VALUES
  (9, 3, 3, 2, 'DEMO-MONTHLY-0001', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (10, 3, 3, 2, 'DEMO-MONTHLY-0002', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (11, 3, 4, 3, 'DEMO-YEARLY-0001', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (12, 3, 3, 2, 'DEMO-MONTHLY-0003', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (13, 3, 3, 2, 'DEMO-MONTHLY-0004', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (14, 3, 3, 2, 'DEMO-MONTHLY-0005', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (15, 3, 3, 2, 'DEMO-MONTHLY-0006', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (16, 3, 3, 2, 'DEMO-MONTHLY-0007', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (17, 3, 4, 3, 'DEMO-YEARLY-0002', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (18, 3, 4, 3, 'DEMO-YEARLY-0003', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (19, 3, 4, 3, 'DEMO-YEARLY-0004', 'available', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 商品 10~17：游戏点卡（自动发卡，带封面图）----------
INSERT OR IGNORE INTO products (id, category_id, slug, seo_meta_json, title_json, description_json, content_json, instructions_json, price_amount, images_json, tags_json, purchase_type, min_purchase_quantity, max_purchase_quantity, stock_display_mode, fulfillment_type, manual_form_schema_json, payment_channel_ids_json, is_active, sort_order, created_at, updated_at) VALUES
  (10, 1, 'nova-realm-credits',
   '{}',
   '{"zh-CN":"Nova Realm 点券","zh-TW":"Nova Realm 點券","en-US":"Nova Realm Credits"}',
   '{"zh-CN":"Nova Realm 游戏内点券，自动发货，付款后立即到账。","zh-TW":"Nova Realm 遊戲內點券，自動發貨，付款後立即到帳。","en-US":"In-game credits for Nova Realm, delivered automatically right after payment."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   950, '["/demo/cover-nr.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 80, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (11, 1, 'pixel-quest-monthly',
   '{}',
   '{"zh-CN":"Pixel Quest 月卡","zh-TW":"Pixel Quest 月卡","en-US":"Pixel Quest Monthly Pass"}',
   '{"zh-CN":"Pixel Quest 30 天月卡，自动发货。","zh-TW":"Pixel Quest 30 天月卡，自動發貨。","en-US":"30-day Pixel Quest monthly pass, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   499, '["/demo/cover-pq.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 70, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (12, 1, 'dragon-forge-starter',
   '{}',
   '{"zh-CN":"Dragon Forge 新手礼包","zh-TW":"Dragon Forge 新手禮包","en-US":"Dragon Forge Starter Pack"}',
   '{"zh-CN":"Dragon Forge 新手礼包兑换码，自动发货。","zh-TW":"Dragon Forge 新手禮包兌換碼，自動發貨。","en-US":"Dragon Forge starter pack code, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   250, '["/demo/cover-df.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 60, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (13, 1, 'arena-x-season-pass',
   '{}',
   '{"zh-CN":"Arena X 赛季通行证","zh-TW":"Arena X 賽季通行證","en-US":"Arena X Season Pass"}',
   '{"zh-CN":"Arena X 当前赛季通行证兑换码，自动发货。","zh-TW":"Arena X 目前賽季通行證兌換碼，自動發貨。","en-US":"Arena X current season pass code, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   1200, '["/demo/cover-ax.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 50, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (14, 1, 'mythic-legends-gems',
   '{}',
   '{"zh-CN":"Mythic Legends 宝石","zh-TW":"Mythic Legends 寶石","en-US":"Mythic Legends Gems"}',
   '{"zh-CN":"Mythic Legends 游戏内宝石礼包，自动发货。","zh-TW":"Mythic Legends 遊戲內寶石禮包，自動發貨。","en-US":"In-game gem pack for Mythic Legends, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   650, '["/demo/cover-ml.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 40, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (15, 1, 'sky-racer-coin-pack',
   '{}',
   '{"zh-CN":"Sky Racer 金币包","zh-TW":"Sky Racer 金幣包","en-US":"Sky Racer Coin Pack"}',
   '{"zh-CN":"Sky Racer 金币补给包，自动发货。","zh-TW":"Sky Racer 金幣補給包，自動發貨。","en-US":"Sky Racer coin pack, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   399, '["/demo/cover-sr.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 30, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (16, 1, 'tower-tactics-vip-weekly',
   '{}',
   '{"zh-CN":"Tower Tactics VIP 周卡","zh-TW":"Tower Tactics VIP 週卡","en-US":"Tower Tactics VIP Weekly"}',
   '{"zh-CN":"Tower Tactics VIP 7 天周卡，自动发货。","zh-TW":"Tower Tactics VIP 7 天週卡，自動發貨。","en-US":"7-day Tower Tactics VIP weekly pass, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   199, '["/demo/cover-tt.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 20, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (17, 1, 'galaxy-farm-harvest-pack',
   '{}',
   '{"zh-CN":"Galaxy Farm 丰收礼包","zh-TW":"Galaxy Farm 豐收禮包","en-US":"Galaxy Farm Harvest Bundle"}',
   '{"zh-CN":"Galaxy Farm 丰收礼包兑换码，自动发货。","zh-TW":"Galaxy Farm 豐收禮包兌換碼，自動發貨。","en-US":"Galaxy Farm harvest bundle code, delivered automatically."}',
   '{"zh-CN":"商品说明：\n\n- 下单并完成支付后，系统会自动发放兑换码。\n- 请在游戏内兑换页面输入兑换码领取。\n- 兑换码只在本订单中展示一次，请及时保存。","zh-TW":"商品說明：\n\n- 下單並完成付款後，系統會自動發放兌換碼。\n- 請在遊戲內兌換頁面輸入兌換碼領取。\n- 兌換碼只在本訂單中展示一次，請及時保存。","en-US":"Product details:\n\n- After payment the system automatically issues a redemption code.\n- Enter the code on the in-game redemption page to claim it.\n- The code is shown only in this order, so save it in time."}',
   '{"zh-CN":"兑换码请妥善保存，如有问题请联系店主。","zh-TW":"兌換碼請妥善保存，如有問題請聯繫店主。","en-US":"Keep the redemption code safe and contact the shop owner if you have any questions."}',
   790, '["/demo/cover-gf.svg"]', '["游戏点卡","自动发货"]', 'guest', 1, 10, 'exact', 'auto', '{"fields":[]}', '[]', 1, 10, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO product_skus (id, product_id, sku_code, spec_values_json, price_amount, manual_stock_total, manual_stock_locked, manual_stock_sold, is_active, sort_order, created_at, updated_at) VALUES
  (10, 10, 'standard', '{}', 950, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (11, 11, 'standard', '{}', 499, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (12, 12, 'standard', '{}', 250, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (13, 13, 'standard', '{}', 1200, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (14, 14, 'standard', '{}', 650, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (15, 15, 'standard', '{}', 399, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (16, 16, 'standard', '{}', 199, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (17, 17, 'standard', '{}', 790, 0, 0, 0, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO card_secret_batches (id, product_id, sku_id, batch_no, source, total_count, note, created_by, created_at, updated_at) VALUES
  (10, 10, 10, 'B-GAME-0010', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (11, 11, 11, 'B-GAME-0011', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (12, 12, 12, 'B-GAME-0012', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (13, 13, 13, 'B-GAME-0013', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (14, 14, 14, 'B-GAME-0014', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (15, 15, 15, 'B-GAME-0015', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (16, 16, 16, 'B-GAME-0016', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (17, 17, 17, 'B-GAME-0017', 'manual', 8, '游戏点卡演示卡密', 'seed', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- 每个游戏点卡商品 8 张演示卡密（id = 商品 id * 10 + 序号，保证幂等）
WITH RECURSIVE seq(i) AS (
  SELECT 1
  UNION ALL
  SELECT i + 1 FROM seq WHERE i < 8
)
INSERT OR IGNORE INTO card_secrets (id, product_id, sku_id, batch_id, secret, status, created_at, updated_at)
SELECT s.product_id * 10 + seq.i,
       s.product_id,
       s.id,
       b.id,
       'DEMO-GAME-' || s.product_id || '-' || printf('%02d', seq.i),
       'available',
       strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
       strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
FROM product_skus s
JOIN card_secret_batches b ON b.sku_id = s.id
CROSS JOIN seq
WHERE s.id BETWEEN 10 AND 17;

-- ---------- 支付渠道 ----------
INSERT OR IGNORE INTO payment_channels (id, name, icon, provider_type, channel_type, interaction_mode, fee_rate, fixed_fee, min_amount, max_amount, hide_amount_out_range, config_json, is_active, sort_order, created_at, updated_at) VALUES
  (1, '人工收款（下单后转账给店主）', '', 'manual', 'manual', 'redirect', '0', 0, 0, 0, 0, '{"remark":"下单后请添加店主联系方式完成转账，店主确认收款后发货。"}', 1, 100, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (2, '易支付（示例，未配置）', '', 'epay', 'alipay', 'redirect', '0', 0, 0, 0, 0, '{}', 0, 80, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (3, 'USDT（EPUSDT 示例，未配置）', '', 'epusdt', 'usdt', 'redirect', '0', 0, 0, 0, 0, '{}', 0, 60, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (4, 'PayPal（示例，未配置）', '', 'paypal', 'paypal', 'redirect', '0', 0, 0, 0, 0, '{}', 0, 40, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (5, '支付宝（PerPay 经营码）', '', 'perpay', 'alipay', 'redirect', '0', 0, 0, 0, 0, '{}', 0, 90, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

-- ---------- 公告 ----------
INSERT OR IGNORE INTO post_categories (id, parent_id, slug, name_json, icon, sort_order, is_active, created_at, updated_at) VALUES
  (1, 0, 'news', '{"zh-CN":"站点动态","zh-TW":"站點動態","en-US":"News"}', '', 10, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO posts (id, category_id, slug, type, title_json, summary_json, content_json, thumbnail, is_published, published_at, sort_order, created_at, updated_at) VALUES
  (1, 1, 'demo-intro', 'notice',
   '{"zh-CN":"演示站说明","zh-TW":"演示站說明","en-US":"About this demo store"}',
   '{"zh-CN":"本站所有商品均为演示数据，请勿真实付款。","zh-TW":"本站所有商品均為演示資料，請勿真實付款。","en-US":"All products on this site are demo data; do not place real payments."}',
   '{"zh-CN":"欢迎来到 ysyx店铺 演示站！\n\n- 本站所有商品、价格和卡密均为演示数据，请勿真实付款。\n- 无需注册登录，游客可以直接下单，并使用邮箱和取单密码查询订单。\n- 自动发货商品在付款后立即发放卡密；人工交付商品由店主在后台确认后交付。","zh-TW":"歡迎來到 ysyx店铺 演示站！\n\n- 本站所有商品、價格和卡密均為演示資料，請勿真實付款。\n- 無需註冊登入，遊客可以直接下單，並使用信箱和取單密碼查詢訂單。\n- 自動發貨商品在付款後立即發放卡密；人工交付商品由店主在後台確認後交付。","en-US":"Welcome to the ysyx店铺 demo store!\n\n- All products, prices and keys here are demo data; do not place real payments.\n- No account is needed—guests can order directly and look up orders with their email and order password.\n- Auto-delivery products issue keys right after payment; manual products are delivered by the owner from the admin panel."}',
   '/demo/thumb-intro.svg', 1, '2026-12-20T08:00:00Z', 100, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (2, 1, 'new-user-gift', 'notice',
   '{"zh-CN":"新客礼包上线","zh-TW":"新客禮包上線","en-US":"New customer bundle is here"}',
   '{"zh-CN":"新客专区上线，精选数字商品限时优惠。","zh-TW":"新客專區上線，精選數位商品限時優惠。","en-US":"A new customer section is live with limited-time offers on selected digital goods."}',
   '{"zh-CN":"新客专区已上线！\n\n精选游戏点卡、软件授权和会员订阅商品限时优惠，无需注册登录，直接下单即可。\n\n活动商品数量有限，售完即止。","zh-TW":"新客專區已上線！\n\n精選遊戲點卡、軟體授權和會員訂閱商品限時優惠，無需註冊登入，直接下單即可。\n\n活動商品數量有限，售完即止。","en-US":"The new customer section is live!\n\nSelected game cards, software licenses and memberships are on sale for a limited time. No account is needed—just place an order.\n\nOffers are available while stocks last."}',
   '/demo/thumb-gift.svg', 1, '2026-12-15T08:00:00Z', 90, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (3, 1, 'delivery-faq', 'notice',
   '{"zh-CN":"发货常见问题","zh-TW":"發貨常見問題","en-US":"Delivery FAQ"}',
   '{"zh-CN":"自动发货和人工交付有什么区别？下单后多久能收到？","zh-TW":"自動發貨和人工交付有什麼區別？下單後多久能收到？","en-US":"What is the difference between auto and manual delivery? How soon will I receive my order?"}',
   '{"zh-CN":"常见问题：\n\n**自动发货**：付款成功后系统立即从卡密库存发放，可在订单详情页查看。\n\n**人工交付**：付款后店主会在后台看到订单，手动完成交付，请耐心等待或通过页面联系方式联系店主。\n\n如果长时间未收到，请使用下单邮箱和取单密码在「查询订单」页面查看订单状态。","zh-TW":"常見問題：\n\n**自動發貨**：付款成功後系統立即從卡密庫存發放，可在訂單詳情頁查看。\n\n**人工交付**：付款後店主會在後台看到訂單，手動完成交付，請耐心等待或透過頁面聯絡方式聯繫店主。\n\n如果長時間未收到，請使用下單信箱和取單密碼在「查詢訂單」頁面查看訂單狀態。","en-US":"FAQ:\n\n**Auto delivery**: right after payment the system issues the item from stock; view it on the order detail page.\n\n**Manual delivery**: after payment the owner sees the order and delivers it manually. Please wait, or reach the owner via the contact info on the site.\n\nIf it takes long, look up your order with the email and order password you used at checkout."}',
   '/demo/thumb-faq.svg', 1, '2026-12-10T08:00:00Z', 80, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  (4, 1, 'buying-guide', 'notice',
   '{"zh-CN":"新手购买指南","zh-TW":"新手購買指南","en-US":"Beginner buying guide"}',
   '{"zh-CN":"无需注册登录，三步完成购买：选商品、填邮箱、完成支付。","zh-TW":"無需註冊登入，三步完成購買：選商品、填信箱、完成付款。","en-US":"No account needed. Three steps: pick a product, enter your email, pay."}',
   '{"zh-CN":"购买指南：\n\n1. 在首页或商品中心选择商品，点击「立即购买」。\n2. 填写邮箱并设置取单密码（用于后续查询订单）。\n3. 选择支付方式完成付款，自动发货商品会立即发放卡密。\n\n付款后请保存好订单号和取单密码。","zh-TW":"購買指南：\n\n1. 在首頁或商品中心選擇商品，點擊「立即購買」。\n2. 填寫信箱並設定取單密碼（用於後續查詢訂單）。\n3. 選擇付款方式完成付款，自動發貨商品會立即發放卡密。\n\n付款後請保存好訂單號和取單密碼。","en-US":"Buying guide:\n\n1. Pick a product on the home page or in the catalog and click Buy now.\n2. Enter your email and set an order password (used to look up your orders later).\n3. Choose a payment method and pay; auto-delivery items issue their keys immediately.\n\nAfter paying, keep your order number and order password safe."}',
   '/demo/thumb-guide.svg', 1, '2026-12-05T08:00:00Z', 70, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));
