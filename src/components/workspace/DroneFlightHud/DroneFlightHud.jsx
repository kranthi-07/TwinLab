import "./DroneFlightHud.css";
import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { soundManager } from "../../../utils/audioManager";
import { getComponentTerminalPoints } from "../../../utils/componentGeometry";

export default function DroneFlightHud({
    isOpen,
    onClose,
    components = [],
    wires = [],
    isSimulating = false,
    onToggleSimulation,
    onUpdateComponent,
    onAddComponent,
    onSpawnDroneBench
}) {
    const [armed, setArmed] = useState(false);
    const [throttlePct, setThrottlePct] = useState(0); // 0..100%
    const [pitch, setPitch] = useState(0); // -45..45 deg (negative = forward/front)
    const [roll, setRoll] = useState(0);   // -45..45 deg (positive = right)
    const [yaw, setYaw] = useState(0);     // -30..30 deg/s
    const [showFpv, setShowFpv] = useState(false);

    // Live simulated 3D flight position for the Flight Map
    const [flightState, setFlightState] = useState({
        x: 0,        // -100..100 (left/right)
        y: 0,        // -100..100 (back/front)
        alt: 0,      // 0..50 meters (up/down)
        heading: 0,  // 0..359 deg
        speed: 0,    // m/s
        trail: [{ x: 0, y: 0 }]
    });

    const leftPadRef = useRef(null);
    const rightPadRef = useRef(null);
    const [draggingPad, setDraggingPad] = useState(null); // "left" | "right" | null

    // Automatically disarm and zero throttle/attitude if simulation is stopped without disarming
    useEffect(() => {
        if (!isSimulating) {
            setArmed(false);
            setThrottlePct(0);
            setPitch(0);
            setRoll(0);
            setYaw(0);
        }
    }, [isSimulating]);

    const bldcMotors = useMemo(() => components.filter(c => c.type === "motor-bldc"), [components]);
    const escs = useMemo(() => components.filter(c => c.type === "esc-30a"), [components]);
    const imus = useMemo(() => components.filter(c => c.type === "sensor-mpu6050"), [components]);
    const lipos = useMemo(() => components.filter(c => c.type === "battery-lipo"), [components]);
    const oleds = useMemo(() => components.filter(c => c.type?.startsWith("oled")), [components]);
    const buzzers = useMemo(() => components.filter(c => c.type === "buzzer"), [components]);
    const cameras = useMemo(() => components.filter(c => c.type === "camera-fpv"), [components]);

    const triggerBuzzerChirp = (freq = 2600, durationMs = 260) => {
        const wiredBuzzers = buzzers.filter((b) => {
            const pts = getComponentTerminalPoints(b);
            return pts.some((pt) =>
                wires.some((w) => (w.points || []).some((wp) => Math.hypot(wp.x - pt.x, wp.y - pt.y) <= 12))
            );
        });
        if (wiredBuzzers.length === 0) return;

        const chirpId = wiredBuzzers[0].id;
        const secondFreq = freq >= 2000 ? freq + 550 : Math.max(600, freq - 500);
        soundManager.startBuzzer(chirpId, freq);
        setTimeout(() => soundManager.startBuzzer(chirpId, secondFreq), Math.round(durationMs * 0.45));
        setTimeout(() => soundManager.stopBuzzer(chirpId), durationMs);

        if (onUpdateComponent) {
            wiredBuzzers.forEach((b) => onUpdateComponent(b.id, { isBeeping: true, toneFreq: freq }));
            setTimeout(() => {
                wiredBuzzers.forEach((b) => onUpdateComponent(b.id, { isBeeping: false }));
            }, durationMs);
        }
    };

    const packVoltage = lipos.length > 0 ? (lipos[0].voltage || 11.1) : 0;

    // Build real wire connectivity map across all components
    const hardwareStatus = useMemo(() => {
        const hasWireNearPt = (pt) =>
            wires.some((w) => (w.points || []).some((wp) => Math.hypot(wp.x - pt.x, wp.y - pt.y) <= 14));

        const areCompsWiredTogether = (compA, compB) => {
            const ptsA = getComponentTerminalPoints(compA);
            const ptsB = getComponentTerminalPoints(compB);
            return wires.some((w) => {
                const wPts = w.points || [];
                if (wPts.length < 2) return false;
                const p0 = wPts[0];
                const p1 = wPts[wPts.length - 1];
                const a0 = ptsA.some((pt) => Math.hypot(pt.x - p0.x, pt.y - p0.y) <= 14);
                const b1 = ptsB.some((pt) => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 14);
                const a1 = ptsA.some((pt) => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 14);
                const b0 = ptsB.some((pt) => Math.hypot(pt.x - p0.x, pt.y - p0.y) <= 14);
                return (a0 && b1) || (a1 && b0);
            });
        };

        // Sort BLDC motors spatially into X-Quad order: M1 FL (top-left), M2 FR (top-right), M3 RL (bot-left), M4 RR (bot-right)
        const sortedMotors = [...bldcMotors].sort((a, b) => a.y - b.y || a.x - b.x);
        const slotLabels = ["M1 FL (CW)", "M2 FR (CCW)", "M3 RL (CCW)", "M4 RR (CW)"];
        const hasBattery = lipos.length > 0 && packVoltage > 5;

        const slots = slotLabels.map((label, idx) => {
            const motor = sortedMotors[idx] || null;
            if (!motor) return { label, motor: null, esc: null, ok: false, reason: "NO MOTOR" };
            const linkedEsc = escs.find((e) => areCompsWiredTogether(motor, e));
            if (!linkedEsc) return { label, motor, esc: null, ok: false, reason: "NO ESC" };
            const escWiredCount = getComponentTerminalPoints(linkedEsc).filter(hasWireNearPt).length;
            if (escWiredCount < 3) return { label, motor, esc: linkedEsc, ok: false, reason: "ESC UNWIRED" };
            if (!hasBattery) return { label, motor, esc: linkedEsc, ok: false, reason: "NO LIPO" };
            return { label, motor, esc: linkedEsc, ok: true, reason: "OK" };
        });

        // Verify MPU6050 Gyro presence + I2C wiring
        const activeGyro = imus.find((imu) => {
            const pts = getComponentTerminalPoints(imu);
            const sdaOk = pts.filter((p) => {
                const t = p.term || p.pin;
                return t === "sda" || t === "scl";
            }).every(hasWireNearPt);
            return sdaOk;
        }) || null;

        return {
            slots,
            hasGyro: Boolean(activeGyro),
            gyroMissing: imus.length === 0,
            gyroUnwired: imus.length > 0 && !activeGyro,
            hasBattery
        };
    }, [bldcMotors, escs, imus, lipos, packVoltage, wires]);

    // Real X-Quadcopter Mixer (0..100% per motor, strictly gated by each motor's ESC + LiPo hardware)
    const motorMix = useMemo(() => {
        const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
        const pTerm = hardwareStatus.hasGyro ? pitch * 0.45 : 0;
        const rTerm = hardwareStatus.hasGyro ? roll * 0.45 : 0;
        const yTerm = hardwareStatus.hasGyro ? yaw * 0.4 : 0;

        const targetPcts = [
            clamp(throttlePct + pTerm + rTerm - yTerm),
            clamp(throttlePct + pTerm - rTerm + yTerm),
            clamp(throttlePct - pTerm + rTerm + yTerm),
            clamp(throttlePct - pTerm - rTerm - yTerm)
        ];

        return hardwareStatus.slots.map((slot, idx) => {
            if (!armed || !isSimulating || !slot.ok) {
                return { id: slot.label, pct: 0, rpm: 0, thrustG: 0, ok: slot.ok, reason: slot.reason };
            }
            const pct = targetPcts[idx];
            const rpm = Math.round((pct / 100) * 22000);
            const thrustG = Math.round((rpm / 22000) * 850);
            return { id: slot.label, pct, rpm, thrustG, ok: true, reason: "OK" };
        });
    }, [armed, isSimulating, throttlePct, pitch, roll, yaw, hardwareStatus]);

    const totalThrustG = motorMix.reduce((sum, m) => sum + m.thrustG, 0);
    const activeMotorCount = motorMix.filter((m) => m.ok).length;
    const avgRpm = Math.round(motorMix.reduce((sum, m) => sum + m.rpm, 0) / 4);
    const throttleUs = armed && isSimulating && activeMotorCount > 0 ? Math.round(1000 + (throttlePct / 100) * 1000) : 1000;
    const droneWeightG = 1200; // Realistic 5" quadcopter AUW
    const twr = (totalThrustG / droneWeightG).toFixed(2);
    const canTakeoff = isSimulating && armed && activeMotorCount === 4 && hardwareStatus.hasGyro && totalThrustG >= droneWeightG;

    // Hardware & Wiring Diagnostics
    const diagnostics = useMemo(() => {
        const list = [];
        if (!isSimulating) {
            list.push({ level: "warn", text: "Simulation STANDBY — Click Run Simulation to energize ESCs & motors." });
        }
        if (bldcMotors.length < 4 || escs.length < 4 || lipos.length === 0) {
            list.push({
                level: "error",
                text: `Incomplete propulsion hardware (${bldcMotors.length}/4 BLDC, ${escs.length}/4 ESC, ${lipos.length}/1 LiPo).`
            });
        }
        hardwareStatus.slots.forEach((slot) => {
            if (!slot.ok) {
                list.push({
                    level: "error",
                    text: `${slot.label} offline (${slot.reason}) — Motor cannot spin without wired ESC & LiPo.`
                });
            }
        });
        if (hardwareStatus.gyroMissing) {
            list.push({
                level: "error",
                text: "MPU6050 Gyro/IMU missing — Pitch, Roll, Yaw & Altitude telemetry disabled."
            });
        } else if (hardwareStatus.gyroUnwired) {
            list.push({
                level: "error",
                text: "MPU6050 Gyro SDA/SCL not wired — Attitude & Altitude locked offline."
            });
        }
        if (armed && isSimulating && activeMotorCount === 4 && totalThrustG < droneWeightG) {
            list.push({
                level: "warn",
                text: `Won't takeoff at this speed (${totalThrustG}g lift < ${droneWeightG}g weight) — Raise throttle above 50%.`
            });
        }
        if (cameras.length > 0) {
            list.push({ level: "ok", text: `FPV Camera (${cameras.length}) online — Live telemetry overlay ready.` });
        }
        if (list.length === 0) {
            list.push({
                level: "ok",
                text: canTakeoff
                    ? "All 4 ESCs, BLDC motors & MPU6050 Gyro nominal — Stable flight lift achieved."
                    : "Hardware nominal — Arm & raise throttle > 50% for takeoff."
            });
        }
        return list;
    }, [isSimulating, armed, bldcMotors.length, escs.length, lipos.length, hardwareStatus, activeMotorCount, totalThrustG, cameras.length, canTakeoff]);

    // 3D Flight Kinematics Loop (strictly requires 4 active ESC+BLDC pairs AND wired MPU6050 Gyro)
    useEffect(() => {
        if (!isOpen) return;
        const timer = setInterval(() => {
            setFlightState(prev => {
                if (!isSimulating || !armed || activeMotorCount < 4 || !hardwareStatus.hasGyro) {
                    const nextAlt = Math.max(0, Number((prev.alt - 0.8).toFixed(1)));
                    return { ...prev, alt: nextAlt, speed: 0 };
                }
                const liftDelta = totalThrustG >= droneWeightG
                    ? ((throttlePct - 50) / 50) * 1.4
                    : -0.9;
                const nextAlt = Math.max(0, Math.min(50, Number((prev.alt + liftDelta).toFixed(1))));
                const airborne = nextAlt > 0.2;

                const nextHeading = (prev.heading + (airborne ? yaw * 0.18 : 0) + 360) % 360;
                const rad = (nextHeading * Math.PI) / 180;
                const fwdInput = airborne ? (-pitch / 45) * 3.2 : 0;
                const sideInput = airborne ? (roll / 45) * 3.2 : 0;

                const dx = fwdInput * Math.sin(rad) + sideInput * Math.cos(rad);
                const dy = -fwdInput * Math.cos(rad) + sideInput * Math.sin(rad);

                const nextX = Math.max(-95, Math.min(95, Number((prev.x + dx).toFixed(1))));
                const nextY = Math.max(-95, Math.min(95, Number((prev.y + dy).toFixed(1))));
                const speed = airborne ? Number((Math.hypot(dx, dy) * 3.8).toFixed(1)) : 0;

                const lastPt = prev.trail[prev.trail.length - 1];
                const moved = !lastPt || Math.hypot(nextX - lastPt.x, nextY - lastPt.y) >= 3;
                const nextTrail = moved ? [...prev.trail.slice(-28), { x: nextX, y: nextY }] : prev.trail;

                return { x: nextX, y: nextY, alt: nextAlt, heading: Math.round(nextHeading), speed, trail: nextTrail };
            });
        }, 120);
        return () => clearInterval(timer);
    }, [isOpen, isSimulating, armed, activeMotorCount, hardwareStatus.hasGyro, totalThrustG, throttlePct, pitch, roll, yaw]);

    // Sync Flight Lab controls -> canvas components (strictly per-slot hardware status!)
    useEffect(() => {
        if (!isOpen || !onUpdateComponent) return;

        hardwareStatus.slots.forEach((slot, idx) => {
            if (!slot.motor) return;
            const targetRpm = armed && isSimulating && slot.ok ? motorMix[idx].rpm : 0;
            if ((slot.motor.rpm || 0) !== targetRpm) {
                onUpdateComponent(slot.motor.id, { rpm: targetRpm });
            }
            if (slot.esc) {
                const escPwm = armed && isSimulating && slot.ok ? Math.round(1000 + (motorMix[idx].pct / 100) * 1000) : 1000;
                if ((slot.esc.throttleUs || 1000) !== escPwm) {
                    onUpdateComponent(slot.esc.id, { throttleUs: escPwm });
                }
            }
        });

        imus.forEach((imu) => {
            const p = hardwareStatus.hasGyro ? pitch : 0;
            const r = hardwareStatus.hasGyro ? roll : 0;
            if ((imu.pitch || 0) !== p || (imu.roll || 0) !== r) {
                onUpdateComponent(imu.id, { pitch: p, roll: r });
            }
        });

        const hasDroneParts = bldcMotors.length > 0 || escs.length > 0 || imus.length > 0 || armed || throttlePct > 0;
        if (hasDroneParts && oleds.length > 0) {
            const altStr = hardwareStatus.hasGyro ? `${flightState.alt}m` : "N/A";
            const attStr = hardwareStatus.hasGyro ? `P:${pitch} R:${roll} Y:${yaw}` : "GYRO: OFFLINE";
            const nextSig = `${armed}|${throttlePct}|${throttleUs}|${avgRpm}|${totalThrustG}|${attStr}|${packVoltage.toFixed(1)}|${altStr}`;
            const hudCmds = [
                { op: "text", x: 4, y: 2, size: 1, c: 1, text: armed && isSimulating ? `QUAD: ARMED (${activeMotorCount}/4)` : "QUAD: DISARMED" },
                { op: "line", x0: 0, y0: 15, x1: 128, y1: 15, c: 1 },
                { op: "text", x: 4, y: 18, size: 1, c: 1, text: `THR:${throttlePct}% ALT:${altStr}` },
                { op: "text", x: 4, y: 30, size: 1, c: 1, text: `AVG RPM: ${avgRpm}` },
                { op: "text", x: 4, y: 42, size: 1, c: 1, text: `LIFT:${totalThrustG}g ${packVoltage.toFixed(1)}V` },
                { op: "text", x: 4, y: 54, size: 1, c: 1, text: attStr }
            ];
            oleds.forEach((oled) => {
                if (oled.oledHudSig !== nextSig) {
                    onUpdateComponent(oled.id, { oledHudSig: nextSig, oledHudCmds: hudCmds });
                }
            });
        }
    }, [isOpen, isSimulating, armed, throttlePct, throttleUs, avgRpm, totalThrustG, pitch, roll, yaw, packVoltage, flightState.alt, motorMix, hardwareStatus, activeMotorCount, bldcMotors.length, escs.length, imus, oleds, onUpdateComponent]);

    useEffect(() => {
        if (isOpen || !onUpdateComponent || oleds.length === 0) return;
        oleds.forEach((oled) => {
            if (oled.oledHudCmds || oled.oledHudSig) {
                onUpdateComponent(oled.id, { oledHudCmds: null, oledHudSig: null });
            }
        });
    }, [isOpen, oleds, onUpdateComponent]);

    // Hardware Gimbal Drag Handlers
    const handleGimbalMove = (e, side) => {
        const ref = side === "left" ? leftPadRef.current : rightPadRef.current;
        if (!ref) return;
        const rect = ref.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
        if (side === "left") {
            setThrottlePct(Math.round(((1 - ny) / 2) * 100));
            setYaw(Math.round(nx * 30));
        } else {
            setPitch(Math.round(ny * 45));
            setRoll(Math.round(nx * 45));
        }
    };

    const getMovementStatus = () => {
        if (!isSimulating) return "SIMULATION STANDBY";
        if (!armed) return "DISARMED (GROUNDED)";
        if (activeMotorCount < 4) return `PROPULSION INCOMPLETE (${activeMotorCount}/4 MOTORS)`;
        if (!hardwareStatus.hasGyro) return "NO GYRO LOCK — ATTITUDE OFFLINE";
        if (flightState.alt <= 0.1 && totalThrustG < droneWeightG) return "IDLE ON PAD (LOW THRUST)";
        const actions = [];
        if (throttlePct > 55) actions.push("CLIMBING ↑");
        else if (throttlePct < 45 && flightState.alt > 0.2) actions.push("DESCENDING ↓");
        if (pitch < -5) actions.push("MOVING FRONT");
        else if (pitch > 5) actions.push("MOVING BACK");
        if (roll < -5) actions.push("STRAFING LEFT");
        else if (roll > 5) actions.push("STRAFING RIGHT");
        if (Math.abs(yaw) > 5) actions.push(yaw > 0 ? "YAW CW" : "YAW CCW");
        return actions.length > 0 ? actions.join(" • ") : "STABLE HOVER";
    };

    if (!isOpen) return null;

    // Map coordinates: center (140, 100), scale 1.15
    const droneMapX = 140 + flightState.x * 1.15;
    const droneMapY = 100 + flightState.y * 0.85;
    const altScale = 1 + (flightState.alt / 50) * 0.45;

    return (
        <AnimatePresence>
            <motion.div
                className="drone-hud-dock drone-hud-wide"
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 40 }}
                transition={{ duration: 0.2 }}
                onMouseMove={(e) => draggingPad && handleGimbalMove(e, draggingPad)}
                onMouseUp={() => {
                    if (draggingPad === "right") { setPitch(0); setRoll(0); }
                    if (draggingPad === "left") { setYaw(0); }
                    setDraggingPad(null);
                }}
                onMouseLeave={() => {
                    if (draggingPad === "right") { setPitch(0); setRoll(0); }
                    if (draggingPad === "left") { setYaw(0); }
                    setDraggingPad(null);
                }}
            >
                {/* Header with ARM/DISARM + Run Simulation Button */}
                <div className="drone-hud-header">
                    <div className="drone-hud-title">
                        <i className="ri-flight-takeoff-line"></i>
                        <span>Drone Flight Lab</span>
                        <span className="drone-hud-badge" style={{ color: armed && isSimulating ? "#4ade80" : "#94a3b8", borderColor: armed && isSimulating ? "rgba(74,222,128,0.35)" : "rgba(148,163,184,0.25)", background: armed && isSimulating ? "rgba(74,222,128,0.12)" : "rgba(148,163,184,0.1)" }}>
                            {armed && isSimulating ? "ARMED" : "DISARMED"}
                        </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {bldcMotors.length === 0 && (
                            <button
                                type="button"
                                className="drone-spawn-btn"
                                style={{ padding: "5px 8px", margin: 0, fontSize: 10.5 }}
                                onClick={() => {
                                    if (onSpawnDroneBench) onSpawnDroneBench();
                                    else if (onAddComponent) onAddComponent({ type: "motor-bldc", name: "Brushless Drone Motor", rpm: 0 });
                                }}
                            >
                                <i className="ri-magic-line"></i> Spawn Quad
                            </button>
                        )}
                        <button
                            type="button"
                            className={`drone-arm-btn ${armed ? "armed" : "disarmed"}`}
                            style={{ padding: "5px 10px", fontSize: 11 }}
                            onClick={() => {
                                if (armed) {
                                    setArmed(false);
                                    setThrottlePct(0);
                                    triggerBuzzerChirp(1400, 220);
                                } else {
                                    setArmed(true);
                                    if (throttlePct === 0) setThrottlePct(55);
                                    triggerBuzzerChirp(2800, 280);
                                }
                            }}
                        >
                            <i className={armed ? "ri-shut-down-line" : "ri-play-circle-line"}></i>
                            {armed ? "DISARM" : "ARM"}
                        </button>
                        <button
                            type="button"
                            className={`drone-sim-run-btn ${isSimulating ? "running" : ""}`}
                            onClick={() => onToggleSimulation && onToggleSimulation()}
                            title={isSimulating ? "Stop Simulation" : "Run Simulation"}
                        >
                            <i className={isSimulating ? "ri-stop-fill" : "ri-play-fill"}></i>
                            <span>{isSimulating ? "Stop" : "Run Sim"}</span>
                        </button>
                        <button className="drone-hud-close" onClick={onClose} title="Close Flight Lab">
                            <i className="ri-close-line"></i>
                        </button>
                    </div>
                </div>

                <div className="drone-hud-body" style={{ padding: "10px 12px", gap: 10 }}>
                    <div className="drone-telemetry-strip" style={{ gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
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
                            <div className="drone-stat-val" style={{ color: totalThrustG >= droneWeightG ? "#34d399" : "#f87171" }}>{totalThrustG}g</div>
                        </div>
                        <div className="drone-stat-box">
                            <div className="drone-stat-label">Altitude</div>
                            <div className="drone-stat-val" style={{ color: hardwareStatus.hasGyro ? "#38bdf8" : "#f87171" }}>
                                {hardwareStatus.hasGyro ? `${flightState.alt.toFixed(1)}m` : "NO GYRO"}
                            </div>
                        </div>
                    </div>

                    {/* Split Section Below Drone Parts: Left (Flight Map + RC Hardware Controller) | Right (Situation + Diagnostics) */}
                    <div className="drone-split-grid">
                        {/* LEFT PANE: Flight Map + Hardware RC Controller */}
                        <div className="drone-left-pane">
                            <div className="drone-map-card">
                                <div className="drone-map-topbar">
                                    <span>FLIGHT ARENA MAP</span>
                                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                        <button
                                            type="button"
                                            className={`drone-mini-pill ${showFpv || cameras.length > 0 ? "active" : ""}`}
                                            onClick={() => setShowFpv(v => !v)}
                                        >
                                            📷 FPV
                                        </button>
                                        <button
                                            type="button"
                                            className="drone-mini-pill"
                                            onClick={() => setFlightState({ x: 0, y: 0, alt: 0, heading: 0, speed: 0, trail: [{ x: 0, y: 0 }] })}
                                        >
                                            RTH
                                        </button>
                                    </div>
                                </div>

                                <div style={{ position: "relative" }}>
                                    <svg viewBox="0 0 280 200" width="100%" height="180" style={{ display: "block", background: "#050914", borderRadius: 8 }}>
                                        {/* Grid Lines */}
                                        {[40, 80, 120, 160, 200, 240].map(gx => (
                                            <line key={`vx-${gx}`} x1={gx} y1="0" x2={gx} y2="200" stroke="#1e293b" strokeWidth="0.6" />
                                        ))}
                                        {[40, 80, 120, 160].map(gy => (
                                            <line key={`hy-${gy}`} x1="0" y1={gy} x2="280" y2={gy} stroke="#1e293b" strokeWidth="0.6" />
                                        ))}
                                        {/* Cardinal Labels */}
                                        <text x="140" y="12" fill="#64748b" fontSize="7" fontFamily="monospace" textAnchor="middle">FRONT (N)</text>
                                        <text x="140" y="194" fill="#64748b" fontSize="7" fontFamily="monospace" textAnchor="middle">BACK (S)</text>
                                        <text x="8" y="102" fill="#64748b" fontSize="7" fontFamily="monospace">L</text>
                                        <text x="256" y="102" fill="#64748b" fontSize="7" fontFamily="monospace">R</text>
                                        {/* Home Pad */}
                                        <circle cx="140" cy="100" r="10" fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
                                        <text x="140" y="103" fill="#f59e0b" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">H</text>

                                        {/* Flight Trail */}
                                        {flightState.trail.length > 1 && (
                                            <polyline
                                                fill="none"
                                                stroke="#38bdf8"
                                                strokeWidth="1.5"
                                                strokeDasharray="3 2"
                                                opacity="0.7"
                                                points={flightState.trail.map(p => `${140 + p.x * 1.15},${100 + p.y * 0.85}`).join(" ")}
                                            />
                                        )}

                                        {/* Ground Shadow (shifts with altitude) */}
                                        <ellipse
                                            cx={droneMapX + flightState.alt * 0.3}
                                            cy={droneMapY + flightState.alt * 0.45}
                                            rx={8}
                                            ry={5}
                                            fill="rgba(0,0,0,0.55)"
                                        />

                                        {/* Quadcopter Live Marker */}
                                        <g transform={`translate(${droneMapX}, ${droneMapY}) rotate(${flightState.heading}) scale(${altScale})`}>
                                            <line x1="-10" y1="-10" x2="10" y2="10" stroke="#e2e8f0" strokeWidth="2" />
                                            <line x1="10" y1="-10" x2="-10" y2="10" stroke="#e2e8f0" strokeWidth="2" />
                                            <circle cx="-10" cy="-10" r="4.5" fill="none" stroke={armed && isSimulating ? "#38bdf8" : "#64748b"} strokeWidth="1.4" />
                                            <circle cx="10" cy="-10" r="4.5" fill="none" stroke={armed && isSimulating ? "#38bdf8" : "#64748b"} strokeWidth="1.4" />
                                            <circle cx="-10" cy="10" r="4.5" fill="none" stroke={armed && isSimulating ? "#38bdf8" : "#64748b"} strokeWidth="1.4" />
                                            <circle cx="10" cy="10" r="4.5" fill="none" stroke={armed && isSimulating ? "#38bdf8" : "#64748b"} strokeWidth="1.4" />
                                            {/* Nose Heading Arrow */}
                                            <polygon points="0,-13 -4,-5 4,-5" fill="#ef4444" />
                                        </g>

                                        {/* Vertical Altitude Gauge Bar (Right Edge) */}
                                        <rect x="268" y="16" width="6" height="168" rx="3" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />
                                        <rect
                                            x="269"
                                            y={184 - (flightState.alt / 50) * 168}
                                            width="4"
                                            height={(flightState.alt / 50) * 168}
                                            rx="2"
                                            fill="#38bdf8"
                                        />
                                    </svg>

                                    {/* Optional FPV Camera HUD Overlay */}
                                    {(showFpv || cameras.length > 0) && (
                                        <div className="drone-fpv-overlay">
                                            <span>{isSimulating ? "● REC FPV" : "FPV STBY"}</span>
                                            <span>HDG {flightState.heading}°</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Hardware Mode-2 Dual-Stick RC Controller */}
                            <div className="drone-rc-controller">
                                <div className="drone-rc-stick-col">
                                    <div className="drone-rc-label">THR / YAW ({throttlePct}%)</div>
                                    <div
                                        ref={leftPadRef}
                                        className="drone-gimbal-pad"
                                        onMouseDown={(e) => { setDraggingPad("left"); handleGimbalMove(e, "left"); }}
                                    >
                                        <div className="drone-gimbal-crosshair-h" />
                                        <div className="drone-gimbal-crosshair-v" />
                                        <div
                                            className="drone-gimbal-knob"
                                            style={{
                                                left: `${50 + (yaw / 30) * 38}%`,
                                                top: `${50 + ((50 - throttlePct) / 50) * 38}%`
                                            }}
                                        />
                                    </div>
                                    <input
                                        type="range" min="0" max="100" value={throttlePct}
                                        onChange={(e) => setThrottlePct(Number(e.target.value))}
                                        style={{ width: "100%", accentColor: "#38bdf8" }}
                                    />
                                </div>

                                <div className="drone-rc-stick-col">
                                    <div className="drone-rc-label">
                                        {hardwareStatus.hasGyro ? `PITCH / ROLL (${pitch}° / ${roll}°)` : "PITCH / ROLL (NO GYRO)"}
                                    </div>
                                    <div
                                        ref={rightPadRef}
                                        className="drone-gimbal-pad"
                                        onMouseDown={(e) => { setDraggingPad("right"); handleGimbalMove(e, "right"); }}
                                    >
                                        <div className="drone-gimbal-crosshair-h" />
                                        <div className="drone-gimbal-crosshair-v" />
                                        <div
                                            className="drone-gimbal-knob"
                                            style={{
                                                left: `${50 + (roll / 45) * 38}%`,
                                                top: `${50 + (pitch / 45) * 38}%`
                                            }}
                                        />
                                    </div>
                                    <div className="drone-dpad-row">
                                        <button type="button" onMouseDown={() => setRoll(-25)} onMouseUp={() => setRoll(0)} title="Left">◀</button>
                                        <button type="button" onMouseDown={() => setPitch(-25)} onMouseUp={() => setPitch(0)} title="Front">▲</button>
                                        <button type="button" onMouseDown={() => setPitch(25)} onMouseUp={() => setPitch(0)} title="Back">▼</button>
                                        <button type="button" onMouseDown={() => setRoll(25)} onMouseUp={() => setRoll(0)} title="Right">▶</button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT PANE: Flight Situation, Diagnostics & 4-Motor Mixer */}
                        <div className="drone-right-pane">
                            <div className="drone-situation-card">
                                <div className="drone-section-label">FLIGHT SITUATION & VECTOR</div>
                                <div className="drone-situation-status">{getMovementStatus()}</div>
                                <div className="drone-situation-metrics">
                                    <div><span>Speed</span><strong>{hardwareStatus.hasGyro ? `${flightState.speed} m/s` : "--"}</strong></div>
                                    <div><span>Heading</span><strong>{hardwareStatus.hasGyro ? `${flightState.heading}°` : "--"}</strong></div>
                                    <div><span>TWR</span><strong style={{ color: Number(twr) >= 1 ? "#34d399" : "#f87171" }}>{twr}x</strong></div>
                                </div>
                            </div>

                            <div className="drone-diagnostics-card">
                                <div className="drone-section-label">HARDWARE & FLIGHT DIAGNOSTICS</div>
                                <div className="drone-diag-list">
                                    {diagnostics.map((d, idx) => (
                                        <div key={idx} className={`drone-diag-item diag-${d.level}`}>
                                            <i className={d.level === "error" ? "ri-error-warning-fill" : d.level === "warn" ? "ri-alert-fill" : "ri-checkbox-circle-fill"}></i>
                                            <span>{d.text}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="drone-mixer-box pro-mixer-box">
                                <div className="pro-mixer-header">
                                    <span className="drone-section-label" style={{ marginBottom: 0 }}>X-QUAD 4-MOTOR MIXER</span>
                                    <span className="pro-mixer-pwm-pill">PWM {throttleUs}µs</span>
                                </div>

                                {/* Visual X-Frame Quadcopter Rotor Diagram */}
                                <div className="pro-mixer-diagram">
                                    <svg viewBox="0 0 220 120" width="100%" height="114" style={{ display: "block" }}>
                                        {/* Nose Indicator */}
                                        <polygon points="110,6 105,15 115,15" fill="#ef4444" />
                                        <text x="110" y="24" fill="#94a3b8" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">FRONT</text>

                                        {/* Carbon X-Frame Arms */}
                                        <line x1="54" y1="28" x2="166" y2="94" stroke="#334155" strokeWidth="4.5" strokeLinecap="round" />
                                        <line x1="166" y1="28" x2="54" y2="94" stroke="#334155" strokeWidth="4.5" strokeLinecap="round" />
                                        <rect x="97" y="51" width="26" height="20" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
                                        <text x="110" y="63.5" fill="#38bdf8" fontSize="6.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">FC</text>

                                        {[
                                            { m: motorMix[0], cx: 54, cy: 28, tag: "M1 FL", dir: "CW ↻", lx: 18, col: "#38bdf8" },
                                            { m: motorMix[1], cx: 166, cy: 28, tag: "M2 FR", dir: "CCW ↺", lx: 202, col: "#a855f7" },
                                            { m: motorMix[2], cx: 54, cy: 94, tag: "M3 RL", dir: "CCW ↺", lx: 18, col: "#a855f7" },
                                            { m: motorMix[3], cx: 166, cy: 94, tag: "M4 RR", dir: "CW ↻", lx: 202, col: "#38bdf8" }
                                        ].map(({ m, cx, cy, tag, dir, lx, col }) => {
                                            const pct = m?.pct || 0;
                                            const r = 17;
                                            const circ = 2 * Math.PI * r;
                                            const dash = (pct / 100) * circ;
                                            return (
                                                <g key={tag}>
                                                    <circle cx={cx} cy={cy} r={r} fill="#020617" stroke="#1e293b" strokeWidth="3.5" />
                                                    <circle
                                                        cx={cx} cy={cy} r={r}
                                                        fill="none"
                                                        stroke={pct > 80 ? "#f59e0b" : col}
                                                        strokeWidth="3.5"
                                                        strokeDasharray={`${dash} ${circ}`}
                                                        strokeLinecap="round"
                                                        transform={`rotate(-90 ${cx} ${cy})`}
                                                    />
                                                    <text x={cx} y={cy + 2.5} fill="#f8fafc" fontSize="7.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">
                                                        {pct}%
                                                    </text>
                                                    <text x={lx} y={cy - 2} fill="#cbd5e1" fontSize="6.5" fontFamily="monospace" fontWeight="800" textAnchor="middle">{tag}</text>
                                                    <text x={lx} y={cy + 7} fill={col} fontSize="6" fontFamily="monospace" textAnchor="middle">{dir}</text>
                                                </g>
                                            );
                                        })}
                                    </svg>
                                </div>

                                {/* Detailed Per-Motor Telemetry Bars */}
                                <div className="pro-mixer-bars">
                                    {motorMix.map((m, idx) => {
                                        const isCw = idx === 0 || idx === 3;
                                        const mPwm = armed && isSimulating ? Math.round(1000 + (m.pct / 100) * 1000) : 1000;
                                        return (
                                            <div key={m.id} className="pro-motor-row">
                                                <div className="pro-motor-top">
                                                    <span className="pro-motor-name">
                                                        <i className={isCw ? "ri-clockwise-line" : "ri-anticlockwise-line"} style={{ color: isCw ? "#38bdf8" : "#a855f7" }}></i>
                                                        {m.id}
                                                    </span>
                                                    <span className="pro-motor-stats">
                                                        {m.ok ? (
                                                            <><strong>{m.pct}%</strong> • {mPwm}µs • {m.rpm.toLocaleString()} RPM • <em>{m.thrustG}g</em></>
                                                        ) : (
                                                            <strong style={{ color: "#f87171" }}>{m.reason} (0 RPM)</strong>
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="motor-bar-track" style={{ height: 6 }}>
                                                    <div
                                                        className="motor-bar-fill"
                                                        style={{
                                                            width: `${m.pct}%`,
                                                            background: m.pct > 85 ? "linear-gradient(90deg, #f59e0b, #ef4444)" : isCw ? "linear-gradient(90deg, #0284c7, #38bdf8)" : "linear-gradient(90deg, #7e22ce, #c084fc)"
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
