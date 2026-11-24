import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./LearnPage.css";

const LESSONS = [
    {
        id: "lesson-led",
        title: "Breadboard & LED Fundamentals",
        level: "Beginner",
        levelColor: "#22c55e",
        duration: "5 min",
        icon: "ri-lightbulb-line",
        summary: "Understand how solderless breadboard internal tie-point rails work, LED polarity (anode vs cathode), and how to build a basic closed loop.",
        topics: ["Breadboard Internal Clips", "Forward Voltage (Vf)", "Polarity Orientation"],
        labKey: "ohms_law"
    },
    {
        id: "lesson-ohms-law",
        title: "Ohm's Law: Current-Limiting Resistors",
        level: "Beginner",
        levelColor: "#22c55e",
        duration: "8 min",
        icon: "ri-pulse-line",
        summary: "Calculate the exact resistance needed to prevent high-current LED burnout using V = I * R with 9V and 5V power rails.",
        topics: ["Ohm's Law Formula", "Resistor Color Bands", "Overcurrent Protection"],
        labKey: "ohms_law"
    },
    {
        id: "lesson-voltage-divider",
        title: "Voltage Dividers & Analog Sensors",
        level: "Beginner",
        levelColor: "#3b82f6",
        duration: "10 min",
        icon: "ri-contrast-line",
        summary: "Master voltage division physics. Learn how variable resistance from potentiometers, photoresistors, and thermistors is converted to readable ADC voltages.",
        topics: ["Vout Formula", "ADC Sampling (0-1023)", "Sensor Calibration"],
        labKey: "voltage_divider"
    },
    {
        id: "lesson-pwm",
        title: "PWM: Pulse Width Modulation & Motors",
        level: "Intermediate",
        levelColor: "#f59e0b",
        duration: "12 min",
        icon: "ri-sound-module-line",
        summary: "Control LED brightness and DC motor speed with microsecond square wave switching. Calculate duty cycle percentage and average effective voltage.",
        topics: ["Ton & Toff Ratio", "Duty Cycle (0-255)", "analogWrite() Timer"],
        labKey: "pwm"
    },
    {
        id: "lesson-rc-filter",
        title: "RC Time Constant & Low-Pass Filtering",
        level: "Intermediate",
        levelColor: "#f59e0b",
        duration: "12 min",
        icon: "ri-timer-line",
        summary: "Understand capacitor charging exponential dynamics (τ = R × C). Build low-pass filters to suppress high-frequency electrical noise.",
        topics: ["Tau Constant (63.2%)", "Cutoff Frequency (fc)", "Noise Suppression"],
        labKey: "rc_filter"
    },
    {
        id: "lesson-h-bridge",
        title: "H-Bridge & Bi-Directional Motor Drive",
        level: "Intermediate",
        levelColor: "#a855f7",
        duration: "15 min",
        icon: "ri-settings-5-line",
        summary: "Control DC motors bi-directionally with 4-transistor H-Bridge topologies. Prevent shoot-through and implement dynamic electronic braking.",
        topics: ["H-Bridge Switches (Q1-Q4)", "Forward vs Reverse", "Electronic Brake"],
        labKey: "h_bridge"
    },
    {
        id: "lesson-ultrasonic",
        title: "HC-SR04 Sonar: Acoustic Time-of-Flight",
        level: "Intermediate",
        levelColor: "#06b6d4",
        duration: "10 min",
        icon: "ri-radar-line",
        summary: "Measure physical distances using 40kHz ultrasound bursts. Calculate obstacle range using speed of sound and pulseIn() echo timing.",
        topics: ["343 m/s Speed of Sound", "pulseIn() Echo Timing", "Obstacle Avoidance"],
        labKey: "ultrasonic"
    },
    {
        id: "lesson-logic-gates",
        title: "Silicon Digital Logic: 74HC Gate ICs",
        level: "Advanced",
        levelColor: "#ec4899",
        duration: "15 min",
        icon: "ri-cpu-line",
        summary: "Build Boolean logic decision engines using transistor-transistor logic (TTL). Explore AND, OR, NAND, NOR, XOR, and NOT truth tables.",
        topics: ["Boolean Algebra", "TTL 74HC IC Series", "Truth Table Verification"],
        labKey: "logic_gates"
    },
    {
        id: "lesson-kirchhoff",
        title: "Kirchhoff's Laws: Series vs Parallel",
        level: "Advanced",
        levelColor: "#6366f1",
        duration: "14 min",
        icon: "ri-git-merge-line",
        summary: "Analyze multi-branch networks with Kirchhoff's Current Law (sum of currents = 0) and Voltage Law (sum of voltage drops = source).",
        topics: ["KCL Node Current", "KVL Loop Voltage", "Equivalent Resistance (Req)"],
        labKey: "kirchhoff"
    }
];

const LOGIC_GATES = [
    { id: "AND", name: "AND (74HC08)", fn: (a, b) => a && b, symbol: "&" },
    { id: "OR", name: "OR (74HC32)", fn: (a, b) => a || b, symbol: "≥1" },
    { id: "NAND", name: "NAND (74HC00)", fn: (a, b) => !(a && b), symbol: "&̅" },
    { id: "NOR", name: "NOR (74HC02)", fn: (a, b) => !(a || b), symbol: "≥̅1" },
    { id: "XOR", name: "XOR (74HC86)", fn: (a, b) => Boolean(a ^ b), symbol: "=1" },
    { id: "NOT", name: "NOT (74HC04)", fn: (a) => !a, symbol: "1" }
];

