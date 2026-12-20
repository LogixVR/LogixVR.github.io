
(() => {
  const VERSION = "2026.12.20.1";
  const storageKey = "logix-welcome-version";
  const overlay = document.getElementById("logix-welcome");
  const skip = document.getElementById("welcome-skip");
  if (!overlay || localStorage.getItem(storageKey) === VERSION) return;
  overlay.hidden = false;
  overlay.setAttribute("aria-hidden","false");
  document.body.classList.add("welcome-active");
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    localStorage.setItem(storageKey,VERSION);
    overlay.classList.add("is-leaving");
    overlay.setAttribute("aria-hidden","true");
    window.setTimeout(() => {
      overlay.hidden = true;
      document.body.classList.remove("welcome-active");
    },850);
  };
  skip?.addEventListener("click",finish);
  document.addEventListener("keydown",event => {
    if (event.key === "Escape" && !overlay.hidden) finish();
  });
  window.setTimeout(finish,4600);
})();
