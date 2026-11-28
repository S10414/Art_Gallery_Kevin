# 線上展間 Art Gallery

一間可以在瀏覽器裡逛的 3D 古典展廳：挑高拱頂與天窗、白色壁柱、拱窗、舊木地板，長廊盡頭穿過拱門是一間明亮的後殿。
支援滾動導覽、自由走動、上傳作品掛進畫框、作品說明牌。
純靜態網站，用瀏覽器原生的 `importmap` 與 ES Modules 拆成多個檔案，不需要建置步驟，可直接用 GitHub Pages 發布。

## 功能

- **導覽**：向下滑動，鏡頭依序走過 12 幅畫作，中途走出拱門繞中庭的 5 件雕塑，再回到展廳看完後殿。
- **自由走動**
  - 鍵盤：方向鍵或 WASD 移動，Q／E 轉頭
  - 觸控板／滾輪：雙指上下滑＝前進後退，左右滑＝轉向
  - 滑鼠：拖曳轉頭
  - 手機：左下搖桿移動，拖曳畫面轉頭
- **上傳作品**（管理員）：右上「登入」後變成「＋ 上傳作品」，選畫框、選圖片、填標題／作者／年份／媒材／介紹。畫框會依圖片比例自動調整，圖片會先縮到長邊 1600px。
- **上傳前校正**：選好圖片後會進入校正畫面，只做三件事，不加濾鏡、不重新上色：
  - 拖曳四個角對齊畫作，裁掉牆面並把歪斜的透視拉正
  - 白平衡：點一下畫面中本來應該是白色或中性灰的地方，去掉色偏
  - 壓低反光：把過亮的地方壓暗（反光無法真的移除，拍攝時避開光源效果最好）
- **中庭雕塑（.glb）**：在上傳表單選「中庭雕塑」的位置，上傳 .glb 模型（手機 LiDAR 掃描，例如 Polycam、Luma 匯出的也可以；支援 Draco 與 Meshopt 壓縮）。
  - 模型會自動縮放到「展示尺寸」（最長邊，預設 1.4 m）、置中，底部貼齊台座頂面；可設定旋轉角度
  - 超過 15 MB 或 15 萬個三角面的模型在選檔時就會被擋下（手機會跑不動）
  - 沒上傳時，台座上是程式生成的大理石與青銅示範雕塑
  - 導覽停在雕塑前時是 35° 斜角，左右拖曳畫面可以繞著雕塑看背面
- **作品標註**：每幅畫旁有說明牌；點畫作、說明牌或編號圓點可看完整資訊。

## 展廳與中庭

- **展廳**：挑高拱頂與天窗、白色壁柱、舊木地板。左牆朝南，有兩扇落地拱窗和一道拱門；右牆只掛畫。長廊盡頭穿過拱門是後殿。
- **雕塑中庭**：走出左牆的拱門，是四面迴廊環繞的庭院：柱列、洞石板迴廊、碎石與草地、中央水池、五座雕塑台座。主雕塑正對拱門，從展廳裡就看得到。圍牆擋住空白的地平線，也自然圈出可以走的範圍。全部用程式產生，沒有載入外部模型。
- **即時日照**：光線依照訪客當地的時間變化（每分鐘更新）。
  - 清晨（約 06:00–09:00）：金黃色低角度陽光，地上的窗影拉得很長、一路延伸到右牆畫作下方
  - 正午（約 10:30–14:30）：白光、高角度，窗影縮短貼近左牆，中庭陰影最清楚
  - 黃昏（約 16:00–18:30）：琥珀色長光斜切過地板、爬上右牆，畫作洗牆燈開始補到 30%
  - 夜晚：月光與深藍天空，每幅畫上方有暖色洗牆燈，中庭雕塑台座有地面暖光
  - 預覽其他時間：網址加 `?time=17.5`，或點左上角時間（☀ 14:20）打開時間滑桿
- **曝光調適**：從室內走到中庭時，畫面亮度會像眼睛一樣慢慢調整。

