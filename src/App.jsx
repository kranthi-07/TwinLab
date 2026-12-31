import { useState, useEffect, Suspense } from "react";
import { lazyWithRetry } from "./utils/lazyWithRetry";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import ErrorBoundary from "./components/common/ErrorBoundary";
import IntroLoadingAnimation from "./components/common/IntroLoadingAnimation";
import WelcomeOverlay from "./components/common/WelcomeOverlay";
import NetworkRequiredModal from "./components/common/NetworkRequiredModal";
import { installGlobalHaptics } from "./utils/haptics";

const WorkspaceLayout = lazyWithRetry(() => import("./layouts/WorkspaceLayout"));
const HomepageLayout = lazyWithRetry(() => import("./layouts/HomepageLayout"));
const MobileRemotePage = lazyWithRetry(() => import("./pages/remote/MobileRemotePage"));

function parseRemoteSessionFromHash(hash) {
    if (!hash) return null;
    const match = hash.match(/^#\/?remote=([A-Za-z0-9_-]+)/);
    return match ? match[1] : null;
}

const VIEW_STORAGE_KEY = "twinlab_active_view";

function App() {
    const [remoteSessionId, setRemoteSessionId] = useState(() =>
        parseRemoteSessionFromHash(window.location.hash)
    );
    const [showIntro, setShowIntro] = useState(() => !parseRemoteSessionFromHash(window.location.hash));
    const [welcomeUsername, setWelcomeUsername] = useState(null);
    const [showMobilePcNotice, setShowMobilePcNotice] = useState(() => {
        if (typeof window === "undefined") return false;
        if (parseRemoteSessionFromHash(window.location.hash)) return false;
        try {
            if (sessionStorage.getItem("twinlab_pc_notice_dismissed") === "1") return false;
        } catch {}
        return window.innerWidth <= 768;
    });

    const dismissMobilePcNotice = () => {
        setShowMobilePcNotice(false);
        try { sessionStorage.setItem("twinlab_pc_notice_dismissed", "1"); } catch {}
    };

    useEffect(() => {
        const cleanupHaptics = installGlobalHaptics();
        // Pre-cache WorkspaceLayout chunks in the background while online so Workspace opens offline
        const preloadTimer = setTimeout(() => {
            if (typeof navigator === "undefined" || navigator.onLine !== false) {
                import("./layouts/WorkspaceLayout").catch(() => {});
            }
        }, 1200);
        return () => {
            cleanupHaptics();
            clearTimeout(preloadTimer);
        };
    }, []);

    // Stay in workspace on page reload (/workspace or #workspace), but load Dashboard on fresh open/reopen
    const [view, setView] = useState(() => {
        const h = window.location.hash;
        const p = window.location.pathname.toLowerCase();
        const searchParams = new URLSearchParams(window.location.search);
        if (h.startsWith("#share=") || h.startsWith("#/share=") || searchParams.get("collab")) {
            return "workspace";
        }
        const navEntry = performance.getEntriesByType?.("navigation")?.[0];
        const isReload = navEntry?.type === "reload" || performance?.navigation?.type === 1;
        if (isReload && (p === "/workspace" || h === "#workspace" || h === "#/workspace")) {
            if (p !== "/workspace") {
                window.history.replaceState(null, "", "/workspace" + window.location.search);
            }
            return "workspace";
        }
        if (p === "/workspace" || h === "#workspace" || h === "#/workspace") {
            window.history.replaceState(null, "", "/dashboard" + window.location.search);
        }
        try {
            localStorage.setItem(VIEW_STORAGE_KEY, "home");
        } catch {}
        return "home";
    });

    // Sync clean path URL and storage whenever view changes
    const navigateTo = (nextView) => {
        setView(nextView);
        localStorage.setItem(VIEW_STORAGE_KEY, nextView);
        if (nextView === "workspace") {
            if (!window.location.hash.startsWith("#share=") && !window.location.hash.startsWith("#/share=")) {
                if (window.location.pathname.toLowerCase() !== "/workspace" || window.location.hash) {
                    window.history.pushState({ view: "workspace" }, "", "/workspace" + window.location.search);
                }
            }
        } else {
            if (window.location.pathname.toLowerCase() === "/workspace" || window.location.pathname === "/" || window.location.hash) {
                window.history.pushState({ view: "home" }, "", "/dashboard" + window.location.search);
            }
        }
    };

    // Listen to browser navigation (Back/Forward) and hash changes (share/remote links)
    useEffect(() => {
        const handleLocationChange = () => {
            const h = window.location.hash;
            const p = window.location.pathname.toLowerCase();
            const remoteId = parseRemoteSessionFromHash(h);
            setRemoteSessionId(remoteId);
            if (remoteId) return;
            const isWorkspace = p === "/workspace" || h === "#workspace" || h === "#/workspace" || h.startsWith("#share=") || h.startsWith("#/share=");
            const targetView = isWorkspace ? "workspace" : "home";
            setView(targetView);
            localStorage.setItem(VIEW_STORAGE_KEY, targetView);
        };

        window.addEventListener("popstate", handleLocationChange);
        window.addEventListener("hashchange", handleLocationChange);
        return () => {
            window.removeEventListener("popstate", handleLocationChange);
            window.removeEventListener("hashchange", handleLocationChange);
        };
    }, []);

    // Global Top-Level Shortcuts: Ctrl+L (Launch Workspace), Ctrl+D (Launch Code Editor)
    useEffect(() => {
        const handleReplayIntro = () => setShowIntro(true);
        const handleWelcome = (e) => {
            if (e.detail?.name) {
                setWelcomeUsername(e.detail.name);
            }
        };
        window.addEventListener("twinlab:replay_intro", handleReplayIntro);
        window.addEventListener("twinlab:welcome_user", handleWelcome);
        return () => {
            window.removeEventListener("twinlab:replay_intro", handleReplayIntro);
            window.removeEventListener("twinlab:welcome_user", handleWelcome);
        };
    }, []);

    useEffect(() => {
        const handleGlobalShortcuts = (e) => {
            const isCtrl = e.ctrlKey || e.metaKey;
            const isInput = e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable;
            if (isInput) return;

            // Ctrl+L: Launch Workspace from anywhere
            if (isCtrl && (e.key === "l" || e.key === "L")) {
                e.preventDefault();
                navigateTo("workspace");
                return;
            }

            // Ctrl+D: Launch Code Editor from anywhere
            if (isCtrl && (e.key === "d" || e.key === "D") && !e.shiftKey && !e.altKey) {
                if (view !== "workspace") {
                    e.preventDefault();
                    navigateTo("workspace");
                    setTimeout(() => {
                        window.dispatchEvent(new CustomEvent("twinlab:toggle_code_editor"));
                    }, 100);
                }
            }
        };

        window.addEventListener("keydown", handleGlobalShortcuts);
        return () => window.removeEventListener("keydown", handleGlobalShortcuts);
    }, [view]);

    if (remoteSessionId) {
        return (
            <ErrorBoundary>
                <Suspense fallback={<div style={{ width: "100%", height: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#060b16", color: "#94a3b8", fontSize: 13 }}>Connecting Mobile Remote...</div>}>
                    <MobileRemotePage sessionId={remoteSessionId} />
                </Suspense>
            </ErrorBoundary>
        );
    }

    return (
        <MotionConfig reducedMotion="user">
        <ErrorBoundary>
            {showIntro && (
                <IntroLoadingAnimation onComplete={() => setShowIntro(false)} />
            )}
            {welcomeUsername && (
                <WelcomeOverlay 
                    username={welcomeUsername} 
                    onComplete={() => setWelcomeUsername(null)} 
                />
            )}
            <AnimatePresence>
                {showMobilePcNotice && !showIntro && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={dismissMobilePcNotice}
                        style={{
                            position: "fixed",
                            inset: 0,
                            background: "rgba(2, 6, 23, 0.8)",
                            backdropFilter: "blur(8px)",
                            zIndex: 250000,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: 16
                        }}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.94, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 12 }}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                width: "min(360px, 92vw)",
                                background: "linear-gradient(145deg, #0f172a, #090d16)",
                                border: "1px solid rgba(56, 189, 248, 0.35)",
                                borderRadius: 16,
                                padding: "20px 18px",
                                color: "#f8fafc",
                                textAlign: "center",
                                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.7)"
                            }}
                        >
                            <div style={{
                                width: 46, height: 46, borderRadius: 12, margin: "0 auto 12px",
                                background: "rgba(56, 189, 248, 0.14)", border: "1px solid rgba(56, 189, 248, 0.35)",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: 22, color: "#38bdf8"
                            }}>
                                <i className="ri-macbook-line"></i>
                            </div>
                            <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 800 }}>
                                Use PC for Best Experience
                            </h3>
                            <p style={{ margin: "0 0 16px", fontSize: 12.5, lineHeight: 1.5, color: "#94a3b8" }}>
                                Circuit wiring, the 3D Robotics Arena, and WebSerial USB flashing work best on a laptop or desktop. You can still browse Public builds, Components, and Profile on mobile.
                            </p>
                            <button
                                type="button"
                                onClick={dismissMobilePcNotice}
                                style={{
                                    width: "100%", padding: "10px 14px", borderRadius: 10, border: "none",
                                    background: "linear-gradient(135deg, #2563eb, #0284c7)",
                                    color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer"
                                }}
                            >
                                Got it, Continue
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
            <NetworkRequiredModal />
            <Suspense fallback={<div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 13 }}>Loading TwinLab...</div>}>
                <AnimatePresence mode="wait">
                    {view === "workspace" ? (
                        <motion.div
                            key="workspace-view"
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                            style={{ width: "100%", height: "100%", overflow: "hidden" }}
                        >
                            <WorkspaceLayout onBackToHome={() => navigateTo("home")} />
                        </motion.div>
                    ) : (
                        <motion.div
                            key="home-view"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, scale: 0.99 }}
                            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                            style={{ width: "100%", height: "100%", overflow: "hidden" }}
                        >
                            <HomepageLayout onOpenWorkspace={() => navigateTo("workspace")} />
                        </motion.div>
                    )}
                </AnimatePresence>
            </Suspense>
        </ErrorBoundary>
        </MotionConfig>
    );
}

export default App;
