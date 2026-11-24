/**
 * TwinLab EDA - Schematic Auto-Layout & Orthogonal Netlist Routing Engine
 * Standardized IEEE / IEC Electrical Schematic Geometry
 */

import { getComponentTerminalPoints } from "../../../utils/componentGeometry";

/**
 * Returns the exact terminal pin offset in local symbol coordinates for any component.
 */
export function getSchematicTerminalOffset(compType, termKey) {
    // 1. Resistor (Span 64px: Terminal 1 at 0,0, Terminal 2 at 64,0)
    if (compType === "resistor") {
        if (termKey === "r2" || termKey === "term2" || termKey === "2") return { x: 64, y: 0 };
        return { x: 0, y: 0 };
    }

    // 2. Capacitors
    if (compType === "capacitor-ceramic" || compType === "capacitor") {
        if (termKey === "c2" || termKey === "c2_alt" || termKey === "2") return { x: 16, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "capacitor-electrolytic" || compType === "capacitor-elec") {
        if (termKey === "cathode" || termKey === "neg" || termKey === "-") return { x: 16, y: 0 };
        return { x: 0, y: 0 };
    }

    // 3. LED (Anode at 0,0, Cathode at 16,0)
    if (compType === "led") {
        if (termKey === "cathode" || termKey === "neg" || termKey === "k") return { x: 16, y: 0 };
        return { x: 0, y: 0 };
    }

    // 4. Power Batteries
    if (compType === "battery-9v" || compType === "battery") {
        if (termKey === "batPos" || termKey === "pos" || termKey === "+") return { x: 72, y: -14 };
        return { x: 24, y: -14 };
    }
    if (compType === "battery-coin") {
        if (termKey === "batPos" || termKey === "pos" || termKey === "+") return { x: 48, y: 32 };
        return { x: 16, y: 32 };
    }
    if (compType === "battery-aa" || compType === "battery-aaa") {
        if (termKey === "batPos" || termKey === "pos" || termKey === "+") return { x: 76, y: -14 };
        return { x: 20, y: -14 };
    }

    // 5. Switches & Pushbuttons
    if (compType === "button" || compType === "pushbutton") {
        if (termKey === "btn2") return { x: 32, y: 0 };
        if (termKey === "btn3") return { x: 0, y: 32 };
        if (termKey === "btn4") return { x: 32, y: 32 };
        return { x: 0, y: 0 };
    }
    if (compType === "slide-switch" || compType === "switch-spdt") {
        if (termKey === "com" || termKey === "center") return { x: 16, y: 16 };
        if (termKey === "sw2" || termKey === "right") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "switch-spst") {
        if (termKey === "sw2") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }

    // 6. Potentiometer
    if (compType === "potentiometer") {
        if (termKey === "wiper" || termKey === "center" || termKey === "sig") return { x: 16, y: 48 };
        if (termKey === "t2" || termKey === "right") return { x: 32, y: 48 };
        return { x: 0, y: 48 };
    }

    // 7. Motors (DC & TT Geared BO Motor)
    if (compType === "motor-dc" || compType === "motor-geared" || compType === "motor-bo") {
        if (termKey === "motNeg" || termKey === "gbNeg" || termKey === "neg" || termKey === "-") return { x: 48, y: 0 };
        return { x: 0, y: 0 };
    }

    // 8. Piezo Buzzer
    if (compType === "buzzer") {
        if (termKey === "neg" || termKey === "-") return { x: 16, y: 32 };
        return { x: 0, y: 32 };
    }

    // 9. Photoresistor (LDR)
    if (compType === "photoresistor" || compType === "ldr" || compType === "sensor-light") {
        if (termKey === "ldr2" || termKey === "2") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }

    // 10. Transistors (NPN & PNP)
    if (compType === "transistor" || compType === "transistor-npn" || compType === "transistor-pnp") {
        if (termKey === "trB" || termKey === "base") return { x: 16, y: 16 };
        if (termKey === "trC" || termKey === "collector") return { x: 32, y: 16 };
        return { x: 0, y: 16 }; // Emitter
    }

    // 11. MOSFET (IRF540N)
    if (compType === "mosfet-n" || compType === "mosfet-p" || compType === "mosfet") {
        if (termKey === "mosD" || termKey === "drain") return { x: 16, y: 0 };
        if (termKey === "mosS" || termKey === "source") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // Gate
    }

    // 12. Sensors (TMP36, PIR, Ultrasonic)
    if (compType === "sensor-temp" || compType === "sensor-tmp36" || compType === "sensor-temperature") {
        if (termKey === "tmpVout" || termKey === "vout") return { x: 16, y: 0 };
        if (termKey === "tmpGnd" || termKey === "gnd") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // VCC
    }
    if (compType === "sensor-pir") {
        if (termKey === "pirOut" || termKey === "out") return { x: 16, y: 0 };
        if (termKey === "pirVcc" || termKey === "vcc") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // GND
    }
    if (compType === "sensor-ultrasonic") {
        if (termKey === "trig") return { x: 16, y: 0 };
        if (termKey === "echo") return { x: 32, y: 0 };
        if (termKey === "gnd") return { x: 48, y: 0 };
        return { x: 0, y: 0 }; // VCC
    }

    // 13. Micro Servo SG90
    if (compType === "servo-sg90" || compType === "servo") {
        if (termKey === "vcc" || termKey === "pwr") return { x: 16, y: 0 };
        if (termKey === "sig" || termKey === "pwm") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // GND
    }

    // 14. Arduino Uno MCU
    if (compType === "arduino-uno") {
        // Left rail (Power & Analog)
        const leftPins = {
            "VIN": { x: -14, y: 44 },
            "5V": { x: -14, y: 68 },
            "3.3V": { x: -14, y: 92 },
            "RESET": { x: -14, y: 116 },
            "GND": { x: -14, y: 140 },
            "GND_POWER": { x: -14, y: 140 },
            "A0": { x: -14, y: 180 },
            "A1": { x: -14, y: 204 },
            "A2": { x: -14, y: 228 },
            "A3": { x: -14, y: 252 },
            "A4": { x: -14, y: 276 },
            "A5": { x: -14, y: 300 }
        };
        // Right rail (Digital & Comm)
        const rightPins = {
            "AREF": { x: 214, y: 36 },
            "GND_DIGITAL": { x: 214, y: 56 },
            "13": { x: 214, y: 76 },
            "12": { x: 214, y: 96 },
            "11": { x: 214, y: 116 },
            "~11": { x: 214, y: 116 },
            "10": { x: 214, y: 136 },
            "~10": { x: 214, y: 136 },
            "9": { x: 214, y: 156 },
            "~9": { x: 214, y: 156 },
            "8": { x: 214, y: 176 },
            "7": { x: 214, y: 196 },
            "6": { x: 214, y: 216 },
            "~6": { x: 214, y: 216 },
            "5": { x: 214, y: 236 },
            "~5": { x: 214, y: 236 },
            "4": { x: 214, y: 256 },
            "3": { x: 214, y: 276 },
            "~3": { x: 214, y: 276 },
            "2": { x: 214, y: 296 },
            "1": { x: 214, y: 316 },
            "TX>1": { x: 214, y: 316 },
            "0": { x: 214, y: 336 },
            "RX<0": { x: 214, y: 336 }
        };
        if (leftPins[termKey]) return leftPins[termKey];
        if (rightPins[termKey]) return rightPins[termKey];
        if (termKey === "GND") return leftPins["GND"];
        return { x: -14, y: 140 };
    }

    // Default fallback
    return { x: 0, y: 0 };
}

/**
 * Computes world space terminal coordinates for a component in Schematic View.
 */
export function getSchematicTerminalWorldPos(comp, termKey, schematicPos, schematicRot = 0) {
    const pos = schematicPos || { x: comp.x || 0, y: comp.y || 0 };
    const rot = (schematicRot || comp.rotation || 0) % 360;
    const offset = getSchematicTerminalOffset(comp.type, termKey);

    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
        x: Math.round(pos.x + offset.x * cos - offset.y * sin),
        y: Math.round(pos.y + offset.x * sin + offset.y * cos)
    };
}

