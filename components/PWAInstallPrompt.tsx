"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PWAInstallPrompt() {
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    setIsAndroid(/Android/i.test(ua));
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => { setIsInstalled(true); setPromptEvent(null); setShowHelp(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!isAndroid || isInstalled) return null;

  async function install() {
    if (!promptEvent) { setShowHelp((value) => !value); return; }
    setBusy(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") setIsInstalled(true);
      setPromptEvent(null);
    } catch {
      setShowHelp(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="pwa-install" aria-label="Instalar LABURO">
      <div className="pwa-install-copy">
        <strong>LABURO en tu celular</strong>
        <span>Accedé más rápido desde tu pantalla de inicio.</span>
        {showHelp && <small>En Chrome: tocá ⋮ y elegí «Instalar aplicación» o «Agregar a pantalla principal».</small>}
      </div>
      <button type="button" onClick={install} disabled={busy}>
        {busy ? "Un momento…" : promptEvent ? "Instalar" : showHelp ? "Ocultar" : "Cómo instalar"}
      </button>
    </aside>
  );
}
