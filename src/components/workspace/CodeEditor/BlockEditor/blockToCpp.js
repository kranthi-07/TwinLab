// ============================================================
// TWINLAB X VISUAL BLOCKS TO ARDUINO C++ GENERATOR
// Compiles visual block AST into clean, standard, readable Arduino C++
// ============================================================

import { BLOCK_TEMPLATES, AVAILABLE_PINS, PWM_PINS } from "./blockDefinitions";

function extractFunctionBody(src, fnName) {
    const re = new RegExp(`\\bvoid\\s+${fnName}\\s*\\([^)]*\\)\\s*\\{`);
    const m = re.exec(src);
    if (!m) return null;
    const openIdx = m.index + m[0].length - 1;
    let depth = 1;
    let i = openIdx + 1;
    let inStr = false;
    let qChar = "";
    while (i < src.length && depth > 0) {
        const ch = src[i];
        const prev = src[i - 1];
        if (!inStr) {
            if (ch === '"' || ch === "'") { inStr = true; qChar = ch; }
            else if (ch === "{") depth++;
            else if (ch === "}") depth--;
        } else if (ch === qChar && prev !== "\\") {
            inStr = false;
        }
        i++;
    }
    return { fullStart: m.index, fullEnd: i, body: src.slice(openIdx + 1, i - 1) };
}

function splitTopLevelStatements(body) {
    const stmts = [];
    let cur = "";
    let braceDepth = 0;
    let parenDepth = 0;
    let inStr = false;
    let qChar = "";
    let inLineComment = false;
    let inBlockComment = false;

    for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        const next = body[i + 1];

        if (inLineComment) {
            if (ch === "\n") {
                inLineComment = false;
                if (braceDepth === 0 && parenDepth === 0 && cur.trim()) {
                    stmts.push(cur.trim());
                    cur = "";
                }
            } else {
                cur += ch;
            }
            continue;
        }
        if (inBlockComment) {
            cur += ch;
            if (ch === "*" && next === "/") {
                cur += "/";
                i++;
                inBlockComment = false;
            }
            continue;
        }
        if (!inStr && ch === "/" && next === "/") {
            inLineComment = true;
            cur += "//";
            i++;
            continue;
        }
        if (!inStr && ch === "/" && next === "*") {
            inBlockComment = true;
            cur += "/*";
            i++;
            continue;
        }
        if (!inStr && (ch === '"' || ch === "'")) {
            inStr = true;
            qChar = ch;
            cur += ch;
            continue;
        }
        if (inStr) {
            cur += ch;
            if (ch === qChar && body[i - 1] !== "\\") inStr = false;
            continue;
        }
        if (ch === "(") parenDepth++;
        else if (ch === ")") parenDepth = Math.max(0, parenDepth - 1);
        else if (ch === "{") braceDepth++;
        else if (ch === "}") {
            braceDepth = Math.max(0, braceDepth - 1);
            cur += ch;
            if (braceDepth === 0 && parenDepth === 0) {
                const t = cur.trim();
                if (t) stmts.push(t);
                cur = "";
            }
            continue;
        }

        cur += ch;
        if (ch === ";" && braceDepth === 0 && parenDepth === 0) {
            const t = cur.trim();
            if (t) stmts.push(t);
            cur = "";
        }
    }
    if (cur.trim()) stmts.push(cur.trim());
    return stmts;
}

