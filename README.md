# Edge Deck

一款**开源、配置驱动、Google Antigravity 风格**的 Microsoft Edge 自定义新标签页扩展（Manifest V3）。

主打**一屏聚焦、快捷键零延迟操作、可视化与配置文件统一**，集成了弹性并行多引擎搜索、AI 快捷入口与每日自动更新的 **Artificial Analysis LLM Intelligence Index** 排行榜。

---

## 核心特性

### 1. Antigravity 浅色微光美学 & 清晰底块分区
- **氛围背景**：柔和蓝紫青极光网格 + 精细点阵 + 轻量级失重漂浮微粒（支持鼠标交互排斥），可在设置中切换 `Antigravity 微光微粒 / 静态极光网格 / 极简点阵`，或直接填入自定义壁纸 URL。
- **单屏磨砂底块布局**：通过三大独立大圆角磨砂玻璃底块清晰划分「搜索栏」「AI 快捷图标」「LLM 榜单」，无冗余顶栏干扰，一屏完整呈现。
- **极简悬浮设置入口**：自定义入口收为页面最右上角独立悬浮图标，与主内容区完全解耦。

### 2. 弹性伸缩并行搜索栏
- 默认并排展示 **Bing**、**Google**、**GitHub** 三个独立搜索框（支持自由增删任意引擎）。
- **聚焦拉长 + 其余挤短动画**：聚焦任一搜索框时，该输入框平滑弹性拉宽，其余两个自动收缩挤短；失焦自动回弹等宽。
- **地址栏焦点穿透**：打开新标签页（`Ctrl + T`）默认直接进入页面并自动激活首个搜索框（Bing），无需二次刷新即可开打字，随时按 `Alt + 1 / 2 / 3` 零延迟切换引擎（可在设置中关闭该行为）。

### 3. 极简正方形 AI 快捷入口
- 默认内置 **ChatGPT**、**Gemini**、**DeepSeek**，采用官方高清透明底 PNG 图标，本地打包零延迟。
- 自定义新增任意其他网站时，自动按 **128px 高清图标 → 站点 `apple-touch-icon` → Edge 原生 `_favicon` 本地缓存 → 首字母徽标** 级联解析。

