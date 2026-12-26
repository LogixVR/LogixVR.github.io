(() => {
  const canvas = document.getElementById("snow-canvas");
  const toggle = document.getElementById("snow-toggle");
  const hint = document.getElementById("snow-hint");
  if (!canvas || !toggle) return;

  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const particles = [];
  const piles = [];
  const throws = [];
  const maxParticles = 650;
  const pointer = { x: -1000, y: -1000, px: -1000, py: -1000, active: false };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let enabled = !reducedMotion;
  let zones = [];
  let zoneRefresh = 0;
  let lastFrame = 0;
  let spawnClock = 0;
  let heldBall = null;
  let hintTimer = 0;
  let hintShown = false;

  const random = (min, max) => min + Math.random() * (max - min);
  const showHint = (message, duration = 5200) => {
    if (!hint) return;
    hint.textContent = message;
    hint.classList.add("is-visible");
    hint.classList.remove("is-hidden");
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => hint.classList.remove("is-visible"), duration);
  };

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    refreshZones();
  };

  function refreshZones() {
    const selectors = ".site-header, .hero-image-frame, .value-card, .process-card, .owner-card, .lab-shell, .community-panel, .site-footer";
    const found = [...document.querySelectorAll(selectors)];
    zones = found.map((element) => {
      const rect = element.getBoundingClientRect();
      return { element, x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    }).filter((zone) => zone.width > 34 && zone.y < height && zone.y + zone.height > 0);
    zones.sort((a, b) => a.width - b.width);
    for (const zone of zones) {
      let pile = piles.find((item) => item.element === zone.element);
      if (!pile) {
        pile = { element: zone.element, x: zone.x, y: zone.y, width: zone.width, amount: 0, drift: 0 };
        piles.push(pile);
      }
      pile.x = zone.x;
      pile.y = zone.y;
      pile.width = zone.width;
    }
    let cursorPile = piles.find((item) => item.element === document.body);
    if (!cursorPile) {
      cursorPile = { element: document.body, x: pointer.x - 14, y: pointer.y + 2, width: 28, amount: 0, drift: 0 };
      piles.push(cursorPile);
    }
    cursorPile.x = pointer.x - 14;
    cursorPile.y = pointer.y + 2;
    cursorPile.width = 28;
    for (let i = piles.length - 1; i >= 0; i--) {
      if (piles[i].element !== document.body && !piles[i].element.isConnected) piles.splice(i, 1);
    }
  }

  const spawn = () => {
    if (particles.length >= maxParticles) return;
    particles.push({
      x: random(-10, width + 10), y: random(-height * .2, -8),
      r: random(1.2, 3.8), vy: random(42, 125), vx: random(-20, 20),
      sway: random(.8, 3.2), phase: random(0, Math.PI * 2), alpha: random(.48, .92)
    });
  };

  const pileAt = (x, y) => {
    for (let i = piles.length - 1; i >= 0; i--) {
      const pile = piles[i];
      if (pile.amount < 9) continue;
      const top = pile.y - Math.min(34, pile.amount * .25);
      if (x >= pile.x && x <= pile.x + pile.width && y >= top - 10 && y <= pile.y + 9) return pile;
    }
    return null;
  };

  const drawPile = (pile) => {
    if (pile.amount < 1 || pile.y < -24 || pile.y > height + 20) return;
    const mound = Math.min(34, pile.amount * .25);
    const left = pile.x + 3;
    const right = pile.x + pile.width - 3;
    const top = pile.y - mound;
    context.save();
    context.fillStyle = "rgba(239,245,250,.9)";
    context.shadowColor = "rgba(255,255,255,.34)";
    context.shadowBlur = 7;
    context.beginPath();
    context.moveTo(left, pile.y + 2);
    context.quadraticCurveTo(left + pile.width * .22, top + mound * .18, pile.x + pile.width * .5, top);
    context.quadraticCurveTo(right - pile.width * .2, top + mound * .16, right, pile.y + 2);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = "rgba(255,255,255,.9)";
    const dots = Math.min(64, Math.floor(pile.amount / 1.5));
    for (let i = 0; i < dots; i++) {
      const dx = left + ((i * 37) % Math.max(1, pile.width - 8)) + 4;
      const dy = top + ((i * 13) % Math.max(2, mound));
      context.beginPath();
      context.arc(dx, dy, random(.45, 1.15), 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  };

  const drawSnowball = (x, y, radius, amount = 1) => {
    const size = radius * (0.82 + Math.min(amount, 60) / 180);
    const gradient = context.createRadialGradient(x - size * .32, y - size * .38, 1, x, y, size);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(.68, "#e8eef3");
    gradient.addColorStop(1, "#aebbc5");
    context.save();
    context.fillStyle = gradient;
    context.shadowColor = "rgba(0,0,0,.35)";
    context.shadowBlur = 9;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
    context.restore();
  };

  const update = (dt) => {
    if (!enabled) return;
    spawnClock += dt;
    while (spawnClock > .018) { spawn(); spawnClock -= .018; }

    for (let i = particles.length - 1; i >= 0; i--) {
      const flake = particles[i];
      flake.phase += dt * flake.sway;
      flake.x += (flake.vx + Math.sin(flake.phase) * 12) * dt;
      flake.y += flake.vy * dt;
      if (pointer.active && Math.hypot(flake.x - pointer.x, flake.y - pointer.y) < 20) {
        const cursorPile = piles.find((pile) => pile.element === document.body);
        if (cursorPile) cursorPile.amount = Math.min(90, cursorPile.amount + .48);
      }
      let landed = false;
      for (const zone of zones) {
        if (flake.x >= zone.x && flake.x <= zone.x + zone.width && flake.y + flake.r >= zone.y && flake.y <= zone.y + 8) {
          const pile = piles.find((item) => item.element === zone.element);
          if (pile) pile.amount = Math.min(180, pile.amount + .72);
          landed = true;
          break;
        }
      }
      if (landed || flake.y > height + 8 || flake.x < -30 || flake.x > width + 30) particles.splice(i, 1);
    }

    for (let i = throws.length - 1; i >= 0; i--) {
      const ball = throws[i];
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vy += 640 * dt;
      ball.vx *= Math.pow(.985, dt * 60);
      ball.rotation += dt * 5;
      let hit = ball.y > height - 8;
      if (!hit) {
        hit = zones.some((zone) => ball.x > zone.x && ball.x < zone.x + zone.width && ball.y > zone.y - 5 && ball.y < zone.y + 16);
      }
      if (hit || ball.x < -80 || ball.x > width + 80 || ball.y > height + 80) {
        for (let n = 0; n < 12; n++) particles.push({
          x: ball.x, y: ball.y, r: random(1, 2.4), vy: random(-95, 55),
          vx: random(-100, 100), sway: 1, phase: random(0, 6), alpha: .9
        });
        throws.splice(i, 1);
      }
    }
  };

  const render = () => {
    context.clearRect(0, 0, width, height);
    if (enabled) {
      for (const flake of particles) {
        context.globalAlpha = flake.alpha;
        context.fillStyle = "#fff";
        context.beginPath();
        context.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      for (const pile of piles) drawPile(pile);
      for (const ball of throws) drawSnowball(ball.x, ball.y, 8, ball.amount);
      if (heldBall) drawSnowball(heldBall.x, heldBall.y, 11, heldBall.amount);
      const cursorPile = piles.find((pile) => pile.element === document.body);
      if (pointer.active && cursorPile && cursorPile.amount > 2) {
        context.fillStyle = "#f7fbff";
        context.beginPath();
        context.ellipse(pointer.x, pointer.y - 12, 10 + cursorPile.amount * .12, 4 + cursorPile.amount * .06, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  };

  const frame = (time) => {
    const dt = Math.min(.04, (time - (lastFrame || time)) / 1000);
    lastFrame = time;
    if (time - zoneRefresh > 650) { refreshZones(); zoneRefresh = time; }
    update(dt);
    render();
    requestAnimationFrame(frame);
  };

  const setEnabled = (value) => {
    enabled = value;
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.setAttribute("aria-label", enabled ? "Pause snowfall" : "Start snowfall");
    toggle.querySelector(".snow-toggle-label").textContent = enabled ? "SNOW ON" : "SNOW OFF";
    if (!enabled) {
      particles.length = 0;
      throws.length = 0;
      heldBall = null;
      piles.forEach((pile) => { pile.amount = 0; });
      context.clearRect(0, 0, width, height);
    }
  };

  toggle.addEventListener("click", () => setEnabled(!enabled));
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("scroll", () => { refreshZones(); }, { passive: true });
  window.addEventListener("pointermove", (event) => {
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }, { passive: true });
  window.addEventListener("pointerleave", () => { pointer.active = false; }, { passive: true });

  window.addEventListener("pointerdown", (event) => {
    if (!enabled || event.button !== 0 || event.target.closest("button, a, input, select, textarea")) return;
    const pile = pileAt(event.clientX, event.clientY);
    if (!pile) return;
    const amount = Math.min(48, pile.amount);
    if (amount < 9) return;
    pile.amount -= amount;
    heldBall = { x: event.clientX, y: event.clientY, amount, startX: event.clientX, startY: event.clientY };
    event.preventDefault();
  });

  window.addEventListener("pointermove", (event) => {
    if (!heldBall) return;
    heldBall.x = event.clientX;
    heldBall.y = event.clientY;
  });

  window.addEventListener("pointerup", (event) => {
    if (!heldBall) return;
    const ball = heldBall;
    heldBall = null;
    const dx = event.clientX - ball.startX;
    const dy = event.clientY - ball.startY;
    if (Math.hypot(dx, dy) > 28) {
      throws.push({
        x: event.clientX, y: event.clientY, amount: ball.amount,
        vx: Math.max(-1100, Math.min(1100, dx * 5.5)),
        vy: Math.max(-1050, Math.min(450, dy * 5.5 - 260)), rotation: 0
      });
    } else {
      const nearest = piles.find((pile) => pile.width > 0 && event.clientX >= pile.x && event.clientX <= pile.x + pile.width);
      if (nearest) nearest.amount = Math.min(180, nearest.amount + ball.amount);
    }
  });

  resize();
  if (reducedMotion) {
    toggle.setAttribute("aria-pressed", "false");
    toggle.querySelector(".snow-toggle-label").textContent = "SNOW OFF";
    toggle.disabled = true;
    toggle.title = "Snow is disabled because reduced motion is enabled.";
    showHint("Snow is off because your system prefers reduced motion. You can change that preference to enable the winter effect.", 8000);
  } else {
    if (!hintShown) {
      hintShown = true;
      window.setTimeout(() => showHint("Snow is falling. Let it build up, then drag a deep pile to make a snowball and release to throw it."), 1800);
    }
    requestAnimationFrame(frame);
  }
})();
