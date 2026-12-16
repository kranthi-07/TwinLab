import { solveCircuit } from "./circuitSolver";

self.onmessage = (e) => {
    const { id, payload } = e.data || {};
    try {
        const result = solveCircuit(payload);
        self.postMessage({ id, ok: true, result });
    } catch (err) {
        self.postMessage({ id, ok: false, error: err?.message || "Worker solve error" });
    }
};
