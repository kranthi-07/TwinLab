import "./topbar.css";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "../../context/ThemeContext";
import { TwinLabLogo } from "../common/TwinLabLogo";
import { ThemeSelector } from "../common/ThemeSelector";
import { LoginModal } from "../auth/LoginModal";
import { ConfirmLogoutModal } from "../auth/ConfirmLogoutModal";
import { NotificationsModal, SESSION_UPDATES } from "../common/NotificationsModal";
import { ComponentAvatar, useComponentAvatar } from "../profile/ComponentAvatar";
import authService from "../../services/authService";

function Topbar({ onOpenWorkspace }) {
    const { isDark, toggleTheme } = useTheme();
    const [user, setUser] = useState(authService.getCurrentUser());
    const componentAvatarId = useComponentAvatar();
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [canInstallPwa, setCanInstallPwa] = useState(() => Boolean(typeof window !== "undefined" && window.__twinlabInstallPrompt));
    const [updateState, setUpdateState] = useState(() =>
        typeof window !== "undefined" ? (window.twinlabDesktop?.getUpdateStatus?.() || null) : null
    );
    const [showNotifModal, setShowNotifModal] = useState(false);
    const [unreadNotifCount, setUnreadNotifCount] = useState(() => {
        try {
            const saved = localStorage.getItem("twinlab_read_notifications");
            const readIds = saved ? JSON.parse(saved) : [];
            return SESSION_UPDATES.filter(u => !readIds.includes(u.id)).length;
        } catch (e) {
            return SESSION_UPDATES.length;
        }
    });

    useEffect(() => {
        const updateUnread = () => {
            try {
                const saved = localStorage.getItem("twinlab_read_notifications");
                const readIds = saved ? JSON.parse(saved) : [];
                setUnreadNotifCount(SESSION_UPDATES.filter(u => !readIds.includes(u.id)).length);
            } catch (e) {}
        };
        window.addEventListener("twinlab:notifications_updated", updateUnread);
        const onInstallReady = () => setCanInstallPwa(true);
        const onDesktopUpdate = (e) => {
            if (e?.detail) setUpdateState(e.detail);
        };
        window.addEventListener("twinlab:pwa_install_ready", onInstallReady);
        window.addEventListener("twinlab:desktop_update_status", onDesktopUpdate);

        // Also detect new Vercel web deployments in production
        let webTimer = null;
        if (import.meta.env.PROD && typeof document !== "undefined") {
            const initialEntry = document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute("src") || "";
            if (initialEntry) {
                webTimer = setInterval(async () => {
                    try {
                        const res = await fetch("/index.html", { cache: "no-store" });
                        if (!res.ok) return;
                        const html = await res.text();
                        const match = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
                        if (match && match[1] && match[1] !== initialEntry) {
                            setUpdateState((prev) => (prev?.kind === "native" && prev?.status === "ready" ? prev : { status: "ready", kind: "web" }));
                        }
                    } catch {}
                }, 1000 * 60 * 5);
            }
        }

        return () => {
            window.removeEventListener("twinlab:notifications_updated", updateUnread);
            window.removeEventListener("twinlab:pwa_install_ready", onInstallReady);
            window.removeEventListener("twinlab:desktop_update_status", onDesktopUpdate);
            if (webTimer) clearInterval(webTimer);
        };
    }, []);

    useEffect(() => {
        const unsubscribe = authService.subscribe((u) => setUser(u));
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        try {
            if (sessionStorage.getItem("twinlab_open_login_after_logout") === "1") {
                sessionStorage.removeItem("twinlab_open_login_after_logout");
                const timer = setTimeout(() => setShowLoginModal(true), 240);
                return () => clearTimeout(timer);
            }
        } catch {}
    }, []);

    const handleProfileClick = () => {
        setShowProfileMenu(false);
        window.dispatchEvent(new CustomEvent("twinlab:open_profile"));
    };

    const handleLogout = () => {
        setShowProfileMenu(false);
        setShowLogoutConfirm(true);
    };

    return (
        <header className="topbar topbar-split-glass">
            {/* Subtle ECE Circuit Bus Trace connecting Topbar */}
            <svg className="topbar-circuit-trace" viewBox="0 0 1200 62" preserveAspectRatio="none" fill="none" aria-hidden="true">
                <path d="M 180 26 L 460 26 L 480 34 L 720 34 L 740 26 L 960 26" stroke="rgba(56,189,248,0.22)" strokeWidth="1.5" />
                <path d="M 210 38 L 440 38 L 458 44 L 740 44 L 760 38 L 930 38" stroke="rgba(255,138,0,0.18)" strokeWidth="1.2" />
                <circle cx="480" cy="34" r="2.4" fill="#38bdf8" opacity="0.45" />
                <circle cx="720" cy="34" r="2.4" fill="#38bdf8" opacity="0.45" />
            </svg>

            {/* Left Floating Glass Pill: Logo + Name + v4.0 */}
            <div className="brand topbar-glass-pill">
                <TwinLabLogo size={34} />
                <span className="brand-build-tag font-mono">v4.0</span>
            </div>

            {/* Right Floating Glass Pill: Controls */}
            <div className="topbar-actions topbar-glass-pill">
                {/* Platform Themes Custom Professional Dropdown */}
                <ThemeSelector />

                {/* Restart to Update Pill (Electron Native OR Web Deploy) */}
                {updateState?.status === "downloading" && (
                    <span className="topbar-update-pill downloading" title="Downloading update in background...">
                        <i className="ri-loader-4-line topbar-spin-icon" />
                        <span>Updating {updateState.percent || 0}%</span>
                    </span>
                )}
                {updateState?.status === "ready" && (
                    <motion.button
                        type="button"
                        className="topbar-update-pill ready"
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                            if (updateState.kind === "native" && window.twinlabDesktop?.restartToUpdate) {
                                window.twinlabDesktop.restartToUpdate();
                            } else {
                                window.location.reload();
                            }
                        }}
                        title={updateState.version ? `Restart to apply TwinLab X v${updateState.version}` : "Restart to apply new update"}
                    >
                        <i className="ri-restart-line" />
                        <span>Restart to Update</span>
                    </motion.button>
                )}

                {/* Download / Install Desktop App Page */}
                {!window?.twinlabDesktop?.isDesktopApp && (
                    <motion.button
                        className="action-btn topbar-download-btn"
                        onClick={() => window.dispatchEvent(new CustomEvent("twinlab:open_download"))}
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.96 }}
                        title="Download Desktop App (.exe / PWA)"
                        type="button"
                        style={{ color: canInstallPwa ? "#38bdf8" : undefined }}
                    >
                        <i className="ri-install-line"></i>
                        <span className="topbar-download-label">Download</span>
                    </motion.button>
                )}

                {/* Theme Toggle (Quick Sun/Moon) */}
                <motion.button 
                    className="action-btn theme-toggle-btn" 
                    onClick={toggleTheme}
                    whileHover={{ scale: 1.06 }} 
                    whileTap={{ scale: 0.94 }}
                    title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    type="button"
                >
                    <i className={isDark ? "ri-sun-line" : "ri-moon-line"}></i>
                </motion.button>

                {/* Mobile Settings Button (shown on <=768px) */}
                <motion.button
                    className="action-btn mobile-settings-btn"
                    onClick={() => window.dispatchEvent(new CustomEvent("twinlab:open_settings"))}
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.94 }}
                    title="Settings"
                    aria-label="Settings"
                    type="button"
                >
                    <i className="ri-settings-4-line"></i>
                </motion.button>

                {/* Notifications & System Updates Drawer */}
                <div className="topbar-notif-container">
                    <motion.button 
                        className="action-btn notif-btn" 
                        onClick={() => setShowNotifModal(prev => !prev)}
                        whileHover={{ scale: 1.06 }} 
                        whileTap={{ scale: 0.94 }}
                        title="Recent Updates & System Changelog"
                        type="button"
                    >
                        <i className="ri-notification-3-line"></i>
                        {unreadNotifCount > 0 && (
                            <span className="notif-badge-dot font-mono" title={`${unreadNotifCount} unread system updates`}>
                                {unreadNotifCount}
                            </span>
                        )}
                    </motion.button>

                    <NotificationsModal 
                        isOpen={showNotifModal} 
                        onClose={() => setShowNotifModal(false)} 
                        onUnreadChange={setUnreadNotifCount}
                    />
                </div>

                {onOpenWorkspace && (
                    <motion.button 
                        className="launch-btn" 
                        onClick={onOpenWorkspace}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                    >
                        <i className="ri-play-circle-line"></i>
                        <span>Workspace</span>
                        <span className="hotkey-hint font-mono">⌘L</span>
                    </motion.button>
                )}

                {/* User Profile / Login Button */}
                <div className="topbar-profile-container">
                    <motion.button 
                        className={`profile-btn ${!user.isGuest ? "logged-in" : ""}`} 
                        title={user.isGuest ? "Sign In / Guest Mode" : `Profile & Account (${user.name})`}
                        onClick={handleProfileClick}
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.94 }}
                        type="button"
                    >
                        {componentAvatarId ? (
                            <ComponentAvatar avatarId={componentAvatarId} size={34} />
                        ) : !user.isGuest ? (
                            <span className="profile-btn-initial">
                                {(user.name || user.email || "U").trim().charAt(0).toUpperCase()}
                            </span>
                        ) : (
                            <i className="ri-user-smile-line"></i>
                        )}
                        {!user.isGuest && (
                            <span className="profile-cloud-badge" title="Cloud Sync Active">☁️</span>
                        )}
                    </motion.button>

                    {/* Profile Dropdown Drawer for Logged In User */}
                    <AnimatePresence>
                        {showProfileMenu && !user.isGuest && (
                            <motion.div 
                                className="profile-popover-menu"
                                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 6, scale: 0.95 }}
                                transition={{ duration: 0.16 }}
                            >
                                <div className="popover-user-info">
                                    <div className="user-avatar-badge">
                                        <i className="ri-user-star-line" />
                                    </div>
                                    <div className="user-meta-text">
                                        <span className="user-name">{user.name}</span>
                                        <span className="user-email">{user.email}</span>
                                    </div>
                                </div>
                                <div className="popover-plan-badge">
                                    <i className="ri-shield-check-line" />
                                    <span>{user.plan || "TwinLab Cloud Pro"}</span>
                                </div>
                                <div className="popover-actions">
                                    <button 
                                        type="button"
                                        className="popover-action-item"
                                        onClick={() => { setShowLoginModal(true); setShowProfileMenu(false); }}
                                    >
                                        <i className="ri-switch-line" />
                                        <span>Switch Account</span>
                                    </button>
                                    <button 
                                        type="button"
                                        className="popover-action-item logout"
                                        onClick={handleLogout}
                                    >
                                        <i className="ri-logout-box-r-line" />
                                        <span>Log Out (Guest Mode)</span>
                                    </button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Login / Sign Up / Guest Modal */}
            <LoginModal 
                isOpen={showLoginModal} 
                onClose={() => setShowLoginModal(false)}
                onLoginSuccess={(u) => setUser(u)}
            />

            {/* Confirm Log Out Popup */}
            <ConfirmLogoutModal
                isOpen={showLogoutConfirm}
                onClose={() => setShowLogoutConfirm(false)}
            />
        </header>
    );
}

export default Topbar;
