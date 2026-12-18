const { test, expect } = require('@playwright/test');
const {
  FINAL_SENTENCE,
  GREETING,
  openJourney,
  expectCleanDiagnostics,
  tap,
  waitUnlocked,
  waitForStage,
  clickTicket,
  exploreTrain,
  arriveAtPier,
  readClueAndClimb,
  openLetter,
  advanceLetter,
  assertPageTextMatchesSource,
  readRenderedBlocks,
  assertNoScroll,
  assertLetterPageFits
} = require('./helpers');

test.describe('完整互动旅程', () => {
  test('四幕交互、全部物件、原文信件、结尾留白和重玩均正常', async ({ page, baseURL }) => {
    const diagnostics = await openJourney(page, baseURL);

    expect(await page.title()).toBe('彤彤');
    await expect(page.locator('#ticketButton')).toContainText('彤彤');
    await expect(page.locator('#ticketButton')).toContainText('偶然');
    await expect(page.locator('#ticketButton')).toContainText('第七码头');
    await expect(page.locator('#sceneTicket')).toHaveClass(/is-active/);
    await expect(page.locator('.ticket-hint')).toHaveText('轻触车票');
    await assertNoScroll(page, '第一幕');

    // 第一幕：车票登车
    await clickTicket(page);
    let state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state).toMatchObject({ stage: 'train', arrivalReady: false, trainExplored: [] });
    await assertNoScroll(page, '第二幕');

    // 第二幕：未探索前不能直接到站
    await tap(page, '#trainRouteButton');
    await expect(page.locator('#trainWhisper')).toHaveText('再坐一会儿，海还没到窗外。');
    expect((await page.evaluate(() => window.JourneyApp.getState())).stage).toBe('train');

    await tap(page, '#windowSpot');
    await expect(page.locator('#trainWhisper')).toHaveText('窗外有颗星，正替今夜赶路。');
    await expect(page.locator('#windowSpot')).toHaveClass(/is-explored/);
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state.trainExplored).toEqual(['window']);
    expect(state.arrivalReady).toBe(false);

    await tap(page, '#teaSpot');
    await expect(page.locator('#trainWhisper')).toHaveText('茶还温着，夜就慢了下来。');
    await expect(page.locator('#teaSpot')).toHaveClass(/is-revealed/);
    await expect(page.locator('#trainRouteButton')).toHaveClass(/is-ready/);
    await expect(page.locator('#arrivalPrefix')).toHaveText('抵达');
    await expect(page.locator('#arrivalAction')).toHaveText('轻触到站');
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state.arrivalReady).toBe(true);
    expect(state.trainExplored).toEqual(['window', 'tea']);
    await expect(page.locator('#trainWhisper')).toHaveText('听见了吗？海的声音近了。', { timeout: 3500 });

    await tap(page, '#bookSpot');
    await expect(page.locator('#bookSpot')).toHaveClass(/is-revealed/);
    await expect(page.locator('#trainWhisper')).toHaveText('书页间夹着一句话：“慢慢聊，也很好。”');
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state.trainExplored).toEqual(['window', 'tea', 'book']);

    await tap(page, '#trainRouteButton');
    await waitForStage(page, 'pier');
    await expect(page.locator('#scenePier')).toHaveClass(/is-active/);
    await assertNoScroll(page, '第三幕');

    // 第三幕：探索钟、灯塔、纸条和台阶
    await tap(page, '#clockSpot');
    await expect(page.locator('#clockSpot')).toHaveClass(/is-rung/);
    await expect(page.locator('#pierWhisper')).toHaveText('二十三时四十七分，夜刚好停在这里。');

    await tap(page, '#lighthouseSpot');
    await expect(page.locator('#lighthouseSpot')).toHaveClass(/is-awake/);
    await expect(page.locator('#pierWhisper')).toHaveText('灯塔转过来时，海忽然亮了一瞬。');

    await tap(page, '.pier-step.step-3');
    await expect(page.locator('#pierWhisper')).toHaveText('月光还没落到这里。');
    expect((await page.evaluate(() => window.JourneyApp.getState())).stage).toBe('pier');

    await tap(page, '#clueSpot');
    await page.waitForFunction(() => window.JourneyApp.getState().clueOpen);
    await expect(page.locator('#clueCard')).toHaveClass(/is-visible/);
    await expect(page.locator('#clueCard')).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('.clue-paper p')).toHaveText('等月光落在第七级台阶，沿着光往前走。');
    expect(await page.locator('#clockSpot').evaluate((element) => element.inert || element.hasAttribute('inert'))).toBe(true);

    await tap(page, '#clueClose');
    await page.waitForFunction(() => !window.JourneyApp.getState().clueOpen);
    await expect(page.locator('#clueCard')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#pierSteps')).toHaveClass(/is-lit/);
    await expect(page.locator('#pierWhisper')).toHaveText('月光落在第七级台阶了。');
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state.clueFound).toBe(true);

    await tap(page, '.pier-step.step-2');
    await expect(page.locator('#pierWhisper')).toHaveText('再下一级，月光就停在那里。');
    expect((await page.evaluate(() => window.JourneyApp.getState())).stage).toBe('pier');

    await tap(page, '.pier-step.step-7');
    await waitForStage(page, 'shore');
    await expect(page.locator('#sceneShore')).toHaveClass(/is-active/);
    await expect(page.locator('#sceneShore')).toHaveClass(/is-warm/, { timeout: 3500 });
    await assertNoScroll(page, '第四幕');

    // 第四幕：信封与拆信
    await expect(page.locator('.envelope-address')).toHaveText('彤彤，展信安。');
    expect((await page.locator('#envelopeButton').innerText()).trim()).toBe('彤彤，展信安。');
    await expect(page.locator('#envelopeHint')).toHaveText('轻触信封');
    await expect(page.locator('#letterTheater')).toHaveAttribute('aria-hidden', 'true');

    await tap(page, '#envelopeButton');
    await page.waitForFunction(() => window.JourneyApp.getState().letterOpen);
    await expect(page.locator('#sceneShore')).toHaveClass(/is-opening/);
    await expect(page.locator('#sceneShore')).toHaveClass(/is-letter/, { timeout: 3500 });
    await waitUnlocked(page);
    await expect(page.locator('#sceneShore')).toHaveClass(/is-letter/);
    await expect(page.locator('#letterTheater')).toHaveAttribute('aria-hidden', 'false');
    await assertNoScroll(page, '信件场景');

    const sourcePages = await assertPageTextMatchesSource(page);
    expect(sourcePages).toHaveLength(11);
    expect(sourcePages.map((blocks) => blocks.length)).toEqual([3, 1, 2, 2, 1, 2, 2, 2, 2, 1, 1]);

    // 第五幕：11 页信件逐页阅读，DOM 与原文逐字比对
    for (let index = 0; index < sourcePages.length; index += 1) {
      await page.waitForFunction((expected) => window.JourneyApp.getState().page === expected && !window.JourneyApp.getState().locked, index);
      const rendered = await readRenderedBlocks(page);
      expect(rendered.map((block) => block.text), `第 ${index + 1} 页 DOM 原文`).toEqual(sourcePages[index]);
      if (index === 0) {
        expect(rendered[0]).toMatchObject({ tag: 'h2', text: '彤彤，关于一场偶然的相遇' });
      }
      if (index === 10) {
        expect(rendered).toHaveLength(1);
        expect(rendered[0].className).toContain('is-final');
        expect(rendered[0].text).toBe(FINAL_SENTENCE);
        await expect(page.locator('#letterContent')).toHaveClass(/is-revealing-final/);
      }
      const metrics = await assertLetterPageFits(page);
      expect(Number.parseFloat(metrics.fit)).toBeGreaterThanOrEqual(0.74);
      await expect(page.locator('#letterDots i')).toHaveCount(11);
      await assertNoScroll(page, `信件第 ${index + 1} 页`);

      if (index < sourcePages.length - 1) {
        await advanceLetter(page, index + 1);
      }
    }

    // 最后一页仍由「继续」确认，随后进入留白
    await tap(page, '#continueButton');
    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'fading-paper');
    await expect(page.locator('#sceneShore')).toHaveClass(/is-ending/);
    await expect(page.locator('#letterTheater')).toHaveAttribute('aria-hidden', 'true');

    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'quiet-pause');
    await expect(page.locator('#endingGreeting')).not.toHaveClass(/is-visible/);
    await expect(page.locator('#endingFinal')).not.toHaveClass(/is-visible/);

    // 第一句单独出现，停留后再淡出
    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'greeting' && document.getElementById('endingGreeting').classList.contains('is-visible'));
    const greetingShownAt = Date.now();
    await expect(page.locator('#endingGreeting')).toHaveText(GREETING);
    await expect(page.locator('#endingGreeting')).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('#endingFinal')).not.toHaveClass(/is-visible/);
    await page.waitForFunction(() => document.getElementById('endingGreeting').classList.contains('is-leaving'));
    const greetingVisibleMs = Date.now() - greetingShownAt;
    expect(greetingVisibleMs).toBeGreaterThanOrEqual(6000);
    await expect(page.locator('#endingGreeting')).toHaveAttribute('aria-hidden', 'true');

    // 最终句在两句之间留出空白后单独出现，并延长停留
    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'final' && document.getElementById('endingFinal').classList.contains('is-visible'));
    const finalShownAt = Date.now();
    await expect(page.locator('#endingFinal')).toHaveText(FINAL_SENTENCE);
    await expect(page.locator('#endingFinal')).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('#endingGreeting')).not.toHaveClass(/is-visible/);
    await page.waitForFunction(() => document.getElementById('endingFinal').classList.contains('is-leaving'));
    const finalVisibleMs = Date.now() - finalShownAt;
    expect(finalVisibleMs).toBeGreaterThanOrEqual(8200);

    await page.waitForFunction(() => window.JourneyApp.getState().phase === 'complete' && !window.JourneyApp.getState().locked);
    await expect(page.locator('#endingFinal')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#endingFinal')).not.toHaveClass(/is-visible/);
    await expect(page.locator('#endingFinal')).toHaveCSS('opacity', '0');
    await expect(page.locator('#endingFinal')).toHaveCSS('visibility', 'hidden');
    await expect(page.locator('#sceneShore')).toHaveClass(/is-calm/);
    await expect(page.locator('#replayButton')).toHaveClass(/is-visible/);
    await expect(page.locator('#endingLayer')).not.toHaveClass(/is-active/);
    await assertNoScroll(page, '安静海面');

    test.info().annotations.push({ type: '结尾停留', description: `问候 ${greetingVisibleMs}ms；最终句 ${finalVisibleMs}ms` });

    // 重玩：状态、场景、信件和按钮完全回到起点
    await tap(page, '#replayButton');
    await page.waitForFunction(() => window.JourneyApp.getState().stage === 'ticket' && !window.JourneyApp.getState().locked);
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state).toMatchObject({
      stage: 'ticket',
      phase: 'idle',
      letterOpen: false,
      page: 0,
      trainExplored: [],
      arrivalReady: false,
      clueFound: false,
      clueOpen: false
    });
    await expect(page.locator('#sceneTicket')).toHaveClass(/is-active/);
    await expect(page.locator('#replayButton')).not.toHaveClass(/is-visible/);
    await expect(page.locator('#letterContent')).toBeEmpty();
    await expect(page.locator('#letterTheater')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#windowSpot')).not.toHaveClass(/is-explored/);
    await expect(page.locator('#teaSpot')).not.toHaveClass(/is-revealed/);
    await expect(page.locator('#bookSpot')).not.toHaveClass(/is-revealed/);
    await expect(page.locator('#pierSteps')).not.toHaveClass(/is-lit/);
    await expect(page.locator('#envelopeButton')).toBeEnabled();
    await expect(page.locator('#arrivalPrefix')).toHaveText('下一站');
    await expect(page.locator('#trainWhisper')).toHaveText('夜还长，轻触车里的微光。');
    await expect(page.locator('#pierWhisper')).toHaveText('海风里，像藏着一张纸条。');
    await clickTicket(page);
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state.stage).toBe('train');
    expect(state.trainExplored).toEqual([]);
    expect(state.arrivalReady).toBe(false);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.JourneyApp?.getState().stage === 'ticket');
    state = await page.evaluate(() => window.JourneyApp.getState());
    expect(state).toMatchObject({ stage: 'ticket', page: 0, letterOpen: false, clueFound: false });

    expectCleanDiagnostics(diagnostics);
  });
});
