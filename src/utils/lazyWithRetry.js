import { lazy } from "react";

const RELOAD_STORAGE_KEY = "twinlab_chunk_reload_ts";

/**
 * Wraps React.lazy() so if a stale hashed JS chunk fails to fetch after a new
 * Vercel deployment, the page automatically reloads once to pick up the fresh
 * index.html and chunk manifest instead of crashing.
 */
export function lazyWithRetry(importFn) {
    return lazy(async () => {
        try {
            return await importFn();
        } catch (err) {
            const msg = String(err?.message || err || "");
            const isChunkError =
                msg.includes("Failed to fetch dynamically imported module") ||
                msg.includes("Importing a module script failed") ||
                msg.includes("Loading chunk") ||
                msg.includes("Loading CSS chunk") ||
                msg.includes("Unable to preload CSS");

            if (isChunkError && typeof window !== "undefined") {
                try {
                    const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || 0);
                    if (Date.now() - lastReload > 10000) {
                        sessionStorage.setItem(RELOAD_STORAGE_KEY, String(Date.now()));
                        window.location.reload();
                        return new Promise(() => {});
                    }
                } catch {}
            }
            throw err;
        }
    });
}
