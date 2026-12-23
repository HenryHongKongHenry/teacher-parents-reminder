# 🔔 家校小助手 · PWA 與每日自動推播（06:00 / 18:00 HKT）完整設定指南

本指南一步步教你產生 **Web Push VAPID 金鑰**、設定 **前端 `.env`**、配置 **Supabase Edge Function Secrets**、部署 **`daily-reminder` Edge Function**，以及用 **`pg_cron` + `pg_net`** 排程每日香港時間 **06:00** 同 **18:00** 自動發送通知。

---

## 第 1 步：產生 VAPID 公鑰與私鑰（只需做一次）

喺你電腦嘅 Terminal（終端機）執行以下指令，免安裝直接產生一對 Web Push 金鑰：

```bash
npx web-push generate-vapid-keys
```

畫面會輸出兩組字串：

```text
=======================================
Public Key:
BEl62i...（約 87 字元嘅 Base64 URL 字串）

Private Key:
UUxI4O...（約 43 字元嘅保密字串）
=======================================
```

> ⚠️ **安全提醒**：
> - **`Public Key`（公鑰）**：需要同時放喺 **前端 `.env`** 同 **Supabase Secrets**。
> - **`Private Key`（私鑰）**：**只可放入 Supabase Secrets**，千祈唔好放入前端 `.env` 或 GitHub！

---

## 第 2 步：設定前端 `.env` 環境變數

喺專案根目錄複製 `.env.example` 建立 `.env`（如果部署上 Vercel / Cloudflare Pages，請喺平台嘅 Environment Variables 加入同樣三個變數）：

```bash
cp .env.example .env
```

編輯 `.env`，填入你嘅 Supabase URL、Anon Key 同埋啱啱產生嘅 **`Public Key`**：

```env
VITE_SUPABASE_URL=https://<YOUR_PROJECT_REF>.supabase.co
VITE_SUPABASE_ANON_KEY=<YOUR_SUPABASE_ANON_KEY>
VITE_VAPID_PUBLIC_KEY=<貼上第 1 步產生嘅 Public Key>
```

> 💡 `<YOUR_PROJECT_REF>` 係你 Supabase 網址前面嗰串 ID（例如 `abcdefghijklmno`）。

---

## 第 3 步：建立隨機 `CRON_SECRET` 並設定 Supabase Secrets

### 3.1 產生一組隨機 `CRON_SECRET`（保護排程 API 唔會被外人亂觸發）

喺 Terminal 執行以下指令產生一組隨機密碼並記低佢：

```bash
openssl rand -hex 24
```

### 3.2 連結你嘅 Supabase 專案並寫入 Secrets

先登入 Supabase CLI 並連結專案：

```bash
npx supabase login
npx supabase link --project-ref <YOUR_PROJECT_REF>
```

然後一次過將 4 個 Secrets 寫入雲端（記得換入你真實嘅數值同你嘅聯絡電郵）：

```bash
npx supabase secrets set \
  VAPID_PUBLIC_KEY="<貼上第 1 步嘅 Public Key>" \
  VAPID_PRIVATE_KEY="<貼上第 1 步嘅 Private Key>" \
  VAPID_SUBJECT="mailto:your-school@example.com" \
  CRON_SECRET="<貼上第 3.1 步產生嘅隨機密碼>"
```

> 💡 `SUPABASE_URL` 同 `SUPABASE_SERVICE_ROLE_KEY` 會由 Supabase Edge Runtime 自動注入，無需手動設定。
> 你亦可以喺 **Supabase Dashboard → Edge Functions → Secrets** 介面用表格方式填入以上 4 個變數。

---

## 第 4 步：部署 `daily-reminder` Edge Function

喺專案根目錄執行部署指令（加上 `--no-verify-jwt`，改由 `x-cron-secret` 安全驗證 `pg_cron` 請求）：

```bash
npx supabase functions deploy daily-reminder --no-verify-jwt
```

### 4.1 手動測試推播是否運作正常

1. 先喺手機或電腦打開已設定好 `.env` 嘅 Web App（需為 `https://` 或 `http://localhost`），登入家長帳號，喺 **【今日】** 或 **【我的上傳】** 打開 **「🔔 每日返學／通告提醒」** 嘅 **06:00** 同 **18:00** 開關，並允許瀏覽器通知權限。
2. 喺 Terminal 用 `curl` 手動觸發一次 `0600` 測試：

