import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export interface PWAEnvironment {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isIOSSafari: boolean;
  isAndroid: boolean;
  isMacSafari: boolean;
  isWeChat: boolean;
  isQuark: boolean;
  isUC: boolean;
  isOppoBrowser: boolean;
  isOppoDevice: boolean;
  install: () => Promise<boolean>;
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(e: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(cachedDeferredPrompt));
  });
  window.addEventListener("appinstalled", () => {
    cachedDeferredPrompt = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

const STANDALONE_QUERIES = [
  "(display-mode: standalone)",
  "(display-mode: minimal-ui)",
  "(display-mode: window-controls-overlay)",
  "(display-mode: fullscreen)",
];

export function usePWAInstall(): PWAEnvironment {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(cachedDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isIOSSafari, setIsIOSSafari] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isMacSafari, setIsMacSafari] = useState(false);
  const [isWeChat, setIsWeChat] = useState(false);
  const [isQuark, setIsQuark] = useState(false);
  const [isUC, setIsUC] = useState(false);
  const [isOppoBrowser, setIsOppoBrowser] = useState(false);
  const [isOppoDevice, setIsOppoDevice] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkStandalone = () => {
      const displayModeStandalone = STANDALONE_QUERIES.some(
        (query) => window.matchMedia?.(query).matches ?? false
      );
      const iosStandalone =
        (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
      setIsInstalled(displayModeStandalone || iosStandalone);
    };

    checkStandalone();

    const ua = window.navigator.userAgent.toLowerCase();
    const isTouchMac =
      ua.includes("macintosh") && (window.navigator.maxTouchPoints ?? 0) > 1;
    const iosDevice = /iphone|ipad|ipod/.test(ua) || isTouchMac;
    const androidDevice = /android/.test(ua);
    const wechat = /micromessenger/.test(ua);
    const quark = /quark/.test(ua);
    const uc = /ucbrowser/.test(ua);
    const oppoBrowser = /heytapbrowser|oppobrowser/.test(ua);
    const oppoDevice =
      oppoBrowser ||
      /\b(oppo|cph\d+|pg[a-z]\d+|ph[a-z]\d+|pj[a-z]\d+|pk[a-z]\d+|pe[a-z]\d+|pd[a-z]\d+|oneplus|realme)\b/.test(
        ua
      );
    const macDesktop = ua.includes("macintosh") && !iosDevice;
    const nonSafariToken =
      /micromessenger|quark|ucbrowser|chrome|crios|fxios|edg|edgios|firefox|opera|opr|qq\/|mqqbrowser|weibo|baiduboxapp|aweme/.test(
        ua
      );
    const safariEngine = ua.includes("safari") && !nonSafariToken;

    setIsIOS(iosDevice);
    setIsIOSSafari(iosDevice && safariEngine);
    setIsAndroid(androidDevice);
    setIsWeChat(wechat);
    setIsQuark(quark);
    setIsUC(uc);
    setIsOppoBrowser(oppoBrowser);
    setIsOppoDevice(oppoDevice);
    setIsMacSafari(macDesktop && safariEngine);

    const mediaQueries = STANDALONE_QUERIES.map((query) =>
      window.matchMedia?.(query)
    ).filter((mq): mq is MediaQueryList => Boolean(mq));

    mediaQueries.forEach((mq) =>
      mq.addEventListener?.("change", checkStandalone)
    );

    setDeferredPrompt(cachedDeferredPrompt);
    const onPromptChange = (promptEvent: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(promptEvent);
    };
    promptListeners.add(onPromptChange);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
    };

    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mediaQueries.forEach((mq) =>
        mq.removeEventListener?.("change", checkStandalone)
      );
      promptListeners.delete(onPromptChange);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const install = async () => {
    const promptEvent = deferredPrompt ?? cachedDeferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
        cachedDeferredPrompt = null;
        setDeferredPrompt(null);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isIOSSafari,
    isAndroid,
    isMacSafari,
    isWeChat,
    isQuark,
    isUC,
    isOppoBrowser,
    isOppoDevice,
    install,
  };
}
