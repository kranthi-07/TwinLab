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
        html.twinlab-desktop::before {
          content: "TwinLab X";
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 32px;
          background: transparent;
          border-bottom: 1px solid rgba(148, 163, 184, 0.14);
          color: var(--text-muted, #94a3b8);
          font-family: var(--font-sans, system-ui, sans-serif);
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.04em;
          display: flex;
          align-items: center;
          padding-left: 14px;
          z-index: 999999;
          -webkit-app-region: drag;
          user-select: none;
          pointer-events: auto;
        }
        html.twinlab-desktop #root {
          position: relative !important;
          margin-top: 32px !important;
          height: calc(100vh - 32px) !important;
          overflow: hidden !important;
          transform: translateZ(0);
        }
      `;
      document.head.appendChild(style);
    }
  });
}
