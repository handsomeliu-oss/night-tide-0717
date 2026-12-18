# 真实运行截图索引

以下 52 张图片均由 `npm run screenshots` 经 Playwright 真实浏览器渲染后直接截取，不是设计稿或合成图。未使用整页拼接或滚动长截图。

- `desktop-*.png`：Chromium 桌面视口，1440×900，DPR 1。
- `mobile-*.png`：Chromium 手机视口，390×844，DPR 2（导出尺寸 780×1688），Android 微信 UA 与触摸环境。
- 这些是自动化浏览器截图，**不是实体手机微信截屏**；真机微信的当前执行边界见 `docs/WECHAT_TEST_REPORT.md`。

## 场景与时间线

| 序号 | 文件后缀 | 画面 |
| --- | --- | --- |
| 01 | `01-ticket.png` | 第一幕：深蓝夜空中的实体车票与「彤彤」 |
| 02 | `02-train.png` | 第二幕：夜间列车初入车厢 |
| 03 | `03-train-window.png` | 点击车窗后的流动星空与远灯 |
| 04 | `04-train-ready.png` | 探索茶盏、旧书后到站提示亮起 |
| 05 | `05-pier.png` | 第三幕：月光下的第七码头 |
| 06 | `06-pier-lighthouse.png` | 点击灯塔，光束扫过海面 |
| 07 | `07-pier-clue.png` | 长椅纸条线索展开 |
| 08 | `08-pier-steps.png` | 收好纸条，七级台阶逐级点亮 |
| 09 | `09-shore-envelope.png` | 第四幕：暖色海边与实体信封「彤彤，展信安。」 |
| 10 | `10-envelope-opening.png` | 点击信封后封蜡打开、信纸升起的拆信过程 |
| 11–21 | `11-letter-01.png` … `21-letter-11.png` | 同场景信纸 11 页，每页独立截图 |
| 22 | `22-ending-fading.png` | 读完最后一页后信纸缓慢淡出 |
| 23 | `23-ending-quiet-pause.png` | 安静海面与月光留白 |
| 24 | `24-ending-greeting.png` | 单独出现「很高兴认识你，彤彤。」 |
| 25 | `25-ending-final.png` | 最终句「虽然我们认识的时间很短，但是因为你，我会开始期待明天。」 |
| 26 | `26-ending-quiet.png` | 最终句淡出后的安静海面与重玩按钮 |

将上表文件名前缀加上 `desktop-` 或 `mobile-` 即可定位对应图片。
