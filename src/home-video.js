const dismissedKey = "hop.spotlight.2026-12-10";
let panel;
let video;
let finished = false;
let resume = true;
try {
  finished = sessionStorage.getItem(dismissedKey) === "1";
} catch {}

function removeVideo(remember) {
  finished = true;
  if (remember) {
    try { sessionStorage.setItem(dismissedKey, "1"); } catch {}
  }
  if (!panel) return;
  const restoreFocus = panel.contains(document.activeElement);
  video.pause();
  panel.remove();
  video.removeAttribute("src");
  video.load();
  panel = null;
  video = null;
  if (restoreFocus) document.querySelector(".hero .button")?.focus({ preventScroll: true });
}

export function showHomeVideo(visible) {
  if (finished) return;
  if (!visible) {
    if (panel && !panel.hidden) {
      resume = !video.paused;
      panel.hidden = true;
      video.pause();
    }
    return;
  }
  if (!panel) {
    panel = document.createElement("aside");
    panel.className = "home-video";
    panel.setAttribute("aria-label", "Arcade spotlight");
    panel.hidden = true;
    panel.innerHTML = `<video width="960" height="544" muted playsinline controls preload="metadata" aria-label="Arcade spotlight video"></video>
      <button class="home-video-close" type="button" aria-label="Close video"><span aria-hidden="true">×</span></button>`;
    video = panel.querySelector("video");
    video.muted = true;
    video.addEventListener("ended", () => removeVideo(true), { once: true });
    video.addEventListener("error", () => removeVideo(false), { once: true });
    panel.querySelector("button").addEventListener("click", () => removeVideo(true));
    video.src = "/media/arcade-spotlight.mp4";
    document.body.append(panel);
  }
  if (panel.hidden) {
    panel.hidden = false;
    if (resume) video.play().catch(() => { /* Native controls allow manual play. */ });
  }
}
