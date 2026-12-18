#!/bin/bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "未找到 Node.js。请先安装 Node.js 20 或更新版本，再双击本文件。"
  read -r -p "按回车键关闭窗口。"
  exit 1
fi

export PORT="${PORT:-4173}"
echo "正在启动本地旅程，请在浏览器打开：http://localhost:${PORT}"
echo "同一 Wi-Fi 下的手机可使用本机局域网地址访问；按 Control+C 可停止服务。"
node scripts/serve.mjs
