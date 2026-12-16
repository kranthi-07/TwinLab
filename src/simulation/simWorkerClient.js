/**
 * Web Worker client for offloading solveCircuit() off the UI main thread.
 */
let workerInstance = null;
let reqSeq = 0;
const pending = new Map();

function getWorker() {
    if (typeof Worker === "undefined") return null;
    if (!workerInstance) {
        try {
            workerInstance = new Worker(new URL("./simWorker.js", import.meta.url), { type: "module" });
            workerInstance.onmessage = (e) => {
                const { id, ok, result, error } = e.data || {};
                const entry = pending.get(id);
                if (!entry) return;
                pending.delete(id);
                if (ok) entry.resolve(result);
                else entry.reject(new Error(error || "Worker solve failed"));
            };
        } catch {
            return null;
        }
    }
    return workerInstance;
}

export function solveCircuitInWorker(payload) {
    const w = getWorker();
    if (!w) return Promise.resolve(null);
    const id = ++reqSeq;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        w.postMessage({ id, payload });
    });
}
