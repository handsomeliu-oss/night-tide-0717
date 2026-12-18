const { test, expect } = require('@playwright/test');
const {
  openJourney,
  expectCleanDiagnostics,
  attachDiagnostics,
  tap,
  waitUnlocked,
  waitForStage,
  clickTicket,
  exploreTrain,
  arriveAtPier,
  assertNoScroll
} = require('./helpers');

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function audioSnapshot(page) {
  return page.evaluate(() => {
    const train = document.getElementById('audioTrain');
    const sea = document.getElementById('audioSea');
    const pick = (element) => ({
      paused: element.paused,
      currentTime: element.currentTime,
      volume: element.volume,
      readyState: element.readyState,
      networkState: element.networkState,
      currentSrc: element.currentSrc
    });
    return {
      train: pick(train),
      sea: pick(sea),
      app: window.JourneyApp.getState(),
      audioStage: window.JourneyAudio.getStage(),
      pressed: document.getElementById('soundToggle').getAttribute('aria-pressed')
    };
  });
}

async function waitForTrackPlaying(page, track, volumeAtLeast = 0.05) {
  await page.waitForFunction(({ name, minimum }) => {
    const element = document.getElementById(name === 'train' ? 'audioTrain' : 'audioSea');
    return !element.paused && element.currentTime > 0.08 && element.volume >= minimum;
  }, { name: track, minimum: volumeAtLeast }, { timeout: 8000 });
}

async function waitForTrackSilent(page, track) {
  await page.waitForFunction((name) => {
    const element = document.getElementById(name === 'train' ? 'audioTrain' : 'audioSea');
    return element.paused && element.volume <= 0.003;
  }, track, { timeout: 8000 });
}

