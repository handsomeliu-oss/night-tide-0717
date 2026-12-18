# 公网部署与微信兼容性测试报告

报告日期：2026-12-18（Asia/Shanghai）  
公网地址：https://handsomeliu-oss.github.io/night-tide-0717/

## 一、结论与真实执行边界

已完成并真实通过：

- GitHub Pages 公网 HTTPS 部署，状态 `built`，`https_enforced: true`。
- DNS、TLS 证书、HTTP→HTTPS 301、HSTS、CSP、静态资源 MIME、元信息与按需音频标记审计，9/9 项通过。
- 对真实公网 URL 执行自动化完整测试：**23 passed，3.4 分钟，0 失败**。
- iPhone 微信 UA + WebKit 26.4、Android 微信 UA + Chromium 148、系统 Chrome、桌面 Chromium 的真实浏览器引擎测试。

**尚未完成：实体手机微信内真机测试。** 当前执行环境未连接 iPhone 或 Android 手机，未安装 `adb`、未配置 Android SDK，`xcrun simctl` 不可用。环境中虽安装桌面版 WeChat，但它不代表手机微信内置浏览器，因此没有拿桌面微信或浏览器模拟冒充“手机微信真机已通过”。具体未覆盖项与 5 分钟验收步骤见第五节。

## 二、真实公网部署与基础设施审计

审计命令：`npm run audit:deployed`  
机器可读记录：`docs/deployed-audit.json`

### 部署信息

- 地址：`https://handsomeliu-oss.github.io/night-tide-0717/`
- 仓库：`https://github.com/handsomeliu-oss/night-tide-0717`（公开）
- 托管：GitHub Pages 直接读取 `main` 分支根目录，仓库含 `.nojekyll`
- 线上页面代码对应提交：`225d5b5`（`Polish ending and add verified screenshots`）；其后的提交仅补充交付文档
- 依赖：无持续运行的本机服务、无服务器函数、无数据库、无第三方 API、无登录

### 网络与证书实测

| 检查项 | 实际结果 |
| --- | --- |
| 公共 DNS（DNS-over-HTTPS） | `185.199.108.153`、`185.199.109.153`、`185.199.110.153`、`185.199.111.153` |
| 本机解析器 | 当前环境经本地代理/虚拟 DNS 返回 `198.18.0.165`；HTTPS 请求仍以真实 SNI 访问 GitHub Pages |
| 证书主体 | `*.github.io` |
| 证书签发者 | Let's Encrypt（中间证书 CN：YR2） |
| 证书有效期 | 2026-11-28 23:45:45 UTC 至 2027-02-26 23:45:44 UTC |
| TLS 校验 | 有效，TLSv1.3，无证书错误 |
| HTTP 访问 | `301` → `https://handsomeliu-oss.github.io/night-tide-0717/` |
| HTTPS 首页 | `200`，`text/html; charset=utf-8`，`Server: GitHub.com` |
| HSTS | `strict-transport-security: max-age=31556952` |
| 缓存 | 页面与资源 `cache-control: max-age=600`；实际文件可通过 GitHub Pages CDN 缓存 |

### 资源、跨域与安全配置

- `npm run audit:deployed` 检查的 11 个 URL 全部返回 `200`，内容类型正确：HTML、CSS、JavaScript、SVG、PNG、`audio/mp4`、`audio/wav`。
- 所有资源均使用相对路径且位于同一个 `https://handsomeliu-oss.github.io` 源；运行时没有第三方脚本、CDN、字体、图片或网络 API，因此不依赖 CORS。
- CSP 元标签：`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`。
- `canonical`、`og:url` 指向公网 HTTPS 首页，`og:image` 指向同域 HTTPS 的 `assets/share-cover.png`；分享封面为真实首屏 1200×630 画面。
- GitHub Pages 实际启用了文本压缩：首页传输约 9.4KB、CSS 约 21.3KB、三个脚本合计约 22.3KB；首屏不下载分享封面，也不下载音频。
- 两个 `<audio>` 都带 `preload="none"`。两段音频均在用户手势后按需请求：列车配乐 M4A 约 0.85MB、海面配乐 M4A 约 0.99MB；WAV 仅作为旧浏览器回退，不进入正常首屏。

