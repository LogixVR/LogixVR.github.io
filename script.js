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


const storyOverlay = document.querySelector(".creator-experience");
const storyScroller = document.querySelector(".creator-scroll");
const storyProgress = document.querySelector(".creator-progress span");
const storyTrigger = document.querySelector(".scroll-story-trigger");
const storyClose = document.querySelector(".creator-close");
const storyFinish = document.querySelector(".creator-finish");
const storyScenes = [...document.querySelectorAll(".creator-scene")];
let storyFrame = 0;
let storyOpen = false;
const updateStoryProgress = () => {
  const max = storyScroller.scrollHeight - storyScroller.clientHeight;
  const value = max > 0 ? storyScroller.scrollTop / max : 0;
  storyProgress.style.width = (value * 100) + "%";
  const current = storyScroller.scrollTop;
  storyScenes.forEach((scene) => {
    const bounds = scene.getBoundingClientRect();
    const center = window.innerHeight / 2;
    const distance = (bounds.top + bounds.height / 2 - center) / window.innerHeight;
    scene.style.setProperty("--scene-shift", Math.max(-1,Math.min(1,distance)));
  });
};
const closeStory = () => {
  if (!storyOpen) return;
  storyOpen = false;
  storyOverlay.classList.remove("is-active");
  storyOverlay.classList.add("is-closing");
  storyOverlay.setAttribute("aria-hidden","true");
  document.body.classList.remove("story-open");
  window.setTimeout(() => storyOverlay.classList.remove("is-closing"), reduceMotion ? 0 : 480);
  storyTrigger.focus();
};
storyTrigger.addEventListener("click", () => {
  storyOpen = true;
  storyOverlay.classList.remove("is-closing");
  storyOverlay.classList.add("is-active");
  storyOverlay.setAttribute("aria-hidden","false");
  document.body.classList.add("story-open");
  storyScroller.scrollTop = 0;
  storyScroller.focus({preventScroll:true});
  updateStoryProgress();
});
storyClose.addEventListener("click",closeStory);
storyFinish.addEventListener("click",closeStory);
storyScroller.addEventListener("scroll",() => {
  if (!storyFrame) storyFrame = requestAnimationFrame(() => { updateStoryProgress(); storyFrame = 0; });
},{passive:true});
document.addEventListener("keydown",(event) => {
  if (event.key === "Escape" && storyOpen) closeStory();
});
