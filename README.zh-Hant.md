# Fennevia

[English](README.md)

![Fennevia「Browse Your Way」品牌字樣，搭配模組化四邊瀏覽器介面藍圖](docs/media/fennevia-customize-hero.png)

_這是呈現 Fennevia 模組化瀏覽器介面的原創品牌主視覺；下方的實機擷取畫面來自 0.18 版。_

Fennevia 是一個為**原版 Firefox**製作、實驗性且以網頁內容為中心的瀏覽器介面。它讓網頁保持在畫面主體，並把瀏覽器控制項放到四個平時隱藏、需要時才浮現的邊緣面板。

> [!WARNING]
> Fennevia 仍處於**預發行階段**。它會執行高權限程式碼，並依賴 Firefox 不保證穩定的內部介面。自動化驗證以 Firefox **162** 為主，**153**、**154**、**157** 與 **159** 則保留歷史紀錄。較新的 Firefox 可能會讓介面故障。若你在較新版本上確認安裝，**不保證**所有功能都能正常運作。請使用專用 Firefox 設定檔，並保留下載的發行壓縮檔，以便之後停用或移除。
> Fennevia 跟隨目前最新的原版 Firefox **Release** channel；不打算長期維護所有歷史 Firefox 版本，也不以 ESR、Beta 或 Nightly 為目標。

