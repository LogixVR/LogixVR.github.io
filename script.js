const yearElement = document.getElementById("year");
yearElement.textContent = new Date().getFullYear();

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.getElementById("nav-links");

const closeNavigation = () => {
  navigation.classList.remove("is-open");
  menuButton.setAttribute("aria-expanded", "false");
  document.body.classList.remove("menu-open");
};

menuButton.addEventListener("click", () => {
  const isOpen = navigation.classList.toggle("is-open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("menu-open", isOpen);
});

navigation.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeNavigation);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeNavigation();
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 640) closeNavigation();
});

const revealElements = document.querySelectorAll(".reveal");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if ("IntersectionObserver" in window && !reduceMotion) {
  const observer = new IntersectionObserver((entries, activeObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        activeObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealElements.forEach((element) => observer.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add("is-visible"));
}

const cursor = document.querySelector(".cursor-follower");
const cursorImage = cursor.querySelector("img");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;
let cursorX = pointerX;
let cursorY = pointerY;
let velocityX = 0;
let velocityY = 0;
let previousX = pointerX;
let previousY = pointerY;
let direction = 0;
let lastMove = 0;
let cursorVisible = false;
let hoverScale = 1;
let animationFrame = 0;

const moveCursor = (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  lastMove = performance.now();
  if (!cursorVisible) {
    cursorVisible = true;
    cursor.style.opacity = "1";
    document.body.classList.add("cursor-ready");
  }
};

const setCursorHover = (event) => {
  hoverScale = event.target.closest("a, button, .owner-card, .tilt-card") ? 1.28 : 1;
};

if (finePointer && !reduceMotion) {
  window.addEventListener("pointermove", moveCursor, { passive: true });
  document.addEventListener("pointerover", setCursorHover, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) {
      cursor.style.opacity = "0";
      document.body.classList.remove("cursor-ready");
      cursorVisible = false;
    }
  }, { passive: true });

  const animateCursor = () => {
    const dx = pointerX - cursorX;
    const dy = pointerY - cursorY;
    cursorX += dx * 0.32;
    cursorY += dy * 0.32;
    velocityX = velocityX * 0.68 + (pointerX - previousX) * 0.32;
    velocityY = velocityY * 0.68 + (pointerY - previousY) * 0.32;
    previousX = pointerX;
    previousY = pointerY;

    const speed = Math.min(Math.hypot(velocityX, velocityY), 32);
    if (speed > 1.8) direction = Math.atan2(velocityY, velocityX) * 180 / Math.PI;
    const stretch = 1 + speed * 0.014;
    const squash = 1 - Math.min(speed * 0.0045, 0.14);
    const idle = performance.now() - lastMove > 75;
    const finalStretch = idle ? 1 : stretch;
    const finalSquash = idle ? 1 : squash;

    cursor.style.transform = `translate3d(${cursorX - 17}px,${cursorY - 17}px,0)`;
    cursorImage.style.transform = `rotate(${direction}deg) scale(${finalStretch * hoverScale},${finalSquash * hoverScale})`;
    animationFrame = requestAnimationFrame(animateCursor);
  };

  animationFrame = requestAnimationFrame(animateCursor);
}

const gamesTitle = document.querySelector(".title-3d");

if (gamesTitle && finePointer && !reduceMotion) {
  const updateGamesTitle = (event) => {
    const bounds = gamesTitle.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    const rotateY = Math.max(-12, Math.min(12, x * 20));
    const rotateX = Math.max(-9, Math.min(9, -y * 16));
    gamesTitle.style.setProperty("--game-tilt-x", rotateX + "deg");
    gamesTitle.style.setProperty("--game-tilt-y", rotateY + "deg");
    gamesTitle.style.setProperty("--game-depth", "12px");
  };

  gamesTitle.addEventListener("pointermove", updateGamesTitle);
  gamesTitle.addEventListener("pointerleave", () => {
    gamesTitle.style.setProperty("--game-tilt-x", "0deg");
    gamesTitle.style.setProperty("--game-tilt-y", "0deg");
    gamesTitle.style.setProperty("--game-depth", "0px");
  });
}

const tiltCards = document.querySelectorAll(".tilt-card, .owner-card, .value-card, .community-panel");

