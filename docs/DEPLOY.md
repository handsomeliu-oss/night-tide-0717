# 部署与访问说明

## 已配置的公网 HTTPS 地址

**发送给彤彤的链接：**

https://handsomeliu-oss.github.io/night-tide-0717/

- 托管方式：GitHub Pages（`handsomeliu-oss/night-tide-0717`，公开仓库）。
- 协议：HTTPS，由 GitHub Pages 自动签发并强制跳转。
- 资源路径：全部为相对路径，站点位于仓库子路径下仍可直接加载；图片、字体回退和音频均在站内，无第三方 CDN、无跨域请求、无登录、无付费 API。
- 微信分享元信息：`assets/share-cover.png` 为从真实运行首屏截取的 1200×630 封面，连同标题「彤彤」与描述「彤彤，展信安。」写入 Open Graph 标签，供微信聊天链接预览读取。
- 发布方式：GitHub Pages 直接从 `main` 分支根目录静态发布，仓库根目录包含 `.nojekyll`；不依赖 GitHub Actions 或本机常驻进程，每次推送到 `main` 后由 GitHub Pages 自动重新构建。
- 纯 `github.io` 站点不需要额外购买域名或办理中国大陆 ICP 备案；中国大陆不同网络对 GitHub Pages 的可达性可能有波动。如果以后迁移到中国大陆服务器并使用自有域名，则需要按托管商要求完成 ICP 备案。当前链接不依赖本机开机、局域网或第三方账号登录。

## 本地运行

### macOS 双击启动

双击项目根目录的 `start-local.command`，脚本会启动零依赖本地服务器并打印访问地址。首次使用如果系统提示脚本权限，可在终端执行：

```bash
chmod +x start-local.command
./start-local.command
```

### 命令行启动

需要 Node.js 20 或更新版本。

```bash
npm start
```

默认访问地址：`http://localhost:4173`。可用 `PORT=4174 npm start` 更换端口；服务默认监听 `0.0.0.0`，便于同一 Wi-Fi 下的手机访问。

Windows 可双击 `start-local.bat`，或在 PowerShell / 命令提示符中执行 `npm start`。

## 手机与微信访问

### 使用公网链接

直接把以下地址发送到微信聊天窗口即可，对方无需安装额外应用：

https://handsomeliu-oss.github.io/night-tide-0717/

微信内置浏览器点击页面后，首次轻触车票或右上角声音按钮即可解锁背景音乐；音频随点击按需下载，不会阻塞首屏。页面已经为 `viewport-fit=cover` 和 `env(safe-area-inset-*)` 编写样式，并在多个手机尺寸下测试。

### 局域网调试（仅开发时）

1. 确保电脑和手机连接相同 Wi-Fi。
2. 启动 `npm start`，查看本机局域网地址（macOS 可用 `ipconfig getifaddr en0` 查询，例如 `192.168.2.105`）。
3. 手机访问 `http://<电脑局域网地址>:4173`。局域网 HTTP 仅用于开发调试；正式发送请使用上面的 HTTPS 地址，避免微信对 HTTP 或非标准端口的限制。

## 重新部署

### 自动部署（推荐）

```bash
npm ci
npm run verify:letter
npm run build
git add .
git commit -m "Update night journey"
git push origin main
```

推送后 GitHub Pages 会自动重新构建并发布，通常 1–2 分钟内生效。可在仓库的 Deployments / Pages 页面或 `gh api repos/handsomeliu-oss/night-tide-0717/pages/builds/latest` 查看构建状态。

### 其它静态平台

`npm run build` 会生成可直接部署的 `dist/`，其中包含：

- `index.html`、`styles.css`、`art.js`、`audio.js`、`app.js`
- `favicon.svg`、`assets/share-cover.png`
- `assets/audio/` 下两段 M4A 配乐与 WAV 回退文件
- `.nojekyll` 与 `DEPLOY.md`

把 `dist/` 作为静态站点根目录即可部署到 Cloudflare Pages、Netlify、Vercel 或任意支持 HTTPS 的静态托管。无需构建命令以外的服务端能力；如平台要求，可设置构建命令 `npm run build`、输出目录 `dist`。所有路由均为根路径 `index.html`，不需要 SPA 回退规则。

## 发布后检查清单

```bash
curl -I https://handsomeliu-oss.github.io/night-tide-0717/
curl -I https://handsomeliu-oss.github.io/night-tide-0717/styles.css
curl -I https://handsomeliu-oss.github.io/night-tide-0717/assets/audio/night-train.m4a
npm run audit:deployed
```

预期均返回 `200`，主文档为 `text/html`，样式为 `text/css`，音频为 `audio/mp4`；证书由 GitHub Pages 提供且有效。`npm run audit:deployed` 会真实检查 DNS、TLS 证书、HTTP 到 HTTPS 的 301 跳转、11 个静态资源、HSTS、CSP 和按需音频标记，并将结果写入 `docs/deployed-audit.json`。

线上完整测试结果见 `docs/WECHAT_TEST_REPORT.md` 与 `docs/TEST_REPORT.md`。其中会明确区分“真实浏览器引擎 + 微信 UA / 手机视口”的自动化测试与“实体手机微信内”的真机测试；未实际完成的真机验收不会写成已通过。
