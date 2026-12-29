/* ysyx 极简个人店 · 管理后台（无构建依赖的原生 JS 单页应用） */
(function () {
  'use strict';

  // ------------------------------------------------------------------ i18n
  const D = {
    'app.title': ['管理后台', '管理後台', 'Admin'],
    'login.subtitle': ['登录以管理商品、订单与站点设置', '登入以管理商品、訂單與站點設定', 'Sign in to manage products, orders and site settings'],
    'login.username': ['用户名', '使用者名稱', 'Username'],
    'login.password': ['密码', '密碼', 'Password'],
    'login.submit': ['登录', '登入', 'Sign in'],
    'login.submitting': ['登录中…', '登入中…', 'Signing in…'],
    'login.failed': ['登录失败', '登入失敗', 'Sign in failed'],
    'login.loggedOut': ['已退出登录', '已登出', 'Signed out'],
    'login.captcha': ['人机验证', '人機驗證', 'Human verification'],
    'login.captchaRequired': ['请先完成人机验证', '請先完成人機驗證', 'Please complete the human verification'],
    'login.captchaFailed': ['人机验证加载失败，请刷新页面重试', '人機驗證載入失敗，請重新整理頁面後再試', 'Failed to load verification. Please refresh and try again.'],
    'common.save': ['保存', '儲存', 'Save'],
    'common.cancel': ['取消', '取消', 'Cancel'],
    'common.delete': ['删除', '刪除', 'Delete'],
    'common.edit': ['编辑', '編輯', 'Edit'],
    'common.create': ['新建', '新增', 'New'],
    'common.search': ['搜索', '搜尋', 'Search'],
    'common.reset': ['重置', '重設', 'Reset'],
    'common.actions': ['操作', '操作', 'Actions'],
    'common.loading': ['加载中…', '載入中…', 'Loading…'],
    'common.empty': ['暂无数据', '暫無資料', 'No data'],
    'common.back': ['返回', '返回', 'Back'],
    'common.saved': ['已保存', '已儲存', 'Saved'],
    'common.deleted': ['已删除', '已刪除', 'Deleted'],
    'common.error': ['操作失败', '操作失敗', 'Operation failed'],
    'common.copy': ['复制链接', '複製連結', 'Copy URL'],
    'common.copied': ['已复制', '已複製', 'Copied'],
    'common.upload': ['上传', '上傳', 'Upload'],
    'common.all': ['全部', '全部', 'All'],
    'common.enabled': ['启用', '啟用', 'Enabled'],
    'common.disabled': ['停用', '停用', 'Disabled'],
    'common.active': ['上架', '上架', 'Active'],
    'common.inactive': ['下架', '下架', 'Inactive'],
    'common.close': ['关闭', '關閉', 'Close'],
    'common.add': ['添加', '新增', 'Add'],
    'common.confirmDelete': ['确定删除吗？此操作不可恢复。', '確定刪除嗎？此操作無法復原。', 'Delete this item? This cannot be undone.'],
    'common.yes': ['确定', '確定', 'Confirm'],
    'common.no': ['否', '否', 'No'],
    'common.prev': ['上一页', '上一頁', 'Previous'],
    'common.next': ['下一页', '下一頁', 'Next'],
    'common.pageInfo': ['第 {page} / {total} 页，共 {count} 条', '第 {page} / {total} 頁，共 {count} 筆', 'Page {page} / {total}, {count} items'],
    'common.saving': ['保存中…', '儲存中…', 'Saving…'],
    'common.uploading': ['上传中…', '上傳中…', 'Uploading…'],
    'nav.group.shop': ['店铺', '商店', 'Shop'],
    'nav.dashboard': ['概览', '總覽', 'Overview'],
    'nav.orders': ['订单', '訂單', 'Orders'],
    'nav.products': ['商品', '商品', 'Products'],
    'nav.categories': ['分类', '分類', 'Categories'],
    'nav.cards': ['卡密', '卡密', 'Card Keys'],
    'nav.group.payment': ['支付', '支付', 'Payments'],
    'nav.channels': ['支付渠道', '支付管道', 'Payment Channels'],
    'nav.group.content': ['内容', '內容', 'Content'],
    'nav.posts': ['公告', '公告', 'Notices'],
    'nav.banners': ['横幅', '橫幅', 'Banners'],
    'nav.media': ['媒体库', '媒體庫', 'Media'],
    'nav.group.system': ['系统', '系統', 'System'],
    'nav.settings': ['站点设置', '站點設定', 'Site Settings'],
    'nav.security': ['账号安全', '帳號安全', 'Account'],
    'nav.audit': ['操作日志', '操作日誌', 'Audit Logs'],
    'nav.logout': ['退出登录', '登出', 'Sign out'],
    'status.pending_payment': ['待支付', '待付款', 'Pending Payment'],
    'status.paid': ['已支付', '已付款', 'Paid'],
    'status.fulfilling': ['交付中', '交付中', 'Fulfilling'],
    'status.partially_delivered': ['部分交付', '部分交付', 'Partially Delivered'],
    'status.partially_refunded': ['部分退款', '部分退款', 'Partially Refunded'],
    'status.delivered': ['已交付', '已交付', 'Delivered'],
    'status.completed': ['已完成', '已完成', 'Completed'],
    'status.canceled': ['已取消', '已取消', 'Canceled'],
    'status.expired': ['已过期', '已過期', 'Expired'],
    'status.refunded': ['已退款', '已退款', 'Refunded'],
    'status.creating': ['创建中', '建立中', 'Creating'],
    'status.failed': ['失败', '失敗', 'Failed'],
    'status.payment.pending': ['待支付', '待付款', 'Pending'],
    'status.payment.success': ['成功', '成功', 'Success'],
    'status.payment.failed': ['失败', '失敗', 'Failed'],
    'status.payment.expired': ['已过期', '已過期', 'Expired'],
    'status.card.available': ['可用', '可用', 'Available'],
    'status.card.reserved': ['已占用', '已佔用', 'Reserved'],
    'status.card.used': ['已使用', '已使用', 'Used'],
    'fulfill.auto': ['自动发卡', '自動發卡', 'Auto'],
    'fulfill.manual': ['人工交付', '人工交付', 'Manual'],
    'stockMode.exact': ['精确数量', '精確數量', 'Exact'],
    'stockMode.status': ['仅状态', '僅狀態', 'Status only'],
    'stockMode.range': ['数量区间', '數量區間', 'Range'],
    'stockMode.hidden': ['隐藏数量', '隱藏數量', 'Hidden'],
    'dash.productCount': ['商品数', '商品數', 'Products'],
    'dash.orderCount': ['订单总数', '訂單總數', 'Total Orders'],
    'dash.todayOrderCount': ['今日订单', '今日訂單', 'Today Orders'],
    'dash.todayRevenue': ['今日收入', '今日收入', 'Today Revenue'],
    'dash.pendingPayment': ['待支付订单', '待付款訂單', 'Awaiting Payment'],
    'dash.pendingDelivery': ['待人工交付', '待人工交付', 'Awaiting Delivery'],
    'dash.deliveredCount': ['已交付订单', '已交付訂單', 'Delivered Orders'],
    'dash.availableCards': ['可用卡密', '可用卡密', 'Available Keys'],
    'dash.recentOrders': ['最近订单', '最近訂單', 'Recent Orders'],
    'orders.filters': ['筛选', '篩選', 'Filters'],
    'orders.status': ['订单状态', '訂單狀態', 'Status'],
    'orders.orderNo': ['订单号', '訂單號', 'Order No.'],
    'orders.email': ['邮箱', '信箱', 'Email'],
    'orders.total': ['金额', '金額', 'Total'],
    'orders.createdAt': ['下单时间', '下單時間', 'Created'],
    'orders.view': ['查看', '檢視', 'View'],
    'orders.detail': ['订单详情', '訂單詳情', 'Order Detail'],
    'orders.items': ['商品明细', '商品明細', 'Items'],
    'orders.fulfillment': ['交付', '交付', 'Fulfillment'],
    'orders.payments': ['支付记录', '支付記錄', 'Payments'],
    'orders.markPaid': ['标记已付款', '標記已付款', 'Mark as Paid'],
    'orders.markPaidConfirm': ['确认已收到该订单款项？确认后订单将进入发货流程。', '確認已收到該訂單款項？確認後訂單將進入發貨流程。', 'Confirm that payment has been received? The order will proceed to fulfillment.'],
    'orders.markPaidLate': ['标记已付款（过期补单）', '標記已付款（過期補單）', 'Mark as Paid (late payment)'],
    'orders.syncPayment': ['查询支付状态', '查詢支付狀態', 'Re-check Payment'],
    'orders.syncPaymentHint': ['订单已过期。若买家已扫码付款，点「查询支付状态」会自动确认入账并补发货。', '訂單已過期。若買家已掃碼付款，點「查詢支付狀態」會自動確認入帳並補發貨。', 'Order expired. If the buyer has already paid, “Re-check Payment” credits it and fulfills the order automatically.'],
    'orders.syncPaymentNotFound': ['该订单暂无待确认的在线支付记录', '該訂單暫無待確認的線上支付記錄', 'No pending online payment to check for this order'],
    'orders.cancel': ['取消订单', '取消訂單', 'Cancel Order'],
    'orders.cancelConfirm': ['确认取消该订单并释放占用的库存？', '確認取消該訂單並釋放佔用的庫存？', 'Cancel this order and release reserved stock?'],
    'orders.deliver': ['交付订单', '交付訂單', 'Deliver Order'],
    'orders.deliverPayload': ['交付内容（每行一项，用户可在订单详情查看与下载）', '交付內容（每行一項，使用者可在訂單詳情檢視與下載）', 'Delivery content (one item per line; the buyer sees and can download it)'],
    'orders.deliverPlaceholder': ['例如：账号 / 激活码 / 说明……', '例如：帳號 / 啟用碼 / 說明……', 'e.g. account / license key / notes…'],
    'orders.deliverConfirm': ['确认交付该订单？', '確認交付該訂單？', 'Deliver this order?'],
    'orders.manualForm': ['用户填写的信息', '使用者填寫的資訊', 'Buyer Submission'],
    'orders.paidAt': ['支付时间', '付款時間', 'Paid At'],
    'orders.deliveredAt': ['交付时间', '交付時間', 'Delivered At'],
    'orders.expiresAt': ['支付截止', '付款截止', 'Expires At'],
    'orders.guestEmail': ['取单邮箱', '取單信箱', 'Buyer Email'],
    'orders.originalAmount': ['原价', '原價', 'Original'],
    'orders.paidAmount': ['已付金额', '已付金額', 'Paid'],
    'orders.refundedAmount': ['已退金额', '已退金額', 'Refunded'],
    'orders.paymentNo': ['支付单号', '支付單號', 'Payment No.'],
    'orders.channel': ['渠道', '管道', 'Channel'],
    'orders.payStatus': ['支付状态', '支付狀態', 'Payment Status'],
    'orders.provider': ['方式', '方式', 'Provider'],
    'orders.payload': ['交付内容', '交付內容', 'Delivered Content'],
    'orders.deliveredBy': ['交付人', '交付人', 'Delivered By'],
    'orders.sku': ['规格', '規格', 'SKU'],
    'orders.qty': ['数量', '數量', 'Qty'],
    'orders.unitPrice': ['单价', '單價', 'Unit Price'],
    'orders.subtotal': ['小计', '小計', 'Subtotal'],
    'orders.type': ['交付方式', '交付方式', 'Type'],
    'orders.fulfillStatus': ['交付状态', '交付狀態', 'Delivery Status'],
    'orders.noPayments': ['暂无支付记录', '暫無支付記錄', 'No payments yet'],
    'products.searchPlaceholder': ['搜索标题或 slug', '搜尋標題或 slug', 'Search title or slug'],
    'products.title': ['标题', '標題', 'Title'],
    'products.slug': ['别名（slug）', '別名（slug）', 'Slug'],
    'products.category': ['分类', '分類', 'Category'],
    'products.price': ['价格', '價格', 'Price'],
    'products.stock': ['可用库存', '可用庫存', 'Available Stock'],
    'products.unlimited': ['不限', '不限', 'Unlimited'],
    'products.new': ['新建商品', '新增商品', 'New Product'],
    'products.edit': ['编辑商品', '編輯商品', 'Edit Product'],
    'products.basic': ['基本信息', '基本資訊', 'Basics'],
    'products.skuSection': ['规格（SKU）与价格', '規格（SKU）與價格', 'SKUs & Pricing'],
    'products.skuHint': ['至少保留一个规格；价格单位为元。人工交付商品的库存可填 -1 表示不限。', '至少保留一個規格；價格單位為元。人工交付商品的庫存可填 -1 表示不限。', 'Keep at least one SKU. Prices are in yuan. Use -1 stock for unlimited manual delivery.'],
    'products.skuCode': ['规格编码', '規格編碼', 'SKU Code'],
    'products.specValues': ['规格值（JSON）', '規格值（JSON）', 'Spec Values (JSON)'],
    'products.manualStock': ['人工库存', '人工庫存', 'Manual Stock'],
    'products.autoStock': ['卡密可用', '卡密可用', 'Available Keys'],
    'products.sortOrder': ['排序（越大越靠前）', '排序（越大越靠前）', 'Sort Order'],
    'products.images': ['商品图片（每行一个 URL）', '商品圖片（每行一個 URL）', 'Images (one URL per line)'],
    'products.tags': ['标签（逗号分隔）', '標籤（逗號分隔）', 'Tags (comma separated)'],
    'products.fulfillType': ['交付方式', '交付方式', 'Fulfillment Type'],
    'products.stockDisplayMode': ['库存展示方式', '庫存展示方式', 'Stock Display Mode'],
    'products.minQty': ['最小购买数量', '最小購買數量', 'Min Qty'],
    'products.maxQty': ['最大购买数量（0 = 不限）', '最大購買數量（0 = 不限）', 'Max Qty (0 = unlimited)'],
    'products.channels': ['可用支付渠道（不选 = 全部可用）', '可用支付管道（不選 = 全部可用）', 'Payment Channels (none = all)'],
    'products.manualForm': ['人工表单（JSON，可选）', '人工表單（JSON，選填）', 'Manual Form Schema (JSON, optional)'],
    'products.manualFormHint': ['JSON 格式：{"fields":[{"key":"contact","type":"text","required":true,"label":{"zh-CN":"联系方式"}}]}', 'JSON 格式：{"fields":[{"key":"contact","type":"text","required":true,"label":{"zh-CN":"聯絡方式"}}]}', 'JSON format: {"fields":[{"key":"contact","type":"text","required":true,"label":{"zh-CN":"Contact"}}]}'],
    'products.desc': ['简短描述', '簡短描述', 'Short Description'],
    'products.content': ['商品详情', '商品詳情', 'Description'],
    'products.instructions': ['使用说明 / 交付后提示', '使用說明 / 交付後提示', 'Instructions'],
    'products.uploadImage': ['上传图片并插入', '上傳圖片並插入', 'Upload image & insert'],
    'products.deleteSku': ['删除', '刪除', 'Remove'],
    'products.addSku': ['添加规格', '新增規格', 'Add SKU'],
    'products.defaultSku': ['默认规格', '預設規格', 'Default'],
    'products.invalidJson': ['JSON 格式不正确：{field}', 'JSON 格式不正確：{field}', 'Invalid JSON: {field}'],
    'cat.name': ['名称', '名稱', 'Name'],
    'cat.slug': ['别名（slug）', '別名（slug）', 'Slug'],
    'cat.parent': ['上级分类', '上級分類', 'Parent'],
    'cat.icon': ['图标标识', '圖示標識', 'Icon'],
    'cat.productCount': ['商品数', '商品數', 'Products'],
    'cat.new': ['新建分类', '新增分類', 'New Category'],
    'cat.edit': ['编辑分类', '編輯分類', 'Edit Category'],
    'cat.parentNone': ['无（顶级分类）', '無（頂級分類）', 'None (top level)'],
    'cards.import': ['导入卡密', '匯入卡密', 'Import Keys'],
    'cards.product': ['商品', '商品', 'Product'],
    'cards.sku': ['规格', '規格', 'SKU'],
    'cards.secrets': ['卡密内容（每行一条）', '卡密內容（每行一筆）', 'Keys (one per line)'],
    'cards.note': ['备注（可选）', '備註（選填）', 'Note (optional)'],
    'cards.importSubmit': ['导入', '匯入', 'Import'],
    'cards.imported': ['已导入 {count} 条卡密', '已匯入 {count} 筆卡密', 'Imported {count} keys'],
    'cards.secret': ['卡密', '卡密', 'Key'],
    'cards.batch': ['批次', '批次', 'Batch'],
    'cards.status': ['状态', '狀態', 'Status'],
    'cards.list': ['卡密列表', '卡密列表', 'Key List'],
    'cards.batches': ['导入批次', '匯入批次', 'Import Batches'],
    'cards.selectProduct': ['请选择商品', '請選擇商品', 'Select a product'],
    'cards.noSku': ['该商品没有规格', '該商品沒有規格', 'This product has no SKUs'],
    'cards.batchNo': ['批次号', '批次號', 'Batch No.'],
    'cards.total': ['总数', '總數', 'Total'],
    'cards.available': ['可用', '可用', 'Available'],
    'cards.used': ['已用', '已用', 'Used'],
    'cards.importedAt': ['导入时间', '匯入時間', 'Imported At'],
    'channel.name': ['显示名称', '顯示名稱', 'Display Name'],
    'channel.provider': ['支付方式', '支付方式', 'Provider'],
    'channel.channelType': ['渠道类型', '管道類型', 'Channel Type'],
    'channel.interactionMode': ['交互方式', '互動方式', 'Interaction Mode'],
    'channel.feeRate': ['手续费率（%）', '手續費率（%）', 'Fee Rate (%)'],
    'channel.fixedFee': ['固定手续费（元）', '固定手續費（元）', 'Fixed Fee (yuan)'],
    'channel.minAmount': ['最小金额（元，0 = 不限）', '最小金額（元，0 = 不限）', 'Min Amount (yuan, 0 = none)'],
    'channel.maxAmount': ['最大金额（元，0 = 不限）', '最大金額（元，0 = 不限）', 'Max Amount (yuan, 0 = none)'],
    'channel.hideOutRange': ['超出金额范围时隐藏该渠道', '超出金額範圍時隱藏該管道', 'Hide when amount is out of range'],
    'channel.isActive': ['启用', '啟用', 'Enabled'],
    'channel.sortOrder': ['排序（越大越靠前）', '排序（越大越靠前）', 'Sort Order'],
    'channel.icon': ['图标 URL（可选）', '圖示 URL（選填）', 'Icon URL (optional)'],
    'channel.config': ['渠道配置（JSON）', '管道設定（JSON）', 'Channel Config (JSON)'],
    'channel.configHintEpay': ['必填：gateway_url、merchant_id、merchant_key；可选：sign_type（MD5）、notify_url、return_url、subject。', '必填：gateway_url、merchant_id、merchant_key；選填：sign_type（MD5）、notify_url、return_url、subject。', 'Required: gateway_url, merchant_id, merchant_key. Optional: sign_type (MD5), notify_url, return_url, subject.'],
    'channel.configHintEpusdt': ['必填：gateway_url、pid、secret_key；可选：currency（cny）、token、network、notify_url、return_url。', '必填：gateway_url、pid、secret_key；選填：currency（cny）、token、network、notify_url、return_url。', 'Required: gateway_url, pid, secret_key. Optional: currency (cny), token, network, notify_url, return_url.'],
    'channel.configHintPaypal': ['必填：client_id、client_secret；可选：base_url、target_currency、exchange_rate、return_url、cancel_url、brand_name、locale。', '必填：client_id、client_secret；選填：base_url、target_currency、exchange_rate、return_url、cancel_url、brand_name、locale。', 'Required: client_id, client_secret. Optional: base_url, target_currency, exchange_rate, return_url, cancel_url, brand_name, locale.'],
    'channel.configHintPerpay': ['必填：gateway_url（PerPay 地址，本机 http://127.0.0.1:6190，公网须 HTTPS）、client_id（业务网站的客户端 ID）、api_secret（业务网站的 API 签名密钥）；可选：subject（商品名，默认「订单 单号」）。本渠道由工作端主动查单确认，无需在 PerPay 配置回调域名。', '必填：gateway_url（PerPay 位址，本機 http://127.0.0.1:6190，公網須 HTTPS）、client_id（業務網站的用戶端 ID）、api_secret（業務網站的 API 簽章金鑰）；選填：subject（商品名，預設「訂單 單號」）。本管道由工作端主動查單確認，無需在 PerPay 設定回呼網域。', 'Required: gateway_url (PerPay URL; http://127.0.0.1:6190 locally, HTTPS in production), client_id (business site client ID), api_secret (business site API signing secret). Optional: subject (product name, defaults to "订单 <order_no>"). Confirmation is polled by the worker, so no PerPay callback domain is needed.'],
    'channel.configHintManual': ['人工收款配置（JSON）：remark 为买家在支付页看到的收款说明（如转账账号、收款人、联系方式、备注订单号等）；qr_image 为可选收款码图片地址（/uploads/... 或 https://...）。买家转账后由管理员在订单详情点「标记已付款」。', '人工收款設定（JSON）：remark 為買家在支付頁看到的收款說明（如轉帳帳號、收款人、聯絡方式、備註訂單號等）；qr_image 為選填收款碼圖片網址（/uploads/... 或 https://...）。買家轉帳後由管理員在訂單詳情點「標記已付款」。', 'Manual payment config (JSON): remark is the payment instruction shown to buyers (transfer account, payee, contact info, note the order number, etc.); qr_image is an optional payment QR image URL (/uploads/... or https://...). After the buyer transfers, mark the order as paid in admin order details.'],
    'channel.new': ['新建支付渠道', '新增支付管道', 'New Payment Channel'],
    'channel.edit': ['编辑支付渠道', '編輯支付管道', 'Edit Payment Channel'],
    'channel.typeHint': ['epay 常用 alipay / wxpay / qqpay；epusdt 填 usdt；paypal 填 paypal；perpay 填 alipay；manual 填 manual。', 'epay 常用 alipay / wxpay / qqpay；epusdt 填 usdt；paypal 填 paypal；perpay 填 alipay；manual 填 manual。', 'epay: alipay / wxpay / qqpay; epusdt: usdt; paypal: paypal; perpay: alipay; manual: manual.'],
    'channel.notifyHint': ['异步通知地址：{origin}/api/v1/payments/notify/{provider}', '非同步通知網址：{origin}/api/v1/payments/notify/{provider}', 'Notify URL: {origin}/api/v1/payments/notify/{provider}'],
    'posts.title': ['标题', '標題', 'Title'],
    'posts.type': ['类型', '類型', 'Type'],
    'posts.type.blog': ['文章', '文章', 'Blog'],
    'posts.type.notice': ['公告', '公告', 'Notice'],
    'posts.slug': ['别名（slug）', '別名（slug）', 'Slug'],
    'posts.summary': ['摘要', '摘要', 'Summary'],
    'posts.content': ['正文', '正文', 'Content'],
    'posts.thumbnail': ['缩略图 URL（可选）', '縮圖 URL（選填）', 'Thumbnail URL (optional)'],
    'posts.published': ['已发布', '已發布', 'Published'],
    'posts.publishedAt': ['发布时间', '發布時間', 'Published At'],
    'posts.category': ['文章分类', '文章分類', 'Category'],
    'posts.new': ['新建公告', '新增公告', 'New Notice'],
    'posts.edit': ['编辑公告', '編輯公告', 'Edit Notice'],
    'posts.publishedAtFmt': ['发布时间（ISO，可留空自动生成）', '發布時間（ISO，可留空自動產生）', 'Published At (ISO, optional)'],
    'posts.updatedAt': ['更新时间', '更新時間', 'Updated'],
    'banners.position': ['展示位置', '展示位置', 'Position'],
    'banners.title': ['标题', '標題', 'Title'],
    'banners.subtitle': ['副标题', '副標題', 'Subtitle'],
    'banners.image': ['图片 URL', '圖片 URL', 'Image URL'],
    'banners.mobileImage': ['移动端图片 URL（可选）', '行動端圖片 URL（選填）', 'Mobile Image URL (optional)'],
    'banners.linkType': ['链接类型', '連結類型', 'Link Type'],
    'banners.linkValue': ['链接值', '連結值', 'Link Value'],
    'banners.link.none': ['无', '無', 'None'],
    'banners.link.url': ['外部链接', '外部連結', 'URL'],
    'banners.link.product': ['商品 slug', '商品 slug', 'Product slug'],
    'banners.link.category': ['分类 slug', '分類 slug', 'Category slug'],
    'banners.link.post': ['文章 slug', '文章 slug', 'Post slug'],
    'banners.newTab': ['新窗口打开', '新視窗開啟', 'Open in new tab'],
    'banners.startAt': ['开始时间（可选）', '開始時間（選填）', 'Start At (optional)'],
    'banners.endAt': ['结束时间（可选）', '結束時間（選填）', 'End At (optional)'],
    'banners.new': ['新建横幅', '新增橫幅', 'New Banner'],
    'banners.edit': ['编辑横幅', '編輯橫幅', 'Edit Banner'],
    'banners.positionHint': ['首页横幅位置为 home_hero', '首頁橫幅位置為 home_hero', 'Home hero position is home_hero'],
    'media.upload': ['上传图片（PNG / JPG / GIF / WebP，≤ 5 MB）', '上傳圖片（PNG / JPG / GIF / WebP，≤ 5 MB）', 'Upload image (PNG / JPG / GIF / WebP, ≤ 5 MB)'],
    'media.filename': ['文件名', '檔名', 'Filename'],
    'media.size': ['大小', '大小', 'Size'],
    'media.uploaded': ['已上传', '已上傳', 'Uploaded'],
    'settings.store': ['店铺', '商店', 'Store'],
    'settings.siteName': ['站点名称', '站點名稱', 'Site Name'],
    'settings.siteUrl': ['站点地址（留空使用当前域名）', '站點網址（留空使用目前網域）', 'Site URL (empty = current origin)'],
    'settings.siteDesc': ['站点描述', '站點描述', 'Site Description'],
    'settings.currency': ['币种代码', '幣種代碼', 'Currency'],
    'settings.template': ['店面模板', '店面模板', 'Storefront Template'],
    'settings.defaultTheme': ['默认主题', '預設主題', 'Default Theme'],
    'settings.templateMode': ['首页布局', '首頁版面', 'Home Layout'],
    'settings.templateMode.card': ['卡片网格', '卡片網格', 'Card Grid'],
    'settings.templateMode.list': ['列表', '列表', 'List'],
    'settings.contact': ['联系方式', '聯絡方式', 'Contact'],
    'settings.telegram': ['Telegram 链接', 'Telegram 連結', 'Telegram URL'],
    'settings.whatsapp': ['WhatsApp 链接', 'WhatsApp 連結', 'WhatsApp URL'],
    'settings.seo': ['SEO', 'SEO', 'SEO'],
    'settings.seoTitle': ['SEO 标题', 'SEO 標題', 'SEO Title'],
    'settings.seoKeywords': ['SEO 关键词', 'SEO 關鍵字', 'SEO Keywords'],
    'settings.seoDesc': ['SEO 描述', 'SEO 描述', 'SEO Description'],
    'settings.announcement': ['首页公告弹窗', '首頁公告彈窗', 'Announcement Popup'],
    'settings.annEnabled': ['启用公告', '啟用公告', 'Enable Announcement'],
    'settings.annType': ['公告类型', '公告類型', 'Type'],
    'settings.annType.normal': ['普通', '一般', 'Normal'],
    'settings.annType.info': ['信息', '資訊', 'Info'],
    'settings.annType.warning': ['警告', '警告', 'Warning'],
    'settings.annType.success': ['成功/好消息', '成功/好消息', 'Success'],
    'settings.annTitle': ['公告标题', '公告標題', 'Title'],
    'settings.annContent': ['公告内容', '公告內容', 'Content'],
    'settings.annStart': ['开始时间（可选）', '開始時間（選填）', 'Start At (optional)'],
    'settings.annEnd': ['结束时间（可选）', '結束時間（選填）', 'End At (optional)'],
    'settings.legal': ['条款与隐私', '條款與隱私', 'Legal'],
    'settings.terms': ['服务条款', '服務條款', 'Terms of Service'],
    'settings.privacy': ['隐私政策', '隱私政策', 'Privacy Policy'],
    'settings.defaultChannel': ['默认支付渠道', '預設支付管道', 'Default Payment Channel'],
    'settings.defaultChannelNone': ['不指定', '不指定', 'None'],
    'settings.saved': ['设置已保存', '設定已儲存', 'Settings saved'],
    'settings.captcha': ['人机验证（Cloudflare Turnstile）', '人機驗證（Cloudflare Turnstile）', 'Human Verification (Cloudflare Turnstile)'],
    'settings.captchaProvider': ['验证方式', '驗證方式', 'Verification Provider'],
    'settings.captchaProvider.none': ['关闭', '關閉', 'Disabled'],
    'settings.captchaProvider.turnstile': ['Cloudflare Turnstile', 'Cloudflare Turnstile', 'Cloudflare Turnstile'],
    'settings.captchaScenes': ['启用场景', '啟用場景', 'Scenes'],
    'settings.captchaSceneGuestOrder': ['游客下单时校验', '遊客下單時校驗', 'Verify on guest order creation'],
    'settings.captchaSceneGuestOrderLookup': ['游客查单时校验', '遊客查單時校驗', 'Verify on guest order lookup'],
    'settings.captchaSceneLogin': ['后台登录时校验', '後台登入時校驗', 'Verify on admin login'],
    'settings.turnstileSiteKey': ['Turnstile Site Key', 'Turnstile Site Key', 'Turnstile Site Key'],
    'settings.turnstileSecretKey': ['Turnstile Secret Key', 'Turnstile Secret Key', 'Turnstile Secret Key'],
    'settings.turnstileScriptUrl': ['前端脚本地址（留空用官方）', '前端腳本網址（留空用官方）', 'Widget Script URL (empty = official)'],
    'settings.turnstileVerifyUrl': ['服务端校验地址（留空用官方）', '伺服器端校驗網址（留空用官方）', 'Server Verify URL (empty = official)'],
    'settings.turnstileSiteKeyEnvHint': ['已通过 GitHub Secret / 环境变量 TURNSTILE_SITE_KEY 配置，可留空', '已透過 GitHub Secret / 環境變數 TURNSTILE_SITE_KEY 設定，可留空', 'Configured via GitHub Secret / env TURNSTILE_SITE_KEY; leave blank to keep it'],
    'settings.turnstileSecretKeyEnvHint': ['已通过 GitHub Secret / 环境变量 TURNSTILE_SECRET_KEY 配置，可留空', '已透過 GitHub Secret / 環境變數 TURNSTILE_SECRET_KEY 設定，可留空', 'Configured via GitHub Secret / env TURNSTILE_SECRET_KEY; leave blank to keep it'],
    'settings.captchaHint': ['中国大陆网络若加载不了 Cloudflare 官方脚本，可把 api.js 反代到自己可访问的域名后填入脚本地址；服务端校验由 Worker 发起，通常无需修改。修改后前台最长约 1 分钟生效。', '中國大陸網路若載入不了 Cloudflare 官方腳本，可把 api.js 反向代理到自己可存取的網域後填入腳本網址；伺服器端校驗由 Worker 發起，通常無需修改。修改後前台最長約 1 分鐘生效。', 'If the official Cloudflare script is unreachable in mainland China, reverse-proxy api.js on a domain you control and put that URL in the script field. Server verification is made by the Worker and usually needs no change. Changes reach the storefront within about a minute.'],
    'security.changePassword': ['修改密码', '修改密碼', 'Change Password'],
    'security.current': ['当前密码', '目前密碼', 'Current Password'],
    'security.new': ['新密码（至少 8 位）', '新密碼（至少 8 位）', 'New Password (min 8 chars)'],
    'security.confirm': ['确认新密码', '確認新密碼', 'Confirm New Password'],
    'security.mismatch': ['两次输入的新密码不一致', '兩次輸入的新密碼不一致', 'New passwords do not match'],
    'security.tooShort': ['新密码至少 8 位', '新密碼至少 8 位', 'New password must be at least 8 characters'],
    'security.changed': ['密码已修改，请重新登录', '密碼已修改，請重新登入', 'Password changed, please sign in again'],
    'audit.time': ['时间', '時間', 'Time'],
    'audit.user': ['管理员', '管理員', 'Admin'],
    'audit.action': ['动作', '動作', 'Action'],
    'audit.target': ['对象', '對象', 'Target'],
    'audit.detail': ['详情', '詳情', 'Detail'],
    'audit.ip': ['IP', 'IP', 'IP'],
    'select.placeholder': ['请选择', '請選擇', 'Select'],
  };

  const LANGS = ['zh-CN'];
  const LANG = 'zh-CN';

  function t(key, vars) {
    const entry = D[key];
    const idx = 0;
    let s = entry ? entry[idx] : key;
    if (vars) {
      for (const k of Object.keys(vars)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    }
    return s;
  }

  // ------------------------------------------------------------------ state
  const state = {
    token: localStorage.getItem('dj_admin_token') || '',
    user: null,
    channels: null,
    apiCache: new Map(),
  };

  // ------------------------------------------------------------------ utils
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function loc(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[LANG] || obj['zh-CN'] || obj['en-US'] || Object.values(obj).find((v) => String(v || '').trim()) || '';
  }

  function fmtDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function statusBadge(status) {
    const cls = {
      pending_payment: 'orange', paid: 'blue', fulfilling: 'blue', delivered: 'green', completed: 'green',
      canceled: 'gray', expired: 'gray', refunded: 'red', partially_refunded: 'red', partially_delivered: 'blue',
      success: 'green', pending: 'orange', failed: 'red', available: 'green', reserved: 'blue', used: 'gray',
    }[status] || 'gray';
    let key = 'status.' + status;
    if (!D[key]) key = 'status.payment.' + status;
    if (!D[key]) key = 'status.card.' + status;
    const label = D[key] ? t(key) : status;
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function toast(msg, type) {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.remove(); }, 3200);
  }

  function statusOfPayment(p) { return p.status || 'pending'; }

  // ------------------------------------------------------------------ api
  function cloneData(v) {
    try { return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)); }
    catch (e) { return v; }
  }

  // 读取请求做 15 秒内存缓存，切换到已访问过的页面时无需再次等待网络往返；任何写操作后立即清空。
  async function api(path, opts) {
    opts = opts || {};
    const method = (opts.method || 'GET').toUpperCase();
    const isGet = method === 'GET';
    const cacheKey = path;
    if (isGet && !opts.noCache) {
      const hit = state.apiCache.get(cacheKey);
      if (hit && hit.expires > Date.now()) return cloneData(hit.value);
    }
    const headers = {};
    if (state.token) headers['Authorization'] = 'Bearer ' + state.token;
    let body;
    if (opts.form) body = opts.form;
    else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body); }
    let res;
    try {
      res = await fetch('/api/v1/admin' + path, { method, headers, body });
    } catch (e) {
      throw new Error(t('common.error') + ': network');
    }
    let json = null;
    try { json = await res.json(); } catch (e) { /* ignore */ }
    if (res.status === 401) {
      state.user = null; state.token = ''; state.apiCache.clear(); localStorage.removeItem('dj_admin_token');
      throw Object.assign(new Error((json && json.msg) || t('common.error')), { unauthorized: true });
    }
    if (!res.ok || !json || json.status_code !== 0) {
      throw new Error((json && json.msg) || ('HTTP ' + res.status));
    }
    if (!isGet) {
      state.apiCache.clear();
    } else if (!opts.noCache) {
      state.apiCache.set(cacheKey, { value: cloneData(json), expires: Date.now() + 15000 });
    }
    return json;
  }

  async function loadChannels(force) {
    if (!state.channels || force) {
      try { state.channels = (await api('/payment-channels')).data || []; } catch (e) { state.channels = []; }
    }
    return state.channels;
  }

  // ------------------------------------------------------------------ form helpers
  function field(label, html, hint) {
    return `<div class="field"><label>${esc(label)}</label>${html}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
  }
  function input(name, value, attrs) {
    return `<input type="text" name="${esc(name)}" value="${esc(value === null || value === undefined ? '' : value)}" ${attrs || ''}>`;
  }
  function numInput(name, value, attrs) {
    return `<input type="number" name="${esc(name)}" value="${esc(value === null || value === undefined ? '' : value)}" ${attrs || ''}>`;
  }
  function textarea(name, value, rows, attrs) {
    return `<textarea name="${esc(name)}" rows="${rows || 3}" ${attrs || ''}>${esc(value || '')}</textarea>`;
  }
  function selectField(name, options, value, attrs) {
    const opts = options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
    return `<select name="${esc(name)}" ${attrs || ''}>${opts}</select>`;
  }
  function checkbox(name, checked, label) {
    return `<label class="check"><input type="checkbox" name="${esc(name)}" ${checked ? 'checked' : ''}><span>${esc(label)}</span></label>`;
  }
  function locInputs(prefix, label, obj, opts) {
    opts = opts || {};
    const o = obj || {};
    const inner = opts.textarea
      ? textarea(`${prefix}.zh-CN`, o['zh-CN'] || '', opts.rows || 3)
      : input(`${prefix}.zh-CN`, o['zh-CN'] || '');
    return `<div class="field"><label>${esc(label)}</label><div class="grid">${inner}</div></div>`;
  }
  function readLoc(form, prefix) {
    const el = form.elements[`${prefix}.zh-CN`];
    const value = el ? el.value.trim() : '';
    return { 'zh-CN': value, 'zh-TW': value, 'en-US': value };
  }
  function val(form, name) {
    const el = form.elements[name];
    if (!el) return '';
    return el.type === 'checkbox' ? el.checked : String(el.value || '').trim();
  }
  function num(form, name, def) {
    const v = Number(val(form, name));
    return Number.isFinite(v) ? v : (def || 0);
  }
  function formMsg(form, msg, ok) {
    let box = $('.form-msg', form);
    if (!box) { box = document.createElement('div'); box.className = 'form-msg'; form.appendChild(box); }
    box.innerHTML = `<div class="badge ${ok ? 'green' : 'red'}" style="white-space:normal">${esc(msg)}</div>`;
    setTimeout(() => { if (box) box.remove(); }, 4000);
  }
  function parseJsonField(text, label) {
    const raw = String(text || '').trim();
    if (!raw) return {};
    try { return JSON.parse(raw); } catch (e) { throw new Error(t('products.invalidJson', { field: label })); }
  }

  // ------------------------------------------------------------------ modal
  function openModal(title, bodyHtml, opts) {
    opts = opts || {};
    const mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}">
      <div class="modal-head"><h3>${esc(title)}</h3><button type="button" class="btn sm" data-close>✕</button></div>
      <div class="modal-body">${bodyHtml}</div>
    </div>`;
    document.body.appendChild(mask);
    const close = () => mask.remove();
    $('[data-close]', mask).addEventListener('click', close);
    mask.addEventListener('mousedown', (e) => { if (e.target === mask) close(); });
    return { el: mask, body: $('.modal-body', mask), close };
  }

  function pagerHtml(pagination) {
    if (!pagination || pagination.total <= pagination.page_size) return '';
    return `<div class="pager">
      <button type="button" class="btn sm" data-page="${pagination.page - 1}" ${pagination.page <= 1 ? 'disabled' : ''}>${esc(t('common.prev'))}</button>
      <span>${esc(t('common.pageInfo', { page: pagination.page, total: Math.max(pagination.total_page, 1), count: pagination.total }))}</span>
      <button type="button" class="btn sm" data-page="${pagination.page + 1}" ${pagination.page >= pagination.total_page ? 'disabled' : ''}>${esc(t('common.next'))}</button>
    </div>`;
  }

  // ------------------------------------------------------------------ login
  let loginCaptcha = { enabled: false, token: '', widgetId: null };

  async function loadTurnstileScript(primaryUrl) {
    if (window.turnstile) return;
    const official = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    const urls = [];
    if (primaryUrl) urls.push(primaryUrl);
    if (urls.indexOf(official) === -1) urls.push(official);
    let lastErr = null;
    for (const src of urls) {
      try {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = src; s.async = true; s.defer = true;
          s.onload = () => resolve();
          s.onerror = () => { s.remove(); reject(new Error('turnstile script failed')); };
          document.head.appendChild(s);
        });
        if (window.turnstile) return;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('turnstile unavailable');
  }

  async function initLoginCaptcha(form) {
    const fieldEl = $('#login-captcha-field', form);
    const widgetEl = $('#login-captcha-widget', form);
    const capErrEl = $('#login-captcha-err', form);
    loginCaptcha = { enabled: false, token: '', widgetId: null };
    try {
      const res = await fetch('/api/v1/public/config?ts=' + Date.now(), { cache: 'no-store' });
      const json = await res.json();
      const captcha = (json && json.data && json.data.captcha) || {};
      const enabled = String(captcha.provider || 'none').toLowerCase() === 'turnstile' && !!(captcha.scenes && captcha.scenes.login);
      if (!enabled) { fieldEl.style.display = 'none'; return; }
      const siteKey = String((captcha.turnstile && captcha.turnstile.site_key) || '').trim();
      const scriptUrl = String((captcha.turnstile && captcha.turnstile.script_url) || '').trim();
      fieldEl.style.display = '';
      if (!siteKey) throw new Error('missing site key');
      await loadTurnstileScript(scriptUrl);
      if (!window.turnstile) throw new Error('turnstile unavailable');
      loginCaptcha.enabled = true;
      loginCaptcha.widgetId = window.turnstile.render(widgetEl, {
        sitekey: siteKey,
        callback: (token) => { loginCaptcha.token = token || ''; },
        'expired-callback': () => { loginCaptcha.token = ''; },
        'error-callback': () => { loginCaptcha.token = ''; },
      });
    } catch (e) {
      capErrEl.textContent = t('login.captchaFailed');
    }
  }

  function renderLogin() {
    document.body.innerHTML = `<div class="login-wrap"><form class="login-card" id="login-form">
      <h1>${esc(t('app.title'))}</h1>
      <p class="sub">${esc(t('login.subtitle'))}</p>
      <div class="field"><label>${esc(t('login.username'))}</label><input type="text" name="username" autocomplete="username" required autofocus></div>
      <div class="field"><label>${esc(t('login.password'))}</label><input type="password" name="password" autocomplete="current-password" required></div>
      <div class="field" id="login-captcha-field" style="display:none"><label>${esc(t('login.captcha'))}</label><div id="login-captcha-widget" style="min-height:65px"></div><div id="login-captcha-err" class="small" style="color:var(--danger)"></div></div>
      <div id="login-err" class="small" style="color:var(--danger);min-height:18px;margin-bottom:6px"></div>
      <button type="submit" class="btn primary" style="width:100%;height:40px">${esc(t('login.submit'))}</button>
    </form></div>`;
    const form = $('#login-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', form);
      const errEl = $('#login-err');
      errEl.textContent = '';
      if (loginCaptcha.enabled && !loginCaptcha.token) {
        errEl.textContent = t('login.captchaRequired');
        return;
      }
      btn.disabled = true; btn.textContent = t('login.submitting');
      const resetCaptcha = () => {
        if (loginCaptcha.enabled && loginCaptcha.widgetId !== null && window.turnstile) {
          window.turnstile.reset(loginCaptcha.widgetId);
          loginCaptcha.token = '';
        }
      };
      try {
        const body = { username: val(form, 'username'), password: val(form, 'password') };
        if (loginCaptcha.enabled && loginCaptcha.token) body.captcha_payload = { turnstile_token: loginCaptcha.token };
        const res = await api('/login', { method: 'POST', body });
        state.token = res.data.token;
        state.user = res.data.user;
        localStorage.setItem('dj_admin_token', state.token);
        location.hash = '#/dashboard';
        await route();
      } catch (err) {
        resetCaptcha();
        errEl.textContent = err.message || t('login.failed');
        btn.disabled = false; btn.textContent = t('login.submit');
      }
    });
    initLoginCaptcha(form);
  }

  // ------------------------------------------------------------------ shell
  const NAV = [
    { group: 'nav.group.shop' },
    { key: 'dashboard', path: '/dashboard', icon: '▦' },
    { key: 'orders', path: '/orders', icon: '🧾' },
    { key: 'products', path: '/products', icon: '📦' },
    { key: 'categories', path: '/categories', icon: '🗂' },
    { key: 'cards', path: '/cards', icon: '🔑' },
    { group: 'nav.group.payment' },
    { key: 'channels', path: '/channels', icon: '💳' },
    { group: 'nav.group.content' },
    { key: 'posts', path: '/posts', icon: '📝' },
    { key: 'banners', path: '/banners', icon: '🖼' },
    { key: 'media', path: '/media', icon: '📁' },
    { group: 'nav.group.system' },
    { key: 'settings', path: '/settings', icon: '⚙' },
    { key: 'security', path: '/security', icon: '🔒' },
    { key: 'audit', path: '/audit', icon: '📜' },
  ];

  function renderShell() {
    const navHtml = NAV.map((n) => {
      if (n.group) return `<div class="group">${esc(t(n.group))}</div>`;
      return `<a href="#${n.path}" data-nav="${n.key}"><span class="ico">${n.icon}</span><span class="txt">${esc(t('nav.' + n.key))}</span></a>`;
    }).join('');
    document.body.innerHTML = `<div class="app">
      <aside class="sidebar">
        <div class="brand"><span class="dot"></span><span class="txt">${esc(t('app.title'))}</span></div>
        <nav>${navHtml}</nav>
      </aside>
      <div class="main">
        <header class="topbar">
          <h1 id="page-title"></h1>
          <div class="actions">
            <span class="who" id="who"></span>
            <button type="button" class="btn sm" id="logout-btn">${esc(t('nav.logout'))}</button>
          </div>
        </header>
        <section class="content" id="view"></section>
      </div>
    </div>`;
    $('#who').textContent = state.user ? state.user.username : '';
    $('#logout-btn').addEventListener('click', async () => {
      try { await api('/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
      state.user = null; state.token = ''; localStorage.removeItem('dj_admin_token');
      toast(t('login.loggedOut'));
      renderLogin();
    });
  }

  function setActiveNav(key) {
    $$('.sidebar nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('data-nav') === key));
    $('#page-title').textContent = t('nav.' + key);
  }

  // ------------------------------------------------------------------ router
  let routeSeq = 0;
  async function route() {
    if (!state.user) {
      if (!state.token) { renderLogin(); return; }
      try {
        const res = await api('/me');
        state.user = res.data;
      } catch (e) {
        if (e.unauthorized) { renderLogin(); return; }
        renderLogin(); return;
      }
    }
    if (!$('#view')) renderShell();
    const raw = location.hash.replace(/^#/, '') || '/dashboard';
    const parts = raw.split('?')[0].split('/').filter(Boolean);
    const view = $('#view');
    const seq = ++routeSeq;
    view.innerHTML = `<div class="empty"><span class="spinner"></span>${esc(t('common.loading'))}</div>`;
    // 每次路由写入独立的容器，只有最后一次导航的结果才替换到页面，避免快速切换时旧请求覆盖新页面。
    const pageRoot = document.createElement('div');
    try {
      const page = parts[0] || 'dashboard';
      if (page === 'dashboard') { setActiveNav('dashboard'); await pageDashboard(pageRoot); }
      else if (page === 'orders' && parts[1]) { setActiveNav('orders'); await pageOrderDetail(pageRoot, Number(parts[1])); }
      else if (page === 'orders') { setActiveNav('orders'); await pageOrders(pageRoot); }
      else if (page === 'products' && parts[1] === 'new') { setActiveNav('products'); await pageProductForm(pageRoot, 0); }
      else if (page === 'products' && parts[1]) { setActiveNav('products'); await pageProductForm(pageRoot, Number(parts[1])); }
      else if (page === 'products') { setActiveNav('products'); await pageProducts(pageRoot); }
      else if (page === 'categories') { setActiveNav('categories'); await pageCategories(pageRoot); }
      else if (page === 'cards') { setActiveNav('cards'); await pageCards(pageRoot); }
      else if (page === 'channels') { setActiveNav('channels'); await pageChannels(pageRoot); }
      else if (page === 'posts' && parts[1] === 'new') { setActiveNav('posts'); await pagePostForm(pageRoot, 0); }
      else if (page === 'posts' && parts[1]) { setActiveNav('posts'); await pagePostForm(pageRoot, Number(parts[1])); }
      else if (page === 'posts') { setActiveNav('posts'); await pagePosts(pageRoot); }
      else if (page === 'banners') { setActiveNav('banners'); await pageBanners(pageRoot); }
      else if (page === 'media') { setActiveNav('media'); await pageMedia(pageRoot); }
      else if (page === 'settings') { setActiveNav('settings'); await pageSettings(pageRoot); }
      else if (page === 'security') { setActiveNav('security'); await pageSecurity(pageRoot); }
      else if (page === 'audit') { setActiveNav('audit'); await pageAudit(pageRoot); }
      else { setActiveNav('dashboard'); await pageDashboard(pageRoot); }
      if (seq !== routeSeq) return;
      view.replaceChildren(pageRoot);
      window.scrollTo(0, 0);
    } catch (err) {
      if (seq !== routeSeq) return;
      if (err && err.unauthorized) { renderLogin(); return; }
      view.innerHTML = `<div class="card"><div class="badge red">${esc(err.message || t('common.error'))}</div></div>`;
    }
  }

  // ------------------------------------------------------------------ dashboard
  async function pageDashboard(view) {
    const s = (await api('/stats')).data;
    const cards = [
      ['dash.productCount', s.product_count, false],
      ['dash.orderCount', s.order_count, false],
      ['dash.todayOrderCount', s.today_order_count, false],
      ['dash.todayRevenue', s.today_revenue, true],
      ['dash.pendingPayment', s.pending_payment_count, s.pending_payment_count > 0],
      ['dash.pendingDelivery', s.pending_delivery_count, s.pending_delivery_count > 0],
      ['dash.deliveredCount', s.delivered_count, false],
      ['dash.availableCards', s.available_card_count, false],
    ].map(([k, v, hl]) => `<div class="stat ${hl ? 'hl' : ''}"><div class="label">${esc(t(k))}</div><div class="value">${esc(v)}</div></div>`).join('');
    const rows = (s.recent_orders || []).map((o) => `<tr>
      <td class="mono"><a href="#/orders/${o.id}">${esc(o.order_no)}</a></td>
      <td>${esc(o.guest_email)}</td>
      <td>${statusBadge(o.status)}</td>
      <td class="nowrap">${esc(o.total_amount)} ${esc(o.currency)}</td>
      <td class="nowrap">${esc(fmtDate(o.created_at))}</td>
    </tr>`).join('');
    view.innerHTML = `<div class="grid cols-4" style="margin-bottom:16px">${cards}</div>
      <div class="card"><h2>${esc(t('dash.recentOrders'))}</h2>
        <div class="table-wrap"><table class="data"><thead><tr>
          <th>${esc(t('orders.orderNo'))}</th><th>${esc(t('orders.email'))}</th><th>${esc(t('orders.status'))}</th><th>${esc(t('orders.total'))}</th><th>${esc(t('orders.createdAt'))}</th>
        </tr></thead><tbody>${rows || `<tr><td colspan="5" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
      </div>`;
  }

  // ------------------------------------------------------------------ orders
  const ORDER_STATUSES = ['pending_payment', 'paid', 'fulfilling', 'partially_delivered', 'delivered', 'completed', 'canceled', 'expired', 'refunded'];

  async function pageOrders(view) {
    const q = state.ordersQuery || { page: 1, status: '', order_no: '', email: '' };
    const params = new URLSearchParams({ page: String(q.page), page_size: '20' });
    if (q.status) params.set('status', q.status);
    if (q.order_no) params.set('order_no', q.order_no);
    if (q.email) params.set('email', q.email);
    const res = await api('/orders?' + params.toString());
    const rows = (res.data || []).map((o) => `<tr>
      <td class="mono"><a href="#/orders/${o.id}">${esc(o.order_no)}</a></td>
      <td>${esc(o.guest_email)}</td>
      <td>${statusBadge(o.status)}</td>
      <td class="nowrap">${esc(o.total_amount)} ${esc(o.currency)}</td>
      <td class="nowrap">${esc(fmtDate(o.created_at))}</td>
      <td class="nowrap">${esc(fmtDate(o.paid_at))}</td>
      <td class="nowrap"><a class="btn sm" href="#/orders/${o.id}">${esc(t('orders.view'))}</a></td>
    </tr>`).join('');
    const statusOpts = [{ value: '', label: t('common.all') }].concat(ORDER_STATUSES.map((s) => ({ value: s, label: t('status.' + s) })));
    view.innerHTML = `<div class="card">
      <form class="toolbar" id="orders-filter">
        ${selectField('status', statusOpts, q.status)}
        <input type="text" name="order_no" value="${esc(q.order_no)}" placeholder="${esc(t('orders.orderNo'))}">
        <input type="text" name="email" value="${esc(q.email)}" placeholder="${esc(t('orders.email'))}">
        <button class="btn primary" type="submit">${esc(t('common.search'))}</button>
        <button class="btn" type="button" id="orders-reset">${esc(t('common.reset'))}</button>
      </form>
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>${esc(t('orders.orderNo'))}</th><th>${esc(t('orders.email'))}</th><th>${esc(t('orders.status'))}</th><th>${esc(t('orders.total'))}</th><th>${esc(t('orders.createdAt'))}</th><th>${esc(t('orders.paidAt'))}</th><th>${esc(t('common.actions'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
      ${pagerHtml(res.pagination)}
    </div>`;
    const form = $('#orders-filter', view);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      state.ordersQuery = { page: 1, status: val(form, 'status'), order_no: val(form, 'order_no'), email: val(form, 'email') };
      pageOrders(view);
    });
    $('#orders-reset', view).addEventListener('click', () => { state.ordersQuery = null; pageOrders(view); });
    bindPager(view, (p) => { state.ordersQuery = Object.assign({}, q, { page: p }); pageOrders(view); });
  }

  function bindPager(view, cb) {
    $$('[data-page]', view).forEach((btn) => btn.addEventListener('click', () => {
      const p = Number(btn.getAttribute('data-page'));
      if (p > 0) cb(p);
    }));
  }

  function renderItemRow(item) {
    const title = loc(item.title) || ('#' + item.product_id);
    const sku = item.sku_snapshot || {};
    const specText = sku.spec_values && Object.keys(sku.spec_values).length ? Object.values(sku.spec_values).join(' / ') : '';
    let submissionHtml = '';
    const sub = item.manual_form_submission || {};
    const keys = Object.keys(sub).filter((k) => sub[k] !== null && sub[k] !== undefined && sub[k] !== '');
    if (keys.length > 0) {
      const fieldLabels = {};
      const schema = item.manual_form_schema_snapshot || {};
      (Array.isArray(schema.fields) ? schema.fields : []).forEach((f) => { fieldLabels[f.key] = f.label || f.key; });
      submissionHtml = `<div class="small muted" style="margin-top:4px">${esc(t('orders.manualForm'))}</div><div class="kv small">${keys.map((k) => `<span class="k">${esc(loc(fieldLabels[k]) || k)}</span><span class="break">${esc(Array.isArray(sub[k]) ? sub[k].join(', ') : sub[k])}</span>`).join('')}</div>`;
    }
    return `<tr>
      <td><div>${esc(title)}</div><div class="small muted">${esc(sku.sku_code || '')}${specText ? ' · ' + esc(specText) : ''}</div>${submissionHtml}</td>
      <td>${esc(t('fulfill.' + (item.fulfillment_type === 'auto' ? 'auto' : 'manual')))}</td>
      <td class="nowrap">${esc(item.unit_price)}</td>
      <td class="nowrap">× ${esc(item.quantity)}</td>
      <td class="nowrap">${esc(item.total_price)}</td>
    </tr>`;
  }

  async function pageOrderDetail(view, id) {
    let order = (await api('/orders/' + id)).data;
    const render = () => {
      const f = order.fulfillment;
      const itemsHtml = (order.items || []).map(renderItemRow).join('');
      const payments = order.payments || [];
      const payRows = payments.map((p) => `<tr>
        <td class="mono">${esc(p.payment_no || '')}</td>
        <td>${esc(p.channel_name || p.provider_type || '')}</td>
        <td>${esc(p.provider_type || '')} / ${esc(p.channel_type || '')}</td>
        <td class="nowrap">${esc(p.amount)} ${esc(p.currency || '')}</td>
        <td>${statusBadge(statusOfPayment(p))}</td>
        <td class="nowrap">${esc(fmtDate(p.created_at))}</td>
        <td class="nowrap">${esc(fmtDate(p.paid_at))}</td>
      </tr>`).join('');
      const canMarkPaid = order.status === 'pending_payment';
      // 已过期订单：买家可能过期后才扫码付款，提供「查询支付状态」与「过期补单」。
      const latePaidCandidate = order.status === 'expired';
      const canDeliver = ['paid', 'fulfilling', 'partially_delivered'].includes(order.status);
      let actionHtml = '';
      if (canMarkPaid) {
        actionHtml = `<div class="card"><h2>${esc(t('common.actions'))}</h2>
          <div class="btn-row"><button type="button" class="btn primary" id="act-mark-paid">${esc(t('orders.markPaid'))}</button>
          <button type="button" class="btn danger" id="act-cancel">${esc(t('orders.cancel'))}</button></div></div>`;
      } else if (latePaidCandidate) {
        actionHtml = `<div class="card"><h2>${esc(t('common.actions'))}</h2>
          <p class="small muted" style="margin-top:0">${esc(t('orders.syncPaymentHint'))}</p>
          <div class="btn-row"><button type="button" class="btn primary" id="act-sync-payment">${esc(t('orders.syncPayment'))}</button>
          <button type="button" class="btn" id="act-mark-paid">${esc(t('orders.markPaidLate'))}</button></div></div>`;
      } else if (canDeliver) {
        actionHtml = `<div class="card"><h2>${esc(t('orders.deliver'))}</h2>
          <div class="field"><label>${esc(t('orders.deliverPayload'))}</label><textarea id="deliver-payload" rows="6" placeholder="${esc(t('orders.deliverPlaceholder'))}"></textarea></div>
          <div class="btn-row"><button type="button" class="btn primary" id="act-deliver">${esc(t('orders.deliver'))}</button></div></div>`;
      }
      view.innerHTML = `<div class="flex-between" style="margin-bottom:12px">
          <a class="btn" href="#/orders">← ${esc(t('common.back'))}</a>
          <div>${statusBadge(order.status)}</div>
        </div>
        <div class="card"><h2>${esc(t('orders.detail'))} · <span class="mono">${esc(order.order_no)}</span></h2>
          <div class="kv">
            <span class="k">${esc(t('orders.guestEmail'))}</span><span>${esc(order.guest_email)}</span>
            <span class="k">${esc(t('orders.status'))}</span><span>${statusBadge(order.status)}</span>
            <span class="k">${esc(t('orders.total'))}</span><span>${esc(order.total_amount)} ${esc(order.currency)}（${esc(t('orders.originalAmount'))} ${esc(order.original_amount)}，${esc(t('orders.paidAmount'))} ${esc(order.paid_amount)}）</span>
            <span class="k">${esc(t('orders.createdAt'))}</span><span>${esc(fmtDate(order.created_at))}</span>
            <span class="k">${esc(t('orders.paidAt'))}</span><span>${esc(fmtDate(order.paid_at))}</span>
            <span class="k">${esc(t('orders.deliveredAt'))}</span><span>${esc(fmtDate(order.delivered_at))}</span>
            <span class="k">${esc(t('orders.expiresAt'))}</span><span>${esc(fmtDate(order.expires_at))}</span>
          </div>
        </div>
        <div class="card"><h2>${esc(t('orders.items'))}</h2>
          <div class="table-wrap"><table class="data"><thead><tr>
            <th>${esc(t('products.title'))}</th><th>${esc(t('orders.type'))}</th><th>${esc(t('orders.unitPrice'))}</th><th>${esc(t('orders.qty'))}</th><th>${esc(t('orders.subtotal'))}</th>
          </tr></thead><tbody>${itemsHtml || `<tr><td colspan="5" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
        </div>
        <div class="card"><h2>${esc(t('orders.fulfillment'))}</h2>
          ${f ? `<div class="kv">
            <span class="k">${esc(t('orders.fulfillStatus'))}</span><span>${statusBadge(f.status === 'delivered' ? 'delivered' : 'pending')}</span>
            <span class="k">${esc(t('orders.type'))}</span><span>${esc(t('fulfill.' + (f.type === 'auto' ? 'auto' : 'manual')))}</span>
            <span class="k">${esc(t('orders.deliveredBy'))}</span><span>${esc(f.delivered_by || '-')}</span>
            <span class="k">${esc(t('orders.deliveredAt'))}</span><span>${esc(fmtDate(f.delivered_at))}</span>
          </div>${f.payload ? `<div class="small muted" style="margin-top:8px">${esc(t('orders.payload'))}</div><pre class="payload">${esc(f.payload)}</pre>` : ''}` : `<div class="empty">${esc(t('common.empty'))}</div>`}
        </div>
        <div class="card"><h2>${esc(t('orders.payments'))}</h2>
          <div class="table-wrap"><table class="data"><thead><tr>
            <th>${esc(t('orders.paymentNo'))}</th><th>${esc(t('orders.channel'))}</th><th>${esc(t('orders.provider'))}</th><th>${esc(t('orders.total'))}</th><th>${esc(t('orders.payStatus'))}</th><th>${esc(t('orders.createdAt'))}</th><th>${esc(t('orders.paidAt'))}</th>
          </tr></thead><tbody>${payRows || `<tr><td colspan="7" class="empty">${esc(t('orders.noPayments'))}</td></tr>`}</tbody></table></div>
        </div>
        ${actionHtml}`;
      const markBtn = $('#act-mark-paid', view);
      if (markBtn) markBtn.addEventListener('click', async () => {
        if (!confirm(t('orders.markPaidConfirm'))) return;
        markBtn.disabled = true;
        try { order = (await api(`/orders/${id}/mark-paid`, { method: 'POST', body: {} })).data; toast(t('common.saved'), 'ok'); render(); }
        catch (err) { toast(err.message || t('common.error'), 'err'); markBtn.disabled = false; }
      });
      const syncBtn = $('#act-sync-payment', view);
      if (syncBtn) syncBtn.addEventListener('click', async () => {
        syncBtn.disabled = true;
        try {
          const before = order.status;
          order = (await api(`/orders/${id}/sync-payment`, { method: 'POST', body: {} })).data;
          if (order.status === before) toast(t('orders.syncPaymentNotFound'), 'err');
          else toast(t('common.saved'), 'ok');
          render();
        } catch (err) { toast(err.message || t('common.error'), 'err'); syncBtn.disabled = false; }
      });
      const cancelBtn = $('#act-cancel', view);
      if (cancelBtn) cancelBtn.addEventListener('click', async () => {
        if (!confirm(t('orders.cancelConfirm'))) return;
        cancelBtn.disabled = true;
        try { order = (await api(`/orders/${id}/cancel`, { method: 'POST', body: {} })).data; toast(t('common.saved'), 'ok'); render(); }
        catch (err) { toast(err.message || t('common.error'), 'err'); cancelBtn.disabled = false; }
      });
      const deliverBtn = $('#act-deliver', view);
      if (deliverBtn) deliverBtn.addEventListener('click', async () => {
        const payload = ($('#deliver-payload', view).value || '').trim();
        if (!payload) { toast(t('orders.deliverPlaceholder'), 'err'); return; }
        if (!confirm(t('orders.deliverConfirm'))) return;
        deliverBtn.disabled = true;
        try { order = (await api(`/orders/${id}/deliver`, { method: 'POST', body: { payload } })).data; toast(t('common.saved'), 'ok'); render(); }
        catch (err) { toast(err.message || t('common.error'), 'err'); deliverBtn.disabled = false; }
      });
    };
    render();
  }

  // ------------------------------------------------------------------ categories
  async function pageCategories(view) {
    const cats = (await api('/categories')).data || [];
    const rows = cats.map((c) => `<tr>
      <td><strong>${esc(loc(c.name))}</strong></td>
      <td class="mono">${esc(c.slug)}</td>
      <td class="nowrap">${esc(c.parent_id || '-')}</td>
      <td class="nowrap">${esc(c.product_count)}</td>
      <td class="nowrap">${esc(c.sort_order)}</td>
      <td>${c.is_active ? `<span class="badge green">${esc(t('common.enabled'))}</span>` : `<span class="badge gray">${esc(t('common.disabled'))}</span>`}</td>
      <td class="nowrap"><button class="btn sm" data-edit="${c.id}">${esc(t('common.edit'))}</button>
        <button class="btn sm danger" data-del="${c.id}">${esc(t('common.delete'))}</button></td>
    </tr>`).join('');
    view.innerHTML = `<div class="card">
      <div class="flex-between" style="margin-bottom:12px"><h2 style="margin:0">${esc(t('nav.categories'))}</h2>
        <button class="btn primary" id="cat-new">+ ${esc(t('cat.new'))}</button></div>
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>${esc(t('cat.name'))}</th><th>${esc(t('cat.slug'))}</th><th>${esc(t('cat.parent'))}</th><th>${esc(t('cat.productCount'))}</th><th>${esc(t('products.sortOrder'))}</th><th>${esc(t('common.enabled'))}</th><th>${esc(t('common.actions'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
    </div>`;
    const openForm = (cat) => {
      cat = cat || { parent_id: 0, slug: '', name: {}, icon: '', sort_order: 0, is_active: true };
      const parentOpts = [{ value: '0', label: t('cat.parentNone') }].concat(cats.filter((c) => !cat.id || c.id !== cat.id).map((c) => ({ value: String(c.id), label: loc(c.name) + ' (' + c.slug + ')' })));
      const m = openModal(cat.id ? t('cat.edit') : t('cat.new'), `<form id="cat-form">
        ${locInputs('name', t('cat.name'), cat.name)}
        <div class="grid cols-2">
          ${field(t('cat.slug'), input('slug', cat.slug))}
          ${field(t('cat.parent'), selectField('parent_id', parentOpts, cat.parent_id || 0))}
        </div>
        <div class="grid cols-2">
          ${field(t('cat.icon'), input('icon', cat.icon || ''))}
          ${field(t('products.sortOrder'), numInput('sort_order', cat.sort_order || 0))}
        </div>
        <div class="field">${checkbox('is_active', cat.is_active !== false, t('common.enabled'))}</div>
        <div class="modal-foot"><button type="button" class="btn" data-close2>${esc(t('common.cancel'))}</button><button type="submit" class="btn primary">${esc(t('common.save'))}</button></div>
      </form>`, {});
      $('[data-close2]', m.el).addEventListener('click', m.close);
      $('#cat-form', m.el).addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const body = {
          name: readLoc(form, 'name'), slug: val(form, 'slug'), parent_id: num(form, 'parent_id'), icon: val(form, 'icon'),
          sort_order: num(form, 'sort_order'), is_active: val(form, 'is_active'),
        };
        try {
          if (cat.id) await api('/categories/' + cat.id, { method: 'PUT', body });
          else await api('/categories', { method: 'POST', body });
          m.close(); toast(t('common.saved'), 'ok'); pageCategories(view);
        } catch (err) { formMsg(form, err.message || t('common.error')); }
      });
    };
    $('#cat-new', view).addEventListener('click', () => openForm(null));
    $$('[data-edit]', view).forEach((b) => b.addEventListener('click', () => openForm(cats.find((c) => c.id === Number(b.getAttribute('data-edit'))))));
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/categories/' + b.getAttribute('data-del'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pageCategories(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
  }

  // ------------------------------------------------------------------ products
  async function pageProducts(view) {
    const q = state.productsQuery || { page: 1, search: '', category_id: '', is_active: '' };
    const cats = (await api('/categories')).data || [];
    const params = new URLSearchParams({ page: String(q.page), page_size: '20' });
    if (q.search) params.set('search', q.search);
    if (q.category_id) params.set('category_id', q.category_id);
    if (q.is_active !== '') params.set('is_active', q.is_active);
    const res = await api('/products?' + params.toString());
    const rows = (res.data || []).map((p) => {
      let stockText = '-';
      if (p.fulfillment_type === 'auto') stockText = String((p.skus || []).reduce((sum, s) => sum + Number(s.auto_stock_available || 0), 0));
      else {
        const unlimited = (p.skus || []).some((s) => Number(s.manual_stock_total) === -1);
        stockText = unlimited ? t('products.unlimited') : String((p.skus || []).reduce((sum, s) => sum + Math.max(0, Number(s.manual_stock_total) - Number(s.manual_stock_locked || 0) - Number(s.manual_stock_sold || 0)), 0));
      }
      return `<tr>
        <td><div><strong>${esc(loc(p.title))}</strong></div><div class="small muted mono">${esc(p.slug)}</div></td>
        <td>${esc(p.category ? loc(p.category.name) : '-')}</td>
        <td class="nowrap">${esc(p.price_amount)}</td>
        <td>${esc(t('fulfill.' + (p.fulfillment_type === 'auto' ? 'auto' : 'manual')))}</td>
        <td class="nowrap">${esc(stockText)}</td>
        <td class="nowrap">${esc(p.sort_order)}</td>
        <td>${p.is_active ? `<span class="badge green">${esc(t('common.active'))}</span>` : `<span class="badge gray">${esc(t('common.inactive'))}</span>`}</td>
        <td class="nowrap">
          <a class="btn sm" href="#/products/${p.id}">${esc(t('common.edit'))}</a>
          <button class="btn sm" data-toggle="${p.id}" data-active="${p.is_active ? 1 : 0}">${esc(p.is_active ? t('common.inactive') : t('common.active'))}</button>
          <button class="btn sm danger" data-del="${p.id}">${esc(t('common.delete'))}</button>
        </td>
      </tr>`;
    }).join('');
    const catOpts = [{ value: '', label: t('common.all') }].concat(cats.map((c) => ({ value: String(c.id), label: loc(c.name) })));
    view.innerHTML = `<div class="card">
      <form class="toolbar" id="products-filter">
        ${input('search', q.search, `placeholder="${esc(t('products.searchPlaceholder'))}"`)}
        ${selectField('category_id', catOpts, q.category_id)}
        ${selectField('is_active', [{ value: '', label: t('common.all') }, { value: '1', label: t('common.active') }, { value: '0', label: t('common.inactive') }], q.is_active)}
        <button class="btn primary" type="submit">${esc(t('common.search'))}</button>
        <span style="flex:1"></span>
        <a class="btn primary" href="#/products/new">+ ${esc(t('products.new'))}</a>
      </form>
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>${esc(t('products.title'))}</th><th>${esc(t('products.category'))}</th><th>${esc(t('products.price'))}</th><th>${esc(t('products.fulfillType'))}</th><th>${esc(t('products.stock'))}</th><th>${esc(t('products.sortOrder'))}</th><th>${esc(t('common.enabled'))}</th><th>${esc(t('common.actions'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="8" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
      ${pagerHtml(res.pagination)}
    </div>`;
    const form = $('#products-filter', view);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      state.productsQuery = { page: 1, search: val(form, 'search'), category_id: val(form, 'category_id'), is_active: val(form, 'is_active') };
      pageProducts(view);
    });
    bindPager(view, (p) => { state.productsQuery = Object.assign({}, q, { page: p }); pageProducts(view); });
    $$('[data-toggle]', view).forEach((b) => b.addEventListener('click', async () => {
      try { await api('/products/' + b.getAttribute('data-toggle'), { method: 'PATCH', body: { is_active: b.getAttribute('data-active') === '1' ? 0 : 1 } }); pageProducts(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/products/' + b.getAttribute('data-del'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pageProducts(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
  }

  function skuRowHtml(s, idx) {
    const spec = s && s.spec_values && Object.keys(s.spec_values || {}).length ? JSON.stringify(s.spec_values) : (s && s.spec_values_json ? s.spec_values_json : '{}');
    return `<div class="sku-row" data-sku>
      <input type="hidden" data-f="id" value="${esc(s && s.id ? s.id : '')}">
      <input type="text" data-f="sku_code" value="${esc(s ? s.sku_code : '')}" placeholder="${esc(t('products.skuCode'))}">
      <input type="text" data-f="spec_values" value="${esc(spec === '{}' ? '' : spec)}" placeholder='{"plan":"月卡"}'>
      <input type="text" data-f="price_amount" value="${esc(s ? s.price_amount : '')}" placeholder="9.90">
      <input type="number" data-f="manual_stock_total" value="${esc(s ? s.manual_stock_total : 0)}">
      <input type="number" data-f="sort_order" value="${esc(s ? (s.sort_order || 0) : idx)}">
      <button type="button" class="btn sm danger" data-remove-sku>✕</button>
    </div>`;
  }

  async function pageProductForm(view, id) {
    const [cats, channels, product] = await Promise.all([
      api('/categories').then((r) => r.data || []),
      loadChannels(true),
      id > 0 ? api('/products/' + id).then((r) => r.data) : Promise.resolve(null),
    ]);
    const p = product || {
      category_id: cats[0] ? cats[0].id : 0, slug: '', title: {}, description: {}, content: {}, instructions: {},
      images: [], tags: [], min_purchase_quantity: 1, max_purchase_quantity: 0, stock_display_mode: 'exact',
      fulfillment_type: 'manual', manual_form_schema: { fields: [] }, payment_channel_ids: [], is_active: true, sort_order: 0,
      skus: [{ sku_code: 'default', spec_values: {}, price_amount: '9.90', manual_stock_total: 0, is_active: true, sort_order: 0 }],
    };
    const catOpts = [{ value: '0', label: '-' }].concat(cats.map((c) => ({ value: String(c.id), label: loc(c.name) })));
    const selectedChannels = new Set((p.payment_channel_ids || []).map(Number));
    const channelChecks = (channels || []).map((ch) => `<label class="check"><input type="checkbox" name="channel" value="${ch.id}" ${selectedChannels.has(Number(ch.id)) ? 'checked' : ''}><span>${esc(ch.name)} ${!ch.is_active ? '(' + esc(t('common.disabled')) + ')' : ''}</span></label>`).join('') || `<span class="muted small">${esc(t('common.empty'))}</span>`;
    view.innerHTML = `<div class="flex-between" style="margin-bottom:12px"><a class="btn" href="#/products">← ${esc(t('common.back'))}</a></div>
    <form id="product-form">
      <div class="card"><h2>${esc(t('products.basic'))}</h2>
        <div class="grid cols-2">
          ${field(t('products.category'), selectField('category_id', catOpts, p.category_id))}
          ${field(t('products.slug'), input('slug', p.slug, `placeholder="my-product"`))}
        </div>
        <div class="grid cols-2">
          ${field(t('products.fulfillType'), selectField('fulfillment_type', [{ value: 'manual', label: t('fulfill.manual') }, { value: 'auto', label: t('fulfill.auto') }], p.fulfillment_type))}
          ${field(t('products.stockDisplayMode'), selectField('stock_display_mode', ['exact', 'status', 'range', 'hidden'].map((m) => ({ value: m, label: t('stockMode.' + m) })), p.stock_display_mode))}
        </div>
        ${locInputs('title', t('products.title'), p.title)}
        ${locInputs('description', t('products.desc'), p.description, { textarea: true, rows: 2 })}
        ${locInputs('content', t('products.content'), p.content, { textarea: true, rows: 4 })}
        ${locInputs('instructions', t('products.instructions'), p.instructions, { textarea: true, rows: 2 })}
        <div class="grid cols-2">
          ${field(t('products.minQty'), numInput('min_purchase_quantity', p.min_purchase_quantity || 1, 'min="0"'))}
          ${field(t('products.maxQty'), numInput('max_purchase_quantity', p.max_purchase_quantity || 0, 'min="0"'))}
        </div>
        <div class="grid cols-2">
          ${field(t('products.tags'), input('tags', (p.tags || []).join(', ')))}
          ${field(t('products.sortOrder'), numInput('sort_order', p.sort_order || 0))}
        </div>
        <div class="field"><label>${esc(t('products.images'))}</label>
          <div class="grid cols-2" style="align-items:start">
            ${textarea('images', (p.images || []).join('\n'), 3, 'placeholder="/uploads/media/2026/01/xxx.png"')}
            <div class="field"><label>${esc(t('products.uploadImage'))}</label><input type="file" accept="image/*" id="product-image-upload"><span class="hint" id="upload-hint"></span></div>
          </div>
        </div>
        <div class="field"><label>${esc(t('products.channels'))}</label><div>${channelChecks}</div></div>
        <div class="field">${checkbox('is_active', p.is_active !== false, t('common.active'))}</div>
      </div>
      <div class="card"><h2>${esc(t('products.skuSection'))}</h2>
        <p class="hint" style="margin-top:-6px">${esc(t('products.skuHint'))}</p>
        <div class="sku-row sku-head"><span>${esc(t('products.skuCode'))}</span><span>${esc(t('products.specValues'))}</span><span>${esc(t('products.price'))}</span><span>${esc(t('products.manualStock'))}</span><span>${esc(t('products.sortOrder'))}</span><span></span></div>
        <div id="sku-rows">${(p.skus || []).map((s, i) => skuRowHtml(s, i)).join('')}</div>
        <button type="button" class="btn sm" id="add-sku">+ ${esc(t('products.addSku'))}</button>
      </div>
      <div class="card"><h2>${esc(t('products.manualForm'))}</h2>
        ${field(t('products.manualForm'), textarea('manual_form_schema', JSON.stringify(p.manual_form_schema || { fields: [] }, null, 2), 4), t('products.manualFormHint'))}
      </div>
      <div class="card" style="display:flex;justify-content:flex-end;gap:8px">
        <a class="btn" href="#/products">${esc(t('common.cancel'))}</a>
        <button type="submit" class="btn primary">${esc(t('common.save'))}</button>
      </div>
    </form>`;
    const skuRows = $('#sku-rows', view);
    const bindRemove = (row) => { const b = $('[data-remove-sku]', row); if (b) b.addEventListener('click', () => { if ($$('[data-sku]', skuRows).length > 1) row.remove(); else toast(t('products.skuHint'), 'err'); }); };
    $$('[data-sku]', skuRows).forEach(bindRemove);
    $('#add-sku', view).addEventListener('click', () => {
      const div = document.createElement('div');
      div.innerHTML = skuRowHtml({ sku_code: 'sku-' + ($$('[data-sku]', skuRows).length + 1), spec_values: {}, price_amount: '', manual_stock_total: 0, sort_order: $$('[data-sku]', skuRows).length }, $$('[data-sku]', skuRows).length);
      const row = div.firstElementChild;
      skuRows.appendChild(row); bindRemove(row);
    });
    const uploadEl = $('#product-image-upload', view);
    uploadEl.addEventListener('change', async () => {
      const file = uploadEl.files && uploadEl.files[0];
      if (!file) return;
      const hint = $('#upload-hint', view);
      hint.textContent = t('common.uploading');
      try {
        const fd = new FormData(); fd.append('file', file);
        const res = await api('/upload', { method: 'POST', form: fd });
        const ta = view.querySelector('textarea[name="images"]');
        ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + res.data.url;
        hint.textContent = res.data.url;
      } catch (err) { hint.textContent = err.message || t('common.error'); }
      uploadEl.value = '';
    });
    const form = $('#product-form', view);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const skuEls = $$('[data-sku]', skuRows);
        const skus = skuEls.map((row, i) => {
          const get = (f) => { const el = $(`[data-f="${f}"]`, row); return el ? el.value.trim() : ''; };
          const specText = get('spec_values');
          const spec = specText ? parseJsonField(specText, t('products.specValues')) : {};
          return {
            id: Number(get('id')) || undefined,
            sku_code: get('sku_code') || 'default',
            spec_values: spec && typeof spec === 'object' ? spec : {},
            price_amount: get('price_amount') || '0',
            manual_stock_total: Number(get('manual_stock_total') || 0),
            is_active: 1,
            sort_order: Number(get('sort_order') || (skuEls.length - i)),
          };
        });
        if (skus.length === 0) throw new Error(t('products.skuHint'));
        const firstPrice = skus[0].price_amount;
        const body = {
          category_id: num(form, 'category_id'),
          slug: val(form, 'slug'),
          title: readLoc(form, 'title'),
          description: readLoc(form, 'description'),
          content: readLoc(form, 'content'),
          instructions: readLoc(form, 'instructions'),
          images: String(val(form, 'images')).split(/\n/).map((s) => s.trim()).filter(Boolean),
          tags: String(val(form, 'tags')).split(/[,，]/).map((s) => s.trim()).filter(Boolean),
          min_purchase_quantity: num(form, 'min_purchase_quantity'),
          max_purchase_quantity: num(form, 'max_purchase_quantity'),
          stock_display_mode: val(form, 'stock_display_mode'),
          fulfillment_type: val(form, 'fulfillment_type'),
          manual_form_schema: parseJsonField(val(form, 'manual_form_schema'), t('products.manualForm')),
          payment_channel_ids: $$('input[name="channel"]:checked', form).map((el) => Number(el.value)),
          is_active: val(form, 'is_active') ? 1 : 0,
          sort_order: num(form, 'sort_order'),
          price_amount: firstPrice,
          skus,
        };
        const btn = $('button[type=submit]', form);
        btn.disabled = true; btn.textContent = t('common.saving');
        if (p.id) await api('/products/' + p.id, { method: 'PUT', body });
        else await api('/products', { method: 'POST', body });
        toast(t('common.saved'), 'ok');
        location.hash = '#/products';
      } catch (err) {
        formMsg(form, err.message || t('common.error'));
        const btn = $('button[type=submit]', form);
        btn.disabled = false; btn.textContent = t('common.save');
      }
    });
  }

  // ------------------------------------------------------------------ cards
  async function pageCards(view) {
    const q = state.cardsQuery || { page: 1, product_id: '', status: '' };
    const products = (await api('/products?page=1&page_size=200')).data || [];
    const params = new URLSearchParams({ page: String(q.page), page_size: '20' });
    if (q.product_id) params.set('product_id', q.product_id);
    if (q.status) params.set('status', q.status);
    const [secretsRes, batchesRes] = await Promise.all([
      api('/card-secrets?' + params.toString()),
      api('/card-secret-batches?page=1&page_size=10' + (q.product_id ? '&product_id=' + q.product_id : '')),
    ]);
    const prodOpts = [{ value: '', label: t('common.all') }].concat(products.map((p) => ({ value: String(p.id), label: loc(p.title) + ' (#' + p.id + ')' })));
    const secretRows = (secretsRes.data || []).map((s) => `<tr>
      <td class="mono">${esc(s.id)}</td>
      <td>${esc(loc(s.product_title))}<div class="small muted">${esc(s.sku_code)} (#${esc(s.sku_id)})</div></td>
      <td class="mono break">${esc(s.secret)}</td>
      <td>${statusBadge(s.status)}</td>
      <td class="nowrap">${esc(s.order_id || '-')}</td>
      <td class="nowrap">${esc(fmtDate(s.created_at))}</td>
      <td class="nowrap">${s.status === 'available' ? `<button class="btn sm danger" data-del-secret="${s.id}">${esc(t('common.delete'))}</button>` : ''}</td>
    </tr>`).join('');
    const batchRows = (batchesRes.data || []).map((b) => `<tr>
      <td class="mono">${esc(b.batch_no)}</td>
      <td>${esc(loc(b.product_title))}<div class="small muted">${esc(b.sku_code)}</div></td>
      <td class="nowrap">${esc(b.total_count)}</td>
      <td class="nowrap">${esc(b.available_count)}</td>
      <td class="nowrap">${esc(b.used_count)}</td>
      <td>${esc(b.note || '')}</td>
      <td class="nowrap">${esc(fmtDate(b.created_at))}</td>
    </tr>`).join('');
    const statusOpts = [{ value: '', label: t('common.all') }, { value: 'available', label: t('status.card.available') }, { value: 'reserved', label: t('status.card.reserved') }, { value: 'used', label: t('status.card.used') }];
    view.innerHTML = `<div class="card"><h2>${esc(t('cards.import'))}</h2>
        <form id="card-import-form">
          <div class="grid cols-2">
            ${field(t('cards.product'), selectField('import_product', [{ value: '', label: t('cards.selectProduct') }].concat(products.map((p) => ({ value: String(p.id), label: loc(p.title) + ' (#' + p.id + ')' }))), ''))}
            ${field(t('cards.sku'), selectField('sku_id', [{ value: '', label: t('select.placeholder') }], ''))}
          </div>
          <div class="field"><label>${esc(t('cards.secrets'))}</label>${textarea('secrets', '', 5, 'placeholder="KEY-0001\\nKEY-0002"')}</div>
          <div class="grid cols-2">
            ${field(t('cards.note'), input('note', ''))}
            <div class="field"><label>&nbsp;</label><div><button type="submit" class="btn primary">${esc(t('cards.importSubmit'))}</button></div></div>
          </div>
        </form>
      </div>
      <div class="card">
        <form class="toolbar" id="cards-filter">
          ${selectField('product_id', prodOpts, q.product_id)}
          ${selectField('status', statusOpts, q.status)}
          <button class="btn primary" type="submit">${esc(t('common.search'))}</button>
        </form>
        <h2>${esc(t('cards.list'))}</h2>
        <div class="table-wrap"><table class="data"><thead><tr>
          <th>#</th><th>${esc(t('cards.product'))} / ${esc(t('cards.sku'))}</th><th>${esc(t('cards.secret'))}</th><th>${esc(t('cards.status'))}</th><th>${esc(t('orders.orderNo'))}</th><th>${esc(t('orders.createdAt'))}</th><th>${esc(t('common.actions'))}</th>
        </tr></thead><tbody>${secretRows || `<tr><td colspan="7" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
        ${pagerHtml(secretsRes.pagination)}
      </div>
      <div class="card"><h2>${esc(t('cards.batches'))}</h2>
        <div class="table-wrap"><table class="data"><thead><tr>
          <th>${esc(t('cards.batchNo'))}</th><th>${esc(t('cards.product'))} / ${esc(t('cards.sku'))}</th><th>${esc(t('cards.total'))}</th><th>${esc(t('cards.available'))}</th><th>${esc(t('cards.used'))}</th><th>${esc(t('cards.note'))}</th><th>${esc(t('cards.importedAt'))}</th>
        </tr></thead><tbody>${batchRows || `<tr><td colspan="7" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
      </div>`;
    const importForm = $('#card-import-form', view);
    const prodSel = importForm.elements['import_product'];
    const skuSel = importForm.elements['sku_id'];
    const fillSkus = async () => {
      const pid = prodSel.value;
      skuSel.innerHTML = `<option value="">${esc(t('select.placeholder'))}</option>`;
      if (!pid) return;
      try {
        const detail = (await api('/products/' + pid)).data;
        const skus = detail.skus || [];
        if (skus.length === 0) { skuSel.innerHTML = `<option value="">${esc(t('cards.noSku'))}</option>`; return; }
        skuSel.innerHTML = skus.map((s) => `<option value="${s.id}">${esc(s.sku_code)}${Object.keys(s.spec_values || {}).length ? ' · ' + esc(Object.values(s.spec_values).join('/')) : ''} (${esc(s.price_amount)})</option>`).join('');
      } catch (e) { /* ignore */ }
    };
    prodSel.addEventListener('change', fillSkus);
    importForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const skuId = Number(skuSel.value || 0);
      const secrets = String(importForm.elements['secrets'].value || '');
      if (!skuId) { formMsg(importForm, t('cards.noSku')); return; }
      const btn = $('button[type=submit]', importForm);
      btn.disabled = true;
      try {
        const res = await api('/card-secrets/import', { method: 'POST', body: { sku_id: skuId, secrets, note: val(importForm, 'note') } });
        toast(t('cards.imported', { count: res.data.imported }), 'ok');
        pageCards(view);
      } catch (err) { formMsg(importForm, err.message || t('common.error')); btn.disabled = false; }
    });
    const filter = $('#cards-filter', view);
    filter.addEventListener('submit', (e) => {
      e.preventDefault();
      state.cardsQuery = { page: 1, product_id: val(filter, 'product_id'), status: val(filter, 'status') };
      pageCards(view);
    });
    bindPager(view, (p) => { state.cardsQuery = Object.assign({}, q, { page: p }); pageCards(view); });
    $$('[data-del-secret]', view).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/card-secrets/' + b.getAttribute('data-del-secret'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pageCards(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
  }

  // ------------------------------------------------------------------ payment channels
  const PROVIDER_HINTS = {
    manual: 'channel.configHintManual',
    epay: 'channel.configHintEpay',
    epusdt: 'channel.configHintEpusdt',
    paypal: 'channel.configHintPaypal',
    perpay: 'channel.configHintPerpay',
  };
  const PROVIDER_CONFIG_TEMPLATES = {
    manual: { remark: '', qr_image: '' },
    epay: { gateway_url: 'https://pay.example.com', merchant_id: '', merchant_key: '', sign_type: 'MD5' },
    epusdt: { gateway_url: 'https://pay.example.com', pid: '', secret_key: '', currency: 'cny', token: '', network: '' },
    paypal: { client_id: '', client_secret: '', base_url: 'https://api-m.paypal.com', target_currency: '', exchange_rate: '' },
    perpay: { gateway_url: 'http://127.0.0.1:6190', client_id: '', api_secret: '', subject: '' },
  };

  async function pageChannels(view) {
    const channels = await loadChannels(true);
    const rows = channels.map((ch) => `<tr>
      <td class="mono">${esc(ch.id)}</td>
      <td><strong>${esc(ch.name)}</strong><div class="small muted">${esc(ch.channel_type)} · ${esc(ch.interaction_mode)}</div></td>
      <td>${esc(ch.provider_type)}</td>
      <td class="nowrap">${esc(ch.fee_rate)}% + ${esc(ch.fixed_fee)}</td>
      <td class="nowrap">${esc(ch.min_amount)} ~ ${esc(ch.max_amount)}</td>
      <td class="nowrap">${esc(ch.sort_order)}</td>
      <td>${ch.is_active ? `<span class="badge green">${esc(t('common.enabled'))}</span>` : `<span class="badge gray">${esc(t('common.disabled'))}</span>`}</td>
      <td class="nowrap"><button class="btn sm" data-edit="${ch.id}">${esc(t('common.edit'))}</button><button class="btn sm danger" data-del="${ch.id}">${esc(t('common.delete'))}</button></td>
    </tr>`).join('');
    view.innerHTML = `<div class="card">
      <div class="flex-between" style="margin-bottom:12px"><h2 style="margin:0">${esc(t('nav.channels'))}</h2>
        <button class="btn primary" id="ch-new">+ ${esc(t('channel.new'))}</button></div>
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>#</th><th>${esc(t('channel.name'))}</th><th>${esc(t('channel.provider'))}</th><th>${esc(t('channel.feeRate'))}</th><th>${esc(t('channel.minAmount'))} ~ ${esc(t('channel.maxAmount'))}</th><th>${esc(t('channel.sortOrder'))}</th><th>${esc(t('common.enabled'))}</th><th>${esc(t('common.actions'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="8" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
    </div>`;
    const openForm = (ch) => {
      const isNew = !ch;
      ch = ch || { name: '', icon: '', provider_type: 'manual', channel_type: 'manual', interaction_mode: 'redirect', fee_rate: '0', fixed_fee: '0.00', min_amount: '0.00', max_amount: '0.00', hide_amount_out_range: false, config: { remark: '', qr_image: '' }, is_active: true, sort_order: 0 };
      const providers = ['manual', 'epay', 'epusdt', 'paypal', 'perpay'].map((p) => ({ value: p, label: p }));
      const modes = ['redirect', 'qr', 'page', 'wap'].map((m) => ({ value: m, label: m }));
      const m = openModal(ch.id ? t('channel.edit') : t('channel.new'), `<form id="ch-form">
        <div class="grid cols-2">
          ${field(t('channel.name'), input('name', ch.name))}
          ${field(t('channel.channelType'), input('channel_type', ch.channel_type), t('channel.typeHint'))}
        </div>
        <div class="grid cols-3">
          ${field(t('channel.provider'), selectField('provider_type', providers, ch.provider_type))}
          ${field(t('channel.interactionMode'), selectField('interaction_mode', modes, ch.interaction_mode))}
          ${field(t('channel.sortOrder'), numInput('sort_order', ch.sort_order || 0))}
        </div>
        <div class="grid cols-4">
          ${field(t('channel.feeRate'), input('fee_rate', ch.fee_rate))}
          ${field(t('channel.fixedFee'), input('fixed_fee', ch.fixed_fee))}
          ${field(t('channel.minAmount'), input('min_amount', ch.min_amount))}
          ${field(t('channel.maxAmount'), input('max_amount', ch.max_amount))}
        </div>
        ${field(t('channel.icon'), input('icon', ch.icon || ''))}
        <div class="field"><label>${esc(t('channel.config'))}</label>${textarea('config', JSON.stringify(ch.config || {}, null, 2), 5)}<span class="hint" id="ch-hint">${esc(t(PROVIDER_HINTS[ch.provider_type] || 'channel.configHintManual'))}</span><span class="hint" id="ch-notify"></span></div>
        <div class="field"><label class="check"><input type="checkbox" name="hide_amount_out_range" ${ch.hide_amount_out_range ? 'checked' : ''}><span>${esc(t('channel.hideOutRange'))}</span></label>
          <label class="check"><input type="checkbox" name="is_active" ${ch.is_active !== false ? 'checked' : ''}><span>${esc(t('channel.isActive'))}</span></label></div>
        <div class="modal-foot"><button type="button" class="btn" data-close2>${esc(t('common.cancel'))}</button><button type="submit" class="btn primary">${esc(t('common.save'))}</button></div>
      </form>`, {});
      $('[data-close2]', m.el).addEventListener('click', m.close);
      const form = $('#ch-form', m.el);
      const updateHint = () => {
        const p = val(form, 'provider_type');
        $('#ch-hint', m.el).textContent = t(PROVIDER_HINTS[p] || 'channel.configHintManual');
        $('#ch-notify', m.el).textContent = (p === 'manual' || p === 'perpay') ? '' : t('channel.notifyHint', { origin: location.origin, provider: p });
      };
      form.elements['provider_type'].addEventListener('change', () => {
        const p = val(form, 'provider_type');
        let cur = {};
        try { cur = JSON.parse(form.elements['config'].value || '{}'); } catch (e) { cur = {}; }
        if (!cur || Object.keys(cur).length === 0) form.elements['config'].value = JSON.stringify(PROVIDER_CONFIG_TEMPLATES[p] || {}, null, 2);
        if (isNew) form.elements['channel_type'].value = (p === 'epay' || p === 'perpay') ? 'alipay' : p;
        updateHint();
      });
      updateHint();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const body = {
            name: val(form, 'name'), icon: val(form, 'icon'), provider_type: val(form, 'provider_type'), channel_type: val(form, 'channel_type'),
            interaction_mode: val(form, 'interaction_mode'), fee_rate: val(form, 'fee_rate') || '0', fixed_fee: val(form, 'fixed_fee') || '0',
            min_amount: val(form, 'min_amount') || '0', max_amount: val(form, 'max_amount') || '0',
            hide_amount_out_range: val(form, 'hide_amount_out_range') ? 1 : 0, is_active: val(form, 'is_active') ? 1 : 0,
            sort_order: num(form, 'sort_order'), config: parseJsonField(val(form, 'config'), t('channel.config')),
          };
          if (!body.channel_type) body.channel_type = (body.provider_type === 'epay' || body.provider_type === 'perpay') ? 'alipay' : body.provider_type;
          if (ch.id) await api('/payment-channels/' + ch.id, { method: 'PUT', body });
          else await api('/payment-channels', { method: 'POST', body });
          m.close(); toast(t('common.saved'), 'ok'); pageChannels(view);
        } catch (err) { formMsg(form, err.message || t('common.error')); }
      });
    };
    $('#ch-new', view).addEventListener('click', () => openForm(null));
    $$('[data-edit]', view).forEach((b) => b.addEventListener('click', () => openForm(channels.find((c) => c.id === Number(b.getAttribute('data-edit'))))));
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/payment-channels/' + b.getAttribute('data-del'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pageChannels(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
  }

  // ------------------------------------------------------------------ posts
  async function pagePosts(view) {
    const q = state.postsQuery || { page: 1 };
    const params = new URLSearchParams({ page: String(q.page), page_size: '20', type: 'notice' });
    const res = await api('/posts?' + params.toString());
    const rows = (res.data || []).map((p) => `<tr>
      <td><strong>${esc(loc(p.title))}</strong><div class="small muted mono">${esc(p.slug)}</div></td>
      <td>${p.is_published ? `<span class="badge green">${esc(t('posts.published'))}</span>` : `<span class="badge gray">${esc(t('common.disabled'))}</span>`}</td>
      <td class="nowrap">${esc(fmtDate(p.published_at))}</td>
      <td class="nowrap">${esc(fmtDate(p.updated_at))}</td>
      <td class="nowrap"><a class="btn sm" href="#/posts/${p.id}">${esc(t('common.edit'))}</a><button class="btn sm danger" data-del="${p.id}">${esc(t('common.delete'))}</button></td>
    </tr>`).join('');
    view.innerHTML = `<div class="card">
      <div class="toolbar">
        <span style="flex:1"></span>
        <a class="btn primary" href="#/posts/new">+ ${esc(t('posts.new'))}</a>
      </div>
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>${esc(t('posts.title'))}</th><th>${esc(t('posts.published'))}</th><th>${esc(t('posts.publishedAt'))}</th><th>${esc(t('posts.updatedAt'))}</th><th>${esc(t('common.actions'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="5" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
      ${pagerHtml(res.pagination)}
    </div>`;
    bindPager(view, (p) => { state.postsQuery = Object.assign({}, q, { page: p }); pagePosts(view); });
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/posts/' + b.getAttribute('data-del'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pagePosts(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
  }

  async function pagePostForm(view, id) {
    const post = id > 0 ? (await api('/posts/' + id)).data : { type: 'notice', slug: '', title: {}, summary: {}, content: {}, thumbnail: '', is_published: true, published_at: '', sort_order: 0 };
    view.innerHTML = `<div class="flex-between" style="margin-bottom:12px"><a class="btn" href="#/posts">← ${esc(t('common.back'))}</a></div>
    <form id="post-form">
      <div class="card">
        <div class="grid cols-2">
          ${field(t('posts.slug'), input('slug', post.slug, 'placeholder="my-notice"'))}
          ${field(t('products.sortOrder'), numInput('sort_order', post.sort_order || 0))}
        </div>
        ${locInputs('title', t('posts.title'), post.title)}
        ${locInputs('summary', t('posts.summary'), post.summary, { textarea: true, rows: 2 })}
        ${locInputs('content', t('posts.content'), post.content, { textarea: true, rows: 8 })}
        <div class="grid cols-2">
          ${field(t('posts.thumbnail'), input('thumbnail', post.thumbnail || ''))}
        </div>
        <div class="field">${field(t('posts.publishedAtFmt'), input('published_at', post.published_at || ''))}</div>
        <div class="field">${checkbox('is_published', post.is_published !== false, t('posts.published'))}</div>
      </div>
      <div class="card" style="display:flex;justify-content:flex-end;gap:8px">
        <a class="btn" href="#/posts">${esc(t('common.cancel'))}</a>
        <button type="submit" class="btn primary">${esc(t('common.save'))}</button>
      </div>
    </form>`;
    const form = $('#post-form', view);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const body = {
          type: 'notice', slug: val(form, 'slug'), title: readLoc(form, 'title'), summary: readLoc(form, 'summary'), content: readLoc(form, 'content'),
          thumbnail: val(form, 'thumbnail'), sort_order: num(form, 'sort_order'), published_at: val(form, 'published_at'), is_published: val(form, 'is_published') ? 1 : 0,
        };
        if (post.id) await api('/posts/' + post.id, { method: 'PUT', body });
        else await api('/posts', { method: 'POST', body });
        toast(t('common.saved'), 'ok');
        location.hash = '#/posts';
      } catch (err) { formMsg(form, err.message || t('common.error')); }
    });
  }

  // ------------------------------------------------------------------ banners
  async function pageBanners(view) {
    const banners = (await api('/banners')).data || [];
    const rows = banners.map((b) => `<tr>
      <td>${esc(b.position)}</td>
      <td><strong>${esc(loc(b.title))}</strong><div class="small muted">${esc(loc(b.subtitle))}</div></td>
      <td>${b.image ? `<img src="${esc(b.image)}" alt="" style="height:42px;max-width:120px;object-fit:cover;border-radius:6px">` : '-'}</td>
      <td>${esc(t('banners.link.' + (b.link_type || 'none'))) }${b.link_value ? ' · <span class="mono">' + esc(b.link_value) + '</span>' : ''}</td>
      <td class="nowrap">${esc(b.sort_order)}</td>
      <td>${b.is_active ? `<span class="badge green">${esc(t('common.enabled'))}</span>` : `<span class="badge gray">${esc(t('common.disabled'))}</span>`}</td>
      <td class="nowrap"><button class="btn sm" data-edit="${b.id}">${esc(t('common.edit'))}</button><button class="btn sm danger" data-del="${b.id}">${esc(t('common.delete'))}</button></td>
    </tr>`).join('');
    view.innerHTML = `<div class="card">
      <div class="flex-between" style="margin-bottom:12px"><h2 style="margin:0">${esc(t('nav.banners'))}</h2>
        <button class="btn primary" id="banner-new">+ ${esc(t('banners.new'))}</button></div>
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>${esc(t('banners.position'))}</th><th>${esc(t('banners.title'))}</th><th>${esc(t('banners.image'))}</th><th>${esc(t('banners.linkType'))}</th><th>${esc(t('products.sortOrder'))}</th><th>${esc(t('common.enabled'))}</th><th>${esc(t('common.actions'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
    </div>`;
    const openForm = (b) => {
      b = b || { position: 'home_hero', title: {}, subtitle: {}, image: '', mobile_image: '', link_type: 'none', link_value: '', open_in_new_tab: false, sort_order: 0, is_active: true, start_at: '', end_at: '' };
      const linkOpts = ['none', 'url', 'product', 'category', 'post'].map((l) => ({ value: l, label: t('banners.link.' + l) }));
      const m = openModal(b.id ? t('banners.edit') : t('banners.new'), `<form id="banner-form">
        <div class="grid cols-2">
          ${field(t('banners.position'), input('position', b.position), t('banners.positionHint'))}
          ${field(t('banners.linkType'), selectField('link_type', linkOpts, b.link_type || 'none'))}
        </div>
        ${locInputs('title', t('banners.title'), b.title)}
        ${locInputs('subtitle', t('banners.subtitle'), b.subtitle)}
        <div class="grid cols-2">
          ${field(t('banners.image'), input('image', b.image || ''))}
          ${field(t('banners.mobileImage'), input('mobile_image', b.mobile_image || ''))}
        </div>
        <div class="field"><label>${esc(t('banners.image'))} — ${esc(t('common.upload'))}</label><input type="file" accept="image/*" id="banner-image-upload"><span class="hint" id="banner-upload-hint"></span></div>
        ${field(t('banners.linkValue'), input('link_value', b.link_value || ''))}
        <div class="grid cols-3">
          ${field(t('banners.startAt'), input('start_at', b.start_at || ''))}
          ${field(t('banners.endAt'), input('end_at', b.end_at || ''))}
          ${field(t('products.sortOrder'), numInput('sort_order', b.sort_order || 0))}
        </div>
        <div class="field"><label class="check"><input type="checkbox" name="open_in_new_tab" ${b.open_in_new_tab ? 'checked' : ''}><span>${esc(t('banners.newTab'))}</span></label>
          <label class="check"><input type="checkbox" name="is_active" ${b.is_active !== false ? 'checked' : ''}><span>${esc(t('common.enabled'))}</span></label></div>
        <div class="modal-foot"><button type="button" class="btn" data-close2>${esc(t('common.cancel'))}</button><button type="submit" class="btn primary">${esc(t('common.save'))}</button></div>
      </form>`, {});
      $('[data-close2]', m.el).addEventListener('click', m.close);
      const form = $('#banner-form', m.el);
      const up = $('#banner-image-upload', m.el);
      up.addEventListener('change', async () => {
        const file = up.files && up.files[0];
        if (!file) return;
        $('#banner-upload-hint', m.el).textContent = t('common.uploading');
        try {
          const fd = new FormData(); fd.append('file', file);
          const res = await api('/upload', { method: 'POST', form: fd });
          form.elements['image'].value = res.data.url;
          $('#banner-upload-hint', m.el).textContent = res.data.url;
        } catch (err) { $('#banner-upload-hint', m.el).textContent = err.message || t('common.error'); }
        up.value = '';
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const body = {
          position: val(form, 'position') || 'home_hero', title: readLoc(form, 'title'), subtitle: readLoc(form, 'subtitle'),
          image: val(form, 'image'), mobile_image: val(form, 'mobile_image'), link_type: val(form, 'link_type'), link_value: val(form, 'link_value'),
          open_in_new_tab: val(form, 'open_in_new_tab') ? 1 : 0, sort_order: num(form, 'sort_order'), is_active: val(form, 'is_active') ? 1 : 0,
          start_at: val(form, 'start_at'), end_at: val(form, 'end_at'),
        };
        try {
          if (b.id) await api('/banners/' + b.id, { method: 'PUT', body });
          else await api('/banners', { method: 'POST', body });
          m.close(); toast(t('common.saved'), 'ok'); pageBanners(view);
        } catch (err) { formMsg(form, err.message || t('common.error')); }
      });
    };
    $('#banner-new', view).addEventListener('click', () => openForm(null));
    $$('[data-edit]', view).forEach((btn) => btn.addEventListener('click', () => openForm(banners.find((b) => b.id === Number(btn.getAttribute('data-edit'))))));
    $$('[data-del]', view).forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/banners/' + btn.getAttribute('data-del'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pageBanners(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
  }

  // ------------------------------------------------------------------ media
  async function pageMedia(view) {
    const page = state.mediaPage || 1;
    const res = await api('/media?page=' + page + '&page_size=60');
    const items = (res.data || []).map((m) => `<div class="media-item">
      <div class="thumb">${/^image\//.test(m.mime_type || '') ? `<a href="${esc(m.url)}" target="_blank" rel="noopener"><img src="${esc(m.url)}" alt=""></a>` : 'file'}</div>
      <div class="meta">
        <div class="break" title="${esc(m.filename)}">${esc(m.filename)}</div>
        <div class="muted">${esc(Math.round(Number(m.size || 0) / 1024))} KB · ${esc(fmtDate(m.created_at))}</div>
        <div class="btn-row" style="margin-top:6px"><button class="btn sm" data-copy="${esc(m.url)}">${esc(t('common.copy'))}</button><button class="btn sm danger" data-del="${m.id}">${esc(t('common.delete'))}</button></div>
      </div>
    </div>`).join('');
    view.innerHTML = `<div class="card"><h2>${esc(t('media.upload'))}</h2>
        <input type="file" accept="image/*" id="media-upload" multiple>
        <span class="hint" id="media-hint" style="margin-left:8px"></span>
      </div>
      <div class="card"><h2>${esc(t('nav.media'))} (${esc(res.pagination ? res.pagination.total : (res.data || []).length)})</h2>
        <div class="media-grid">${items || `<div class="empty">${esc(t('common.empty'))}</div>`}</div>
        ${pagerHtml(res.pagination)}
      </div>`;
    const up = $('#media-upload', view);
    up.addEventListener('change', async () => {
      const files = Array.from(up.files || []);
      if (files.length === 0) return;
      const hint = $('#media-hint', view);
      let ok = 0;
      for (const file of files) {
        hint.textContent = t('common.uploading') + ` (${ok + 1}/${files.length})`;
        try {
          const fd = new FormData(); fd.append('file', file);
          await api('/upload', { method: 'POST', form: fd });
          ok += 1;
        } catch (err) { toast(file.name + ': ' + (err.message || t('common.error')), 'err'); }
      }
      toast(t('media.uploaded') + ` (${ok}/${files.length})`, 'ok');
      state.mediaPage = 1;
      pageMedia(view);
    });
    $$('[data-copy]', view).forEach((b) => b.addEventListener('click', async () => {
      const url = location.origin + b.getAttribute('data-copy');
      try { await navigator.clipboard.writeText(url); toast(t('common.copied') + ': ' + url, 'ok'); } catch (e) { prompt('URL', url); }
    }));
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try { await api('/media/' + b.getAttribute('data-del'), { method: 'DELETE' }); toast(t('common.deleted'), 'ok'); pageMedia(view); }
      catch (err) { toast(err.message || t('common.error'), 'err'); }
    }));
    bindPager(view, (p) => { state.mediaPage = p; pageMedia(view); });
  }

  // ------------------------------------------------------------------ settings
  async function pageSettings(view) {
    const [settings, channels] = await Promise.all([api('/settings').then((r) => r.data), loadChannels(true)]);
    const cfg = settings.site_config || {};
    const brand = cfg.brand || {}; const contact = cfg.contact || {}; const seo = cfg.seo || {}; const legal = cfg.legal || {}; const ann = cfg.announcement || {};
    const captcha = settings.captcha || {}; const capTurnstile = captcha.turnstile || {}; const capScenes = captcha.scenes || {}; const capEnv = captcha.env_configured || {};
    const channelOpts = [{ value: '0', label: t('settings.defaultChannelNone') }].concat((channels || []).map((c) => ({ value: String(c.id), label: c.name + (c.is_active ? '' : ' (' + t('common.disabled') + ')') })));
    view.innerHTML = `<form id="settings-form">
      <div class="card"><h2>${esc(t('settings.store'))}</h2>
        <div class="grid cols-2">
          ${field(t('settings.siteName'), input('brand.site_name', brand.site_name || ''))}
          ${field(t('settings.siteUrl'), input('brand.site_url', brand.site_url || ''))}
        </div>
        ${locInputs('brand.site_description', t('settings.siteDesc'), brand.site_description)}
        <div class="grid cols-3">
          ${field(t('settings.currency'), input('currency', cfg.currency || 'CNY'))}
          ${field(t('settings.template'), selectField('storefront_template', ['classic', 'vault', 'atelier'].map((v) => ({ value: v, label: v })), cfg.storefront_template || 'classic'))}
          ${field(t('settings.defaultTheme'), selectField('default_theme', [{ value: 'light', label: 'light' }, { value: 'dark', label: 'dark' }], cfg.default_theme || 'light'))}
        </div>
        <div class="grid cols-2">
          ${field(t('settings.templateMode'), selectField('template_mode', [{ value: 'card', label: t('settings.templateMode.card') }, { value: 'list', label: t('settings.templateMode.list') }], cfg.template_mode || 'card'))}
          ${field(t('settings.defaultChannel'), selectField('default_payment_channel_id', channelOpts, settings.default_payment_channel_id || 0))}
        </div>
      </div>
      <div class="card"><h2>${esc(t('settings.contact'))}</h2>
        <div class="grid cols-2">
          ${field(t('settings.telegram'), input('contact.telegram', contact.telegram || ''))}
          ${field(t('settings.whatsapp'), input('contact.whatsapp', contact.whatsapp || ''))}
        </div>
      </div>
      <div class="card"><h2>${esc(t('settings.seo'))}</h2>
        ${locInputs('seo.title', t('settings.seoTitle'), seo.title)}
        ${locInputs('seo.keywords', t('settings.seoKeywords'), seo.keywords)}
        ${locInputs('seo.description', t('settings.seoDesc'), seo.description)}
      </div>
      <div class="card"><h2>${esc(t('settings.announcement'))}</h2>
        <div class="field"><label class="check"><input type="checkbox" name="announcement.enabled" ${ann.enabled ? 'checked' : ''}><span>${esc(t('settings.annEnabled'))}</span></label></div>
        <div class="grid cols-3">
          ${field(t('settings.annType'), selectField('announcement.type', ['normal', 'info', 'warning', 'success'].map((v) => ({ value: v, label: t('settings.annType.' + v) })), ann.type || 'normal'))}
          ${field(t('settings.annStart'), input('announcement.start_at', ann.start_at || ''))}
          ${field(t('settings.annEnd'), input('announcement.end_at', ann.end_at || ''))}
        </div>
        ${locInputs('announcement.title', t('settings.annTitle'), ann.title)}
        ${locInputs('announcement.content', t('settings.annContent'), ann.content, { textarea: true, rows: 3 })}
      </div>
      <div class="card"><h2>${esc(t('settings.legal'))}</h2>
        ${locInputs('legal.terms', t('settings.terms'), legal.terms, { textarea: true, rows: 3 })}
        ${locInputs('legal.privacy', t('settings.privacy'), legal.privacy, { textarea: true, rows: 3 })}
      </div>
      <div class="card"><h2>${esc(t('settings.captcha'))}</h2>
        <div class="grid cols-2">
          ${field(t('settings.captchaProvider'), selectField('captcha.provider', [{ value: 'none', label: t('settings.captchaProvider.none') }, { value: 'turnstile', label: t('settings.captchaProvider.turnstile') }], captcha.provider || 'none'))}
          ${field(t('settings.captchaScenes'), `<div style="display:flex;flex-direction:column;gap:8px">${checkbox('captcha.scenes.guest_create_order', Boolean(capScenes.guest_create_order), t('settings.captchaSceneGuestOrder'))}${checkbox('captcha.scenes.guest_order_lookup', Boolean(capScenes.guest_order_lookup), t('settings.captchaSceneGuestOrderLookup'))}${checkbox('captcha.scenes.login', Boolean(capScenes.login), t('settings.captchaSceneLogin'))}</div>`)}
        </div>
        <div class="grid cols-2">
          ${field(t('settings.turnstileSiteKey'), input('captcha.turnstile.site_key', capTurnstile.site_key || ''), capEnv.site_key ? t('settings.turnstileSiteKeyEnvHint') : '')}
          ${field(t('settings.turnstileSecretKey'), `<input type="password" name="captcha.turnstile.secret_key" value="${esc(capTurnstile.secret_key || '')}" autocomplete="off">`, capEnv.secret_key ? t('settings.turnstileSecretKeyEnvHint') : '')}
        </div>
        <div class="grid cols-2">
          ${field(t('settings.turnstileScriptUrl'), input('captcha.turnstile.script_url', capTurnstile.script_url || ''))}
          ${field(t('settings.turnstileVerifyUrl'), input('captcha.turnstile.verify_url', capTurnstile.verify_url || ''))}
        </div>
        <div class="hint">${esc(t('settings.captchaHint'))}</div>
      </div>
      <div class="card" style="display:flex;justify-content:flex-end"><button type="submit" class="btn primary">${esc(t('common.save'))}</button></div>
    </form>`;
    const form = $('#settings-form', view);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const siteConfig = {
          currency: val(form, 'currency') || 'CNY',
          storefront_template: val(form, 'storefront_template'),
          default_theme: val(form, 'default_theme'),
          template_mode: val(form, 'template_mode'),
          brand: { ...brand, site_name: val(form, 'brand.site_name'), site_url: val(form, 'brand.site_url'), site_description: readLoc(form, 'brand.site_description') },
          contact: { ...contact, telegram: val(form, 'contact.telegram'), whatsapp: val(form, 'contact.whatsapp') },
          seo: { ...seo, title: readLoc(form, 'seo.title'), keywords: readLoc(form, 'seo.keywords'), description: readLoc(form, 'seo.description') },
          legal: { ...legal, terms: readLoc(form, 'legal.terms'), privacy: readLoc(form, 'legal.privacy') },
          announcement: {
            enabled: val(form, 'announcement.enabled'),
            type: val(form, 'announcement.type') || 'normal',
            start_at: val(form, 'announcement.start_at'),
            end_at: val(form, 'announcement.end_at'),
            title: readLoc(form, 'announcement.title'),
            content: readLoc(form, 'announcement.content'),
          },
        };
        const captchaPayload = {
          provider: val(form, 'captcha.provider') || 'none',
          scenes: { guest_create_order: val(form, 'captcha.scenes.guest_create_order'), guest_order_lookup: val(form, 'captcha.scenes.guest_order_lookup'), login: val(form, 'captcha.scenes.login') },
          turnstile: {
            site_key: val(form, 'captcha.turnstile.site_key'),
            secret_key: val(form, 'captcha.turnstile.secret_key'),
            script_url: val(form, 'captcha.turnstile.script_url'),
            verify_url: val(form, 'captcha.turnstile.verify_url'),
          },
        };
        const btn = $('button[type=submit]', form);
        btn.disabled = true; btn.textContent = t('common.saving');
        await api('/settings', { method: 'PUT', body: { site_config: siteConfig, default_payment_channel_id: num(form, 'default_payment_channel_id'), captcha: captchaPayload } });
        toast(t('settings.saved'), 'ok');
        btn.disabled = false; btn.textContent = t('common.save');
      } catch (err) { formMsg(form, err.message || t('common.error')); }
    });
  }

  // ------------------------------------------------------------------ security
  function pageSecurity(view) {
    view.innerHTML = `<div class="card" style="max-width:520px"><h2>${esc(t('security.changePassword'))}</h2>
      <form id="pwd-form">
        ${field(t('security.current'), `<input type="password" name="current_password" autocomplete="current-password" required>`)}
        ${field(t('security.new'), `<input type="password" name="new_password" autocomplete="new-password" required minlength="8">`)}
        ${field(t('security.confirm'), `<input type="password" name="confirm_password" autocomplete="new-password" required minlength="8">`)}
        <button type="submit" class="btn primary">${esc(t('common.save'))}</button>
      </form>
    </div>`;
    const form = $('#pwd-form', view);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const current = val(form, 'current_password');
      const next = val(form, 'new_password');
      const confirmPwd = val(form, 'confirm_password');
      if (next.length < 8) { formMsg(form, t('security.tooShort')); return; }
      if (next !== confirmPwd) { formMsg(form, t('security.mismatch')); return; }
      try {
        await api('/change-password', { method: 'POST', body: { current_password: current, new_password: next } });
        toast(t('security.changed'), 'ok');
        state.user = null; state.token = ''; localStorage.removeItem('dj_admin_token');
        renderLogin();
      } catch (err) { formMsg(form, err.message || t('common.error')); }
    });
  }

  // ------------------------------------------------------------------ audit
  async function pageAudit(view) {
    const q = state.auditPage || 1;
    const res = await api('/audit-logs?page=' + q + '&page_size=30');
    const rows = (res.data || []).map((a) => `<tr>
      <td class="nowrap">${esc(fmtDate(a.created_at))}</td>
      <td>${esc(a.username || '-')}</td>
      <td class="mono">${esc(a.action)}</td>
      <td class="break">${esc(a.target || '')}</td>
      <td class="break small">${esc(a.detail || '')}</td>
      <td class="mono nowrap">${esc(a.ip || '')}</td>
    </tr>`).join('');
    view.innerHTML = `<div class="card">
      <div class="table-wrap"><table class="data"><thead><tr>
        <th>${esc(t('audit.time'))}</th><th>${esc(t('audit.user'))}</th><th>${esc(t('audit.action'))}</th><th>${esc(t('audit.target'))}</th><th>${esc(t('audit.detail'))}</th><th>${esc(t('audit.ip'))}</th>
      </tr></thead><tbody>${rows || `<tr><td colspan="6" class="empty">${esc(t('common.empty'))}</td></tr>`}</tbody></table></div>
      ${pagerHtml(res.pagination)}
    </div>`;
    bindPager(view, (p) => { state.auditPage = p; pageAudit(view); });
  }

  // ------------------------------------------------------------------ boot
  window.addEventListener('hashchange', () => { route(); });
  route();
})();
