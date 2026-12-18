(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReducedMotion = () => Boolean(reducedMotionQuery && reducedMotionQuery.matches);

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function lerp(a, b, amount) {
    return a + (b - a) * amount;
  }

  function mod(value, divisor) {
    return ((value % divisor) + divisor) % divisor;
  }

  function smoothstep(edge0, edge1, value) {
    const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return x * x * (3 - 2 * x);
  }

  function hexToRgb(hex) {
    const normalized = hex.replace('#', '');
    const number = parseInt(normalized.length === 3 ? normalized.replace(/(.)/g, '$1$1') : normalized, 16);
    return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
  }

  function mixRgb(a, b, amount) {
    return [Math.round(lerp(a[0], b[0], amount)), Math.round(lerp(a[1], b[1], amount)), Math.round(lerp(a[2], b[2], amount))];
  }

  function rgba(rgb, alpha) {
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
  }

  function mulberry32(seed) {
    let value = seed >>> 0;
    return function random() {
      value += 0x6d2b79f5;
      let result = value;
      result = Math.imul(result ^ (result >>> 15), result | 1);
      result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeStars(seed, count) {
    const random = mulberry32(seed);
    return Array.from({ length: count }, () => {
      const brightness = random();
      return {
        x: random(),
        y: Math.pow(random(), 1.28) * 0.86 + 0.015,
        radius: lerp(0.45, brightness > 0.93 ? 1.65 : 1.05, random()),
        alpha: lerp(0.28, 0.95, brightness),
        phase: random() * TAU,
        speed: lerp(0.45, 1.35, random()),
        tint: random(),
        bright: brightness > 0.94
      };
    });
  }

  function prepareCanvas(canvas, state) {
    const rect = canvas.getBoundingClientRect();
    const cssWidth = Math.max(1, rect.width);
    const cssHeight = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(cssWidth * dpr);
    const pixelHeight = Math.round(cssHeight * dpr);
    if (
      state.canvas !== canvas ||
      state.pixelWidth !== pixelWidth ||
      state.pixelHeight !== pixelHeight ||
      canvas.width !== pixelWidth ||
      canvas.height !== pixelHeight
    ) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      state.canvas = canvas;
      state.pixelWidth = pixelWidth;
      state.pixelHeight = pixelHeight;
      state.width = cssWidth;
      state.height = cssHeight;
      state.dpr = dpr;
    }
    const context = canvas.getContext('2d');
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { context, width: cssWidth, height: cssHeight };
  }

  function starColor(star, alpha) {
    if (star.tint > 0.84) return `rgba(193,224,236,${alpha})`;
    if (star.tint > 0.62) return `rgba(255,231,191,${alpha})`;
    return `rgba(246,247,240,${alpha})`;
  }

  function drawStar(context, x, y, star, alpha) {
    context.fillStyle = starColor(star, alpha);
    if (star.bright) {
      context.beginPath();
      context.arc(x, y, star.radius * 2.4, 0, TAU);
      context.fillStyle = starColor(star, alpha * 0.13);
      context.fill();
      context.beginPath();
      context.moveTo(x - star.radius * 4.8, y);
      context.lineTo(x + star.radius * 4.8, y);
      context.moveTo(x, y - star.radius * 4.8);
      context.lineTo(x, y + star.radius * 4.8);
      context.strokeStyle = starColor(star, alpha * 0.35);
      context.lineWidth = 0.7;
      context.stroke();
    }
    context.fillStyle = starColor(star, alpha);
    context.beginPath();
    context.arc(x, y, star.radius, 0, TAU);
    context.fill();
  }

  function starCount(width, height, min, max, density) {
    return clamp(Math.round(width * height * density), min, max);
  }

  function createStarScene(canvas, seed, options) {
    const state = { width: 0, height: 0, dpr: 1, canvas: null, pixelWidth: 0, pixelHeight: 0 };
    const settings = Object.assign({ min: 76, max: 225, density: 0.00015, maxY: 0.84, meteors: false }, options || {});
    let stars = [];
    let meteorList = [];
    let lastAutoMeteor = 0;
    const random = mulberry32(seed ^ 0x71a5);

    function rebuild(width, height) {
      stars = makeStars(seed + Math.round(width * 0.07 + height * 0.03), starCount(width, height, settings.min, settings.max, settings.density));
    }

    function launchMeteor(now) {
      const startX = lerp(0.34, 0.82, random());
      const startY = lerp(0.09, 0.3, random());
      meteorList.push({ start: now, duration: lerp(1150, 1700, random()), startX, startY, travelX: lerp(-0.28, -0.18, random()), travelY: lerp(0.1, 0.17, random()) });
    }

    function render(now) {
      const prepared = prepareCanvas(canvas, state);
      if (prepared.width !== state.drawnWidth || prepared.height !== state.drawnHeight || stars.length === 0) {
        state.drawnWidth = prepared.width;
        state.drawnHeight = prepared.height;
        rebuild(prepared.width, prepared.height);
      }
      const { context: ctx, width, height } = prepared;
      const time = now / 1000;
      ctx.clearRect(0, 0, width, height);

      for (const star of stars) {
        const x = star.x * width;
        const y = star.y * height * (settings.maxY / 0.86);
        if (y > height * settings.maxY) continue;
        const twinkle = 0.5 + 0.5 * Math.sin(time * star.speed + star.phase);
        const alpha = star.alpha * (0.46 + twinkle * 0.54);
        drawStar(ctx, x, y, star, alpha);
      }

      if (settings.meteors) {
        if (now - lastAutoMeteor > 12500) {
          lastAutoMeteor = now;
          launchMeteor(now);
        }
        meteorList = meteorList.filter((meteor) => now - meteor.start < meteor.duration);
        for (const meteor of meteorList) {
          const progress = (now - meteor.start) / meteor.duration;
          const eased = 1 - Math.pow(1 - progress, 2);
          const headX = (meteor.startX + meteor.travelX * eased) * width;
          const headY = (meteor.startY + meteor.travelY * eased) * height;
          const tailX = headX - meteor.travelX * width * 0.22;
          const tailY = headY - meteor.travelY * height * 0.22;
          const alpha = Math.sin(progress * Math.PI);
          const gradient = ctx.createLinearGradient(tailX, tailY, headX, headY);
          gradient.addColorStop(0, 'rgba(236,245,242,0)');
          gradient.addColorStop(1, `rgba(248,247,230,${0.84 * alpha})`);
          ctx.strokeStyle = gradient;
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(headX, headY);
          ctx.stroke();
          ctx.fillStyle = `rgba(255,252,235,${alpha})`;
          ctx.beginPath();
          ctx.arc(headX, headY, 1.7, 0, TAU);
          ctx.fill();
        }
      }
    }

    return {
      render,
      triggerMeteor: () => launchMeteor(performance.now()),
      reset(now) {
        meteorList = [];
        lastAutoMeteor = now || performance.now();
      }
    };
  }

  function createTrainScene(canvas) {
    const state = { width: 0, height: 0, dpr: 1, canvas: null, pixelWidth: 0, pixelHeight: 0, drawnWidth: 0, drawnHeight: 0 };
    let stars = [];
    let townLights = [];
    let cometEvents = [];
    let startedAt = performance.now();
    let initialized = false;

    function buildScene(width, height) {
      const count = starCount(width, height, 54, 138, 0.00046);
      stars = makeStars(1907, count).map((star) => ({
        ...star,
        y: lerp(0.04, 0.69, star.y / 0.86),
        depth: lerp(0.22, 1, star.x)
      }));
      const random = mulberry32(8341);
      townLights = Array.from({ length: 40 }, () => ({
        x: random(),
        y: lerp(0.68, 0.94, random()),
        size: lerp(0.7, 2.3, Math.pow(random(), 2)),
        alpha: lerp(0.42, 0.96, random()),
        phase: random() * TAU,
        speed: lerp(0.006, 0.022, random()),
        hue: random() > 0.77 ? 'blue' : random() > 0.34 ? 'gold' : 'rose',
        depth: lerp(0.38, 0.76, random())
      }));
    }

    function drawStars(ctx, width, height, time) {
      for (const star of stars) {
        const x = mod(star.x * width - time * (0.32 + star.depth * 0.8) * star.speed * 9, width + 20) - 10;
        const y = star.y * height;
        const twinkle = 0.5 + 0.5 * Math.sin(time * star.speed + star.phase);
        drawStar(ctx, x, y, star, star.alpha * (0.48 + twinkle * 0.52));
      }
    }

    function drawComet(ctx, width, height, now) {
      cometEvents = cometEvents.filter((event) => now - event.start < event.duration);
      for (const event of cometEvents) {
        const p = clamp((now - event.start) / event.duration, 0, 1);
        const eased = 1 - Math.pow(1 - p, 2.1);
        const headX = lerp(width * 0.79, width * 0.37, eased);
        const headY = lerp(height * 0.12, height * 0.34, eased);
        const dx = width * 0.25;
        const dy = -height * 0.16;
        const tailX = headX + dx;
        const tailY = headY + dy;
        const alpha = Math.sin(p * Math.PI);
        const gradient = ctx.createLinearGradient(tailX, tailY, headX, headY);
        gradient.addColorStop(0, 'rgba(200,232,243,0)');
        gradient.addColorStop(0.55, `rgba(218,239,244,${0.36 * alpha})`);
        gradient.addColorStop(1, `rgba(255,248,220,${0.96 * alpha})`);
        ctx.save();
        ctx.strokeStyle = gradient;
        ctx.lineWidth = lerp(1.4, 2.7, Math.sin(p * Math.PI));
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(255,234,186,.8)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = `rgba(255,251,232,${alpha})`;
        ctx.beginPath();
        ctx.arc(headX, headY, 2.2, 0, TAU);
        ctx.fill();

        for (let index = 0; index < 6; index += 1) {
          const phase = index * 1.71 + event.start * 0.001;
          const orbit = 5 + index * 2.4 + p * 8;
          ctx.fillStyle = `rgba(255,235,190,${alpha * (0.35 + (index % 3) * 0.16)})`;
          ctx.beginPath();
          ctx.arc(headX + Math.cos(phase) * orbit, headY + Math.sin(phase) * orbit * 0.7, 0.9 + (index % 2) * 0.5, 0, TAU);
          ctx.fill();
        }
      }
    }

    function drawMountainLayer(ctx, width, height, time, layer) {
      const base = height * (layer === 0 ? 0.735 : 0.805);
      const amplitude = height * (layer === 0 ? 0.075 : 0.06);
      const speed = time * (layer === 0 ? 0.015 : 0.034);
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 12; x += 12) {
        const nx = x / width;
        const y = base
          - Math.sin((nx + speed) * (layer === 0 ? 7.2 : 5.1) + layer * 1.8) * amplitude
          - Math.sin((nx + speed * 1.7) * (layer === 0 ? 16 : 12) + layer) * amplitude * 0.34
          - Math.sin((nx + speed) * 2.7) * amplitude * 0.54;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      const gradient = ctx.createLinearGradient(0, base - amplitude, 0, height);
      if (layer === 0) {
        gradient.addColorStop(0, 'rgba(24,55,84,.92)');
        gradient.addColorStop(1, 'rgba(8,26,48,.98)');
      } else {
        gradient.addColorStop(0, 'rgba(9,27,47,.99)');
        gradient.addColorStop(1, 'rgba(4,14,29,1)');
      }
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    function drawLandscape(ctx, width, height, time, now) {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#061326');
      sky.addColorStop(0.44, '#102d4d');
      sky.addColorStop(0.7, '#315571');
      sky.addColorStop(0.82, '#6f768b');
      sky.addColorStop(0.9, '#182b43');
      sky.addColorStop(1, '#08172a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      const haze = ctx.createRadialGradient(width * 0.56, height * 0.74, 0, width * 0.56, height * 0.74, width * 0.55);
      haze.addColorStop(0, 'rgba(220,171,143,.27)');
      haze.addColorStop(0.35, 'rgba(126,140,164,.16)');
      haze.addColorStop(1, 'rgba(25,57,86,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, width, height);

      drawStars(ctx, width, height, time);
      drawComet(ctx, width, height, now);

      drawMountainLayer(ctx, width, height, time, 0);
      drawMountainLayer(ctx, width, height, time, 1);

      const glow = ctx.createLinearGradient(0, height * 0.72, 0, height);
      glow.addColorStop(0, 'rgba(219,154,111,0)');
      glow.addColorStop(0.42, 'rgba(196,137,110,.13)');
      glow.addColorStop(1, 'rgba(5,17,32,.9)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, height * 0.7, width, height * 0.3);

      ctx.save();
      for (const light of townLights) {
        const travel = mod(light.x - time * light.speed + 0.08, 1.16) - 0.08;
        const x = travel * width;
        const y = light.y * height + Math.sin(time * 1.6 + light.phase) * 1.1;
        const flicker = 0.72 + 0.28 * Math.sin(time * 2.1 + light.phase);
        const color = light.hue === 'blue' ? '160,211,230' : light.hue === 'rose' ? '235,162,139' : '255,207,128';
        ctx.shadowColor = `rgba(${color},.85)`;
        ctx.shadowBlur = light.size * 4.4;
        ctx.fillStyle = `rgba(${color},${light.alpha * flicker})`;
        ctx.beginPath();
        ctx.arc(x, y, light.size, 0, TAU);
        ctx.fill();
        if (light.size > 1.5) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = `rgba(${color},${light.alpha * 0.24 * flicker})`;
          ctx.fillRect(x - light.size * 4.2, y - 0.7, light.size * 8.4, 1.4);
        }
      }
      ctx.restore();

      // A dark nearby embankment ties the lights to the passing train.
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height * 0.94);
      for (let x = 0; x <= width; x += 16) {
        const nx = x / width;
        const y = height * 0.94 - Math.sin(nx * 8.5 + time * 0.08) * height * 0.025 - Math.sin(nx * 19 + time * 0.14) * height * 0.012;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = 'rgba(4,13,26,.98)';
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let index = 0; index < 13; index += 1) {
        const x = mod(index * width * 0.113 - time * (9 + index * 0.8) + width, width + 100) - 50;
        const y = height * (0.87 + (index % 4) * 0.024);
        const length = width * (0.045 + (index % 3) * 0.02);
        const fade = ctx.createLinearGradient(x, y, x + length, y);
        fade.addColorStop(0, 'rgba(255,205,133,0)');
        fade.addColorStop(0.45, `rgba(255,205,133,${0.14 + (index % 3) * 0.04})`);
        fade.addColorStop(1, 'rgba(255,205,133,0)');
        ctx.strokeStyle = fade;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + length, y + 1);
        ctx.stroke();
      }
      ctx.restore();
    }

    function render(now) {
      const prepared = prepareCanvas(canvas, state);
      if (prepared.width !== state.drawnWidth || prepared.height !== state.drawnHeight || !initialized) {
        state.drawnWidth = prepared.width;
        state.drawnHeight = prepared.height;
        initialized = true;
        buildScene(prepared.width, prepared.height);
      }
      const time = (now - startedAt) / 1000;
      drawLandscape(prepared.context, prepared.width, prepared.height, time, now);
    }

    return {
      render,
      triggerComet() {
        const now = performance.now();
        cometEvents.push({ start: now, duration: 2500 });
      },
      reset() {
        startedAt = performance.now();
        cometEvents = [];
      }
    };
  }

  function createPierSeaScene(canvas) {
    const state = { width: 0, height: 0, dpr: 1, canvas: null, pixelWidth: 0, pixelHeight: 0, drawnWidth: 0, drawnHeight: 0 };
    let waves = [];
    let glitter = [];
    let boost = 0;
    let boostTarget = 0.38;
    let initialized = false;
    let last = performance.now();

    function build(width, height) {
      const random = mulberry32(7707);
      const count = clamp(Math.round(width / 10), 46, 98);
      waves = Array.from({ length: count }, (_, index) => ({
        y: lerp(0.03, 0.98, Math.pow(random(), 0.8)),
        x: random(),
        width: lerp(0.04, 0.17, random()),
        speed: lerp(0.006, 0.022, random()) * (random() > 0.5 ? 1 : -1),
        alpha: lerp(0.08, 0.3, random()),
        amp: lerp(0.7, 2.5, random()),
        phase: random() * TAU,
        index
      }));
      glitter = Array.from({ length: 42 }, () => ({
        x: lerp(-0.1, 0.1, random()),
        y: lerp(0.02, 0.96, Math.pow(random(), 1.25)),
        width: lerp(0.02, 0.075, random()),
        phase: random() * TAU,
        speed: lerp(1.5, 4.0, random()),
        alpha: lerp(0.16, 0.48, random())
      }));
    }

    function renderSea(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      boost += (boostTarget - boost) * Math.min(1, dt * 1.6);
      const prepared = prepareCanvas(canvas, state);
      if (prepared.width !== state.drawnWidth || prepared.height !== state.drawnHeight || !initialized) {
        state.drawnWidth = prepared.width;
        state.drawnHeight = prepared.height;
        initialized = true;
        build(prepared.width, prepared.height);
      }
      const { context: ctx, width, height } = prepared;
      const time = now / 1000;
      ctx.clearRect(0, 0, width, height);

      const sea = ctx.createLinearGradient(0, 0, 0, height);
      sea.addColorStop(0, 'rgba(69,105,130,.96)');
      sea.addColorStop(0.22, 'rgba(31,70,103,.98)');
      sea.addColorStop(0.72, 'rgba(12,39,66,1)');
      sea.addColorStop(1, 'rgba(5,20,39,1)');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, width, height);

      const horizon = ctx.createLinearGradient(0, 0, width, 0);
      horizon.addColorStop(0, 'rgba(227,187,155,0)');
      horizon.addColorStop(0.54, 'rgba(247,207,168,.38)');
      horizon.addColorStop(0.8, 'rgba(255,228,182,.68)');
      horizon.addColorStop(1, 'rgba(227,187,155,0)');
      ctx.fillStyle = horizon;
      ctx.fillRect(0, 0, width, 1.5);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const reflection = ctx.createLinearGradient(0, 0, 0, height);
      reflection.addColorStop(0, `rgba(255,222,171,${0.24 + boost * 0.16})`);
      reflection.addColorStop(0.7, 'rgba(232,190,146,.08)');
      reflection.addColorStop(1, 'rgba(232,190,146,0)');
      ctx.fillStyle = reflection;
      ctx.beginPath();
      ctx.moveTo(width * 0.753, 0);
      ctx.lineTo(width * 0.807, 0);
      ctx.lineTo(width * 0.93, height);
      ctx.lineTo(width * 0.58, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      for (const wave of waves) {
        const x = mod(wave.x + time * wave.speed, 1.18) * width - width * 0.09;
        const y = wave.y * height + Math.sin(time * 0.72 + wave.phase) * wave.amp;
        const length = wave.width * width;
        const waveGradient = ctx.createLinearGradient(x, y, x + length, y);
        waveGradient.addColorStop(0, 'rgba(165,202,216,0)');
        waveGradient.addColorStop(0.44, `rgba(177,211,222,${wave.alpha})`);
        waveGradient.addColorStop(1, 'rgba(165,202,216,0)');
        ctx.strokeStyle = waveGradient;
        ctx.lineWidth = lerp(0.7, 1.45, (wave.index % 7) / 6);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + length * 0.3, y - wave.amp, x + length * 0.63, y + wave.amp, x + length, y);
        ctx.stroke();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const glint of glitter) {
        const y = glint.y * height;
        const drift = Math.sin(time * 0.33 + glint.phase) * 5;
        const x = width * 0.773 + glint.x * width + drift;
        const spread = lerp(0.45, 1.32, glint.y);
        const w = glint.width * width * spread;
        const shimmer = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(time * glint.speed + glint.phase), 1.7);
        const alpha = glint.alpha * shimmer * (0.8 + boost * 0.45);
        const glintGradient = ctx.createLinearGradient(x - w / 2, y, x + w / 2, y);
        glintGradient.addColorStop(0, 'rgba(255,231,184,0)');
        glintGradient.addColorStop(0.5, `rgba(255,235,197,${alpha})`);
        glintGradient.addColorStop(1, `rgba(255,231,184,0)`);
        ctx.strokeStyle = glintGradient;
        ctx.lineWidth = glint.y > 0.58 ? 2.1 : 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y);
        ctx.quadraticCurveTo(x, y - 1.6, x + w / 2, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    return {
      render: renderSea,
      boost(level) {
        boostTarget = level == null ? 0.82 : level;
      },
      reset() {
        boost = 0;
        boostTarget = 0.38;
        last = performance.now();
      }
    };
  }

  function createShoreScene(canvas) {
    const state = { width: 0, height: 0, dpr: 1, canvas: null, pixelWidth: 0, pixelHeight: 0, drawnWidth: 0, drawnHeight: 0 };
    const random = mulberry32(20260717);
    let stars = [];
    let waves = [];
    let sparkles = [];
    let foamBeads = [];
    let initialized = false;
    let warm = 0;
    let warmTarget = 0;
    let calm = 0.05;
    let calmTarget = 0.05;
    let dim = 0;
    let dimTarget = 0;
    let last = performance.now();

    const coolColors = { top: hexToRgb('#597e96'), mid: hexToRgb('#245274'), bottom: hexToRgb('#0b2945'), foam: hexToRgb('#cde0e2') };
    const warmColors = { top: hexToRgb('#a38a98'), mid: hexToRgb('#536987'), bottom: hexToRgb('#123352'), foam: hexToRgb('#ffe7c9') };

    function build(width, height) {
      stars = makeStars(4811, starCount(width, height, 34, 72, 0.000075)).map((star) => ({ ...star, y: lerp(0.05, 0.41, star.y / 0.86) }));
      const waveCount = clamp(Math.round(width / 15), 42, 82);
      waves = Array.from({ length: waveCount }, () => ({
        depth: Math.pow(random(), 0.82),
        x: random(),
        length: lerp(0.035, 0.14, random()),
        speed: lerp(0.004, 0.015, random()),
        amp: lerp(0.6, 2.8, random()),
        alpha: lerp(0.05, 0.19, random()),
        phase: random() * TAU,
        width: lerp(0.7, 1.5, random())
      }));
      sparkles = Array.from({ length: 36 }, (_, index) => ({
        offset: lerp(-0.075, 0.075, random()),
        depth: Math.pow(random(), 1.12),
        width: lerp(0.018, 0.066, random()),
        alpha: lerp(0.22, 0.6, random()),
        phase: random() * TAU,
        speed: lerp(1.0, 2.6, random()),
        index
      }));
      foamBeads = Array.from({ length: 46 }, () => ({
        x: random(),
        offset: lerp(-5, 6, random()),
        width: lerp(0.012, 0.052, random()),
        alpha: lerp(0.22, 0.56, random()),
        phase: random() * TAU
      }));
    }

    function drawSeaBase(ctx, width, height, horizonY, shoreY, colors) {
      const sea = ctx.createLinearGradient(0, horizonY, 0, shoreY + 10);
      sea.addColorStop(0, rgba(colors.top, 1));
      sea.addColorStop(0.24, rgba(colors.mid, 1));
      sea.addColorStop(0.72, rgba(mixRgb(colors.mid, colors.bottom, 0.7), 1));
      sea.addColorStop(1, rgba(colors.bottom, 1));
      ctx.fillStyle = sea;
      ctx.fillRect(0, horizonY, width, height - horizonY + 2);
    }

    function drawHorizon(ctx, width, horizonY, warmAmount) {
      const glow = ctx.createLinearGradient(0, horizonY - 28, 0, horizonY + 16);
      const glowColor = mixRgb([236, 203, 175], [255, 218, 175], warmAmount);
      glow.addColorStop(0, rgba(glowColor, 0));
      glow.addColorStop(0.62, rgba(glowColor, 0.2 + warmAmount * 0.12));
      glow.addColorStop(1, rgba(glowColor, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, horizonY - 28, width, 44);

      const line = ctx.createLinearGradient(0, 0, width, 0);
      const lineColor = mixRgb([190, 213, 218], [255, 224, 190], warmAmount);
      line.addColorStop(0, rgba(lineColor, 0.08));
      line.addColorStop(0.23, rgba(lineColor, 0.24));
      line.addColorStop(0.65, rgba(lineColor, 0.44));
      line.addColorStop(0.8, rgba(lineColor, 0.62));
      line.addColorStop(1, rgba(lineColor, 0.12));
      ctx.fillStyle = line;
      ctx.fillRect(0, horizonY, width, 1.4);
    }

    function drawReflection(ctx, width, height, horizonY, shoreY, time) {
      const depth = shoreY - horizonY;
      const moonX = (width > 760 ? 0.773 : 0.754) * width;
      const shimmer = 1 - calm * 0.46;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const pathGradient = ctx.createLinearGradient(0, horizonY, 0, horizonY + depth * 0.9);
      pathGradient.addColorStop(0, `rgba(255,231,193,${0.34 * shimmer})`);
      pathGradient.addColorStop(0.3, `rgba(247,207,169,${0.19 * shimmer})`);
      pathGradient.addColorStop(1, 'rgba(247,207,169,0)');
      ctx.fillStyle = pathGradient;
      ctx.beginPath();
      ctx.moveTo(moonX - 9, horizonY + 1);
      ctx.lineTo(moonX + 9, horizonY + 1);
      ctx.lineTo(moonX + width * 0.105, shoreY);
      ctx.lineTo(moonX - width * 0.092, shoreY);
      ctx.closePath();
      ctx.fill();

      for (let index = 0; index < 46; index += 1) {
        const ratio = index / 45;
        const y = horizonY + 3 + Math.pow(ratio, 1.28) * depth * 0.92;
        const wobble = Math.sin(time * lerp(0.45, 0.85, ratio) + index * 1.37) * lerp(2.5, 11, ratio) * shimmer;
        const spread = lerp(6, width * 0.064, ratio);
        const glintWidth = lerp(spread * 0.5, spread * 1.9, 0.5 + 0.5 * Math.sin(time * 0.36 + index * 2.13));
        const alpha = lerp(0.36, 0.13, ratio) * shimmer * (0.7 + 0.3 * Math.sin(time * 0.58 + index));
        const gradient = ctx.createLinearGradient(moonX + wobble - glintWidth, y, moonX + wobble + glintWidth, y);
        gradient.addColorStop(0, 'rgba(255,233,194,0)');
        gradient.addColorStop(0.5, `rgba(255,238,204,${alpha})`);
        gradient.addColorStop(1, 'rgba(255,233,194,0)');
        ctx.strokeStyle = gradient;
        ctx.lineCap = 'round';
        ctx.lineWidth = lerp(1.15, 2.6, ratio);
        ctx.beginPath();
        ctx.moveTo(moonX + wobble - glintWidth, y);
        ctx.quadraticCurveTo(moonX + wobble, y - lerp(0.6, 1.8, ratio), moonX + wobble + glintWidth, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawWaves(ctx, width, height, horizonY, shoreY, time, colors) {
      const depth = shoreY - horizonY;
      const motion = 1 - calm * 0.62;
      ctx.save();
      for (let index = 0; index < waves.length; index += 1) {
        const wave = waves[index];
        const y = horizonY + 4 + wave.depth * (depth - 7);
        const length = wave.length * width * lerp(0.38, 1.45, wave.depth);
        const travel = mod(wave.x + time * wave.speed * 4.8 * (0.55 + wave.depth), 1.2) * (width + length * 2) - length;
        const amplitude = wave.amp * lerp(0.38, 1.4, wave.depth) * motion;
        const gradient = ctx.createLinearGradient(travel, y, travel + length, y);
        const highlight = mixRgb([170, 205, 219], colors.foam, warm * 0.72);
        gradient.addColorStop(0, rgba(highlight, 0));
        gradient.addColorStop(0.42, rgba(highlight, wave.alpha * (1 - calm * 0.18)));
        gradient.addColorStop(1, rgba(highlight, 0));
        ctx.strokeStyle = gradient;
        ctx.lineWidth = wave.width * lerp(0.7, 1.22, wave.depth);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(travel, y);
        ctx.bezierCurveTo(
          travel + length * 0.3,
          y - amplitude,
          travel + length * 0.64,
          y + amplitude * 0.72,
          travel + length,
          y - amplitude * 0.08
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawShore(ctx, width, height, horizonY, shoreY, time, colors) {
      const moonX = (width > 760 ? 0.773 : 0.754) * width;
      const tide = Math.sin(time * 0.36) * lerp(5.2, 2.8, calm);
      const foamY = shoreY + tide;
      const sand = ctx.createLinearGradient(0, foamY - 5, 0, height);
      const sandTop = mixRgb([35, 60, 79], [100, 92, 105], warm * 0.58);
      const sandBottom = mixRgb([7, 21, 37], [19, 33, 53], warm * 0.38);
      sand.addColorStop(0, rgba(sandTop, 0.98));
      sand.addColorStop(0.24, rgba(mixRgb(sandTop, sandBottom, 0.55), 1));
      sand.addColorStop(1, rgba(sandBottom, 1));
      ctx.fillStyle = sand;
      ctx.fillRect(0, foamY - 3, width, height - foamY + 3);

      // Wet sand carries a muted mirror of the moon path.
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const wet = ctx.createRadialGradient(moonX, foamY + 8, 0, moonX, foamY + 8, width * 0.32);
      wet.addColorStop(0, `rgba(255,220,177,${0.2 + warm * 0.08})`);
      wet.addColorStop(0.36, `rgba(191,185,189,${0.09 + warm * 0.05})`);
      wet.addColorStop(1, 'rgba(191,185,189,0)');
      ctx.fillStyle = wet;
      ctx.fillRect(0, foamY - 4, width, height - foamY + 4);
      ctx.restore();

      // Main tide line.
      ctx.save();
      ctx.lineCap = 'round';
      const mainGradient = ctx.createLinearGradient(0, 0, width, 0);
      mainGradient.addColorStop(0, rgba(colors.foam, 0.08));
      mainGradient.addColorStop(0.25, rgba(colors.foam, 0.4));
      mainGradient.addColorStop(0.58, rgba(colors.foam, 0.55));
      mainGradient.addColorStop(0.82, rgba(colors.foam, 0.76));
      mainGradient.addColorStop(1, rgba(colors.foam, 0.18));
      ctx.strokeStyle = mainGradient;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, foamY + Math.sin(time * 0.42) * 2);
      ctx.bezierCurveTo(width * 0.16, foamY - 7, width * 0.25, foamY + 9, width * 0.4, foamY + 2);
      ctx.bezierCurveTo(width * 0.57, foamY - 7, width * 0.68, foamY + 8, width * 0.82, foamY + 1);
      ctx.bezierCurveTo(width * 0.9, foamY - 4, width * 0.96, foamY + 4, width + 10, foamY - 1);
      ctx.stroke();

      const secondGradient = ctx.createLinearGradient(0, 0, width, 0);
      secondGradient.addColorStop(0, rgba(colors.foam, 0));
      secondGradient.addColorStop(0.36, rgba(colors.foam, 0.2));
      secondGradient.addColorStop(0.78, rgba(colors.foam, 0.32));
      secondGradient.addColorStop(1, rgba(colors.foam, 0));
      ctx.strokeStyle = secondGradient;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, foamY + 12 + Math.sin(time * 0.31 + 1.2) * 2.4);
      ctx.bezierCurveTo(width * 0.24, foamY + 5, width * 0.42, foamY + 20, width * 0.61, foamY + 12);
      ctx.bezierCurveTo(width * 0.78, foamY + 5, width * 0.9, foamY + 15, width, foamY + 10);
      ctx.stroke();

      for (const bead of foamBeads) {
        const x = bead.x * width + Math.sin(time * 0.35 + bead.phase) * 7;
        const y = foamY + bead.offset + Math.sin(x * 0.024 + time * 0.42) * 2.2;
        const w = bead.width * width;
        const alpha = bead.alpha * (0.58 + 0.42 * Math.sin(time * 0.56 + bead.phase)) * (1 - calm * 0.3);
        ctx.strokeStyle = rgba(colors.foam, alpha);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - w, y);
        ctx.quadraticCurveTo(x, y - 1.2, x + w, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawSkyStars(ctx, width, height, time) {
      const alphaMultiplier = (1 - warm * 0.72) * (1 - dim * 0.4);
      if (alphaMultiplier < 0.02) return;
      for (const star of stars) {
        const x = star.x * width;
        const y = star.y * height;
        const twinkle = 0.5 + 0.5 * Math.sin(time * star.speed * 0.56 + star.phase);
        drawStar(ctx, x, y, star, star.alpha * (0.38 + twinkle * 0.42) * alphaMultiplier);
      }
    }

    function render(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      warm += (warmTarget - warm) * Math.min(1, dt * 0.72);
      calm += (calmTarget - calm) * Math.min(1, dt * 0.72);
      dim += (dimTarget - dim) * Math.min(1, dt * 1.4);

      const prepared = prepareCanvas(canvas, state);
      if (prepared.width !== state.drawnWidth || prepared.height !== state.drawnHeight || !initialized) {
        state.drawnWidth = prepared.width;
        state.drawnHeight = prepared.height;
        initialized = true;
        build(prepared.width, prepared.height);
      }
      const { context: ctx, width, height } = prepared;
      const time = now / 1000;
      const horizonY = height * 0.482;
      const shoreY = height * 0.724;
      const seaDepth = shoreY - horizonY;
      ctx.clearRect(0, 0, width, height);

      drawSkyStars(ctx, width, height, time);
      const colors = {
        top: mixRgb(coolColors.top, warmColors.top, warm),
        mid: mixRgb(coolColors.mid, warmColors.mid, warm),
        bottom: mixRgb(coolColors.bottom, warmColors.bottom, warm),
        foam: mixRgb(coolColors.foam, warmColors.foam, warm)
      };
      drawSeaBase(ctx, width, height, horizonY, shoreY, colors);
      drawHorizon(ctx, width, horizonY, warm);
      drawReflection(ctx, width, height, horizonY, shoreY, time);
      drawWaves(ctx, width, height, horizonY, shoreY, time, colors);
      drawShore(ctx, width, height, horizonY, shoreY, time, colors);

      if (dim > 0.01) {
        ctx.fillStyle = `rgba(2,10,22,${dim * 0.2})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    return {
      render,
      setWarm(value) {
        warmTarget = value ? 1 : 0;
      },
      setCalm(value) {
        calmTarget = clamp(value, 0, 1);
      },
      setDim(value) {
        dimTarget = clamp(value, 0, 1);
      },
      reset() {
        warm = 0;
        warmTarget = 0;
        calm = 0.05;
        calmTarget = 0.05;
        dim = 0;
        dimTarget = 0;
        last = performance.now();
      }
    };
  }

  function createTransitionBurst() {
    const layer = document.getElementById('transitionLayer');
    const canvas = document.getElementById('transitionCanvas');
    const state = { width: 0, height: 0, dpr: 1, canvas: null, pixelWidth: 0, pixelHeight: 0 };
    let frameHandle = 0;
    let start = 0;
    let duration = 0;
    let particles = [];

    function build(type, width, height) {
      const random = mulberry32(type === 'board' ? 7001 : type === 'arrival' ? 7002 : 7003);
      const count = clamp(Math.round((width * height) / 12500), 54, 126);
      if (type === 'arrival') {
        particles = Array.from({ length: count }, () => ({
          x: random() * width,
          y: height * (0.14 + random() * 0.72),
          length: lerp(20, 155, Math.pow(random(), 1.7)),
          speed: lerp(0.45, 1.2, random()),
          alpha: lerp(0.18, 0.72, random()),
          width: lerp(0.8, 2.1, random()),
          tint: random(),
          delay: 0
        }));
      } else {
        const originX = type === 'outbound' ? width * 0.57 : width * 0.5;
        const originY = type === 'outbound' ? height * 0.77 : height * 0.5;
        particles = Array.from({ length: count }, () => {
          const angle = type === 'outbound' ? lerp(-Math.PI * 0.95, -Math.PI * 0.05, random()) : random() * TAU;
          return {
            angle,
            distance: lerp(width * 0.04, Math.max(width, height) * (type === 'outbound' ? 0.36 : 0.68), Math.pow(random(), 0.72)),
            size: lerp(1.2, 5.6, Math.pow(random(), 1.8)),
            alpha: lerp(0.28, 0.9, random()),
            delay: random() * 0.24,
            tint: random(),
            originX,
            originY,
            rise: type === 'outbound' ? lerp(-height * 0.17, -height * 0.03, random()) : 0
          };
        });
      }
    }

    function draw(now) {
      const prepared = prepareCanvas(canvas, state);
      if (prepared.width !== state.width || prepared.height !== state.height) {
        state.width = prepared.width;
        state.height = prepared.height;
      }
      const { context: ctx, width, height } = prepared;
      const raw = clamp((now - start) / duration, 0, 1);
      const fade = Math.sin(Math.pow(raw, 0.72) * Math.PI);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const particle of particles) {
        const particleDelay = particle.delay || 0;
        const local = clamp((raw - particleDelay) / (1 - particleDelay), 0, 1);
        const eased = 1 - Math.pow(1 - local, 2.2);
        if (particle.originX != null) {
          const distance = particle.distance * eased;
          const x = particle.originX + Math.cos(particle.angle) * distance;
          const y = particle.originY + Math.sin(particle.angle) * distance * 0.72 + particle.rise * eased;
          const alpha = particle.alpha * fade * (1 - local * 0.2);
          const color = particle.tint > 0.65 ? '255,228,179' : particle.tint > 0.28 ? '208,231,238' : '255,250,235';
          ctx.fillStyle = `rgba(${color},${alpha})`;
          ctx.shadowColor = `rgba(${color},${alpha * 0.9})`;
          ctx.shadowBlur = particle.size * 3.4;
          ctx.beginPath();
          ctx.arc(x, y, particle.size * (1 - local * 0.42), 0, TAU);
          ctx.fill();
        } else {
          const direction = particle.tint > 0.5 ? -1 : 1;
          const x = mod(particle.x + direction * width * particle.speed * eased * 1.3, width + particle.length * 2) - particle.length;
          const y = particle.y;
          const alpha = particle.alpha * fade;
          const color = particle.tint > 0.64 ? '255,217,155' : particle.tint > 0.24 ? '192,225,235' : '246,233,207';
          const gradient = ctx.createLinearGradient(x, y, x + particle.length, y);
          gradient.addColorStop(0, `rgba(${color},0)`);
          gradient.addColorStop(0.55, `rgba(${color},${alpha * 0.72})`);
          gradient.addColorStop(1, `rgba(${color},0)`);
          ctx.strokeStyle = gradient;
          ctx.lineWidth = particle.width;
          ctx.lineCap = 'round';
          ctx.shadowColor = `rgba(${color},${alpha * 0.6})`;
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + particle.length, y + 1);
          ctx.stroke();
        }
      }
      ctx.restore();

      if (raw < 1) {
        frameHandle = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, width, height);
        layer.classList.remove('is-active');
        canvas.dataset.burstId = '';
      }
    }

    return {
      burst(type, burstDuration) {
        cancelAnimationFrame(frameHandle);
        const prepared = prepareCanvas(canvas, state);
        state.width = prepared.width;
        state.height = prepared.height;
        build(type, prepared.width, prepared.height);
        start = performance.now();
        duration = burstDuration || 1850;
        layer.dataset.type = type;
        layer.classList.add('is-active');
        canvas.dataset.burstId = String(start);
        frameHandle = requestAnimationFrame(draw);
      },
      cancel() {
        cancelAnimationFrame(frameHandle);
        layer.classList.remove('is-active');
        canvas.dataset.burstId = '';
      }
    };
  }

  let activeStage = 'ticket';
  let initialized = false;
  let ticketStars;
  let trainScene;
  let pierStars;
  let pierSea;
  let shoreScene;
  let burst;
  let lastFrame = 0;
  let resizeTimer = 0;
  let currentShoreWarm = false;
  let currentShoreMode = 'envelope';

  function frame(now) {
    if (!initialized) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    if (document.hidden) {
      requestAnimationFrame(frame);
      return;
    }

    if (activeStage === 'ticket') {
      ticketStars.render(now);
    } else if (activeStage === 'train') {
      trainScene.render(now);
    } else if (activeStage === 'pier') {
      pierStars.render(now);
      pierSea.render(now);
    } else if (activeStage === 'shore' || activeStage === 'letter' || activeStage === 'ending') {
      shoreScene.render(now);
    }
    requestAnimationFrame(frame);
  }

  function handleResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!initialized) return;
      const now = performance.now();
      if (activeStage === 'ticket') ticketStars.render(now);
      if (activeStage === 'train') trainScene.render(now);
      if (activeStage === 'pier') {
        pierStars.render(now);
        pierSea.render(now);
      }
      if (activeStage === 'shore' || activeStage === 'letter' || activeStage === 'ending') shoreScene.render(now);
    }, 80);
  }

  function forceCanvasResize() {
    // Setting width to zero invalidates each renderer's cached pixel size; the next frame re-measures its CSS box.
    const canvases = ['ticketStars', 'trainSky', 'pierStars', 'pierSea', 'shoreCanvas'];
    for (const id of canvases) {
      const canvas = document.getElementById(id);
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }

  function init() {
    if (initialized) return;
    ticketStars = createStarScene(document.getElementById('ticketStars'), 1701, { min: 78, max: 215, density: 0.00015 });
    trainScene = createTrainScene(document.getElementById('trainSky'));
    pierStars = createStarScene(document.getElementById('pierStars'), 2903, { min: 72, max: 195, density: 0.000135, meteors: true });
    pierSea = createPierSeaScene(document.getElementById('pierSea'));
    shoreScene = createShoreScene(document.getElementById('shoreCanvas'));
    burst = createTransitionBurst();

    window.addEventListener('resize', () => {
      forceCanvasResize();
      handleResize();
    }, { passive: true });
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => {
        forceCanvasResize();
        handleResize();
      }, 180);
    }, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        forceCanvasResize();
        handleResize();
      }, { passive: true });
    }

    initialized = true;
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  const api = {
    init,
    setActive(stage) {
      activeStage = stage;
      const now = performance.now();
      if (stage === 'ticket') ticketStars.render(now);
      if (stage === 'train') trainScene.render(now);
      if (stage === 'pier') {
        pierStars.render(now);
        pierSea.render(now);
      }
      if (stage === 'shore' || stage === 'letter' || stage === 'ending') shoreScene.render(now);
    },
    triggerComet() {
      trainScene.triggerComet();
    },
    triggerMeteor() {
      pierStars.triggerMeteor();
    },
    boostLighthouse(level) {
      pierSea.boost(level);
    },
    setShoreWarm(value) {
      currentShoreWarm = Boolean(value);
      shoreScene.setWarm(currentShoreWarm);
    },
    setShoreMode(mode) {
      currentShoreMode = mode;
      if (mode === 'envelope') {
        shoreScene.setCalm(0.05);
        shoreScene.setDim(0);
      } else if (mode === 'letter') {
        shoreScene.setCalm(0.64);
        shoreScene.setDim(0.55);
      } else if (mode === 'ending') {
        shoreScene.setCalm(0.82);
        shoreScene.setDim(0);
      } else if (mode === 'calm') {
        shoreScene.setCalm(1);
        shoreScene.setDim(0);
      }
    },
    setShoreWarmth(amount) {
      // Direct warmth is useful for reduced-motion or deterministic rendering.
      if (typeof amount === 'number') shoreScene.setWarm(amount > 0.5);
    },
    transition(type, duration) {
      burst.burst(type, duration);
    },
    cancelTransition() {
      burst.cancel();
    },
    reset() {
      activeStage = 'ticket';
      burst.cancel();
      ticketStars.reset(performance.now());
      trainScene.reset();
      pierStars.reset(performance.now());
      pierSea.reset();
      shoreScene.reset();
      currentShoreWarm = false;
      currentShoreMode = 'envelope';
      ticketStars.render(performance.now());
    }
  };

  window.JourneyArt = api;
})();
