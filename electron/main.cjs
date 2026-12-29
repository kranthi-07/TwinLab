const { app, BrowserWindow, shell, session } = require("electron");
const path = require("path");
const http = require("http");
const fs = require("fs");

const isDev = process.env.ELECTRON_DEV === "1";
const LIVE_APP_URL = "https://twinlabx.vercel.app/dashboard";
let staticServer = null;

async function isOnlineAvailable() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch("https://twinlabx.vercel.app/", {
      method: "HEAD",
      signal: controller.signal
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
  ".xml": "application/xml",
  ".txt": "text/plain"
};

function startDistServer(distDir) {
  return new Promise((resolve) => {
    staticServer = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      let filePath = path.join(distDir, reqPath === "/" ? "index.html" : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    staticServer.listen(0, "127.0.0.1", () => {
      const { port } = staticServer.address();
      resolve(`http://127.0.0.1:${port}/dashboard`);
    });
  });
}

async function createMainWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: "TwinLab X — Digital Twin Hardware Studio",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#0b111c",
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#0b111c",
      symbolColor: "#e2e8f0",
      height: 32
    },
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.once("ready-to-show", () => {
    win.maximize();
    win.show();
  });

  // Allow WebSerial / USB hardware flashing inside Electron
  session.defaultSession.setPermissionCheckHandler(() => true);
  session.defaultSession.on("select-serial-port", (event, portList, webContents, callback) => {
    event.preventDefault();
    if (portList && portList.length > 0) {
      callback(portList[0].portId);
    } else {
      callback("");
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      if (
        !url.startsWith("http://127.0.0.1") &&
        !url.startsWith("http://localhost") &&
        !url.startsWith("https://twinlabx.vercel.app")
      ) {
        shell.openExternal(url);
        return { action: "deny" };
      }
    }
    return { action: "allow" };
  });

  if (isDev) {
    await win.loadURL("http://localhost:5174/dashboard");
  } else {
    const distDir = path.join(__dirname, "..", "dist");
    const loadOfflineDist = async () => {
      const localUrl = await startDistServer(distDir);
      await win.loadURL(localUrl);
    };

    const online = await isOnlineAvailable();
    if (online) {
      win.webContents.once("did-fail-load", () => {
        loadOfflineDist().catch(() => {});
      });
      await win.loadURL(LIVE_APP_URL);
    } else {
      await loadOfflineDist();
    }
  }
}

app.whenReady().then(createMainWindow);

app.on("window-all-closed", () => {
  if (staticServer) {
    try { staticServer.close(); } catch {}
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
