import test from "node:test";
import assert from "node:assert/strict";

// Minimal browser storage shim for Node test environment
if (!globalThis.localStorage) {
    const store = new Map();
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear()
    };
}

const { solveCircuit } = await import("../src/simulation/circuitSolver.js");
const { McuExecutionSession } = await import("../src/simulation/mcuRuntime.js");

test("solveCircuit lights LED forward-biased with 220Ω resistor on 9V battery", () => {
    const components = [
        { id: "bat1", type: "battery-9v", x: 100, y: 200, voltage: 9 },
        { id: "res1", type: "resistor", x: 200, y: 100, resistance: 220 },
        { id: "led1", type: "led", x: 300, y: 100, color: "#ef4444" }
    ];
    // battery-9v terminals: (-) at (x+24, y-14) = (124, 186), (+) at (x+72, y-14) = (172, 186)
    // resistor terminals: (x, y) and (x+64, y)
    // led terminals: anode (x, y), cathode (x+16, y)
    const wires = [
        { id: "w1", points: [{ x: 172, y: 186 }, { x: 200, y: 100 }] },
        { id: "w2", points: [{ x: 264, y: 100 }, { x: 300, y: 100 }] },
        { id: "w3", points: [{ x: 316, y: 100 }, { x: 124, y: 186 }] }
    ];

    const res = solveCircuit({ components, wires, isSimulating: true, mcuStates: {} });
    const led = res.ledStates.led1;
    assert.ok(led, "LED state should exist");
    assert.equal(led.isOn, true);
    assert.equal(led.isOverloaded, false);
});

test("solveCircuit flags overload burnout + warning log on direct 2V battery -> LED", () => {
    const components = [
        { id: "bat1", type: "battery-9v", x: 100, y: 200, voltage: 2 },
        { id: "led1", type: "led", x: 200, y: 100, color: "#ef4444" }
    ];
    const wires = [
        { id: "w1", points: [{ x: 172, y: 186 }, { x: 200, y: 100 }] },
        { id: "w2", points: [{ x: 216, y: 100 }, { x: 124, y: 186 }] }
    ];

    const res = solveCircuit({ components, wires, isSimulating: true, mcuStates: {} });
    assert.equal(res.ledStates.led1.status, "burned");
    assert.ok(
        res.logs.some((l) => l.type === "warn" && l.text.includes("OVERLOAD BURNOUT")),
        "Overload burnout warning should be emitted to simulation logs"
    );
});

test("solveCircuit flags reverse-biased LED", () => {
    const components = [
        { id: "bat1", type: "battery-9v", x: 100, y: 200, voltage: 9 },
        { id: "led1", type: "led", x: 200, y: 100, color: "#ef4444" }
    ];
    // (+) to cathode, (-) to anode
    const wires = [
        { id: "w1", points: [{ x: 172, y: 186 }, { x: 216, y: 100 }] },
        { id: "w2", points: [{ x: 200, y: 100 }, { x: 124, y: 186 }] }
    ];

    const res = solveCircuit({ components, wires, isSimulating: true, mcuStates: {} });
    assert.equal(res.ledStates.led1.status, "reverse_biased");
    assert.ok(res.logs.some((l) => l.type === "warn" && l.text.includes("REVERSE POLARITY")));
});

test("McuExecutionSession runs Arduino C++, MicroPython, and CircuitPython", async () => {
    const logs = [];
    const session = new McuExecutionSession("uno-1", "arduino-uno", {
        onPinStateChange: () => {},
        onSerialLog: (item) => logs.push(item),
        onTxPulse: () => {}
    });

    const cppRes = session.compileAndRun(`
        void setup() {
            Serial.begin(9600);
            Serial.println("CPP_OK");
        }
        void loop() {}
    `);
    assert.equal(cppRes.success, true);

    const mpyRes = session.compileAndRun(`
from machine import Pin, I2C
from ssd1306 import SSD1306_I2C
i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)
oled = SSD1306_I2C(128, 64, i2c)
oled.fill(0)
oled.text("24.5 C", 0, 0)
oled.show()
led = Pin(13, Pin.OUT)
led.on()
unit = "C" if True else "F"
print("MPY_OK", round(3.14159, 2), unit)
`);
    assert.equal(mpyRes.success, true);
    await new Promise((r) => setTimeout(r, 30));

    const cpyRes = session.compileAndRun(`
import board
import digitalio
led = digitalio.DigitalInOut(board.LED)
led.direction = digitalio.Direction.OUTPUT
led.value = True
print("CPY_OK")
`);
    assert.equal(cpyRes.success, true);

    await new Promise((r) => setTimeout(r, 40));
    session.stop();

    assert.ok(logs.some((l) => String(l.text).includes("CPP_OK")), "C++ Serial output expected");
    assert.ok(logs.some((l) => String(l.text).includes("MPY_OK 3.14 C")), `MicroPython print + round() + ternary output expected, got: ${JSON.stringify(logs)}`);
    assert.ok(logs.some((l) => String(l.text).includes("CPY_OK")), "CircuitPython print output expected");
});
