import React, { useEffect } from "react";
import { resolveActiveCursorSkinId } from "../config/cursorThemes";

/**
 * Syncs `data-cursor-pack` on <html> so native CSS `.cur` cursor packs
 * switch automatically between light/dark themes and enabled holiday windows.
 * Uses hardware-accelerated native CSS cursors (no DOM overlay or hand-drawn SVG).
 */
export const CustomCursor: React.FC = () => {
  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const html = document.documentElement;

    const syncCursorPack = () => {
      const isDark = html.classList.contains("dark");
      const packId = resolveActiveCursorSkinId(isDark, new Date());
      if (html.getAttribute("data-cursor-pack") !== packId) {
        html.setAttribute("data-cursor-pack", packId);
      }
    };

    syncCursorPack();

    const observer = new MutationObserver(syncCursorPack);
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });

    const timer = window.setInterval(syncCursorPack, 60_000);
    document.addEventListener("visibilitychange", syncCursorPack);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", syncCursorPack);
    };
  }, []);

  return null;
};
