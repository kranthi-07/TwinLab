// ============================================================
// TWINLAB X VISUAL BLOCK CODING SYSTEM (TINKERCAD EQUIVALENT)
// Block Definitions, Categories, Parameters & AST Schema
// ============================================================

export const BLOCK_CATEGORIES = [
    { id: "output", name: "Output", color: "#0284c7", icon: "ri-lightbulb-line" },
    { id: "input", name: "Input", color: "#8b5cf6", icon: "ri-download-2-line" },
    { id: "control", name: "Control", color: "#f59e0b", icon: "ri-git-commit-line" },
    { id: "math", name: "Math & Logic", color: "#10b981", icon: "ri-calculator-line" },
    { id: "variables", name: "Variables", color: "#ec4899", icon: "ri-database-2-line" },
    { id: "serial", name: "Serial & Text", color: "#0d9488", icon: "ri-terminal-box-line" }
];

export const AVAILABLE_PINS = [
    "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13",
    "A0", "A1", "A2", "A3", "A4", "A5"
];

export const PWM_PINS = ["3", "5", "6", "9", "10", "11"];
export const ANALOG_PINS = ["A0", "A1", "A2", "A3", "A4", "A5"];

export const BLOCK_TEMPLATES = {
    // -------------------------------------------------------------
    // OUTPUT BLOCKS
    // -------------------------------------------------------------
    set_builtin_led: {
        type: "set_builtin_led",
        category: "output",
        color: "#0284c7",
        label: "set built-in LED to",
        fields: [
            { name: "state", type: "select", options: ["HIGH", "LOW"], default: "HIGH" }
        ],
        toCpp: (b) => `digitalWrite(13, ${b.state || "HIGH"});`,
        pinsNeeded: () => ({ pin: "13", mode: "OUTPUT" })
    },
    set_digital_pin: {
        type: "set_digital_pin",
        category: "output",
        color: "#0284c7",
        label: "set digital pin",
        fields: [
            { name: "pin", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "13" },
            { name: "state", type: "select", options: ["HIGH", "LOW"], default: "HIGH", label: "to" }
        ],
        toCpp: (b) => `digitalWrite(${b.pin || "13"}, ${b.state || "HIGH"});`,
        pinsNeeded: (b) => ({ pin: b.pin || "13", mode: "OUTPUT" })
    },
    set_pwm_pin: {
        type: "set_pwm_pin",
        category: "output",
        color: "#0284c7",
        label: "set PWM pin",
        fields: [
            { name: "pin", type: "select", options: PWM_PINS, default: "9" },
            { name: "value", type: "number", min: 0, max: 255, default: 255, label: "to (0-255)" }
        ],
        toCpp: (b) => `analogWrite(${b.pin || "9"}, ${b.value ?? 255});`,
        pinsNeeded: (b) => ({ pin: b.pin || "9", mode: "OUTPUT" })
    },
    rotate_servo: {
        type: "rotate_servo",
        category: "output",
        color: "#0284c7",
        label: "rotate servo on pin",
        fields: [
            { name: "pin", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "9" },
            { name: "angle", type: "number", min: 0, max: 180, default: 90, label: "to angle (0-180°)" }
        ],
        toCpp: (b) => `servo_${b.pin || "9"}.write(${b.angle ?? 90});`,
        requiresServo: (b) => b.pin || "9"
    },
    play_tone: {
        type: "play_tone",
        category: "output",
        color: "#0284c7",
        label: "play tone on pin",
        fields: [
            { name: "pin", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "8" },
            { name: "freq", type: "number", default: 440, label: "freq (Hz)" },
            { name: "duration", type: "number", default: 500, label: "for (ms)" }
        ],
        toCpp: (b) => `tone(${b.pin || "8"}, ${b.freq || 440}, ${b.duration || 500});`,
        pinsNeeded: (b) => ({ pin: b.pin || "8", mode: "OUTPUT" })
    },
    stop_tone: {
        type: "stop_tone",
        category: "output",
        color: "#0284c7",
        label: "stop tone on pin",
        fields: [
            { name: "pin", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "8" }
        ],
        toCpp: (b) => `noTone(${b.pin || "8"});`
    },

    // -------------------------------------------------------------
    // INPUT BLOCKS
    // -------------------------------------------------------------
    read_digital_pin: {
        type: "read_digital_pin",
        category: "input",
        color: "#8b5cf6",
        isExpression: true,
        label: "read digital pin",
        fields: [
            { name: "pin", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "2" }
        ],
        toCpp: (b) => `digitalRead(${b.pin || "2"})`,
        pinsNeeded: (b) => ({ pin: b.pin || "2", mode: "INPUT" })
    },
    read_analog_pin: {
        type: "read_analog_pin",
        category: "input",
        color: "#8b5cf6",
        isExpression: true,
        label: "read analog pin",
        fields: [
            { name: "pin", type: "select", options: ANALOG_PINS, default: "A0" }
        ],
        toCpp: (b) => `analogRead(${b.pin || "A0"})`
    },
    read_ultrasonic: {
        type: "read_ultrasonic",
        category: "input",
        color: "#8b5cf6",
        isExpression: true,
        label: "read ultrasonic distance (cm)",
        fields: [
            { name: "trig", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "9", label: "trig" },
            { name: "echo", type: "select", options: AVAILABLE_PINS.filter(p => !p.startsWith("A")), default: "10", label: "echo" }
        ],
        toCpp: (b) => `readUltrasonicDistance(${b.trig || "9"}, ${b.echo || "10"})`,
        requiresUltrasonicHelper: true,
        pinsNeeded: (b) => [
            { pin: b.trig || "9", mode: "OUTPUT" },
            { pin: b.echo || "10", mode: "INPUT" }
        ]
    },

    // -------------------------------------------------------------
    // CONTROL BLOCKS
    // -------------------------------------------------------------
    wait: {
        type: "wait",
        category: "control",
        color: "#f59e0b",
        label: "wait",
        fields: [
            { name: "duration", type: "number", min: 1, default: 1 },
            { name: "unit", type: "select", options: ["seconds", "milliseconds"], default: "seconds" }
        ],
        toCpp: (b) => {
            const ms = b.unit === "seconds" ? (Number(b.duration || 1) * 1000) : Number(b.duration || 1);
            return `delay(${ms}); // Wait for ${b.duration} ${b.unit || "seconds"}`;
        }
    },
    repeat: {
        type: "repeat",
        category: "control",
        color: "#f59e0b",
        hasBody: true,
        label: "repeat",
        fields: [
            { name: "times", type: "number", min: 1, max: 9999, default: 10, label: "times" }
        ],
        toCpp: (b, genBody) => {
            const t = Number(b.times || 10);
            const body = genBody(b.body || [], "  ");
            return `for (int count = 0; count < ${t}; count++) {\n${body}\n}`;
        }
    },
    if_then: {
        type: "if_then",
        category: "control",
        color: "#f59e0b",
        hasBody: true,
        label: "if",
        fields: [
            { name: "left", type: "text", default: "digitalRead(2)", label: "" },
            { name: "op", type: "select", options: ["==", "!=", "<", "<=", ">", ">="], default: "==" },
            { name: "right", type: "text", default: "HIGH", label: "then" }
        ],
        toCpp: (b, genBody) => {
            const left = b.left || "digitalRead(2)";
            const op = b.op || "==";
            const right = b.right || "HIGH";
            const body = genBody(b.body || [], "  ");
            return `if (${left} ${op} ${right}) {\n${body}\n}`;
        }
    },
    if_else: {
        type: "if_else",
        category: "control",
        color: "#f59e0b",
        hasBody: true,
        hasElseBody: true,
        label: "if",
        fields: [
            { name: "left", type: "text", default: "digitalRead(2)", label: "" },
            { name: "op", type: "select", options: ["==", "!=", "<", "<=", ">", ">="], default: "==" },
            { name: "right", type: "text", default: "HIGH", label: "then" }
        ],
        toCpp: (b, genBody) => {
            const left = b.left || "digitalRead(2)";
            const op = b.op || "==";
            const right = b.right || "HIGH";
            const body = genBody(b.body || [], "  ");
            const elseBody = genBody(b.elseBody || [], "  ");
            return `if (${left} ${op} ${right}) {\n${body}\n} else {\n${elseBody}\n}`;
        }
    },

    // -------------------------------------------------------------
    // MATH & LOGIC BLOCKS
    // -------------------------------------------------------------
    math_calc: {
        type: "math_calc",
        category: "math",
        color: "#10b981",
        label: "calculate",
        fields: [
            { name: "left", type: "text", default: "1" },
            { name: "op", type: "select", options: ["+", "-", "*", "/", "%"], default: "+" },
            { name: "right", type: "text", default: "1" }
        ],
        toCpp: (b) => `(${b.left || "0"} ${b.op || "+"} ${b.right || "0"})`
    },
    map_range: {
        type: "map_range",
        category: "math",
        color: "#10b981",
        label: "map",
        fields: [
            { name: "val", type: "text", default: "analogRead(A0)" },
            { name: "fromLow", type: "number", default: 0, label: "from" },
            { name: "fromHigh", type: "number", default: 1023, label: ".." },
            { name: "toLow", type: "number", default: 0, label: "to" },
            { name: "toHigh", type: "number", default: 255, label: ".." }
        ],
        toCpp: (b) => `map(${b.val || "0"}, ${b.fromLow ?? 0}, ${b.fromHigh ?? 1023}, ${b.toLow ?? 0}, ${b.toHigh ?? 255})`
    },

    // -------------------------------------------------------------
    // VARIABLES BLOCKS
    // -------------------------------------------------------------
    set_variable: {
        type: "set_variable",
        category: "variables",
        color: "#ec4899",
        label: "set variable",
        fields: [
            { name: "varName", type: "text", default: "sensorVal" },
            { name: "value", type: "text", default: "0", label: "to" }
        ],
        toCpp: (b) => `${b.varName || "sensorVal"} = ${b.value || "0"};`,
        declaresVar: (b) => ({ name: b.varName || "sensorVal", initVal: b.value || "0" })
    },

    // -------------------------------------------------------------
    // SERIAL & TEXT BLOCKS
    // -------------------------------------------------------------
    serial_print: {
        type: "serial_print",
        category: "serial",
        color: "#0d9488",
        label: "print to Serial",
        fields: [
            { name: "message", type: "text", default: "Hello TwinLab!", label: "message" },
            { name: "newline", type: "select", options: ["with newline", "without newline"], default: "with newline" }
        ],
        toCpp: (b) => {
            const isLn = b.newline !== "without newline";
            const val = b.message || "";
            const isQuoted = val.startsWith('"') || !isNaN(Number(val)) || val.includes("Read") || val.includes("analog") || val.includes("digital");
            const finalArg = isQuoted ? val : `"${val}"`;
            return isLn ? `Serial.println(${finalArg});` : `Serial.print(${finalArg});`;
        },
        requiresSerial: true
    },
    code_comment: {
        type: "code_comment",
        category: "serial",
        color: "#64748b",
        label: "comment",
        fields: [
            { name: "text", type: "text", default: "Note: Custom logic here" }
        ],
        toCpp: (b) => `// ${b.text || ""}`
    },
    raw_cpp: {
        type: "raw_cpp",
        category: "serial",
        color: "#6366f1",
        label: "C++ code",
        fields: [
            { name: "code", type: "text", default: "// custom C++" }
        ],
        toCpp: (b) => b.code || ""
    }
};