function statementToBlock(stmt, idx) {
    const uid = `b-parsed-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    const clean = stmt.trim();
    if (clean.startsWith("//")) {
        return { id: uid, type: "code_comment", text: clean.replace(/^\/\/\s*/, "") };
    }
    const dwM = clean.match(/^digitalWrite\(\s*([^,]+)\s*,\s*(HIGH|LOW)\s*\)\s*;$/);
    if (dwM) {
        const pin = dwM[1].trim();
        if (pin === "13" || pin === "LED_BUILTIN") {
            return { id: uid, type: "set_builtin_led", state: dwM[2] };
        }
        if (AVAILABLE_PINS.includes(pin)) {
            return { id: uid, type: "set_digital_pin", pin, state: dwM[2] };
        }
    }
    const awM = clean.match(/^analogWrite\(\s*([^,]+)\s*,\s*(\d+)\s*\)\s*;$/);
    if (awM && PWM_PINS.includes(awM[1].trim())) {
        return { id: uid, type: "set_pwm_pin", pin: awM[1].trim(), value: Number(awM[2]) };
    }
    const delM = clean.match(/^delay\(\s*(\d+)\s*\)\s*;(?:\s*\/\/.*)?$/);
    if (delM) {
        const ms = Number(delM[1]);
        if (ms >= 1000 && ms % 1000 === 0) {
            return { id: uid, type: "wait", duration: ms / 1000, unit: "seconds" };
        }
        return { id: uid, type: "wait", duration: ms, unit: "milliseconds" };
    }
    const toneM = clean.match(/^tone\(\s*([^,]+)\s*,\s*(\d+)\s*(?:,\s*(\d+))?\s*\)\s*;$/);
    if (toneM && AVAILABLE_PINS.includes(toneM[1].trim())) {
        return { id: uid, type: "play_tone", pin: toneM[1].trim(), freq: Number(toneM[2]), duration: toneM[3] ? Number(toneM[3]) : 500 };
    }
    const noToneM = clean.match(/^noTone\(\s*([^)]+)\s*\)\s*;$/);
    if (noToneM && AVAILABLE_PINS.includes(noToneM[1].trim())) {
        return { id: uid, type: "stop_tone", pin: noToneM[1].trim() };
    }
    const serM = clean.match(/^Serial\.(println|print)\(\s*"([^"]*)"\s*\)\s*;$/);
    if (serM) {
        return { id: uid, type: "serial_print", message: serM[2], newline: serM[1] === "println" ? "with newline" : "without newline" };
    }
    return { id: uid, type: "raw_cpp", code: clean };
}

export function parseCppToBlocks(cppCode) {
    if (!cppCode || typeof cppCode !== "string") return null;
    const setupInfo = extractFunctionBody(cppCode, "setup");
    const loopInfo = extractFunctionBody(cppCode, "loop");
    if (!setupInfo && !loopInfo) return null;

    const setupStmts = setupInfo ? splitTopLevelStatements(setupInfo.body) : [];
    const loopStmts = loopInfo ? splitTopLevelStatements(loopInfo.body) : [];
    if (setupStmts.length === 0 && loopStmts.length === 0) return null;

    // Preserve everything outside setup() and loop() (includes, defines, globals, helper functions)
    const spans = [setupInfo, loopInfo].filter(Boolean).sort((a, b) => a.fullStart - b.fullStart);
    let preamble = "";
    let cursor = 0;
    spans.forEach(sp => {
        preamble += cppCode.slice(cursor, sp.fullStart);
        cursor = sp.fullEnd;
    });
    preamble += cppCode.slice(cursor);
    preamble = preamble
        .replace(/\/\/\s*C\+\+ code generated by TwinLab X[^\n]*\n?/g, "")
        .replace(/\/\/\s*Generated:[^\n]*\n?/g, "")
        .trim();

    return {
        preamble,
        onStartBlocks: setupStmts.map((s, i) => statementToBlock(s, i)),
        loopBlocks: loopStmts.map((s, i) => statementToBlock(s, i + 1000))
    };
}

export function generateCppFromBlocks(onStartBlocks = [], loopBlocks = [], preamble = "") {
    const includes = new Set();
    const globalVars = new Map();
    const pinModes = new Map(); // pin -> "OUTPUT" | "INPUT"
    const servos = new Set();
    let hasSerial = false;
    let hasUltrasonic = false;

    // Recursive helper to traverse blocks and collect metadata
    const scanBlocks = (blocks) => {
        if (!Array.isArray(blocks)) return;
        blocks.forEach((b) => {
            const tmpl = BLOCK_TEMPLATES[b.type];
            if (!tmpl) return;

            // Pin modes
            if (tmpl.pinsNeeded) {
                const pins = tmpl.pinsNeeded(b);
                if (Array.isArray(pins)) {
                    pins.forEach(p => pinModes.set(String(p.pin), p.mode));
                } else if (pins) {
                    pinModes.set(String(pins.pin), pins.mode);
                }
            }

            // Servos
            if (tmpl.requiresServo) {
                const pin = String(tmpl.requiresServo(b));
                servos.add(pin);
                includes.add("#include <Servo.h>");
            }

            // Serial
            if (tmpl.requiresSerial || b.type === "serial_print") {
                hasSerial = true;
            }

            // Ultrasonic
            if (tmpl.requiresUltrasonicHelper || b.type === "read_ultrasonic") {
                hasUltrasonic = true;
                pinModes.set(String(b.trig || "9"), "OUTPUT");
                pinModes.set(String(b.echo || "10"), "INPUT");
            }

            // Variables
            if (tmpl.declaresVar) {
                const v = tmpl.declaresVar(b);
                if (v && v.name) {
                    const rawVal = v.initVal || "0";
                    const isNum = !isNaN(Number(rawVal));
                    const isFloat = rawVal.includes(".");
                    const varType = isFloat ? "float" : isNum ? "int" : "int";
                    if (!globalVars.has(v.name)) {
                        globalVars.set(v.name, { name: v.name, type: varType, val: rawVal });
                    }
                }
            }

            // Recurse into nested bodies
            if (b.body && Array.isArray(b.body)) scanBlocks(b.body);
            if (b.elseBody && Array.isArray(b.elseBody)) scanBlocks(b.elseBody);
        });
    };

    scanBlocks(onStartBlocks);
    scanBlocks(loopBlocks);

    // Code generator for block lists
    const generateBlockList = (blocks, indent = "  ") => {
        if (!Array.isArray(blocks) || blocks.length === 0) return `${indent}// (no blocks)`;
        return blocks.map((b) => {
            const tmpl = BLOCK_TEMPLATES[b.type];
            if (!tmpl) return `${indent}// unknown block: ${b.type}`;
            if (tmpl.hasBody) {
                const code = tmpl.toCpp(b, (subList, subIndent) => generateBlockList(subList, indent + subIndent));
                return code.split("\n").map(l => `${indent}${l}`).join("\n");
            }
            return `${indent}${tmpl.toCpp(b)}`;
        }).join("\n");
    };

    // Build the final C++ file
    const lines = [];

    // Header comment
    lines.push("// C++ code generated by TwinLab X Visual Block Coding Studio");
    lines.push(`// Generated: ${new Date().toLocaleDateString()}`);
    lines.push("");

    if (preamble && preamble.trim()) {
        lines.push(preamble.trim());
        lines.push("");
    }

    // Includes
    if (includes.size > 0) {
        includes.forEach(inc => {
            if (!preamble || !preamble.includes(inc)) lines.push(inc);
        });
        lines.push("");
    }

    // Servo instantiations
    if (servos.size > 0) {
        servos.forEach(pin => {
            if (!preamble || !preamble.includes(`servo_${pin}`)) lines.push(`Servo servo_${pin};`);
        });
        lines.push("");
    }

    // Global variable declarations
    if (globalVars.size > 0) {
        globalVars.forEach(v => {
            if (!preamble || !new RegExp(`\\b${v.name}\\b`).test(preamble)) lines.push(`${v.type} ${v.name} = 0;`);
        });
        lines.push("");
    }

    // Helper functions
    if (hasUltrasonic) {
        lines.push("long readUltrasonicDistance(int triggerPin, int echoPin) {");
        lines.push("  pinMode(triggerPin, OUTPUT);  // Clear the trigger");
        lines.push("  digitalWrite(triggerPin, LOW);");
        lines.push("  delayMicroseconds(2);");
        lines.push("  digitalWrite(triggerPin, HIGH);");
        lines.push("  delayMicroseconds(10);");
        lines.push("  digitalWrite(triggerPin, LOW);");
        lines.push("  pinMode(echoPin, INPUT);");
        lines.push("  // Reads the echo pin, and returns the sound wave travel time in microseconds");
        lines.push("  return pulseIn(echoPin, HIGH) * 0.0343 / 2;");
        lines.push("}");
        lines.push("");
    }

    // void setup()
    lines.push("void setup() {");
    const setupHasSerial = onStartBlocks.some(b => b.type === "raw_cpp" && /Serial\.begin/.test(b.code || ""));
    if (hasSerial && !setupHasSerial) {
        lines.push("  Serial.begin(9600);");
    }
    pinModes.forEach((mode, pin) => {
        const alreadySet = onStartBlocks.some(b => b.type === "raw_cpp" && new RegExp(`pinMode\\s*\\(\\s*${pin}\\s*,`).test(b.code || ""));
        if (!alreadySet) lines.push(`  pinMode(${pin}, ${mode});`);
    });
    servos.forEach((pin) => {
        lines.push(`  servo_${pin}.attach(${pin});`);
    });

    if (onStartBlocks.length > 0) {
        lines.push("");
        lines.push("  // Blocks executed on start:");
        lines.push(generateBlockList(onStartBlocks, "  "));
    }

    lines.push("}");
    lines.push("");

    // void loop()
    lines.push("void loop() {");
    if (loopBlocks.length > 0) {
        lines.push(generateBlockList(loopBlocks, "  "));
    } else {
        lines.push("  // Place blocks inside the Forever Loop stack");
        lines.push("  delay(10); // Loop delay");
    }
    lines.push("}");
    lines.push("");

    return lines.join("\n");
}
