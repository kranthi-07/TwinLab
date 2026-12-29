import { useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import authService from "../../services/authService";

export function ConfirmLogoutModal({ isOpen, onClose }) {
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleConfirmLogout = async () => {
        if (isLoggingOut) return;
        setIsLoggingOut(true);
        try {
            sessionStorage.setItem("twinlab_open_login_after_logout", "1");
        } catch {}
        try {
            localStorage.setItem("twinlab_active_view", "home");
        } catch {}
        try {
            await authService.logout();
        } catch {}
        setTimeout(() => {
            window.location.assign("/dashboard");
        }, 550);
    };

    const modal = (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={() => {
                        if (!isLoggingOut && onClose) onClose();
                    }}
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 200000,
                        background: "rgba(2, 6, 23, 0.84)",
                        backdropFilter: "blur(12px)",
                        WebkitBackdropFilter: "blur(12px)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 20
                    }}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: 16 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: "100%",
                            maxWidth: 400,
                            borderRadius: 18,
                            background: "linear-gradient(160deg, rgba(15, 23, 42, 0.98), rgba(10, 15, 28, 0.98))",
                            border: "1px solid rgba(248, 113, 113, 0.28)",
                            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.65)",
                            padding: "26px 24px",
                            color: "#f8fafc",
                            textAlign: "center"
                        }}
                    >
                        <AnimatePresence mode="wait">
                            {isLoggingOut ? (
                                <motion.div
                                    key="logout-loading"
                                    initial={{ opacity: 0, scale: 0.94 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, padding: "12px 0" }}
                                >
                                    <motion.div
                                        animate={{ rotate: 360 }}
                                        transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                                        style={{
                                            width: 48,
                                            height: 48,
                                            borderRadius: "50%",
                                            border: "3px solid rgba(56, 189, 248, 0.2)",
                                            borderTopColor: "#38bdf8",
                                            borderRightColor: "#f43f5e"
                                        }}
                                    />
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#f8fafc" }}>
                                            Signing Out...
                                        </h3>
                                        <p style={{ margin: "6px 0 0", fontSize: 13, color: "#94a3b8" }}>
                                            Refreshing workspace and opening Sign In
                                        </p>
                                    </div>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="logout-confirm"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.16 }}
                                    style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}
                                >
                                    <div
                                        style={{
                                            width: 52,
                                            height: 52,
                                            borderRadius: 14,
                                            background: "rgba(244, 63, 94, 0.14)",
                                            border: "1px solid rgba(244, 63, 94, 0.35)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            fontSize: 24,
                                            color: "#fb7185"
                                        }}
                                    >
                                        <i className="ri-logout-box-r-line" />
                                    </div>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#f8fafc" }}>
                                            Confirm Log Out
                                        </h3>
                                        <p style={{ margin: "8px 0 0", fontSize: 13, color: "#94a3b8", lineHeight: 1.5 }}>
                                            Are you sure you want to log out? The page will refresh and open the Sign In window.
                                        </p>
                                    </div>
                                    <div style={{ display: "flex", gap: 10, width: "100%", marginTop: 6 }}>
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            style={{
                                                flex: 1,
                                                padding: "10px 14px",
                                                borderRadius: 10,
                                                border: "1px solid rgba(148, 163, 184, 0.25)",
                                                background: "rgba(30, 41, 59, 0.75)",
                                                color: "#e2e8f0",
                                                fontSize: 13,
                                                fontWeight: 700,
                                                cursor: "pointer"
                                            }}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleConfirmLogout}
                                            style={{
                                                flex: 1,
                                                padding: "10px 14px",
                                                borderRadius: 10,
                                                border: "1px solid rgba(244, 63, 94, 0.5)",
                                                background: "linear-gradient(135deg, #f43f5e, #e11d48)",
                                                color: "#ffffff",
                                                fontSize: 13,
                                                fontWeight: 700,
                                                cursor: "pointer",
                                                boxShadow: "0 8px 20px rgba(244, 63, 94, 0.35)"
                                            }}
                                        >
                                            Log Out
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );

    return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}

export default ConfirmLogoutModal;