const SIM_CATEGORIES = [
    { id: "all", label: "All Simulators", icon: "ri-grid-fill" },
    { id: "ohms_law", label: "Ohm's Law & Power", icon: "ri-pulse-line" },
    { id: "voltage_divider", label: "Voltage Divider & ADC", icon: "ri-contrast-line" },
    { id: "pwm", label: "PWM & Duty Cycle", icon: "ri-sound-module-line" },
    { id: "rc_filter", label: "RC Timing (τ = R·C)", icon: "ri-timer-line" },
    { id: "h_bridge", label: "H-Bridge Motor Drive", icon: "ri-settings-5-line" },
    { id: "ultrasonic", label: "Sonar Time-of-Flight", icon: "ri-radar-line" },
    { id: "logic_gates", label: "Digital Silicon Logic", icon: "ri-cpu-line" },
    { id: "kirchhoff", label: "Kirchhoff KCL / KVL", icon: "ri-git-merge-line" }
];

export default function LearnPage({ onOpenWorkspace }) {
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [selectedLevel, setSelectedLevel] = useState("all");

    // 1. Ohm's Law State
    const [ohmsVoltage, setOhmsVoltage] = useState(5.0);
    const [ohmsResistance, setOhmsResistance] = useState(220);

    // 2. Voltage Divider State
    const [vdivVin, setVdivVin] = useState(5.0);
    const [vdivR1, setVdivR1] = useState(10); // in kΩ
    const [vdivWiper, setVdivWiper] = useState(50); // 0% to 100%

    // 3. PWM State
    const [pwmDuty, setPwmDuty] = useState(65); // 0% to 100%
    const [pwmFreq, setPwmFreq] = useState(490); // Hz

    // 4. RC Timing State
    const [rcR, setRcR] = useState(10); // kΩ
    const [rcC, setRcC] = useState(100); // µF

    // 5. H-Bridge State
    const [hbIn1, setHbIn1] = useState(1);
    const [hbIn2, setHbIn2] = useState(0);
    const [hbPwm, setHbPwm] = useState(80);

    // 6. Ultrasonic Sonar State
    const [sonarDistCm, setSonarDistCm] = useState(35);

    // 7. Logic Gate State
    const [selectedGate, setSelectedGate] = useState("AND");
    const [gateInputA, setGateInputA] = useState(1);
    const [gateInputB, setGateInputB] = useState(1);

    // 8. Kirchhoff State
    const [kclMode, setKclMode] = useState("series"); // "series" | "parallel"
    const [kclR1, setKclR1] = useState(220);
    const [kclR2, setKclR2] = useState(330);
    const [kclR3, setKclR3] = useState(470);

    // -------------------------------------------------------------
    // CALCULATIONS
    // -------------------------------------------------------------
    // 1. Ohm's Law
    const currentMilliAmps = (ohmsVoltage / ohmsResistance) * 1000;
    const powerMilliWatts = ohmsVoltage * currentMilliAmps;
    const isOhmsOverload = currentMilliAmps > 30;
    const isOhmsDim = currentMilliAmps < 5;

    // 2. Voltage Divider
    const vdivR2Actual = (vdivWiper / 100) * 10; // 0 to 10kΩ
    const vdivTotalR = vdivR1 + vdivR2Actual;
    const vdivVout = vdivTotalR > 0 ? (vdivVin * vdivR2Actual) / vdivTotalR : 0;
    const vdivAdc10Bit = Math.round((vdivVout / (vdivVin || 1)) * 1023);

    // 3. PWM
    const pwmAvgVoltage = (5.0 * (pwmDuty / 100));
    const pwmByteVal = Math.round((pwmDuty / 100) * 255);
    const pwmMotorRpm = Math.round((pwmDuty / 100) * 220);

    // 4. RC Filter
    const rcTauMs = rcR * rcC; // kΩ * µF = ms
    const rcCutoffHz = 1000 / (2 * Math.PI * (rcR * 1000) * (rcC * 1e-6));
    const rcFiveTauMs = rcTauMs * 5;

    // 5. H-Bridge
    let hbDirection = "FLOAT";
    if (hbIn1 === 1 && hbIn2 === 0) hbDirection = "FORWARD";
    else if (hbIn1 === 0 && hbIn2 === 1) hbDirection = "REVERSE";
    else if (hbIn1 === 1 && hbIn2 === 1) hbDirection = "BRAKE";
    const hbActualRpm = (hbDirection === "FORWARD" || hbDirection === "REVERSE") ? Math.round((hbPwm / 100) * 200) : 0;

    // 6. Ultrasonic Sonar
    const sonarEchoUs = Math.round(sonarDistCm * 58.2); // round-trip time in microseconds

    // 7. Logic Gate
    const activeGate = LOGIC_GATES.find(g => g.id === selectedGate) || LOGIC_GATES[0];
    const gateOutput = activeGate.fn(gateInputA, gateInputB) ? 1 : 0;

    // 8. Kirchhoff
    let kclReq = 0;
    let kclItotal = 0;
    if (kclMode === "series") {
        kclReq = kclR1 + kclR2 + kclR3;
        kclItotal = (9.0 / kclReq) * 1000; // mA
    } else {
        const invReq = (1 / kclR1) + (1 / kclR2) + (1 / kclR3);
        kclReq = 1 / invReq;
        kclItotal = (9.0 / kclReq) * 1000; // mA
    }

    // Launch circuit in 3D Workspace
    const handleLaunchLab = (labType) => {
        const now = Date.now();
        let draft = { components: [], wires: [], name: "Interactive Lab" };

        if (labType === "ohms_law") {
            draft = {
                name: "Lab: Ohm's Law & LED",
                components: [
                    { id: `uno_${now}`, type: "arduino-uno", name: "Arduino Uno", x: 120, y: 140, isLocked: true },
                    { id: `res_${now + 1}`, type: "resistor", name: "Resistor", resistance: String(ohmsResistance), x: 420, y: 180 },
                    { id: `led_${now + 2}`, type: "led", name: "Red LED", color: "red", x: 540, y: 180 }
                ],
                wires: [
                    { id: `w1_${now}`, color: "#3b82f6", from: { componentId: `uno_${now}`, terminalId: "pin_13" }, to: { componentId: `res_${now + 1}`, terminalId: "terminal_1" } },
                    { id: `w2_${now}`, color: "#10b981", from: { componentId: `res_${now + 1}`, terminalId: "terminal_2" }, to: { componentId: `led_${now + 2}`, terminalId: "anode" } },
                    { id: `w3_${now}`, color: "#0f172a", from: { componentId: `led_${now + 2}`, terminalId: "cathode" }, to: { componentId: `uno_${now}`, terminalId: "pin_gnd_1" } }
                ]
            };
        } else if (labType === "voltage_divider") {
            draft = {
                name: "Lab: Potentiometer Voltage Divider",
                components: [
                    { id: `uno_${now}`, type: "arduino-uno", name: "Arduino Uno", x: 120, y: 140, isLocked: true },
                    { id: `pot_${now + 1}`, type: "potentiometer", name: "10kΩ Potentiometer", x: 460, y: 180, wiperValue: vdivWiper / 100 }
                ],
                wires: [
                    { id: `w1_${now}`, color: "#ef4444", from: { componentId: `uno_${now}`, terminalId: "pin_5v" }, to: { componentId: `pot_${now + 1}`, terminalId: "terminal_1" } },
                    { id: `w2_${now}`, color: "#0f172a", from: { componentId: `uno_${now}`, terminalId: "pin_gnd_1" }, to: { componentId: `pot_${now + 1}`, terminalId: "terminal_3" } },
                    { id: `w3_${now}`, color: "#f59e0b", from: { componentId: `pot_${now + 1}`, terminalId: "terminal_2" }, to: { componentId: `uno_${now}`, terminalId: "pin_a0" } }
                ]
            };
        } else if (labType === "pwm") {
            draft = {
                name: "Lab: PWM Motor Speed Control",
                components: [
                    { id: `uno_${now}`, type: "arduino-uno", name: "Arduino Uno", x: 120, y: 140, isLocked: true },
                    { id: `motor_${now + 1}`, type: "dc-motor", name: "TT Geared DC Motor", x: 460, y: 180 }
                ],
                wires: [
                    { id: `w1_${now}`, color: "#f59e0b", from: { componentId: `uno_${now}`, terminalId: "pin_9" }, to: { componentId: `motor_${now + 1}`, terminalId: "terminal_1" } },
                    { id: `w2_${now}`, color: "#0f172a", from: { componentId: `uno_${now}`, terminalId: "pin_gnd_1" }, to: { componentId: `motor_${now + 1}`, terminalId: "terminal_2" } }
                ]
            };
        } else if (labType === "ultrasonic") {
            draft = {
                name: "Lab: HC-SR04 Sonar Ranging",
                components: [
                    { id: `uno_${now}`, type: "arduino-uno", name: "Arduino Uno", x: 120, y: 140, isLocked: true },
                    { id: `sonar_${now + 1}`, type: "sensor-ultrasonic", name: "HC-SR04 Ultrasonic", x: 460, y: 180, distanceCm: sonarDistCm }
                ],
                wires: [
                    { id: `w1_${now}`, color: "#ef4444", from: { componentId: `uno_${now}`, terminalId: "pin_5v" }, to: { componentId: `sonar_${now + 1}`, terminalId: "vcc" } },
                    { id: `w2_${now}`, color: "#0f172a", from: { componentId: `uno_${now}`, terminalId: "pin_gnd_1" }, to: { componentId: `sonar_${now + 1}`, terminalId: "gnd" } },
                    { id: `w3_${now}`, color: "#38bdf8", from: { componentId: `uno_${now}`, terminalId: "pin_9" }, to: { componentId: `sonar_${now + 1}`, terminalId: "trig" } },
                    { id: `w4_${now}`, color: "#8b5cf6", from: { componentId: `uno_${now}`, terminalId: "pin_10" }, to: { componentId: `sonar_${now + 1}`, terminalId: "echo" } }
                ]
            };
        } else {
            // General starter
            draft = {
                name: `Lab: ${labType.toUpperCase()}`,
                components: [
                    { id: `uno_${now}`, type: "arduino-uno", name: "Arduino Uno", x: 120, y: 140, isLocked: true },
                    { id: `bb_${now + 1}`, type: "breadboard-half", name: "Breadboard", x: 420, y: 140 }
                ],
                wires: []
            };
        }

        try {
            localStorage.setItem("twinlab_workspace_draft", JSON.stringify(draft));
        } catch (_) {}
        onOpenWorkspace && onOpenWorkspace();
    };

    const shouldShow = (type) => selectedCategory === "all" || selectedCategory === type;

    return (
        <div className="learn-page-container">
            {/* Page Header */}
            <div className="learn-header">
                <div className="learn-badge">
                    <i className="ri-book-open-line"></i>
                    <span>Practical Engineering Academy</span>
                </div>
                <h1>Interactive Circuit Workbench & Physics Solvers</h1>
                <p>
                    Learn electronics and robotics by doing. Experiment with live formulas, tweak physical sliders, inspect real-time oscilloscope waveforms, and launch directly into the 3D lab canvas.
                </p>

                {/* Simulator Category Filter Bar */}
                <div className="simulator-filter-bar">
                    {SIM_CATEGORIES.map(cat => (
                        <button
                            key={cat.id}
                            type="button"
                            className={`sim-cat-btn ${selectedCategory === cat.id ? "active" : ""}`}
                            onClick={() => setSelectedCategory(cat.id)}
                        >
                            <i className={cat.icon}></i>
                            <span>{cat.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* ============================================================
               INTERACTIVE SIMULATOR LABS (GRID VIEW)
            ============================================================ */}
            <div className="interactive-workbench-grid">

                {/* 1. OHM'S LAW SOLVER */}
                {shouldShow("ohms_law") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge blue">
                                <i className="ri-pulse-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>Ohm&apos;s Law & Power Dissipation</h3>
                                <span className="font-mono workbench-sub">V = I · R  //  P = V · I</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("ohms_law")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* Schematic Display */}
                        <div className="schematic-visual-box">
                            <svg className="schematic-svg" viewBox="0 0 340 100">
                                <path d="M 50 50 L 50 20 L 290 20 L 290 50" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
                                <path d="M 50 50 L 50 80 L 290 80 L 290 50" fill="none" stroke="#334155" strokeWidth="2.5" />
                                <circle cx="50" cy="50" r="16" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
                                <text x="50" y="47" fill="#38bdf8" fontSize="10" fontWeight="bold" textAnchor="middle">+</text>
                                <text x="50" y="60" fill="#94a3b8" fontSize="10" fontWeight="bold" textAnchor="middle">-</text>
                                <text x="50" y="30" fill="#38bdf8" fontSize="9" fontWeight="bold" textAnchor="middle">{ohmsVoltage.toFixed(1)}V</text>

                                <path d="M 130 20 L 140 12 L 150 28 L 160 12 L 170 28 L 180 12 L 190 20" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
                                <text x="160" y="40" fill="#f59e0b" fontSize="9" fontWeight="bold" textAnchor="middle">{ohmsResistance}Ω</text>

                                <circle cx="290" cy="50" r="14" fill={isOhmsOverload ? "#ef4444" : isOhmsDim ? "#475569" : "#22c55e"} stroke="#ffffff" strokeWidth="1.5" />
                                <text x="290" y="54" fill="#ffffff" fontSize="10" fontWeight="bold" textAnchor="middle">LED</text>
                            </svg>

                            <div className="schematic-status-strip">
                                <span className={`status-pill ${isOhmsOverload ? "danger" : isOhmsDim ? "dim" : "optimal"}`}>
                                    {isOhmsOverload ? "⚠️ Burnout Risk (> 30mA)" : isOhmsDim ? "Dim (Undercurrent)" : "✓ Optimal LED Bias (20mA)"}
                                </span>
                                <span className="power-readout font-mono">P = {powerMilliWatts.toFixed(1)} mW</span>
                            </div>
                        </div>

                        {/* Sliders */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Supply Voltage (V)</span>
                                    <span className="font-mono val-highlight">{ohmsVoltage.toFixed(1)} V</span>
                                </div>
                                <input 
                                    type="range" min="1.0" max="12.0" step="0.5" 
                                    value={ohmsVoltage} onChange={(e) => setOhmsVoltage(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Resistance (R)</span>
                                    <span className="font-mono val-highlight">{ohmsResistance} Ω</span>
                                </div>
                                <input 
                                    type="range" min="20" max="2000" step="10" 
                                    value={ohmsResistance} onChange={(e) => setOhmsResistance(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">COMPUTED CURRENT (I = V / R)</span>
                            <span className="calc-v font-mono">{currentMilliAmps.toFixed(2)} mA</span>
                        </div>
                    </div>
                )}

                {/* 2. VOLTAGE DIVIDER & ADC SOLVER */}
                {shouldShow("voltage_divider") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge amber">
                                <i className="ri-contrast-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>Voltage Divider & Potentiometer ADC</h3>
                                <span className="font-mono workbench-sub">Vout = Vin · (R2 / (R1 + R2))</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("voltage_divider")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* Visual Divider Box */}
                        <div className="schematic-visual-box">
                            <div className="vdiv-visual-display">
                                <div className="vdiv-rail vin">
                                    <span>Vin: {vdivVin.toFixed(1)}V</span>
                                </div>
                                <div className="vdiv-resistor top">
                                    <span>R1 = {vdivR1} kΩ</span>
                                </div>
                                <div className="vdiv-center-node">
                                    <div className="node-dot"></div>
                                    <div className="node-readout">
                                        <strong>Vout = {vdivVout.toFixed(2)} V</strong>
                                        <small className="font-mono">ADC: {vdivAdc10Bit} / 1023</small>
                                    </div>
                                </div>
                                <div className="vdiv-resistor bot">
                                    <span>R2 = {vdivR2Actual.toFixed(1)} kΩ ({vdivWiper}%)</span>
                                </div>
                                <div className="vdiv-rail gnd">
                                    <span>GND (0V)</span>
                                </div>
                            </div>
                        </div>

                        {/* Sliders */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Input Rail (Vin)</span>
                                    <span className="font-mono val-highlight">{vdivVin.toFixed(1)} V</span>
                                </div>
                                <input 
                                    type="range" min="3.3" max="12.0" step="0.1" 
                                    value={vdivVin} onChange={(e) => setVdivVin(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Potentiometer Wiper Position</span>
                                    <span className="font-mono val-highlight">{vdivWiper}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="100" step="1" 
                                    value={vdivWiper} onChange={(e) => setVdivWiper(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">10-BIT MCU ANALOG READ (analogRead(A0))</span>
                            <span className="calc-v font-mono">{vdivAdc10Bit} (0x{vdivAdc10Bit.toString(16).toUpperCase()})</span>
                        </div>
                    </div>
                )}

                {/* 3. PWM (PULSE WIDTH MODULATION) & MOTOR SPEED */}
                {shouldShow("pwm") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge purple">
                                <i className="ri-sound-module-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>PWM Duty Cycle & Motor Throttle</h3>
                                <span className="font-mono workbench-sub">Vavg = Vpeak · (Duty / 100)</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("pwm")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* PWM Waveform Visualizer */}
                        <div className="schematic-visual-box">
                            <svg className="schematic-svg" viewBox="0 0 340 90">
                                <rect width="340" height="90" fill="#020617" />
                                <line x1="0" y1="70" x2="340" y2="70" stroke="#1e293b" strokeWidth="1" />
                                <line x1="0" y1="20" x2="340" y2="20" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                                
                                {/* 3 Repeating PWM Square Wave Cycles */}
                                {Array.from({ length: 4 }).map((_, idx) => {
                                    const period = 80;
                                    const startX = idx * period + 10;
                                    const highW = (pwmDuty / 100) * period;
                                    const lowW = period - highW;
                                    return (
                                        <path 
                                            key={idx}
                                            d={`M ${startX} 70 L ${startX} 20 L ${startX + highW} 20 L ${startX + highW} 70 L ${startX + highW + lowW} 70`} 
                                            fill="none" 
                                            stroke="#a855f7" 
                                            strokeWidth="2.5" 
                                        />
                                    );
                                })}

                                <text x="14" y="16" fill="#a855f7" fontSize="10" fontWeight="bold">5.0V (HIGH)</text>
                                <text x="14" y="84" fill="#64748b" fontSize="9" fontWeight="bold">0V (LOW)</text>
                            </svg>

                            <div className="schematic-status-strip">
                                <span className="status-pill optimal">
                                    Duty Cycle: {pwmDuty}% (analogWrite: {pwmByteVal})
                                </span>
                                <span className="power-readout font-mono">Motor: {pwmMotorRpm} RPM</span>
                            </div>
                        </div>

                        {/* Slider */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>PWM Duty Cycle (%)</span>
                                    <span className="font-mono val-highlight">{pwmDuty} %</span>
                                </div>
                                <input 
                                    type="range" min="0" max="100" step="1" 
                                    value={pwmDuty} onChange={(e) => setPwmDuty(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">EFFECTIVE DC AVERAGE VOLTAGE</span>
                            <span className="calc-v font-mono">{pwmAvgVoltage.toFixed(2)} V</span>
                        </div>
                    </div>
                )}

                {/* 4. RC TIME CONSTANT & LOW-PASS FILTER */}
                {shouldShow("rc_filter") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge green">
                                <i className="ri-timer-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>RC Time Constant & Low-Pass Filter</h3>
                                <span className="font-mono workbench-sub">τ = R · C  //  fc = 1 / (2πRC)</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("rc_filter")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* RC Curve Visualizer */}
                        <div className="schematic-visual-box">
                            <svg className="schematic-svg" viewBox="0 0 340 90">
                                <rect width="340" height="90" fill="#020617" />
                                <line x1="30" y1="80" x2="330" y2="80" stroke="#334155" strokeWidth="1.5" />
                                <line x1="30" y1="10" x2="30" y2="80" stroke="#334155" strokeWidth="1.5" />
                                
                                {/* 63.2% 1-tau line */}
                                <line x1="30" y1="36" x2="330" y2="36" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 3" />
                                <text x="35" y="32" fill="#f59e0b" fontSize="8" fontWeight="bold">63.2% (1τ = {rcTauMs.toFixed(0)}ms)</text>

                                {/* Exponential Charge Curve */}
                                <path 
                                    d="M 30 80 Q 80 40 130 20 T 320 15" 
                                    fill="none" 
                                    stroke="#22c55e" 
                                    strokeWidth="3" 
                                />
                                <circle cx="105" cy="36" r="4" fill="#f59e0b" />
                            </svg>

                            <div className="schematic-status-strip">
                                <span className="status-pill optimal">1τ = {rcTauMs.toFixed(1)} ms</span>
                                <span className="power-readout font-mono">Cutoff: {rcCutoffHz < 1000 ? `${rcCutoffHz.toFixed(1)} Hz` : `${(rcCutoffHz / 1000).toFixed(2)} kHz`}</span>
                            </div>
                        </div>

                        {/* Sliders */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Resistance R (kΩ)</span>
                                    <span className="font-mono val-highlight">{rcR} kΩ</span>
                                </div>
                                <input 
                                    type="range" min="1" max="100" step="1" 
                                    value={rcR} onChange={(e) => setRcR(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Capacitance C (µF)</span>
                                    <span className="font-mono val-highlight">{rcC} µF</span>
                                </div>
                                <input 
                                    type="range" min="10" max="1000" step="10" 
                                    value={rcC} onChange={(e) => setRcC(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">FULL CHARGE TIME (5τ = 99.3%)</span>
                            <span className="calc-v font-mono">{rcFiveTauMs.toFixed(1)} ms ({(rcFiveTauMs / 1000).toFixed(2)} s)</span>
                        </div>
                    </div>
                )}

                {/* 5. H-BRIDGE MOTOR DRIVER */}
                {shouldShow("h_bridge") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge amber">
                                <i className="ri-settings-5-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>H-Bridge DC Motor Bi-Directional Drive</h3>
                                <span className="font-mono workbench-sub">L293D / Dual Half-Bridge // Dynamic Braking</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("h_bridge")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* Interactive H-Bridge Control Panel */}
                        <div className="schematic-visual-box">
                            <div className="hbridge-visual-box">
                                <div className="hbridge-switch-col">
                                    <button 
                                        type="button" 
                                        className={`hb-btn ${hbIn1 ? "on" : "off"}`}
                                        onClick={() => setHbIn1(hbIn1 ? 0 : 1)}
                                    >
                                        IN 1: <strong>{hbIn1}</strong>
                                    </button>
                                    <button 
                                        type="button" 
                                        className={`hb-btn ${hbIn2 ? "on" : "off"}`}
                                        onClick={() => setHbIn2(hbIn2 ? 0 : 1)}
                                    >
                                        IN 2: <strong>{hbIn2}</strong>
                                    </button>
                                </div>

                                <div className="hbridge-motor-rotor">
                                    <div className={`motor-wheel ${hbDirection === "FORWARD" ? "spin-cw" : hbDirection === "REVERSE" ? "spin-ccw" : ""}`}>
                                        <i className="ri-steering-line"></i>
                                    </div>
                                    <div className="motor-state-badge">
                                        <span className={`hb-dir-label ${hbDirection.toLowerCase()}`}>
                                            {hbDirection === "FORWARD" ? "⏩ FORWARD" : hbDirection === "REVERSE" ? "⏪ REVERSE" : hbDirection === "BRAKE" ? "🛑 ACTIVE BRAKE" : "⏸️ COAST / FLOAT"}
                                        </span>
                                        <strong>{hbActualRpm} RPM</strong>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Sliders */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Motor Speed PWM Duty</span>
                                    <span className="font-mono val-highlight">{hbPwm}%</span>
                                </div>
                                <input 
                                    type="range" min="0" max="100" step="5" 
                                    value={hbPwm} onChange={(e) => setHbPwm(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">ROTOR ROTATION FREQUENCY</span>
                            <span className="calc-v font-mono">{hbActualRpm} RPM ({(hbActualRpm / 60).toFixed(1)} rev/sec)</span>
                        </div>
                    </div>
                )}

                {/* 6. ULTRASONIC HC-SR04 SONAR */}
                {shouldShow("ultrasonic") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge cyan">
                                <i className="ri-radar-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>Acoustic Time-of-Flight Sonar Ranging</h3>
                                <span className="font-mono workbench-sub">Distance = (Echo Time · 343 m/s) / 2</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("ultrasonic")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* Sonar Pulse Visualizer */}
                        <div className="schematic-visual-box">
                            <svg className="schematic-svg" viewBox="0 0 340 90">
                                <rect width="340" height="90" fill="#020617" />
                                
                                {/* Sensor Head */}
                                <rect x="10" y="25" width="40" height="40" rx="4" fill="#1e293b" stroke="#06b6d4" strokeWidth="2" />
                                <circle cx="22" cy="45" r="9" fill="#020617" stroke="#06b6d4" strokeWidth="1.5" />
                                <circle cx="38" cy="45" r="9" fill="#020617" stroke="#06b6d4" strokeWidth="1.5" />
                                <text x="22" y="48" fill="#06b6d4" fontSize="8" textAnchor="middle">T</text>
                                <text x="38" y="48" fill="#06b6d4" fontSize="8" textAnchor="middle">R</text>

                                {/* Target Obstacle */}
                                <rect x={Math.min(300, 60 + (sonarDistCm * 0.6))} y="15" width="16" height="60" rx="3" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
                                
                                {/* Ping Wave Arcs */}
                                <path d="M 60 35 A 15 15 0 0 1 60 55" fill="none" stroke="#06b6d4" strokeWidth="2" strokeDasharray="2 2" />
                                <path d="M 80 25 A 25 25 0 0 1 80 65" fill="none" stroke="#06b6d4" strokeWidth="2" strokeDasharray="3 3" />
                                
                                <text x="170" y="80" fill="#94a3b8" fontSize="10" fontWeight="bold" textAnchor="middle">
                                    Measured Distance: {sonarDistCm} cm
                                </text>
                            </svg>

                            <div className="schematic-status-strip">
                                <span className={`status-pill ${sonarDistCm < 10 ? "danger" : sonarDistCm < 30 ? "dim" : "optimal"}`}>
                                    {sonarDistCm < 10 ? "🚨 Obstacle Collision Alert (<10cm)" : sonarDistCm < 30 ? "⚠️ Approaching Target" : "✓ Path Clear"}
                                </span>
                                <span className="power-readout font-mono">Speed of Sound: 343 m/s</span>
                            </div>
                        </div>

                        {/* Slider */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>Obstacle Distance (cm)</span>
                                    <span className="font-mono val-highlight">{sonarDistCm} cm</span>
                                </div>
                                <input 
                                    type="range" min="2" max="400" step="1" 
                                    value={sonarDistCm} onChange={(e) => setSonarDistCm(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">MCU pulseIn() ROUND-TRIP ECHO DURATION</span>
                            <span className="calc-v font-mono">{sonarEchoUs} µs ({(sonarEchoUs / 1000).toFixed(2)} ms)</span>
                        </div>
                    </div>
                )}

                {/* 7. DIGITAL LOGIC GATE SIMULATOR */}
                {shouldShow("logic_gates") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge pink">
                                <i className="ri-cpu-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>Digital Silicon Logic Simulator</h3>
                                <span className="font-mono workbench-sub">TTL 74HC IC Series // Real-Time Truth Table</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("logic_gates")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* Gate Selector Pills */}
                        <div className="gate-selector-row">
                            {LOGIC_GATES.map((g) => (
                                <button
                                    key={g.id}
                                    type="button"
                                    className={`gate-btn ${selectedGate === g.id ? "active" : ""}`}
                                    onClick={() => setSelectedGate(g.id)}
                                >
                                    {g.id}
                                </button>
                            ))}
                        </div>

                        {/* Interactive Gate Schematic */}
                        <div className="gate-circuit-box">
                            <div className="gate-inputs-col">
                                <button 
                                    type="button" 
                                    className={`gate-input-toggle ${gateInputA ? "high" : "low"}`}
                                    onClick={() => setGateInputA(gateInputA ? 0 : 1)}
                                >
                                    <span>IN A</span>
                                    <strong>{gateInputA}</strong>
                                </button>

                                {selectedGate !== "NOT" && (
                                    <button 
                                        type="button" 
                                        className={`gate-input-toggle ${gateInputB ? "high" : "low"}`}
                                        onClick={() => setGateInputB(gateInputB ? 0 : 1)}
                                    >
                                        <span>IN B</span>
                                        <strong>{gateInputB}</strong>
                                    </button>
                                )}
                            </div>

                            <div className="gate-icon-center">
                                <div className="gate-core-badge">
                                    <span>{activeGate.name}</span>
                                </div>
                                <i className="ri-arrow-right-line gate-arrow"></i>
                            </div>

                            <div className="gate-output-col">
                                <div className={`gate-output-lamp ${gateOutput ? "lit" : "dark"}`}>
                                    <span>OUT</span>
                                    <strong>{gateOutput}</strong>
                                </div>
                            </div>
                        </div>

                        {/* Dynamic Truth Table */}
                        <div className="truth-table-wrap">
                            <table className="mini-truth-table font-mono">
                                <thead>
                                    <tr>
                                        <th>A</th>
                                        {selectedGate !== "NOT" && <th>B</th>}
                                        <th>OUT ({activeGate.id})</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selectedGate === "NOT" ? (
                                        [0, 1].map((a) => {
                                            const out = activeGate.fn(a) ? 1 : 0;
                                            const isCurr = gateInputA === a;
                                            return (
                                                <tr key={a} className={isCurr ? "active-row" : ""}>
                                                    <td>{a}</td>
                                                    <td className={out ? "out-high" : "out-low"}>{out}</td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        [[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => {
                                            const out = activeGate.fn(a, b) ? 1 : 0;
                                            const isCurr = gateInputA === a && gateInputB === b;
                                            return (
                                                <tr key={`${a}-${b}`} className={isCurr ? "active-row" : ""}>
                                                    <td>{a}</td>
                                                    <td>{b}</td>
                                                    <td className={out ? "out-high" : "out-low"}>{out}</td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* 8. KIRCHHOFF'S LAWS (SERIES VS PARALLEL) */}
                {shouldShow("kirchhoff") && (
                    <div className="workbench-card">
                        <div className="workbench-card-head">
                            <div className="workbench-icon-badge indigo">
                                <i className="ri-git-merge-line"></i>
                            </div>
                            <div className="workbench-head-info">
                                <h3>Kirchhoff&apos;s Laws: Series vs Parallel</h3>
                                <span className="font-mono workbench-sub">KCL: ΣI = 0  //  KVL: ΣV = 0</span>
                            </div>
                            <button
                                type="button"
                                className="launch-lab-shortcut-btn"
                                onClick={() => handleLaunchLab("kirchhoff")}
                                title="Launch this circuit in Workspace"
                            >
                                <i className="ri-external-link-line"></i>
                                <span>Simulate</span>
                            </button>
                        </div>

                        {/* Mode Switcher */}
                        <div className="gate-selector-row">
                            <button 
                                type="button" 
                                className={`gate-btn ${kclMode === "series" ? "active" : ""}`}
                                onClick={() => setKclMode("series")}
                            >
                                Series Circuit (Shared Current)
                            </button>
                            <button 
                                type="button" 
                                className={`gate-btn ${kclMode === "parallel" ? "active" : ""}`}
                                onClick={() => setKclMode("parallel")}
                            >
                                Parallel Circuit (Shared Voltage)
                            </button>
                        </div>

                        {/* Calculated Summary */}
                        <div className="schematic-visual-box">
                            <div className="kcl-summary-grid">
                                <div className="kcl-box">
                                    <span>EQUIVALENT RESISTANCE (Req)</span>
                                    <strong className="font-mono">{kclReq.toFixed(1)} Ω</strong>
                                </div>
                                <div className="kcl-box">
                                    <span>TOTAL SUPPLY CURRENT (I)</span>
                                    <strong className="font-mono">{kclItotal.toFixed(2)} mA</strong>
                                </div>
                            </div>
                        </div>

                        {/* Sliders for R1, R2, R3 */}
                        <div className="workbench-sliders">
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>R1 Resistance</span>
                                    <span className="font-mono val-highlight">{kclR1} Ω</span>
                                </div>
                                <input 
                                    type="range" min="50" max="1000" step="10" 
                                    value={kclR1} onChange={(e) => setKclR1(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>R2 Resistance</span>
                                    <span className="font-mono val-highlight">{kclR2} Ω</span>
                                </div>
                                <input 
                                    type="range" min="50" max="1000" step="10" 
                                    value={kclR2} onChange={(e) => setKclR2(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                            <div className="slider-item">
                                <div className="slider-meta">
                                    <span>R3 Resistance</span>
                                    <span className="font-mono val-highlight">{kclR3} Ω</span>
                                </div>
                                <input 
                                    type="range" min="50" max="1000" step="10" 
                                    value={kclR3} onChange={(e) => setKclR3(Number(e.target.value))}
                                    className="workbench-range"
                                />
                            </div>
                        </div>

                        <div className="calculated-result-box">
                            <span className="calc-k">POWER FROM 9V SOURCE</span>
                            <span className="calc-v font-mono">{(9.0 * kclItotal).toFixed(1)} mW</span>
                        </div>
                    </div>
                )}
            </div>

            {/* ============================================================
               GUIDED ENGINEERING CURRICULA CARDS
            ============================================================ */}
            <div className="lessons-section-head">
                <h2>Guided Engineering Curricula</h2>
                <div className="learn-filters">
                    {["all", "beginner", "intermediate", "advanced"].map(lvl => (
                        <button
                            key={lvl}
                            type="button"
                            className={`level-filter-btn ${selectedLevel === lvl ? "active" : ""}`}
                            onClick={() => setSelectedLevel(lvl)}
                        >
                            {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            {/* Lesson Cards Grid */}
            <div className="lessons-grid">
                {LESSONS.filter(l => selectedLevel === "all" || l.level.toLowerCase() === selectedLevel.toLowerCase()).map((lesson) => (
                    <motion.div
                        key={lesson.id}
                        className="lesson-card"
                        whileHover={{ y: -4 }}
                        transition={{ duration: 0.2 }}
                    >
                        <div className="lesson-top">
                            <div className="lesson-icon-box">
                                <i className={lesson.icon}></i>
                            </div>
                            <div className="lesson-meta-badges">
                                <span className="level-badge" style={{ color: lesson.levelColor, borderColor: `${lesson.levelColor}40`, backgroundColor: `${lesson.levelColor}15` }}>
                                    {lesson.level}
                                </span>
                                <span className="time-badge">
                                    <i className="ri-time-line"></i>
                                    {lesson.duration}
                                </span>
                            </div>
                        </div>

                        <div className="lesson-content">
                            <h3>{lesson.title}</h3>
                            <p>{lesson.summary}</p>

                            <div className="lesson-topics-list">
                                {lesson.topics.map(t => (
                                    <span key={t} className="topic-chip">
                                        <i className="ri-check-line"></i>
                                        {t}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="lesson-action-row">
                            <button
                                type="button"
                                className="launch-lesson-btn"
                                onClick={() => handleLaunchLab(lesson.labKey || "ohms_law")}
                            >
                                <span>Launch Interactive Lab</span>
                                <i className="ri-arrow-right-line"></i>
                            </button>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}
