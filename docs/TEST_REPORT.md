# 自动化测试与截图报告

测试日期：2026-12-18（Asia/Shanghai）  
测试目录：`/Users/shensinian/tongtong-night-journey`  
环境：macOS 15.6.1（24G90）、Node.js 26.0.0、npm 11.12.1、Playwright 1.60.0、Google Chrome 159.0.8154.109

## 结论摘要

| 项目 | 实际命令 | 真实结果 |
| --- | --- | --- |
| 信件原文逐字校验 | `npm run verify:letter` | 通过：11 页、19 个段落、共 926 个字符，与 `docs/letter-source.txt` 逐字一致 |
| 本地最终代码完整矩阵 | `npx playwright test tests/compatibility.spec.js tests/journey.spec.js --workers=2 --reporter=list` | **29 passed**，耗时 4.2 分钟，0 失败、0 跳过 |
| `dist/` 独立构建测试 | `BASE_URL=http://127.0.0.1:4180/ npx playwright test tests/compatibility.spec.js tests/journey.spec.js --project=chromium-desktop --project=webkit-wechat-ios --workers=2 --reporter=list` | **12 passed**，耗时 2.0 分钟，0 失败 |
| 正式截图生成 | `npm run screenshots` | **2 passed**，耗时 3.2 分钟；生成 52 张 PNG |
| 公网版本测试 | `npm run test:deployed` | **23 passed**，耗时 3.4 分钟；详见 `docs/WECHAT_TEST_REPORT.md` |
| 依赖漏洞扫描 | `npm audit` | 0 个漏洞（info/low/moderate/high/critical 均为 0） |

所有运行页面测试都会收集 `console.error`、`pageerror`、失败网络请求和 4xx/5xx 响应，并在测试末尾断言为空。最终矩阵与公网测试均未出现控制台错误、失败请求或坏响应。

## 真实浏览器矩阵

| Playwright 项目 | 实际引擎 | 视口 / 设备设置 | 本矩阵通过数 |
| --- | --- | --- | ---: |
| `chromium-desktop` | Chromium 148.0.7778.96 | 1440×900，桌面输入 | 6 |
| `chrome-stable-desktop` | 本机 Google Chrome 159.0.8154.109 | 1440×900，系统稳定版 Chrome | 5 |
| `chromium-wechat-android` | Chromium 148（触摸模拟） | 390×844，DPR 2，Android 14 / 微信 8.0.56 UA | 6 |
| `webkit-wechat-ios` | WebKit 26.4（触摸模拟） | 390×844，DPR 2，iPhone iOS 18 / 微信 8.0.50 UA | 6 |
| `chromium-small-320` | Chromium 148（触摸模拟） | 320×568，DPR 2，小屏竖屏 | 6 |
| **合计** |  |  | **29** |

说明：`chrome-stable-desktop` 在配置中只运行兼容性测试；完整剧情测试在桌面 Chromium、Android 微信 UA、iPhone 微信 UA WebKit 与 320×568 小屏四个项目运行。

## 完整剧情测试覆盖

`tests/journey.spec.js` 在每个适用项目中执行同一条真实主线，主要断言如下：

- 第一幕：标题为「彤彤」，车票含名字、起点「偶然」与终点「第七码头」；点击车票后进入列车，场景获得激活状态。
- 第二幕：未探索时点击到站被阻止；车窗、茶盏、旧书三个物件均有独立揭示状态和文案；至少探索两件后到站按钮才就绪。
- 第三幕：钟与灯塔各自可触发；第 1–6 级台阶不可直接通关；打开纸条、验证线索原文并关闭后七级台阶点亮；仅第 7 级进入暖色海边。
- 第四幕：信封可见文字只有「彤彤，展信安。」，提示为「轻触信封」；点击后经历封蜡开启与信纸展开，随后进入同一场景的信纸阅读。
- 信件：浏览器状态中的 11 页文本与 `docs/letter-source.txt` 全量逐字比对；逐页检查实际 DOM 文本；每页检查 `scrollHeight <= clientHeight`、所有文字块在纸张与视口内、缩放系数不低于 0.74；全程调用滚动与滚轮后仍停在 `(0, 0)`。
- 留白与结尾：最后一页仍需点击「继续」；信纸先淡出并进入安静停顿；问候语与最终句各自由 `aria-hidden`、可见类和文案断言；测试实测问候显示不少于 6000ms、最终句显示不少于 8200ms，两句之间不重叠；最终句离开后计算样式为 `opacity: 0`、`visibility: hidden`，画面进入 `is-calm` 并出现重玩按钮。
- 重玩与刷新：重玩后场景、物件、纸条、台阶、信件、按钮、到站提示和初始文案全部复位；再次点击车票可从零重走；刷新后回到第一幕且可交互。
- 结尾文案保持 3 行视觉节奏，依次为「虽然我们认识的时间很短，」「但是因为你，」「我会开始期待明天。」；三段以无空白 `<span>` 连接，`textContent` 仍与最终句逐字一致。

