# EDGE://DECK

一个**开源、配置驱动、极客控制台风格**的 Microsoft Edge 自定义新标签页（Manifest V3 扩展）。

## 核心特性

- **并行多引擎搜索槽**：默认并行展示 `Bing`、`Google`、`GitHub` 三个独立搜索框（按 `1 / 2 / 3` 瞬间聚焦，`Enter` 搜索，`Ctrl+Enter` 新标签打开）。
- **AI 快速跳转 Launchpad**：内置 `ChatGPT`、`Gemini`、`DeepSeek` 快捷入口（支持 `Alt+1 / Alt+2 / Alt+3` 键盘直达，随时增删）。
- **Artificial Analysis Intelligence Index 实时榜单**：
  - 对接 [Artificial Analysis Data API v2](https://artificialanalysis.ai/)（免费注册获取 `x-api-key`）；
  - 本地定时缓存（默认 6 小时），每次开新标签页毫秒级秒开；
  - 支持在 **Geek Dark（极客暗黑风）** 与 **AA Light（官网经典明亮柱状图风）** 之间一键切换；
  - 支持切换 `Intelligence Index / Output Speed / Blended Price`、按 `All / Open / Closed` 及点击厂商图例筛选。
- **可视化配置与配置文件完全统一**：
  - 点击右上角 `CONFIG`（或按 `,`）可视化修改所有内容；
  - 底层对应单一 JSON Schema，支持实时编辑 `RAW JSON` 以及**一键导出/导入 `edge-deck.config.json`**；
  - 导出的文件可直接覆盖 `src/config/defaultConfig.json`，便于提交 Git 或开源分享。

---

## 本地构建与安装到 Edge

### 1. 安装依赖并打包

```bash
npm install
npm run build
```

打包完成后会生成 `dist/` 目录。

### 2. 加载到 Microsoft Edge（30 秒完成）

1. 在 Edge 地址栏打开 `edge://extensions/`
2. 打开左下角的 **「开发人员模式」**
3. 点击 **「加载解压缩的扩展」**，选择本项目的 `dist/` 目录
4. 按 `Ctrl + T` 新建标签页即可看到 `EDGE://DECK`！

### 3. 绑定 Artificial Analysis 免费实时榜单

1. 访问 [Artificial Analysis Insights](https://artificialanalysis.ai/insights) 免费注册并生成一个 API Key；
2. 在新标签页点击顶栏 `AA: DEMO · 绑定 Key` 或右上角 `CONFIG → AA 榜单 API`；
3. 填入你的 API Key 并点击 **「保存并同步榜单」**。

---

## 开源二次开发

- 修改默认配置：编辑 [src/config/defaultConfig.json](src/config/defaultConfig.json)（或可视化改完后导出覆盖）。
- 本地开发预览：`npm run dev`（普通浏览器中自动回退 `localStorage` 持久化，支持热更新）。
- 扩展实时监听编译：`npm run build:watch`。
