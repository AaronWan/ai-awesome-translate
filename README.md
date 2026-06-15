# AI Awesome Translate

一个轻量级、开源的 AI 翻译 Chrome 扩展插件。只需配置 LLM API Key 即可使用，结合了 **划词翻译** 和 **全页双语对照翻译** 两大核心功能。

## 功能特性

- **划词翻译** — 选中网页上任意文本，点击悬浮图标即可翻译，灵感来源于 OpenAI Translator
- **全页双语对照** — 一键翻译整个页面，原文与译文交替排列，灵感来源于沉浸式翻译
- **多 LLM 支持** — 支持 6 种主流大模型提供商，也支持任意 OpenAI 兼容 API
- **Shadow DOM 隔离** — 翻译气泡使用 Shadow DOM 封装，不受宿主页面样式干扰
- **零依赖** — 纯原生 HTML/CSS/JavaScript，无任何框架或库依赖
- **隐私安全** — 不收集任何用户数据，API Key 仅存储在本地

## 支持的 LLM 提供商

| 提供商 | 默认模型 | API 格式 |
|--------|----------|----------|
| **OpenAI** | gpt-4o-mini | OpenAI Chat Completions |
| **Anthropic Claude** | claude-sonnet-4-20250514 | Anthropic Messages (支持自定义 baseUrl) |
| **Google Gemini** | gemini-2.0-flash | Gemini generateContent |
| **DeepSeek** | deepseek-chat | OpenAI 兼容 |
| **Alibaba Qwen** | qwen-turbo | OpenAI 兼容 |
| **Custom** | 自定义 | OpenAI 兼容 (可配置 Endpoint) |

> **提示**: Claude 提供商支持 `baseUrl` 配置，可兼容 MiniMax 等提供 Anthropic 兼容 API 的服务（例如 `https://api.minimaxi.com`）。

## 安装方式

### 本地开发加载

1. 下载或克隆本仓库：
   ```bash
   git clone https://github.com/your-username/ai-awesome-translate.git
   ```

2. 打开 Chrome 浏览器，访问 `chrome://extensions/`

3. 开启右上角的 **开发者模式**

4. 点击 **加载已解压的扩展程序**，选择项目根目录

5. 点击工具栏中的扩展图标 → **Settings** → 配置 API Key

### 从 Chrome Web Store 安装

*(即将发布)*

## 使用指南

### 1. 配置 API Key

首次使用需先配置 LLM 提供商：

1. 点击工具栏中的扩展图标
2. 点击底部的 **Settings** 链接
3. 在设置页面中：
   - 选择你的 LLM **提供商**（如 OpenAI、Claude、Gemini 等）
   - 输入对应的 **API Key**
   - 选择要使用的**模型**
   - 如果是自定义提供商或使用 MiniMax 等第三方 API，填写 **Base URL**
4. 点击 **Test Connection** 验证配置是否正确
5. 设置会自动保存

### 2. 划词翻译

1. 在任意网页上选中一段文本
2. 选中区域右上方会出现一个紫色翻译图标
3. 点击该图标
4. 翻译结果会显示在悬浮气泡中，包含原文和译文
5. 气泡中提供复制按钮，可一键复制译文

### 3. 全页双语翻译

1. 点击工具栏中的扩展图标，打开 Popup
2. 选择源语言和目标语言（默认：自动检测 → 简体中文）
3. 点击 **Translate This Page** 按钮
4. Popup 中会显示翻译进度（已完成/总数、百分比、失败数）
5. 页面顶部会显示进度条
6. 每个段落翻译完成后，译文会立即插入到原文下方（紫色边框区分）
7. 翻译完成后，可点击 **Stop & Remove Translations** 移除所有译文
8. 快捷键：**Alt+T** 可直接触发全页翻译

### 4. 测试连接

在设置页面底部的 **Test Connection** 区域：

1. 点击 **Test** 按钮
2. 插件会使用当前配置发送一条测试消息 "Hello, this is a test."
3. 显示翻译结果、耗时等信息
4. 如果失败，会显示具体错误信息，方便排查