### 4. Artificial Analysis Intelligence Index 榜单（双模式）
- **官网原图模式（默认）**：
  - 仓库内置 GitHub Actions 定时任务（每天北京时间 08:00 自动运行），自动从 [Artificial Analysis](https://artificialanalysis.ai/models#artificial-analysis-intelligence-index-chart) 获取最新高清原版榜单图并更新至 `snapshots/aa-intelligence-index.png`；
  - 扩展端直接按天拉取展示，清晰大图一屏尽览，同时支持本地手动上传官网 PNG。
- **交互竖柱图模式**：
  - 支持填写 Artificial Analysis 免费官方 **Data API v2 Key**，本地定时缓存（默认 6 小时）秒开渲染；
  - 支持切换 `Index / Speed / Price` 指标、筛选 `All / Proprietary / Open Weights`，鼠标悬停展示完整模型参数卡片。

### 5. 可视化修改与配置文件完全统一
- 点击右上角设置图标或按 `,` 打开可视化配置抽屉，可随时修改搜索栏、AI 图标、背景氛围、AA 榜单模式、自定义 CSS。
- 底层基于单一 **Zod JSON Schema**，支持 **RAW JSON 实时编辑** 与 **一键导入 / 导出 `edge-deck.config.json`**；导出的 JSON 可直接覆盖 [src/config/defaultConfig.json](src/config/defaultConfig.json) 提交到 Git，实现个人定制与开源配置无缝同步。

---

## 快捷键一览

| 快捷键 | 功能 |
| :--- | :--- |
| `Ctrl + T` | 打开新标签页并自动聚焦默认搜索框（Bing） |
| `Alt + 1 / 2 / 3` | 零延迟切换并拉长第 1 / 2 / 3 个搜索框（Bing / Google / GitHub） |
| `/` | 聚焦首个搜索框（非输入状态下） |
| `Enter` / `Ctrl + Enter` | 当前页搜索 / 新标签页搜索 |
| `Esc` | 清空当前搜索词并取消聚焦（恢复等宽） |
| `,` | 打开右上角自定义配置抽屉（非输入状态下） |
| `Ctrl + L` | 回到 Edge 浏览器地址栏输入网址 |

> 可在 `edge://extensions/shortcuts` 中查看或修改浏览器级扩展快捷键。

---

## 安装与使用

### 方式一：本地构建安装（适合自己二次开发）

环境要求：Node.js 20+（推荐 LTS）。

```bash
git clone git@github.com:rak114/m-edge-desk.git
cd m-edge-desk
npm install
npm run build
```

加载到 Microsoft Edge：
1. 地址栏打开 `edge://extensions/`
2. 开启左下角 **「开发人员模式」**
3. 点击 **「加载解压缩的扩展」**，选中项目生成的 `dist/` 目录
4. 按 `Ctrl + T` 新建标签页即可使用

> 如需让启动 Edge 时也默认打开本页面，可在 `edge://settings/startHomeNTP` 中将「Microsoft Edge 启动时」设为 **「打开新标签页」**。

### 方式二：免本地装 Node，走 GitHub Actions 自动打包

1. Fork 本仓库，可直接在线编辑 [src/config/defaultConfig.json](src/config/defaultConfig.json) 定制默认配置；
2. 推送到 `main` 分支后，[.github/workflows/build.yml](.github/workflows/build.yml) 会在云端自动编译并在 **Actions** 产物中生成 `edge-deck-extension.zip`（推送 `v*` tag 会自动发布到 Releases）；
3. 下载 `.zip` 解压后按上面步骤在 Edge 中「加载解压缩的扩展」即可。

---

## 每日自动更新 Artificial Analysis 官网原图

仓库已内置自动化流水线：
- 工作流：[.github/workflows/update-aa-chart.yml](.github/workflows/update-aa-chart.yml)
- 抓图脚本：[scripts/capture-aa-chart.mjs](scripts/capture-aa-chart.mjs)
- 产出路径：`snapshots/aa-intelligence-index.png`

启用说明：
1. 推送代码到你的公开 GitHub 仓库后，在 **Actions → Daily Update AA Intelligence Index Chart** 点击 **Run workflow** 即可手动抓取第一张图；
2. 之后每天 **北京时间 08:00（UTC 00:00）** 会自动更新并提交最新榜单图；
3. 在扩展「自定义 → AA 榜单 API → 每日官网原图快照 URL」中填入你的仓库图片地址：
   ```text
   https://raw.githubusercontent.com/<你的用户名>/<仓库名>/main/snapshots/aa-intelligence-index.png
   ```

---

## 技术栈与目录结构

- **技术栈**：React 19 · TypeScript · Vite 6 · Tailwind CSS v4 · Zod · Lucide Icons · Chrome Extension Manifest V3

```text
├── .github/workflows/
│   ├── build.yml                 # 自动编译扩展并打包 zip / 发布 Release
│   └── update-aa-chart.yml       # 每日定时抓取 AA 官网最新 Intelligence Index 高清图
├── public/
│   ├── manifest.json             # Manifest V3 扩展清单（newtab / commands / favicon / storage）
│   ├── background.js             # Service Worker：地址栏焦点释放与 Alt+1/2/3 全局快捷键
│   └── icons/                    # 扩展图标与本地打包的官方 AI 品牌高清 PNG
├── scripts/
│   └── capture-aa-chart.mjs      # Playwright 抓图脚本（优先触发官网下载，自动兜底 2x 截图）
├── snapshots/
│   └── aa-intelligence-index.png # 每日自动更新的 AA 官网高清榜单快照
└── src/
    ├── config/
    │   ├── schema.ts             # Zod 单一配置 Schema 与类型定义
    │   └── defaultConfig.json    # 默认配置文件（支持导出覆盖）
    ├── services/
    │   ├── storage.ts            # chrome.storage.local / localStorage 双环境适配层
    │   └── artificialAnalysis.ts # Artificial Analysis API v2 客户端与本地缓存
    └── components/
        ├── AmbientBackdrop.tsx   # Antigravity 漂浮微粒背景 Canvas
        ├── SearchDeck.tsx        # 弹性伸缩并行搜索栏
        ├── QuickLaunch.tsx       # 正方形 AI 快捷图标区
        ├── IntelligenceChart.tsx # AA 双模式榜单（官网原图快照 / 纯 SVG 交互竖柱图）
        ├── BrandIcons.tsx        # 官方高清图标与多级 Favicon 解析
        └── ConfigDrawer.tsx      # 可视化配置抽屉 & RAW JSON 同步编辑器
```

---

## 致谢与数据来源

- LLM 排行榜数据与图表来源：[Artificial Analysis](https://artificialanalysis.ai/)
- 预置 AI 品牌高清图标来源：[@lobehub/icons](https://github.com/lobehub/lobe-icons)
