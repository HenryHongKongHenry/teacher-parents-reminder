# Project Rules: 可愛家校通告與日程 Web App

## 語言與用語
- 所有介面文字、按鈕、提示、錯誤訊息必須使用自然親切的香港繁體中文（例如：通告、回條、返學、帶遮、影相上傳、已收妥）。

## 視覺與可愛風格（Cute & Friendly Mobile-First）
- 整體感覺：溫馨、治癒、像繪本或手帳一樣親切，但資訊層次極度清晰，絕不雜亂。
- 配色系統：
  - 主背景：暖奶油白 `#FFFDF7`
  - 卡片底色：純白 `#FFFFFF`，配柔和邊框 `#F3ECE1` 與輕微陰影
  - 主色調（活力暖黃）：`#FFB830` / `#FFF3D6`
  - 輔助色：薄荷綠 `#52C498`（已交／完成）、蜜桃粉 `#FF7A7A`（緊急／未交通告）、天空藍 `#5BB5FF`（活動／天氣）、淡薰衣草 `#A78BFA`（行政資訊）
- 字型與形狀：
  - 引入 Google Fonts `Zen Maru Gothic`（圓體）配 `Noto Sans TC`，標題圓潤可愛。
  - 所有卡片採用大圓角（`rounded-3xl`），按鈕採用膠囊圓角（`rounded-full`）並加上按壓微縮效果（`active:scale-95`）。
  - 善用可愛 Emoji 或圓潤線條圖示（`lucide-react`）輔助理解，減少大段文字。
- 操作原則：手機單手操作優先，字體偏大（內文最少 `15px–16px`），主要動作 2 個 Click 內完成。

## 技術棧與權限架構
- Frontend: Vite + React + TypeScript + Tailwind CSS (PWA)
- Backend: Supabase (Auth Email OTP, PostgreSQL with RLS, Private Storage, Edge Functions)
- 角色區分：
  - `parent`（家長）：睇天氣、所屬班級＋全校日程與行政資訊、上傳通告相片/PDF、設定 06:00/18:00 通知。
  - `teacher`（老師）：管理學校名稱與班級、發布／編輯／刪除活動、通告及行政資訊、查看各班繳交進度及核對家長上傳檔案。