// Starter Presets for 1-Click loading
export const BLOCK_PRESETS = [
    {
        id: "blink",
        name: "Blink Built-in LED",
        desc: "Classic Arduino starter that blinks pin 13 every second",
        blocks: [
            { id: "b1", type: "set_builtin_led", state: "HIGH" },
            { id: "b2", type: "wait", duration: 1, unit: "seconds" },
            { id: "b3", type: "set_builtin_led", state: "LOW" },
            { id: "b4", type: "wait", duration: 1, unit: "seconds" }
        ]
    },
    {
        id: "button_led",
        name: "Pushbutton LED Toggle",
        desc: "Reads digital pin 2 and lights up pin 13 when pressed",
        blocks: [
            {
                id: "b1",
                type: "if_else",
                left: "digitalRead(2)",
                op: "==",
                right: "HIGH",
                body: [
                    { id: "b2", type: "set_digital_pin", pin: "13", state: "HIGH" },
                    { id: "b3", type: "serial_print", message: "Button PRESSED -> LED ON", newline: "with newline" }
                ],
                elseBody: [
                    { id: "b4", type: "set_digital_pin", pin: "13", state: "LOW" }
                ]
            }
        ]
    },
    {
        id: "pot_pwm",
        name: "Potentiometer LED Dimmer",
        desc: "Maps analog potentiometer A0 to PWM brightness on pin 9",
        blocks: [
            {
                id: "b1",
                type: "set_variable",
                varName: "brightness",
                value: "map(analogRead(A0), 0, 1023, 0, 255)"
            },
            {
                id: "b2",
                type: "set_pwm_pin",
                pin: "9",
                value: "brightness"
            },
            {
                id: "b3",
                type: "serial_print",
                message: "brightness",
                newline: "with newline"
            },
            { id: "b4", type: "wait", duration: 50, unit: "milliseconds" }
        ]
    },
    {
        id: "ultrasonic_alert",
        name: "Ultrasonic Sonar Distance Alert",
        desc: "Sounds buzzer on pin 8 when an object is closer than 20cm",
        blocks: [
            {
                id: "b1",
                type: "set_variable",
                varName: "distance",
                value: "readUltrasonicDistance(9, 10)"
            },
            {
                id: "b2",
                type: "serial_print",
                message: "distance",
                newline: "with newline"
            },
            {
                id: "b3",
                type: "if_else",
                left: "distance",
                op: "<",
                right: "20",
                body: [
                    { id: "b4", type: "play_tone", pin: "8", freq: 880, duration: 200 },
                    { id: "b5", type: "set_digital_pin", pin: "13", state: "HIGH" }
                ],
                elseBody: [
                    { id: "b6", type: "stop_tone", pin: "8" },
                    { id: "b7", type: "set_digital_pin", pin: "13", state: "LOW" }
                ]
            },
            { id: "b8", type: "wait", duration: 100, unit: "milliseconds" }
        ]
    },
    {
        id: "servo_sweep",
        name: "Micro Servo 180° Sweep",
        desc: "Rotates SG90 micro servo back and forth between 0° and 180°",
        blocks: [
            { id: "b1", type: "rotate_servo", pin: "9", angle: 0 },
            { id: "b2", type: "wait", duration: 1, unit: "seconds" },
            { id: "b3", type: "rotate_servo", pin: "9", angle: 90 },
            { id: "b4", type: "wait", duration: 1, unit: "seconds" },
            { id: "b5", type: "rotate_servo", pin: "9", angle: 180 },
            { id: "b6", type: "wait", duration: 1, unit: "seconds" }
        ]
    }
];
