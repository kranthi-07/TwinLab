import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import "./DownloadPage.css";

const GITHUB_RELEASE_EXE_URL =
    import.meta.env.VITE_WINDOWS_INSTALLER_URL ||
    "https://github.com/kranthi-07/TwinLab/releases/latest/download/TwinLab.X.Setup.3.0.0.exe";

function isLocalDevHost() {
    if (typeof window === "undefined") return false;
    const h = window.location.hostname;
    return h === "localhost" || h === "127.0.0.1" || h.startsWith("192.168.") || h.startsWith("10.");
}

export default function DownloadPage() {
    const [selectedOption, setSelectedOption] = useState("exe"); // "exe" | "pwa"
    const [canInstallPwa, setCanInstallPwa] = useState(() =>
        Boolean(typeof window !== "undefined" && window.__twinlabInstallPrompt)
    );
    const [statusMessage, setStatusMessage] = useState("");

    useEffect(() => {
        const onReady = () => setCanInstallPwa(true);
        window.addEventListener("twinlab:pwa_install_ready", onReady);
        return () => window.removeEventListener("twinlab:pwa_install_ready", onReady);
    }, []);

    const handleDownloadExe = () => {
        setSelectedOption("exe");
        const url = isLocalDevHost() ? "/downloads/TwinLab-X-Setup-3.0.0.exe" : GITHUB_RELEASE_EXE_URL;
        const a = document.createElement("a");
        a.href = url;
        a.download = "TwinLab X Setup 3.0.0.exe";
        if (!isLocalDevHost()) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
        }
        document.body.appendChild(a);
        a.click();
        a.remove();
        setStatusMessage(
            "Downloading TwinLab X Setup 3.0.0.exe — double-click the downloaded file and click Next → Install → Finish to launch."
        );
    };

    const handleInstallPwa = async () => {
        setSelectedOption("pwa");
        const promptEvent = window.__twinlabInstallPrompt;
        if (promptEvent) {
            promptEvent.prompt();
            const choice = await promptEvent.userChoice.catch(() => null);
            if (choice?.outcome === "accepted") {
                window.__twinlabInstallPrompt = null;
                setCanInstallPwa(false);
                setStatusMessage("TwinLab X Web App (PWA) installed to your Desktop & Start Menu!");
            }
            return;
        }
        setStatusMessage(
            "To install the Web App (PWA): click the Install icon (⊕ / 🖥️) on the right side of your Chrome or Edge address bar."
        );
    };

    return (
        <div className="dl-page-root">
            {/* Reference-Inspired Centered Hero with Floating App Previews */}
            <motion.section
                className="dl-hero-stage"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
            >
                <div className="dl-float-card dl-float-tl">
                    <div className="dl-float-dots"><span /><span /><span /></div>
                    <div className="dl-float-title">Circuit Studio</div>
                    <div className="dl-float-sub">Real-time SPICE &amp; 100+ parts</div>
                </div>
                <div className="dl-float-card dl-float-tr">
                    <div className="dl-float-dots"><span /><span /><span /></div>
                    <div className="dl-float-title">3D Robotics Arena</div>
                    <div className="dl-float-sub">Live physics &amp; drones</div>
                </div>
                <div className="dl-float-card dl-float-bl">
                    <div className="dl-float-dots"><span /><span /><span /></div>
                    <div className="dl-float-title">MCU Firmware</div>
                    <div className="dl-float-sub">Arduino, ESP32, Pico, STM32</div>
                </div>
                <div className="dl-float-card dl-float-br">
                    <div className="dl-float-dots"><span /><span /><span /></div>
                    <div className="dl-float-title">PCB &amp; Oscilloscope</div>
                    <div className="dl-float-sub">2-layer routing &amp; live waves</div>
                </div>

                <div className="dl-pill-badge">
                    <i className="ri-computer-line" />
                    <span>DESKTOP &amp; WEB INSTALLER</span>
                </div>

                <h1 className="dl-hero-title">Run TwinLab X on your computer</h1>
                <p className="dl-hero-subtitle">
                    Choose the full offline Windows Setup installer (<code>.exe</code>) or the lightweight Web App (PWA) for instant online &amp; cached offline access.
                </p>

                <div className="dl-hero-cta-row">
                    <button type="button" className="dl-cta-primary" onClick={handleDownloadExe}>
                        <i className="ri-windows-fill" />
                        <span>Download for Windows (.exe)</span>
                    </button>
                    <button type="button" className="dl-cta-secondary" onClick={handleInstallPwa}>
                        <i className="ri-install-line" />
                        <span>{canInstallPwa ? "Install Web App (PWA)" : "Install via Browser (PWA)"}</span>
                    </button>
                </div>
            </motion.section>

            {/* Selectable Comparison Cards: EXE vs PWA */}
            <section className="dl-choices-grid">
                <div
                    className={`dl-choice-card ${selectedOption === "exe" ? "selected" : ""}`}
                    onClick={() => setSelectedOption("exe")}
                >
                    <div className="dl-choice-top">
                        <div className="dl-choice-icon" style={{ background: "rgba(56, 189, 248, 0.14)", color: "#38bdf8" }}>
                            <i className="ri-windows-fill" />
                        </div>
                        <span className="dl-mode-badge offline">100% OFFLINE + ONLINE</span>
                    </div>
                    <h2>Windows Setup Installer (.exe)</h2>
                    <p className="dl-choice-desc">
                        Standalone desktop application packaged like Blender. Install once and run completely offline without needing a browser.
                    </p>
                    <ul className="dl-spec-list">
                        <li><i className="ri-wifi-off-line" /><span><strong>Offline Mode:</strong> Works 100% offline for circuits, SPICE, MCU code, PCB &amp; 3D Arena.</span></li>
                        <li><i className="ri-global-line" /><span><strong>Online Mode:</strong> Automatically syncs cloud projects &amp; Showcase when connected.</span></li>
                        <li><i className="ri-install-line" /><span><strong>Setup Wizard:</strong> Double-click <code>TwinLab X Setup 3.0.0.exe</code> → Next → Install → Finish.</span></li>
                        <li><i className="ri-file-code-line" /><span><strong>Size &amp; Extras:</strong> ~137.75 MB • Desktop &amp; Start Menu icon + <code>.twin</code> file association.</span></li>
                    </ul>
                    <button type="button" className="dl-cta-primary" style={{ justifyContent: "center", marginTop: "auto" }} onClick={(e) => { e.stopPropagation(); handleDownloadExe(); }}>
                        <i className="ri-download-2-line" />
                        <span>Download .exe Installer</span>
                    </button>
                </div>

                <div
                    className={`dl-choice-card ${selectedOption === "pwa" ? "selected" : ""}`}
                    onClick={() => setSelectedOption("pwa")}
                >
                    <div className="dl-choice-top">
                        <div className="dl-choice-icon" style={{ background: "rgba(16, 185, 129, 0.14)", color: "#34d399" }}>
                            <i className="ri-chrome-line" />
                        </div>
                        <span className="dl-mode-badge online">ONLINE + CACHED OFFLINE</span>
                    </div>
                    <h2>Web App (PWA — 1-Click Install)</h2>
                    <p className="dl-choice-desc">
                        Lightweight Chrome/Edge desktop app (~2 MB). Opens in its own window with auto-updates and cached offline circuit editing.
                    </p>
                    <ul className="dl-spec-list">
                        <li><i className="ri-global-line" /><span><strong>Online First:</strong> Always loads the newest version, cloud sync, IoT &amp; Showcase live.</span></li>
                        <li><i className="ri-wifi-off-line" /><span><strong>Cached Offline:</strong> Service worker caches the app shell so saved circuits still open offline.</span></li>
                        <li><i className="ri-flashlight-line" /><span><strong>Instant Setup:</strong> Zero large download — installs straight to Desktop &amp; Start Menu.</span></li>
                        <li><i className="ri-usb-line" /><span><strong>Hardware Ready:</strong> Full WebSerial USB flashing &amp; Web Bluetooth support.</span></li>
                    </ul>
                    <button type="button" className="dl-cta-secondary" style={{ justifyContent: "center", marginTop: "auto" }} onClick={(e) => { e.stopPropagation(); handleInstallPwa(); }}>
                        <i className="ri-install-line" />
                        <span>{canInstallPwa ? "Install Web App Now" : "How to Install PWA"}</span>
                    </button>
                </div>
            </section>

            {/* Live Status / Local Release Path Helper */}
            <div className="dl-status-note">
                <div>
                    {statusMessage ? (
                        <strong style={{ color: "#7dd3fc" }}>{statusMessage}</strong>
                    ) : (
                        <span>
                            <strong>Local PC Installer Path:</strong> <code>release\TwinLab X Setup 3.0.0.exe</code> (rebuild anytime via <code>npm run electron:build</code>).
                        </span>
                    )}
                </div>
                <span style={{ color: "#94a3b8" }}>Windows 10/11 (x64) • Chrome / Edge</span>
            </div>
        </div>
    );
}
