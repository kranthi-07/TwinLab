import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { solveMnaDc } from "../../simulation/mnaSolver";
import "./ComponentArcade.css";

const HIGH_SCORE_KEY = "twinlab_arcade_highscores_v1";

const BAND_COLORS = [
    { name: "Black", hex: "#111827", digit: 0 },
    { name: "Brown", hex: "#78350f", digit: 1 },
    { name: "Red", hex: "#dc2626", digit: 2 },
    { name: "Orange", hex: "#ea580c", digit: 3 },
    { name: "Yellow", hex: "#eab308", digit: 4 },
    { name: "Green", hex: "#16a34a", digit: 5 },
    { name: "Blue", hex: "#2563eb", digit: 6 },
    { name: "Violet", hex: "#7c3aed", digit: 7 },
    { name: "Gray", hex: "#6b7280", digit: 8 },
    { name: "White", hex: "#f8fafc", digit: 9 }
];

const RESISTOR_POOL = [
    { ohms: 100, label: "100 Ω", b1: 1, b2: 0, mul: 1 },
    { ohms: 220, label: "220 Ω", b1: 2, b2: 2, mul: 1 },
    { ohms: 330, label: "330 Ω", b1: 3, b2: 3, mul: 1 },
    { ohms: 470, label: "470 Ω", b1: 4, b2: 7, mul: 1 },
    { ohms: 1000, label: "1 kΩ", b1: 1, b2: 0, mul: 2 },
    { ohms: 2200, label: "2.2 kΩ", b1: 2, b2: 2, mul: 2 },
    { ohms: 4700, label: "4.7 kΩ", b1: 4, b2: 7, mul: 2 },
    { ohms: 10000, label: "10 kΩ", b1: 1, b2: 0, mul: 3 },
    { ohms: 22000, label: "22 kΩ", b1: 2, b2: 2, mul: 3 },
    { ohms: 47000, label: "47 kΩ", b1: 4, b2: 7, mul: 3 },
    { ohms: 100000, label: "100 kΩ", b1: 1, b2: 0, mul: 4 },
    { ohms: 1000000, label: "1 MΩ", b1: 1, b2: 0, mul: 5 }
];

const RLC_QUESTIONS = [
    {
        q: "Two 100 µF capacitors are connected in PARALLEL. What is the total capacitance?",
        badge: "CAPACITOR",
        options: ["50 µF", "100 µF", "200 µF", "400 µF"],
        answer: "200 µF",
        hint: "Parallel capacitors add directly: C_total = C1 + C2."
    },
    {
        q: "Two 100 µF capacitors are connected in SERIES. What is the total capacitance?",
        badge: "CAPACITOR",
        options: ["50 µF", "100 µF", "200 µF", "25 µF"],
        answer: "50 µF",
        hint: "Equal series capacitors halve: C_total = C / 2."
    },
    {
        q: "A ceramic capacitor is marked '104'. What is its capacitance?",
        badge: "CAP CODE",
        options: ["104 pF", "10 nF", "100 nF (0.1 µF)", "10 µF"],
        answer: "100 nF (0.1 µF)",
        hint: "10 × 10⁴ pF = 100,000 pF = 100 nF = 0.1 µF."
    },
    {
        q: "Two 10 mH inductors are wired in SERIES (no mutual coupling). Total inductance?",
        badge: "INDUCTOR",
        options: ["5 mH", "10 mH", "20 mH", "100 mH"],
        answer: "20 mH",
        hint: "Inductors in series add just like resistors: L_total = L1 + L2."
    },
    {
        q: "What happens to an inductor's reactance (X_L = 2πfL) as signal frequency increases?",
        badge: "INDUCTOR",
        options: ["It increases linearly", "It drops to zero", "It stays constant", "It becomes negative"],
        answer: "It increases linearly",
        hint: "Inductors oppose rapid current changes, so higher frequency = higher X_L."
    },
    {
        q: "What is the RC time constant τ for R = 10 kΩ and C = 100 µF?",
        badge: "RC TIMING",
        options: ["0.01 s", "0.1 s", "1.0 s", "10 s"],
        answer: "1.0 s",
        hint: "τ = R × C = 10,000 Ω × 0.0001 F = 1.0 second."
    },
    {
        q: "Why do engineers place a 1N4007 flyback diode across a relay or DC motor coil?",
        badge: "INDUCTOR + DIODE",
        options: [
            "To double the motor RPM",
            "To clamp reverse inductive voltage spikes when switching off",
            "To convert AC to 12V DC",
            "To increase coil inductance"
        ],
        answer: "To clamp reverse inductive voltage spikes when switching off",
        hint: "When coil current stops suddenly, V = L(dI/dt) creates a high-voltage spike."
    },
    {
        q: "A ceramic capacitor is marked '472'. What is its value?",
        badge: "CAP CODE",
        options: ["472 pF", "4.7 nF", "47 nF", "4.7 µF"],
        answer: "4.7 nF",
        hint: "47 × 10² pF = 4,700 pF = 4.7 nF."
    }
];

