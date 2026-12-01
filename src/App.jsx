import { useState, useEffect, Suspense } from "react";
import { lazyWithRetry } from "./utils/lazyWithRetry";
import { motion, AnimatePresence } from "framer-motion";
import ErrorBoundary from "./components/common/ErrorBoundary";
import IntroLoadingAnimation from "./components/common/IntroLoadingAnimation";
import WelcomeOverlay from "./components/common/WelcomeOverlay";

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
    );
}

export default App;
