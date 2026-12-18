const fs = require('node:fs');
const path = require('node:path');
const { expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const LETTER_SOURCE = fs.readFileSync(path.join(ROOT, 'docs/letter-source.txt'), 'utf8');

const SOURCE_BLOCKS = LETTER_SOURCE.split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    if (line.startsWith('# ')) return { type: 'heading', text: line.slice(2) };
    const isFinal = line.startsWith('**') && line.endsWith('**');
    return { type: 'p', text: isFinal ? line.slice(2, -2) : line, final: isFinal };
  });

const EXPECTED_TEXTS = SOURCE_BLOCKS.map((block) => block.text);
const FINAL_SENTENCE = '虽然我们认识的时间很短，但是因为你，我会开始期待明天。';
const GREETING = '很高兴认识你，彤彤。';

function attachDiagnostics(page) {
  const errors = [];
  const failedRequests = [];
  const badResponses = [];

  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`);
  });
  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'media' && request.failure()?.errorText === 'net::ERR_ABORTED') {
      // Reloading/closing the page cancels an in-flight audio stream; successful playback is asserted separately.
      return;
    }
    failedRequests.push(`${request.method()} ${request.url()} :: ${request.failure()?.errorText || 'failed'}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
  });

  return { errors, failedRequests, badResponses };
}

function expectCleanDiagnostics(diagnostics) {
  expect(diagnostics.errors, '浏览器控制台不应出现错误').toEqual([]);
  expect(diagnostics.failedRequests, '不应存在失败的网络请求').toEqual([]);
  expect(diagnostics.badResponses, '不应存在 4xx/5xx 静态资源').toEqual([]);
}