if (finePointer && !reduceMotion) {
  tiltCards.forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      const strength = card.classList.contains("owner-card") || card.classList.contains("community-panel") ? 7 : 5;
      const rotateY = (x - 0.5) * strength;
      const rotateX = (0.5 - y) * strength;
      const lift = card.classList.contains("owner-card") || card.classList.contains("community-panel") ? -3 : -2;
      card.style.transform = `perspective(1100px) translateY(${lift}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    });

    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}

const magneticItems = document.querySelectorAll(".magnetic");

if (finePointer && !reduceMotion) {
  magneticItems.forEach((item) => {
    item.addEventListener("pointermove", (event) => {
      const bounds = item.getBoundingClientRect();
      const offsetX = (event.clientX - bounds.left - bounds.width / 2) * 0.12;
      const offsetY = (event.clientY - bounds.top - bounds.height / 2) * 0.12;
      item.style.transform = `translate(${offsetX}px,${offsetY}px)`;
    });

    item.addEventListener("pointerleave", () => {
      item.style.transform = "";
    });
  });
}

window.addEventListener("pagehide", () => cancelAnimationFrame(animationFrame));

const progressBar = document.querySelector(".scroll-progress");
let scrollFrame = 0;
let lastScrollY = window.scrollY;
let scrollVelocity = 0;
let scrollBlur = 0;
const updateScrollEffects = () => {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
  progressBar.style.transform = "scaleX(" + progress + ")";
  const currentY = window.scrollY;
  const delta = Math.abs(currentY - lastScrollY);
  scrollVelocity = scrollVelocity * .68 + delta * .32;
  lastScrollY = currentY;
  scrollBlur += ((Math.min(scrollVelocity * .035, 1.15)) - scrollBlur) * .38;
  document.documentElement.style.setProperty("--motion-blur", scrollBlur.toFixed(2) + "px");
  scrollVelocity *= .82;
  scrollFrame = 0;
};
window.addEventListener("scroll", () => {
  if (!scrollFrame && !reduceMotion) scrollFrame = requestAnimationFrame(updateScrollEffects);
}, { passive:true });
window.addEventListener("scrollend", () => {
  document.documentElement.style.setProperty("--motion-blur","0px");
}, { passive:true });
window.addEventListener("resize", () => {
  if (progressBar) updateScrollEffects();
}, { passive:true });

const processCards = document.querySelectorAll(".process-card");
if (finePointer && !reduceMotion) {
  processCards.forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - .5;
      const py = (event.clientY - rect.top) / rect.height - .5;
      card.style.transform = "perspective(900px) translateY(-5px) rotateX(" + (-py * 5) + "deg) rotateY(" + (px * 6) + "deg)";
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });
}


const accentPicker = document.querySelector(".accent-picker");
const accentToggle = document.querySelector(".accent-toggle");
const accentButtons = [...document.querySelectorAll("[data-accent]")];
const setAccent = (name) => {
  document.body.dataset.accent = name;
  localStorage.setItem("logix-accent",name);
  accentButtons.forEach((button) => button.setAttribute("aria-pressed",String(button.dataset.accent===name)));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",getComputedStyle(document.body).getPropertyValue("--black").trim() || "#050505");
};
const savedAccent = localStorage.getItem("logix-accent");
setAccent(accentButtons.some((button)=>button.dataset.accent===savedAccent)?savedAccent:"white");
accentToggle.addEventListener("click",()=>{
  const open=accentPicker.classList.toggle("is-open");
  accentToggle.setAttribute("aria-expanded",String(open));
});
accentButtons.forEach((button)=>{
  button.addEventListener("click",()=>{
    setAccent(button.dataset.accent);
    accentPicker.classList.remove("is-open");
    accentToggle.setAttribute("aria-expanded","false");
  });
});
document.addEventListener("click",(event)=>{
  if(!accentPicker.contains(event.target)){
    accentPicker.classList.remove("is-open");
    accentToggle.setAttribute("aria-expanded","false");
  }
});
document.addEventListener("keydown",(event)=>{
  if(event.key==="Escape"){
    accentPicker.classList.remove("is-open");
    accentToggle.setAttribute("aria-expanded","false");
  }
});



const lab = (() => {
  const $ = (id) => document.getElementById(id);
  const names = {
    Adventure:["The Last Signal","A Map of Elsewhere","Beyond the Quiet","The Borrowed Horizon","A Place Between"],
    Horror:["DON'T LOOK BACK","The Hollow Frequency","Room Zero","Something Underneath","The Quiet Shift"],
    Platformer:["One More Orbit","Gravity Has Left","Tiny Giant","The Long Way Up","Between Platforms"],
    "Co-op":["Two Minds, One Door","Shared Reality","The Other Half","Double Exposure","Together, Apart"],
    Simulation:["Little Worlds","After Hours","The Good Work","A Life in Pieces","Somewhere to Be"],
    Puzzle:["The Shape of Silence","Pattern / Break","A Different Angle","The Missing Rule","No Straight Lines"],
    Roguelike:["One More Run","Ashes & Echoes","The Unfinished Path","Last Attempt","The Loop Below"],
    Rhythm:["Frequency Found","Pulse Theory","Out of Time","The Sound Between","Beat / Repeat"]
  };
  const mechanics=["Every action changes the layout of the world, so the safest route may disappear behind you.","Players can trade abilities, but each trade permanently changes how the level behaves.","Time only moves when the player moves, turning every decision into a risk.","The environment remembers repeated actions and begins responding to the player's habits.","Objects have two states, and switching between them reveals entirely different paths.","Sound becomes a physical tool: quiet spaces hide secrets, while loud actions reshape the level."];
  const loops=["Explore a shifting space, collect fragments, combine what you find, and unlock a new route.","Read the environment, test a theory, solve a layered challenge, then push deeper.","Gather resources, make a risky upgrade choice, and see how far the next run takes you.","Coordinate with the world, discover its rules, and turn those rules into your advantage.","Find a signal, follow its clues, and use each discovery to change the next encounter."];
  const worlds=["A half-abandoned research station built around an impossible machine.","A coastal town where the tide reveals places that should not exist.","A huge quiet structure made from mismatched rooms and forgotten objects.","A bright, artificial world with something strange hiding just outside its borders.","A network of floating islands connected by unstable passages.","An underground archive where every room tells a different version of the same story."];
  const challenges=["Cross the opening area without using the most obvious route.","Recover a missing component while the level changes around you.","Solve a problem with only the tools you chose to bring.","Reach a safe point before your last useful resource runs out.","Work out which part of the environment is lying to you."];
  const moods=["Dreamlike","Unsettling","Cozy","Chaotic","Mysterious","Futuristic","Minimal"];
  const platforms=["PC","VR","Mobile","Console","Web","Handheld"];
  const players=["Solo","Two players","Up to four","Massive shared world"];
  const pick=(arr)=>arr[Math.floor(Math.random()*arr.length)];
  const choose=(value,arr)=>value==="surprise"?pick(arr):value;
  const getGenre=()=>{const value=$("lab-genre").value;return value==="surprise"?pick(Object.keys(names)):value;};
  let current=null;
  const make=()=>{
    const genre=getGenre(),platform=choose($("lab-platform").value,platforms),mood=choose($("lab-mood").value,moods),playerCount=choose($("lab-players").value,players);
    const title=pick(names[genre]||names.Adventure),world=pick(worlds),twist=pick(mechanics),loop=pick(loops),challenge=pick(challenges);
    const logline="A "+mood.toLowerCase()+" "+genre.toLowerCase()+" experience for "+playerCount.toLowerCase()+" on "+platform+", set in "+world.toLowerCase()+" The rules are simple at first. The consequences aren't.";
    const seed=Math.random().toString(36).slice(2,7).toUpperCase();
    return {title,genre,platform,mood,playerCount,world,twist,loop,challenge,logline,seed,created:Date.now()};
  };
  const brief=(idea)=>"LOGIX LAB — GAME CONCEPT\n"+idea.title+"\n\nGENRE: "+idea.genre+"\nPLATFORM: "+idea.platform+"\nATMOSPHERE: "+idea.mood+"\nPLAYERS: "+idea.playerCount+"\nSEED: "+idea.seed+"\n\nPITCH\n"+idea.logline+"\n\nCORE LOOP\n"+idea.loop+"\n\nSIGNATURE TWIST\n"+idea.twist+"\n\nTHE WORLD\n"+idea.world+"\n\nFIRST CHALLENGE\n"+idea.challenge;
  const render=(idea)=>{
    current=idea;$("lab-empty").hidden=true;$("lab-result").hidden=false;
    $("lab-seed").textContent="SEED / "+idea.seed;
    $("lab-result-genre").textContent=idea.genre.toUpperCase()+" / "+idea.mood.toUpperCase();
    $("lab-result-platform").textContent=idea.platform.toUpperCase()+" · "+idea.playerCount.toUpperCase();
    $("lab-title").textContent=idea.title;$("lab-logline").textContent=idea.logline;
    $("lab-loop").textContent=idea.loop;$("lab-twist").textContent=idea.twist;$("lab-world").textContent=idea.world;$("lab-challenge").textContent=idea.challenge;
    save(idea);
  };
  const loadVault=()=>{try{return JSON.parse(localStorage.getItem("logix-lab-vault")||"[]");}catch{return [];}};
  const save=(idea)=>{
    const vault=loadVault().filter(item=>item.seed!==idea.seed);vault.unshift(idea);
    try{localStorage.setItem("logix-lab-vault",JSON.stringify(vault.slice(0,6)));}catch{}
    drawVault();
  };
  const drawVault=()=>{
    const vault=loadVault(),container=$("lab-vault");container.replaceChildren();
    if(!vault.length){const empty=document.createElement("p");empty.className="lab-vault-empty";empty.textContent="Your generated ideas will live here on this device.";container.append(empty);return;}
    vault.forEach(idea=>{
      const button=document.createElement("button");button.type="button";button.className="lab-vault-item";
      const info=document.createElement("span"),title=document.createElement("strong"),meta=document.createElement("span");
      title.textContent=idea.title;meta.textContent=idea.genre.toUpperCase()+" · "+idea.seed;info.append(title,meta);
      const arrow=document.createElement("b");arrow.textContent="↗";button.append(info,arrow);
      button.addEventListener("click",()=>{render(idea);$("lab").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});});
      container.append(button);
    });
  };
  $("lab-generate").addEventListener("click",()=>render(make()));
  $("lab-remix").addEventListener("click",()=>render(make()));
  $("lab-copy").addEventListener("click",async()=>{
    if(!current)return;const button=$("lab-copy");
    try{await navigator.clipboard.writeText(brief(current));button.textContent="COPIED TO CLIPBOARD ✓";}
    catch{button.textContent="COPY NOT AVAILABLE";}
    setTimeout(()=>{button.textContent="COPY DESIGN BRIEF ↗";},1800);
  });
  drawVault();
})();



const openingScreen = document.getElementById("opening-screen");
const openingSkip = document.getElementById("opening-skip");

if (openingScreen) {
  document.body.classList.add("opening-active");
  let openingDismissed = false;
  let openingProgress = 0;
  let touchStartY = null;
  const openingDistance = () => Math.max(360, window.innerHeight * 1.15);

  const renderOpening = () => {
    if (openingDismissed) return;
    const progress = Math.min(1, Math.max(0, openingProgress));
    openingScreen.style.opacity = String(1 - progress);
    openingScreen.style.transform = "scale(" + (1 + progress * .075) + ")";
    openingScreen.style.setProperty("--opening-progress", String(progress));
    if (progress >= 1) finishOpening();
  };

  const finishOpening = () => {
    if (openingDismissed) return;
    openingDismissed = true;
    openingScreen.classList.add("is-gone");
    openingScreen.style.opacity = "0";
    openingScreen.style.transform = "scale(1.075)";
    document.body.classList.remove("opening-active");
    setTimeout(() => openingScreen.remove(), 650);
  };

  const moveOpening = (amount) => {
    if (openingDismissed || reduceMotion) {
      if (reduceMotion) finishOpening();
      return;
    }
    openingProgress = Math.min(1, Math.max(0, openingProgress + amount / openingDistance()));
    renderOpening();
  };

  openingSkip?.addEventListener("click", finishOpening);

  window.addEventListener("wheel", (event) => {
    if (!openingDismissed) {
      event.preventDefault();
      moveOpening(event.deltaY);
    }
  }, { passive: false });

  window.addEventListener("touchstart", (event) => {
    if (!openingDismissed && event.touches.length) touchStartY = event.touches[0].clientY;
  }, { passive: true });

  window.addEventListener("touchmove", (event) => {
    if (!openingDismissed && touchStartY !== null && event.touches.length) {
      const nextY = event.touches[0].clientY;
      moveOpening(touchStartY - nextY);
      touchStartY = nextY;
      event.preventDefault();
    }
  }, { passive: false });

  window.addEventListener("touchend", () => { touchStartY = null; }, { passive: true });

  window.addEventListener("keydown", (event) => {
    if (openingDismissed) return;
    if (["ArrowDown", "PageDown", " "].includes(event.key)) {
      event.preventDefault();
      moveOpening(window.innerHeight * .22);
    } else if (event.key === "ArrowUp" || event.key === "PageUp") {
      event.preventDefault();
      moveOpening(-window.innerHeight * .18);
    } else if (event.key === "Enter") {
      finishOpening();
    }
  });

  if (reduceMotion) {
    openingScreen.style.transition = "none";
    openingScreen.querySelector(".opening-logo")?.style.setProperty("animation", "none");
    finishOpening();
  }
}




let elasticDistance = 0;
let elasticVelocity = 0;
let elasticFrame = 0;
let elasticReleaseTimer = 0;
let elasticLastTime = 0;
let elasticTouchY = null;
let elasticTouchActive = false;

const elasticMax = 210;
const setElasticDistance = (distance) => {
  elasticDistance = Math.max(0, Math.min(elasticMax, distance));
  document.documentElement.style.setProperty("--elastic-shift", (-elasticDistance).toFixed(2) + "px");
  document.body.classList.toggle("elastic-pulling", elasticDistance > 0.5);
};

const releaseElasticPull = () => {
  if (elasticDistance <= 0 || reduceMotion) {
    setElasticDistance(0);
    elasticVelocity = 0;
    document.body.classList.remove("elastic-releasing");
    return;
  }
  clearTimeout(elasticReleaseTimer);
  document.body.classList.remove("elastic-pulling");
  document.body.classList.add("elastic-releasing");
  cancelAnimationFrame(elasticFrame);
  elasticLastTime = 0;

  const animateSpring = (time) => {
    if (!elasticLastTime) elasticLastTime = time;
    const dt = Math.min(0.032, (time - elasticLastTime) / 1000);
    elasticLastTime = time;

    const stiffness = 190;
    const damping = 25;
    const acceleration = -stiffness * elasticDistance - damping * elasticVelocity;
    elasticVelocity += acceleration * dt;
    elasticDistance += elasticVelocity * dt;

    if (elasticDistance < 0) {
      elasticDistance = 0;
      elasticVelocity = 0;
    }
    document.documentElement.style.setProperty("--elastic-shift", (-elasticDistance).toFixed(2) + "px");

    if (elasticDistance < 0.25 && Math.abs(elasticVelocity) < 3) {
      setElasticDistance(0);
      elasticVelocity = 0;
      document.body.classList.remove("elastic-releasing");
      elasticFrame = 0;
      return;
    }
    elasticFrame = requestAnimationFrame(animateSpring);
  };
  elasticFrame = requestAnimationFrame(animateSpring);
};

const isAtPageBottom = () => {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return maxScroll > 0 && window.scrollY >= maxScroll - 4;
};

const pullElastic = (rawAmount, isTouch = false) => {
  if (rawAmount <= 0 || document.body.classList.contains("opening-active") || reduceMotion) return;
  clearTimeout(elasticReleaseTimer);
  cancelAnimationFrame(elasticFrame);
  document.body.classList.remove("elastic-releasing");

  const resistance = 0.34 + (1 - Math.min(elasticDistance / elasticMax, 1)) * 0.12;
  const movement = Math.min(34, rawAmount * resistance);
  elasticVelocity = Math.min(1250, elasticVelocity + movement * 15);
  setElasticDistance(elasticDistance + movement);

  if (!isTouch) elasticReleaseTimer = window.setTimeout(releaseElasticPull, 105);
};

window.addEventListener("wheel", (event) => {
  if (document.body.classList.contains("opening-active")) return;
  const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  const delta = event.deltaY * multiplier;

  if (delta > 0 && (isAtPageBottom() || elasticDistance > 0)) {
    event.preventDefault();
    pullElastic(delta);
  } else if (delta < 0 && elasticDistance > 0) {
    event.preventDefault();
    setElasticDistance(Math.max(0, elasticDistance + delta * 0.34));
    elasticVelocity = Math.min(0, elasticVelocity + delta * 7);
    if (elasticDistance <= 0.25) releaseElasticPull();
  }
}, { passive: false });

window.addEventListener("touchstart", (event) => {
  if (event.touches.length) {
    elasticTouchY = event.touches[0].clientY;
    elasticTouchActive = true;
  }
}, { passive: true });

window.addEventListener("touchmove", (event) => {
  if (!elasticTouchActive || elasticTouchY === null || !event.touches.length || document.body.classList.contains("opening-active")) return;
  const nextY = event.touches[0].clientY;
  const fingerDelta = elasticTouchY - nextY;
  elasticTouchY = nextY;

  if (fingerDelta > 0 && (isAtPageBottom() || elasticDistance > 0)) {
    event.preventDefault();
    pullElastic(fingerDelta, true);
  } else if (fingerDelta < 0 && elasticDistance > 0) {
    event.preventDefault();
    setElasticDistance(Math.max(0, elasticDistance + fingerDelta * 0.34));
  }
}, { passive: false });

window.addEventListener("touchend", () => {
  elasticTouchY = null;
  elasticTouchActive = false;
  if (elasticDistance > 0) releaseElasticPull();
}, { passive: true });

window.addEventListener("touchcancel", () => {
  elasticTouchY = null;
  elasticTouchActive = false;
  if (elasticDistance > 0) releaseElasticPull();
}, { passive: true });

const contextMenu = document.getElementById("logix-context-menu");
const contextBackdrop = document.getElementById("logix-context-backdrop");
const contextItems = [...(contextMenu?.querySelectorAll('[role="menuitem"]') || [])];
let contextReturnFocus = null;

const closeContextMenu = (restoreFocus = false) => {
  if (!contextMenu || contextMenu.hidden) return;
  contextMenu.hidden = true;
  contextBackdrop.hidden = true;
  document.body.classList.remove("context-menu-open");
  if (restoreFocus) contextReturnFocus?.focus?.();
};

const openContextMenu = (x, y) => {
  if (!contextMenu || !contextItems.length) return;
  contextReturnFocus = document.activeElement;
  contextMenu.hidden = false;
  contextBackdrop.hidden = false;
  document.body.classList.add("context-menu-open");
  const menuWidth = contextMenu.offsetWidth;
  const menuHeight = contextMenu.offsetHeight;
  contextMenu.style.left = Math.max(10, Math.min(x, window.innerWidth - menuWidth - 10)) + "px";
  contextMenu.style.top = Math.max(10, Math.min(y, window.innerHeight - menuHeight - 10)) + "px";
  contextItems[0].focus();
};

document.addEventListener("contextmenu", (event) => {
  if (event.target.closest("input, textarea, select, [contenteditable='true']")) return;
  event.preventDefault();
  openContextMenu(event.clientX, event.clientY);
});

contextMenu?.addEventListener("click", (event) => {
  const item = event.target.closest('[role="menuitem"]');
  if (!item) return;
  const destination = item.dataset.jump;
  if (destination) {
    document.querySelector(destination)?.scrollIntoView({behavior: reduceMotion ? "auto" : "smooth", block:"start"});
  } else if (item.dataset.action === "top") {
    window.scrollTo({top:0,behavior:reduceMotion ? "auto" : "smooth"});
  } else if (item.dataset.action === "copy") {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      item.classList.add("is-done");
      item.lastChild.textContent = " Copied!";
      setTimeout(() => { item.classList.remove("is-done"); item.lastChild.textContent = " Copy page link"; }, 1400);
    }).catch(() => {});
  }
  closeContextMenu();
});

contextBackdrop?.addEventListener("click", () => closeContextMenu());
contextMenu?.addEventListener("keydown", (event) => {
  const current = contextItems.indexOf(document.activeElement);
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    contextItems[(current + direction + contextItems.length) % contextItems.length].focus();
  } else if (event.key === "Home") {
    event.preventDefault(); contextItems[0].focus();
  } else if (event.key === "End") {
    event.preventDefault(); contextItems[contextItems.length - 1].focus();
  } else if (event.key === "Escape") {
    event.preventDefault(); closeContextMenu(true);
  } else if (event.key === "Tab") {
    closeContextMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && contextMenu && !contextMenu.hidden) {
    event.preventDefault(); closeContextMenu(true); return;
  }
  if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
    const focused = document.activeElement;
    if (focused && focused !== document.body) {
      event.preventDefault();
      const rect = focused.getBoundingClientRect();
      openContextMenu(rect.left + rect.width / 2, rect.bottom);
    }
  }
});

contextItems.forEach((item) => {
  item.addEventListener("mouseenter", () => item.focus());
});

const mainNavLinks = [...document.querySelectorAll(".nav-links a")];
mainNavLinks.forEach((link, index) => {
  link.addEventListener("keydown", (event) => {
    if (!["ArrowRight","ArrowLeft","Home","End"].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % mainNavLinks.length;
    if (event.key === "ArrowLeft") next = (index - 1 + mainNavLinks.length) % mainNavLinks.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = mainNavLinks.length - 1;
    mainNavLinks[next].focus();
  });
});


// LOGIX interaction layer: restrained depth, motion and navigation polish.
(() => {
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const motionOK = !reduceMotion;
  const root = document.documentElement;
  const progressBar = document.querySelector(".scroll-progress");

  const updateScrollProgress = () => {
    const max = Math.max(1, root.scrollHeight - window.innerHeight);
    root.style.setProperty("--scroll-progress", Math.min(1, window.scrollY / max).toFixed(4));
    if (progressBar) progressBar.style.transform = "scaleX(" + Math.min(1, window.scrollY / max) + ")";
  };
  window.addEventListener("scroll", updateScrollProgress, { passive: true });
  window.addEventListener("resize", updateScrollProgress, { passive: true });
  updateScrollProgress();

  if (finePointer && motionOK) {
    let pointerFrame = 0;
    let pointerX = window.innerWidth / 2;
    let pointerY = window.innerHeight / 2;
    window.addEventListener("pointermove", (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        root.style.setProperty("--pointer-x", pointerX + "px");
        root.style.setProperty("--pointer-y", pointerY + "px");
        pointerFrame = 0;
      });
    }, { passive: true });

    const depthCards = document.querySelectorAll(".tilt-card, .value-card, .process-card, .lab-shell, .owner-card");
    depthCards.forEach((card) => {
      card.classList.add("depth-ready");
      let rect = null;
      card.addEventListener("pointerenter", () => { rect = card.getBoundingClientRect(); });
      card.addEventListener("pointermove", (event) => {
        rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        const rotateY = (x - 0.5) * 5.5;
        const rotateX = (0.5 - y) * 5.5;
        card.style.setProperty("--card-rx", rotateX.toFixed(2) + "deg");
        card.style.setProperty("--card-ry", rotateY.toFixed(2) + "deg");
        card.style.setProperty("--shine-x", (x * 100).toFixed(1) + "%");
        card.style.setProperty("--shine-y", (y * 100).toFixed(1) + "%");
      }, { passive: true });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--card-rx", "0deg");
        card.style.setProperty("--card-ry", "0deg");
        card.style.setProperty("--shine-x", "50%");
        card.style.setProperty("--shine-y", "50%");
      });
    });

    document.querySelectorAll(".button, .lab-generate, .lab-result-actions button").forEach((button) => {
      button.addEventListener("pointerdown", (event) => {
        const rect = button.getBoundingClientRect();
        button.style.setProperty("--ripple-x", (event.clientX - rect.left) + "px");
        button.style.setProperty("--ripple-y", (event.clientY - rect.top) + "px");
        button.classList.remove("is-pressing");
        void button.offsetWidth;
        button.classList.add("is-pressing");
      });
      button.addEventListener("animationend", () => button.classList.remove("is-pressing"));
    });
  }

  const sectionLinks = [...document.querySelectorAll(".nav-links a")];
  const sections = sectionLinks.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    const activeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach((link) => {
          const active = link.getAttribute("href") === "#" + entry.target.id;
          if (active) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-28% 0px -58% 0px", threshold: 0 });
    sections.forEach((section) => activeObserver.observe(section));
  }

  document.querySelectorAll("a[href^='#']").forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = document.querySelector(link.getAttribute("href"));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: motionOK ? "smooth" : "auto", block: "start" });
      history.replaceState(null, "", link.getAttribute("href"));
    });
  });
})();
