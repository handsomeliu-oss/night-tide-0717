const fs = require('node:fs/promises');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const {
  ROOT,
  openJourney,
  expectCleanDiagnostics,
  tap,
  waitUnlocked,
  waitForStage,
  clickTicket,
  advanceLetter
} = require('./helpers');

test.describe('真实浏览器截图', () => {
  test('逐幕、逐页与结尾时间线截图', async ({ page, baseURL }, testInfo) => {
    const allowed = ['chromium-desktop', 'chromium-wechat-android'];
    test.skip(!allowed.includes(testInfo.project.name), '截图仅在桌面与手机两个主视口执行');

    const prefix = testInfo.project.name === 'chromium-desktop' ? 'desktop' : 'mobile';
    const outputDir = path.join(ROOT, 'screenshots');
    await fs.mkdir(outputDir, { recursive: true });
    const shot = async (name) => {
      const fileName = name.endsWith('.png') ? name : `${name}.png`;
      const file = path.join(outputDir, `${prefix}-${fileName}`);
      await page.screenshot({ path: file, fullPage: false, animations: 'allow' });
      testInfo.attachments.push({ name: `${prefix}-${name}`, path: file, contentType: 'image/png' });
    };

    const diagnostics = await openJourney(page, baseURL);
    await page.waitForTimeout(2850);
    await shot('01-ticket.png');

    await clickTicket(page);
    await page.waitForTimeout(1050);
    await expect(page.locator('#sceneTrain')).toHaveClass(/is-active/);
    await shot('02-train.png');

    await tap(page, '#windowSpot');
    await page.waitForTimeout(520);
    await shot('03-train-window.png');

    await tap(page, '#teaSpot');
    await page.waitForTimeout(280);
    await tap(page, '#bookSpot');
    await page.waitForTimeout(1700);
    await expect(page.locator('#trainRouteButton')).toHaveClass(/is-ready/);
    await shot('04-train-ready.png');

    await tap(page, '#trainRouteButton');
    await waitForStage(page, 'pier');
    await page.waitForTimeout(1150);
    await shot('05-pier.png');

    await tap(page, '#clockSpot');
    await page.waitForTimeout(300);
    await tap(page, '#lighthouseSpot');
    await page.waitForTimeout(720);
    await shot('06-pier-lighthouse.png');

    await tap(page, '#clueSpot');
    await page.waitForFunction(() => window.JourneyApp.getState().clueOpen);
    await page.waitForTimeout(460);
    await shot('07-pier-clue.png');

    await tap(page, '#clueClose');
    await page.waitForFunction(() => !window.JourneyApp.getState().clueOpen);
    await page.waitForTimeout(950);
    await shot('08-pier-steps.png');

    await tap(page, '.pier-step.step-7');
    await waitForStage(page, 'shore');
    await page.waitForTimeout(1500);
    await expect(page.locator('#sceneShore')).toHaveClass(/is-warm/);
    await shot('09-shore-envelope.png');

    await tap(page, '#envelopeButton');
    await page.waitForFunction(() => window.JourneyApp.getState().letterOpen);
    await page.waitForTimeout(760);
    await shot('10-envelope-opening.png');

    await waitUnlocked(page);
    await page.waitForFunction(() => window.JourneyApp.getState().page === 0);
    await page.waitForTimeout(450);

    for (let index = 0; index < 11; index += 1) {
      await page.waitForFunction((expected) => window.JourneyApp.getState().page === expected && !window.JourneyApp.getState().locked, index);
      if (index > 0) await page.waitForTimeout(420);
      await shot(`${String(11 + index).padStart(2, '0')}-letter-${String(index + 1).padStart(2, '0')}.png`);
      if (index < 10) await advanceLetter(page, index + 1);
    }

    await tap(page, '#continueButton');
    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'fading-paper');
    await page.waitForTimeout(1150);
    await shot('22-ending-fading.png');

    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'quiet-pause');
    await page.waitForTimeout(550);
    await shot('23-ending-quiet-pause.png');

    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'greeting' && document.getElementById('endingGreeting').classList.contains('is-visible'));
    await page.waitForTimeout(1900);
    await shot('24-ending-greeting.png');

    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'final' && document.getElementById('endingFinal').classList.contains('is-visible'));
    await page.waitForTimeout(1900);
    await shot('25-ending-final.png');

    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'complete' && !window.JourneyApp.getState().locked);
    await page.waitForTimeout(1300);
    await expect(page.locator('#replayButton')).toHaveClass(/is-visible/);
    await shot('26-ending-quiet.png');

    expectCleanDiagnostics(diagnostics);
  });
});
