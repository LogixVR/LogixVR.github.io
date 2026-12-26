(() => {
  const canvas = document.getElementById("snow-canvas");
  const toggle = document.getElementById("snow-toggle");
  const hint = document.getElementById("snow-hint");
  if (!canvas || !toggle) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const flakes = [];
  const surfaces = [];
  const snowballs = [];
  const pointer = { x: -1000, y: -1000, down: false, lastX: 0, lastY: 0 };
  const MAX_FLAKES = 1250;
  let width = innerWidth;
  let height = innerHeight;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  let enabled = !reducedMotion;
  let lastTime = 0;
  let spawnBank = 0;
  let scanTimer = 0;
  let held = null;
  let hintTimer = 0;
  let wind = 0;
  let windTarget = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const showHint = (message, duration = 6500) => {
    if (!hint) return;
    hint.textContent = message;
    hint.classList.add("is-visible");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove("is-visible"), duration);
  };

  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scanSurfaces();
  };

  const isUsefulSurface = (el, style, rect) => {
    if (!el || el === document.body || el === document.documentElement) return false;
    if (el.closest("#snow-canvas,.snow-toggle,.snow-hint,.logix-context-menu,.logix-context-backdrop,.page-noise,.cursor-follower")) return false;
    if (rect.width < 46 || rect.height < 12 || rect.bottom < -10 || rect.top > height + 30) return false;
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < .08) return false;
    if (style.position === "fixed" && !el.matches(".site-header")) return false;
    if (["inline","contents"].includes(style.display)) return false;
    const tag = el.tagName;
    const hasEdge = parseFloat(style.borderTopWidth) > 0 || style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.backgroundImage !== "none" || ["IMG","VIDEO","BUTTON","A","SECTION","ARTICLE","HEADER","FOOTER","NAV","H1","H2","H3"].includes(tag);
    return hasEdge && rect.width > 54;
  };

  function scanSurfaces() {
    const nodes = document.querySelectorAll("header, main section, footer, main article, main h1, main h2, main h3, main img, main button, main a, .value-card, .owner-card, .community-panel, .hero-image-frame, .image-topline, .image-caption, .strip-item");
    const next = [];
    const seen = new Set();
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (!isUsefulSurface(el, style, rect)) continue;
      const key = [Math.round(rect.left / 3), Math.round(rect.top / 3), Math.round(rect.width / 3)].join(":");
      if (seen.has(key)) continue;
      seen.add(key);
      const bins = Math.max(4, Math.ceil(rect.width / 13));
      let old = surfaces.find(s => s.element === el);
      if (!old) old = { element: el, x: rect.left, y: rect.top, width: rect.width, bins: Array(bins).fill(0), binWidth: rect.width / bins };
      if (old.bins.length !== bins) {
        const prior = old.bins;
        old.bins = Array.from({ length: bins }, (_, i) => prior[Math.min(prior.length - 1, Math.floor(i * prior.length / bins))] || 0);
      }
      old.x = rect.left;
      old.y = rect.top;
      old.width = rect.width;
      old.binWidth = rect.width / bins;
      next.push(old);
    }
    surfaces.length = 0;
    surfaces.push(...next);
  }

  const makeFlake = (x = rand(-20, width + 20), y = rand(-height * .3, -8), burst = false) => ({
    x, y, r: burst ? rand(1, 3.4) : rand(.75, 3.25),
    vx: burst ? rand(-170, 170) : rand(-13, 13),
    vy: burst ? rand(-170, 65) : rand(38, 112),
    phase: rand(0, Math.PI * 2), sway: rand(.5, 2.3),
    rot: rand(0, Math.PI * 2), spin: rand(-2.5, 2.5),
    alpha: burst ? .9 : rand(.38, .9), crystal: Math.random() < .13,
    depth: rand(.45, 1.25)
  });

  const snowHeight = surface => Math.min(48, Math.max(0, ...surface.bins) * .78);
  const surfaceHit = flake => {
    let best = null;
    for (const surface of surfaces) {
      if (flake.x < surface.x || flake.x > surface.x + surface.width) continue;
      const index = clamp(Math.floor((flake.x - surface.x) / surface.binWidth), 0, surface.bins.length - 1);
      const top = surface.y - surface.bins[index] * .78;
      if (flake.y + flake.r >= top && flake.y - flake.r < surface.y + 3) {
        if (!best || surface.y < best.y) best = { surface, index, y: surface.y };
      }
    }
    return best;
  };

  const addSnow = (surface, index, amount) => {
    const bins = surface.bins;
    const base = clamp(index, 0, bins.length - 1);
    bins[base] = Math.min(62, bins[base] + amount);
    if (base > 0) bins[base - 1] = Math.min(62, bins[base - 1] + amount * .23);
    if (base < bins.length - 1) bins[base + 1] = Math.min(62, bins[base + 1] + amount * .23);
  };

  const drawSurfaceSnow = surface => {
    const peak = Math.max(...surface.bins);
    if (peak < .7 || surface.y < -60 || surface.y > height + 30) return;
    const left = surface.x;
    const right = surface.x + surface.width;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left, surface.y + 2);
    for (let i = 0; i < surface.bins.length; i++) {
      const x = left + i * surface.binWidth;
      const h = surface.bins[i] * .78;
      ctx.lineTo(x, surface.y - h + 1);
      ctx.lineTo(x + surface.binWidth, surface.y - h + rand(-.6, .6));
    }
    ctx.lineTo(right, surface.y + 2);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, surface.y - peak, 0, surface.y + 4);
    gradient.addColorStop(0, "rgba(255,255,255,.98)");
    gradient.addColorStop(.45, "rgba(232,241,248,.94)");
    gradient.addColorStop(1, "rgba(171,190,205,.83)");
    ctx.fillStyle = gradient;
    ctx.shadowColor = "rgba(235,246,255,.22)";
    ctx.shadowBlur = 5;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.75)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < surface.bins.length; i++) {
      const x = left + i * surface.binWidth;
      const h = surface.bins[i] * .78;
      if (i === 0) ctx.moveTo(x, surface.y - h);
      else ctx.lineTo(x, surface.y - h);
    }
    ctx.stroke();
    ctx.restore();
  };

  const drawFlake = flake => {
    ctx.save();
    ctx.translate(flake.x, flake.y);
    ctx.rotate(flake.rot);
    ctx.globalAlpha = flake.alpha;
    ctx.fillStyle = "#fff";
    if (flake.crystal && flake.r > 1.5) {
      ctx.strokeStyle = "rgba(255,255,255,.92)";
      ctx.lineWidth = .65;
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm++) {
        const a = arm * Math.PI / 3;
        ctx.moveTo(-Math.cos(a) * flake.r, -Math.sin(a) * flake.r);
        ctx.lineTo(Math.cos(a) * flake.r, Math.sin(a) * flake.r);
      }
      ctx.stroke();
    } else {
      ctx.shadowColor = "rgba(255,255,255,.65)";
      ctx.shadowBlur = flake.r * 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, flake.r, flake.r * .78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawBall = ball => {
    const r = ball.radius;
    const grad = ctx.createRadialGradient(ball.x - r * .35, ball.y - r * .4, 1, ball.x, ball.y, r);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(.55, "#eef4f8");
    grad.addColorStop(1, "#9eafbb");
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rotation);
    ctx.fillStyle = grad;
    ctx.shadowColor = "rgba(0,0,0,.4)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.72)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-r * .12, -r * .12, r * .72, -.9, .8);
    ctx.stroke();
    ctx.restore();
  };

  const collectPile = (x, y) => {
    let chosen = null;
    let chosenHeight = 0;
    for (const surface of surfaces) {
      if (x < surface.x || x > surface.x + surface.width) continue;
      const index = clamp(Math.floor((x - surface.x) / surface.binWidth), 0, surface.bins.length - 1);
      const pile = surface.bins[index];
      const top = surface.y - pile * .78;
      if (pile > 7 && y >= top - 13 && y <= surface.y + 10 && pile > chosenHeight) {
        chosen = { surface, index };
        chosenHeight = pile;
      }
    }
    if (!chosen) return null;
    const { surface, index } = chosen;
    let collected = 0;
    for (let offset = -2; offset <= 2; offset++) {
      const at = index + offset;
      if (at < 0 || at >= surface.bins.length) continue;
      const take = Math.min(surface.bins[at], 30);
      surface.bins[at] -= take;
      collected += take;
    }
    if (collected < 10) return null;
    return { amount: collected, radius: clamp(7 + collected * .16, 9, 22) };
  };

  const update = dt => {
    if (!enabled) return;
    wind += (windTarget - wind) * dt * .12;
    if (Math.random() < dt * .025) windTarget = rand(-22, 22);
    spawnBank += dt;
    while (spawnBank > .009 && flakes.length < MAX_FLAKES) {
      flakes.push(makeFlake());
      spawnBank -= .009;
    }

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.phase += dt * f.sway;
      f.x += (f.vx + wind + Math.sin(f.phase) * (7 + f.r * 2)) * dt;
      f.y += f.vy * dt;
      f.rot += f.spin * dt;
      const hit = surfaceHit(f);
      if (hit) {
        addSnow(hit.surface, hit.index, .12 + f.r * .13);
        flakes.splice(i, 1);
      } else if (f.y > height + 20 || f.x < -50 || f.x > width + 50) {
        flakes.splice(i, 1);
      }
    }

    for (let i = snowballs.length - 1; i >= 0; i--) {
      const ball = snowballs[i];
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vy += 720 * dt;
      ball.vx *= Math.pow(.986, dt * 60);
      ball.rotation += dt * 4.5;
      const landed = ball.y + ball.radius >= height - 4;
      const hit = landed || surfaces.some(s => ball.x > s.x && ball.x < s.x + s.width && ball.y + ball.radius > s.y - 2 && ball.y < s.y + 10);
      if (hit || ball.x < -100 || ball.x > width + 100 || ball.y > height + 100) {
        for (let n = 0; n < 22; n++) flakes.push(makeFlake(ball.x, ball.y, true));
        if (hit) {
          const surface = surfaces.find(s => ball.x >= s.x && ball.x <= s.x + s.width && Math.abs(ball.y - s.y) < 30);
          if (surface) {
            const index = clamp(Math.floor((ball.x - surface.x) / surface.binWidth), 0, surface.bins.length - 1);
            addSnow(surface, index, ball.amount * .12);
          }
        }
        snowballs.splice(i, 1);
      }
    }

    if (held) {
      held.x = pointer.x;
      held.y = pointer.y - 13;
      held.radius = clamp(8 + held.amount * .17, 10, 25);
      const dx = pointer.x - pointer.lastX;
      const dy = pointer.y - pointer.lastY;
      if (Math.hypot(dx, dy) > 5) {
        for (const surface of surfaces) {
          if (pointer.x < surface.x || pointer.x > surface.x + surface.width) continue;
          const index = clamp(Math.floor((pointer.x - surface.x) / surface.binWidth), 0, surface.bins.length - 1);
          const take = Math.min(1.2, surface.bins[index]);
          if (take > 0) { surface.bins[index] -= take; held.amount += take; }
        }
      }
    }
  };

  const render = () => {
    ctx.clearRect(0, 0, width, height);
    if (!enabled) return;
    for (const f of flakes) drawFlake(f);
    for (const surface of surfaces) drawSurfaceSnow(surface);
    for (const ball of snowballs) drawBall(ball);
    if (held) drawBall(held);
  };

  const frame = time => {
    const dt = Math.min(.035, (time - (lastTime || time)) / 1000);
    lastTime = time;
    scanTimer += dt;
    if (scanTimer > .45) { scanSurfaces(); scanTimer = 0; }
    update(dt);
    render();
    requestAnimationFrame(frame);
  };

  const setEnabled = value => {
    enabled = value;
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.setAttribute("aria-label", enabled ? "Pause snowfall" : "Start snowfall");
    const label = toggle.querySelector(".snow-toggle-label");
    if (label) label.textContent = enabled ? "SNOW ON" : "SNOW OFF";
    if (!enabled) {
      flakes.length = 0;
      snowballs.length = 0;
      surfaces.forEach(s => s.bins.fill(0));
      held = null;
      document.body.classList.remove("snow-dragging");
    }
  };

  toggle.addEventListener("click", () => setEnabled(!enabled));
  addEventListener("resize", resize, { passive: true });
  addEventListener("scroll", scanSurfaces, { passive: true });

  addEventListener("pointermove", event => {
    pointer.lastX = pointer.x;
    pointer.lastY = pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (held) event.preventDefault();
  }, { passive: false, capture: true });

  addEventListener("pointerdown", event => {
    if (!enabled || event.button !== 0 || event.target.closest(".snow-toggle,.logix-context-menu, input,textarea,select")) return;
    const ball = collectPile(event.clientX, event.clientY);
    if (!ball) return;
    event.preventDefault();
    event.stopPropagation();
    pointer.down = true;
    held = { ...ball, x: event.clientX, y: event.clientY - 13, startX: event.clientX, startY: event.clientY, amount: ball.amount, radius: ball.radius };
    document.body.classList.add("snow-dragging");
  }, true);

  addEventListener("pointerup", event => {
    if (!held) return;
    event.preventDefault();
    event.stopPropagation();
    const ball = held;
    held = null;
    pointer.down = false;
    document.body.classList.remove("snow-dragging");
    const dx = event.clientX - ball.startX;
    const dy = event.clientY - ball.startY;
    if (Math.hypot(dx, dy) > 14) {
      snowballs.push({
        x: event.clientX, y: event.clientY, amount: ball.amount, radius: ball.radius,
        vx: clamp(dx * 5.2, -1250, 1250),
        vy: clamp(dy * 5.2 - 300, -1150, 500), rotation: 0
      });
    } else {
      const surface = surfaces.find(s => event.clientX >= s.x && event.clientX <= s.x + s.width);
      if (surface) {
        const index = clamp(Math.floor((event.clientX - surface.x) / surface.binWidth), 0, surface.bins.length - 1);
        addSnow(surface, index, ball.amount * .2);
      }
    }
  }, true);

  addEventListener("pointercancel", () => {
    if (!held) return;
    held = null;
    document.body.classList.remove("snow-dragging");
  }, true);

  resize();
  if (reducedMotion) {
    enabled = false;
    toggle.setAttribute("aria-pressed", "false");
    toggle.disabled = true;
    const label = toggle.querySelector(".snow-toggle-label");
    if (label) label.textContent = "SNOW OFF";
    showHint("Snow is paused because reduced motion is enabled in your system settings.", 8000);
  } else {
    setTimeout(() => showHint("Snow is building on the edges of the page. Click and drag a pile to scoop it up, then let go to throw a snowball."), 1800);
    requestAnimationFrame(frame);
  }
})();