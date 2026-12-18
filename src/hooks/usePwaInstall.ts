import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPromptGlobal = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredPromptGlobal = null;
    notifyListeners();
  });
}

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (window.location.protocol !== "https:" && window.location.hostname !== "localhost") return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

export function usePwaInstall() {
  const [canPrompt, setCanPrompt] = useState(Boolean(deferredPromptGlobal));
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkStandalone = () => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
      setIsStandalone(standalone);
    };

    checkStandalone();
    const ua = window.navigator.userAgent;
    setIsIos(/iPad|iPhone|iPod/.test(ua) && !("MSStream" in window));

    const mq = window.matchMedia("(display-mode: standalone)");
    mq.addEventListener?.("change", checkStandalone);

    const onUpdate = () => {
      setCanPrompt(Boolean(deferredPromptGlobal));
      checkStandalone();
    };
    listeners.add(onUpdate);
    onUpdate();

    return () => {
      mq.removeEventListener?.("change", checkStandalone);
      listeners.delete(onUpdate);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "manual"> => {
    if (!deferredPromptGlobal) return "manual";
    const promptEvent = deferredPromptGlobal;
    deferredPromptGlobal = null;
    setCanPrompt(false);
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    return choice.outcome;
  }, []);

  return { canPrompt, isStandalone, isIos, triggerInstall };
}
