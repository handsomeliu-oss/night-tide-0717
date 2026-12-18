(function () {
  'use strict';

  const MIXES = {
    ticket: { train: 0.24, sea: 0 },
    board: { train: 0.56, sea: 0 },
    train: { train: 0.56, sea: 0 },
    pier: { train: 0, sea: 0.64 },
    shore: { train: 0, sea: 0.56 },
    letter: { train: 0, sea: 0.35 },
    ending: { train: 0, sea: 0.44 }
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function createSfx() {
    let context = null;
    let output = null;
    let noiseBuffer = null;

    function ensure() {
      if (context) return context;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      try {
        context = new AudioContextClass();
        output = context.createGain();
        output.gain.value = 0.42;
        output.connect(context.destination);
        const length = Math.floor(context.sampleRate * 1.4);
        noiseBuffer = context.createBuffer(1, length, context.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let last = 0;
        for (let index = 0; index < length; index += 1) {
          const white = Math.random() * 2 - 1;
          last = last * 0.76 + white * 0.24;
          data[index] = last;
        }
      } catch (error) {
        context = null;
        output = null;
      }
      return context;
    }

    function unlock() {
      const ctx = ensure();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }

    function tone(freq, options) {
      if (!context || !output) return;
      const settings = Object.assign({ delay: 0, duration: 1.2, gain: 0.12, type: 'sine', attack: 0.008, detune: 0, pan: 0 }, options);
      const start = context.currentTime + settings.delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = settings.type;
      oscillator.frequency.setValueAtTime(freq, start);
      oscillator.detune.setValueAtTime(settings.detune, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, settings.gain), start + settings.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + settings.duration);
      let tail = gain;
      if (context.createStereoPanner && settings.pan) {
        const panner = context.createStereoPanner();
        panner.pan.setValueAtTime(clamp(settings.pan, -1, 1), start);
        gain.connect(panner);
        tail = panner;
      }
      oscillator.connect(gain);
      tail.connect(output);
      oscillator.start(start);
      oscillator.stop(start + settings.duration + 0.06);
    }

    function noise(options) {
      if (!context || !output || !noiseBuffer) return;
      const settings = Object.assign({ delay: 0, duration: 0.45, gain: 0.09, from: 500, to: 2600, q: 0.7, type: 'bandpass' }, options);
      const start = context.currentTime + settings.delay;
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = settings.type;
      filter.Q.value = settings.q;
      filter.frequency.setValueAtTime(settings.from, start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, settings.to), start + settings.duration);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, settings.gain), start + Math.min(0.08, settings.duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + settings.duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(output);
      source.start(start);
      source.stop(start + settings.duration + 0.04);
    }

    function chime(notes, spacing, gain) {
      notes.forEach((note, index) => {
        const delay = index * spacing;
        tone(note, { delay, duration: 2.2 - index * 0.1, gain: gain || 0.085, pan: (index % 2 ? 0.22 : -0.18) });
        tone(note * 2.005, { delay: delay + 0.005, duration: 1.4, gain: (gain || 0.085) * 0.25, pan: (index % 2 ? -0.12 : 0.16) });
      });
    }

    const sounds = {
      ticket() {
        noise({ duration: 0.36, gain: 0.07, from: 2300, to: 620, q: 0.8 });
        chime([659.25, 830.61, 987.77, 1318.51], 0.075, 0.07);
        tone(164.81, { duration: 1.7, gain: 0.08, type: 'sine' });
      },
      window() {
        noise({ duration: 0.95, gain: 0.045, from: 720, to: 4400, q: 0.5, type: 'bandpass' });
        chime([987.77, 1318.51, 1661.22, 1975.53], 0.105, 0.06);
        tone(246.94, { duration: 1.9, gain: 0.045 });
      },
      tea() {
        noise({ duration: 0.62, gain: 0.032, from: 1100, to: 2900, q: 0.5 });
        chime([440, 659.25, 880], 0.11, 0.055);
        tone(110, { duration: 1.25, gain: 0.085, type: 'sine' });
      },
      book() {
        noise({ duration: 0.34, gain: 0.075, from: 1600, to: 520, q: 0.62 });
        chime([587.33, 739.99, 987.77], 0.12, 0.056);
      },
      soft() {
        tone(329.63, { duration: 0.85, gain: 0.04 });
        tone(493.88, { delay: 0.06, duration: 0.9, gain: 0.028 });
      },
      arrivalBell() {
        const base = 392;
        const partials = [1, 2.01, 2.74, 4.07, 5.32];
        partials.forEach((ratio, index) => {
          tone(base * ratio, { duration: 3.4 - index * 0.34, gain: 0.13 / (1 + index * 0.7), pan: -0.08 + index * 0.04 });
          tone(base * ratio, { delay: 0.64, duration: 3.0 - index * 0.3, gain: 0.08 / (1 + index * 0.7), pan: 0.12 - index * 0.04 });
        });
        noise({ duration: 1.2, gain: 0.04, from: 400, to: 120, q: 0.4, type: 'lowpass' });
      },
      clock() {
        noise({ duration: 0.32, gain: 0.03, from: 700, to: 280, q: 0.4, type: 'bandpass' });
        [261.63, 392, 523.25].forEach((freq, index) => tone(freq, { delay: index * 0.12, duration: 2.1, gain: 0.075 - index * 0.012, pan: -0.1 + index * 0.1 }));
      },
      paper() {
        noise({ duration: 0.5, gain: 0.085, from: 1300, to: 3800, q: 0.48, type: 'bandpass' });
        noise({ delay: 0.08, duration: 0.4, gain: 0.042, from: 2600, to: 860, q: 0.6, type: 'bandpass' });
      },
      lighthouse() {
        noise({ duration: 1.6, gain: 0.04, from: 360, to: 1700, q: 0.45 });
        chime([523.25, 659.25, 783.99, 1046.5], 0.13, 0.046);
        tone(87.31, { duration: 2.4, gain: 0.055 });
      },
      step() {
        chime([392, 587.33, 783.99, 1174.66], 0.105, 0.075);
        noise({ duration: 1.25, gain: 0.045, from: 2600, to: 260, q: 0.4, type: 'bandpass' });
        tone(98, { duration: 2.6, gain: 0.085 });
      },
      envelope() {
        noise({ duration: 0.72, gain: 0.075, from: 2700, to: 420, q: 0.55, type: 'bandpass' });
        tone(73.42, { delay: 0.26, duration: 2.6, gain: 0.095 });
        chime([293.66, 440, 554.37, 659.25], 0.15, 0.055);
      },
      page() {
        noise({ duration: 0.46, gain: 0.055, from: 2100, to: 680, q: 0.55, type: 'bandpass' });
        tone(329.63, { delay: 0.06, duration: 1.25, gain: 0.036 });
        tone(493.88, { delay: 0.16, duration: 1.3, gain: 0.025 });
      },
      finalPage() {
        noise({ duration: 0.64, gain: 0.05, from: 1900, to: 540, q: 0.52, type: 'bandpass' });
        chime([440, 554.37, 659.25, 880], 0.15, 0.045);
        tone(146.83, { duration: 3.3, gain: 0.07 });
      },
      toggleOn() {
        chime([523.25, 783.99], 0.09, 0.045);
      },
      toggleOff() {
        tone(392, { duration: 0.36, gain: 0.045 });
        tone(293.66, { delay: 0.08, duration: 0.4, gain: 0.032 });
      }
    };

    return {
      unlock,
      play(name) {
        const sound = sounds[name];
        if (!sound) return;
        const contextState = ensure();
        if (!contextState) return;
        const run = () => {
          if (!context || context.state !== 'running') return;
          try {
            sound();
          } catch (error) {
            // Audio is an enhancement; interaction remains fully available when a device rejects a sound.
          }
        };
        if (context.state === 'suspended') {
          context.resume().then(run).catch(() => {});
        } else {
          run();
        }
      }
    };
  }

  let trainAudio;
  let seaAudio;
  let enabled = false;
  let initialized = false;
  let hasPreference = false;
  let currentStage = 'ticket';
  let timer = 0;
  let onChange = null;
  let sfx = null;
  const tracks = {
    train: { element: null, level: 0, target: 0 },
    sea: { element: null, level: 0, target: 0 }
  };

  function notify() {
    if (typeof onChange === 'function') onChange(enabled);
  }

  function desiredLevel(track) {
    if (!enabled) return 0;
    const mix = MIXES[currentStage] || MIXES.ticket;
    return mix[track] || 0;
  }

  function startElement(track) {
    const entry = tracks[track];
    if (!entry || !entry.element) return;
    try {
      entry.element.volume = clamp(entry.level, 0, 1);
      const playPromise = entry.element.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If autoplay was blocked, the next explicit tap calls enable() again and unlocks playback.
        });
      }
    } catch (error) {
      // Older embedded browsers may throw synchronously; keep the journey usable without sound.
    }
  }

  function tick() {
    for (const name of Object.keys(tracks)) {
      const entry = tracks[name];
      if (!entry.element) continue;
      const target = desiredLevel(name);
      entry.target = target;
      const speed = target > entry.level ? 0.075 : 0.11;
      entry.level += (target - entry.level) * speed;
      if (Math.abs(target - entry.level) < 0.002) entry.level = target;
      entry.element.volume = clamp(entry.level, 0, 1);
      if (enabled && target > 0.002 && entry.element.paused) startElement(name);
      if (!enabled && entry.level < 0.003 && !entry.element.paused) {
        entry.element.pause();
      }
      if (enabled && target <= 0.002 && entry.level < 0.003 && !entry.element.paused) {
        entry.element.pause();
      }
    }
  }

  function ensureTimer() {
    if (timer) return;
    timer = window.setInterval(tick, 56);
  }

  function enable(fromPrimaryGesture) {
    if (!initialized) init();
    const wasEnabled = enabled;
    enabled = true;
    if (!fromPrimaryGesture) hasPreference = true;
    if (sfx) sfx.unlock();
    for (const name of Object.keys(tracks)) {
      const entry = tracks[name];
      if (!entry.element) continue;
      entry.target = desiredLevel(name);
      if (entry.target > 0) {
        entry.element.volume = clamp(entry.level, 0, 1);
        startElement(name);
      }
    }
    ensureTimer();
    tick();
    if (!wasEnabled) notify();
  }

  function disable(rememberPreference) {
    enabled = false;
    if (rememberPreference !== false) hasPreference = true;
    for (const name of Object.keys(tracks)) tracks[name].target = 0;
    ensureTimer();
    if (rememberPreference !== false && sfx) sfx.unlock();
    notify();
  }

  function init(options) {
    if (initialized) return;
    initialized = true;
    onChange = options && typeof options.onChange === 'function' ? options.onChange : null;
    trainAudio = document.getElementById('audioTrain');
    seaAudio = document.getElementById('audioSea');
    tracks.train.element = trainAudio;
    tracks.sea.element = seaAudio;
    for (const name of Object.keys(tracks)) {
      const element = tracks[name].element;
      if (!element) continue;
      element.volume = 0;
      element.addEventListener('contextmenu', (event) => event.preventDefault());
    }
    sfx = createSfx();
    notify();
  }

  window.JourneyAudio = {
    init,
    wake() {
      if (!initialized) init();
      if (enabled) {
        if (sfx) sfx.unlock();
        return true;
      }
      if (hasPreference) return false;
      enable(true);
      return true;
    },
    toggle() {
      if (!initialized) init();
      if (enabled) {
        if (sfx) sfx.unlock();
        sfx.play('toggleOff');
        disable(true);
        return false;
      }
      enable(false);
      sfx.play('toggleOn');
      return true;
    },
    setStage(stage) {
      currentStage = MIXES[stage] ? stage : 'ticket';
      if (!initialized) init();
      for (const name of Object.keys(tracks)) tracks[name].target = desiredLevel(name);
      if (enabled) {
        for (const name of Object.keys(tracks)) {
          if (tracks[name].target > 0) startElement(name);
        }
      }
      ensureTimer();
    },
    play(name) {
      if (!initialized) init();
      if (!enabled) return;
      if (sfx) {
        sfx.unlock();
        sfx.play(name);
      }
    },
    isEnabled() {
      return enabled;
    },
    getStage() {
      return currentStage;
    },
    muteForReset() {
      // Keeps the enabled preference while returning all audio to silence for a moment.
      for (const name of Object.keys(tracks)) tracks[name].level = 0;
      for (const name of Object.keys(tracks)) {
        const entry = tracks[name];
        if (entry.element) {
          entry.element.volume = 0;
          if (!entry.element.paused) entry.element.pause();
        }
      }
    }
  };
})();