### 域名、备案与网络可达性

- 使用平台自带的 `github.io` 子域，不需要另行购买域名，也不需要中国大陆 ICP 备案。
- 如果以后绑定中国大陆服务器与自有域名，需按托管商要求完成 ICP 备案；当前环境没有自有域名或备案主体，未进行此类部署。
- GitHub Pages 在中国大陆不同运营商和地区可能出现间歇性慢速或不可达。本次公网测试通过当前环境的 GitHub 边缘节点（实测响应头 `x-github-edge-region: southeastasia` / 香港边缘）完成；**不能据此保证中国大陆每个手机网络都同样稳定**。如收件人所在网络打不开，需改用可稳定到达的托管与已完成备案的境内域名/CDN；当前链接未伪造此保证。

## 三、真实公网 URL 自动化测试

执行命令：`npm run test:deployed`  
目标 URL：`https://handsomeliu-oss.github.io/night-tide-0717/`  
实际结果：**23 passed (3.4m)**，0 失败、0 跳过。

| 项目 | 浏览器引擎 / 环境 | 兼容性测试 | 完整剧情与结尾 | 结果 |
| --- | --- | ---: | ---: | --- |
| `chromium-desktop` | Chromium 148，1440×900 | 5 | 1 | 全部通过 |
| `chrome-stable-desktop` | 本机 Chrome 159.0.8154.109，1440×900 | 5 | 配置仅匹配兼容性测试 | 全部通过 |
| `chromium-wechat-android` | Chromium 148 触摸模拟，390×844 DPR2，Android 14 / MicroMessenger 8.0.56 UA | 5 | 1 | 全部通过 |
| `webkit-wechat-ios` | WebKit 26.4 触摸模拟，390×844 DPR2，iPhone iOS 18 / MicroMessenger 8.0.50 UA | 5 | 1 | 全部通过 |

每条运行测试均连接真实公网资源，并对 `console.error`、`pageerror`、失败网络请求和 4xx/5xx 响应作零容忍断言。公网测试结果为 0 控制台错误、0 失败请求。

### 已通过的关键公网场景

- **完整剧情**：第一幕车票 → 第二幕全部三个物件 → 第三幕钟、灯塔、纸条与第 7 级台阶 → 第四幕信封与拆信 → 11 页原文信件 → 淡出、留白、问候、最终句、安静海面 → 重玩与刷新。
- **信件逐字核对**：线上 `app.js` 的 11 页信件与 `docs/letter-source.txt` 926 个字符逐字一致；浏览器实际 DOM 每页再次比对；所有页面无裁切且不滚动。
- **无纵向滚动**：每一幕、每一封信页、结尾海面均主动调用 `window.scrollTo` 和滚轮后断言 `scrollX/scrollY = 0`，`html/body` 不出现超出视口的宽高。
- **首次手势解锁音频**：首屏无音频网络请求；轻触车票后，列车配乐在当前用户手势内开始播放并继续推进；右上按钮第一次点击直接启用，第二次静音并淡出暂停，第三次恢复继续。
- **分幕双轨音频**：列车幕使用列车配乐；进入码头后海水配乐淡入、列车配乐淡出；进入信件后海水音量降低；全部音频来自本地文件。
- **后台与返回**：切到其他标签/页面再返回后，场景保持可见、进度保持、Canvas 正常、可继续点击；刷新后从第一幕完整重置，没有白屏或残留锁定。
- **弱网延迟**：对所有请求额外增加 260ms 延迟后，首屏仍可完成并交互；音频仍保持按需加载，点击后能真实播放。
- **小屏与安全区**：390×844 与 320×568 手机项目均跑通 11 页信件和完整剧情，本地桌面项目同步验证 1440×900；移动规则接入 `env(safe-area-inset-top/right/bottom/left)`，声音按钮与底部提示避开安全区。
- **结尾时间线**：信纸先淡出；问候单独显示 6 秒以上；两句之间留出空白；最终句单独显示 8.2 秒以上；最终句淡出后层彻底隐藏，只留安静海面与重玩按钮。

