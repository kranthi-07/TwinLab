const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("twinlabDesktop", {
  isDesktopApp: true,
  platform: process.platform
});

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => {
    document.documentElement.classList.add("twinlab-desktop");
  });
}