## 项目结构

```
ai-awesome-translate/
├── manifest.json              # 扩展清单 (Manifest V3)
├── icons/                     # 扩展图标
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── background/
│   └── service-worker.js      # 后台服务 (API 调用中心)
├── content/
│   ├── content.js             # 内容脚本主入口
│   ├── selection.js           # 划词检测模块
│   ├── bubble.js              # 翻译气泡 UI (Shadow DOM)
│   ├── page-translator.js     # 全页翻译引擎
│   └── content.css            # 注入页面样式
├── popup/
│   ├── popup.html             # 弹出窗口
│   ├── popup.js
│   └── popup.css
├── options/
│   ├── options.html           # 设置页面
│   ├── options.js
│   └── options.css
├── lib/
│   ├── providers/             # LLM 适配器层
│   │   ├── base.js            # 基类 (buildPrompt, validate)
│   │   ├── openai.js
│   │   ├── claude.js
│   │   ├── gemini.js
│   │   ├── deepseek.js
│   │   ├── qwen.js
│   │   └── custom.js
│   ├── translator.js          # 翻译调度器 (工厂模式)
│   ├── storage.js             # 配置存储工具
│   └── i18n.js                # 国际化
├── _locales/
│   ├── en/messages.json
│   └── zh_CN/messages.json
└── README.md
```

## 架构设计

### 核心架构

```
┌─────────────┐     chrome.runtime.sendMessage     ┌──────────────────┐
│ Content Script│ ──────────────────────────────────→ │ Service Worker   │
│ (划词/全页)   │ ←────────────────────────────────── │ (API 调用中心)    │
└─────────────┘     translation result              └──────────────────┘
                                                           │
       ┌──────────────┐    chrome.storage.sync        ┌────┴─────┐
       │ Popup        │ ──────────────────────────→   │ Providers│
       │ (快捷操作)    │    chrome.storage.local       │ (6种LLM) │
       └──────────────┘ ←─ polling (500ms) ──         └──────────┘
                                              │
       ┌──────────────┐                       │
       │ Options      │    chrome.storage.sync│
       │ (设置页面)    │ ─────────────────────→┘
       └──────────────┘
```

### 关键设计决策

1. **API 调用在 Background Service Worker 执行** — 避免页面 CSP (Content Security Policy) 限制，所有 LLM API 请求统一走 background。

2. **LLM 适配器采用工厂模式** — `BaseProvider` 定义统一接口 `translate(text, sourceLang, targetLang)`，各提供商继承实现。`translator.js` 根据配置自动选择适配器。

3. **翻译气泡使用 Shadow DOM** — 完全隔离宿主页面样式，确保在任何网站上都有一致的显示效果。

4. **进度通信使用 Storage 轮询** — Content Script 将进度写入 `chrome.storage.local`，Popup 每 500ms 轮询一次读取。之所以不用 `sendMessage` 或 `storage.onChanged`，是因为在 MV3 中这些方式在跨上下文场景下不可靠。

5. **全页翻译使用 TreeWalker 遍历** — 高效遍历 DOM 树，按块级元素聚合文本，跳过 `<script>`、`<style>`、`<code>` 等不需要翻译的标签。

6. **并发控制** — 全页翻译最多 5 个并行请求，逐段渲染（不等待全部完成），提升用户体验。

7. **Anthropic 扩展思维格式兼容** — Claude 适配器遍历响应 `content` 数组寻找 `text` 类型块，兼容 MiniMax 等返回 thinking block 的服务。

## 创建过程中的关键问题与解决

### 1. `importScripts` 在 module worker 中不可用

**问题**: Manifest V3 的 `background.service_worker` 配置了 `"type": "module"` 后，`importScripts()` 会报错。

**解决**: 移除 `"type": "module"`，使用传统的 `importScripts()` 加载所有 provider 脚本。

### 2. Options 页面被广告拦截器阻止

**问题**: 使用 `options_page` 配置时，页面 URL 会被部分广告拦截器识别并阻止（`ERR_BLOCKED_BY_CLIENT`）。