## 四、微信兼容处理说明

### 音频权限

页面不尝试在无用户操作时自动播放音乐。车票点击、信封点击、声音按钮等用户手势会解锁 Web Audio 音效并调用本地 `<audio>.play()`；如果设备仍拒绝播放，剧情交互不受影响，下一次显式点击会再次尝试解锁。M4A 在加载错误时会回退到本地 WAV。静音状态在当前页面会话内表现为真实暂停与音量归零，刷新后回到默认静音，由用户首次点击决定是否开启。

### 视图与安全区域

- `viewport-fit=cover`，根容器使用 `100%`、`-webkit-fill-available` 与 `100dvh` 渐进增强。
- `html`、`body` 固定定位并 `overflow: hidden`，全屏容器裁切溢出内容；所有剧情通过按钮与物件点击切换，不提供长页面滑动手势。
- 声音按钮、底部提示、重玩按钮均叠加顶部/左右/底部安全区变量，适配刘海、灵动岛与 Home 指示条。
- 窗口尺寸变化、横竖屏切换与 `visualViewport` 变化时，当前信纸重新计算 `--fit`，防止微信工具栏显隐后文字裁切。

### 返回微信聊天与重新进入

页面没有跨页路由、表单、本地存储或后台轮询。切到其他应用/聊天后回到页面，状态机在内存中保留当前幕；Canvas 帧循环会在恢复可见后继续绘制。彻底关闭 WebView 后重新打开链接会从第一幕开始，这是避免旧进度与媒体时间错位的有意行为；刷新同样完整重置。

## 五、实体手机微信真机测试状态与执行清单

### 当前真实状态

**未执行，不能标记为通过。** 现场检查结果：

- `system_profiler SPUSBDataType` 未检测到已连接的 iPhone / Android 设备。
- `adb` 未安装，Android SDK 未配置。
- `xcrun simctl` 不可用。
- 没有可操作的实体手机微信窗口或已登录手机微信会话。

因此以下真机专属事项仍需在一台真实手机上确认：微信状态栏/底部安全区实际遮挡、iOS WKWebView 与 Android XWEB 的 M4A 解码和音量、实体触摸手感、微信聊天链接卡片缓存、蜂窝网络下的真实加载时间、切到微信聊天后的返回过程。

### 建议的 5 分钟真机验收

1. 在 iPhone 微信聊天窗口点击 `https://handsomeliu-oss.github.io/night-tide-0717/`，确认首屏在 3 秒内出现且上下拖动不会滚动页面。
2. 轻触车票，确认背景音乐开始；点右上声音按钮静音、再恢复；切回微信聊天再点链接/返回，确认没有白屏且页面可继续点击。
3. 点击车窗、茶盏、旧书，等到站提示亮起；到码头点钟、灯塔、长椅纸条，收好纸条后只点第 7 级台阶。
4. 点信封拆信，逐页点「继续」读完 11 页；确认每页底部的「继续」都在安全区内且末页文字为「虽然我们认识的时间很短，但是因为你，我会开始期待明天。」。
5. 等待信纸淡出、安静停顿、问候、最终句依次出现；最终句消失后确认只留海面与右下重玩按钮。
6. 点重玩并从第一幕重新进入；刷新一次页面确认回到车票；若某一步异常，记录手机型号、微信版本、出问题的幕和一张截屏。

Android 微信可重复同一流程，并额外确认返回键行为与音频静音按钮。
