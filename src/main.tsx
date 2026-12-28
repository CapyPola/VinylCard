import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

// Periodically check for updated service worker builds so server deployments propagate automatically.
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    window.setInterval(() => {
      if (navigator.onLine) {
        void registration.update();
      }
    }, UPDATE_CHECK_INTERVAL_MS);
  },
});

function dismissSplash() {
  const splash = document.getElementById("vc-splash");
  if (!splash) {
    document.documentElement.classList.remove("vc-loading");
    return;
  }
  const reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const elapsed = typeof performance !== "undefined" ? performance.now() : 0;
  const minShowMs = reducedMotion ? 0 : 620;
  const waitMs = Math.max(0, minShowMs - elapsed);

  window.setTimeout(() => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.documentElement.classList.remove("vc-loading");
        splash.classList.add("is-hidden");
        window.setTimeout(() => {
          splash.remove();
        }, 520);
      });
    });
  }, waitMs);
}

createRoot(document.getElementById("root")!).render(<App />);
dismissSplash();