## 兼容性、音频与加载覆盖

`tests/compatibility.spec.js` 在五个项目中验证：

1. **首次加载与文案**：首次手势前不请求任何 M4A/WAV/MP3；CSS、三个本地脚本全部同源加载；首屏可见文案含「彤彤」「轻触车票」，不含拉丁字母或项目说明、开发者、旧项目与旧玩法词汇；标题和描述仅为「彤彤」「彤彤，展信安。」；`viewport-fit=cover`、安全区环境变量与内容安全策略存在。
2. **首次手势与声音控制**：点击车票即开启列车配乐并本地加载 `night-train` 音频，`currentTime` 继续前进；右上声音按钮首次点击直接开启；再次点击静音，配乐在淡出后暂停；第三次点击恢复并继续前进；进入码头后海水配乐淡入、列车配乐淡出，音量关系符合预期。
3. **切页、返回与刷新**：先打开另一页面并切回前台，原页面仍处于列车幕、已探索车窗状态保留、Canvas 尺寸正常、背景非白色、页面未锁死，可继续探索并到站；刷新后完整重置到第一幕。
4. **弱网**：拦截所有请求，每个资源人为增加 260ms 延迟；首屏仍可完成加载并进入车票，首屏请求列表仍不含音频；点击车票后配乐按需加载并真实播放。
5. **移动环境**：校验视口尺寸、声音与重玩触摸目标不小于 40px、车票实际包围盒不小于 240×180px、CSS 规则已加载、微信 UA 与触摸能力符合当前测试项目，并验证页面不可滚动。

## `dist/` 独立构建验证

执行 `npm run build` 后，`dist/` 共 17.49 MB（包含 M4A 与 WAV 回退音频）。以 `node scripts/serve.mjs --root dist --port 4180` 独立托管，再对 `http://127.0.0.1:4180/` 执行桌面 Chromium 与 iPhone 微信 UA 的 WebKit 完整兼容性及主线测试，结果为 **12 passed (2.0m)**。这确认交付目录不依赖仓库根目录的其他文件或任何开发服务器能力。

## 截图记录

`npm run screenshots` 仅运行 `chromium-desktop` 与 `chromium-wechat-android` 两个项目，逐个阶段等待真实状态后直接截图，不使用整页拼接：

- 桌面：26 张，1440×900，DPR 1。
- 手机竖屏：26 张，390×844，DPR 2，导出 780×1688。
- 总计：52 张，保存在 `screenshots/`，逐项索引见 `screenshots/README.md`。

截图覆盖：车票、列车、车窗惊喜、三物件探索完成、码头、灯塔、纸条、七级台阶、暖色信封、拆信过程、11 页信纸、信纸淡出、安静停顿、单独问候、最终句、安静海面与重玩按钮。

## 已知边界

- 自动化手机环境是真实 Chromium/WebKit 引擎配合微信 UA、触摸事件、手机视口与 DPR 模拟，不是实体手机上的微信应用容器。
- 实体 iPhone/Android 微信真机测试未在当前环境执行，原因、未覆盖项和可执行验收清单见 `docs/WECHAT_TEST_REPORT.md`。本报告不把模拟结果写成真机结果。
- 所有测试只针对当前项目，不修改或覆盖此前的网页项目。
