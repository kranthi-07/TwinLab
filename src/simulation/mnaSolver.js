/**
 * TwinLab v4.0 Modified Nodal Analysis (MNA) DC & Transient Circuit Solver
 * Solves linear resistive networks, voltage sources, diodes (piecewise-linear),
 * RC/RL transient steps (Backward Euler companion models), and op-amp/555 subcircuits.
 */

function solveLinearSystem(A, b) {
    const n = b.length;
    if (n === 0) return [];
    const M = A.map((row, i) => [...row, b[i]]);

    for (let col = 0; col < n; col++) {
        let maxRow = col;
        let maxVal = Math.abs(M[col][col]);
        for (let r = col + 1; r < n; r++) {
            const v = Math.abs(M[r][col]);
            if (v > maxVal) {
                maxVal = v;
                maxRow = r;
            }
        }
        if (maxVal < 1e-12) continue;
        if (maxRow !== col) {
            const tmp = M[col];
            M[col] = M[maxRow];
            M[maxRow] = tmp;
        }

        const pivot = M[col][col];
        for (let r = col + 1; r < n; r++) {
            const factor = M[r][col] / pivot;
            if (Math.abs(factor) < 1e-15) continue;
            for (let c = col; c <= n; c++) {
                M[r][c] -= factor * M[col][c];
            }
        }
    }

    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
        let sum = M[i][n];
        for (let j = i + 1; j < n; j++) {
            sum -= M[i][j] * x[j];
        }
        x[i] = Math.abs(M[i][i]) > 1e-12 ? sum / M[i][i] : 0;
    }
    return x;
}

/**
 * Solves an electrical netlist using Modified Nodal Analysis (MNA).
 * @param {Object} params
 * @param {string} params.groundNode - Reference 0V node id
 * @param {Array<{node1:string, node2:string, resistance:number}>} params.resistors
 * @param {Array<{posNode:string, gndNode:string, voltage:number, id?:string}>} params.voltageSources
 * @param {Array<{anode:string, cathode:string, vf?:number, rOn?:number}>} [params.diodes]
 * @param {Array<{node1:string, node2:string, capacitance:number, prevVoltage?:number}>} [params.capacitors]
 * @param {Array<{node1:string, node2:string, inductance:number, prevCurrent?:number}>} [params.inductors]
 * @param {number} [params.dt] - Transient timestep in seconds (default 0.001s)
 */
