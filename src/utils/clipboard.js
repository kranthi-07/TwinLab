/**
 * Resilient cross-browser clipboard utility with fallback
 * Supports modern Clipboard API with graceful fallback to execCommand('copy')
 */
export async function copyTextToClipboard(text) {
    if (typeof text !== "string") {
        text = String(text ?? "");
    }
    if (!text) return false;

    // 1. Try modern async Clipboard API
    if (navigator?.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (err) {
            console.warn("[TwinLab Clipboard] navigator.clipboard.writeText blocked or failed, attempting fallback...", err);
        }
    }

    // 2. Fallback to hidden textarea with execCommand('copy')
    try {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        textArea.style.top = "-9999px";
        textArea.style.opacity = "0";
        textArea.setAttribute("readonly", "");
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        // On iOS devices, range selection is needed
        if (navigator.userAgent.match(/ipad|ipod|iphone/i)) {
            const range = document.createRange();
            range.selectNodeContents(textArea);
            const sel = window.getSelection();
            if (sel) {
                sel.removeAllRanges();
                sel.addRange(range);
            }
            textArea.setSelectionRange(0, 999999);
        }

        const success = document.execCommand("copy");
        document.body.removeChild(textArea);
        return Boolean(success);
    } catch (err) {
        console.error("[TwinLab Clipboard] Fallback copy failed:", err);
        return false;
    }
}