async function openJourney(page, baseURL) {
  const diagnostics = attachDiagnostics(page);
  await page.goto(baseURL || '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.JourneyApp && document.getElementById('journey')?.dataset.ready === 'true');
  await page.waitForFunction(() => window.JourneyApp.getState().stage === 'ticket');
  return diagnostics;
}

async function tap(page, selector) {
  const locator = typeof selector === 'string' ? page.locator(selector).first() : selector;
  await locator.waitFor({ state: 'visible' });
  await expect(locator).toBeEnabled();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`无法获取点击目标位置：${selector}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touchEnabled = await page.evaluate(() => navigator.maxTouchPoints > 0 && 'ontouchstart' in window);
  if (touchEnabled) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function waitUnlocked(page) {
  await page.waitForFunction(() => !window.JourneyApp.getState().locked);
}

async function waitForStage(page, stageName) {
  await page.waitForFunction((name) => window.JourneyApp.getState().stage === name, stageName);
  await waitUnlocked(page);
}

async function clickTicket(page) {
  await tap(page, '#ticketButton');
  await waitForStage(page, 'train');
  await expect(page.locator('#sceneTrain')).toHaveClass(/is-active/);
}

async function exploreTrain(page, objects = ['window', 'tea', 'book']) {
  for (const object of objects) {
    if (object === 'window') await tap(page, '#windowSpot');
    if (object === 'tea') await tap(page, '#teaSpot');
    if (object === 'book') await tap(page, '#bookSpot');
  }
}

async function arriveAtPier(page, objects = ['window', 'tea']) {
  await exploreTrain(page, objects);
  await tap(page, '#trainRouteButton');
  await waitForStage(page, 'pier');
  await expect(page.locator('#scenePier')).toHaveClass(/is-active/);
}

async function readClueAndClimb(page) {
  await tap(page, '#clueSpot');
  await page.waitForFunction(() => window.JourneyApp.getState().clueOpen);
  await expect(page.locator('#clueCard')).toHaveClass(/is-visible/);
  await tap(page, '#clueClose');
  await page.waitForFunction(() => !window.JourneyApp.getState().clueOpen);
  await expect(page.locator('#pierSteps')).toHaveClass(/is-lit/);
  await tap(page, '.pier-step.step-7');
  await waitForStage(page, 'shore');
  await expect(page.locator('#sceneShore')).toHaveClass(/is-active/);
}

async function openLetter(page) {
  await tap(page, '#envelopeButton');
  await page.waitForFunction(() => window.JourneyApp.getState().letterOpen);
  await waitUnlocked(page);
  await page.waitForFunction(() => window.JourneyApp.getState().page === 0);
}

async function advanceLetter(page, expectedNextPage) {
  await tap(page, '#continueButton');
  await page.waitForFunction((next) => window.JourneyApp.getState().page === next && !window.JourneyApp.getState().locked, expectedNextPage);
}

async function reachFirstLetterPage(page) {
  await clickTicket(page);
  await arriveAtPier(page, ['window', 'tea']);
  await readClueAndClimb(page);
  await page.waitForFunction(() => !window.JourneyApp.getState().locked);
  await openLetter(page);
}

async function assertPageTextMatchesSource(page) {
  const browserPages = await page.evaluate(() => window.JourneyApp.getLetterPages());
  const flattened = browserPages.flat();
  expect(flattened, '浏览器内信件应与用户原文逐字一致').toEqual(EXPECTED_TEXTS);
  return browserPages;
}

async function readRenderedBlocks(page) {
  return page.locator('#letterContent > *').evaluateAll((elements) => elements.map((element) => ({
    tag: element.tagName.toLowerCase(),
    text: element.textContent,
    className: element.className
  })));
}

async function assertNoScroll(page, label = '') {
  const before = await page.evaluate(() => ({
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    htmlScrollTop: document.documentElement.scrollTop,
    bodyScrollTop: document.body.scrollTop,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    htmlScrollWidth: document.documentElement.scrollWidth,
    htmlScrollHeight: document.documentElement.scrollHeight,
    bodyScrollWidth: document.body.scrollWidth,
    bodyScrollHeight: document.body.scrollHeight,
    bodyOverflow: getComputedStyle(document.body).overflow,
    bodyPosition: getComputedStyle(document.body).position,
    journeyOverflow: getComputedStyle(document.getElementById('journey')).overflow
  }));

  expect(before.scrollX, `${label} 不应横向滚动`).toBe(0);
  expect(before.scrollY, `${label} 不应纵向滚动`).toBe(0);
  expect(before.htmlScrollTop, `${label} html 不应滚动`).toBe(0);
  expect(before.bodyScrollTop, `${label} body 不应滚动`).toBe(0);
  expect(before.htmlScrollWidth, `${label} 页面宽度不应溢出`).toBeLessThanOrEqual(before.innerWidth);
  expect(before.htmlScrollHeight, `${label} 页面高度不应溢出`).toBeLessThanOrEqual(before.innerHeight);
  expect(before.bodyScrollWidth, `${label} body 宽度不应溢出`).toBeLessThanOrEqual(before.innerWidth);
  expect(before.bodyScrollHeight, `${label} body 高度不应溢出`).toBeLessThanOrEqual(before.innerHeight);
  expect(before.bodyOverflow).toBe('hidden');
  expect(before.bodyPosition).toBe('fixed');
  expect(before.journeyOverflow).toBe('hidden');

  await page.evaluate(() => window.scrollTo(0, 500));
  try {
    await page.mouse.wheel(0, 720);
  } catch (error) {
    if (!/not supported in mobile WebKit/i.test(error.message)) throw error;
  }
  await page.waitForTimeout(80);
  const after = await page.evaluate(() => ({ scrollX: window.scrollX, scrollY: window.scrollY }));
  expect(after, `${label} 滚轮与滚动调用后仍应停在原位`).toEqual({ scrollX: 0, scrollY: 0 });
}

async function assertElementInViewport(page, selector) {
  const result = await page.locator(selector).first().evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight
    };
  });
  expect(result.width).toBeGreaterThan(0);
  expect(result.height).toBeGreaterThan(0);
  expect(result.left, `${selector} 左侧超出视口`).toBeGreaterThanOrEqual(-1);
  expect(result.top, `${selector} 顶部超出视口`).toBeGreaterThanOrEqual(-1);
  expect(result.right, `${selector} 右侧超出视口`).toBeLessThanOrEqual(result.viewportWidth + 1);
  expect(result.bottom, `${selector} 底部超出视口`).toBeLessThanOrEqual(result.viewportHeight + 1);
}

async function assertLetterPageFits(page) {
  const metrics = await page.evaluate(() => {
    const paper = document.getElementById('letterPaper');
    const content = document.getElementById('letterContent');
    const button = document.getElementById('continueButton');
    const paperRect = paper.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const childRects = Array.from(content.children).map((element) => {
      const rect = element.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height };
    });
    const contentRect = content.getBoundingClientRect();
    return {
      fit: getComputedStyle(paper).getPropertyValue('--fit').trim(),
      contentScrollHeight: content.scrollHeight,
      contentClientHeight: content.clientHeight,
      contentTop: contentRect.top,
      contentBottom: contentRect.bottom,
      contentLeft: contentRect.left,
      contentRight: contentRect.right,
      paper: { left: paperRect.left, top: paperRect.top, right: paperRect.right, bottom: paperRect.bottom },
      button: { left: buttonRect.left, top: buttonRect.top, right: buttonRect.right, bottom: buttonRect.bottom },
      children: childRects,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight
    };
  });

  expect(metrics.contentScrollHeight, '信纸文字不得被裁切').toBeLessThanOrEqual(metrics.contentClientHeight + 1);
  for (const [index, child] of metrics.children.entries()) {
    expect(child.top, `第 ${index + 1} 个文字块顶部溢出`).toBeGreaterThanOrEqual(metrics.contentTop - 1);
    expect(child.bottom, `第 ${index + 1} 个文字块底部溢出`).toBeLessThanOrEqual(metrics.contentBottom + 1);
    expect(child.left, `第 ${index + 1} 个文字块左侧溢出`).toBeGreaterThanOrEqual(metrics.contentLeft - 1);
    expect(child.right, `第 ${index + 1} 个文字块右侧溢出`).toBeLessThanOrEqual(metrics.contentRight + 1);
  }
  expect(metrics.paper.left).toBeGreaterThanOrEqual(-1);
  expect(metrics.paper.top).toBeGreaterThanOrEqual(-1);
  expect(metrics.paper.right).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  expect(metrics.paper.bottom).toBeLessThanOrEqual(metrics.viewportHeight + 1);
  expect(metrics.button.top).toBeGreaterThanOrEqual(0);
  expect(metrics.button.bottom).toBeLessThanOrEqual(metrics.viewportHeight + 1);
  return metrics;
}

module.exports = {
  ROOT,
  LETTER_SOURCE,
  SOURCE_BLOCKS,
  EXPECTED_TEXTS,
  FINAL_SENTENCE,
  GREETING,
  attachDiagnostics,
  expectCleanDiagnostics,
  openJourney,
  tap,
  waitUnlocked,
  waitForStage,
  clickTicket,
  exploreTrain,
  arriveAtPier,
  readClueAndClimb,
  openLetter,
  advanceLetter,
  reachFirstLetterPage,
  assertPageTextMatchesSource,
  readRenderedBlocks,
  assertNoScroll,
  assertElementInViewport,
  assertLetterPageFits
};
