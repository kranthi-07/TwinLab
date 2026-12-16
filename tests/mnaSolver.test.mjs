import test from "node:test";
import assert from "node:assert/strict";
import { solveMnaDc, runMnaTransient } from "../src/simulation/mnaSolver.js";

test("solveMnaDc computes exact resistive voltage divider", () => {
    const res = solveMnaDc({
        groundNode: "gnd",
        voltageSources: [{ id: "v1", posNode: "vin", gndNode: "gnd", voltage: 10 }],
        resistors: [
            { node1: "vin", node2: "vout", resistance: 1000 },
            { node1: "vout", node2: "gnd", resistance: 1000 }
        ]
    });
    assert.ok(Math.abs(res.nodeVoltages.vout - 5.0) < 1e-3, `Expected 5V, got ${res.nodeVoltages.vout}`);
});

test("solveMnaDc models 1N4007 forward drop and reverse blocking", () => {
    const fwd = solveMnaDc({
        groundNode: "gnd",
        voltageSources: [{ id: "v1", posNode: "vin", gndNode: "gnd", voltage: 5 }],
        diodes: [{ anode: "vin", cathode: "vout", vf: 0.7, rOn: 1 }],
        resistors: [{ node1: "vout", node2: "gnd", resistance: 1000 }]
    });
    assert.ok(fwd.nodeVoltages.vout > 4.2 && fwd.nodeVoltages.vout < 4.4, `Expected ~4.3V, got ${fwd.nodeVoltages.vout}`);

    const rev = solveMnaDc({
        groundNode: "gnd",
        voltageSources: [{ id: "v1", posNode: "vin", gndNode: "gnd", voltage: -5 }],
        diodes: [{ anode: "vin", cathode: "vout", vf: 0.7, rOn: 1 }],
        resistors: [{ node1: "vout", node2: "gnd", resistance: 1000 }]
    });
    assert.ok(Math.abs(rev.nodeVoltages.vout) < 1e-3, `Expected ~0V reverse-blocked, got ${rev.nodeVoltages.vout}`);
});

test("runMnaTransient produces exponential RC charging curve", () => {
    // R = 1000 Ohm, C = 10 uF => tau = 10ms; at t = 10ms, Vc ~= 5 * (1 - e^-1) ~= 3.16V
    const { waveforms } = runMnaTransient({
        groundNode: "gnd",
        voltageSources: [{ id: "v1", posNode: "vin", gndNode: "gnd", voltage: 5 }],
        resistors: [{ node1: "vin", node2: "vc", resistance: 1000 }],
        capacitors: [{ node1: "vc", node2: "gnd", capacitance: 10e-6 }],
        steps: 25,
        dt: 0.001,
        probeNodes: ["vc"]
    });
    const pts = waveforms.vc;
    assert.equal(pts.length, 25);
    assert.ok(pts[0].v < 1.0, "Initial voltage should start low");
    assert.ok(pts[10].v > 2.8 && pts[10].v < 3.6, `At 10ms expected ~3.16V, got ${pts[10].v}`);
    assert.ok(pts[24].v > pts[10].v, "Capacitor should continue charging");
});
