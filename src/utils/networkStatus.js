import { useState, useEffect } from "react";

let assumedOnline = typeof navigator !== "undefined" ? navigator.onLine !== false : true;
const listeners = new Set();

function notifyListeners() {
    listeners.forEach((fn) => {
        try {
            fn(assumedOnline);
        } catch {}
    });
}

export function isAppOnline() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        assumedOnline = false;
    }
    return assumedOnline;
}

export function reportNetworkFailure() {
    if (assumedOnline) {
        assumedOnline = false;
        notifyListeners();
    }
}

export function reportNetworkSuccess() {
    if (!assumedOnline && (typeof navigator === "undefined" || navigator.onLine !== false)) {
        assumedOnline = true;
        notifyListeners();
    }
}

export async function probeOnlineStatus() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        reportNetworkFailure();
        return false;
    }
    if (typeof window === "undefined") return true;
    // Only probe HTTP when served from http/https (not file://)
    if (!window.location.protocol.startsWith("http")) {
        return isAppOnline();
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    try {
        const res = await fetch(`/favicon.svg?netcheck=${Date.now()}`, {
            method: "HEAD",
            cache: "no-store",
            signal: controller.signal
        });
        if (res.ok || res.status < 500) {
            reportNetworkSuccess();
            return true;
        }
        reportNetworkFailure();
        return false;
    } catch {
        reportNetworkFailure();
        return false;
    } finally {
        clearTimeout(timer);
    }
}

export function useOnlineStatus() {
    const [online, setOnline] = useState(() => isAppOnline());

    useEffect(() => {
        const sync = (val) => setOnline(Boolean(val));
        listeners.add(sync);

        const handleOnline = () => {
            assumedOnline = true;
            notifyListeners();
            probeOnlineStatus();
        };
        const handleOffline = () => {
            assumedOnline = false;
            notifyListeners();
        };

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        return () => {
            listeners.delete(sync);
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