test.describe('兼容性、音频与加载', () => {
  test('首次加载无多余请求，页面可见文字合规，首次轻触车票开启声音', async ({ page, baseURL }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    const diagnostics = await openJourney(page, baseURL);

    const initial = await audioSnapshot(page);
    expect(initial.app.audio).toBe(false);
    expect(initial.pressed).toBe('false');
    expect(initial.train.paused).toBe(true);
    expect(initial.sea.paused).toBe(true);
    expect(requests.filter((url) => /\.(m4a|wav|mp3)(\?|$)/i.test(url)), '首次手势前不应下载音频').toEqual([]);

    const resources = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name));
    expect(resources.some((url) => url.endsWith('/styles.css'))).toBe(true);
    expect(resources.some((url) => url.endsWith('/art.js'))).toBe(true);
    expect(resources.some((url) => url.endsWith('/audio.js'))).toBe(true);
    expect(resources.some((url) => url.endsWith('/app.js'))).toBe(true);
    for (const url of resources) {
      expect(new URL(url).origin, '所有资源必须同源本地化').toBe(new URL(page.url()).origin);
    }

    const pageText = (await page.locator('#journey').innerText()).trim();
    expect(pageText).toContain('彤彤');
    expect(pageText).toContain('轻触车票');
    expect(pageText, '页面可见区域不得出现英文装饰或品牌文字').not.toMatch(/[A-Za-z]/);
    const forbidden = ['项目名称', '开发者', '制作说明', '功能介绍', '操作教程', '春日手账屋', '抽卡', '盲盒', '心情打卡'];
    for (const word of forbidden) expect(pageText, `不应出现无关文字：${word}`).not.toContain(word);

    const meta = await page.evaluate(() => ({
      viewport: document.querySelector('meta[name="viewport"]')?.content,
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content,
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content,
      safeTop: getComputedStyle(document.documentElement).getPropertyValue('--safe-top').trim(),
      safeBottom: getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom').trim(),
      safeAreaCss: Array.from(document.styleSheets[0].cssRules).some((rule) => rule.cssText.includes('env(safe-area-inset-top') && rule.cssText.includes('env(safe-area-inset-bottom'))
    }));
    expect(meta.viewport).toContain('viewport-fit=cover');
    expect(meta.title).toBe('彤彤');
    expect(meta.description).toBe('彤彤，展信安。');
    expect(meta.csp).toContain("default-src 'self'");
    expect(meta.safeTop).toMatch(/^\d+(\.\d+)?px$/);
    expect(meta.safeBottom).toMatch(/^\d+(\.\d+)?px$/);
    expect(meta.safeAreaCss, '样式表应接入 iOS 安全区环境变量').toBe(true);

    await clickTicket(page);
    await waitForTrackPlaying(page, 'train');
    const firstTime = (await audioSnapshot(page)).train.currentTime;
    await sleep(450);
    const playing = await audioSnapshot(page);
    expect(playing.app.audio).toBe(true);
    expect(playing.pressed).toBe('true');
    expect(playing.train.paused).toBe(false);
    expect(playing.train.currentTime).toBeGreaterThan(firstTime);
    expect(playing.train.volume).toBeGreaterThan(0.08);
    expect(playing.sea.paused).toBe(true);
    expect(playing.audioStage).toBe('train');
    expect(requests.some((url) => /night-train\.(m4a|wav)/.test(url)), '首次点击后应本地加载配乐').toBe(true);

    expectCleanDiagnostics(diagnostics);
  });

  test('声音按钮首次点击即启用，静音后停止，恢复后继续，分幕切换双轨', async ({ page, baseURL }) => {
    const diagnostics = await openJourney(page, baseURL);
    await assertNoScroll(page, '开场');

    await tap(page, '#soundToggle');
    await waitForTrackPlaying(page, 'train', 0.08);
    let snapshot = await audioSnapshot(page);
    expect(snapshot.app.audio).toBe(true);
    expect(snapshot.pressed).toBe('true');
    expect(snapshot.audioStage).toBe('ticket');
    expect(snapshot.sea.paused).toBe(true);

    await tap(page, '#soundToggle');
    await waitForTrackSilent(page, 'train');
    snapshot = await audioSnapshot(page);
    expect(snapshot.app.audio).toBe(false);
    expect(snapshot.pressed).toBe('false');

    await tap(page, '#soundToggle');
    await waitForTrackPlaying(page, 'train', 0.08);
    const resumeAt = (await audioSnapshot(page)).train.currentTime;
    await sleep(420);
    snapshot = await audioSnapshot(page);
    expect(snapshot.app.audio).toBe(true);
    expect(snapshot.train.currentTime).toBeGreaterThan(resumeAt + 0.15);

    await clickTicket(page);
    await exploreTrain(page, ['window', 'tea']);
    await tap(page, '#trainRouteButton');
    await waitForStage(page, 'pier');
    await waitForTrackPlaying(page, 'sea', 0.12);
    await waitForTrackSilent(page, 'train');
    snapshot = await audioSnapshot(page);
    expect(snapshot.audioStage).toBe('pier');
    expect(snapshot.sea.volume).toBeGreaterThan(snapshot.train.volume);

    await tap(page, '#soundToggle');
    await waitForTrackSilent(page, 'sea');
    snapshot = await audioSnapshot(page);
    expect(snapshot.app.audio).toBe(false);
    expect(snapshot.pressed).toBe('false');

    await tap(page, '#soundToggle');
    await waitForTrackPlaying(page, 'sea', 0.12);
    snapshot = await audioSnapshot(page);
    expect(snapshot.app.audio).toBe(true);
    expect(snapshot.pressed).toBe('true');
    expect(snapshot.audioStage).toBe('pier');

    expectCleanDiagnostics(diagnostics);
  });

  test('切到其他页面后返回不白屏且进度保持，刷新后重新开始', async ({ page, baseURL }) => {
    const diagnostics = await openJourney(page, baseURL);
    await clickTicket(page);
    await tap(page, '#windowSpot');
    await expect(page.locator('#windowSpot')).toHaveClass(/is-explored/);

    const other = await page.context().newPage();
    await other.goto('about:blank');
    await other.bringToFront();
    await sleep(500);
    await page.bringToFront();
    await sleep(350);

    const recovered = await page.evaluate(() => {
      const state = window.JourneyApp.getState();
      const scene = document.getElementById('sceneTrain');
      const canvas = document.getElementById('trainSky');
      const style = getComputedStyle(scene);
      return {
        state,
        opacity: Number.parseFloat(style.opacity),
        visibility: style.visibility,
        active: scene.classList.contains('is-active'),
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        bodyBackground: getComputedStyle(document.body).backgroundColor
      };
    });
    expect(recovered.state.stage).toBe('train');
    expect(recovered.state.trainExplored).toEqual(['window']);
    expect(recovered.state.locked).toBe(false);
    expect(recovered.active).toBe(true);
    expect(recovered.opacity).toBeGreaterThan(0.85);
    expect(recovered.visibility).toBe('visible');
    expect(recovered.canvasWidth).toBeGreaterThan(100);
    expect(recovered.canvasHeight).toBeGreaterThan(100);
    expect(recovered.bodyBackground).not.toBe('rgb(255, 255, 255)');

    await tap(page, '#teaSpot');
    await expect(page.locator('#trainRouteButton')).toHaveClass(/is-ready/);
    expect((await page.evaluate(() => window.JourneyApp.getState())).arrivalReady).toBe(true);
    await other.close();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.JourneyApp?.getState().stage === 'ticket');
    const reset = await page.evaluate(() => window.JourneyApp.getState());
    expect(reset).toMatchObject({ stage: 'ticket', phase: 'idle', trainExplored: [], arrivalReady: false, locked: false });
    await expect(page.locator('#sceneTicket')).toHaveClass(/is-active/);
    await expect(page.locator('#ticketButton')).toBeEnabled();
    await assertNoScroll(page, '刷新后');
    expectCleanDiagnostics(diagnostics);
  });

  test('弱网延迟下仍能进入第一幕，音频按需加载且可播放', async ({ page, baseURL }) => {
    const requested = [];
    page.on('request', (request) => requested.push(request.url()));
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (!url.startsWith('data:') && !url.endsWith('about:blank')) await sleep(260);
      await route.continue();
    });

    const startedAt = Date.now();
    const diagnostics = attachDiagnostics(page);
    await page.goto(baseURL || '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.JourneyApp && document.getElementById('journey')?.dataset.ready === 'true');
    const readyMs = Date.now() - startedAt;
    expect(readyMs).toBeLessThan(15000);
    await expect(page.locator('#ticketButton')).toBeVisible();
    expect(requested.filter((url) => /\.(m4a|wav|mp3)(\?|$)/i.test(url))).toEqual([]);
    await assertNoScroll(page, '弱网首屏');

    const timings = await page.evaluate(() => {
      const entries = performance.getEntriesByType('navigation');
      const navigation = entries[0];
      return {
        domContentLoaded: Math.round(navigation.domContentLoadedEventEnd),
        loadEvent: Math.round(navigation.loadEventEnd),
        transferSize: Math.round(navigation.transferSize),
        resources: performance.getEntriesByType('resource').length
      };
    });
    test.info().annotations.push({ type: '弱网加载（每资源延迟260ms）', description: `可交互 ${readyMs}ms；DCL ${timings.domContentLoaded}ms；本地无压缩传输 ${timings.transferSize} bytes；资源 ${timings.resources} 个` });

    await clickTicket(page);
    await waitForTrackPlaying(page, 'train');
    await sleep(350);
    const snapshot = await audioSnapshot(page);
    expect(snapshot.app.audio).toBe(true);
    expect(snapshot.train.paused).toBe(false);
    expect(requested.some((url) => /night-train\.(m4a|wav)/.test(url))).toBe(true);
    expectCleanDiagnostics(diagnostics);
  });

  test('移动端触摸目标可用，安全区与微信环境标记完整', async ({ page, baseURL }, testInfo) => {
    const diagnostics = await openJourney(page, baseURL);
    await page.waitForTimeout(2200);
    const env = await page.evaluate(() => ({
      ua: navigator.userAgent,
      touchPoints: navigator.maxTouchPoints,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
      hasTouch: 'ontouchstart' in window,
      soundRect: document.getElementById('soundToggle').getBoundingClientRect().toJSON(),
      ticketRect: document.getElementById('ticketButton').getBoundingClientRect().toJSON(),
      replaySize: {
        width: document.getElementById('replayButton').offsetWidth,
        height: document.getElementById('replayButton').offsetHeight
      },
      headerCss: Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules || [])).length
    }));
    expect(env.innerWidth).toBe(testInfo.project.use.viewport.width);
    expect(env.innerHeight).toBe(testInfo.project.use.viewport.height);
    expect(env.soundRect.width).toBeGreaterThanOrEqual(40);
    expect(env.soundRect.height).toBeGreaterThanOrEqual(40);
    expect(env.ticketRect.width).toBeGreaterThanOrEqual(240);
    expect(env.ticketRect.height).toBeGreaterThanOrEqual(180);
    expect(env.replaySize.width).toBeGreaterThanOrEqual(40);
    expect(env.replaySize.height).toBeGreaterThanOrEqual(40);
    expect(env.headerCss).toBeGreaterThan(50);
    if (testInfo.project.name.includes('wechat')) {
      expect(env.ua).toContain('MicroMessenger');
      if (testInfo.project.name.includes('ios')) expect(env.ua).toContain('iPhone');
      if (testInfo.project.name.includes('android')) expect(env.ua).toContain('Android');
      expect(env.hasTouch).toBe(true);
      if (testInfo.project.name.includes('android')) expect(env.touchPoints).toBeGreaterThan(0);
    }
    await assertNoScroll(page, '移动端首屏');
    expectCleanDiagnostics(diagnostics);
  });
});
