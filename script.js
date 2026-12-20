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
  hoverScale = event.target.closest("a, button, .tilt-card") ? 1.35 : 1;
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
    cursorX += dx * 0.24;
    cursorY += dy * 0.24;
    velocityX = pointerX - previousX;
    velocityY = pointerY - previousY;
    previousX = pointerX;
    previousY = pointerY;

    const speed = Math.min(Math.hypot(velocityX, velocityY), 35);
    const angle = Math.atan2(velocityY, velocityX) * 180 / Math.PI;
    const stretch = 1 + speed * 0.018;
    const squash = 1 - Math.min(speed * 0.006, 0.18);
    const idle = performance.now() - lastMove > 90;
    const finalStretch = idle ? 1 : stretch;
    const finalSquash = idle ? 1 : squash;

    cursor.style.transform = `translate3d(${cursorX - 17}px,${cursorY - 17}px,0)`;
    cursorImage.style.transform = `rotate(${angle}deg) scale(${finalStretch * hoverScale},${finalSquash * hoverScale})`;
    animationFrame = requestAnimationFrame(animateCursor);
  };

  animationFrame = requestAnimationFrame(animateCursor);
}

const tiltCards = document.querySelectorAll(".tilt-card");

if (finePointer && !reduceMotion) {
  tiltCards.forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      const rotateY = (x - 0.5) * 5;
      const rotateX = (0.5 - y) * 5;
      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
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