-- =============================================================================
-- 家校小助手 · Supabase pg_cron + pg_net 每日自動推播排程設定（香港時間 UTC+8）
-- 執行位置：Supabase Dashboard -> SQL Editor -> New Query
--
-- 執行前請先完成（詳見 SETUP_PUSH.md）：
--   1. 已部署 Edge Function：`npx supabase functions deploy daily-reminder --no-verify-jwt`
--   2. 已設定 Secrets：VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET
--   3. 將下方 <YOUR_PROJECT_REF> 同 <YOUR_CRON_SECRET> 替換成你專案嘅真實數值
-- =============================================================================

-- 1. 啟用 pg_cron（定時排程）及 pg_net（非同步 HTTP 呼叫）擴充套件
create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- 2. 安全移除舊有同名排程（方便重複執行更新而唔會重複發送）
select cron.unschedule(jobname)
from cron.job
where jobname in (
  'daily-reminder-0600-hkt',
  'daily-reminder-1800-hkt',
  'hk-school-reminder-0600-hkt',
  'hk-school-reminder-1800-hkt'
);

-- 3. 每日早上 06:00 香港時間（= 每日 22:00 UTC）
--    內容：香港天文台即時氣溫／警告 ＋ 今日活動 ＋ 今日截數但未交嘅通告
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

-- 4. 每日黃昏 18:00 香港時間（= 每日 10:00 UTC）
--    內容：聽日及未來 3 日內到期未交通告 ＋ 聽日特別活動提醒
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

-- 5. 確認兩個 Cron Job 已成功建立並處於 active 狀態
select jobid, jobname, schedule, active
from cron.job
where jobname in ('daily-reminder-0600-hkt', 'daily-reminder-1800-hkt');
