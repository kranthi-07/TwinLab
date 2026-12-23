function canVibrate() {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
    try {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return false;
    } catch {}
    return true;
}

export function hapticLight() {
    if (!canVibrate()) return;
    try { navigator.vibrate(10); } catch {}
}

export function hapticMedium() {
    if (!canVibrate()) return;
    try { navigator.vibrate(18); } catch {}
}

export function hapticSuccess() {
    if (!canVibrate()) return;
    try { navigator.vibrate([12, 28, 18]); } catch {}
}

export function hapticError() {
    if (!canVibrate()) return;
    try { navigator.vibrate([24, 30, 24]); } catch {}
}

const INTERACTIVE_SELECTOR = [
    "button",
    "a[href]",
    "[role='button']",
    "input[type='range']",
    ".nav-item",
    ".component-library-card",
    ".sc-card",
    ".sc-action-icon-btn",
    ".arena-btn",
    ".mode-btn",
    ".layout-btn",
    ".pinout-pin-btn"
].join(",");

export function installGlobalHaptics() {
    if (typeof document === "undefined") return () => {};
    let lastPulse = 0;

    const onPointerDown = (e) => {
        // Trigger haptics on touch/pen or coarse pointer mobile interactions
        if (e.pointerType === "mouse") return;
        const target = e.target?.closest?.(INTERACTIVE_SELECTOR);
        if (!target || target.disabled) return;
        const now = Date.now();
        if (now - lastPulse < 45) return;
        lastPulse = now;
        hapticLight();
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown);
}