const SYMBOL_QUESTIONS = [
    {
        name: "Inductor (Coil)",
        svg: (
            <svg viewBox="0 0 120 48" className="arcade-sym-svg">
                <path d="M 10 26 L 26 26 A 8 9 0 0 1 42 26 A 8 9 0 0 1 58 26 A 8 9 0 0 1 74 26 A 8 9 0 0 1 90 26 L 110 26" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
            </svg>
        ),
        options: ["Inductor (Coil)", "Potentiometer", "Electrolytic Capacitor", "Zener Diode"],
        hint: "Looping coil turns represent magnetic flux storage in an inductor."
    },
    {
        name: "1N4007 Rectifier Diode",
        svg: (
            <svg viewBox="0 0 120 48" className="arcade-sym-svg">
                <line x1="14" y1="24" x2="46" y2="24" stroke="#f8fafc" strokeWidth="2.5" />
                <polygon points="46,12 72,24 46,36" fill="rgba(56,189,248,0.2)" stroke="#38bdf8" strokeWidth="2.5" />
                <line x1="72" y1="12" x2="72" y2="36" stroke="#f8fafc" strokeWidth="3" />
                <line x1="72" y1="24" x2="106" y2="24" stroke="#f8fafc" strokeWidth="2.5" />
            </svg>
        ),
        options: ["1N4007 Rectifier Diode", "Ceramic Capacitor", "NPN Transistor", "SPDT Relay"],
        hint: "Triangle points from Anode (+) to Cathode (−) bar."
    },
    {
        name: "N-Channel MOSFET",
        svg: (
            <svg viewBox="0 0 120 64" className="arcade-sym-svg">
                <circle cx="64" cy="32" r="22" fill="none" stroke="#38bdf8" strokeWidth="2" />
                <line x1="16" y1="32" x2="48" y2="32" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="48" y1="18" x2="48" y2="46" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="56" y1="16" x2="56" y2="24" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="56" y1="28" x2="56" y2="36" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="56" y1="40" x2="56" y2="48" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="56" y1="20" x2="82" y2="20" stroke="#f8fafc" strokeWidth="2" />
                <line x1="82" y1="8" x2="82" y2="20" stroke="#f8fafc" strokeWidth="2" />
                <line x1="56" y1="44" x2="82" y2="44" stroke="#f8fafc" strokeWidth="2" />
                <line x1="82" y1="44" x2="82" y2="56" stroke="#f8fafc" strokeWidth="2" />
            </svg>
        ),
        options: ["N-Channel MOSFET", "NE555 Timer", "Polarized Capacitor", "Photoresistor (LDR)"],
        hint: "Insulated Gate vertical line with broken Drain-Source channel."
    },
    {
        name: "Potentiometer",
        svg: (
            <svg viewBox="0 0 120 56" className="arcade-sym-svg">
                <path d="M 16 36 L 30 36 L 36 22 L 46 46 L 56 22 L 66 46 L 76 22 L 84 36 L 104 36" fill="none" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="60" y1="8" x2="60" y2="24" stroke="#ff8a00" strokeWidth="2.5" />
                <polygon points="55,21 65,21 60,29" fill="#ff8a00" />
            </svg>
        ),
        options: ["Potentiometer", "Fixed Resistor", "Thermistor", "Inductor"],
        hint: "A resistor zig-zag with an adjustable wiper arrow."
    },
    {
        name: "Electrolytic Capacitor",
        svg: (
            <svg viewBox="0 0 120 56" className="arcade-sym-svg">
                <line x1="16" y1="28" x2="50" y2="28" stroke="#f8fafc" strokeWidth="2.5" />
                <line x1="50" y1="12" x2="50" y2="44" stroke="#f8fafc" strokeWidth="3.5" />
                <path d="M 66 12 C 58 20, 58 36, 66 44" fill="none" stroke="#38bdf8" strokeWidth="3.5" />
                <line x1="62" y1="28" x2="104" y2="28" stroke="#f8fafc" strokeWidth="2.5" />
                <text x="36" y="18" fill="#ef4444" fontSize="14" fontWeight="bold">+</text>
            </svg>
        ),
        options: ["Electrolytic Capacitor", "Ceramic Capacitor", "Crystal Oscillator", "Battery Cell"],
        hint: "One straight plate (+) and one curved plate (−) indicate polarity."
    },
    {
        name: "Photoresistor (LDR)",
        svg: (
            <svg viewBox="0 0 120 56" className="arcade-sym-svg">
                <circle cx="60" cy="30" r="18" fill="none" stroke="#38bdf8" strokeWidth="2" />
                <path d="M 16 30 L 36 30 L 42 22 L 50 38 L 58 22 L 66 38 L 74 22 L 80 30 L 104 30" fill="none" stroke="#f8fafc" strokeWidth="2.2" />
                <line x1="34" y1="6" x2="46" y2="16" stroke="#facc15" strokeWidth="2" />
                <line x1="46" y1="4" x2="58" y2="14" stroke="#facc15" strokeWidth="2" />
            </svg>
        ),
        options: ["Photoresistor (LDR)", "LED", "LM358 Op-Amp", "Buzzer"],
        hint: "Incoming light arrows aimed at a resistor inside a circle."
    }
];