```bash
curl -i -X POST "https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/daily-reminder" \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: <貼上你嘅 CRON_SECRET>" \
  -d '{"slot": "0600"}'
```

成功時會收到類似以下 JSON 回應，手機／電腦亦會即時彈出通知：

```json
{
  "ok": true,
  "slot": "0600",
  "hkDate": "2026-12-18",
  "totalSubscribers": 1,
  "sent": 1,
  "skipped": 0,
  "removedStale": 0,
  "failed": 0
}
```

同樣可以測試黃昏 `1800` 邏輯（當聽日或未來 3 日有未交通告，或聽日有特別活動時就會發送）：

```bash
curl -i -X POST "https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/daily-reminder" \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: <貼上你嘅 CRON_SECRET>" \
  -d '{"slot": "1800"}'
```

---

## 第 5 步：設定 `pg_cron` + `pg_net` 每日定時排程（香港時間 06:00 & 18:00）

由於 Supabase `pg_cron` 使用 **UTC 時區**，而香港時間係 **UTC+8**：
- **早上 06:00 HKT** ＝ 前一日 **`22:00` UTC** → Cron 表達式：`0 22 * * *`
- **黃昏 18:00 HKT** ＝ 當日 **`10:00` UTC** → Cron 表達式：`0 10 * * *`

1. 打開 **Supabase Dashboard → SQL Editor → New Query**。
2. 貼上以下完整 SQL（亦已存於專案 `supabase/cron.sql`），將 **`<YOUR_PROJECT_REF>`** 同 **`<YOUR_CRON_SECRET>`** 換成你嘅真實數值後按 **Run**：

```sql
-- 1. 啟用 pg_cron 及 pg_net 擴充套件
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- 2. 安全移除舊有同名排程（避免重複建立）
select cron.unschedule(jobname)
from cron.job
where jobname in ('daily-reminder-0600-hkt', 'daily-reminder-1800-hkt');

-- 3. 每日早上 06:00 HKT (= 22:00 UTC)：天文台天氣＋今日活動＋今日截數未交通告
select cron.schedule(
  'daily-reminder-0600-hkt',
  '0 22 * * *',
  $$
  select
    net.http_post(
      url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/daily-reminder',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', '<YOUR_CRON_SECRET>'
      ),
      body := '{"slot": "0600"}'::jsonb
    ) as request_id;
  $$
);

-- 4. 每日黃昏 18:00 HKT (= 10:00 UTC)：聽日及未來 3 日未交通告＋聽日特別活動
select cron.schedule(
  'daily-reminder-1800-hkt',
  '0 10 * * *',
  $$
  select
    net.http_post(
      url := 'https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/daily-reminder',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', '<YOUR_CRON_SECRET>'
      ),
      body := '{"slot": "1800"}'::jsonb
    ) as request_id;
  $$
);

-- 5. 檢查排程狀態
select jobid, jobname, schedule, active
from cron.job
where jobname in ('daily-reminder-0600-hkt', 'daily-reminder-1800-hkt');
```

### 如何查看排程執行紀錄？

隨時可喺 **SQL Editor** 執行以下查詢檢查最近執行結果：

```sql
select jobid, runid, status, return_message, start_time, end_time
from cron.job_run_details
order by start_time desc
limit 20;
```

---

## 📱 手機實機測試小貼士（iOS / Android）

1. **必須使用 HTTPS 網址**：正式部署上 Vercel / Netlify / Cloudflare Pages 後自帶 `https://`，手機先可以註冊 Service Worker（`sw.js`）及 Web Push。
2. **iPhone / iPad (iOS 16.4 或以上)**：
   - 用 **Safari** 打開網址時，App 會自動偵測尚未加入桌面並顯示 **2 步教學視窗**。
   - 按 Safari 底部 **「分享」** → **「加入主畫面」** → 從主畫面點開「家校小助手」圖示 → 開啟 **06:00** 或 **18:00** 開關並按「允許」即可。
3. **Android (Chrome / Edge)**：
   - 直接打開網址或選擇「安裝應用程式」，開啟時段開關並允許通知即可接收背景推播。
