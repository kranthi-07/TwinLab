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
  checkForUpdates: () => ipcRenderer.invoke("twinlab:check_for_updates"),
  minimizeWindow: () => ipcRenderer.invoke("twinlab:win_minimize"),
  toggleMaximizeWindow: () => ipcRenderer.invoke("twinlab:win_maximize"),
  closeWindow: () => ipcRenderer.invoke("twinlab:win_close")
});

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => {
    document.documentElement.classList.add("twinlab-desktop");

    if (!document.getElementById("twinlab-desktop-titlebar-style")) {
      const style = document.createElement("style");
      style.id = "twinlab-desktop-titlebar-style";
      style.textContent = `
        #twinlab-top-hover-zone {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 10px;
          z-index: 999998;
          background: transparent;
          pointer-events: auto;
        }
        #twinlab-desktop-titlebar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 34px;
          background: rgba(6, 9, 15, 0.96);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 6px 0 14px;
          z-index: 999999;
          -webkit-app-region: drag;
          user-select: none;
          font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
          transform: translateY(-100%);
          opacity: 0;
          pointer-events: none;
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.18s ease;
        }
        #twinlab-desktop-titlebar.tlx-tb-visible {
          transform: translateY(0);
          opacity: 1;
          pointer-events: auto;
        }
        #twinlab-desktop-titlebar .tlx-tb-left {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        #twinlab-desktop-titlebar .tlx-tb-name {
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.04em;
          color: #f8fafc;
        }
        #twinlab-desktop-titlebar .tlx-tb-sub {
          font-size: 10.5px;
          font-weight: 600;
          color: #94a3b8;
        }
        #twinlab-desktop-titlebar .tlx-tb-controls {
          display: flex;
          align-items: center;
          gap: 2px;
          -webkit-app-region: no-drag;
        }
        #twinlab-desktop-titlebar .tlx-tb-btn {
          width: 38px;
          height: 26px;
          border: none;
          border-radius: 6px;
          background: transparent;
          color: #cbd5e1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.14s ease, color 0.14s ease;
        }
        #twinlab-desktop-titlebar .tlx-tb-btn:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
        }
        #twinlab-desktop-titlebar .tlx-tb-btn.close:hover {
          background: #ef4444;
          color: #ffffff;
        }
      `;
      document.body.appendChild(style);
    }

    if (!document.getElementById("twinlab-top-hover-zone")) {
      const zone = document.createElement("div");
      zone.id = "twinlab-top-hover-zone";
      document.body.appendChild(zone);
    }

    if (!document.getElementById("twinlab-desktop-titlebar")) {
      const bar = document.createElement("div");
      bar.id = "twinlab-desktop-titlebar";
      bar.innerHTML = `
        <div class="tlx-tb-left">
          <svg width="16" height="16" viewBox="0 0 512 512" fill="none" aria-hidden="true">
            <polygon points="342,48 464,170 464,342 342,464 170,464 48,342 48,170 170,48" fill="#0f172a" stroke="#38bdf8" stroke-width="24"/>
            <line x1="150" y1="150" x2="362" y2="362" stroke="#ff8a00" stroke-width="54" stroke-linecap="round"/>
            <line x1="362" y1="150" x2="150" y2="362" stroke="#38bdf8" stroke-width="54" stroke-linecap="round"/>
          </svg>
          <span class="tlx-tb-name">TwinLab X</span>
          <span class="tlx-tb-sub">Digital Twin Studio</span>
        </div>
        <div class="tlx-tb-controls">
          <button type="button" class="tlx-tb-btn" id="tlx-btn-min" title="Minimize" aria-label="Minimize">
            <svg width="11" height="11" viewBox="0 0 12 12"><rect x="1" y="5.5" width="10" height="1.2" rx="0.6" fill="currentColor"/></svg>
          </button>
          <button type="button" class="tlx-tb-btn" id="tlx-btn-max" title="Maximize / Restore" aria-label="Maximize">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><rect x="1.5" y="1.5" width="9" height="9" rx="1.4" stroke="currentColor" stroke-width="1.3"/></svg>
          </button>
          <button type="button" class="tlx-tb-btn close" id="tlx-btn-close" title="Close" aria-label="Close">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 2L10 10M10 2L2 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
          </button>
        </div>
      `;
      document.body.appendChild(bar);

      const zone = document.getElementById("twinlab-top-hover-zone");
      let hideTimer = null;
      const showBar = () => {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
        bar.classList.add("tlx-tb-visible");
      };
      const scheduleHide = () => {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          bar.classList.remove("tlx-tb-visible");
        }, 200);
      };

      zone?.addEventListener("mouseenter", showBar);
      zone?.addEventListener("mouseleave", scheduleHide);
      bar.addEventListener("mouseenter", showBar);
      bar.addEventListener("mouseleave", scheduleHide);

      document.getElementById("tlx-btn-min")?.addEventListener("click", () => {
        ipcRenderer.invoke("twinlab:win_minimize");
      });
      document.getElementById("tlx-btn-max")?.addEventListener("click", () => {
        ipcRenderer.invoke("twinlab:win_maximize");
      });
      document.getElementById("tlx-btn-close")?.addEventListener("click", () => {
        ipcRenderer.invoke("twinlab:win_close");
      });
    }
  });
}
