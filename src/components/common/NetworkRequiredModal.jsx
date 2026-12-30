import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useOnlineStatus } from "../../utils/networkStatus";
import "./NetworkRequiredModal.css";

export default function NetworkRequiredModal() {
    const isOnline = useOnlineStatus();
    const [payload, setPayload] = useState(null);
    const [checking, setChecking] = useState(false);

    useEffect(() => {
        const onRequest = (e) => {
            const detail = e?.detail || {};
            setPayload({
                feature: detail.feature || "This feature",
                description: detail.description || "",
                onRetry: typeof detail.onRetry === "function" ? detail.onRetry : null
            });
        };
        window.addEventListener("twinlab:network_required", onRequest);
        return () => window.removeEventListener("twinlab:network_required", onRequest);
    }, []);

    useEffect(() => {
        if (!payload) return;
        const onKey = (e) => {
            if (e.key === "Escape") setPayload(null);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [payload]);

    const handleRetry = async () => {
        setChecking(true);
        try {
            if (navigator.onLine) {
                const retryFn = payload?.onRetry;
                setPayload(null);
                if (retryFn) retryFn();
                return;
            }
            await new Promise((r) => setTimeout(r, 380));
        } finally {
            setChecking(false);
        }
    };

    return (
        <AnimatePresence>
            {payload && (
                <motion.div
                    className="net-req-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    onClick={() => setPayload(null)}
                >
                    <motion.div
                        className={`net-req-card ${isOnline ? "is-restored" : ""}`}
                        initial={{ opacity: 0, scale: 0.92, y: 14 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: 10 }}
                        transition={{ type: "spring", stiffness: 360, damping: 28 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="net-req-glow" />

                        <div className="net-req-icon-wrap">
                            <span className="net-req-pulse" />
                            <i className={isOnline ? "ri-wifi-line" : "ri-wifi-off-line"} />
                        </div>

                        <div className="net-req-eyebrow">
                            <span className="net-req-dot" />
                            <span>{isOnline ? "Connection Restored" : "No Internet Connection"}</span>
                        </div>

                        <h3 className="net-req-title">
                            {isOnline ? "Back Online!" : "Internet Connection Needed"}
                        </h3>

                        <p className="net-req-desc">
                            {isOnline ? (
                                <>
                                    Your connection is back. You can now continue using{" "}
                                    <strong>{payload.feature}</strong>.
                                </>
                            ) : (
                                payload.description || (
                                    <>
                                        <strong>{payload.feature}</strong> requires an active internet connection. Please connect to Wi-Fi or mobile data and try again.
                                    </>
                                )
                            )}
                        </p>

                        {!isOnline && (
                            <div className="net-req-offline-tip">
                                <i className="ri-cpu-line" />
                                <span>
                                    Offline Studio is still active — circuit wiring, SPICE simulation, 3D Arena, Code Studio, and local <code>.twin</code> files work without internet.
                                </span>
                            </div>
                        )}

                        <div className="net-req-actions">
                            <button
                                type="button"
                                className="net-req-btn secondary"
                                onClick={() => setPayload(null)}
                            >
                                Dismiss
                            </button>
                            <button
                                type="button"
                                className="net-req-btn primary"
                                onClick={handleRetry}
                                disabled={checking}
                            >
                                <i className={checking ? "ri-loader-4-line topbar-spin-icon" : isOnline ? "ri-arrow-right-line" : "ri-refresh-line"} />
                                <span>{checking ? "Checking..." : isOnline ? "Continue" : "Retry Connection"}</span>
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
