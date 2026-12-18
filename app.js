(function () {
  'use strict';

  const LETTER_PAGES = [
    {
      blocks: [
        { type: 'heading', text: '彤彤，关于一场偶然的相遇' },
        { type: 'p', text: '人这一生，大约会遇见许多人。' },
        { type: 'p', text: '有些人从身旁经过，连一个眼神都来不及留下；有些人却隔着遥远的屏幕，在几句寻常的交谈里，悄然走进了另一个人的注意。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '人与人的相遇，有时很难说清缘由。它不一定发生在某个值得纪念的日子，也未必需要一场精心安排的邂逅。或许只是一个偶然的开始，几句并不起眼的话，便让两个原本没有交集的人，有了继续交谈的理由。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '认识你，其实也不过两天。' },
        { type: 'p', text: '两天是一个很短的时间，短到不足以了解一个人的过去，也不足以看清一个人的全部。关于你，我还有许多不知道的事情。你的喜好、你的习惯，你面对生活时的模样，以及那些藏在寻常日子里的小小情绪，都还需要时间慢慢告诉我。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '但有意思的是，有些感觉似乎并不需要等到一切都明了，才允许自己承认。' },
        { type: 'p', text: '譬如，与你交谈时的那份自在。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '我很喜欢这种感觉。没有刻意寻找的话题，也不需要费力维持什么，只是很自然地说着一些寻常的话，时间便在不知不觉间走过了。等到对话结束，才发觉，原来一个普通的日子，也可以因为某个人的出现，而多出一点值得回味的东西。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '我想，这大概就是好感最初的模样。' },
        { type: 'p', text: '人们常常谈论一见钟情，总喜欢把它描绘成一场盛大的相遇。但我始终觉得，心动未必意味着在初见时便认定了什么。它更像是在人海中偶然遇见一个人，忽然生出一点好奇，想知道她究竟是怎样的人，想再听她说一些话，也想看看这场偶然能不能有一个自然的后续。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '而我对你的感觉，大抵如此。' },
        { type: 'p', text: '我并不想过早地为这份好感赋予什么郑重的名字。毕竟，认识一个人从来不是靠几句交谈便能完成的事情。隔着屏幕，我们能够分享情绪，却还无法看见彼此生活的全部。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '所以，我更愿意把那些尚未了解的部分留给时间。' },
        { type: 'p', text: '以后可以慢慢聊，慢慢认识。听你讲一些开心的事情，也听你说说那些不那么开心的时刻。认识你的喜好，也认识你偶尔的小脾气。比起喜欢一个自己想象出来的模样，我更期待有一天，能够认识真实的你。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '彤彤，我不知道这场相遇最终会走向哪里，也不想急着替它安排一个结局。' },
        { type: 'p', text: '我只是觉得，在这样一个人来人往的世界里，能够遇见一个让自己感到舒服的人，是一件很值得庆幸的小事。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '或许两天还不足以留下多么深刻的故事，但它足以让我对接下来的日子，产生一点不一样的期待。' }
      ]
    },
    {
      blocks: [
        { type: 'p', text: '虽然我们认识的时间很短，但是因为你，我会开始期待明天。', final: true }
      ]
    }
  ];

  const LAST_PAGE = LETTER_PAGES.length - 1;
  const FINAL_CLAUSES = ['虽然我们认识的时间很短，', '但是因为你，', '我会开始期待明天。'];
  const SCENE_ORDER = ['ticket', 'train', 'pier', 'shore'];
  const TRAIN_INITIAL_WHISPER = '夜还长，轻触车里的微光。';
  const PIER_INITIAL_WHISPER = '海风里，像藏着一张纸条。';

  const $ = (id) => document.getElementById(id);
  const delay = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

  let dom = null;
  let stage = 'ticket';
  let runId = 0;
  let transitionLock = false;
  let interactionLock = false;
  let pendingTimers = new Set();
  let pageToken = 0;
  let pageIndex = 0;
  let letterOpen = false;
  let trainExplored = new Set();
  let arrivalReady = false;
  let clueFound = false;
  let clueOpen = false;
  let endingPhase = 'idle';
  let shoreWarmTimer = 0;
  let lastFocusedBeforeClue = null;
  let initialized = false;
  let lastInputWasKeyboard = false;

  function cacheDom() {
    dom = {
      journey: $('journey'),
      scenes: {
        ticket: $('sceneTicket'),
        train: $('sceneTrain'),
        pier: $('scenePier'),
        shore: $('sceneShore')
      },
      ticketButton: $('ticketButton'),
      ticketHint: document.querySelector('.ticket-hint'),
      trainRouteButton: $('trainRouteButton'),
      arrivalPrefix: $('arrivalPrefix'),
      arrivalAction: $('arrivalAction'),
      trainWhisper: $('trainWhisper'),
      windowSpot: $('windowSpot'),
      teaSpot: $('teaSpot'),
      bookSpot: $('bookSpot'),
      pierWhisper: $('pierWhisper'),
      clockSpot: $('clockSpot'),
      lighthouseSpot: $('lighthouseSpot'),
      clueSpot: $('clueSpot'),
      clueCard: $('clueCard'),
      clueClose: $('clueClose'),
      pierSteps: $('pierSteps'),
      stepSeven: document.querySelector('.pier-step.step-7'),
      envelopeButton: $('envelopeButton'),
      envelopeHint: $('envelopeHint'),
      letterTheater: $('letterTheater'),
      letterPaper: $('letterPaper'),
      letterContent: $('letterContent'),
      letterDots: $('letterDots'),
      continueButton: $('continueButton'),
      endingLayer: $('endingLayer'),
      endingGreeting: $('endingGreeting'),
      endingFinal: $('endingFinal'),
      soundToggle: $('soundToggle'),
      replayButton: $('replayButton'),
      transitionLayer: $('transitionLayer')
    };
  }

  function setInert(element, inactive) {
    if (!element) return;
    if (inactive) {
      element.setAttribute('inert', '');
      element.setAttribute('aria-hidden', 'true');
      try {
        element.inert = true;
      } catch (error) {
        // Attribute + aria-hidden remain the fallbacks for older embedded WebViews.
      }
    } else {
      element.removeAttribute('inert');
      element.removeAttribute('aria-hidden');
      try {
        element.inert = false;
      } catch (error) {
        // No-op on older embedded WebViews.
      }
    }
  }

  function setSceneHidden(element, hidden) {
    if (!element) return;
    if (hidden) {
      element.setAttribute('aria-hidden', 'true');
      element.setAttribute('inert', '');
      try {
        element.inert = true;
      } catch (error) {
        // Attribute fallback is enough.
      }
    } else {
      element.removeAttribute('aria-hidden');
      element.removeAttribute('inert');
      try {
        element.inert = false;
      } catch (error) {
        // Attribute fallback is enough.
      }
    }
  }

  function later(callback, milliseconds) {
    const timer = window.setTimeout(() => {
      pendingTimers.delete(timer);
      callback();
    }, milliseconds);
    pendingTimers.add(timer);
    return timer;
  }

  function cancelTimer(timer) {
    if (!timer) return;
    window.clearTimeout(timer);
    pendingTimers.delete(timer);
  }

  function clearPendingTimers() {
    for (const timer of pendingTimers) window.clearTimeout(timer);
    pendingTimers.clear();
  }

  function updateSoundUI(enabled) {
    if (!dom || !dom.soundToggle) return;
    const isEnabled = typeof enabled === 'boolean' ? enabled : window.JourneyAudio.isEnabled();
    dom.soundToggle.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
    dom.soundToggle.setAttribute('aria-label', isEnabled ? '静音' : '开启声音');
  }

  function wakeAudio() {
    window.JourneyAudio.wake();
    updateSoundUI(window.JourneyAudio.isEnabled());
  }

  function setDatasetStage(value) {
    stage = value;
    dom.journey.dataset.stage = value;
    document.body.dataset.stage = value;
  }

  function focusScene(sceneKey) {
    const scene = dom.scenes[sceneKey];
    if (!scene) return;
    if (!scene.hasAttribute('tabindex')) scene.setAttribute('tabindex', '-1');
    if (lastInputWasKeyboard || sceneKey === 'shore') {
      try {
        scene.focus({ preventScroll: true });
      } catch (error) {
        scene.focus();
      }
    }
  }

  /* --------------------------------------------------------------------------
     Scene transitions
     -------------------------------------------------------------------------- */

  function swapScene(nextKey) {
    const currentScene = dom.scenes[stage];
    const nextScene = dom.scenes[nextKey];
    if (currentScene === nextScene) return;

    setSceneHidden(currentScene, true);
    currentScene.classList.remove('is-active');
    currentScene.classList.add('is-leaving');
    later(() => currentScene.classList.remove('is-leaving'), 1850);

    setSceneHidden(nextScene, false);
    nextScene.classList.add('is-active');

    setDatasetStage(nextKey);
    window.JourneyArt.setActive(nextKey);
    window.JourneyAudio.setStage(nextKey);
    onEnterScene(nextKey);
  }

  async function moveTo(nextKey, type, swapDelay) {
    if (transitionLock) return false;
    transitionLock = true;
    interactionLock = true;
    const token = runId;

    window.JourneyArt.transition(type, 1900);
    await delay(swapDelay);
    if (token !== runId) return false;

    swapScene(nextKey);
    await delay(960);
    if (token !== runId) return false;

    transitionLock = false;
    interactionLock = false;
    return true;
  }

  function onEnterScene(nextKey) {
    const token = runId;
    if (nextKey === 'shore') {
      cancelTimer(shoreWarmTimer);
      endingPhase = 'envelope';
      dom.journey.dataset.phase = 'envelope';
      window.JourneyArt.setShoreMode('envelope');
      window.JourneyArt.setShoreWarm(false);
      dom.scenes.shore.classList.remove('is-warm', 'is-calm', 'is-letter', 'is-ending', 'is-opening');
      dom.envelopeButton.disabled = false;
      shoreWarmTimer = later(() => {
        if (token !== runId || stage !== 'shore') return;
        dom.scenes.shore.classList.add('is-warm');
        window.JourneyArt.setShoreWarm(true);
      }, 1050);
    }
    focusScene(nextKey);
  }

  /* --------------------------------------------------------------------------
     Act I — the ticket
     -------------------------------------------------------------------------- */

  function bindTicketTilt() {
    const ticket = dom.ticketButton;
    const canHover = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false;
    if (!canHover) return;

    ticket.addEventListener('pointermove', (event) => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      const rect = ticket.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      ticket.style.setProperty('--tilt-x', `${((0.5 - y) * 7).toFixed(2)}deg`);
      ticket.style.setProperty('--tilt-y', `${((x - 0.5) * 9).toFixed(2)}deg`);
      ticket.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      ticket.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });

    ticket.addEventListener('pointerleave', () => {
      ticket.style.setProperty('--tilt-x', '0deg');
      ticket.style.setProperty('--tilt-y', '0deg');
      ticket.style.setProperty('--mx', '26%');
      ticket.style.setProperty('--my', '18%');
    });
  }

  async function boardTicket() {
    if (transitionLock || stage !== 'ticket') return;
    wakeAudio();
    window.JourneyAudio.play('ticket');
    window.JourneyAudio.setStage('board');
    dom.ticketButton.disabled = true;
    dom.scenes.ticket.classList.add('is-boarding');
    const success = await moveTo('train', 'board', 630);
    if (!success) {
      dom.ticketButton.disabled = false;
      dom.scenes.ticket.classList.remove('is-boarding');
    }
  }

  /* --------------------------------------------------------------------------
     Act II — night train surprises
     -------------------------------------------------------------------------- */

  function sayWhisper(element, text, options) {
    if (!element) return 0;
    const settings = Object.assign({ highlight: false, immediate: false }, options || {});
    const sequence = (Number(element.dataset.seq) || 0) + 1;
    element.dataset.seq = String(sequence);
    cancelTimer(element._sayTimer);

    const commit = () => {
      element.textContent = text;
      element.classList.remove('is-swapping');
      element.classList.toggle('is-highlight', Boolean(settings.highlight));
    };

    element.classList.remove('is-highlight');
    if (settings.immediate) {
      commit();
    } else {
      element.classList.add('is-swapping');
      element._sayTimer = later(commit, 140);
    }
    return sequence;
  }

  function scheduleWhisper(element, text, milliseconds, options, expectedSequence) {
    const token = runId;
    later(() => {
      if (token !== runId) return;
      if (expectedSequence != null && Number(element.dataset.seq) !== expectedSequence) return;
      sayWhisper(element, text, options);
    }, milliseconds);
  }

  function revealTrainObject(key) {
    if (interactionLock || transitionLock || stage !== 'train') return;
    wakeAudio();
    trainExplored.add(key);

    let text = '';
    let sound = 'soft';
    if (key === 'window') {
      text = '窗外有颗星，正替今夜赶路。';
      sound = 'window';
      dom.windowSpot.classList.add('is-explored');
      window.JourneyArt.triggerComet();
    } else if (key === 'tea') {
      text = '茶还温着，夜就慢了下来。';
      sound = 'tea';
      dom.teaSpot.classList.add('is-revealed');
    } else if (key === 'book') {
      text = '书页间夹着一句话：“慢慢聊，也很好。”';
      sound = 'book';
      dom.bookSpot.classList.add('is-revealed');
    }

    window.JourneyAudio.play(sound);
    const sequence = sayWhisper(dom.trainWhisper, text, { highlight: false });

    if (!arrivalReady && trainExplored.size >= 2) {
      arrivalReady = true;
      dom.trainRouteButton.classList.add('is-ready');
      dom.arrivalPrefix.textContent = '抵达';
      dom.arrivalAction.textContent = '轻触到站';
      dom.trainRouteButton.setAttribute('aria-label', '抵达第七码头，轻触到站');
      scheduleWhisper(dom.trainWhisper, '听见了吗？海的声音近了。', 1350, { highlight: true }, sequence);
    }
  }

  async function arriveAtPier() {
    if (interactionLock || transitionLock || stage !== 'train') return;
    wakeAudio();
    if (!arrivalReady) {
      window.JourneyAudio.play('soft');
      sayWhisper(dom.trainWhisper, '再坐一会儿，海还没到窗外。', { highlight: false });
      return;
    }

    window.JourneyAudio.play('arrivalBell');
    window.JourneyAudio.setStage('pier');
    dom.trainRouteButton.disabled = true;
    const success = await moveTo('pier', 'arrival', 790);
    if (!success) dom.trainRouteButton.disabled = false;
  }

  function resetTrainState() {
    trainExplored = new Set();
    arrivalReady = false;
    dom.windowSpot.classList.remove('is-explored');
    dom.teaSpot.classList.remove('is-revealed');
    dom.bookSpot.classList.remove('is-revealed');
    dom.trainRouteButton.classList.remove('is-ready');
    dom.trainRouteButton.disabled = false;
    dom.arrivalPrefix.textContent = '下一站';
    dom.arrivalAction.textContent = '轻触到站';
    dom.trainRouteButton.setAttribute('aria-label', '下一站，第七码头；轻触到站');
    cancelTimer(dom.trainWhisper._sayTimer);
    dom.trainWhisper.textContent = TRAIN_INITIAL_WHISPER;
    dom.trainWhisper.classList.remove('is-swapping', 'is-highlight');
    dom.trainWhisper.dataset.seq = '0';
  }

  /* --------------------------------------------------------------------------
     Act III — pier VII exploration
     -------------------------------------------------------------------------- */

  function pierSiblings() {
    return Array.prototype.slice.call(dom.scenes.pier.children).filter((element) => element !== dom.clueCard);
  }

  function setPierBackgroundInert(inactive) {
    pierSiblings().forEach((element) => {
      if (inactive) {
        element.setAttribute('inert', '');
        try {
          element.inert = true;
        } catch (error) {
          // Fallback attributes are enough.
        }
      } else {
        element.removeAttribute('inert');
        try {
          element.inert = false;
        } catch (error) {
          // Fallback attributes are enough.
        }
      }
    });
  }

  function openClue() {
    if (interactionLock || transitionLock || stage !== 'pier' || clueOpen) return;
    wakeAudio();
    window.JourneyAudio.play('paper');
    lastFocusedBeforeClue = document.activeElement;
    clueFound = true;
    clueOpen = true;
    dom.clueSpot.classList.add('is-found');
    setPierBackgroundInert(true);
    dom.clueCard.classList.add('is-visible');
    dom.clueCard.setAttribute('aria-hidden', 'false');
    later(() => dom.clueClose.focus({ preventScroll: true }), 80);
  }

  function closeClue() {
    if (!clueOpen || stage !== 'pier') return;
    clueOpen = false;
    dom.clueCard.classList.remove('is-visible');
    dom.clueCard.setAttribute('aria-hidden', 'true');
    setPierBackgroundInert(false);
    dom.pierSteps.classList.add('is-lit');
    sayWhisper(dom.pierWhisper, '月光落在第七级台阶了。', { highlight: true });
    later(() => {
      if (stage === 'pier') dom.stepSeven.focus({ preventScroll: true });
    }, 120);
  }

  function ringClock() {
    if (interactionLock || transitionLock || stage !== 'pier') return;
    wakeAudio();
    window.JourneyAudio.play('clock');
    dom.clockSpot.classList.remove('is-rung');
    void dom.clockSpot.offsetWidth;
    dom.clockSpot.classList.add('is-rung');
    sayWhisper(dom.pierWhisper, '二十三时四十七分，夜刚好停在这里。', { highlight: false });
  }

  function wakeLighthouse() {
    if (interactionLock || transitionLock || stage !== 'pier') return;
    wakeAudio();
    window.JourneyAudio.play('lighthouse');
    dom.lighthouseSpot.classList.add('is-awake');
    window.JourneyArt.boostLighthouse(0.84);
    window.JourneyArt.triggerMeteor();
    sayWhisper(dom.pierWhisper, '灯塔转过来时，海忽然亮了一瞬。', { highlight: true });
  }

  function handleStepClick(step) {
    if (interactionLock || transitionLock || stage !== 'pier' || clueOpen) return;
    wakeAudio();
    if (!clueFound) {
      window.JourneyAudio.play('soft');
      sayWhisper(dom.pierWhisper, '月光还没落到这里。', { highlight: false });
      return;
    }
    if (step !== 7) {
      window.JourneyAudio.play('soft');
      sayWhisper(dom.pierWhisper, '再下一级，月光就停在那里。', { highlight: true });
      return;
    }
    departPier();
  }

  async function departPier() {
    if (interactionLock || transitionLock || stage !== 'pier') return;
    window.JourneyAudio.play('step');
    window.JourneyAudio.setStage('shore');
    dom.pierSteps.classList.add('is-departing');
    const success = await moveTo('shore', 'outbound', 840);
    if (!success) dom.pierSteps.classList.remove('is-departing');
  }

  function resetPierState() {
    clueFound = false;
    clueOpen = false;
    lastFocusedBeforeClue = null;
    dom.clueSpot.classList.remove('is-found');
    dom.clockSpot.classList.remove('is-rung');
    dom.lighthouseSpot.classList.remove('is-awake');
    dom.pierSteps.classList.remove('is-lit', 'is-departing');
    dom.clueCard.classList.remove('is-visible');
    dom.clueCard.setAttribute('aria-hidden', 'true');
    setPierBackgroundInert(false);
    cancelTimer(dom.pierWhisper._sayTimer);
    dom.pierWhisper.textContent = PIER_INITIAL_WHISPER;
    dom.pierWhisper.classList.remove('is-swapping', 'is-highlight');
    dom.pierWhisper.dataset.seq = '0';
  }

  /* --------------------------------------------------------------------------
     Act IV & V — envelope, letter, ending
     -------------------------------------------------------------------------- */

  function buildLetterDots() {
    dom.letterDots.innerHTML = '';
    LETTER_PAGES.forEach(() => {
      const dot = document.createElement('i');
      dom.letterDots.appendChild(dot);
    });
  }

  function updateLetterDots() {
    const dots = dom.letterDots.children;
    for (let index = 0; index < dots.length; index += 1) {
      dots[index].classList.toggle('is-past', index < pageIndex);
      dots[index].classList.toggle('is-current', index === pageIndex);
    }
  }

  function isShortParagraph(text) {
    return text.length <= 25;
  }

  function renderLetterPage(index) {
    pageIndex = index;
    const page = LETTER_PAGES[index];
    dom.letterPaper.style.setProperty('--fit', '1');
    dom.letterContent.innerHTML = '';
    dom.letterContent.classList.remove('is-revealing-final');

    let paragraphIndex = 0;
    let hasFinal = false;
    page.blocks.forEach((block) => {
      let element;
      if (block.type === 'heading') {
        element = document.createElement('h2');
        element.className = 'letter-heading';
      } else {
        element = document.createElement('p');
        element.className = 'letter-paragraph';
        if (isShortParagraph(block.text)) element.classList.add('is-short');
        if (block.final) {
          element.classList.add('is-final');
          hasFinal = true;
          dom.letterContent.classList.add('is-revealing-final');
        }
        element.style.setProperty('--i', String(paragraphIndex));
        paragraphIndex += 1;
      }
      if (block.final && FINAL_CLAUSES.join('') === block.text) {
        FINAL_CLAUSES.forEach((clause) => {
          const span = document.createElement('span');
          span.className = 'final-clause';
          span.textContent = clause;
          element.appendChild(span);
        });
      } else {
        element.textContent = block.text;
      }
      dom.letterContent.appendChild(element);
    });

    updateLetterDots();
    fitLetterPage();
    requestAnimationFrame(() => fitLetterPage());
    if (hasFinal) {
      // A second pass after layout catches narrow devices where the fallback font wraps differently.
      window.setTimeout(() => {
        if (pageIndex === index && letterOpen) fitLetterPage();
      }, 100);
    }
  }

  function fitLetterPage() {
    if (!dom || !dom.letterContent) return;
    let fit = 1;
    dom.letterPaper.style.setProperty('--fit', '1');
    let guard = 0;
    while (dom.letterContent.scrollHeight > dom.letterContent.clientHeight + 1 && fit > 0.74 && guard < 16) {
      fit = Math.round((fit - 0.02) * 100) / 100;
      dom.letterPaper.style.setProperty('--fit', String(fit));
      guard += 1;
    }
  }

  function revealDelayForPage(page) {
    if (page.blocks.some((block) => block.final)) return 4700;
    const paragraphCount = page.blocks.filter((block) => block.type === 'p').length;
    const lastParagraphStart = 680 + Math.max(0, paragraphCount - 1) * 460;
    return Math.max(2200, lastParagraphStart + 1050 + 470);
  }

  function scheduleContinue(delayMilliseconds, token) {
    later(() => {
      if (token !== pageToken || !letterOpen || stage !== 'shore') return;
      if (!dom.scenes.shore.classList.contains('is-letter') || dom.scenes.shore.classList.contains('is-ending')) return;
      dom.continueButton.disabled = false;
      interactionLock = false;
    }, delayMilliseconds);
  }

  function prepareLetterPage(index, extraDelay) {
    pageToken += 1;
    const token = pageToken;
    dom.continueButton.disabled = true;
    renderLetterPage(index);
    scheduleContinue(revealDelayForPage(LETTER_PAGES[index]) + (extraDelay || 0), token);
  }

  async function openEnvelope() {
    if (interactionLock || transitionLock || stage !== 'shore' || letterOpen) return;
    wakeAudio();
    window.JourneyAudio.play('envelope');
    window.JourneyAudio.setStage('letter');
    interactionLock = true;
    letterOpen = true;
    const token = runId;

    dom.envelopeButton.disabled = true;
    dom.scenes.shore.classList.add('is-opening');
    dom.journey.dataset.phase = 'opening';

    await delay(1280);
    if (token !== runId) return;

    dom.scenes.shore.classList.add('is-letter');
    dom.letterTheater.setAttribute('aria-hidden', 'false');
    window.JourneyArt.setActive('letter');
    window.JourneyArt.setShoreMode('letter');
    dom.journey.dataset.phase = 'letter';
    endingPhase = 'letter';
    try {
      dom.letterPaper.focus({ preventScroll: true });
    } catch (error) {
      dom.letterPaper.focus();
    }

    await delay(580);
    if (token !== runId) return;
    prepareLetterPage(0, 0);
  }

  function advanceLetterPage() {
    if (interactionLock || transitionLock || !letterOpen || pageIndex >= LAST_PAGE) return;
    interactionLock = true;
    pageToken += 1;
    const token = pageToken;
    const nextIndex = pageIndex + 1;
    const nextPage = LETTER_PAGES[nextIndex];
    dom.continueButton.disabled = true;
    wakeAudio();
    window.JourneyAudio.play(nextPage.blocks.some((block) => block.final) ? 'finalPage' : 'page');

    dom.letterPaper.classList.remove('is-turning');
    void dom.letterPaper.offsetWidth;
    dom.letterPaper.classList.add('is-turning');

    later(() => {
      if (token !== pageToken) return;
      dom.letterPaper.style.setProperty('--fit', '1');
      renderLetterPage(nextIndex);
    }, 345);

    later(() => {
      if (token !== pageToken) return;
      dom.letterPaper.classList.remove('is-turning');
    }, 920);

    later(() => {
      if (token !== pageToken || !letterOpen || stage !== 'shore') return;
      dom.continueButton.disabled = false;
      interactionLock = false;
    }, 345 + revealDelayForPage(nextPage));
  }

  function showEndingLine(element) {
    element.classList.remove('is-leaving');
    element.setAttribute('aria-hidden', 'false');
    void element.offsetWidth;
    element.classList.add('is-visible');
  }

  function hideEndingLine(element) {
    element.classList.remove('is-visible');
    element.classList.add('is-leaving');
    element.setAttribute('aria-hidden', 'true');
  }

  async function runEnding(token) {
    await delay(2250);
    if (token !== runId) return;
    endingPhase = 'quiet-pause';

    await delay(1900);
    if (token !== runId) return;
    endingPhase = 'greeting';
    dom.endingLayer.classList.add('is-active');
    showEndingLine(dom.endingGreeting);

    await delay(1700 + 4700);
    if (token !== runId) return;
    hideEndingLine(dom.endingGreeting);

    await delay(1550);
    if (token !== runId) return;
    await delay(1250);
    if (token !== runId) return;

    endingPhase = 'final';
    showEndingLine(dom.endingFinal);

    await delay(1800 + 6800);
    if (token !== runId) return;
    hideEndingLine(dom.endingFinal);

    await delay(1750);
    if (token !== runId) return;
    await delay(1100);
    if (token !== runId) return;

    endingPhase = 'complete';
    dom.endingLayer.classList.remove('is-active');
    dom.scenes.shore.classList.add('is-calm');
    window.JourneyArt.setShoreMode('calm');
    dom.replayButton.classList.add('is-visible');
    dom.journey.dataset.phase = 'quiet';
    interactionLock = false;
  }

  function finishLetter() {
    if (interactionLock || transitionLock || !letterOpen || pageIndex !== LAST_PAGE) return;
    interactionLock = true;
    dom.continueButton.disabled = true;
    wakeAudio();
    window.JourneyAudio.play('page');
    window.JourneyAudio.setStage('ending');
    const token = runId;

    dom.scenes.shore.classList.add('is-ending');
    dom.letterTheater.setAttribute('aria-hidden', 'true');
    dom.journey.dataset.phase = 'ending';
    window.JourneyArt.setActive('ending');
    window.JourneyArt.setShoreMode('ending');
    endingPhase = 'fading-paper';
    runEnding(token);
  }

  function resetShoreState() {
    letterOpen = false;
    pageIndex = 0;
    pageToken += 1;
    endingPhase = 'idle';
    dom.scenes.shore.classList.remove('is-opening', 'is-letter', 'is-ending', 'is-warm', 'is-calm');
    dom.envelopeButton.disabled = false;
    dom.envelopeHint.style.removeProperty('opacity');
    dom.letterTheater.setAttribute('aria-hidden', 'true');
    dom.letterPaper.classList.remove('is-turning');
    dom.letterPaper.style.setProperty('--fit', '1');
    dom.letterContent.innerHTML = '';
    dom.letterContent.classList.remove('is-revealing-final');
    dom.continueButton.disabled = true;
    dom.endingLayer.classList.remove('is-active');
    [dom.endingGreeting, dom.endingFinal].forEach((line) => {
      line.classList.remove('is-visible', 'is-leaving');
      line.setAttribute('aria-hidden', 'true');
    });
    buildLetterDots();
  }

  /* --------------------------------------------------------------------------
     Re-entry, replay, and wiring
     -------------------------------------------------------------------------- */

  function resetJourney(options) {
    const settings = Object.assign({ initial: false, focus: false }, options || {});
    runId += 1;
    clearPendingTimers();
    cancelTimer(shoreWarmTimer);
    transitionLock = false;
    interactionLock = false;

    window.JourneyArt.cancelTransition();
    window.JourneyArt.reset();

    SCENE_ORDER.forEach((key) => {
      const scene = dom.scenes[key];
      scene.className = `scene scene-${key}`;
      setSceneHidden(scene, true);
    });
    const ticketScene = dom.scenes.ticket;
    setSceneHidden(ticketScene, false);
    ticketScene.classList.add('is-active');
    dom.ticketButton.disabled = false;
    dom.ticketButton.style.removeProperty('--tilt-x');
    dom.ticketButton.style.removeProperty('--tilt-y');
    dom.ticketButton.style.removeProperty('--mx');
    dom.ticketButton.style.removeProperty('--my');

    // Restart the opening ticket entrance on replay.
    const ticketStage = ticketScene.querySelector('.ticket-stage');
    if (ticketStage) {
      ticketStage.style.animation = 'none';
      void ticketStage.offsetWidth;
      ticketStage.style.animation = '';
    }

    resetTrainState();
    resetPierState();
    resetShoreState();
    dom.replayButton.classList.remove('is-visible');

    setDatasetStage('ticket');
    dom.journey.dataset.phase = 'intro';
    dom.journey.dataset.ready = 'true';
    window.JourneyArt.setActive('ticket');
    window.JourneyAudio.setStage('ticket');
    updateSoundUI(window.JourneyAudio.isEnabled());

    if (settings.focus) {
      try {
        dom.ticketButton.focus({ preventScroll: true });
      } catch (error) {
        dom.ticketButton.focus();
      }
    }
  }

  function bindEvents() {
    dom.ticketButton.addEventListener('click', boardTicket);

    dom.windowSpot.addEventListener('click', () => revealTrainObject('window'));
    dom.teaSpot.addEventListener('click', () => revealTrainObject('tea'));
    dom.bookSpot.addEventListener('click', () => revealTrainObject('book'));
    dom.trainRouteButton.addEventListener('click', arriveAtPier);

    dom.clockSpot.addEventListener('click', ringClock);
    dom.lighthouseSpot.addEventListener('click', wakeLighthouse);
    dom.clueSpot.addEventListener('click', openClue);
    dom.clueClose.addEventListener('click', closeClue);
    dom.clueCard.addEventListener('click', (event) => {
      if (event.target === dom.clueCard) closeClue();
    });
    dom.pierSteps.addEventListener('click', (event) => {
      const button = event.target.closest ? event.target.closest('.pier-step') : null;
      if (!button) return;
      handleStepClick(Number(button.dataset.step));
    });

    dom.envelopeButton.addEventListener('click', openEnvelope);
    dom.continueButton.addEventListener('click', () => {
      if (interactionLock || dom.continueButton.disabled) return;
      if (pageIndex === LAST_PAGE) finishLetter();
      else advanceLetterPage();
    });

    dom.soundToggle.addEventListener('click', () => {
      window.JourneyAudio.toggle();
      updateSoundUI(window.JourneyAudio.isEnabled());
    });
    dom.replayButton.addEventListener('click', () => resetJourney({ focus: true }));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') lastInputWasKeyboard = true;
      if (event.key === 'Escape' && clueOpen) closeClue();
    }, true);
    document.addEventListener('pointerdown', () => {
      lastInputWasKeyboard = false;
    }, true);

    window.addEventListener('resize', () => {
      if (letterOpen && stage === 'shore') fitLetterPage();
    }, { passive: true });
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => {
        if (letterOpen && stage === 'shore') fitLetterPage();
      }, 220);
    }, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        if (letterOpen && stage === 'shore') fitLetterPage();
      }, { passive: true });
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    cacheDom();
    window.JourneyArt.init();
    window.JourneyAudio.init({ onChange: updateSoundUI });
    bindEvents();
    bindTicketTilt();
    resetJourney({ initial: true });
  }

  window.JourneyApp = {
    getState() {
      return {
        stage,
        phase: endingPhase,
        letterOpen,
        page: pageIndex,
        pages: LETTER_PAGES.length,
        trainExplored: Array.from(trainExplored),
        arrivalReady,
        clueFound,
        clueOpen,
        locked: interactionLock || transitionLock,
        audio: window.JourneyAudio.isEnabled()
      };
    },
    getLetterPages() {
      return LETTER_PAGES.map((page) => page.blocks.map((block) => block.text));
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
