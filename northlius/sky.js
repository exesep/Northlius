(() => {
  'use strict';

  const NIGHT_START_HOUR = 18;
  const NIGHT_END_HOUR = 6;
  const MIN_STARS = 36;
  const MAX_STARS = 170;
  const PHASE_CHECK_MS = 30000;
  const THEME_KEY = 'northlius-night-sky-theme';
  const THEMES = ['pine', 'aurora', 'midnight'];
  const PALETTES = {
    pine: {
      star: '#e7f2de',
      trailStart: 'rgba(219, 240, 211, 0)',
      trailMid: 'rgba(229, 245, 220, 0.55)',
      trailEnd: 'rgba(255, 255, 255, 0.98)',
      glow: 'rgba(222, 244, 214, 0.85)',
      core: 'rgba(255, 255, 255, 0.96)'
    },
    aurora: {
      star: '#e8fff8',
      trailStart: 'rgba(151, 245, 212, 0)',
      trailMid: 'rgba(151, 245, 212, 0.6)',
      trailEnd: 'rgba(237, 255, 249, 0.98)',
      glow: 'rgba(130, 245, 208, 0.9)',
      core: 'rgba(244, 255, 251, 0.98)'
    },
    midnight: {
      star: '#eef3ff',
      trailStart: 'rgba(176, 198, 255, 0)',
      trailMid: 'rgba(176, 198, 255, 0.55)',
      trailEnd: 'rgba(238, 244, 255, 0.98)',
      glow: 'rgba(170, 196, 255, 0.9)',
      core: 'rgba(250, 252, 255, 0.98)'
    }
  };

  const html = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function storedTheme() {
    try {
      const value = window.localStorage.getItem(THEME_KEY);
      return THEMES.includes(value) ? value : 'pine';
    } catch (error) {
      return 'pine';
    }
  }

  let theme = storedTheme();
  html.dataset.skyTheme = theme;

  let canvas = null;
  let hero = null;
  let context = null;
  let starObserver = null;
  let resizeObserver = null;
  let stars = [];
  let meteors = [];
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let night = false;
  let initialized = false;
  let running = false;
  let visible = true;
  let lastFrame = 0;
  let sinceMeteor = 0;
  let nextMeteor = 1.2;

  function isNight(date = new Date()) {
    const hour = date.getHours();
    return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function seedStars() {
    const count = Math.max(MIN_STARS, Math.min(MAX_STARS, Math.round((width * height) / 8000)));
    stars = [];
    for (let index = 0; index < count; index += 1) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: randomBetween(0.5, 1.45),
        alpha: randomBetween(0.34, 0.88),
        phase: Math.random() * Math.PI * 2,
        speed: randomBetween(0.4, 1.2)
      });
    }
  }

  function clearCanvas() {
    if (!context) return;
    context.clearRect(0, 0, width, height);
  }

  function drawStaticStars(timestamp = 0) {
    if (!context) return;
    const colors = PALETTES[theme] || PALETTES.pine;
    clearCanvas();
    stars.forEach((star) => {
      const twinkle = 0.72 + 0.28 * Math.sin(timestamp * 0.001 * star.speed + star.phase);
      context.globalAlpha = star.alpha * twinkle;
      context.fillStyle = colors.star;
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;
  }

  function spawnMeteor() {
    const angle = Math.PI / 4 + randomBetween(-0.2, 0.2);
    const speed = randomBetween(430, 780);
    meteors.push({
      x: randomBetween(width * 0.04, width * 0.82),
      y: randomBetween(height * 0.02, height * 0.42),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: randomBetween(0.9, 1.55),
      length: randomBetween(96, 190),
      thickness: randomBetween(1.2, 2.4)
    });
  }

  function drawMeteors(deltaSeconds) {
    const colors = PALETTES[theme] || PALETTES.pine;
    sinceMeteor += deltaSeconds;
    if (sinceMeteor >= nextMeteor) {
      spawnMeteor();
      sinceMeteor = 0;
      nextMeteor = randomBetween(2.0, 5.6);
    }

    meteors = meteors.filter((meteor) => {
      meteor.age += deltaSeconds;
      meteor.x += meteor.vx * deltaSeconds;
      meteor.y += meteor.vy * deltaSeconds;
      const progress = meteor.age / meteor.life;
      if (progress >= 1 || meteor.x > width + 220 || meteor.y > height + 220) return false;

      const magnitude = Math.hypot(meteor.vx, meteor.vy) || 1;
      const tailX = meteor.x - (meteor.vx / magnitude) * meteor.length;
      const tailY = meteor.y - (meteor.vy / magnitude) * meteor.length;
      const opacity = Math.sin(Math.PI * Math.min(1, Math.max(0, progress)));
      const trail = context.createLinearGradient(tailX, tailY, meteor.x, meteor.y);
      trail.addColorStop(0, colors.trailStart);
      trail.addColorStop(0.55, colors.trailMid);
      trail.addColorStop(1, colors.trailEnd);

      context.globalAlpha = opacity;
      context.strokeStyle = trail;
      context.lineWidth = meteor.thickness;
      context.lineCap = 'round';
      context.shadowColor = colors.glow;
      context.shadowBlur = 7;
      context.beginPath();
      context.moveTo(tailX, tailY);
      context.lineTo(meteor.x, meteor.y);
      context.stroke();

      context.fillStyle = colors.core;
      context.beginPath();
      context.arc(meteor.x, meteor.y, meteor.thickness * 1.35, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      context.shadowColor = 'transparent';
      return true;
    });

    context.globalAlpha = 1;
  }

  function frame(timestamp) {
    if (!running) return;
    if (!lastFrame) lastFrame = timestamp;
    const deltaSeconds = Math.min(0.05, Math.max(0, (timestamp - lastFrame) / 1000));
    lastFrame = timestamp;

    drawStaticStars(timestamp);
    drawMeteors(deltaSeconds);

    if (night && visible && !document.hidden) {
      window.requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function start() {
    if (!night || !initialized || !canvas || !context || running || !visible || document.hidden) return;
    if (reducedMotion.matches) {
      drawStaticStars(0);
      return;
    }
    running = true;
    lastFrame = 0;
    window.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
  }

  function resize() {
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(bounds.width));
    const nextHeight = Math.max(1, Math.round(bounds.height));
    if (nextWidth === width && nextHeight === height) return;

    width = nextWidth;
    height = nextHeight;
    pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context = canvas.getContext('2d');
    if (!context) return;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    meteors = [];
    sinceMeteor = 0;
    nextMeteor = randomBetween(0.7, 2.2);
    if (night) {
      seedStars();
      drawStaticStars(0);
    } else {
      stars = [];
      clearCanvas();
    }
  }

  function restart() {
    stop();
    resize();
    if (!night) return;
    if (!stars.length) seedStars();
    meteors = [];
    sinceMeteor = 0;
    nextMeteor = randomBetween(0.7, 2.2);
    drawStaticStars(0);
    start();
  }

  function setPhase(nextNight) {
    const changed = nextNight !== night;
    night = Boolean(nextNight);
    html.classList.toggle('is-night-sky', night);

    if (!night) {
      stop();
      stars = [];
      meteors = [];
      clearCanvas();
      return;
    }
    if (initialized && changed) restart();
  }

  function syncThemePicker() {
    document.querySelectorAll('.sky-theme-btn[data-sky-theme]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.skyTheme === theme));
    });
  }

  function setTheme(nextTheme, persist = false) {
    if (!THEMES.includes(nextTheme)) return;
    theme = nextTheme;
    html.dataset.skyTheme = theme;
    if (persist) {
      try {
        window.localStorage.setItem(THEME_KEY, theme);
      } catch (error) {
        // Private browsing can refuse storage; the chosen style still applies for this view.
      }
    }
    syncThemePicker();
    if (night && stars.length) drawStaticStars(0);
  }

  function init() {
    canvas = document.getElementById('hero-stars');
    initialized = true;
    document.querySelectorAll('.sky-theme-btn[data-sky-theme]').forEach((button) => {
      button.addEventListener('click', () => setTheme(button.dataset.skyTheme, true));
    });
    syncThemePicker();
    if (!canvas) return;
    hero = canvas.closest('.hero');
    context = canvas.getContext('2d');
    resize();

    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(() => {
        resize();
        if (night && !reducedMotion.matches) {
          stop();
          start();
        }
      });
      resizeObserver.observe(canvas);
    }

    if ('IntersectionObserver' in window && hero) {
      starObserver = new IntersectionObserver((entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
        if (visible) start();
        else stop();
      }, { threshold: 0 });
      starObserver.observe(hero);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });

    window.addEventListener('resize', () => {
      resize();
      if (night && !reducedMotion.matches) {
        stop();
        start();
      }
    }, { passive: true });

    if (typeof reducedMotion.addEventListener === 'function') {
      reducedMotion.addEventListener('change', () => {
        stop();
        if (night) {
          if (reducedMotion.matches) drawStaticStars(0);
          else start();
        }
      });
    }

    if (night) {
      if (reducedMotion.matches) drawStaticStars(0);
      else start();
    }
  }

  night = isNight();
  html.classList.toggle('is-night-sky', night);

  window.NORTHLIUS_SKY = {
    get phase() { return night ? 'night' : 'day'; },
    get starCount() { return stars.length; },
    get meteorCount() { return meteors.length; },
    get animated() { return running; },
    get theme() { return theme; },
    get themes() { return THEMES.slice(); },
    setTheme(name) { setTheme(name, true); },
    refresh() { setPhase(isNight()); }
  };

  window.setInterval(() => {
    const nextNight = isNight();
    if (nextNight !== night) setPhase(nextNight);
  }, PHASE_CHECK_MS);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