/**
 * Routes a clean orthogonal Manhattan path (horizontal and vertical lines with 90° bends).
 */
export function routeManhattanPath(x1, y1, x2, y2, preferVertical = false) {
    if (Math.abs(x1 - x2) < 2) {
        return `M ${x1} ${y1} L ${x2} ${y2}`;
    }
    if (Math.abs(y1 - y2) < 2) {
        return `M ${x1} ${y1} L ${x2} ${y2}`;
    }

    if (preferVertical) {
        const midY = Math.round((y1 + (y2 - y1) * 0.5) / 20) * 20;
        return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
    } else {
        const midX = Math.round((x1 + (x2 - x1) * 0.5) / 20) * 20;
        return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    }
}

/**
 * Auto-Arrange Algorithm: Organizes circuit components into clean, textbook-grade electrical engineering schematic columns.
 */
export function calculateSchematicLayout(components) {
    // Exclude physical breadboards
    const activeComps = (components || []).filter(c => !c.type?.startsWith("breadboard"));
    if (activeComps.length === 0) return {};

    const powerComps = [];
    const inputComps = [];
    const mcuComps = [];
    const passiveComps = [];
    const outputComps = [];

    activeComps.forEach(c => {
        const type = c.type || "";
        if (type.startsWith("battery")) {
            powerComps.push(c);
        } else if (type.includes("arduino") || type.includes("esp32") || type.includes("pico") || type.startsWith("ic-")) {
            mcuComps.push(c);
        } else if (type.includes("sensor") || type.includes("button") || type.includes("switch") || type === "potentiometer") {
            inputComps.push(c);
        } else if (type === "led" || type === "buzzer" || type.includes("motor") || type.includes("servo") || type.startsWith("lcd")) {
            outputComps.push(c);
        } else {
            passiveComps.push(c);
        }
    });

    const positions = {};
    const startX = 120;
    const startY = 120;
    const colWidth = 260;
    const rowHeight = 120;

    let col = 0;

    const placeGroup = (group) => {
        if (!group || group.length === 0) return;
        let currentY = startY;

        group.forEach((c) => {
            const x = Math.round((startX + col * colWidth) / 20) * 20;
            const y = Math.round(currentY / 20) * 20;
            positions[c.id] = { x, y };

            // Large ICs take up more vertical space
            const isLarge = c.type?.includes("arduino") || c.type?.includes("esp32") || c.type?.includes("pico");
            currentY += isLarge ? 360 : rowHeight;
        });

        col++;
    };

    if (powerComps.length > 0) placeGroup(powerComps);
    if (inputComps.length > 0) placeGroup(inputComps);
    if (mcuComps.length > 0) placeGroup(mcuComps);
    if (passiveComps.length > 0) placeGroup(passiveComps);
    if (outputComps.length > 0) placeGroup(outputComps);

    return positions;
}