[Fennevia 0.23.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.23.0-beta.1) 在 `Ctrl+L` 彈出面板加入 Firefox 的頁面操作與分頁搜尋。你可以預覽收合的群組、用 Firefox 編輯群組、將分頁拖入群組，或跨視窗移動整組分割分頁。[0.23 新操作](#023-新操作)也包括開啟網址和分頁排序的快捷鍵。詳見[發行驗證與限制](docs/research/firefox-162-0.23.0-beta.1-release-validation.md)及[自用預發行版檢查清單](docs/testing-and-recovery.md#personal-prereleases)。

## Fennevia 會改變甚麼

自 0.20 版起提供 **自訂 → 本機擴充套件**：加入 Firefox 相容資料夾或 XPI／ZIP，
確認權限後保存副本並在重啟恢復，支援啟用、停用、更新及移除。
這仍是原生暫時安裝，具有已記錄的生命週期與同 ID 競爭限制。
詳見[操作說明](docs/local-extensions.md)及[聚焦驗證](docs/research/firefox-159-local-extension-implementation.md)。

[Tauri 安裝器](installer/README.md) 可掃描、保存 Firefox／Profile 位置、預覽變更，
並透過原生交易執行安裝、更新、修復、停用、啟用及移除，包含 rollback 與獨立 UAC worker。
發行套件內附固定版離線 WebView2；PowerShell 主控台保留獨立備援，也可讀寫相同的
明確保存位置。UAC、乾淨機器與無障礙人工發行檢查仍未執行，詳見[驗證紀錄](docs/research/firefox-162-0.23.0-beta.1-release-validation.md)。

在靜止狀態下，Firefox 主要只顯示目前網頁。把滑鼠移到視窗邊緣，或使用鍵盤，即可顯示：

- **上方：**不可停用的基底橫列。明確的新版預設依序放置上一頁、下一頁、重新載入／停止、首頁、Trust、空白的可延展區、Firefox 功能、Fennevia 自訂及專案自有的視窗控制項。
- **左方（預設）：**基底直欄放置有標準內距的網址／狀態橫列、整合新增分頁的可延伸分頁區及分隔線；固定且有高度上限的釘選分頁區位於可獨立捲動的一般分頁上方。此面板可獨立停用。
- **右方（預設）：**基底直欄放置可延伸、帶 Firefox 快取網站圖示的書籤。此面板可獨立停用。
- **下方：**基底橫列預設把匿名下載進度及狀態置中；下載狀態可移到其他面板，下方面板也可獨立停用。
- **中央：**從網址啟動器或按 <kbd>Ctrl</kbd>+<kbd>L</kbd> 開啟的網址／搜尋彈出面板。無障礙結果清單直接使用 Firefox 已啟用的 Urlbar 供應器與搜尋建議；Fennevia 不會另建搜尋引擎或建議服務。啟動器保留 Firefox 精簡的已提交值，新開啟並取得焦點的編輯器則使用 Firefox 保留的完整值，包括原本被精簡的 `https://` 前綴。

## 打造自己的瀏覽器版面

完整自訂系統是 Fennevia 的主要產品特色之一，不只是重新排列幾個按鈕。幾乎所有看得到的部分都是 widget：導覽控制、網址啟動器、分頁、書籤、下載狀態、Firefox 工具、擴充套件按鈕、隱私瀏覽指示、視窗控制等等。你可以把它們拖到上、左、右、下四個面板，組成真正適合自己的瀏覽器。

- **組合真正的版面。** 巢狀 Row／Column 可以建立群組；Center、Padding、分隔線可調整結構；只有 Expanded 或彈性空間會取得剩餘空間，其他子項目會維持自然尺寸並由起點依序排列。選取 Row 或 Column 後亦可套用單一標準內容內距，讓小型控制項與大型 widget 的內容邊緣對齊。
- **轉換主要功能方向。** 分頁、書籤、下載及網址啟動器會適應水平或垂直位置。你可以把垂直分頁放在左側，也可以在上方或下方建立水平分頁列。
- **在合理的地方重複控制項。** 開啟多重放置後，視窗按鈕等安全控制項可以同時出現在上方與左方。Row、Column、Center、Expanded、Padding、分隔線、空白及彈性空間永遠可以重複；有狀態的主要功能則維持單一實例。
- **選擇實用樣式。** 網址啟動器可以直接包含 Trust／網站狀態按鈕；分頁列可以在最後一個分頁後直接包含「新增分頁」。
- **決定面板如何互相避讓。** 可選擇同時只顯示一個或允許多個面板，再搭配動態避讓或固定保留邊緣空間。左、右、下可分別停用；上方面板永遠保留。

例如，要讓書籤佔滿右側剩餘高度、下載狀態只佔底下一列，可以把兩者放入 Column，只用 Expanded 包住書籤，下載列就會維持自然高度。也可以讓視窗控制同時出現在上方與左方，而寬版網址列只留在上方。

自訂模式會讓空白但已啟用的面板保持為完整放置目標；拖曳時顯示精確插入預覽，並標示每個可編輯 widget。選取 widget 時只會開啟一個浮動設定面板，移動、移除、wrapper 與樣式控制不會堆滿畫面；拖曳 widget 期間，這個設定面板會淡出並讓出指標命中，不會蓋住下方落點。「清空所有面板」會先要求確認、把採用的 Firefox widget 放回原處，並在上方保留必要的自訂按鈕；「重設版面」則還原新版 Fennevia 預設。至少一個已啟用面板必須保留自訂按鈕，有效的既有版面不會被默默覆寫。

## 設定備份

在 **自訂 > 面板 > 設定備份** 可匯出 JSON，或匯入後先查看摘要，再確認取代所有 Fennevia 布局、面板、外觀與互動設定。備份包含工具列擴充套件參照，不含瀏覽資料或擴充套件資料；缺少的元件保留位置，匯入不會安裝擴充套件。取消不會更動設定，預覽期間若其他視窗修改設定則須重新匯入。先前供除錯使用的純布局匯出檔與此完整設定格式不同。此功能自 0.20 版起提供。

## 畫面展示

以下由專案擁有者提供的實機擷取畫面，顯示 `v0.18.0-beta.1` 的布局，以及由五個分頁組成的自訂工作區。它們只證明此處呈現的介面狀態，不能取代尚未完成的完整 Firefox 實機驗證矩陣。

### 新版四邊預設布局

![網址列與分頁內容對齊，並包含書籤及下載狀態的 Fennevia 0.18 布局](docs/media/fennevia-layout-showcase.png)

### 自訂整個瀏覽器介面

| 元件與精確放置 | 版面指南 |
| :------------: | :------: |
| ![Fennevia 元件自訂畫面](docs/media/fennevia-customize-widgets.png) | ![Fennevia 版面指南畫面](docs/media/fennevia-customize-guide.png) |

| 面板行為 | 互動時間 |
| :------: | :------: |
| ![Fennevia 面板自訂畫面](docs/media/fennevia-customize-panels.png) | ![Fennevia 互動自訂畫面](docs/media/fennevia-customize-interaction.png) |

**外觀**

![Fennevia 外觀自訂畫面](docs/media/fennevia-customize-appearance.png)

## 受防護的 Firefox API 橋接層

Fennevia 不會讓每個 widget 直接存取 Firefox 的高權限內部物件。小型、安全導向的 Firefox API bridge 是 Svelte 介面與 Firefox 之間唯一的通道：它會確認必要能力存在、驗證跨越邊界的值，並只提供有界狀態快照與範圍明確的動作，而不是把原生 Firefox 物件交給 widget。

因此，分頁、書籤、下載、安全提示、權限、憑證、擴充套件安裝、原生選單與視窗指令的真正擁有者仍是 Firefox；Fennevia 不會取代這些安全敏感流程。啟動或必要功能失敗時，專案會移除自己建立的介面並回復保留的 Firefox 原生介面。安裝後的 runtime 不會載入遠端指令碼、分析服務或遙測。

這種設計會減少每項功能能接觸的高權限範圍，也讓失敗更容易被限制及清理；但 Fennevia 仍是使用 Firefox 不保證穩定之內部介面的實驗性程式，這不是 sandbox，也不代表已完成獨立安全稽核。

書籤列中鍵會在新分頁開啟網站。分頁拖曳時，實際分頁列會在原本的 tab bar 內跟著游標移動，相鄰分頁則讓出預計落點；清單頂端、底端與「新增分頁」區域提供較大的落點。進入另一個相同視窗類型的 Fennevia 視窗時，目標分頁列會立即顯示並保持開啟；可插入指定位置，放到該 Firefox 視窗的瀏覽內容區則附加到列尾，放到 Firefox 以外則交由 Firefox 分離成視窗。目標列會用實際版面預留新分頁位置，少量分頁時不會因拖曳位移誤顯捲軸；拖曳沿用 Firefox 的一般游標。拖曳資料不含文字或網址格式，視窗事件與來源分頁狀態同步會在所有結束路徑釋放分頁面板的顯示 hold。

上、下方細燈條可各自選擇顯示網頁載入、整體下載進度或關閉；預設仍為上方載入、下方下載。Firefox 原生角落狀態文字的內容與生命週期維持不變，但在 Fennevia 啟用時會顯示成較精簡、跟隨主題的膠囊。

安全提示、權限、憑證、擴充套件安裝、下載安全、DevTools、完整原生網址列，以及自訂視窗按鈕背後的視窗指令仍由 Firefox 負責。原生標題列按鈕節點會保留，以便失敗時立刻復原。遇到不支援的功能或需要復原時，Fennevia 可以重新顯示完整的 Firefox 原生介面。

## Windows x64 預發行版

**[`v0.23.0-beta.1`](https://github.com/yutinglia/fennevia/releases/tag/v0.23.0-beta.1)** 的自動化檢查與尚未驗證的項目詳見[發行驗證紀錄](docs/research/firefox-162-0.23.0-beta.1-release-validation.md)。

| 要求             | 已測試值                                               |
| ---------------- | ------------------------------------------------------ |
| 作業系統         | Windows x64                                            |
| Firefox          | 原版 Firefox 162.0.2，Release channel                  |
| Firefox Build ID | `20261218144139`                                     |
| 套件             | `fennevia-0.23.0-beta.1-windows.zip`                   |

Firefox 153.0.4、154.0、154.0.1、157.0 與 159.0.1 保留歷史驗證紀錄；此次套件沒有重跑這些版本的完整矩陣。

安裝、更新、修復及重新啟用需要 Firefox 153 或更新版本。安裝程式會提示 153、154、157、159 與 162 有測試紀錄。較新版本可能讓介面故障。Firefox 更新後仍可使用停用及移除功能進行復原。此版本不支援 Linux、macOS、Firefox ESR、Beta 及 Nightly。

Fennevia 會以開發當下最新的原版 Firefox stable release 為主要目標。上表列出本次自動化驗證使用的版本。未來 Firefox 穩定版更新後，可能需要新版 Fennevia。

安裝預先建置的發行版**不需要** Bun 或其他開發工具，也不需要自行編譯 Firefox。

## 目前進度

[目前專案狀態（英文）](docs/current-status.md)整理了最近的驗證結果、已知限制和優先事項。Firefox 162 的驗證涵蓋[頁面操作與導覽（英文）](docs/research/firefox-162-native-workflows.md)以及[分頁群組和分割檢視（英文）](docs/research/firefox-162-tab-groups.md)。

## 安裝

### 1. 準備 Firefox

1. 在 Firefox 開啟 `about:profiles`。
2. 為 Fennevia 建立或選擇一個**專用設定檔**。
3. 記下該設定檔的 **Root Directory（根目錄）**。設定檔必須已向 Firefox 註冊；透過 `about:profiles` 建立的設定檔符合此要求。
4. 找出準備使用的 `firefox.exe`。常見位置是 `C:\Program Files\Mozilla Firefox\firefox.exe`。
5. 關閉所有 Firefox 視窗、Browser Console 及 Browser Toolbox。原生安裝程式也會檢查其他安裝位置是否仍有 `firefox.exe` 正在執行。

請以一般使用者身分開啟 Fennevia Setup。若以系統管理員身分開啟，安裝介面會拒絕啟動。

### 2. 下載並驗證發行檔

請下載同一版本的 ZIP 和校驗檔。

- [`fennevia-0.23.0-beta.1-windows.zip`](https://github.com/yutinglia/fennevia/releases/download/v0.23.0-beta.1/fennevia-0.23.0-beta.1-windows.zip)
- [`fennevia-0.23.0-beta.1-windows.zip.sha256`](https://github.com/yutinglia/fennevia/releases/download/v0.23.0-beta.1/fennevia-0.23.0-beta.1-windows.zip.sha256)

解壓縮前，在下載目錄開啟 PowerShell 並執行：

```powershell
$expected = (Get-Content -Raw .\fennevia-0.23.0-beta.1-windows.zip.sha256).Split()[0]
$actual = (Get-FileHash -Algorithm SHA256 .\fennevia-0.23.0-beta.1-windows.zip).Hash.ToLowerInvariant()
if ($actual -cne $expected) { throw "Fennevia release checksum mismatch." }
```

若 SHA-256 校驗值不相符，請不要繼續。

**從 0.22 升級時**，請保留舊 ZIP 以便復原，並將新 ZIP 解壓縮至另一個空資料夾。關閉所有 Firefox 程序後，以一般使用者身分開啟新版 `FenneviaSetup.exe`，選取原本的 Firefox 和設定檔，預覽 **Update（更新）** 的變更後再確認。

### 3. 預覽安裝變更

解壓縮 ZIP，在解壓後的 Fennevia 目錄雙擊 `FenneviaSetup.exe`。請自行選擇 `firefox.exe` 與一個已註冊的設定檔**名稱**。Fennevia 不會預先選取 Firefox 預設設定檔。請先閱讀相容性警告，再檢查預覽中各個相對路徑的變更。若選用預設設定檔，還需要另外確認一次。

請保留此解壓資料夾。進階使用者仍可使用 PowerShell 主控台：

```powershell
pwsh -NoProfile -File .\scripts\fennevia.ps1
```

不要把真實設定檔路徑貼到 issue 或公開紀錄。對應的指令列寫法是：

```powershell
$firefox = '<FIREFOX_PROGRAM>\firefox.exe'
$profile = '<FIREFOX_PROFILE>'

pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered -WhatIf
```

README 的指令使用 PowerShell 7（`pwsh`）。套件亦已使用 Windows PowerShell 5.1 驗證；發行檔內的 `INSTALL.md` 包含完整的更新、復原及移除說明。

### 4. 正式安裝

確認預覽的變更計畫。若安裝程式提示因無法寫入 Firefox 程式資料夾而已還原變更，請選擇「繼續並請求 Windows 管理員核准」，並以同一帳戶核准 Windows 提示。只有執行變更的背景程式會取得管理員權限。

若使用指令列安裝，請移除 `-WhatIf` 後再次執行。

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered
```

使用所選設定檔啟動 Firefox。**請保留原始 ZIP，並記下安裝或最後一次更新時使用的是 Setup 還是 PowerShell。** 重新啟用或修復遺失的安裝紀錄時，請使用相同工具和套件。兩種工具對套件來源的[紀錄方式不同（英文）](docs/installation.md#4-ownership-and-conflicts)，交替使用可能遭拒。

更新、停用、修復、重新啟用及移除指令請參閱：

- [發行版安裝與復原指南（英文）](release/INSTALL.md)
- [完整套件生命週期參考（英文）](docs/installation.md)

## 日常操作與復原

把滑鼠移到對應的視窗邊緣即可顯示面板。當介面健康運作時，<kbd>Ctrl</kbd>+<kbd>L</kbd> 會開啟 Fennevia 的中央網址／搜尋彈出面板。需要完整 Firefox 網址列、豐富／不支援的供應器結果、搜尋 one-off、擴充套件操作或原生面板時，請選擇「開啟 Firefox 網址列」。

若 Firefox 仍在執行，但自訂介面無法正常使用，請按 <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>F12</kbd>，啟用內建的 Firefox 原生介面復原功能。若快捷鍵也失效，請關閉 Firefox，並使用同一個發行套件執行 `Disable`。不要手動刪除 Firefox 程式或設定檔內不確定用途的檔案。

### 0.23 新操作

- **網址列**　按 `Ctrl+L` 輸入文字，不選取任何建議。在 Firefox 預設設定下，從非空白分頁按 `Alt+Enter` 會在新分頁開啟並切換過去，`Alt+Shift+Enter` 會在背景分頁開啟，`Shift+Enter` 則開啟新視窗。`Ctrl+Enter` 由 Firefox 依偏好設定處理。Firefox 標為贊助的建議會顯示「贊助內容」，切換至已開啟分頁的結果除外。
- **目前頁面與分頁**　彈出面板會列出目前視窗可用的 Firefox 指令。你可以新增或編輯已載入頁面的書籤，或選擇「複製移除追蹤參數的連結」（需 Firefox 162 以上）。兩者均使用目前頁面的網址，不受輸入框草稿影響。移除哪些參數由 Firefox 決定。「搜尋分頁」會開啟 Firefox 原生分頁搜尋。
- **分頁群組**　在分頁上按右鍵，透過 Firefox 選單建立群組。點選群組標題的箭頭即可收合或展開。在標題上按右鍵，或聚焦標題後按 `Shift+F10`，即可開啟 Firefox 原生編輯器，更名、換色、解散群組或使用該視窗提供的其他操作。
- **預覽與整理**　將滑鼠移到收合標題旁的預覽按鈕，或聚焦按鈕後按 `Enter`，就能選取清單中的分頁。按 `Esc` 可返回預覽按鈕。將同視窗中一個未釘選、未分割的一般分頁拖到群組標題中央，等標題亮起再放開，即可加入群組。拖到標題兩端則是排序。多選時請使用 Firefox 的分頁右鍵選單。
- **分割檢視**　Firefox 啟用分割檢視時，可在可見、未釘選且尚未分割的分頁開啟彈出面板，選擇「新增分割檢視」。點選任一側的分頁可切換窗格，右鍵選單可交換左右，選擇「結束分割檢視」可解除配對。將任一側拖到同類型的另一個視窗，配對會一起移動。一般視窗和私人視窗之間不互通。
- **分頁排序**　焦點在分頁上時，按 `Ctrl+空白鍵` 切換選取狀態，或按 `Shift+方向鍵` 沿分頁列選取範圍。`Ctrl+Shift+方向鍵` 可移動一格。`Ctrl+Shift+Home` 和 `Ctrl+Shift+End` 可移到釘選區或一般分頁區的開頭或結尾，並保留同區已選分頁的相對順序。多選時只要選到分割檢視的一側，即使從另一個已選分頁開始拖曳，預覽也會包含整組分割分頁。
- **歷程與 VPN**　以滑鼠右鍵點選可用的「上一頁」或「下一頁」，即可開啟 Firefox 的目前分頁歷程選單。若 Firefox 提供 VPN 元件，盾牌圖示本身不代表連線狀態。請開啟 Firefox VPN 面板確認。

### 原始碼版的分頁預覽與群組拖曳

以下分頁操作需使用目前的原始碼建置，已發布的 `0.23.0-beta.1` ZIP 尚未包含這些變更。

- **預覽分頁**　在一般視窗中，將滑鼠移到背景分頁上，或用鍵盤讓該分頁顯示焦點框。按 `Esc` 可關閉預覽。只有在 `browser.tabs.hoverPreview.enabled` 與 `browser.tabs.hoverPreview.showThumbnails` 都啟用時，Fennevia 才會使用 Firefox 原生預覽。是否能顯示縮圖由 Firefox 決定。私人視窗保留文字標題。
- **拖曳建立群組**　若 Firefox 允許以拖曳方式建立群組，將分頁拖到同一視窗中另一個分頁的中央。兩個分頁都必須未釘選、未加入群組，也未使用分割檢視。等目標分頁亮起再放開，即可開啟群組編輯器。等待時間由 Firefox 設定，提早放開可能會改變分頁順序。
- **一次將多個分頁加入群組**　在同一視窗中選取多個未釘選、未使用分割檢視的分頁。將它們拖到群組標題中央，等標題亮起再放開。選取的分頁都必須在目標群組之外。
- **移動整個群組**　沿著分頁列拖曳群組標題，或將標題拖到另一個視窗的分頁列。跨視窗時，兩個視窗必須同為一般視窗或同為私人視窗。群組和其中的分割分頁會一起移動。若拖曳結束時沒有放到目標位置，群組仍會保持完整。

### 使用 Firefox 的「瀏覽紀錄」元件還原分頁

在 **自訂 Fennevia → 元件** 中選取 **Firefox** 分類，即可找到既有的「瀏覽紀錄」元件。在「將元件加入」選擇頂部、底部、左側或右側面板，再點選「瀏覽紀錄」。關閉自訂面板後，從該邊緣開啟 **瀏覽紀錄 → 最近關閉的分頁**，選取要還原的分頁。

## 介面語言

Fennevia 跟隨 Firefox 自己選單與訊息使用的語言，而不是網站的 `Accept-Language`。目前介面只提供英文與繁體中文。Fennevia 不會另外提供語言選擇器。

- Firefox 介面為任何中文（`zh`、`zh-Hant`、`zh-Hans`、`zh-TW`、`zh-CN` 及其他 `zh-*`）時，**目前一律使用繁體中文**，因為尚未提供簡體中文文案。
- 其他 Firefox 介面語言則使用英文。

Firefox 原生選單、通知與工具列 widget 名稱仍跟隨 Firefox 本身。

## 重要限制

- Fennevia 使用 Mozilla 不保證穩定的 Firefox 內部介面。
- Firefox 正常更新後，可能進入尚未測試的版本。較新版本可能讓介面故障。你可以在安裝程式警告後繼續使用，或保持停用／移除。確認安裝並不是支援承諾。
- 目前沒有自動更新、程式碼簽署或可驗證建置／發行證明（attestation），亦未完成獨立安全審計。
- 目前發行版只支援 Windows，並不代表穩定或長期支援承諾。
- 書籤編輯、完整下載管理、進階原生網址列功能及擴充套件整合仍可透過 Firefox 完整原生介面使用。

## 保留主觀結構，提供有限度自訂

Fennevia 仍按照作者的「以內容為中心」產品方向設計。四個固定邊緣主體、平時隱藏的行為、共用顯示控制、原生功能擁有權邊界及整體互動層級，都是刻意的產品決定；面板內的元件與有限度巢狀幾何則可重新組合。

Fennevia 自訂模式可以把支援的專案功能與 Firefox 工具列元件放到任何邊緣，以有限深度的橫列／直欄與包裝元件組合、切換主功能方向、獨立啟用左／右／下方面板，並選擇允許相容控制項出現在多個位置。拖曳時會在實際插入位置顯示預覽，接近面板邊緣時自動捲動；元件庫亦可搜尋並按主要功能、Fennevia、Firefox 或版面元件篩選。網址列／網站信任、分頁／新分頁、書籤／顯示書籤，以及下載狀態／顯示下載會先以相鄰的主元件與伴隨操作呈現。可選的「指南」分頁會解釋四邊的排列方向、包裝元件、結構空白、實用組合、編輯方式與復原。選取已放置的元件時，四個邊緣共用一個浮動設定面板；它不會撐大橫列／直欄，會避開中央自訂面板，選取另一個元件時也不會疊出第二個設定面板。拖曳任何 widget 時，它會保持掛載與選取狀態，但暫時淡出並讓出指標命中，讓下方的精確落點可以接收拖放；終止後由同一套拖曳生命週期恢復。關閉後會維持關閉並把焦點還給元件；自訂模式期間每個可編輯元件都會持續顯示藍色邊界，滑鼠停留與選取時會加強，但邊界只覆畫在真實元件盒內，不會改變元件尺寸。已放置的網址列可選擇是否把既有網站安全狀態按鈕整合在同一個膠囊內，分頁列則可選擇是否在最後一個分頁後顯示新增分頁按鈕；這些設定只套用到該元件實例，並不是任意 CSS。它亦可調整有限度、儲存在設定檔內的面板／視窗背景、文字、邊框、飽和度、陰影、動效、移入網頁與離開瀏覽器視窗時各自的隱藏時間、暫時顯示時間、可設為零以隱藏的快速鍵提示時間，以及邊緣觸發區厚度。它刻意不是通用 CSS 編輯器、任意指令載入器、擴充平台或無限制的介面產生器。

當 Firefox 視窗變窄時，Fennevia 會重新排列四個面板。下方面板使用獨立全寬車道；單一側面板會加寬，但仍保留明確的網頁內容走廊，方便滑鼠離開並觸發自動隱藏；兩側同時顯示時則會分欄而不重疊。只有通常需啟用可縮小視窗設定才會到達的超窄層級，才允許單一側面板使用全部可用寬度。焦點自動化驗證已完成，真實 Firefox 窄視窗矩陣仍待執行。

## 文件

根目錄 README 刻意只保留公開、面向一般使用者的資訊。更深入的內容按讀者類型整理：

- [文件導覽（英文）](docs/README.md)
- [目前專案狀態（英文）](docs/current-status.md)
- [技術概覽及目前工程進度（英文）](docs/technical-overview.md)
- [架構（英文）](docs/architecture.md)
- [測試與復原（英文）](docs/testing-and-recovery.md)
- [Firefox 更新流程（英文）](docs/firefox-update-workflow.md)
- [安全與私隱（英文）](docs/security-and-privacy.md)
- [參與開發（英文）](CONTRIBUTING.md)

歷史相容性研究及驗證紀錄放在 [`docs/research/`](docs/research/)。這些文件描述當時實際測試的里程碑，不會被改寫成好像較後期功能當時已經存在。

## 授權

Fennevia 的原創源碼、文件及專案產生的輸出採用 [MPL-2.0](LICENSE)。

第三方內容仍受各自授權條款約束，詳情請參閱 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 及[授權與來源政策](docs/licensing-and-provenance.md)。