const MNA_PUZZLES = [
    {
        id: "led-9v",
        title: "Save the Red LED (9V Rail)",
        prompt: "You have a 9V battery and a Red LED (Vf = 2.0V). Pick the series resistor that keeps LED current safely between 12 mA and 22 mA.",
        choices: [47, 220, 470, 2200],
        evaluate: (r) => {
            const res = solveMnaDc({
                nodeCount: 3,
                voltageSources: [{ p: 1, n: 0, v: 9 }],
                resistors: [{ n1: 1, n2: 2, r }],
                diodes: [{ anode: 2, cathode: 0, vf: 2.0, rOn: 15, isLed: true }]
            });
            const vLed = res.nodeVoltages[2] || 0;
            const iMa = ((9 - vLed) / r) * 1000;
            const ok = iMa >= 12 && iMa <= 22;
            return {
                ok,
                detail: `MNA Result: I_LED = ${iMa.toFixed(1)} mA, V_LED = ${vLed.toFixed(2)} V`,
                feedback: iMa > 25 ? "Too much current — LED burned out!" : iMa < 10 ? "Too dim — current is under 10 mA." : "Perfect! Safe brightness (12–22 mA)."
            };
        }
    },
    {
        id: "div-3v3",
        title: "ESP32 3.3V Logic Level Divider",
        prompt: "Step down a 5.0V sensor signal using R1 = 1.7 kΩ (top). Pick R2 (bottom to GND) to produce ~3.3V at the ADC pin (3.1V–3.5V).",
        choices: [1000, 3300, 10000, 470],
        evaluate: (r2) => {
            const res = solveMnaDc({
                nodeCount: 3,
                voltageSources: [{ p: 1, n: 0, v: 5.0 }],
                resistors: [
                    { n1: 1, n2: 2, r: 1700 },
                    { n1: 2, n2: 0, r: r2 }
                ]
            });
            const vOut = res.nodeVoltages[2] || 0;
            const ok = vOut >= 3.1 && vOut <= 3.5;
            return {
                ok,
                detail: `MNA Result: V_out = ${vOut.toFixed(2)} V`,
                feedback: ok ? "Spot on! Safe 3.3V logic level for ESP32 GPIO." : vOut > 3.5 ? "Too high! Over 3.6V can damage ESP32 GPIO." : "Too low for a reliable HIGH logic threshold."
            };
        }
    },
    {
        id: "led-5v",
        title: "Arduino 5V Pin LED Limiter",
        prompt: "Driving a Blue LED (Vf = 3.0V) from a 5V Arduino pin. Choose the resistor that delivers 8 mA to 15 mA.",
        choices: [47, 220, 1000, 10000],
        evaluate: (r) => {
            const res = solveMnaDc({
                nodeCount: 3,
                voltageSources: [{ p: 1, n: 0, v: 5.0 }],
                resistors: [{ n1: 1, n2: 2, r }],
                diodes: [{ anode: 2, cathode: 0, vf: 3.0, rOn: 15, isLed: true }]
            });
            const vLed = res.nodeVoltages[2] || 0;
            const iMa = ((5.0 - vLed) / r) * 1000;
            const ok = iMa >= 8 && iMa <= 15;
            return {
                ok,
                detail: `MNA Result: I_LED = ${iMa.toFixed(1)} mA`,
                feedback: ok ? "Clean! Ideal current for an Arduino Uno GPIO." : iMa > 20 ? "Overloads Arduino pin (>20 mA)!" : "Too weak — increase current by lowering R."
            };
        }
    }
];

