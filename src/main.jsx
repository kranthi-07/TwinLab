import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "remixicon/fonts/remixicon.css";
import './styles/globals.css'
import './styles/responsive.css'
import './styles/smoothAnimations.css'
import App from './App.jsx'
import { ThemeProvider } from './context/ThemeContext'

if (typeof window !== "undefined") {
  const triggerSafeChunkReload = () => {
    try {
      const key = "twinlab_chunk_reload_ts";
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last > 10000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    } catch {}
  };

  window.addEventListener("vite:preloadError", triggerSafeChunkReload);
  window.addEventListener("error", (e) => {
    const target = e?.target;
    if (target && (target.tagName === "SCRIPT" || target.tagName === "LINK")) {
      const src = target.src || target.href || "";
      if (src.includes("/assets/")) {
        triggerSafeChunkReload();
      }
    }
  }, true);

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    window.__twinlabInstallPrompt = e;
    window.dispatchEvent(new CustomEvent("twinlab:pwa_install_ready"));
  });

  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
)