export function solveMnaDc({
    groundNode,
    resistors = [],
    voltageSources = [],
    diodes = [],
    capacitors = [],
    inductors = [],
    dt = 0.001
}) {
    const nodeSet = new Set();
    const addNode = (n) => {
        if (n && n !== groundNode) nodeSet.add(n);
    };

    resistors.forEach(r => { addNode(r.node1); addNode(r.node2); });
    voltageSources.forEach(v => { addNode(v.posNode); addNode(v.gndNode); });
    diodes.forEach(d => { addNode(d.anode); addNode(d.cathode); });
    capacitors.forEach(c => { addNode(c.node1); addNode(c.node2); });
    inductors.forEach(l => { addNode(l.node1); addNode(l.node2); });

    const nodes = Array.from(nodeSet);
    const nodeIdx = new Map(nodes.map((n, i) => [n, i]));
    const N = nodes.length;
    const M = voltageSources.length;
    const dim = N + M;

    if (dim === 0) {
        return { nodeVoltages: { [groundNode]: 0 }, sourceCurrents: {} };
    }

    // Iterative piecewise-linear diode solver (up to 6 iterations for diodes, 1 pass if no diodes)
    const diodeConducting = new Array(diodes.length).fill(true);
    const maxIter = diodes.length > 0 ? 6 : 1;
    let solution = new Array(dim).fill(0);

    for (let iter = 0; iter < maxIter; iter++) {
        const A = Array.from({ length: dim }, () => new Array(dim).fill(0));
        const b = new Array(dim).fill(0);

        const stampG = (n1, n2, g) => {
            const i1 = nodeIdx.get(n1);
            const i2 = nodeIdx.get(n2);
            if (i1 !== undefined) A[i1][i1] += g;
            if (i2 !== undefined) A[i2][i2] += g;
            if (i1 !== undefined && i2 !== undefined) {
                A[i1][i2] -= g;
                A[i2][i1] -= g;
            }
        };

        const stampI = (nPos, nNeg, current) => {
            const ip = nodeIdx.get(nPos);
            const ineg = nodeIdx.get(nNeg);
            if (ip !== undefined) b[ip] += current;
            if (ineg !== undefined) b[ineg] -= current;
        };

        // Tiny Gmin to ground for numerical stability on floating subcircuits
        for (let i = 0; i < N; i++) {
            A[i][i] += 1e-9;
        }

        // Resistors
        for (const r of resistors) {
            const res = Math.max(1e-4, Number(r.resistance) || 1e-4);
            stampG(r.node1, r.node2, 1 / res);
        }

        // Capacitors (Backward Euler companion: G_eq = C/dt, I_eq = G_eq * V_prev)
        for (const cap of capacitors) {
            const C = Math.max(1e-12, Number(cap.capacitance) || 100e-9);
            const gEq = C / Math.max(1e-6, dt);
            const vPrev = Number(cap.prevVoltage) || 0;
            stampG(cap.node1, cap.node2, gEq);
            stampI(cap.node1, cap.node2, gEq * vPrev);
        }

        // Inductors (Backward Euler companion: G_eq = dt/L, I_eq = I_prev)
        for (const ind of inductors) {
            const L = Math.max(1e-9, Number(ind.inductance) || 1e-3);
            const gEq = Math.max(1e-6, dt) / L;
            const iPrev = Number(ind.prevCurrent) || 0;
            stampG(ind.node1, ind.node2, gEq);
            stampI(ind.node2, ind.node1, iPrev);
        }

        // Piecewise-linear Diodes (Vf = 0.7V, Ron = 1.0 Ohm when forward biased; 1e8 Ohm when reverse)
        diodes.forEach((d, idx) => {
            const vf = d.vf != null ? d.vf : 0.7;
            if (diodeConducting[idx]) {
                const gOn = 1 / (d.rOn || 1.0);
                stampG(d.anode, d.cathode, gOn);
                stampI(d.anode, d.cathode, gOn * vf);
            } else {
                stampG(d.anode, d.cathode, 1e-8);
            }
        });

        // Voltage Sources
        voltageSources.forEach((vs, k) => {
            const row = N + k;
            const ip = nodeIdx.get(vs.posNode);
            const ineg = nodeIdx.get(vs.gndNode);
            if (ip !== undefined) {
                A[ip][row] += 1;
                A[row][ip] += 1;
            }
            if (ineg !== undefined) {
                A[ineg][row] -= 1;
                A[row][ineg] -= 1;
            }
            b[row] = Number(vs.voltage) || 0;
        });

        solution = solveLinearSystem(A, b);

        // Update diode states for next iteration
        if (diodes.length > 0) {
            let changed = false;
            diodes.forEach((d, idx) => {
                const va = d.anode === groundNode ? 0 : (solution[nodeIdx.get(d.anode)] || 0);
                const vc = d.cathode === groundNode ? 0 : (solution[nodeIdx.get(d.cathode)] || 0);
                const vf = d.vf != null ? d.vf : 0.7;
                const shouldConduct = (va - vc) >= vf - 1e-4;
                if (shouldConduct !== diodeConducting[idx]) {
                    diodeConducting[idx] = shouldConduct;
                    changed = true;
                }
            });
            if (!changed) break;
        }
    }

    const nodeVoltages = { [groundNode]: 0 };
    nodes.forEach((n, i) => {
        nodeVoltages[n] = +(solution[i] || 0).toFixed(4);
    });

    const sourceCurrents = {};
    voltageSources.forEach((vs, k) => {
        if (vs.id) {
            sourceCurrents[vs.id] = +(-(solution[N + k] || 0)).toFixed(5);
        }
    });

    return { nodeVoltages, sourceCurrents };
}

/**
 * Runs a multi-step transient MNA simulation (e.g. for RC charging, 555 timer, or AC rectifier waveforms).
 */
export function runMnaTransient({
    groundNode,
    resistors = [],
    voltageSources = [],
    diodes = [],
    capacitors = [],
    inductors = [],
    steps = 40,
    dt = 0.001,
    probeNodes = []
}) {
    const capState = capacitors.map(c => ({ ...c, prevVoltage: Number(c.prevVoltage) || 0 }));
    const indState = inductors.map(l => ({ ...l, prevCurrent: Number(l.prevCurrent) || 0 }));
    const waveforms = {};
    probeNodes.forEach(n => { waveforms[n] = []; });

    for (let s = 0; s < steps; s++) {
        const t = s * dt;
        const stepSources = voltageSources.map(vs => ({
            ...vs,
            voltage: typeof vs.waveformFn === "function" ? vs.waveformFn(t, s) : vs.voltage
        }));

        const { nodeVoltages } = solveMnaDc({
            groundNode,
            resistors,
            voltageSources: stepSources,
            diodes,
            capacitors: capState,
            inductors: indState,
            dt
        });

        capState.forEach(c => {
            const v1 = nodeVoltages[c.node1] || 0;
            const v2 = nodeVoltages[c.node2] || 0;
            c.prevVoltage = v1 - v2;
        });

        indState.forEach(l => {
            const v1 = nodeVoltages[l.node1] || 0;
            const v2 = nodeVoltages[l.node2] || 0;
            const L = Math.max(1e-9, Number(l.inductance) || 1e-3);
            l.prevCurrent = (l.prevCurrent || 0) + ((v1 - v2) * dt) / L;
        });

        probeNodes.forEach(n => {
            waveforms[n].push({ t: +(t * 1000).toFixed(2), v: nodeVoltages[n] || 0 });
        });
    }

    return { waveforms };
}
