# 彤彤的夜间旅程

独立制作的全屏互动剧情网页：从一张写着「彤彤」的车票出发，经过夜间列车、第七码头与月光海边，拆开一封信，最后停在安静的海面。项目为纯静态站点，运行时零依赖。

## 直接访问

**公网 HTTPS 链接：**

https://handsomeliu-oss.github.io/night-tide-0717/

该链接由 GitHub Pages 托管，无需登录、无需安装应用，不依赖本机或局域网。把链接发送到微信聊天窗口即可打开。

## 项目结构

```text
index.html              单页入口与全屏场景结构
styles.css             日系电影感视觉、手机竖屏与安全区适配
art.js                 Canvas 星空、海面、列车窗外夜景与转场粒子
audio.js               原创配乐双轨淡入淡出、音效与首次手势解锁
app.js                 剧情状态机、信件分页、结尾时间线与重玩
assets/                分享封面、M4A 配乐与 WAV 回退音频
docs/                  部署说明、测试报告、公网审计与原文底稿
screenshots/           真实浏览器逐幕截图（桌面 1440×900、手机 390×844）
scripts/               本地服务、构建、信件校验、音频生成与公网审计
tests/                 Playwright 完整剧情、兼容性、弱网与截图测试
dist/                  执行 npm run build 后生成的可部署目录
```

## 本地启动

需要 Node.js 20 或更新版本。项目没有运行时 npm 依赖。

```bash
npm start
```

打开 `http://localhost:4173`。macOS 也可双击 `start-local.command`，Windows 可双击 `start-local.bat`。仅调试局域网手机访问时，可使用 `http://<电脑局域网地址>:4173`；发送给彤彤请使用上面的公网 HTTPS 地址。

## 构建与校验

```bash
npm ci
npm run verify:letter
npm run build
```

`npm run verify:letter` 会将 `app.js` 中的 11 页信件与 `docs/letter-source.txt` 逐字比对。`npm run build` 会在 `dist/` 生成可独立部署的静态站点。

## 测试与重玩

首次安装测试依赖：`npm ci && npx playwright install chromium webkit`。

```bash
npm run test:compat
npm run test:journey
npm run screenshots
npm run audit:deployed
npm run test:deployed
```

测试覆盖 Chromium 桌面、系统 Chrome、Android 微信 UA 手机视口、iPhone 微信 UA 的 WebKit 手机视口、320×568 小屏、后台返回、刷新重玩、逐页信件原文、弱网延迟和音频手势解锁。具体结果与限制见 `docs/TEST_REPORT.md` 和 `docs/WECHAT_TEST_REPORT.md`。

## 部署说明

当前线上版本通过 GitHub Pages 的 `main` 分支根目录直接发布，仓库包含 `.nojekyll`。更新后推送到 `main` 即自动重新构建；无需服务器、数据库或付费 API。完整步骤、静态平台迁移方式及真机验收步骤见 `docs/DEPLOY.md`。

## 交付文档

- `docs/DEPLOY.md`：公网地址、启动、部署与手机验收说明
- `docs/TEST_REPORT.md`：本地多浏览器、完整剧情、弱网与截图测试报告
- `docs/WECHAT_TEST_REPORT.md`：公网实测、微信环境兼容与真机测试边界
- `docs/OPEN_SOURCE_REVIEW.md`：开源方案调研、许可证与选用结论
- `docs/deployed-audit.json`：DNS、TLS、HTTPS 跳转、响应头与静态资源审计结果
- `screenshots/README.md`：52 张真实运行截图索引

## 内容与隐私

- 页面只在剧情需要的位置出现文字，没有项目名称、开发者信息、操作教程或无关英文装饰。
- 不要求登录，不收集或上传个人信息，不包含统计、追踪或第三方请求。
- 所有画面由 HTML、CSS、SVG 与 Canvas 原创绘制；两段配乐由本地脚本合成；没有使用外部模板、图片或音乐素材。