/**
 * Maps realistic wires to schematic netlines connecting schematic component terminals.
 */
export function mapWiresToSchematicNets(components, wires, schematicPositions, schematicRotations) {
    if (!wires || wires.length === 0) return [];

    // Map each terminal in realistic space to its component and terminal key
    const realisticTerminals = [];
    (components || []).forEach(c => {
        if (c.type?.startsWith("breadboard")) return;
        const pts = getComponentTerminalPoints(c);
        pts.forEach(p => {
            realisticTerminals.push({
                compId: c.id,
                compType: c.type,
                termKey: p.term,
                x: p.x,
                y: p.y
            });
        });
    });

    // Helper: find closest component terminal to a given world point (threshold ~36px)
    const findClosestTerminal = (wx, wy) => {
        let best = null;
        let minDist = 40;
        for (const t of realisticTerminals) {
            const dist = Math.hypot(wx - t.x, wy - t.y);
            if (dist < minDist) {
                minDist = dist;
                best = t;
            }
        }
        return best;
    };

    return wires.map(w => {
        if (!w.points || w.points.length < 2) return null;
        const pStart = w.points[0];
        const pEnd = w.points[w.points.length - 1];

        const matchStart = findClosestTerminal(pStart.x, pStart.y);
        const matchEnd = findClosestTerminal(pEnd.x, pEnd.y);

        let schStart = null;
        let schEnd = null;

        if (matchStart) {
            const comp = components.find(c => c.id === matchStart.compId);
            if (comp) {
                schStart = getSchematicTerminalWorldPos(
                    comp,
                    matchStart.termKey,
                    schematicPositions[comp.id],
                    schematicRotations[comp.id]
                );
            }
        }
        if (!schStart) schStart = { x: pStart.x, y: pStart.y };

        if (matchEnd) {
            const comp = components.find(c => c.id === matchEnd.compId);
            if (comp) {
                schEnd = getSchematicTerminalWorldPos(
                    comp,
                    matchEnd.termKey,
                    schematicPositions[comp.id],
                    schematicRotations[comp.id]
                );
            }
        }
        if (!schEnd) schEnd = { x: pEnd.x, y: pEnd.y };

        const pathD = routeManhattanPath(schStart.x, schStart.y, schEnd.x, schEnd.y);

        return {
            id: w.id,
            color: w.color || "#38bdf8",
            start: schStart,
            end: schEnd,
            pathD
        };
    }).filter(Boolean);
}
