import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import WorkspaceLayout from "./layouts/WorkspaceLayout";
import HomepageLayout from "./layouts/HomepageLayout";
import ErrorBoundary from "./components/common/ErrorBoundary";
import IntroLoadingAnimation from "./components/common/IntroLoadingAnimation";
import WelcomeOverlay from "./components/common/WelcomeOverlay";

const VIEW_STORAGE_KEY = "twinlab_active_view";

function App() {
    const [showIntro, setShowIntro] = useState(true);
    const [welcomeUsername, setWelcomeUsername] = useState(null);

    // Keep user in workspace on page refresh if they were in workspace or opening a shared circuit!
    const [view, setView] = useState(() => {
        const h = window.location.hash;
        if (h === "#workspace" || h === "#/workspace" || h.startsWith("#share=") || h.startsWith("#/share=")) {
            return "workspace";
        }
        const savedView = localStorage.getItem(VIEW_STORAGE_KEY);
        return savedView === "workspace" ? "workspace" : "home";
    });

    // Sync hash and storage whenever view changes
    const navigateTo = (nextView) => {
        setView(nextView);
        localStorage.setItem(VIEW_STORAGE_KEY, nextView);
        if (nextView === "workspace") {
            if (!window.location.hash.startsWith("#share=")) {
                window.location.hash = "workspace";
            }
        } else {
            window.location.hash = "";
        }
    };

    // Listen to hash changes (e.g. forward/back in browser or clicking share link)
    useEffect(() => {
        const handleHashChange = () => {
            const h = window.location.hash;
            const isWorkspace = h === "#workspace" || h === "#/workspace" || h.startsWith("#share=") || h.startsWith("#/share=");
            const targetView = isWorkspace ? "workspace" : "home";
            setView(targetView);
            localStorage.setItem(VIEW_STORAGE_KEY, targetView);
        };

        window.addEventListener("hashchange", handleHashChange);
        return () => window.removeEventListener("hashchange", handleHashChange);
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
        </ErrorBoundary>
    );
}

export default App;
