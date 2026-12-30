import { useState, useEffect } from "react";

export function isAppOnline() {
    if (typeof navigator === "undefined") return true;
    return navigator.onLine !== false;
}

export function useOnlineStatus() {
    const [online, setOnline] = useState(() => isAppOnline());

    useEffect(() => {
        const handleOnline = () => setOnline(true);
        const handleOffline = () => setOnline(false);
        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);

    return online;
}

export function showOfflineModal({ feature = "This feature", description = "", onRetry = null } = {}) {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
        new CustomEvent("twinlab:network_required", {
            detail: { feature, description, onRetry }
        })
    );
}

export function requireOnline(feature = "This feature", description = "", onRetry = null) {
    if (isAppOnline()) return true;
    showOfflineModal({ feature, description, onRetry });
    return false;
}
