import { lazy } from "react";
import { showOfflineModal } from "./networkStatus";

const RELOAD_STORAGE_KEY = "twinlab_chunk_reload_ts";

/**
 * Wraps React.lazy() so if a stale hashed JS/CSS chunk fails to fetch after a new
 * deployment, it retries once, then reloads cleanly if online, or surfaces the
 * offline modal if disconnected.
 */
export function lazyWithRetry(importFn) {
    return lazy(async () => {
        try {
            return await importFn();
        } catch (firstErr) {
            const msg = String(firstErr?.message || firstErr || "");
            const isChunkError =
                msg.includes("Failed to fetch dynamically imported module") ||
                msg.includes("Importing a module script failed") ||
                msg.includes("Loading chunk") ||
                msg.includes("Loading CSS chunk") ||
                msg.includes("Unable to preload CSS");

            if (!isChunkError) throw firstErr;

            // Quick single retry for transient network hiccups
            try {
                await new Promise((r) => setTimeout(r, 250));
                return await importFn();
            } catch (err) {
                if (typeof window !== "undefined") {
                    if (typeof navigator !== "undefined" && navigator.onLine === false) {
                        showOfflineModal({
                            feature: "Page Module",
                            description: "This section hasn't been cached for offline use yet. Connect to the internet once to load it."
                        });
                        throw new Error("OFFLINE_CHUNK_UNAVAILABLE: Connect to the internet once to load this section.");
                    }
                    try {
                        const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || 0);
                        if (Date.now() - lastReload > 3000) {
                            sessionStorage.setItem(RELOAD_STORAGE_KEY, String(Date.now()));
                            window.location.reload();
                            return new Promise(() => {});
                        }
                    } catch {}
                }
                throw err;
            }
        }
    });
}
