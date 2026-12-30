const { contextBridge, ipcRenderer } = require("electron");

let latestUpdateStatus = null;

ipcRenderer.on("twinlab:update_status", (_event, payload) => {
  latestUpdateStatus = payload;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("twinlab:desktop_update_status", { detail: payload }));
  }
});

contextBridge.exposeInMainWorld("twinlabDesktop", {
  isDesktopApp: true,
  platform: process.platform,
  getUpdateStatus: () => latestUpdateStatus,
  restartToUpdate: () => ipcRenderer.invoke("twinlab:restart_to_update"),
  checkForUpdates: () => ipcRenderer.invoke("twinlab:check_for_updates")
});

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => {
    document.documentElement.classList.add("twinlab-desktop");

    if (!document.getElementById("twinlab-desktop-titlebar-style")) {
      const style = document.createElement("style");
      style.id = "twinlab-desktop-titlebar-style";
      style.textContent = `
        #twinlab-desktop-titlebar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 32px;
          background: transparent;
          border-bottom: 1px solid rgba(148, 163, 184, 0.14);
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0 140px 0 14px;
          z-index: 999999;
          -webkit-app-region: drag;
          user-select: none;
          font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
        }
        #twinlab-desktop-titlebar .tlx-tb-name {
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.04em;
          color: var(--text, #f8fafc);
        }
        #twinlab-desktop-titlebar .tlx-tb-sub {
          font-size: 10.5px;
          font-weight: 600;
          color: var(--text-muted, #94a3b8);
        }
        html.twinlab-desktop #root {
          position: fixed !important;
          top: 32px !important;
          left: 0 !important;
          right: 0 !important;
          bottom: 0 !important;
          height: auto !important;
          margin-top: 0 !important;
          overflow: hidden !important;
        }
      `;
      document.body.appendChild(style);
    }

    if (!document.getElementById("twinlab-desktop-titlebar")) {
      const bar = document.createElement("div");
      bar.id = "twinlab-desktop-titlebar";
      bar.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 512 512" fill="none" aria-hidden="true">
          <polygon points="342,48 464,170 464,342 342,464 170,464 48,342 48,170 170,48" fill="#0f172a" stroke="#38bdf8" stroke-width="24"/>
          <line x1="150" y1="150" x2="362" y2="362" stroke="#ff8a00" stroke-width="54" stroke-linecap="round"/>
          <line x1="362" y1="150" x2="150" y2="362" stroke="#38bdf8" stroke-width="54" stroke-linecap="round"/>
        </svg>
        <span class="tlx-tb-name">TwinLab X</span>
        <span class="tlx-tb-sub">Digital Twin Studio</span>
      `;
      document.body.appendChild(bar);
    }
  });
}
