import "./DroneFlightHud.css";
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function DroneFlightHud({
    isOpen,
    onClose,
    components = [],
    isSimulating = false,
    onUpdateComponent,
    onAddComponent,
    onSpawnDroneBench
}) {
    const [armed, setArmed] = useState(false);
    const [throttlePct, setThrottlePct] = useState(0); // 0..100%
    const [pitch, setPitch] = useState(0); // -45..45 deg
    const [roll, setRoll] = useState(0);   // -45..45 deg
    const [yaw, setYaw] = useState(0);     // -30..30 deg

    const bldcMotors = useMemo(() => components.filter(c => c.type === "motor-bldc"), [components]);
    const escs = useMemo(() => components.filter(c => c.type === "esc-30a"), [components]);
    const imus = useMemo(() => components.filter(c => c.type === "sensor-mpu6050"), [components]);
    const lipos = useMemo(() => components.filter(c => c.type === "battery-lipo"), [components]);
    const oleds = useMemo(() => components.filter(c => c.type?.startsWith("oled")), [components]);

    const packVoltage = lipos.length > 0 ? (lipos[0].voltage || 11.1) : 11.1;

    // Real X-Quadcopter Mixer (0..100% per motor)
    const motorMix = useMemo(() => {
        if (!armed) {
            return [
                { id: "M1 FL (CW)", pct: 0, rpm: 0, thrustG: 0 },
                { id: "M2 FR (CCW)", pct: 0, rpm: 0, thrustG: 0 },
                { id: "M3 RL (CCW)", pct: 0, rpm: 0, thrustG: 0 },
                { id: "M4 RR (CW)", pct: 0, rpm: 0, thrustG: 0 }
            ];
        }
        const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
        const pTerm = pitch * 0.45;
        const rTerm = roll * 0.45;
        const yTerm = yaw * 0.4;

        const raw = [
            { id: "M1 FL (CW)", pct: clamp(throttlePct + pTerm + rTerm - yTerm) },
            { id: "M2 FR (CCW)", pct: clamp(throttlePct + pTerm - rTerm + yTerm) },
            { id: "M3 RL (CCW)", pct: clamp(throttlePct - pTerm + rTerm + yTerm) },
            { id: "M4 RR (CW)", pct: clamp(throttlePct - pTerm - rTerm - yTerm) }
        ];

        return raw.map(m => {
            const rpm = Math.round((m.pct / 100) * 22000);
            const thrustG = Math.round((rpm / 22000) * 850);
            return { ...m, rpm, thrustG };
        });
    }, [armed, throttlePct, pitch, roll, yaw]);

    const totalThrustG = motorMix.reduce((sum, m) => sum + m.thrustG, 0);
    const avgRpm = Math.round(motorMix.reduce((sum, m) => sum + m.rpm, 0) / 4);
    const throttleUs = armed ? Math.round(1000 + (throttlePct / 100) * 1000) : 1000;

    // Sync Flight Lab controls -> canvas components (throttled cleanly via effect)
    useEffect(() => {
        if (!isOpen || !onUpdateComponent) return;

        bldcMotors.forEach((m, idx) => {
            const targetRpm = armed ? motorMix[idx % 4].rpm : 0;
            if ((m.rpm || 0) !== targetRpm) {
                onUpdateComponent(m.id, { rpm: targetRpm });
            }
        });

        escs.forEach((e) => {
            if ((e.throttleUs || 1000) !== throttleUs) {
                onUpdateComponent(e.id, { throttleUs });
            }
        });

        imus.forEach((imu) => {
            if ((imu.pitch || 0) !== pitch || (imu.roll || 0) !== roll) {
                onUpdateComponent(imu.id, { pitch, roll });
            }
        });

        const hasDroneParts = bldcMotors.length > 0 || escs.length > 0 || imus.length > 0 || armed || throttlePct > 0 || pitch !== 0 || roll !== 0 || yaw !== 0;
        if (hasDroneParts && oleds.length > 0) {
            const nextSig = `${armed}|${throttlePct}|${throttleUs}|${avgRpm}|${totalThrustG}|${pitch}|${roll}|${yaw}|${packVoltage.toFixed(1)}`;
            const hudCmds = [
                { op: "text", x: 4, y: 2, size: 1, c: 1, text: armed ? "QUAD: ARMED" : "QUAD: DISARMED" },
                { op: "line", x0: 0, y0: 15, x1: 128, y1: 15, c: 1 },
                { op: "text", x: 4, y: 18, size: 1, c: 1, text: `THR: ${throttlePct}%  ${throttleUs}us` },
                { op: "text", x: 4, y: 30, size: 1, c: 1, text: `AVG RPM: ${avgRpm}` },
                { op: "text", x: 4, y: 42, size: 1, c: 1, text: `LIFT: ${totalThrustG}g  ${packVoltage.toFixed(1)}V` },
                { op: "text", x: 4, y: 54, size: 1, c: 1, text: `P:${pitch} R:${roll} Y:${yaw}` }
            ];
            oleds.forEach((oled) => {
                if (oled.oledHudSig !== nextSig) {
                    onUpdateComponent(oled.id, {
                        oledHudSig: nextSig,
                        oledHudCmds: hudCmds
                    });
                }
            });
        }
    }, [isOpen, armed, throttlePct, throttleUs, avgRpm, totalThrustG, pitch, roll, yaw, packVoltage, motorMix, bldcMotors, escs, imus, oleds, onUpdateComponent]);

    useEffect(() => {
        if (isOpen || !onUpdateComponent || oleds.length === 0) return;
        oleds.forEach((oled) => {
            if (oled.oledHudCmds || oled.oledHudSig) {
                onUpdateComponent(oled.id, { oledHudCmds: null, oledHudSig: null });
            }
        });
    }, [isOpen, oleds, onUpdateComponent]);

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                className="drone-hud-dock"
                initial={{ opacity: 0, x: 30, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 30, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
            >
                <div className="drone-hud-header">
                    <div className="drone-hud-title">
                        <i className="ri-flight-takeoff-line"></i>
                        <span>Drone Flight Lab</span>
                        <span className="drone-hud-badge">HUD</span>
                    </div>
                    <button className="drone-hud-close" onClick={onClose} title="Close Drone Flight Lab">
                        <i className="ri-close-line"></i>
                    </button>
                </div>

                <div className="drone-hud-body">
                    {/* Arm / Disarm + Quick Spawn */}
                    <div className="drone-arm-row">
                        <div>
                            <div style={{ fontSize: 11.5, fontWeight: 800, color: armed ? "#f87171" : "#94a3b8" }}>
                                {armed ? "MOTORS ARMED" : "SYSTEM DISARMED"}
                            </div>
                            <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace" }}>
                                {bldcMotors.length} BLDC • {escs.length} ESC • {imus.length} IMU
                            </div>
                        </div>
                        <button
                            type="button"
                            className={`drone-arm-btn ${armed ? "armed" : "disarmed"}`}
                            onClick={() => {
                                if (armed) {
                                    setArmed(false);
                                    setThrottlePct(0);
                                } else {
                                    setArmed(true);
                                    if (throttlePct === 0) setThrottlePct(25);
                                }
                            }}
                        >
                            <i className={armed ? "ri-shut-down-line" : "ri-play-circle-line"}></i>
                            {armed ? "DISARM" : "ARM"}
                        </button>
                    </div>

                    {/* Telemetry Strip */}
                    <div className="drone-telemetry-strip">
                        <div className="drone-stat-box">
                            <div className="drone-stat-label">LiPo Pack</div>
                            <div className="drone-stat-val" style={{ color: "#facc15" }}>{packVoltage.toFixed(1)}V</div>
                        </div>
                        <div className="drone-stat-box">
                            <div className="drone-stat-label">Avg RPM</div>
                            <div className="drone-stat-val">{avgRpm.toLocaleString()}</div>
                        </div>
                        <div className="drone-stat-box">
                            <div className="drone-stat-label">Total Lift</div>
                            <div className="drone-stat-val" style={{ color: "#4ade80" }}>{totalThrustG}g</div>
                        </div>
                    </div>

                    {/* Quick Add Drone Parts Toolbar (Always Accessible) */}
                    <div className="drone-section-card">
                        <div className="drone-section-head">
                            <span>Add Drone Parts</span>
                            {onSpawnDroneBench && (
                                <button
                                    type="button"
                                    onClick={onSpawnDroneBench}
                                    style={{ background: "rgba(245, 158, 11, 0.18)", border: "1px solid rgba(245, 158, 11, 0.4)", color: "#fbbf24", borderRadius: 5, padding: "2px 7px", fontSize: 10, cursor: "pointer", fontWeight: 700 }}
                                >
                                    + Full Quad Drone
                                </button>
                            )}
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                            {[
                                { type: "esp32-devkit", name: "ESP32 Flight Controller", label: "+ ESP32 FC", extra: {} },
                                { type: "motor-bldc", name: "2205 2300KV BLDC", label: "+ BLDC", extra: { rpm: 0 } },
                                { type: "esc-30a", name: "30A BLDC ESC", label: "+ 30A ESC", extra: { throttleUs: 1000 } },
                                { type: "battery-lipo", name: "3S 11.1V LiPo", label: "+ 3S LiPo", extra: { voltage: 11.1 } },
                                { type: "sensor-mpu6050", name: "MPU-6050 IMU", label: "+ MPU-6050", extra: { pitch: 0, roll: 0 } },
                                { type: "oled-ssd1306", name: "OLED 128x64", label: "+ OLED", extra: {} },
                                { type: "buzzer", name: "Piezo Buzzer", label: "+ Buzzer", extra: {} }
                            ].map(part => (
                                <button
                                    key={part.type}
                                    type="button"
                                    onClick={() => onAddComponent && onAddComponent({ type: part.type, name: part.name, ...part.extra })}
                                    style={{
                                        background: "rgba(56, 189, 248, 0.12)",
                                        border: "1px solid rgba(56, 189, 248, 0.3)",
                                        color: "#e2e8f0",
                                        borderRadius: 6,
                                        padding: "4px 8px",
                                        fontSize: 10.5,
                                        fontWeight: 700,
                                        cursor: "pointer"
                                    }}
                                >
                                    {part.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* RC Throttle & Yaw */}
                    <div className="drone-section-card">
                        <div className="drone-section-head">
                            <span>RC Throttle & Yaw</span>
                            <span style={{ color: "#38bdf8", fontFamily: "monospace" }}>{throttleUs}µs</span>
                        </div>
                        <div className="drone-slider-row">
                            <div className="drone-slider-label">
                                <span>Throttle</span>
                                <b>{throttlePct}%</b>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={throttlePct}
                                onChange={(e) => setThrottlePct(Number(e.target.value))}
                            />
                        </div>
                        <div className="drone-slider-row">
                            <div className="drone-slider-label">
                                <span>Yaw Rudder</span>
                                <b>{yaw}°</b>
                            </div>
                            <input
                                type="range"
                                min="-30"
                                max="30"
                                value={yaw}
                                onChange={(e) => setYaw(Number(e.target.value))}
                            />
                        </div>
                    </div>

                    {/* Artificial Attitude Horizon + MPU-6050 Tilt */}
                    <div className="drone-section-card">
                        <div className="drone-section-head">
                            <span>Attitude Horizon (MPU-6050)</span>
                            <button
                                type="button"
                                onClick={() => { setPitch(0); setRoll(0); setYaw(0); }}
                                style={{ background: "rgba(56,189,248,0.15)", border: "1px solid rgba(56,189,248,0.35)", color: "#38bdf8", borderRadius: 5, padding: "2px 7px", fontSize: 10, cursor: "pointer", fontWeight: 700 }}
                            >
                                Level 0°
                            </button>
                        </div>
                        <div className="drone-horizon-wrap">
                            {/* Artificial Horizon SVG */}
                            <svg viewBox="0 0 80 80" width="76" height="76" style={{ borderRadius: "50%", border: "2px solid #334155", background: "#0284c7", flexShrink: 0, overflow: "hidden" }}>
                                <defs>
                                    <clipPath id="hud-horizon-clip">
                                        <circle cx="40" cy="40" r="38" />
                                    </clipPath>
                                </defs>
                                <g clipPath="url(#hud-horizon-clip)">
                                    <g transform={`translate(0, ${pitch * 0.7}) rotate(${-roll}, 40, 40)`}>
                                        <rect x="-30" y="-40" width="140" height="80" fill="#0284c7" />
                                        <rect x="-30" y="40" width="140" height="80" fill="#78350f" />
                                        <line x1="-30" y1="40" x2="110" y2="40" stroke="#f8fafc" strokeWidth="1.5" />
                                    </g>
                                    {/* Fixed Aircraft Crosshair */}
                                    <path d="M 22 40 L 34 40 L 37 44 M 58 40 L 46 40 L 43 44" stroke="#facc15" strokeWidth="2" fill="none" strokeLinecap="round" />
                                    <circle cx="40" cy="40" r="2" fill="#facc15" />
                                </g>
                            </svg>

                            <div className="drone-slider-col">
                                <div className="drone-slider-row">
                                    <div className="drone-slider-label">
                                        <span>Pitch</span>
                                        <b>{pitch}°</b>
                                    </div>
                                    <input type="range" min="-45" max="45" value={pitch} onChange={(e) => setPitch(Number(e.target.value))} />
                                </div>
                                <div className="drone-slider-row">
                                    <div className="drone-slider-label">
                                        <span>Roll</span>
                                        <b>{roll}°</b>
                                    </div>
                                    <input type="range" min="-45" max="45" value={roll} onChange={(e) => setRoll(Number(e.target.value))} />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 4-Motor Thrust Mixer */}
                    <div className="drone-section-card">
                        <div className="drone-section-head">
                            <span>Quad X Motor Mixer</span>
                            <span style={{ color: isSimulating ? "#4ade80" : "#94a3b8" }}>
                                {isSimulating ? "LIVE SIM" : "BENCH TEST"}
                            </span>
                        </div>
                        <div className="drone-motor-grid">
                            {motorMix.map(m => (
                                <div key={m.id} className="drone-motor-card">
                                    <div className="drone-motor-top">
                                        <span style={{ color: "#e2e8f0" }}>{m.id}</span>
                                        <span style={{ color: "#38bdf8", fontFamily: "monospace" }}>{m.pct}%</span>
                                    </div>
                                    <div className="drone-motor-bar-bg">
                                        <div className="drone-motor-bar-fill" style={{ width: `${m.pct}%` }} />
                                    </div>
                                    <div style={{ fontSize: 9.5, color: "#94a3b8", fontFamily: "monospace", marginTop: 3 }}>
                                        {m.rpm.toLocaleString()} RPM • {m.thrustG}g
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