function loadHighScores() {
    try {
        const raw = localStorage.getItem(HIGH_SCORE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

export default function ComponentArcade() {
    const [mode, setMode] = useState("resistor"); // resistor | rlc | symbols | mna
    const [score, setScore] = useState(0);
    const [streak, setStreak] = useState(0);
    const [highScores, setHighScores] = useState(() => loadHighScores());
    const [feedback, setFeedback] = useState(null); // { ok, msg }

    // Resistor Sprint State
    const [timeLeft, setTimeLeft] = useState(45);
    const [sprintActive, setSprintActive] = useState(false);
    const [resIdx, setResIdx] = useState(1);

    // RLC & Symbols & MNA Indices
    const [rlcIdx, setRlcIdx] = useState(0);
    const [symIdx, setSymIdx] = useState(0);
    const [mnaIdx, setMnaIdx] = useState(0);
    const [mnaResult, setMnaResult] = useState(null);

    const recordHigh = (gameMode, nextScore) => {
        setHighScores((prev) => {
            const best = Math.max(prev[gameMode] || 0, nextScore);
            const updated = { ...prev, [gameMode]: best };
            try {
                localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(updated));
            } catch {}
            return updated;
        });
    };

    const switchMode = (nextMode) => {
        setMode(nextMode);
        setScore(0);
        setStreak(0);
        setFeedback(null);
        setSprintActive(false);
        setTimeLeft(45);
        setMnaResult(null);
    };

    useEffect(() => {
        if (mode !== "resistor" || !sprintActive) return;
        if (timeLeft <= 0) {
            setSprintActive(false);
            recordHigh("resistor", score);
            return;
        }
        const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
        return () => clearTimeout(t);
    }, [mode, sprintActive, timeLeft, score]);

    const currentResistor = RESISTOR_POOL[resIdx % RESISTOR_POOL.length];
    const resistorChoices = useMemo(() => {
        const others = RESISTOR_POOL.filter((r) => r.ohms !== currentResistor.ohms)
            .sort(() => 0.5 - Math.random())
            .slice(0, 3);
        return [currentResistor, ...others].sort((a, b) => a.ohms - b.ohms);
    }, [currentResistor]);

    const handleResistorGuess = (choice) => {
        if (!sprintActive) setSprintActive(true);
        if (choice.ohms === currentResistor.ohms) {
            const nextStreak = streak + 1;
            const pts = 10 * Math.min(4, nextStreak);
            const nextScore = score + pts;
            setStreak(nextStreak);
            setScore(nextScore);
            recordHigh("resistor", nextScore);
            setFeedback({ ok: true, msg: `Correct! +${pts} pts (${nextStreak}x streak)` });
            setResIdx((i) => (i + 1 + Math.floor(Math.random() * 4)) % RESISTOR_POOL.length);
        } else {
            setStreak(0);
            setFeedback({ ok: false, msg: `Oops! That was ${currentResistor.label}.` });
        }
    };

    const currentRlc = RLC_QUESTIONS[rlcIdx % RLC_QUESTIONS.length];
    const handleRlcGuess = (opt) => {
        if (opt === currentRlc.answer) {
            const nextStreak = streak + 1;
            const nextScore = score + 15 * Math.min(3, nextStreak);
            setStreak(nextStreak);
            setScore(nextScore);
            recordHigh("rlc", nextScore);
            setFeedback({ ok: true, msg: `Correct! ${currentRlc.hint}` });
            setRlcIdx((i) => (i + 1) % RLC_QUESTIONS.length);
        } else {
            setStreak(0);
            setFeedback({ ok: false, msg: `Hint: ${currentRlc.hint}` });
        }
    };

    const currentSym = SYMBOL_QUESTIONS[symIdx % SYMBOL_QUESTIONS.length];
    const handleSymGuess = (opt) => {
        if (opt === currentSym.name) {
            const nextStreak = streak + 1;
            const nextScore = score + 15 * Math.min(3, nextStreak);
            setStreak(nextStreak);
            setScore(nextScore);
            recordHigh("symbols", nextScore);
            setFeedback({ ok: true, msg: `Nailed it! ${currentSym.hint}` });
            setSymIdx((i) => (i + 1) % SYMBOL_QUESTIONS.length);
        } else {
            setStreak(0);
            setFeedback({ ok: false, msg: `Hint: ${currentSym.hint}` });
        }
    };

    const currentMna = MNA_PUZZLES[mnaIdx % MNA_PUZZLES.length];
    const handleMnaChoice = (val) => {
        const res = currentMna.evaluate(val);
        setMnaResult({ val, ...res });
        if (res.ok) {
            const nextScore = score + 25;
            setScore(nextScore);
            setStreak((s) => s + 1);
            recordHigh("mna", nextScore);
            setFeedback({ ok: true, msg: `${res.detail} — ${res.feedback}` });
        } else {
            setStreak(0);
            setFeedback({ ok: false, msg: `${res.detail} — ${res.feedback}` });
        }
    };

    return (
        <div className="arcade-shell">
            {/* Top Mode Selector + Live Scoreboard */}
            <div className="arcade-topbar">
                <div className="arcade-modes">
                    <button type="button" className={mode === "resistor" ? "active" : ""} onClick={() => switchMode("resistor")}>
                        <i className="ri-palette-line"></i> Resistor Sprint
                    </button>
                    <button type="button" className={mode === "rlc" ? "active" : ""} onClick={() => switchMode("rlc")}>
                        <i className="ri-pulse-line"></i> R / L / C Lab
                    </button>
                    <button type="button" className={mode === "symbols" ? "active" : ""} onClick={() => switchMode("symbols")}>
                        <i className="ri-git-commit-line"></i> Symbol Blitz
                    </button>
                    <button type="button" className={mode === "mna" ? "active" : ""} onClick={() => switchMode("mna")}>
                        <i className="ri-flashlight-line"></i> Save the Circuit (MNA)
                    </button>
                </div>

                <div className="arcade-score-pills font-mono">
                    {mode === "resistor" && (
                        <span className={`arc-pill ${timeLeft <= 10 ? "warn" : ""}`}>
                            <i className="ri-timer-line"></i> {timeLeft}s
                        </span>
                    )}
                    <span className="arc-pill">
                        <i className="ri-fire-line" style={{ color: "#ff8a00" }}></i> {streak}x
                    </span>
                    <span className="arc-pill">
                        <i className="ri-trophy-line" style={{ color: "#fbbf24" }}></i> {score} pts
                    </span>
                    <span className="arc-pill best">
                        BEST: {highScores[mode] || 0}
                    </span>
                </div>
            </div>

            {/* Active Game Stage */}
            <motion.div
                key={mode}
                className="arcade-stage"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
            >
                {mode === "resistor" && (
                    <div className="arcade-card">
                        <span className="arc-kicker font-mono">4-BAND EIA RESISTOR COLOR DECODER</span>
                        <h2>Identify the Resistance Value</h2>

                        <div className="resistor-visual-box">
                            <svg viewBox="0 0 320 100" className="resistor-hero-svg">
                                <line x1="10" y1="50" x2="72" y2="50" stroke="#94a3b8" strokeWidth="6" />
                                <line x1="248" y1="50" x2="310" y2="50" stroke="#94a3b8" strokeWidth="6" />
                                <rect x="70" y="24" width="180" height="52" rx="14" fill="#d6b384" stroke="#92400e" strokeWidth="2" />
                                <rect x="96" y="24" width="16" height="52" fill={BAND_COLORS[currentResistor.b1].hex} />
                                <rect x="130" y="24" width="16" height="52" fill={BAND_COLORS[currentResistor.b2].hex} />
                                <rect x="164" y="24" width="16" height="52" fill={BAND_COLORS[currentResistor.mul].hex} />
                                <rect x="212" y="24" width="14" height="52" fill="#eab308" />
                            </svg>
                            <div className="band-legend font-mono">
                                <span>1: {BAND_COLORS[currentResistor.b1].name}</span>
                                <span>2: {BAND_COLORS[currentResistor.b2].name}</span>
                                <span>× {BAND_COLORS[currentResistor.mul].name}</span>
                                <span>±5% Gold</span>
                            </div>
                        </div>

                        <div className="arcade-options-grid">
                            {resistorChoices.map((c) => (
                                <button key={c.ohms} type="button" className="arc-opt-btn" onClick={() => handleResistorGuess(c)}>
                                    {c.label}
                                </button>
                            ))}
                        </div>

                        {timeLeft === 0 && (
                            <button
                                type="button"
                                className="arc-next-btn"
                                onClick={() => {
                                    setTimeLeft(45);
                                    setScore(0);
                                    setStreak(0);
                                    setSprintActive(true);
                                    setFeedback(null);
                                }}
                            >
                                Play Again (45s Sprint)
                            </button>
                        )}
                    </div>
                )}

                {mode === "rlc" && (
                    <div className="arcade-card">
                        <span className="arc-kicker font-mono">{currentRlc.badge} CHALLENGE</span>
                        <h2>{currentRlc.q}</h2>
                        <div className="arcade-options-grid">
                            {currentRlc.options.map((opt) => (
                                <button key={opt} type="button" className="arc-opt-btn" onClick={() => handleRlcGuess(opt)}>
                                    {opt}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {mode === "symbols" && (
                    <div className="arcade-card">
                        <span className="arc-kicker font-mono">IEEE SCHEMATIC SYMBOL BLITZ</span>
                        <h2>Which electronic component is this?</h2>
                        <div className="symbol-preview-box">{currentSym.svg}</div>
                        <div className="arcade-options-grid">
                            {currentSym.options.map((opt) => (
                                <button key={opt} type="button" className="arc-opt-btn" onClick={() => handleSymGuess(opt)}>
                                    {opt}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {mode === "mna" && (
                    <div className="arcade-card">
                        <span className="arc-kicker font-mono">LIVE MNA PHYSICS PUZZLE</span>
                        <h2>{currentMna.title}</h2>
                        <p className="arc-prompt">{currentMna.prompt}</p>
                        <div className="arcade-options-grid">
                            {currentMna.choices.map((val) => (
                                <button
                                    key={val}
                                    type="button"
                                    className={`arc-opt-btn ${mnaResult?.val === val ? (mnaResult.ok ? "ok" : "bad") : ""}`}
                                    onClick={() => handleMnaChoice(val)}
                                >
                                    {val >= 1000 ? `${val / 1000} kΩ` : `${val} Ω`}
                                </button>
                            ))}
                        </div>
                        {mnaResult?.ok && (
                            <button
                                type="button"
                                className="arc-next-btn"
                                onClick={() => {
                                    setMnaIdx((i) => (i + 1) % MNA_PUZZLES.length);
                                    setMnaResult(null);
                                    setFeedback(null);
                                }}
                            >
                                Next Circuit Puzzle →
                            </button>
                        )}
                    </div>
                )}

                {feedback && (
                    <div className={`arcade-feedback ${feedback.ok ? "ok" : "bad"}`}>
                        <i className={feedback.ok ? "ri-checkbox-circle-fill" : "ri-error-warning-fill"}></i>
                        <span>{feedback.msg}</span>
                    </div>
                )}
            </motion.div>
        </div>
    );
}