**解决**: 改用 `options_ui` 配置项并设置 `"open_in_tab": true`，同时将 `chrome.runtime.openOptionsPage()` 替换为 `chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') })`。

### 3. `runtime.lastError: Could not establish connection`

**问题**: Popup 通过 `sendMessage` 与 content script 或 background 通信时，如果对方尚未加载（如 `chrome://` 页面、service worker 休眠），会抛出此错误。

**解决**:
- Popup 直接从 `chrome.storage.sync` 读取设置，不依赖 background
- 发送翻译命令前先检查 content script 是否可达，不可达则提示用户刷新页面
- 进度更新改用 storage 轮询

### 4. MiniMax 返回空翻译结果

**问题**: MiniMax 使用 Anthropic 兼容 API，但响应中 `content[0]` 是 thinking block（无 `text` 字段），实际翻译在 `content[1].text` 中。

**解决**: Claude 适配器遍历整个 `content` 数组，取最后一个包含 `text` 字段的块作为翻译结果。同时为所有 provider 添加空结果诊断（输出原始 JSON 帮助排查）。

### 5. `chrome.storage.session` 在 Content Script 中不可用

**问题**: 最初使用 `chrome.storage.session` 报告翻译进度，但该 API 在 content script 中静默失败。

**解决**: 改用 `chrome.storage.local`。

### 6. 跨上下文 Storage 事件不可靠

**问题**: `chrome.storage.onChanged` 事件在 content script 和 popup 之间传递不可靠，导致进度无法更新。

**解决**: 改用 500ms 间隔的 `setInterval` 轮询 `chrome.storage.local`。

## 发布到 Chrome Web Store

1. 访问 [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. 使用 Google 账号注册开发者，支付 $5 一次性注册费
3. 打包扩展为 zip 文件（排除 `.git`、`node_modules` 等无关文件）：
   ```bash
   cd ai-awesome-translate
   zip -r ../ai-awesome-translate.zip . -x ".*" -x "__MACOSX/*"
   ```
4. 在 Developer Dashboard 点击 **新建项目**，上传 zip 文件
5. 填写扩展描述、截图、分类等信息
6. 提交审核（通常 1-3 个工作日）

## 改进建议

### 短期优化

- **流式翻译 (Streaming)** — 支持 SSE 流式输出，长文本翻译时逐字显示，减少等待感
- **翻译缓存** — 将已翻译的文本缓存到 `IndexedDB`，避免重复翻译浪费 API 调用
- **右键菜单翻译** — 选中文本后右键菜单添加"AI 翻译"选项
- **自动检测页面语言** — 根据页面 `<html lang>` 属性或内容自动判断源语言

### 中期增强

- **翻译记录** — 保存翻译历史，支持查看和搜索过往翻译
- **PDF 翻译** — 支持 PDF 页面的双语对照翻译
- **更多语言** — 扩展支持的语言列表，增加泰语、越南语、印地语等
- **自定义样式** — 允许用户自定义译文的字体、颜色、背景等样式
- **快捷键自定义** — 支持用户自定义键盘快捷键

### 长期方向

- **Firefox / Edge 适配** — 支持更多浏览器平台
- **团队共享配置** — 支持导出/导入配置，方便团队统一使用
- **术语表** — 支持自定义专业术语对照表，提升专业领域翻译准确度
- **对比模式** — 支持多个 LLM 同时翻译并对比结果

## 技术栈

- Chrome Extension Manifest V3
- 纯 HTML / CSS / JavaScript（零依赖）
- Shadow DOM（气泡 UI 样式隔离）
- Chrome Storage API（设置同步 + 进度通信）
- TreeWalker API（DOM 遍历）

## 隐私声明

- 本扩展**不收集**任何用户数据
- API Key 仅存储在 Chrome 本地 sync storage 中
- 翻译请求直接发送到你配置的 LLM 提供商，不经过任何第三方服务器
- 无广告、无追踪、无分析

## License

MIT