## 發布到 GitHub Pages

Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main`、資料夾選 `/ (root)`。

## 共用儲存（Supabase）

`config.js` 已填上 Supabase 專案的網址與 publishable key：所有訪客看到同一批作品，**只有管理員能上傳、更換、移除**。

- **成為管理員**：在網站按「登入」→ 輸入 Email 與密碼 →「第一次使用：建立帳號」→ 點確認信裡的連結 → 回來按「登入」。
  第一個完成登入的帳號會成為唯一的管理員，之後其他人就算註冊也沒有上傳權限。
- **資料庫結構與權限**：[`supabase/setup.sql`](supabase/setup.sql)。要搬到另一個 Supabase 專案時，在 SQL Editor 整份執行，再把新的網址與 key 填進 `config.js`。
- **防止免費專案被暫停**：[`.github/workflows/keepalive.yml`](.github/workflows/keepalive.yml) 每天對資料庫發一次唯讀請求。
  GitHub 會在 repo 連續 60 天沒有任何活動時停用排程，屆時到 Actions 頁面重新啟用即可。
- `config.js` 兩個欄位留空時，作品只存在訪客自己的瀏覽器（IndexedDB），不需要登入。

注意：

- publishable key 本來就是放在前端的公開金鑰，權限由資料庫的 RLS 規則把關；**不要**把 `service_role`／secret key 放進這個 repo。
- 換圖時舊圖檔會留在儲存桶裡，需要時可在 Supabase 後台清理。

## 檔案結構

```
index.html                    HTML 骨架、importmap（three 版本在這裡改）
config.js                     export SUPABASE_CONFIG：Supabase 網址與 publishable key
styles/main.css               所有介面樣式
src/
├── main.js                   入口：建立 renderer 與場景、載入作品、主迴圈
├── constants.js              展廳與中庭尺寸、作品位置 SLOTS、導覽順序 TOUR、障礙物 OBSTACLES
├── scene/
│   ├── textures.js           tex()（sRGB 紋理）、lin()、可重現亂數
│   ├── buildRoom.js          展廳：拱頂、壁柱、拱窗、拱門、後殿；回傳讓陽光照進來的開口
│   ├── courtyard.js          CourtyardBuilder：外立面、屋頂、迴廊、圍牆、地面貼圖、水池、台座
│   ├── frames.js             畫框依比例縮放、說明牌、示範畫 genArt()
│   ├── sculptures.js         SculptureLoader：.glb 載入、檢查、自動縮放落座、示範雕塑
│   └── walkable.js           可行走範圍與沿牆滑動、繞過台座
├── lighting/
│   ├── solar.js              SolarController：時間 → 太陽方向、色溫、天空顏色、夜晚程度
│   └── lightingRig.js        LightingRig：燈光、投影光斑、中庭陰影、夜間洗牆燈、環境反射、曝光
├── controls/
│   └── navigation.js         滾動導覽（含中庭與雕塑環繞）、方向鍵／WASD／觸控板／搖桿
├── calibration/
│   └── calibratorUI.js       四角拉正、白平衡、壓低反光，輸出 WebP（不支援時為 JPEG）
├── storage/
│   ├── repository.js         統一介面：fetchAllArtworks／saveArtwork／deleteArtwork／getAuthSession
│   ├── supabaseClient.js     Supabase 登入、資料表、檔案儲存
│   └── indexedDbClient.js    沒設定 Supabase 時存在瀏覽器
└── ui/
    └── panels.js             說明卡、熱點、作品資訊／上傳／登入面板、時間滑桿
```

本機預覽：ES Modules 不能用 `file://` 直接開，請在 repo 資料夾執行 `python3 -m http.server`，再開 http://localhost:8000 。

## 自訂

- 作品位置與數量：`src/constants.js` 的 `SLOTS`（改數量時，`supabase/setup.sql` 的 `slot between 0 and 16` 也要一起改）。
- 展廳尺寸：同一個檔案的 `W`（寬）、`H`（牆高）、`RISE`（拱頂高度）、`ZF`／`ZB`（前後牆位置）；後殿是 `AW`／`AD`／`AH`。
- 牆面、地板、壁柱、拱窗、拱頂與天窗：`src/scene/buildRoom.js`。窗戶位置是 `WINZ`，戶外開口是 `DOORZ`，地上的陽光是 `sunPatch()`。
- 可以走到哪裡：`src/scene/walkable.js`（室內 ∪ 門洞 ∪ 中庭，扣掉 `OBSTACLES` 裡的水池、柱子、台座）。
- 中庭尺寸、台座位置、導覽順序：`src/constants.js` 的 `COURT_D`／`COURT_L`、`SLOTS`（`type: 'sculpture'`）、`TOUR`。
- 日出日落時間、最高仰角、方位：`src/lighting/solar.js` 開頭。各時段的光線強度：`src/lighting/lightingRig.js`。
- 拱門也會在地上投出光影；不想要的話，刪掉 `buildRoom.js` 裡 `name:'door'` 那一行。
- 預設示範畫是程式生成的（`genArt()`），不含任何外部圖片。

## 技術

[Three.js](https://threejs.org) r170（以 importmap 從 jsDelivr 載入 ES Module）、原生 JavaScript、Supabase REST／Storage API（選用）。
展廳是用程式搭建的幾何，沒有使用外部 3D 模型。

效能（以手機 60 FPS 為目標）：
- 室內沒有即時陰影：地上與右牆的光斑是把窗與拱門的開口沿光線投影出來的幾何，每分鐘才重算一次。
- 全場只有一盞會投影的平行光（太陽／月亮），陰影範圍鎖在中庭；陰影圖只在太陽移動或換模型時重畫。
- 夜間洗牆燈是加亮的貼片，不是 12 盞聚光燈；環境反射只在太陽角度變化超過 3° 時重新烘焙。
- 中庭的靜態幾何依材質合併成少數幾個 mesh。

從 r128 升級時的處理：
- 畫作、說明牌、地板等貼圖都設定 `colorSpace = SRGBColorSpace`，輸出用 `outputColorSpace`。
- r128 沒有色彩管理，展廳的材質與燈光顏色是照「十六進位值當線性值」調的；`lin()` 保留這些值，所以升級後外觀不變。
- r155 起燈光改為物理單位：環境光、半球光、平行光的強度乘上 π；點光源改用 `decay = 0` 並對照舊版截圖調整強度（`buildRoom.js` 開頭）。
