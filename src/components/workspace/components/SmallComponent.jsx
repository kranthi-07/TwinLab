import "./SmallComponent.css";
import React, { useState, useRef, useEffect, Fragment, memo, lazy, Suspense } from "react";
import { soundManager } from "../../../utils/audioManager";
const ThreeMotorView = lazy(() => import("./ThreeMotorView"));

// Helper to calculate exact realistic dark shades for any LED color hex
function getLedColors(hex = "#ef4444") {
    const colorMap = {
        "#ef4444": { base: "#ef4444", darkLit: "#7f1d1d", darkUnlit: "#450a0a", rim: "#991b1b" }, // Red
        "#10b981": { base: "#10b981", darkLit: "#065f46", darkUnlit: "#064e3b", rim: "#047857" }, // Green
        "#3b82f6": { base: "#3b82f6", darkLit: "#1e40af", darkUnlit: "#172554", rim: "#1d4ed8" }, // Blue
        "#eab308": { base: "#eab308", darkLit: "#854d0e", darkUnlit: "#422006", rim: "#a16207" }, // Yellow
        "#f97316": { base: "#f97316", darkLit: "#9a3412", darkUnlit: "#431407", rim: "#c2410c" }, // Orange
        "#ffffff": { base: "#ffffff", unlitBase: "#64748b", darkLit: "#94a3b8", darkUnlit: "#1e293b", rim: "#475569" }, // White (Translucent clear water-white epoxy when unlit)
        "#a855f7": { base: "#a855f7", darkLit: "#581c87", darkUnlit: "#3b0764", rim: "#7e22ce" }, // Purple
    };

    const norm = (hex || "#ef4444").toLowerCase();
    if (colorMap[norm]) return colorMap[norm];

    // Generic RGB calculation for any custom hex:
    let c = norm.replace("#", "");
    if (c.length === 3) c = c.split("").map(x => x + x).join("");
    const num = parseInt(c, 16);
    if (isNaN(num)) return colorMap["#ef4444"];

    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;

    return {
        base: hex,
        darkLit: `rgb(${Math.round(r * 0.45)}, ${Math.round(g * 0.45)}, ${Math.round(b * 0.45)})`,
        darkUnlit: `rgb(${Math.round(r * 0.28)}, ${Math.round(g * 0.28)}, ${Math.round(b * 0.28)})`,
        rim: `rgb(${Math.round(r * 0.65)}, ${Math.round(g * 0.65)}, ${Math.round(b * 0.65)})`
    };
}

// Helper to parse resistor string to numeric Ohms (e.g., 220, "220", "1k", "4.7k", "10k", "1M")
function parseResistanceNum(val) {
    if (typeof val === "number") return val > 0 ? val : 220;
    if (!val) return 220;
    const str = String(val).trim().toLowerCase();
    if (str.endsWith("m") || str.endsWith("meg")) return parseFloat(str) * 1000000;
    if (str.endsWith("k")) return parseFloat(str) * 1000;
    const n = parseFloat(str);
    return !isNaN(n) && n > 0 ? n : 220;
}

// Calculate 4 standard EIA color code bands for axial resistor
function getResistorColorBands(resistance = 220) {
    const colorHexMap = {
        black: "#09090b",
        brown: "#78350f",
        red: "#dc2626",
        orange: "#ea580c",
        yellow: "#eab308",
        green: "#16a34a",
        blue: "#2563eb",
        violet: "#7c3aed",
        gray: "#64748b",
        white: "#f8fafc",
        gold: "#d97706",
        silver: "#94a3b8"
    };

    const r = parseResistanceNum(resistance);
    if (r <= 0) return [colorHexMap.black, colorHexMap.black, colorHexMap.black, colorHexMap.gold];

    // Find significant digits and exponent
    // e.g. 220 -> 2.2 * 10^2 -> d1=2, d2=2, mult=1 (Brown, x10)
    // e.g. 1000 -> 1.0 * 10^3 -> d1=1, d2=0, mult=2 (Red, x100)
    const exp = Math.floor(Math.log10(r));
    const normalized = r / Math.pow(10, exp);
    const twoDigits = Math.round(normalized * 10);
    let d1 = Math.floor(twoDigits / 10);
    let d2 = twoDigits % 10;
    let mult = exp - 1;

    if (d1 >= 10) {
        d1 = 1;
        d2 = 0;
        mult += 1;
    }

    const digits = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "gray", "white"];

    const band1 = colorHexMap[digits[d1]] || colorHexMap.brown;
    const band2 = colorHexMap[digits[d2]] || colorHexMap.black;

    let band3;
    if (mult === -2) band3 = colorHexMap.silver; // x0.01
    else if (mult === -1) band3 = colorHexMap.gold; // x0.1
    else if (mult >= 0 && mult <= 9) band3 = colorHexMap[digits[mult]];
    else band3 = colorHexMap.black;

    const band4 = colorHexMap.gold; // 5% tolerance
    return [band1, band2, band3, band4];
}

// Convert client mouse/pointer coordinates into the local coordinate system of an SVG element
function getLocalSvgPoint(svgElement, clientX, clientY) {
    if (!svgElement) return null;
    try {
        const ctm = svgElement.getScreenCTM();
        if (ctm) {
            let pt = null;
            if (typeof svgElement.createSVGPoint === "function") {
                pt = svgElement.createSVGPoint();
            } else if (svgElement.ownerSVGElement && typeof svgElement.ownerSVGElement.createSVGPoint === "function") {
                pt = svgElement.ownerSVGElement.createSVGPoint();
            } else if (document.documentElement && typeof document.documentElement.createSVGPoint === "function") {
                pt = document.documentElement.createSVGPoint();
            }
            if (pt && typeof pt.matrixTransform === "function") {
                pt.x = clientX;
                pt.y = clientY;
                const result = pt.matrixTransform(ctm.inverse());
                if (result && !isNaN(result.x) && !isNaN(result.y)) {
                    return { x: result.x, y: result.y };
                }
            }
            const a = ctm.a, b = ctm.b, c = ctm.c, d = ctm.d, e = ctm.e, f = ctm.f;
            const det = a * d - b * c;
            if (Math.abs(det) > 1e-6) {
                const px = clientX - e;
                const py = clientY - f;
                return {
                    x: (d * px - c * py) / det,
                    y: (-b * px + a * py) / det
                };
            }
        }
    } catch (_) {}

    // Robust Fallback using getBoundingClientRect
    try {
        const rect = svgElement.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
            const vb = svgElement.viewBox?.baseVal;
            const vbX = vb ? vb.x : 0;
            const vbY = vb ? vb.y : 0;
            const vbW = vb ? vb.width : rect.width;
            const vbH = vb ? vb.height : rect.height;
            const relX = (clientX - rect.left) / rect.width;
            const relY = (clientY - rect.top) / rect.height;
            return {
                x: vbX + relX * vbW,
                y: vbY + relY * vbH
            };
        }
    } catch (_) {}
    return null;
}

function SmallComponent({
    component,
    modelNumber,
    icCode: propIcCode,
    motionActive = false,
    id,
    type,
    name,
    designator,
    x,
    y,
    rotation = 0,
    color,
    voltage = 9,
    resistance = 220,
    isSelected,
    onSelect,
    onDelete,
    onRotate,
    onOpenOscilloscope,
    onMouseDown,
    simState,
    isSimulating = false,
    isWireMode,
    activeWire,
    onStartWireAtPoint,
    isPressed = false,
    wiperValue = 0.5,
    switchState = "left",
    isOn,
    hasSwitch = false,
    temperature = 25,
    cells,
    lux = 50,
    capacitance = "100nF",
    backlightColor = "#0284c7",
    lcdTextColor = "#ffffff",
    textLines,
    contrast = 85,
    backlightOn = true,
    i2cAddress = "0x27",
    cursorCol = 0,
    cursorRow = 0,
    showCursor = false,
    blinkCursor = false,
    displayOn = true,
    angle = 90,
    distanceCm = 200,
    rangeCm = 200,
    maxRangeCm = 200,
    rangeM,
    targetAngle = 0,
    targetBallX,
    targetBallY,
    pirBallX,
    pirBallY,
    moisture = 45,
    isMotion = false,
    is3D = true,
    viewMode = "3d",
    rot3D = 35,
    pitch3D = 20,
    speed = 100,
    accessory = "propeller",
    gearRatio = "1:48",
    direction = "cw",
    onUpdate
}) {
    const [hoveredTerminal, setHoveredTerminal] = useState(null);
    const [scopeTick, setScopeTick] = useState(0);

    useEffect(() => {
        if (type !== "oscilloscope-bench" || !isSimulating || component?.isRunning === false || !simState?.isConnected || simState?.waveform === "dc") {
            return;
        }
        const timer = setInterval(() => setScopeTick((t) => (t + 1) % 10000), 60);
        return () => clearInterval(timer);
    }, [type, isSimulating, component?.isRunning, simState?.isConnected, simState?.waveform]);
    const [ballAngle, setBallAngle] = useState(targetAngle || 0);
    const [isDraggingBall, setIsDraggingBall] = useState(false);
    const [isDraggingPirBall, setIsDraggingPirBall] = useState(false);
    const [localBallPos, setLocalBallPos] = useState(null);
    const [localPirBallPos, setLocalPirBallPos] = useState(null);
    const coneSvgRef = useRef(null);
    const pirConeSvgRef = useRef(null);
    const lastMouseDownRef = useRef({ time: 0, key: "" });
    const rotorRef = useRef(null);
    const tachRpmRef = useRef(null);
    const liveAngleRef = useRef(0);
    const liveRpmRef = useRef(0);
    const voltageDisplay = voltage != null ? `${voltage}V` : "9V";

    useEffect(() => {
        if (targetAngle != null) {
            setBallAngle(targetAngle);
        }
    }, [targetAngle]);

    useEffect(() => {
        if (targetBallX != null && targetBallY != null) {
            setLocalBallPos({ x: targetBallX, y: targetBallY });
        }
    }, [targetBallX, targetBallY]);

    useEffect(() => {
        if (pirBallX != null && pirBallY != null) {
            setLocalPirBallPos({ x: pirBallX, y: pirBallY });
        }
    }, [pirBallX, pirBallY]);

    // Play/stop electronic chime tone for buzzer
    const isBuzzerActive = Boolean((isSimulating && simState?.isBeeping) || component?.isBeeping);
    useEffect(() => {
        if (type === "buzzer") {
            if (isBuzzerActive) {
                soundManager.startBuzzer(id, component?.toneFreq || 880);
            } else {
                soundManager.stopBuzzer(id);
            }
        }
        return () => {
            if (type === "buzzer") {
                soundManager.stopBuzzer(id);
            }
        };
    }, [type, id, isBuzzerActive, component?.toneFreq]);

    // Stop motor sound only when component unmounts
    useEffect(() => {
        const isMotor = type === "motor-dc" || type === "motor-geared" || type === "motor-bo" || type === "motor-bldc";
        return () => {
            if (isMotor) {
                soundManager.stopMotorSound(id);
            }
        };
    }, [type, id]);

    // Play/stop realistic mechanical & drone audio for DC and BLDC motors
    useEffect(() => {
        const isMotor = type === "motor-dc" || type === "motor-geared" || type === "motor-bo" || type === "motor-bldc";
        if (isMotor) {
            const motorSim = simState || {};
            const liveRpm = type === "motor-bldc" ? (motorSim.rpm || component?.rpm || 0) : (motorSim.rpm || 0);
            const isSpinning = type === "motor-bldc"
                ? Boolean(liveRpm > 0 && (isSimulating || component?.rpm > 0))
                : Boolean(isSimulating && motorSim.isSpinning && (motorSim.rpm > 0 || motorSim.voltage >= 1.0));
            if (isSpinning) {
                const isGeared = type === "motor-geared" || type === "motor-bo";
                const isBldc = type === "motor-bldc";
                soundManager.startMotorSound(id, {
                    type: isBldc ? "motor-bldc" : (isGeared ? "motor-geared" : "motor-dc"),
                    rpm: liveRpm || (isGeared ? 220 : 12500),
                    voltage: motorSim.voltage || (isBldc ? 11.1 : 6.0)
                });
            } else {
                soundManager.stopMotorSound(id);
            }
        }
    }, [type, id, isSimulating, simState?.isSpinning, simState?.rpm, simState?.voltage, component?.rpm]);

    // Smooth physical rotor acceleration loop (initially slow, ramping up quickly to full speed, and coasting down!)
    useEffect(() => {
        const isBldc = type === "motor-bldc";
        const isMotor = type === "motor-dc" || type === "motor-geared" || type === "motor-bo" || isBldc;
        if (!isMotor) return;

        const motorSim = simState || {};
        const liveRpm = isBldc ? (motorSim.rpm || component?.rpm || 0) : (motorSim.rpm || 0);
        const isSpinning = isBldc
            ? Boolean(liveRpm > 0 && (isSimulating || component?.rpm > 0))
            : Boolean(isSimulating && motorSim.isSpinning && (motorSim.rpm > 0 || motorSim.voltage >= 1.0));
        const isGeared = type === "motor-geared" || type === "motor-bo";
        const baseRpm = isBldc ? 18400 : (isGeared ? 220 : 12500);
        const targetRpm = isSpinning ? (liveRpm || baseRpm) : 0;
        const isCcwName = isBldc && String(component?.name || "").toUpperCase().includes("CCW");
        const dirSign = (motorSim.direction || direction) === "ccw" || isCcwName ? -1 : 1;

        let animFrame;
        let lastTime = performance.now();

        const updateAnimation = (now) => {
            const dt = Math.min(0.08, (now - lastTime) / 1000);
            lastTime = now;

            // Physical acceleration curve: starts slow, accelerates smoothly, and coasts down with inertia
            const accelRate = isBldc
                ? (liveRpmRef.current < targetRpm ? 1.85 : 1.35)
                : (liveRpmRef.current < targetRpm ? 2.6 : 2.2);
            liveRpmRef.current += (targetRpm - liveRpmRef.current) * Math.min(1, dt * accelRate);

            if (liveRpmRef.current > 0.5) {
                const degPerSec = isBldc
                    ? Math.min(2600, (liveRpmRef.current / 22000) * 2600)
                    : (liveRpmRef.current / 60) * 360;
                liveAngleRef.current = (liveAngleRef.current + dirSign * degPerSec * dt) % 360;
                if (rotorRef.current) {
                    if (isBldc) {
                        rotorRef.current.setAttribute("transform", `rotate(${liveAngleRef.current.toFixed(2)}, 48, 44)`);
                    } else {
                        rotorRef.current.setAttribute("transform", `rotate(${liveAngleRef.current.toFixed(2)})`);
                    }
                    rotorRef.current.style.transform = "";
                }
                if (tachRpmRef.current) {
                    tachRpmRef.current.textContent = Math.round(liveRpmRef.current).toLocaleString();
                }
            } else if (!isSpinning && liveRpmRef.current <= 0.5) {
                liveRpmRef.current = 0;
                if (tachRpmRef.current) {
                    tachRpmRef.current.textContent = "0";
                }
            }

            if (isSpinning || liveRpmRef.current > 0.5) {
                animFrame = requestAnimationFrame(updateAnimation);
            }
        };

        animFrame = requestAnimationFrame(updateAnimation);

        return () => {
            if (animFrame) cancelAnimationFrame(animFrame);
        };
    }, [type, isSimulating, simState?.isSpinning, simState?.rpm, simState?.voltage, simState?.direction, direction, component?.rpm, component?.name]);

    const getTerminalWorldCoords = (localX, localY) => {
        const rad = ((rotation || 0) * Math.PI) / 180;
        const worldX = Math.round(x + localX * Math.cos(rad) - localY * Math.sin(rad));
        const worldY = Math.round(y + localX * Math.sin(rad) + localY * Math.cos(rad));
        return { worldX, worldY };
    };

    const handleTerminalAction = (e, localX, localY) => {
        e && e.stopPropagation && e.stopPropagation();
        const { worldX, worldY } = getTerminalWorldCoords(localX, localY);
        onStartWireAtPoint && onStartWireAtPoint({ x: worldX, y: worldY });
    };

    // Second mousedown on terminal immediately opens wire (allows drag-to-wire instantly)
    const handleTerminalMouseDown = (e, termKey, localX, localY) => {
        e && e.stopPropagation && e.stopPropagation();
        const now = Date.now();
        const isDouble = (lastMouseDownRef.current.key === termKey) && (now - lastMouseDownRef.current.time < 420);
        lastMouseDownRef.current = { time: now, key: termKey };

        if (isDouble) {
            handleTerminalAction(e, localX, localY);
        }
    };

    // Releasing mouse on a different terminal connects wire
    const handleTerminalMouseUp = (e, localX, localY) => {
        e && e.stopPropagation && e.stopPropagation();
        if (activeWire && onStartWireAtPoint) {
            const { worldX, worldY } = getTerminalWorldCoords(localX, localY);
            const startPt = activeWire.points?.[0];
            if (startPt && (startPt.x !== worldX || startPt.y !== worldY)) {
                onStartWireAtPoint({ x: worldX, y: worldY });
            }
        }
    };

    const handleTerminalPress = (e, termKey, localX, localY) => {
        e && e.stopPropagation && e.stopPropagation();
        const now = Date.now();
        const isDouble = (lastMouseDownRef.current.key === termKey) && (now - lastMouseDownRef.current.time < 420);

        if (activeWire || isDouble || isWireMode) {
            handleTerminalAction(e, localX, localY);
        }
    };

    // Interactive mouse/touch drag handler for ultrasonic obstacle target ball (moves freely anywhere, without altering configured range)
    const handleBallDragStart = (e) => {
        if (isWireMode) return;
        e && e.stopPropagation && e.stopPropagation();
        e && e.preventDefault && e.preventDefault();
        setIsDraggingBall(true);

        const svgEl = coneSvgRef.current;
        if (!svgEl) return;

        const updatePosition = (evt) => {
            const localPt = getLocalSvgPoint(svgEl, evt.clientX, evt.clientY);
            if (!localPt) return;

            const nextX = Math.round(localPt.x);
            const nextY = Math.round(localPt.y);
            setLocalBallPos({ x: nextX, y: nextY });

            // Transducers apex is located at (24, -56)
            const dx = nextX - 24;
            const dy = -56 - nextY; // forward direction points towards negative Y

            const maxHalfAngleRad = (22 * Math.PI) / 180; // ±22 degrees beam cone
            const phi = Math.atan2(dx, dy);
            const distPx = Math.hypot(dx, dy);
            const coneRangeCm = component?.rangeCm || component?.maxRangeCm || 200;
            const coneLimit = Math.max(50, 32 + Math.min(400, coneRangeCm) * 1.15);
            const inRange = dy > 0 && Math.abs(phi) <= maxHalfAngleRad && distPx <= coneLimit;
            const dist = Math.max(2, Math.round(Math.max(0, distPx - 32) / 1.15));
            // Show live distance continuously even when outside sensor beam cone or range
            const activeDist = dist;

            if (typeof window !== "undefined") {
                window.__twinlab_ultrasonic_distance = activeDist;
                if (!window.__twinlab_sensor_live) window.__twinlab_sensor_live = {};
                window.__twinlab_sensor_live[id] = {
                    measuredDistanceCm: activeDist,
                    distanceCm: activeDist,
                    inRange,
                    targetBallX: nextX,
                    targetBallY: nextY
                };
            }

            if (onUpdate) {
                onUpdate({
                    targetBallX: nextX,
                    targetBallY: nextY,
                    distanceCm: activeDist,
                    measuredDistanceCm: activeDist,
                    targetAngle: Math.round(phi * 1000) / 1000,
                    inRange
                });
            }
        };

        updatePosition(e);

        const handlePointerMove = (moveEvt) => {
            moveEvt.stopPropagation();
            moveEvt.preventDefault();
            updatePosition(moveEvt);
        };

        const handlePointerUp = (upEvt) => {
            upEvt && upEvt.stopPropagation && upEvt.stopPropagation();
            setIsDraggingBall(false);
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("mousemove", handlePointerMove);
            window.removeEventListener("mouseup", handlePointerUp);
        };

        window.addEventListener("pointermove", handlePointerMove, { passive: false });
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("mousemove", handlePointerMove, { passive: false });
        window.addEventListener("mouseup", handlePointerUp);
    };

    // Interactive mouse/touch drag handler for PIR motion sensor target ball
    const handlePirBallDragStart = (e) => {
        if (isWireMode) return;
        e && e.stopPropagation && e.stopPropagation();
        e && e.preventDefault && e.preventDefault();
        setIsDraggingPirBall(true);

        const svgEl = pirConeSvgRef.current;
        if (!svgEl) return;

        const updatePosition = (evt) => {
            const localPt = getLocalSvgPoint(svgEl, evt.clientX, evt.clientY);
            if (!localPt) return;

            const nextX = Math.round(localPt.x);
            const nextY = Math.round(localPt.y);
            setLocalPirBallPos({ x: nextX, y: nextY });

            // PIR lens center is located at (16, -70)
            const dx = nextX - 16;
            const dy = -70 - nextY;
            const phi = Math.atan2(dx, dy);
            const distPx = Math.hypot(dx, dy);
            const rM = component?.rangeM != null ? component.rangeM : 5;
            const coneLimit = 60 + rM * 35;
            const pirAngleRad = (32 * Math.PI) / 180;
            const inCone = dy > 0 && Math.abs(phi) <= pirAngleRad && distPx <= coneLimit;

            if (onUpdate) {
                onUpdate({
                    pirBallX: nextX,
                    pirBallY: nextY,
                    motionActive: inCone,
                    isMotion: inCone
                });
            }
        };

        updatePosition(e);

        const handlePointerMove = (moveEvt) => {
            moveEvt.stopPropagation();
            moveEvt.preventDefault();
            updatePosition(moveEvt);
        };

        const handlePointerUp = (upEvt) => {
            upEvt && upEvt.stopPropagation && upEvt.stopPropagation();
            setIsDraggingPirBall(false);
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("mousemove", handlePointerMove);
            window.removeEventListener("mouseup", handlePointerUp);
        };

        window.addEventListener("pointermove", handlePointerMove, { passive: false });
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("mousemove", handlePointerMove, { passive: false });
        window.addEventListener("mouseup", handlePointerUp);
    };

    return (
        <div 
            className={`canvas-small-comp comp-${type} ${isSelected ? "selected" : ""}`}
            style={{
                transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                transformOrigin: "0 0"
            }}
            onMouseLeave={() => setHoveredTerminal(null)}
            onMouseDown={(e) => {
                e.stopPropagation();
                if (isSimulating && (type === "button" || type === "pushbutton" || type === "slide-switch" || type === "switch-spdt" || type === "switch-spst")) {
                    return;
                }
                onSelect && onSelect(id, e);
                onMouseDown && onMouseDown(e, id);
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (isSimulating && (type === "button" || type === "pushbutton" || type === "slide-switch" || type === "switch-spdt" || type === "switch-spst")) {
                    return;
                }
                onSelect && onSelect(id, e);
            }}
        >
            {/* RESISTOR: 64px span (4 grid units of 16px). Pins at (0, 0) and (64, 0) */}
            {type === "resistor" && (() => {
                const curResistance = resistance || 220;
                const bands = getResistorColorBands(curResistance);
                const rLabel = curResistance >= 1e6 
                    ? `${+(curResistance / 1e6).toFixed(2)}MΩ` 
                    : curResistance >= 1e3 
                        ? `${+(curResistance / 1e3).toFixed(2)}kΩ` 
                        : `${curResistance}Ω`;
                const isConducting = Boolean(isSimulating && (simState?.isPowered || simState?.isDischarging || simState?.current > 0));
                const isBurning = Boolean(isSimulating && (simState?.isOverheated || simState?.isBurning));
                const isSevereBurn = Boolean(isSimulating && (simState?.overloadRatio >= 3));

                return (
                    <div className={`resistor-container ${isConducting ? "is-conducting" : ""} ${isBurning ? "is-burning" : ""} ${isSevereBurn ? "is-severe-burn" : ""}`}>
                        {/* Continuous Shiny Metallic Silver Wire Track ("branches") linking Pin 1 (0,0) and Pin 2 (64,0) to Ceramic Body */}
                        <div className="resistor-wire-track"></div>
                        <div className="resistor-hole-lead lead-left"></div>
                        <div className="resistor-hole-lead lead-right"></div>

                        {/* Terminal Pin 1 at (0, 0) */}
                        <span 
                            className={`terminal-pin pin-1 ${hoveredTerminal === "r1" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("r1")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "r1", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 0); }}
                            onClick={(e) => handleTerminalPress(e, "r1", 0, 0)}
                        />
                        {hoveredTerminal === "r1" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 1
                            </div>
                        )}

                        {/* Ceramic Body */}
                        <div className={`resistor-ceramic-body ${isConducting ? "active-conducting" : ""} ${isBurning ? "active-burning" : ""}`}>
                            <span className="band" style={{ backgroundColor: bands[0] }}></span>
                            <span className="band" style={{ backgroundColor: bands[1] }}></span>
                            <span className="band" style={{ backgroundColor: bands[2] }}></span>
                            <span className="band" style={{ backgroundColor: bands[3] }}></span>
                            {isConducting && !isBurning && <div className="resistor-thermal-glow"></div>}
                            {isBurning && <div className="resistor-char-overlay"></div>}
                        </div>

                        {/* Slow-burn rising smoke wisps when power exceeds wattage rating */}
                        {isBurning && (
                            <div className="resistor-smoke-plume" aria-hidden="true">
                                <span className="smoke-wisp w1"></span>
                                <span className="smoke-wisp w2"></span>
                                <span className="smoke-wisp w3"></span>
                            </div>
                        )}

                        {/* Terminal Pin 2 at (64, 0) */}
                        <span 
                            className={`terminal-pin pin-2 ${hoveredTerminal === "r2" ? "targeted" : ""}`}
                            style={{ left: 64, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("r2")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "r2", 64, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 64, 0)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 64, 0); }}
                            onClick={(e) => handleTerminalPress(e, "r2", 64, 0)}
                        />
                        {hoveredTerminal === "r2" && (
                            <div className="terminal-hover-tooltip" style={{ left: 64, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 2
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* REALISTIC 5mm THROUGH-HOLE LED WITH ANVIL, DIE, BOND WIRE, BULLET DOME & BLAST BURNOUT */}
            {type === "led" && (() => {
                const ledShades = getLedColors(color);
                const isBurned = simState?.status === "burned" || (!simState?.isOn && simState?.isOverloaded);
                const isLit = Boolean(simState?.isOn && !isBurned);
                const isDim = Boolean(isLit && (simState?.isDim || (simState?.brightness != null && simState.brightness < 0.5)));
                const brightness = simState?.brightness || (isDim ? 0.35 : (isLit ? 0.9 : 0));

                return (
                    <div 
                        className={`led-container ${isLit ? (isDim ? "is-lit is-dim" : "is-lit is-bright") : "is-dull"} ${simState?.isOverloaded ? "is-overloaded" : ""}`}
                        style={{ 
                            "--led-color": ledShades.base,
                            "--led-brightness": brightness
                        }}
                    >
                        {isBurned && (
                            <div className="comp-smoke-plume" style={{ left: 8, top: -36 }} aria-hidden="true">
                                <span className="smoke-wisp w1"></span>
                                <span className="smoke-wisp w2"></span>
                                <span className="smoke-wisp w3"></span>
                            </div>
                        )}
                        {/* Clickable Hit-Box covering entire 5mm LED dome & body to open properties */}
                        <div 
                            className="led-hitbox"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!isWireMode && onSelect) onSelect(id);
                            }}
                            onMouseDown={(e) => {
                                if (!isWireMode) {
                                    onSelect && onSelect(id);
                                    onMouseDown && onMouseDown(e, id);
                                }
                            }}
                        />

                        <svg 
                            className="led-realistic-svg" 
                            viewBox="-12 -54 40 60" 
                            width="40" 
                            height="60"
                        >
                            <defs>
                                {/* Silver Metal Lead Gradient */}
                                <linearGradient id={`led-lead-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#94a3b8" />
                                    <stop offset="45%" stopColor="#f8fafc" />
                                    <stop offset="70%" stopColor="#cbd5e1" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>

                                {/* Translucent Glass Dome Gradient with Dynamic Dim/Bright Light */}
                                <radialGradient id={`led-dome-grad-${id}`} cx="35%" cy="25%" r="75%">
                                    <stop offset="0%" stopColor="#ffffff" stopOpacity={isLit ? (isDim ? "0.65" : "0.98") : "0.35"} />
                                    <stop offset="25%" stopColor={isLit ? ledShades.base : (ledShades.unlitBase || ledShades.base)} stopOpacity={isLit ? (isDim ? "0.78" : "0.98") : "0.65"} />
                                    <stop offset="70%" stopColor={isLit ? ledShades.base : (ledShades.unlitBase || ledShades.base)} stopOpacity={isLit ? (isDim ? "0.88" : "1.0") : "0.75"} />
                                    <stop offset="100%" stopColor={isLit ? (isDim ? ledShades.rim : ledShades.darkLit) : ledShades.darkUnlit} stopOpacity="0.95" />
                                </radialGradient>

                                {/* Overloaded / Burned Out Carbon Black Gradient */}
                                <radialGradient id={`led-burned-grad-${id}`} cx="45%" cy="35%" r="70%">
                                    <stop offset="0%" stopColor="#52525b" />
                                    <stop offset="35%" stopColor="#27272a" />
                                    <stop offset="70%" stopColor="#18181b" />
                                    <stop offset="100%" stopColor="#09090b" />
                                </radialGradient>

                                {/* Adaptive Volumetric Core Glow */}
                                <filter id={`led-glow-${id}`} x="-100%" y="-100%" width="300%" height="300%">
                                    <feGaussianBlur stdDeviation={isDim ? "1.8" : "4.8"} result="coloredBlur"/>
                                    <feMerge>
                                        <feMergeNode in="coloredBlur"/>
                                        {!isDim && <feMergeNode in="coloredBlur" opacity="0.6"/>}
                                        <feMergeNode in="SourceGraphic"/>
                                    </feMerge>
                                </filter>
                            </defs>

                            {/* Volumetric Emissive Ambient Backlight Glow */}
                            {isLit && (
                                <circle 
                                    cx="8" 
                                    cy="-30" 
                                    r={isDim ? "14" : "22"} 
                                    fill={ledShades.base} 
                                    opacity={isDim ? "0.22" : "0.65"} 
                                    filter={`url(#led-glow-${id})`}
                                />
                            )}

                            {/* 1. Metal Leads (Through-Hole Pins connecting to Breadboard) with interactive hover */}
                            <rect 
                                x="-2" 
                                y="-14" 
                                width="4" 
                                height="14" 
                                rx="0.6" 
                                fill={`url(#led-lead-grad-${id})`} 
                                style={{ pointerEvents: "auto", cursor: "pointer" }}
                                onMouseEnter={() => setHoveredTerminal("anode")}
                                onMouseLeave={() => setHoveredTerminal(null)}
                                onMouseDown={(e) => handleTerminalMouseDown(e, "anode", 0, 0)}
                                onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                                onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 0); }}
                                onClick={(e) => handleTerminalPress(e, "anode", 0, 0)}
                            />
                            <rect 
                                x="14" 
                                y="-14" 
                                width="4" 
                                height="14" 
                                rx="0.6" 
                                fill={`url(#led-lead-grad-${id})`} 
                                style={{ pointerEvents: "auto", cursor: "pointer" }}
                                onMouseEnter={() => setHoveredTerminal("cathode")}
                                onMouseLeave={() => setHoveredTerminal(null)}
                                onMouseDown={(e) => handleTerminalMouseDown(e, "cathode", 16, 0)}
                                onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                                onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 16, 0); }}
                                onClick={(e) => handleTerminalPress(e, "cathode", 16, 0)}
                            />

                            {/* 2. Internal Lead Frame (Visible through epoxy lens) */}
                            <g className="led-internal-frame" opacity={simState?.isOverloaded ? 0.35 : 0.75}>
                                {/* Anode Post (Left Post) */}
                                <path d="M 0 -14 L 3 -18 L 3 -29" stroke={`url(#led-lead-grad-${id})`} strokeWidth="1.6" strokeLinecap="round" fill="none" />
                                {/* Cathode Anvil (Right Anvil with Reflector Cup) */}
                                <path d="M 16 -14 L 13 -18 L 13 -26 L 6 -28 L 6 -30 L 11 -30 L 13 -27 Z" fill={`url(#led-lead-grad-${id})`} />
                                {/* Semiconductor Die (Chip in Reflector Cup) */}
                                <rect x="7.2" y="-29.2" width="1.8" height="1.8" rx="0.3" fill={simState?.isOn ? "#ffffff" : "#fbbf24"} />
                                {/* Gold Bond Wire */}
                                {!simState?.isOverloaded && (
                                    <path d="M 3 -29 Q 5 -33 7.8 -29" stroke="#f59e0b" strokeWidth="0.6" fill="none" />
                                )}
                            </g>

                            {/* 3. Base Collar / Flange (Color-matched to LED color) */}
                            <path 
                                d="M -3 -14 L 17 -14 L 19 -16 L 19 -18 L -3 -18 Z" 
                                fill={simState?.isOverloaded ? `url(#led-burned-grad-${id})` : `url(#led-dome-grad-${id})`}
                                stroke={simState?.isOverloaded ? "#3f3f46" : ledShades.rim}
                                strokeWidth="0.6"
                            />

                            {/* 4. Cylindrical Body + Parabolic Bullet Dome */}
                            <path 
                                className="led-dome-path"
                                d="M -2 -18 L -2 -31 C -2 -44 8 -46 8 -46 C 8 -46 18 -44 18 -31 L 18 -18 Z" 
                                fill={simState?.isOverloaded ? `url(#led-burned-grad-${id})` : `url(#led-dome-grad-${id})`}
                                stroke={simState?.isOverloaded ? "#27272a" : (simState?.isOn ? "#ffffff" : ledShades.rim)}
                                strokeWidth={simState?.isOn ? "1" : "0.7"}
                                filter={simState?.isOn ? `url(#led-glow-${id})` : "none"}
                            />

                            {/* 5. Realistic Specular Curved Glass Highlight */}
                            {!simState?.isOverloaded && (
                                <path 
                                    d="M 0 -22 L 0 -31 C 0 -38 5 -43 8 -44" 
                                    stroke="rgba(255, 255, 255, 0.75)" 
                                    strokeWidth="1.4" 
                                    strokeLinecap="round" 
                                    fill="none" 
                                />
                            )}

                            {/* 6. Realistic Overload / Burnout Crack & Soot */}
                            {simState?.isOverloaded && (
                                <g className="led-blast-cracks">
                                    <path d="M 8 -44 L 6 -36 L 9 -30 L 4 -23 L 7 -18" stroke="#71717a" strokeWidth="1" strokeLinecap="round" fill="none" />
                                    <path d="M 6 -36 L 12 -38 L 15 -32" stroke="#52525b" strokeWidth="0.8" strokeLinecap="round" fill="none" />
                                    <circle cx="8" cy="-30" r="5" fill="rgba(0,0,0,0.7)" />
                                </g>
                            )}
                        </svg>

                        {/* 7. Animated Blast Explosion: Starburst Flash & Rising Smoke Puffs */}
                        {simState?.isOverloaded && (
                            <div className="led-blast-effects">
                                <div className="blast-flash-starburst"></div>
                                <div className="blast-smoke-cloud smoke-1"></div>
                                <div className="blast-smoke-cloud smoke-2"></div>
                                <div className="blast-smoke-cloud smoke-3"></div>
                                <div className="blast-sparks-ring"></div>
                            </div>
                        )}

                        {/* Hover Tooltips explicitly mentioning Anode and Cathode */}
                        {hoveredTerminal === "anode" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Anode (+)
                            </div>
                        )}
                        {hoveredTerminal === "cathode" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Cathode (−)
                            </div>
                        )}

                        {/* Accurate Terminal Pins directly at (0, 0) and (16, 0) with Polarity Badges */}
                        <span 
                            className={`terminal-pin pin-anode ${hoveredTerminal === "anode" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("anode")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "anode", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 0); }}
                            onClick={(e) => handleTerminalPress(e, "anode", 0, 0)}
                        >
                            <span className="led-pin-label anode-plus" style={{ color: ledShades.base }}>+</span>
                        </span>
                        <span 
                            className={`terminal-pin pin-cathode ${hoveredTerminal === "cathode" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("cathode")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "cathode", 16, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 16, 0); }}
                            onClick={(e) => handleTerminalPress(e, "cathode", 16, 0)}
                        >
                            <span className="led-pin-label cathode-minus">−</span>
                        </span>
                    </div>
                );
            })()}

            {/* CERAMIC CAPACITOR: 16px span. Pins at (0, 0) and (16, 0) */}
            {type === "capacitor-ceramic" && (() => {
                const isOverloaded = Boolean(isSimulating && simState?.isOverloaded);
                const isCharged = Boolean(isSimulating && !isOverloaded && (simState?.isPowered || simState?.isDischarging));
                return (
                    <div className={`capacitor-container ${isCharged ? "is-charged" : ""} ${isOverloaded ? "is-overloaded" : ""}`}>
                        {/* Metallic Wire Leads extending from Disc base to Pins (0, 0) and (16, 0) */}
                        <svg className="cap-leads-svg" viewBox="-4 -30 24 32" width="24" height="32" style={{ position: "absolute", top: -30, left: -4, pointerEvents: "none" }}>
                            <line x1="0" y1="0" x2="4" y2="-12" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                            <line x1="16" y1="0" x2="12" y2="-12" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                        </svg>
                        <div className={`ceramic-disc ${isCharged ? "active-dielectric" : ""} ${isOverloaded ? "is-overloaded" : ""}`}>
                            <span>104</span>
                            {isCharged && <div className="cap-charge-glow"></div>}
                        </div>
                        {isOverloaded && (
                            <div className="comp-smoke-plume" style={{ left: 8, top: -28 }} aria-hidden="true">
                                <span className="smoke-wisp w1"></span>
                                <span className="smoke-wisp w2"></span>
                                <span className="smoke-wisp w3"></span>
                            </div>
                        )}
                        <span 
                            className={`terminal-pin pin-1 ${hoveredTerminal === "cap1" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("cap1")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "cap1", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 0); }}
                            onClick={(e) => handleTerminalPress(e, "cap1", 0, 0)}
                        />
                        {hoveredTerminal === "cap1" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 1
                            </div>
                        )}
                        <span 
                            className={`terminal-pin pin-2 ${hoveredTerminal === "cap2" ? "targeted" : ""}`}
                            style={{ left: 16, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("cap2")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "cap2", 16, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 16, 0); }}
                            onClick={(e) => handleTerminalPress(e, "cap2", 16, 0)}
                        />
                        {hoveredTerminal === "cap2" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 2
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* TACTILE PUSHBUTTON: 32px x 32px span. 4 Pins */}
            {(type === "button" || type === "pushbutton") && (() => {
                const pressButton = (e) => {
                    e && e.stopPropagation && e.stopPropagation();
                    if (isWireMode) return;
                    onUpdate && onUpdate({ isPressed: true });
                    const handleUp = () => {
                        window.removeEventListener("mouseup", handleUp);
                        window.removeEventListener("pointerup", handleUp);
                        window.removeEventListener("touchend", handleUp);
                        setTimeout(() => {
                            onUpdate && onUpdate({ isPressed: false });
                        }, 180);
                    };
                    window.addEventListener("mouseup", handleUp);
                    window.addEventListener("pointerup", handleUp);
                    window.addEventListener("touchend", handleUp);
                };

                return (
                    <div 
                        className={`button-tactile-container ${isPressed ? "is-pressed" : ""}`}
                        onMouseDown={(e) => {
                            if (isSimulating) {
                                e.stopPropagation();
                                pressButton(e);
                            }
                        }}
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    >
                        <div 
                            className="tactile-case-body"
                            onMouseDown={(e) => {
                                if (isSimulating) {
                                    e.stopPropagation();
                                    pressButton(e);
                                }
                            }}
                            onClick={(e) => {
                                e.stopPropagation();
                            }}
                        >
                            <div 
                                className="tactile-round-actuator"
                                title={isSimulating ? (isPressed ? "Push Button: PRESSED" : "Push Button: Press and Hold to Actuate") : "Tactile Push Button"}
                                onMouseDown={(e) => {
                                    if (isSimulating) {
                                        e.stopPropagation();
                                        pressButton(e);
                                    }
                                }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                }}
                            >
                                <div className="actuator-inner-cap"></div>
                            </div>
                        </div>
                    <span 
                        className={`terminal-pin pin-tl ${hoveredTerminal === "btn1" ? "targeted" : ""}`}
                        onMouseEnter={() => setHoveredTerminal("btn1")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "btn1", 0, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 0); }}
                        onClick={(e) => handleTerminalPress(e, "btn1", 0, 0)}
                    />
                    {hoveredTerminal === "btn1" && (
                        <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Terminal 1a
                        </div>
                    )}
                    <span 
                        className={`terminal-pin pin-tr ${hoveredTerminal === "btn2" ? "targeted" : ""}`}
                        onMouseEnter={() => setHoveredTerminal("btn2")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "btn2", 32, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 32, 0)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 32, 0); }}
                        onClick={(e) => handleTerminalPress(e, "btn2", 32, 0)}
                    />
                    {hoveredTerminal === "btn2" && (
                        <div className="terminal-hover-tooltip" style={{ left: 32, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Terminal 1b
                        </div>
                    )}
                    <span 
                        className={`terminal-pin pin-bl ${hoveredTerminal === "btn3" ? "targeted" : ""}`}
                        onMouseEnter={() => setHoveredTerminal("btn3")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "btn3", 0, 32)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 0, 32)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 32); }}
                        onClick={(e) => handleTerminalPress(e, "btn3", 0, 32)}
                    />
                    {hoveredTerminal === "btn3" && (
                        <div className="terminal-hover-tooltip" style={{ left: 0, top: 32, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Terminal 2a
                        </div>
                    )}
                    <span 
                        className={`terminal-pin pin-br ${hoveredTerminal === "btn4" ? "targeted" : ""}`}
                        onMouseEnter={() => setHoveredTerminal("btn4")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "btn4", 32, 32)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 32, 32)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 32, 32); }}
                        onClick={(e) => handleTerminalPress(e, "btn4", 32, 32)}
                    />
                    {hoveredTerminal === "btn4" && (
                        <div className="terminal-hover-tooltip" style={{ left: 32, top: 32, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Terminal 2b
                        </div>
                    )}
                </div>
            );
        })()}

            {/* POTENTIOMETER: 32px span. 3 Terminals (0, 16px, 32px at Y=48) */}
            {type === "potentiometer" && (() => {
                const curWiper = wiperValue != null ? wiperValue : 0.5;
                const curAngle = -135 + curWiper * 270;
                const totalR = resistance || 10000;
                const currentOhms = Math.round(curWiper * totalR);
                const displayVal = currentOhms >= 1000 ? `${(currentOhms / 1000).toFixed(1)}kΩ` : `${currentOhms}Ω`;

                const handleDialMouseDown = (e) => {
                    e.stopPropagation();
                    if (isWireMode) return;
                    const dialElem = e.currentTarget;
                    const rect = dialElem.getBoundingClientRect();
                    const centerX = rect.left + rect.width / 2;
                    const centerY = rect.top + rect.height / 2;

                    const handleMove = (moveEvt) => {
                        const dx = moveEvt.clientX - centerX;
                        const dy = moveEvt.clientY - centerY;
                        let angleDeg = Math.atan2(dy, dx) * (180 / Math.PI);
                        // Normalize 0 at bottom/top
                        let normalizedWiper = (angleDeg + 135) / 270;
                        if (normalizedWiper < 0) normalizedWiper = 0;
                        if (normalizedWiper > 1) normalizedWiper = 1;
                        onUpdate && onUpdate({ wiperValue: Math.round(normalizedWiper * 100) / 100 });
                    };

                    const handleUp = () => {
                        window.removeEventListener("mousemove", handleMove);
                        window.removeEventListener("mouseup", handleUp);
                    };

                    window.addEventListener("mousemove", handleMove);
                    window.addEventListener("mouseup", handleUp);
                };

                return (
                    <div className="pot-container">
                        {/* Prominent Floating Resistance Value Badge Above Potentiometer */}
                        <div className="pot-floating-value-badge">
                            {displayVal}
                        </div>

                        <div className="pot-round-case">
                            {/* Realistic Turning Knob with Notched Pointer Knot */}
                            <div 
                                className="pot-rotary-knob"
                                style={{ transform: `rotate(${curAngle}deg)` }}
                                onMouseDown={handleDialMouseDown}
                            >
                                <div className="pot-knob-ridge-ring"></div>
                                <div className="pot-pointer-knot"></div>
                                <div className="pot-knob-cap"></div>
                            </div>
                        </div>
                        <div className="pot-lead-stems">
                            <div className="stem stem-1"></div>
                            <div className="stem stem-wiper"></div>
                            <div className="stem stem-2"></div>
                        </div>
                        <span 
                            className={`terminal-pin pin-t1 ${hoveredTerminal === "pot1" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("pot1")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "pot1", 0, 48)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 48)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 48); }}
                            onClick={(e) => handleTerminalPress(e, "pot1", 0, 48)}
                        />
                        {hoveredTerminal === "pot1" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 48, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 1
                            </div>
                        )}
                        <span 
                            className={`terminal-pin pin-wiper ${hoveredTerminal === "potW" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("potW")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "potW", 16, 48)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 48)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 16, 48); }}
                            onClick={(e) => handleTerminalPress(e, "potW", 16, 48)}
                        />
                        {hoveredTerminal === "potW" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 48, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Wiper
                            </div>
                        )}
                        <span 
                            className={`terminal-pin pin-t2 ${hoveredTerminal === "pot2" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("pot2")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "pot2", 32, 48)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 32, 48)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 32, 48); }}
                            onClick={(e) => handleTerminalPress(e, "pot2", 32, 48)}
                        />
                        {hoveredTerminal === "pot2" && (
                            <div className="terminal-hover-tooltip" style={{ left: 32, top: 48, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 2
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* SLIDE SWITCH (SPDT: 3 Terminals: 0, 16px, 32px at Y=16) */}
            {(type === "slide-switch" || type === "switch-spdt") && (() => {
                const isRight = switchState === "right";
                const handleToggle = (e) => {
                    e.stopPropagation();
                    if (isWireMode) return;
                    onUpdate && onUpdate({ switchState: isRight ? "left" : "right" });
                };

                return (
                    <div className={`switch-spdt-container ${isRight ? "pos-right" : "pos-left"}`}>
                        <div className="switch-metal-plate">
                            <div className="switch-slot-track">
                                <div 
                                    className="switch-knob-handle"
                                    onClick={handleToggle}
                                >
                                    <div className="handle-ridges"></div>
                                </div>
                            </div>
                        </div>
                        <div className="switch-lead-stems">
                            <div className="stem stem-1"></div>
                            <div className="stem stem-com"></div>
                            <div className="stem stem-2"></div>
                        </div>
                        <span 
                            className={`terminal-pin pin-sw1 ${hoveredTerminal === "sw1" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("sw1")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "sw1", 0, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 16)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 16); }}
                            onClick={(e) => handleTerminalPress(e, "sw1", 0, 16)}
                        />
                        {hoveredTerminal === "sw1" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 1
                            </div>
                        )}
                        <span 
                            className={`terminal-pin pin-swcom ${hoveredTerminal === "swcom" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("swcom")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "swcom", 16, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 16)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 16, 16); }}
                            onClick={(e) => handleTerminalPress(e, "swcom", 16, 16)}
                        />
                        {hoveredTerminal === "swcom" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Common
                            </div>
                        )}
                        <span 
                            className={`terminal-pin pin-sw2 ${hoveredTerminal === "sw2" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("sw2")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "sw2", 32, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 32, 16)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 32, 16); }}
                            onClick={(e) => handleTerminalPress(e, "sw2", 32, 16)}
                        />
                        {hoveredTerminal === "sw2" && (
                            <div className="terminal-hover-tooltip" style={{ left: 32, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 2
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* REALISTIC MINIMAL BATTERY WITH DIGITAL VOLTAGE DISPLAY & DISCHARGING ANIMATION */}
            {type === "battery-9v" && (
                <div className={`battery-tinkercad-real ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "active-discharging" : ""} ${isSimulating && simState?.isShortCircuit ? "short-circuited" : ""}`}>
                    {/* 1. TOP BRACKET WITH PROTRUDING METALLIC TERMINALS & SHARP NEEDLE PINS */}
                    <div className="battery-top-bracket">
                        {/* Negative Terminal Post (GND) */}
                        <div 
                            className={`battery-sharp-terminal term-neg ${hoveredTerminal === "neg" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("neg")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "batNeg", 24, -14)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 24, -14)}
                            onDoubleClick={(e) => {
                                e.stopPropagation();
                                handleTerminalAction(e, 24, -14);
                            }}
                            onClick={(e) => handleTerminalPress(e, "batNeg", 24, -14)}
                        >
                            <div className="terminal-post-pillar"></div>
                            <div className="terminal-collar neg-collar"></div>
                            <div className="terminal-needle-pin">
                                <span className="needle-tip-dot"></span>
                            </div>

                            {/* Clean Minimal Badge */}
                            {hoveredTerminal === "neg" && (
                                <div className="terminal-hover-tooltip" style={{ left: 24, top: -14, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                    Negative (−)
                                </div>
                            )}
                        </div>

                        {/* Positive Terminal Post (Voltage) */}
                        <div 
                            className={`battery-sharp-terminal term-pos ${hoveredTerminal === "pos" ? "targeted" : ""}`}
                            onMouseEnter={() => setHoveredTerminal("pos")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "batPos", 72, -14)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 72, -14)}
                            onDoubleClick={(e) => {
                                e.stopPropagation();
                                handleTerminalAction(e, 72, -14);
                            }}
                            onClick={(e) => handleTerminalPress(e, "batPos", 72, -14)}
                        >
                            <div className="terminal-post-pillar"></div>
                            <div className="terminal-collar pos-collar"></div>
                            <div className="terminal-needle-pin">
                                <span className="needle-tip-dot"></span>
                            </div>

                            {/* Clean Minimal Badge */}
                            {hoveredTerminal === "pos" && (
                                <div className="terminal-hover-tooltip" style={{ left: 72, top: -14, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                    Positive (+)
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 2. COPPER/CARAMEL SHOULDER BAND WITH CIRCULAR STAMPED POLARITIES */}
                    <div className={`battery-copper-band ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "band-discharging" : ""}`}>
                        <div className="polarity-circle neg-circ">
                            <span>−</span>
                        </div>
                        <div className="polarity-circle pos-circ">
                            <span>+</span>
                        </div>
                    </div>

                    {/* 3. MINIMAL MATTE DARK BODY WITH REALISTIC DIGITAL LCD DISPLAY & DISCHARGE STATUS */}
                    <div className="battery-minimal-body">
                        <div className="battery-digital-display">
                            <div className={`display-bezel ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "bezel-discharging" : ""}`}>
                                <div className={`lcd-screen ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "screen-discharging" : ""}`}>
                                    <div className="lcd-header-row">
                                        <span className="lcd-text">{voltageDisplay}</span>
                                        {isSimulating && (simState?.isDischarging || simState?.currentMa > 0) && (
                                            <span className="lcd-drain-bolt">⚡</span>
                                        )}
                                    </div>
                                    {isSimulating && (simState?.isDischarging || simState?.currentMa > 0) && (
                                        <div className="battery-drain-track">
                                            <div className="battery-drain-pulse"></div>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className={`display-subtext ${isSimulating && simState?.isShortCircuit ? "subtext-short" : (isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "subtext-discharging" : "")}`}>
                                {isSimulating && simState?.isShortCircuit 
                                    ? "⚠️ SHORT CIRCUIT" 
                                    : (isSimulating && (simState?.isDischarging || simState?.currentMa > 0)) 
                                        ? `DRAIN • ${simState.currentMa || 20}mA` 
                                        : "DC VOLTAGE"}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* BUZZER: 16px span. Pins at (0, 32) and (16, 32) */}
            {type === "buzzer" && (
                <div className={`buzzer-container ${isBuzzerActive ? "is-beeping" : ""}`}>
                    <div className="buzzer-cylinder">
                        <div className="buzzer-sound-hole"></div>
                        <span className="plus-mark">+</span>
                        {isBuzzerActive && (
                            <div className="buzzer-soundwaves-radiator">
                                <div className="sonic-ring ring-1"></div>
                                <div className="sonic-ring ring-2"></div>
                                <div className="sonic-ring ring-3"></div>
                                <div className="sonic-arc-left"></div>
                                <div className="sonic-arc-right"></div>
                            </div>
                        )}
                    </div>
                    <span 
                        className={`terminal-pin pin-pos ${hoveredTerminal === "buzzerPos" ? "targeted" : ""}`}
                        onMouseEnter={() => setHoveredTerminal("buzzerPos")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "buzPos", 0, 32)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 0, 32)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 0, 32); }}
                        onClick={(e) => handleTerminalPress(e, "buzPos", 0, 32)}
                    />
                    {hoveredTerminal === "buzzerPos" && (
                        <div className="terminal-hover-tooltip" style={{ left: 0, top: 32, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Positive (+)
                        </div>
                    )}
                    <span 
                        className={`terminal-pin pin-neg ${hoveredTerminal === "buzzerNeg" ? "targeted" : ""}`}
                        onMouseEnter={() => setHoveredTerminal("buzzerNeg")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "buzNeg", 16, 32)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 16, 32)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, 16, 32); }}
                        onClick={(e) => handleTerminalPress(e, "buzNeg", 16, 32)}
                    />
                    {hoveredTerminal === "buzzerNeg" && (
                        <div className="terminal-hover-tooltip" style={{ left: 16, top: 32, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Negative (−)
                        </div>
                    )}
                </div>
            )}

            {/* AA & AAA BATTERY PACK (WITH 1, 2, 4 CELL OPTIONS, COVER SWITCH & BLAST EFFECT) */}
            {(type === "battery-aa" || type === "battery-aaa") && (() => {
                const cellCount = cells || (voltage === 1.5 ? 1 : voltage === 6 ? 4 : voltage === 4.5 ? 3 : 2);
                const isAAA = type === "battery-aaa";
                const cellWidth = isAAA ? 30 : 38;
                const totalWidth = cellCount === 1 ? 64 : cellCount === 4 ? 176 : cellCount === 3 ? 140 : 96;
                const posLeadX = totalWidth - 20;
                const negLeadX = 20;
                const userHasSwitch = Boolean(hasSwitch);
                const isSwitchOn = userHasSwitch ? (switchState !== false && isOn !== false) : true;
                const caseColor = color || "#18181b";

                return (
                    <div 
                        className={`aa-battery-case ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "active-discharging" : ""} ${isSimulating && simState?.isShortCircuit ? "short-circuited" : ""}`} 
                        style={{ width: totalWidth, "--case-bg": caseColor }}
                    >
                        {/* Terminal Lead Wires */}
                        <div className="battery-leads-header">
                            {/* Negative Lead (Black) */}
                            <div 
                                className={`aa-term-pin term-neg ${hoveredTerminal === "aaNeg" ? "targeted" : ""}`}
                                style={{ left: negLeadX }}
                                onMouseEnter={() => setHoveredTerminal("aaNeg")}
                                onMouseLeave={() => setHoveredTerminal(null)}
                                onMouseDown={(e) => handleTerminalMouseDown(e, "aaNeg", negLeadX, -14)}
                                onMouseUp={(e) => handleTerminalMouseUp(e, negLeadX, -14)}
                                onClick={(e) => handleTerminalPress(e, "aaNeg", negLeadX, -14)}
                                onDoubleClick={(e) => handleTerminalAction(e, negLeadX, -14)}
                            >
                                <div className="lead-wire lead-neg"></div>
                                <span className="needle-tip-dot"></span>
                                {hoveredTerminal === "aaNeg" && (
                                    <div className="terminal-hover-tooltip" style={{ left: negLeadX, top: -14, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                        GND (−)
                                    </div>
                                )}
                            </div>

                            {/* Positive Lead (Red) */}
                            <div 
                                className={`aa-term-pin term-pos ${hoveredTerminal === "aaPos" ? "targeted" : ""}`}
                                style={{ left: posLeadX }}
                                onMouseEnter={() => setHoveredTerminal("aaPos")}
                                onMouseLeave={() => setHoveredTerminal(null)}
                                onMouseDown={(e) => handleTerminalMouseDown(e, "aaPos", posLeadX, -14)}
                                onMouseUp={(e) => handleTerminalMouseUp(e, posLeadX, -14)}
                                onClick={(e) => handleTerminalPress(e, "aaPos", posLeadX, -14)}
                                onDoubleClick={(e) => handleTerminalAction(e, posLeadX, -14)}
                            >
                                <div className="lead-wire lead-pos"></div>
                                <span className="needle-tip-dot"></span>
                                {hoveredTerminal === "aaPos" && (
                                    <div className="terminal-hover-tooltip" style={{ left: posLeadX, top: -14, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                        {userHasSwitch ? (isSwitchOn ? `${(cellCount * 1.5).toFixed(1)}V (+)` : "0V (Switch OFF)") : `${(cellCount * 1.5).toFixed(1)}V (+)`}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Top Case Lid: Optional Integrated Switch (User-Controlled) */}
                        {userHasSwitch ? (
                            <div className="battery-case-lid">
                                <div 
                                    className={`lid-switch-track ${isSwitchOn ? "switch-on" : "switch-off"}`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const nextState = !isSwitchOn;
                                        onUpdate && onUpdate({ switchState: nextState, isOn: nextState });
                                    }}
                                >
                                    <div className="lid-switch-thumb"></div>
                                    <span className="lid-switch-label">{isSwitchOn ? "ON" : "OFF"}</span>
                                </div>
                                <span className={`battery-power-led ${isSwitchOn && isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "glowing" : ""}`}></span>
                            </div>
                        ) : (
                            <div className="battery-case-lid sealed-lid">
                                <div className="wire-grommet-dot neg-grommet" style={{ left: negLeadX }}></div>
                                <div className="wire-grommet-dot pos-grommet" style={{ left: posLeadX }}></div>
                            </div>
                        )}

                        {/* Active Energy Discharge HUD Badge */}
                        {isSimulating && (simState?.isDischarging || simState?.currentMa > 0) && (
                            <div className="aa-discharge-badge">
                                <span className="aa-discharge-bolt">⚡</span>
                                <span className="aa-discharge-text">DRAIN • {simState?.currentMa || 20}mA</span>
                            </div>
                        )}

                        {/* Molded ABS Enclosure with Cells */}
                        <div className="aa-molded-holder">
                            <div className="holder-rim">
                                {[...Array(cellCount)].map((_, idx) => (
                                    <div key={`cell-${idx}`} className={`battery-cylindrical-cell ${isAAA ? "is-aaa" : "is-aa"} ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "cell-discharging" : ""}`} style={{ width: cellWidth }}>
                                        <div className="cell-nipple-top"></div>
                                        <div className="cell-copper-shoulder">
                                            <span className="cell-plus">+</span>
                                        </div>
                                        <div className="cell-matte-body">
                                            <span className="cell-label-text">{isAAA ? "AAA" : "AA"}</span>
                                            <span className="cell-volt-text">1.5V</span>
                                            <span className="cell-brand-x">X</span>
                                        </div>
                                        <div className="cell-spring-contact">
                                            <span className="spring-coil"></span>
                                            <span className="cell-minus">−</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="holder-spec-tag">
                                {cellCount}× {isAAA ? "AAA" : "AA"} • {(cellCount * 1.5).toFixed(1)}V DC
                            </div>
                        </div>

                        {/* Realistic Explosion / Blast Animation when Short-Circuited */}
                        {(simState?.isShortCircuit || simState?.isOverloaded) && (
                            <div className="battery-blast-fireball-wrap">
                                <div className="blast-core-flash"></div>
                                <div className="blast-smoke smoke-1"></div>
                                <div className="blast-smoke smoke-2"></div>
                                <div className="blast-smoke smoke-3"></div>
                                <div className="blast-spark-shower">
                                    <span className="spark sp-1"></span>
                                    <span className="spark sp-2"></span>
                                    <span className="spark sp-3"></span>
                                    <span className="spark sp-4"></span>
                                </div>
                                <div className="scorch-overlay-mark"></div>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* REALISTIC 16x2 & 20x4 CHARACTER LCD (4-PIN I2C OR 16-PIN PARALLEL HEADER) */}
            {(type === "lcd-1602" || type === "lcd-2004" || type === "lcd-2004-16pin" || type?.startsWith("lcd")) && (() => {
                const is2004 = type === "lcd-2004" || type === "lcd-2004-16pin" || Boolean(component?.is2004) || component?.size === "20x4";
                const is4Pin = type === "lcd-2004-16pin" ? false : (component?.is4Pin != null ? Boolean(component.is4Pin) : (component?.interfaceType === "16pin" ? false : true));
                const numCols = is2004 ? 20 : 16;
                const numRows = is2004 ? 4 : 2;
                const curBacklightOn = backlightOn != null ? (backlightOn !== false) : (component?.backlightOn !== false);
                const curDisplayOn = displayOn != null ? (displayOn !== false) : (component?.displayOn !== false);
                const isPowered = Boolean(isSimulating && (
                    simState?.isPowered || 
                    (textLines && textLines.some(l => l && l.trim().length > 0)) || 
                    (component?.textLines && component.textLines.some(l => l && l.trim().length > 0)) ||
                    (curDisplayOn && isSimulating)
                ));
                const isBacklightActive = isPowered && curBacklightOn;
                const isDisplayVisible = isPowered && curDisplayOn;
                const bgColor = backlightColor || component?.backlightColor || "#0284c7";
                const txtColor = lcdTextColor || component?.lcdTextColor || "#ffffff";
                const contrastVal = contrast != null ? contrast : (component?.contrast != null ? component.contrast : 85);

                // Authentic HD44780 contrast curve
                const charOpacity = isDisplayVisible ? (contrastVal < 25 ? 0.08 : Math.min(1, contrastVal / 75)) : 0;
                const ghostOpacity = isBacklightActive ? (contrastVal > 85 ? ((contrastVal - 85) / 15) * 0.35 : 0.05) : 0;

                // Extract or default lines (Controlled by Arduino Code)
                const uninitializedBlocks = "■".repeat(numCols);
                const defaultLines = [
                    isPowered ? uninitializedBlocks : "",
                    "",
                    ...(is2004 ? ["", ""] : [])
                ];
                const activeLines = (textLines && Array.isArray(textLines) && textLines.length > 0)
                    ? textLines
                    : (component?.textLines && Array.isArray(component.textLines) && component.textLines.length > 0
                        ? component.textLines
                        : defaultLines);

                const LCD_PINS_16 = [
                    { id: "gnd", name: "GND", desc: "Ground (0V)" },
                    { id: "vcc", name: "VCC", desc: "Power (+5V)" },
                    { id: "v0",  name: "V0",  desc: "Contrast Adjustment" },
                    { id: "rs",  name: "RS",  desc: "Register Select" },
                    { id: "rw",  name: "RW",  desc: "Read / Write Select" },
                    { id: "e",   name: "E",   desc: "Enable Trigger" },
                    { id: "db0", name: "DB0", desc: "Data Bit 0" },
                    { id: "db1", name: "DB1", desc: "Data Bit 1" },
                    { id: "db2", name: "DB2", desc: "Data Bit 2" },
                    { id: "db3", name: "DB3", desc: "Data Bit 3" },
                    { id: "db4", name: "DB4", desc: "Data Bit 4" },
                    { id: "db5", name: "DB5", desc: "Data Bit 5" },
                    { id: "db6", name: "DB6", desc: "Data Bit 6" },
                    { id: "db7", name: "DB7", desc: "Data Bit 7" },
                    { id: "led_a", name: "LED+", desc: "Backlight Anode (+5V)" },
                    { id: "led_k", name: "LED-", desc: "Backlight Cathode (GND)" }
                ];

                const LCD_PINS_4 = [
                    { id: "gnd", name: "GND", desc: "Ground (0V)" },
                    { id: "vcc", name: "VCC", desc: "Power (+5V)" },
                    { id: "sda", name: "SDA", desc: "I2C Serial Data" },
                    { id: "scl", name: "SCL", desc: "I2C Serial Clock" }
                ];

                const activePinsList = is4Pin ? LCD_PINS_4 : LCD_PINS_16;

                const curRow = cursorRow != null ? cursorRow : (component?.cursorRow || 0);
                const curCol = cursorCol != null ? cursorCol : (component?.cursorCol || 0);
                const curBlink = blinkCursor != null ? blinkCursor : (component?.blinkCursor || false);
                const curShow = showCursor != null ? showCursor : (component?.showCursor || false);

                const pcbWidth = is2004 ? 320 : 294;
                const pcbHeight = is2004 ? 148 : 104;

                return (
                    <div 
                        className={`lcd-module-container ${is2004 ? "is-2004" : "is-1602"} ${isPowered ? "powered-on" : ""}`}
                        style={{
                            "--lcd-backlight": bgColor,
                            "--lcd-text-color": txtColor,
                            width: pcbWidth,
                            height: pcbHeight,
                            position: "relative"
                        }}
                    >
                        {/* High-Fidelity Green FR-4 PCB with Header Pins, 4 Corner Mounting Holes, and Silkscreen */}
                        <svg
                            className="lcd-pcb-svg"
                            viewBox={`0 0 ${pcbWidth} ${pcbHeight}`}
                            width={pcbWidth}
                            height={pcbHeight}
                            style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none", zIndex: 1 }}
                        >
                            <defs>
                                <linearGradient id={`lcd-pcb-grad-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#348e42" />
                                    <stop offset="50%" stopColor="#2e7d32" />
                                    <stop offset="100%" stopColor="#1e5c2a" />
                                </linearGradient>
                            </defs>

                            {/* Forest Green FR-4 PCB Body matching Tinkercad */}
                            <rect
                                x="0"
                                y="0"
                                width={pcbWidth}
                                height={pcbHeight}
                                rx="6"
                                fill={`url(#lcd-pcb-grad-${id})`}
                                stroke="#14532d"
                                strokeWidth="2"
                                filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))"
                            />

                            {/* 4 White Corner Mounting Screw Holes */}
                            {[
                                { cx: 12, cy: 16 },
                                { cx: pcbWidth - 12, cy: 16 },
                                { cx: 12, cy: pcbHeight - 16 },
                                { cx: pcbWidth - 12, cy: pcbHeight - 16 }
                            ].map((hole, hIdx) => (
                                <g key={hIdx}>
                                    <circle cx={hole.cx} cy={hole.cy} r="6.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
                                    <circle cx={hole.cx} cy={hole.cy} r="3.6" fill="#0f172a" />
                                </g>
                            ))}

                            {/* 4-Pin I2C Mode Backpack Silkscreen Graphics */}
                            {is4Pin && (
                                <g className="lcd-i2c-backpack-artwork">
                                    {/* I2C Header Boundary Box */}
                                    <rect x="18" y="2" width="62" height="28" rx="2" fill="#064e3b" stroke="#34d399" strokeWidth="0.8" opacity="0.8" />
                                    
                                    {/* 4 Copper Eyelet Pin Pads with Drill Holes */}
                                    {LCD_PINS_4.map((pin, idx) => {
                                        const px = 24 + idx * 16;
                                        return (
                                            <g key={pin.id}>
                                                <circle cx={px} cy="8" r="4.2" fill="#ca8a04" stroke="#eab308" strokeWidth="0.9" />
                                                <circle cx={px} cy="8" r="2.0" fill="#0f172a" />
                                                {/* Bold Silkscreen Pin Name */}
                                                <text
                                                    x={px}
                                                    y="22"
                                                    fill="#ffffff"
                                                    fontSize="6"
                                                    fontWeight="900"
                                                    fontFamily="monospace"
                                                    textAnchor="middle"
                                                    letterSpacing="0.02em"
                                                >
                                                    {pin.name}
                                                </text>
                                            </g>
                                        );
                                    })}

                                    {/* I2C Interface Header Silkscreen Text */}
                                    <text x="88" y="11" fill="#a7f3d0" fontSize="5.5" fontWeight="800" fontFamily="monospace">I2C INTERFACE</text>
                                    <text x="88" y="19" fill="#fde047" fontSize="4.8" fontWeight="700" fontFamily="monospace">ADDR: 0x27 (PCF8574)</text>

                                    {/* Mini Contrast Potentiometer Trimmer Graphic */}
                                    <g transform="translate(186, 4)">
                                        <rect x="0" y="0" width="14" height="14" rx="2" fill="#0284c7" stroke="#0369a1" strokeWidth="0.8" />
                                        <circle cx="7" cy="7" r="4" fill="#fbbf24" stroke="#d97706" strokeWidth="0.6" />
                                        <line x1="4.5" y1="7" x2="9.5" y2="7" stroke="#451a03" strokeWidth="1" strokeLinecap="round" />
                                        <text x="17" y="10" fill="#ffffff" fontSize="4.5" fontWeight="700" fontFamily="sans-serif">TRIM</text>
                                    </g>

                                    {/* SMD Power LED on Backpack */}
                                    <g transform="translate(226, 4)">
                                        <rect x="0" y="2" width="6" height="10" rx="1" fill="#18181b" stroke="#3f3f46" strokeWidth="0.6" />
                                        <circle cx="3" cy="7" r="2.2" fill={isPowered ? "#ef4444" : "#450a0a"} filter={isPowered ? "drop-shadow(0 0 3px #ef4444)" : "none"} />
                                        <text x="9" y="10" fill="#cbd5e1" fontSize="4.5" fontWeight="700" fontFamily="sans-serif">PWR</text>
                                    </g>

                                    {/* I2C Address Solder Jumper Pads A0 A1 A2 */}
                                    <g transform="translate(254, 5)">
                                        <rect x="0" y="0" width="4" height="6" rx="0.5" fill="#ca8a04" stroke="#713f12" strokeWidth="0.4" />
                                        <rect x="6" y="0" width="4" height="6" rx="0.5" fill="#ca8a04" stroke="#713f12" strokeWidth="0.4" />
                                        <rect x="12" y="0" width="4" height="6" rx="0.5" fill="#ca8a04" stroke="#713f12" strokeWidth="0.4" />
                                        <text x="0" y="12" fill="#94a3b8" fontSize="3.5" fontFamily="monospace">A0 A1 A2</text>
                                    </g>
                                </g>
                            )}

                            {/* 16-Pin Mode Eyelet Pin Pads and Vertical Silkscreen Labels along Top Edge */}
                            {!is4Pin && LCD_PINS_16.map((pin, idx) => {
                                const px = 24 + idx * 16;
                                return (
                                    <g key={pin.id}>
                                        {/* Annular Copper Pad with Drill Hole */}
                                        <circle cx={px} cy="8" r="3.8" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                                        <circle cx={px} cy="8" r="1.8" fill="#0f172a" />

                                        {/* Vertical Silkscreen Text Rotated 90° Reading Downward */}
                                        <text
                                            x={px - 2.8}
                                            y="17"
                                            fill="#ffffff"
                                            fontSize="5"
                                            fontWeight="900"
                                            fontFamily="monospace"
                                            textAnchor="start"
                                            transform={`rotate(90, ${px - 2.8}, 17)`}
                                            letterSpacing="0.04em"
                                        >
                                            {pin.name}
                                        </text>
                                    </g>
                                );
                            })}
                        </svg>

                        {/* Metallic Screen Bezel Frame Housing the Dot-Matrix Screen */}
                        <div
                            className="lcd-pcb-surface"
                            style={{
                                width: pcbWidth,
                                height: pcbHeight,
                                boxSizing: "border-box",
                                background: "transparent",
                                border: "none",
                                boxShadow: "none",
                                padding: "34px 18px 8px 18px",
                                position: "relative",
                                zIndex: 2
                            }}
                        >
                            <div className="lcd-bezel-frame" style={{ width: "100%", height: is2004 ? "104px" : "62px", boxSizing: "border-box", padding: "4px 6px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                {/* Dot-Matrix LCD Screen Area */}
                                <div
                                    className={`lcd-matrix-screen ${isBacklightActive ? "backlight-active" : "backlight-dark"}`}
                                    style={{
                                        opacity: isPowered ? 1 : 0.65,
                                        width: "100%",
                                        height: is2004 ? "92px" : "50px",
                                        boxSizing: "border-box",
                                        gridTemplateRows: `repeat(${numRows}, 1fr)`
                                    }}
                                >
                                    {Array.from({ length: numRows }).map((_, rIdx) => {
                                        const rawLine = activeLines[rIdx] || "";
                                        const chars = rawLine.padEnd(numCols, " ").slice(0, numCols).split("");

                                        return (
                                            <div key={rIdx} className={`lcd-text-row row-${rIdx + 1}`}>
                                                {chars.map((char, cIdx) => {
                                                    const isCursorCell = isPowered && rIdx === curRow && cIdx === curCol;
                                                    return (
                                                        <div 
                                                            key={cIdx} 
                                                            className={`lcd-matrix-cell ${isCursorCell && curBlink ? "cursor-blink" : ""}`}
                                                            style={{
                                                                "--ghost-opacity": ghostOpacity,
                                                                "--char-opacity": charOpacity
                                                            }}
                                                        >
                                                            {/* 5x8 Ghost Matrix Cell Block Background */}
                                                            <div className="lcd-ghost-block"></div>

                                                            {/* Character Glyphs */}
                                                            <span className="lcd-char-glyph">{char}</span>

                                                            {/* Underline Cursor */}
                                                            {isCursorCell && curShow && (
                                                                <span className="lcd-cursor-underline"></span>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Interactive Wire Terminal Pins for all Active Pins along Top Edge */}
                        {activePinsList.map((pin, idx) => {
                            const pinX = 24 + idx * 16;
                            const pinY = 0;
                            return (
                                <React.Fragment key={pin.id}>
                                    <span
                                        className={`terminal-pin pin-lcd-${pin.id} ${hoveredTerminal === `lcd_${pin.id}` ? "targeted" : ""}`}
                                        style={{ left: pinX, top: pinY, zIndex: 50 }}
                                        onMouseEnter={() => setHoveredTerminal(`lcd_${pin.id}`)}
                                        onMouseLeave={() => setHoveredTerminal(null)}
                                        onMouseDown={(e) => handleTerminalMouseDown(e, `lcd_${pin.id}`, pinX, pinY)}
                                        onMouseUp={(e) => handleTerminalMouseUp(e, pinX, pinY)}
                                        onClick={(e) => handleTerminalPress(e, `lcd_${pin.id}`, pinX, pinY)}
                                        onDoubleClick={(e) => handleTerminalAction(e, pinX, pinY)}
                                    />
                                    {hoveredTerminal === `lcd_${pin.id}` && (
                                        <div
                                            className="terminal-hover-tooltip"
                                            style={{
                                                left: pinX,
                                                top: pinY,
                                                transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`,
                                                zIndex: 60
                                            }}
                                        >
                                            Pin {idx + 1}: {pin.name} ({pin.desc})
                                        </div>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                );
            })()}

            {/* 0.96" OLED DISPLAY (SSD1306 128x64 I2C or 7-PIN SPI) */}
            {(type === "oled-ssd1306" || type === "oled-128x64" || type === "oled" || type === "oled-spi") && (() => {
                const pcbW = 176;
                const pcbH = 128;
                const isSpiOled = type === "oled-spi";
                const hudCmds = Array.isArray(component?.oledHudCmds) ? component.oledHudCmds : null;
                const drawCmds = hudCmds && hudCmds.length > 0
                    ? hudCmds
                    : (Array.isArray(component?.oledDrawCmds) ? component.oledDrawCmds : []);
                const isInverted = Boolean(component?.oledInverted);
                const isPowered = Boolean((isSimulating && (simState?.isPowered || drawCmds.length > 0)) || (hudCmds && hudCmds.length > 0));
                const OLED_PINS = isSpiOled
                    ? [
                        { id: "gnd", name: "GND", desc: "Ground (0V)", x: 40 },
                        { id: "vcc", name: "VCC", desc: "Power (+3.3V / +5V)", x: 56 },
                        { id: "sck", name: "D0", desc: "SPI Clock (SCK / PB13)", x: 72 },
                        { id: "mosi", name: "D1", desc: "SPI MOSI (SDA / PB15)", x: 88 },
                        { id: "res", name: "RES", desc: "Reset Pin", x: 104 },
                        { id: "dc", name: "DC", desc: "Data / Command Select", x: 120 },
                        { id: "cs", name: "CS", desc: "Chip Select (SS / PB12)", x: 136 }
                    ]
                    : [
                        { id: "gnd", name: "GND", desc: "Ground (0V)", x: 64 },
                        { id: "vcc", name: "VCC", desc: "Power (+3.3V / +5V)", x: 80 },
                        { id: "scl", name: "SCL", desc: "I2C Clock", x: 96 },
                        { id: "sda", name: "SDA", desc: "I2C Data", x: 112 }
                    ];

                const getColor = (yCoord, colorVal) => {
                    if (colorVal === 0 || colorVal === "BLACK") return isInverted ? "#38bdf8" : "#050507";
                    if (isInverted) return "#050507";
                    return Number(yCoord) < 16 ? "#facc15" : "#38bdf8";
                };

                return (
                    <div
                        className={`oled-module-container ${isPowered ? "powered-on" : ""}`}
                        style={{ width: pcbW, height: pcbH, position: "relative", userSelect: "none" }}
                    >
                        <svg viewBox={`0 0 ${pcbW} ${pcbH}`} width={pcbW} height={pcbH} style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            <defs>
                                <linearGradient id={`oled-pcb-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#143a73" />
                                    <stop offset="50%" stopColor="#0f2952" />
                                    <stop offset="100%" stopColor="#081a38" />
                                </linearGradient>
                                <linearGradient id={`oled-glass-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="rgba(255,255,255,0.09)" />
                                    <stop offset="45%" stopColor="rgba(255,255,255,0.01)" />
                                    <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
                                </linearGradient>
                            </defs>
                            {/* Navy-Blue FR4 PCB with Copper Bevel */}
                            <rect x="0" y="0" width={pcbW} height={pcbH} rx="6" fill={`url(#oled-pcb-${id})`} stroke="#1e40af" strokeWidth="1.8" />
                            {/* 4 Corner Brass Mounting Holes */}
                            {[
                                [12, 12], [pcbW - 12, 12], [12, pcbH - 12], [pcbW - 12, pcbH - 12]
                            ].map(([cx, cy], idx) => (
                                <g key={`mh-${idx}`}>
                                    <circle cx={cx} cy={cy} r="5.5" fill="#ca8a04" stroke="#fde047" strokeWidth="0.7" />
                                    <circle cx={cx} cy={cy} r="3" fill="#090d16" />
                                </g>
                            ))}
                            {/* Top SMD Resistors & 3.3V LDO Regulator */}
                            <rect x="26" y="6" width="12" height="7" rx="1" fill="#18181b" stroke="#3f3f46" strokeWidth="0.5" />
                            <rect x="130" y="7" width="8" height="4" rx="0.5" fill="#d97706" />
                            <rect x="142" y="7" width="8" height="4" rx="0.5" fill="#18181b" />
                            {/* Black Header Shroud + Gold I2C/SPI Pin Pads */}
                            <rect x={isSpiOled ? 32 : 56} y="2" width={isSpiOled ? 112 : 64} height="12" rx="1.5" fill="#0f172a" stroke="#334155" strokeWidth="0.7" />
                            {OLED_PINS.map((pin) => (
                                <g key={pin.id}>
                                    <circle cx={pin.x} cy="8" r="3.8" fill="#ca8a04" stroke="#fde047" strokeWidth="0.7" />
                                    <circle cx={pin.x} cy="8" r="1.6" fill="#0f172a" />
                                    <text x={pin.x} y="21" fill="#e2e8f0" fontSize={isSpiOled ? "4.8" : "5.5"} fontWeight="900" fontFamily="monospace" textAnchor="middle">{pin.name}</text>
                                </g>
                            ))}
                            {/* Copper/Amber FPC Flex Ribbon */}
                            <rect x="64" y="108" width="48" height="18" rx="1" fill="#92400e" stroke="#b45309" strokeWidth="0.6" />
                            {[70, 76, 82, 88, 94, 100, 106].map(tx => (
                                <line key={tx} x1={tx} y1="112" x2={tx} y2="124" stroke="#f59e0b" strokeWidth="0.8" opacity="0.75" />
                            ))}
                            {/* Glossy Black OLED Glass Panel */}
                            <rect x="10" y="26" width={pcbW - 20} height="86" rx="4" fill="#07080c" stroke="#27272a" strokeWidth="1.5" />
                            <rect x="10" y="26" width={pcbW - 20} height="86" rx="4" fill={`url(#oled-glass-${id})`} />
                            <text x={pcbW / 2} y="122" fill="#93c5fd" fontSize="5.2" fontFamily="monospace" fontWeight="800" textAnchor="middle">
                                {isSpiOled ? "0.96\" SPI OLED 128x64" : "0.96\" OLED 128x64"}
                            </text>
                        </svg>

                        {/* 128x64 Live Pixel/Graphics SVG Screen */}
                        <svg
                            viewBox="0 0 128 64"
                            style={{
                                position: "absolute",
                                left: 16,
                                top: 32,
                                width: 144,
                                height: 72,
                                background: isPowered ? (isInverted ? "#38bdf8" : "#050507") : "#07090e",
                                borderRadius: 2,
                                boxShadow: isPowered ? "inset 0 0 10px rgba(56, 189, 248, 0.25)" : "none",
                                pointerEvents: "none"
                            }}
                        >
                            {isPowered && drawCmds.length === 0 && (
                                <text x="64" y="34" fill="#38bdf8" fontSize="7" fontFamily="monospace" fontWeight="bold" textAnchor="middle" opacity="0.45">
                                    SSD1306 READY
                                </text>
                            )}
                            {isPowered && drawCmds.map((cmd, idx) => {
                                if (cmd.op === "pixel") {
                                    return <rect key={idx} x={cmd.x} y={cmd.y} width="1.2" height="1.2" fill={getColor(cmd.y, cmd.c)} />;
                                }
                                if (cmd.op === "line") {
                                    return <line key={idx} x1={cmd.x0} y1={cmd.y0} x2={cmd.x1} y2={cmd.y1} stroke={getColor(cmd.y0, cmd.c)} strokeWidth="1" />;
                                }
                                if (cmd.op === "rect") {
                                    return <rect key={idx} x={cmd.x} y={cmd.y} width={cmd.w} height={cmd.h} rx={cmd.r || 0} fill="none" stroke={getColor(cmd.y, cmd.c)} strokeWidth="1" />;
                                }
                                if (cmd.op === "fillRect") {
                                    return <rect key={idx} x={cmd.x} y={cmd.y} width={cmd.w} height={cmd.h} rx={cmd.r || 0} fill={getColor(cmd.y, cmd.c)} />;
                                }
                                if (cmd.op === "circle") {
                                    return <circle key={idx} cx={cmd.x} cy={cmd.y} r={cmd.r} fill="none" stroke={getColor(cmd.y, cmd.c)} strokeWidth="1" />;
                                }
                                if (cmd.op === "fillCircle") {
                                    return <circle key={idx} cx={cmd.x} cy={cmd.y} r={cmd.r} fill={getColor(cmd.y, cmd.c)} />;
                                }
                                if (cmd.op === "text") {
                                    const fSize = Math.max(6, (Number(cmd.size) || 1) * 7.5);
                                    return (
                                        <text
                                            key={idx}
                                            x={cmd.x}
                                            y={Number(cmd.y) + fSize * 0.82}
                                            fill={getColor(cmd.y, cmd.c)}
                                            fontSize={fSize}
                                            fontFamily="monospace"
                                            fontWeight="bold"
                                        >
                                            {cmd.text}
                                        </text>
                                    );
                                }
                                return null;
                            })}
                        </svg>

                        {/* Interactive 4-Pin I2C Terminals */}
                        {OLED_PINS.map((pin, idx) => (
                            <React.Fragment key={pin.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === `oled_${pin.id}` ? "targeted" : ""}`}
                                    style={{ left: pin.x, top: 8, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(`oled_${pin.id}`)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, `oled_${pin.id}`, pin.x, 8)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, pin.x, 8)}
                                    onClick={(e) => handleTerminalPress(e, `oled_${pin.id}`, pin.x, 8)}
                                    onDoubleClick={(e) => handleTerminalAction(e, pin.x, 8)}
                                />
                                {hoveredTerminal === `oled_${pin.id}` && (
                                    <div
                                        className="terminal-hover-tooltip"
                                        style={{
                                            left: pin.x,
                                            top: 8,
                                            transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`,
                                            zIndex: 60
                                        }}
                                    >
                                        Pin {idx + 1}: {pin.name} ({pin.desc})
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* SOLAR CELL PANEL (6V PV - Realistic 224x224) */}
            {type === "solar-panel" && (() => {
                const sunPct = component?.sunlight != null ? Number(component.sunlight) : 80;
                const outV = ((sunPct / 100) * 6.0).toFixed(1);
                const sunAlpha = (sunPct / 100).toFixed(2);
                const isGenerating = isSimulating && sunPct > 0;
                const pins = [
                    { id: "pos", name: `+${outV}V (PV +)`, x: 96, y: 0 },
                    { id: "neg", name: "GND (PV -)", x: 128, y: 0 }
                ];
                return (
                    <div style={{ width: 224, height: 224, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 224 224" width="224" height="224" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            <defs>
                                <linearGradient id={`pv-frame-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#334155" />
                                    <stop offset="50%" stopColor="#0f172a" />
                                    <stop offset="100%" stopColor="#1e293b" />
                                </linearGradient>
                                <linearGradient id={`pv-cell-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#172554" />
                                    <stop offset="50%" stopColor="#1e3a8a" />
                                    <stop offset="100%" stopColor="#0f172a" />
                                </linearGradient>
                                <linearGradient id={`pv-glass-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#ffffff" stopOpacity={0.04 + 0.14 * sunAlpha} />
                                    <stop offset="45%" stopColor="#93c5fd" stopOpacity={0.02 + 0.08 * sunAlpha} />
                                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            {/* Insulated Output Leads */}
                            <path d="M 96 0 C 96 10, 96 14, 96 20" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" fill="none" />
                            <path d="M 128 0 C 128 10, 128 14, 128 20" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" fill="none" />
                            {isGenerating && (
                                <circle cx="96" cy="10" r="2.2" fill="#fde047">
                                    <animate attributeName="cy" values="18;2" dur="1.1s" repeatCount="indefinite" />
                                    <animate attributeName="opacity" values="1;0.2" dur="1.1s" repeatCount="indefinite" />
                                </circle>
                            )}
                            {/* Anodized Aluminum Frame */}
                            <rect x="6" y="18" width="212" height="200" rx="8" fill={`url(#pv-frame-${id})`} stroke="#475569" strokeWidth="2" />
                            <rect x="12" y="24" width="200" height="188" rx="4" fill="#090d16" stroke="#1e293b" strokeWidth="1" />
                            {/* Corner Mounting Screws */}
                            {[[14, 26], [210, 26], [14, 210], [210, 210]].map(([cx, cy], idx) => (
                                <circle key={idx} cx={cx} cy={cy} r="2.6" fill="#64748b" stroke="#0f172a" strokeWidth="0.8" />
                            ))}
                            {/* 2x6 Monocrystalline Silicon Cell Array */}
                            {[0, 1].map((row) =>
                                [0, 1, 2, 3, 4, 5].map((col) => {
                                    const x = 18 + col * 31.5;
                                    const y = 32 + row * 84;
                                    return (
                                        <g key={`${row}-${col}`}>
                                            <rect x={x} y={y} width="29" height="78" rx="3" fill={`url(#pv-cell-${id})`} stroke="#3b82f6" strokeWidth="0.6" strokeOpacity="0.55" />
                                            {/* Silver Busbars */}
                                            <line x1={x + 9} y1={y + 2} x2={x + 9} y2={y + 76} stroke="#cbd5e1" strokeWidth="1" opacity="0.6" />
                                            <line x1={x + 20} y1={y + 2} x2={x + 20} y2={y + 76} stroke="#cbd5e1" strokeWidth="1" opacity="0.6" />
                                            {/* Fine Finger Grid */}
                                            {[14, 26, 38, 50, 62].map((fy) => (
                                                <line key={fy} x1={x + 2} y1={y + fy} x2={x + 27} y2={y + fy} stroke="#60a5fa" strokeWidth="0.35" opacity="0.35" />
                                            ))}
                                        </g>
                                    );
                                })
                            )}
                            {/* Tempered Glass Specular Glare */}
                            <polygon points="14,26 145,26 55,210 14,210" fill={`url(#pv-glass-${id})`} />
                            {isGenerating && (
                                <rect x="14" y="26" width="196" height="184" rx="3" fill="none" stroke="#facc15" strokeWidth="1.5" strokeOpacity="0.45">
                                    <animate attributeName="stroke-opacity" values="0.2;0.65;0.2" dur="2.2s" repeatCount="indefinite" />
                                </rect>
                            )}
                            {/* Bottom Spec Label */}
                            <rect x="62" y="198" width="100" height="13" rx="3" fill="rgba(9,13,22,0.85)" stroke="#334155" strokeWidth="0.7" />
                            <text x="112" y="207" fill="#facc15" fontSize="7.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">
                                PV 6V • {outV}V ({sunPct}%)
                            </text>
                        </svg>
                        <div
                            style={{ position: "absolute", bottom: -26, left: 26, right: 26, display: "flex", alignItems: "center", gap: 6, background: "rgba(9,13,22,0.92)", padding: "3px 8px", borderRadius: 8, border: "1px solid rgba(250,204,21,0.4)" }}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <span style={{ fontSize: 11 }}>☀️</span>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={sunPct}
                                onChange={(e) => {
                                    const pct = Number(e.target.value);
                                    onUpdate && onUpdate({ sunlight: pct, voltage: Number(((pct / 100) * 6.0).toFixed(2)) });
                                }}
                                style={{ width: "100%", height: 4, accentColor: "#facc15" }}
                            />
                        </div>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* INCANDESCENT LIGHT BULB (Realistic 80x112) */}
            {type === "light-bulb" && (() => {
                const isLit = Boolean(isSimulating && (simState?.isLit || simState?.isPowered || (simState?.voltage || 0) >= 1.5));
                const brightness = isLit ? Math.min(1, Math.max(0.35, (simState?.voltage || 5) / 9)) : 0;
                const pins = [
                    { id: "term1", name: "Terminal 1", x: 24, y: 112 },
                    { id: "term2", name: "Terminal 2", x: 56, y: 112 }
                ];
                return (
                    <div style={{ width: 80, height: 112, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 80 112" width="80" height="112" style={{ display: "block", overflow: "visible" }}>
                            <defs>
                                <radialGradient id={`bulb-glow-${id}`} cx="50%" cy="42%" r="55%">
                                    <stop offset="0%" stopColor="#fef08a" stopOpacity={0.85 * brightness} />
                                    <stop offset="45%" stopColor="#facc15" stopOpacity={0.35 * brightness} />
                                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                                </radialGradient>
                                <linearGradient id={`bulb-brass-${id}`} x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor="#64748b" />
                                    <stop offset="35%" stopColor="#cbd5e1" />
                                    <stop offset="65%" stopColor="#94a3b8" />
                                    <stop offset="100%" stopColor="#475569" />
                                </linearGradient>
                            </defs>
                            {isLit && (
                                <circle cx="40" cy="36" r="42" fill={`url(#bulb-glow-${id})`}>
                                    <animate attributeName="r" values="40;44;40" dur="1.8s" repeatCount="indefinite" />
                                </circle>
                            )}
                            {/* Glass Globe */}
                            <path
                                d="M 24 62 C 13 52, 12 30, 22 17 C 31 6, 49 6, 58 17 C 68 30, 67 52, 56 62 Z"
                                fill={isLit ? `rgba(254, 249, 195, ${0.42 * brightness})` : "rgba(148, 163, 184, 0.14)"}
                                stroke={isLit ? "#fde047" : "#94a3b8"}
                                strokeWidth="1.6"
                            />
                            {/* Glass Specular Highlight */}
                            <path d="M 23 24 C 19 31, 19 42, 24 50" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
                            {/* Internal Glass Stem & Support Wires */}
                            <rect x="37" y="47" width="6" height="15" rx="1" fill="rgba(203,213,225,0.28)" />
                            <path d="M 33 62 L 30 37 M 47 62 L 50 37" stroke="#94a3b8" strokeWidth="1.1" />
                            {/* Coiled Tungsten Filament */}
                            <path
                                d="M 30 37 Q 32.5 29, 35 37 T 40 37 T 45 37 T 50 37"
                                fill="none"
                                stroke={isLit ? "#ffffff" : "#64748b"}
                                strokeWidth={isLit ? "2.4" : "1.3"}
                                strokeLinecap="round"
                                style={isLit ? { filter: "drop-shadow(0 0 6px #fde047)" } : undefined}
                            />
                            {/* Edison Screw Base */}
                            <rect x="27" y="62" width="26" height="22" rx="2.5" fill={`url(#bulb-brass-${id})`} stroke="#475569" strokeWidth="1" />
                            {[66, 71, 76, 81].map(y => (
                                <line key={y} x1="27" y1={y} x2="53" y2={y - 1.5} stroke="#334155" strokeWidth="1.1" />
                            ))}
                            <path d="M 30 84 L 50 84 L 45 90 L 35 90 Z" fill="#09090b" />
                            {/* Leads */}
                            <line x1="34" y1="88" x2="24" y2="112" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
                            <line x1="46" y1="88" x2="56" y2="112" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
                            {/* Overload Shatter Cracks & Char */}
                            {isSimulating && simState?.isOverloaded && (
                                <g className="led-blast-cracks">
                                    <circle cx="40" cy="36" r="19" fill="rgba(15, 15, 18, 0.72)" />
                                    <path d="M 32 16 L 38 28 L 28 38 L 40 48 L 35 58" stroke="#71717a" strokeWidth="1.3" strokeLinecap="round" fill="none" />
                                    <path d="M 38 28 L 50 24 L 54 36" stroke="#52525b" strokeWidth="1" strokeLinecap="round" fill="none" />
                                </g>
                            )}
                        </svg>
                        {isSimulating && simState?.isOverloaded && (
                            <div className="led-blast-effects" style={{ left: 40, top: 36 }}>
                                <div className="blast-flash-starburst"></div>
                                <div className="blast-smoke-cloud smoke-1"></div>
                                <div className="blast-smoke-cloud smoke-2"></div>
                                <div className="blast-smoke-cloud smoke-3"></div>
                                <div className="blast-sparks-ring"></div>
                            </div>
                        )}
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* NEOPIXEL RING (12-LED WS2812B - Realistic 160x160) */}
            {type === "neopixel-ring" && (() => {
                const pixels = Array.isArray(component?.neopixelColors) ? component.neopixelColors : [];
                const hasCustomPixels = pixels.some(Boolean);
                const isPowered = Boolean(isSimulating && (simState?.isPowered || hasCustomPixels));
                const pins = [
                    { id: "gnd", name: "GND", x: 48, y: 160 },
                    { id: "vcc", name: "5V PWR", x: 80, y: 160 },
                    { id: "din", name: "DIN (Data)", x: 112, y: 160 }
                ];
                return (
                    <div style={{ width: 160, height: 160, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 160 160" width="160" height="160" style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            {pins.map(p => (
                                <g key={p.id}>
                                    <line x1={p.x} y1="130" x2={p.x} y2="160" stroke={p.id === "vcc" ? "#ef4444" : p.id === "gnd" ? "#475569" : "#22c55e"} strokeWidth="3.2" strokeLinecap="round" />
                                    <circle cx={p.x} cy="130" r="3.4" fill="#ca8a04" stroke="#713f12" strokeWidth="0.7" />
                                </g>
                            ))}
                            {/* Matte Black Circular PCB */}
                            <circle cx="80" cy="74" r="54" fill="none" stroke="#09090b" strokeWidth="22" />
                            <circle cx="80" cy="74" r="65" fill="none" stroke="#334155" strokeWidth="1.4" />
                            <circle cx="80" cy="74" r="43" fill="none" stroke="#334155" strokeWidth="1.4" />
                            {/* 12x 5050 WS2812B SMD Packages + 0805 Decoupling Caps */}
                            {Array.from({ length: 12 }).map((_, i) => {
                                const angDeg = i * 30 - 90;
                                const ang = (angDeg * Math.PI) / 180;
                                const capAng = ((angDeg + 15) * Math.PI) / 180;
                                const lx = 80 + Math.cos(ang) * 54;
                                const ly = 74 + Math.sin(ang) * 54;
                                const cx = 80 + Math.cos(capAng) * 54;
                                const cy = 74 + Math.sin(capAng) * 54;
                                const defaultCols = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6"];
                                const ledCol = isPowered ? (pixels[i] || defaultCols[i % defaultCols.length]) : "#1e293b";
                                return (
                                    <g key={i}>
                                        {/* 0805 SMD Capacitor */}
                                        <rect x={cx - 2.2} y={cy - 1.3} width="4.4" height="2.6" rx="0.5" fill="#b45309" stroke="#cbd5e1" strokeWidth="0.4" transform={`rotate(${angDeg + 15}, ${cx}, ${cy})`} />
                                        {/* Glow Halo when Powered */}
                                        {isPowered && (
                                            <circle cx={lx} cy={ly} r="10" fill={ledCol} opacity="0.32">
                                                {!hasCustomPixels && (
                                                    <animate attributeName="opacity" values="0.18;0.45;0.18" dur="1.6s" begin={`${(i * 0.12).toFixed(2)}s`} repeatCount="indefinite" />
                                                )}
                                            </circle>
                                        )}
                                        {/* 5050 SMD Body */}
                                        <g transform={`rotate(${angDeg + 90}, ${lx}, ${ly})`}>
                                            <rect x={lx - 6} y={ly - 6} width="12" height="12" rx="1.6" fill="#f1f5f9" stroke="#475569" strokeWidth="0.7" />
                                            <circle cx={lx} cy={ly} r="4.2" fill={ledCol} stroke="#94a3b8" strokeWidth="0.5" />
                                            {isPowered && <circle cx={lx - 1.2} cy={ly - 1.2} r="1.1" fill="#ffffff" opacity="0.7" />}
                                        </g>
                                    </g>
                                );
                            })}
                            <text x="80" y="72" fill="#94a3b8" fontSize="7.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">WS2812B</text>
                            <text x="80" y="82" fill="#64748b" fontSize="6" fontFamily="monospace" textAnchor="middle">12-LED RING</text>
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* 4-DIGIT 7-SEGMENT DISPLAY (TM1637 - Realistic 160x80) */}
            {type === "seven-seg-4digit" && (() => {
                const isPowered = Boolean(isSimulating && (simState?.isPowered || component?.segText));
                const disp = isPowered ? (component?.segText || "12:34") : "88:88";
                const pins = [
                    { id: "clk", name: "CLK", x: 48, y: 0 },
                    { id: "dio", name: "DIO", x: 64, y: 0 },
                    { id: "vcc", name: "VCC (+5V)", x: 80, y: 0 },
                    { id: "gnd", name: "GND", x: 96, y: 0 }
                ];
                return (
                    <div style={{ width: 160, height: 80, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 160 80" width="160" height="80" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            {/* Blue-Black TM1637 PCB */}
                            <rect x="2" y="2" width="156" height="76" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.6" />
                            {/* Mounting Holes */}
                            {[[10, 10], [150, 10], [10, 70], [150, 70]].map(([cx, cy], idx) => (
                                <circle key={idx} cx={cx} cy={cy} r="3" fill="#020617" stroke="#ca8a04" strokeWidth="1.2" />
                            ))}
                            {/* Smoked Acrylic Display Module */}
                            <rect x="14" y="20" width="132" height="48" rx="3" fill="#050507" stroke="#27272a" strokeWidth="1.2" />
                            {/* Unlit Ghost Segments */}
                            <text x="80" y="54" fill="rgba(255, 45, 45, 0.04)" fontSize="29" fontFamily="monospace" fontWeight="900" textAnchor="middle" letterSpacing="3">
                                88:88
                            </text>
                            {/* Active Glowing Red LED Digits */}
                            {isPowered && (
                                <text
                                    x="80"
                                    y="54"
                                    fill="#ff2d2d"
                                    fontSize="29"
                                    fontFamily="monospace"
                                    fontWeight="900"
                                    textAnchor="middle"
                                    letterSpacing="3"
                                    style={{ filter: "drop-shadow(0 0 6px rgba(239,68,68,0.85))" }}
                                >
                                    {disp}
                                </text>
                            )}
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy="6" r="3.2" fill="#ca8a04" stroke="#713f12" strokeWidth="0.7" />
                                    <text x={p.x} y="16" fill="#94a3b8" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* IR REMOTE CONTROL (NEC 21-KEY - Realistic Handheld 128x240) */}
            {type === "ir-remote" && (() => {
                const lastKey = component?.lastIrKey || "--";
                const pulseKey = component?.lastIrPulse || 0;
                const keys = [
                    { label: "PWR", code: "0xFFA25D", bg: "#dc2626" },
                    { label: "VOL+", code: "0xFF629D", bg: "#27272a" },
                    { label: "FUNC", code: "0xFFE21D", bg: "#27272a" },
                    { label: "|<<", code: "0xFF22DD", bg: "#27272a" },
                    { label: ">||", code: "0xFF02FD", bg: "#27272a" },
                    { label: ">>|", code: "0xFFC23D", bg: "#27272a" },
                    { label: "DOWN", code: "0xFFE01F", bg: "#27272a" },
                    { label: "VOL-", code: "0xFFA857", bg: "#27272a" },
                    { label: "UP", code: "0xFF906F", bg: "#27272a" },
                    { label: "0", code: "0xFF6897", bg: "#18181b" },
                    { label: "EQ", code: "0xFF9867", bg: "#27272a" },
                    { label: "REPT", code: "0xFFB04F", bg: "#27272a" },
                    { label: "1", code: "0xFF30CF", bg: "#18181b" },
                    { label: "2", code: "0xFF18E7", bg: "#18181b" },
                    { label: "3", code: "0xFF7A85", bg: "#18181b" },
                    { label: "4", code: "0xFF10EF", bg: "#18181b" },
                    { label: "5", code: "0xFF38C7", bg: "#18181b" },
                    { label: "6", code: "0xFF5AA5", bg: "#18181b" },
                    { label: "7", code: "0xFF42BD", bg: "#18181b" },
                    { label: "8", code: "0xFF4AB5", bg: "#18181b" },
                    { label: "9", code: "0xFF52AD", bg: "#18181b" }
                ];
                const pins = [
                    { id: "vcc", name: "VCC (+5V)", x: 32, y: 240 },
                    { id: "gnd", name: "GND", x: 64, y: 240 },
                    { id: "out", name: "IR DATA OUT", x: 96, y: 240 }
                ];
                return (
                    <div style={{
                        width: 128,
                        height: 240,
                        position: "relative",
                        userSelect: "none",
                        background: "linear-gradient(165deg, #27272a 0%, #09090b 65%, #18181b 100%)",
                        border: "2px solid #3f3f46",
                        borderRadius: 16,
                        padding: "10px 10px 18px",
                        boxSizing: "border-box",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        boxShadow: "0 3px 6px rgba(0,0,0,0.18), inset 0 1px 1px rgba(255,255,255,0.12)"
                    }}>
                        {/* Top IR Emitter LED + Animated Pulse Waves */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 2px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                <span
                                    key={pulseKey}
                                    style={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: "50%",
                                        background: pulseKey ? "#ef4444" : "#450a0a",
                                        boxShadow: pulseKey ? "0 0 10px #ef4444" : "none",
                                        transition: "all 0.25s ease"
                                    }}
                                />
                                <span style={{ fontSize: 7.5, fontFamily: "monospace", color: "#94a3b8", fontWeight: 700 }}>38kHz IR</span>
                            </div>
                            <span style={{ fontSize: 8, fontFamily: "monospace", color: "#38bdf8", fontWeight: 800 }}>
                                {lastKey}
                            </span>
                        </div>
                        {/* 21-Key NEC Membrane Keypad */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, flex: 1 }}>
                            {keys.map(k => (
                                <button
                                    key={k.label}
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onUpdate && onUpdate({ lastIrKey: k.label, lastIrCode: k.code, lastIrPulse: Date.now() });
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    style={{
                                        background: k.bg,
                                        border: "1px solid rgba(255,255,255,0.16)",
                                        borderRadius: 6,
                                        color: "#f8fafc",
                                        fontSize: 7.5,
                                        fontWeight: 800,
                                        cursor: "pointer",
                                        padding: 0,
                                        boxShadow: "0 2px 4px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12)"
                                    }}
                                    title={`Send NEC ${k.code}`}
                                >
                                    {k.label}
                                </button>
                            ))}
                        </div>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* FPV / ESP32-CAM CAMERA (80x96) */}
            {type === "camera-fpv" && (() => {
                const isCamOn = Boolean(isSimulating);
                const pins = [
                    { id: "vcc", name: "VCC (+5V)", x: 16, y: 96 },
                    { id: "gnd", name: "GND", x: 32, y: 96 },
                    { id: "tx", name: "U0TXD", x: 48, y: 96 },
                    { id: "rx", name: "U0RXD", x: 64, y: 96 }
                ];
                return (
                    <div style={{ width: 80, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 80 96" width="80" height="96" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            {pins.map(p => (
                                <line key={p.id} x1={p.x} y1="78" x2={p.x} y2="96" stroke="#cbd5e1" strokeWidth="2.4" />
                            ))}
                            {/* Dark Matte PCB */}
                            <rect x="6" y="4" width="68" height="76" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.6" />
                            {/* MicroSD Card Slot */}
                            <rect x="18" y="4" width="44" height="10" rx="1.5" fill="#94a3b8" stroke="#475569" strokeWidth="0.8" />
                            {/* OV2640 Camera Module Ribbon & Lens */}
                            <rect x="20" y="18" width="40" height="40" rx="6" fill="#18181b" stroke="#475569" strokeWidth="1.2" />
                            <circle cx="40" cy="38" r="15" fill="#09090b" stroke="#64748b" strokeWidth="1.6" />
                            <circle cx="40" cy="38" r="10.5" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="0.8" />
                            <circle cx="40" cy="38" r="5" fill="#020617" />
                            <circle cx="36.5" cy="34.5" r="2.2" fill="#ffffff" opacity="0.65" />
                            {/* Recording / Streaming Status LED */}
                            <circle cx="64" cy="14" r="3" fill={isCamOn ? "#ef4444" : "#450a0a"}>
                                {isCamOn && <animate attributeName="opacity" values="1;0.25;1" dur="0.9s" repeatCount="indefinite" />}
                            </circle>
                            <text x="40" y="72" fill="#94a3b8" fontSize="6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                                {isCamOn ? "FPV LIVE • 30FPS" : "ESP32-CAM"}
                            </text>
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* MICROSD CARD LOGGER (80x96) */}
            {type === "module-microsd" && (() => {
                const logCount = Array.isArray(component?.sdLogs) ? component.sdLogs.length : 0;
                const isActive = Boolean(isSimulating && (simState?.isPowered || logCount > 0));
                const pins = [
                    { id: "cs", name: "CS (SS)", x: 8, y: 96 },
                    { id: "sck", name: "SCK", x: 20, y: 96 },
                    { id: "mosi", name: "MOSI", x: 32, y: 96 },
                    { id: "miso", name: "MISO", x: 44, y: 96 },
                    { id: "vcc", name: "VCC (+5V)", x: 56, y: 96 },
                    { id: "gnd", name: "GND", x: 68, y: 96 }
                ];
                return (
                    <div style={{ width: 80, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 80 96" width="80" height="96" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            {pins.map(p => (
                                <line key={p.id} x1={p.x} y1="78" x2={p.x} y2="96" stroke="#cbd5e1" strokeWidth="2.2" />
                            ))}
                            <rect x="4" y="6" width="72" height="74" rx="4" fill="#1e3a8a" stroke="#3b82f6" strokeWidth="1.4" />
                            {/* Stainless Steel MicroSD Push-Push Slot */}
                            <rect x="14" y="4" width="52" height="40" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
                            <rect x="22" y="2" width="36" height="10" rx="1.5" fill="#09090b" />
                            <text x="40" y="9" fill="#facc15" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">32GB SD</text>
                            <circle cx="66" cy="54" r="3" fill={isActive ? "#22c55e" : "#14532d"}>
                                {isActive && <animate attributeName="opacity" values="1;0.3;1" dur="0.7s" repeatCount="indefinite" />}
                            </circle>
                            <text x="40" y="57" fill="#e2e8f0" fontSize="6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                                {logCount > 0 ? `LOG: ${logCount}` : "SPI SD"}
                            </text>
                            <text x="40" y="72" fill="#93c5fd" fontSize="4.2" fontFamily="monospace" textAnchor="middle">CS SCK MOSI MISO</text>
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* MAX7219 8x8 LED MATRIX (128x128) */}
            {type === "led-matrix-max7219" && (() => {
                const defaultRows = [0x3C, 0x42, 0xA5, 0x81, 0xA5, 0x99, 0x42, 0x3C];
                const rows = Array.isArray(component?.matrixRows) ? component.matrixRows : defaultRows;
                const isLit = Boolean(isSimulating && (simState?.isPowered || Array.isArray(component?.matrixRows)));
                const pins = [
                    { id: "vcc", name: "VCC (+5V)", x: 32, y: 128 },
                    { id: "gnd", name: "GND", x: 48, y: 128 },
                    { id: "din", name: "DIN", x: 64, y: 128 },
                    { id: "cs", name: "CS", x: 80, y: 128 },
                    { id: "clk", name: "CLK", x: 96, y: 128 }
                ];
                return (
                    <div style={{ width: 128, height: 128, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 128 128" width="128" height="128" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            {pins.map(p => (
                                <line key={p.id} x1={p.x} y1="112" x2={p.x} y2="128" stroke="#cbd5e1" strokeWidth="2.4" />
                            ))}
                            <rect x="6" y="4" width="116" height="110" rx="5" fill="#064e3b" stroke="#10b981" strokeWidth="1.2" />
                            <rect x="14" y="10" width="100" height="96" rx="3" fill="#09090b" stroke="#334155" strokeWidth="1.2" />
                            {Array.from({ length: 8 }).map((_, r) =>
                                Array.from({ length: 8 }).map((__, c) => {
                                    const on = isLit && Boolean((rows[r] >> (7 - c)) & 1);
                                    const cx = 23 + c * 11.7;
                                    const cy = 19 + r * 11.2;
                                    return (
                                        <circle
                                            key={`${r}-${c}`}
                                            cx={cx}
                                            cy={cy}
                                            r="3.9"
                                            fill={on ? "#ff2e2e" : "#2b0d0d"}
                                            style={on ? { filter: "drop-shadow(0 0 4px #ef4444)" } : undefined}
                                        />
                                    );
                                })
                            )}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* BRUSHLESS DRONE MOTOR (2205 2300KV BLDC) */}
            {type === "motor-bldc" && (() => {
                const isSpinning = Boolean(isSimulating && (simState?.isSpinning || simState?.isPowered || (component?.rpm && component.rpm > 0)));
                const rpm = isSpinning ? (simState?.rpm || component?.rpm || 18400) : 0;
                const thrustG = isSpinning ? Math.round((rpm / 22000) * 850) : 0;
                const pins = [
                    { id: "phase_u", name: "Phase U (A)", x: 16, y: 96, color: "#ef4444" },
                    { id: "phase_v", name: "Phase V (B)", x: 48, y: 96, color: "#eab308" },
                    { id: "phase_w", name: "Phase W (C)", x: 80, y: 96, color: "#3b82f6" }
                ];
                return (
                    <div style={{ width: 96, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 96 96" width="96" height="96" style={{ display: "block", overflow: "visible" }}>
                            <defs>
                                <radialGradient id={`bldc-bell-${id}`} cx="38%" cy="35%" r="65%">
                                    <stop offset="0%" stopColor="#ef4444" />
                                    <stop offset="55%" stopColor="#991b1b" />
                                    <stop offset="100%" stopColor="#450a0a" />
                                </radialGradient>
                                {/* Blade gradient: dark root -> slate mid -> cyan tip */}
                                <linearGradient id={`bldc-prop-${id}`} x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor="#0f172a" />
                                    <stop offset="40%" stopColor="#1e3a5f" />
                                    <stop offset="75%" stopColor="#0369a1" />
                                    <stop offset="100%" stopColor="#38bdf8" />
                                </linearGradient>
                                <linearGradient id={`bldc-prop2-${id}`} x1="1" y1="0" x2="0" y2="0">
                                    <stop offset="0%" stopColor="#0f172a" />
                                    <stop offset="40%" stopColor="#1e3a5f" />
                                    <stop offset="75%" stopColor="#0369a1" />
                                    <stop offset="100%" stopColor="#38bdf8" />
                                </linearGradient>
                                <radialGradient id={`bldc-hub-${id}`} cx="45%" cy="38%" r="60%">
                                    <stop offset="0%" stopColor="#e2e8f0" />
                                    <stop offset="100%" stopColor="#475569" />
                                </radialGradient>
                            </defs>

                            {/* 3 Braided Phase Wire Leads aligned to (16,96), (48,96), (80,96) */}
                            {pins.map(p => (
                                <g key={p.id}>
                                    <line x1={p.x} y1="74" x2={p.x} y2="96" stroke={p.color} strokeWidth="3.2" strokeLinecap="round" />
                                    <rect x={p.x - 2.5} y="73" width="5" height="6" rx="1" fill="#09090b" />
                                </g>
                            ))}

                            {/* Machined Aluminum Stator Base */}
                            <circle cx="48" cy="44" r="33" fill="#18181b" stroke="#64748b" strokeWidth="1.8" />
                            {/* Copper Stator Windings Visible Through Cooling Slots */}
                            <circle cx="48" cy="44" r="24" fill="#92400e" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="3.5 2.5" />
                            {/* Anodized CNC Red Outrunner Bell */}
                            <circle cx="48" cy="44" r="29" fill={`url(#bldc-bell-${id})`} fillOpacity="0.9" stroke="#fca5a5" strokeWidth="0.9" />
                            {/* Cooling Vents */}
                            {[0, 60, 120, 180, 240, 300].map(deg => (
                                <ellipse key={deg} cx="48" cy="24" rx="4" ry="2.2" fill="#09090b" transform={`rotate(${deg}, 48, 44)`} />
                            ))}

                            {/* Spinning Full-Scale 5045 Drone Propeller (extends realistically beyond motor bell) */}
                            {isSpinning && rpm > 8000 && (
                                <circle cx="48" cy="44" r="64"
                                    fill={`rgba(56,189,248,${Math.min(0.14, rpm / 240000)})`}
                                />
                            )}
                            {isSpinning && (
                                <circle cx="48" cy="44" r="66" fill="none" stroke="#38bdf8" strokeWidth="1.1" strokeOpacity="0.32" />
                            )}

                            <g ref={rotorRef} style={{ willChange: "transform" }}>
                                {(component?.rotorType === "helicopter") ? (
                                    <>
                                        {/* Long Twin Swept Helicopter Rotor Wings with Yellow Tips */}
                                        <path d="M 48 44 L -38 38 C -42 38, -42 50, -38 50 L 48 44 Z" fill={`url(#bldc-prop-${id})`} stroke="#38bdf8" strokeWidth="0.8" />
                                        <rect x="-40" y="39" width="9" height="10" rx="1.5" fill="#facc15" />
                                        <path d="M 48 44 L 134 50 C 138 50, 138 38, 134 38 L 48 44 Z" fill={`url(#bldc-prop2-${id})`} stroke="#38bdf8" strokeWidth="0.8" />
                                        <rect x="127" y="39" width="9" height="10" rx="1.5" fill="#facc15" />
                                    </>
                                ) : (component?.rotorType === "normal") ? (
                                    <>
                                        {/* Classic 2-Blade Normal Fan / Prop */}
                                        <path d="M 48 44 C 30 35, 2 30, -14 37 C -14 44, -6 49, 10 49 C 26 49, 38 47, 48 44 Z" fill={`url(#bldc-prop-${id})`} stroke="#38bdf8" strokeWidth="0.7" />
                                        <path d="M 48 44 C 66 53, 94 58, 110 51 C 110 44, 102 39, 86 39 C 70 39, 58 41, 48 44 Z" fill={`url(#bldc-prop2-${id})`} stroke="#38bdf8" strokeWidth="0.7" />
                                    </>
                                ) : (
                                    <>
                                        {/* Blade 1 — Left */}
                                        <path
                                            d="M 48 44 C 32 37, 2 30, -20 36 C -20 41, -14 47, -2 49 C 16 51, 34 48, 48 44 Z"
                                            fill={`url(#bldc-prop-${id})`} stroke="#38bdf8" strokeWidth="0.7" opacity="0.95"
                                        />
                                        {/* Blade 2 — Right */}
                                        <path
                                            d="M 48 44 C 64 51, 94 58, 116 52 C 116 47, 110 41, 98 39 C 80 37, 62 40, 48 44 Z"
                                            fill={`url(#bldc-prop2-${id})`} stroke="#38bdf8" strokeWidth="0.7" opacity="0.95"
                                        />
                                        {/* Blade 3 — Up */}
                                        <path
                                            d="M 48 44 C 41 28, 34 -2, 40 -24 C 45 -24, 51 -18, 53 -6 C 55 12, 52 30, 48 44 Z"
                                            fill={`url(#bldc-prop-${id})`} stroke="#38bdf8" strokeWidth="0.7" opacity="0.95"
                                        />
                                        {/* Blade 4 — Down */}
                                        <path
                                            d="M 48 44 C 55 60, 62 90, 56 112 C 51 112, 45 106, 43 94 C 41 76, 44 58, 48 44 Z"
                                            fill={`url(#bldc-prop2-${id})`} stroke="#38bdf8" strokeWidth="0.7" opacity="0.95"
                                        />
                                    </>
                                )}
                                {/* CNC Prop adapter hub */}
                                <circle cx="48" cy="44" r="8.5" fill={`url(#bldc-hub-${id})`} stroke="#334155" strokeWidth="1.3" />
                                {/* Centre lock nut */}
                                <polygon points="48,38.5 52.5,41 52.5,47 48,49.5 43.5,47 43.5,41" fill="#94a3b8" stroke="#1e293b" strokeWidth="0.9" />
                                <circle cx="48" cy="44" r="2.2" fill="#0f172a" />
                            </g>

                            <text x="48" y="85" fill="#facc15" fontSize="5.8" fontFamily="monospace" fontWeight="900" textAnchor="middle">2205 2300KV</text>
                        </svg>
                        {isSimulating && (
                            <div style={{ position: "absolute", top: -22, left: "50%", transform: "translateX(-50%)", background: "rgba(15,23,42,0.92)", border: "1px solid #38bdf8", borderRadius: 4, padding: "1px 7px", fontSize: 8.5, fontFamily: "monospace", color: "#38bdf8", whiteSpace: "nowrap", fontWeight: 700, zIndex: 40 }}>
                                {rpm.toLocaleString()} RPM • {thrustG}g
                            </div>
                        )}
                        {pins.map((p) => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* 30A BLDC ESC (DRONE SPEED CONTROLLER) */}
            {type === "esc-30a" && (() => {
                const isPowered = Boolean(isSimulating && simState?.isPowered);
                const pins = [
                    { id: "bat_pos", name: "Battery + (11.1V)", x: 0, y: 16 },
                    { id: "bat_gnd", name: "Battery - (GND)", x: 0, y: 32 },
                    { id: "pwm_sig", name: "PWM Throttle Signal", x: 0, y: 48 },
                    { id: "out_u", name: "Motor Phase U", x: 128, y: 16 },
                    { id: "out_v", name: "Motor Phase V", x: 128, y: 32 },
                    { id: "out_w", name: "Motor Phase W", x: 128, y: 48 }
                ];
                return (
                    <div style={{ width: 128, height: 64, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 128 64" width="128" height="64" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            <defs>
                                <linearGradient id={`esc-wrap-${id}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#27272a" />
                                    <stop offset="30%" stopColor="#09090b" />
                                    <stop offset="100%" stopColor="#18181b" />
                                </linearGradient>
                            </defs>
                            {/* Silicone Battery Leads + Twisted PWM Servo Cable */}
                            <line x1="0" y1="16" x2="20" y2="16" stroke="#ef4444" strokeWidth="4" />
                            <line x1="0" y1="32" x2="20" y2="32" stroke="#3f3f46" strokeWidth="4" />
                            <line x1="0" y1="48" x2="20" y2="48" stroke="#f97316" strokeWidth="2.5" />
                            {/* 3-Phase Solder-Tinned Motor Leads */}
                            <line x1="108" y1="16" x2="128" y2="16" stroke="#ef4444" strokeWidth="3" />
                            <line x1="108" y1="32" x2="128" y2="32" stroke="#eab308" strokeWidth="3" />
                            <line x1="108" y1="48" x2="128" y2="48" stroke="#3b82f6" strokeWidth="3" />
                            {/* Electrolytic Filter Capacitor Peeking on Left */}
                            <rect x="13" y="19" width="9" height="10" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
                            {/* Glossy Heat-Shrink Body with Shrink Collar Ridges */}
                            <rect x="18" y="6" width="92" height="52" rx="4" fill={`url(#esc-wrap-${id})`} stroke="#dc2626" strokeWidth="1.5" />
                            <rect x="24" y="11" width="80" height="42" rx="2.5" fill="#111827" stroke="#374151" strokeWidth="0.7" />
                            {/* Aluminum Heatsink Plate Inside Shrink Wrap */}
                            <rect x="28" y="13" width="72" height="6" rx="1" fill="#475569" opacity="0.45" />
                            <text x="64" y="30" fill="#f8fafc" fontSize="9.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">30A ESC</text>
                            <text x="64" y="40" fill="#facc15" fontSize="5.8" fontFamily="monospace" fontWeight="700" textAnchor="middle">BLHeli_S • 2-4S BEC</text>
                            <text x="64" y="49" fill="#94a3b8" fontSize="4.8" fontFamily="monospace" textAnchor="middle">OPTO / 5V 3A</text>
                            <circle cx="96" cy="18" r="2.5" fill={isPowered ? "#22c55e" : "#450a0a"} />
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* NEMA 17 STEPPER MOTOR */}
            {type === "motor-stepper" && (() => {
                const angle = component?.stepAngle || 0;
                const pins = [
                    { id: "coil_1a", name: "Coil A+ (1A)", x: 16, y: 96, color: "#ef4444" },
                    { id: "coil_1b", name: "Coil A- (1B)", x: 32, y: 96, color: "#3b82f6" },
                    { id: "coil_2a", name: "Coil B+ (2A)", x: 64, y: 96, color: "#22c55e" },
                    { id: "coil_2b", name: "Coil B- (2B)", x: 80, y: 96, color: "#eab308" }
                ];
                return (
                    <div style={{ width: 96, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 96 96" width="96" height="96" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            <defs>
                                <linearGradient id={`nema-alu-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#e2e8f0" />
                                    <stop offset="50%" stopColor="#94a3b8" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>
                            </defs>
                            {/* 4-Pin JST-PH Connector Housing + Colored Leads */}
                            <rect x="12" y="75" width="72" height="7" rx="1.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                            {pins.map(p => (
                                <line key={p.id} x1={p.x} y1="81" x2={p.x} y2="96" stroke={p.color} strokeWidth="2.6" strokeLinecap="round" />
                            ))}
                            {/* Brushed Aluminum End-Bell + Black Laminated Core */}
                            <rect x="10" y="4" width="76" height="74" rx="8" fill={`url(#nema-alu-${id})`} stroke="#475569" strokeWidth="1.5" />
                            <rect x="14" y="8" width="68" height="66" rx="5" fill="#18181b" stroke="#334155" strokeWidth="1.2" />
                            {/* 4 Chamfered M3 Mounting Holes */}
                            {[[20, 14], [76, 14], [20, 68], [76, 68]].map(([mx, my], i) => (
                                <g key={i}>
                                    <circle cx={mx} cy={my} r="4.2" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                    <circle cx={mx} cy={my} r="2.1" fill="#09090b" />
                                </g>
                            ))}
                            {/* Machined Stepped Aluminum Boss */}
                            <circle cx="48" cy="41" r="24" fill={`url(#nema-alu-${id})`} stroke="#475569" strokeWidth="1.4" />
                            <circle cx="48" cy="41" r="18" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.8" />
                            {/* 5mm Stainless Steel D-Shaft */}
                            <g transform={`rotate(${angle}, 48, 41)`}>
                                <circle cx="48" cy="41" r="7.5" fill="#e2e8f0" stroke="#334155" strokeWidth="1.2" />
                                <rect x="43" y="34" width="10" height="4" fill="#94a3b8" />
                                <line x1="48" y1="41" x2="48" y2="23" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                            </g>
                            <text x="48" y="90" fill="#cbd5e1" fontSize="5.8" fontFamily="monospace" fontWeight="900" textAnchor="middle">NEMA 17</text>
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* A4988 STEPPER MOTOR DRIVER */}
            {type === "driver-a4988" && (() => {
                const pins = [
                    { id: "dir", name: "DIR", x: 8, y: 16 },
                    { id: "step", name: "STEP", x: 8, y: 32 },
                    { id: "vdd", name: "VDD (5V)", x: 8, y: 48 },
                    { id: "gnd", name: "GND", x: 8, y: 64 },
                    { id: "vmot", name: "VMOT (12V)", x: 88, y: 16 },
                    { id: "1a", name: "1A", x: 88, y: 32 },
                    { id: "1b", name: "1B", x: 88, y: 48 },
                    { id: "2a", name: "2A", x: 88, y: 64 }
                ];
                return (
                    <div style={{ width: 96, height: 80, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 96 80" width="96" height="80" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            <defs>
                                <linearGradient id={`a4988-hs-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#e2e8f0" />
                                    <stop offset="50%" stopColor="#cbd5e1" />
                                    <stop offset="100%" stopColor="#94a3b8" />
                                </linearGradient>
                            </defs>
                            {/* Crimson StepStick PCB */}
                            <rect x="4" y="4" width="88" height="72" rx="4" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.8" />
                            {/* Anodized Finned Aluminum Heatsink */}
                            <rect x="28" y="18" width="40" height="38" rx="2" fill={`url(#a4988-hs-${id})`} stroke="#475569" strokeWidth="1.2" />
                            {[33, 38, 43, 48, 53, 58, 63].map(lx => (
                                <line key={lx} x1={lx} y1="18" x2={lx} y2="56" stroke="#475569" strokeWidth="1.6" />
                            ))}
                            {/* VREF Brass Trimpot & SMD Caps */}
                            <circle cx="48" cy="11" r="4" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
                            <line x1="45.5" y1="11" x2="50.5" y2="11" stroke="#334155" strokeWidth="1" />
                            <rect x="28" y="8" width="6" height="3" rx="0.5" fill="#d97706" />
                            <rect x="62" y="8" width="6" height="3" rx="0.5" fill="#d97706" />
                            <text x="48" y="69" fill="#ffffff" fontSize="6.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">A4988</text>
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="3.4" fill="#ca8a04" stroke="#fde047" strokeWidth="0.6" />
                                    <circle cx={p.x} cy={p.y} r="1.4" fill="#0f172a" />
                                    <text x={p.x < 48 ? p.x + 6 : p.x - 6} y={p.y + 2} fill="#fecaca" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor={p.x < 48 ? "start" : "end"}>{p.name.split(" ")[0]}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* 3S 11.1V LIPO BATTERY PACK */}
            {type === "battery-lipo" && (() => {
                const isActive = Boolean(isSimulating && (simState?.isPowered || simState?.isDischarging || simState?.voltage > 0));
                const voltage = component?.voltage || 11.1;
                const pins = [
                    { id: "pos", name: `+${voltage.toFixed(1)}V (XT60 +)`, x: 112, y: 16 },
                    { id: "neg", name: "GND (XT60 -)", x: 112, y: 48 }
                ];
                return (
                    <div style={{ width: 112, height: 64, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 112 64" width="112" height="64" className={isActive ? "lipo-active-anim" : ""} style={{ display: "block" }}>
                            <defs>
                                <linearGradient id={`lipo-wrap-${id}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#facc15" />
                                    <stop offset="50%" stopColor="#eab308" />
                                    <stop offset="100%" stopColor="#a16207" />
                                </linearGradient>
                                <linearGradient id={`lipo-flow-${id}`} x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%"   stopColor="rgba(255,255,255,0)" />
                                    <stop offset="50%"  stopColor="rgba(255,255,220,0.65)" />
                                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                                </linearGradient>
                                <clipPath id={`lipo-clip-${id}`}>
                                    <rect x="10" y="12" width="76" height="40" rx="3" />
                                </clipPath>
                            </defs>
                            {/* XT60 Power Leads & Yellow XT60 Plug */}
                            <line x1="92" y1="16" x2="112" y2="16" stroke={isActive ? "#f87171" : "#ef4444"} strokeWidth="4.2" strokeLinecap="round" />
                            <line x1="92" y1="48" x2="112" y2="48" stroke="#3f3f46" strokeWidth="4.2" strokeLinecap="round" />
                            {/* 4-Pin JST-XH Balance Connector */}
                            <rect x="88" y="25" width="8" height="14" rx="1" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.7" />
                            <line x1="88" y1="28" x2="80" y2="28" stroke="#ef4444" strokeWidth="1" />
                            <line x1="88" y1="31" x2="80" y2="31" stroke="#3b82f6" strokeWidth="1" />
                            <line x1="88" y1="34" x2="80" y2="34" stroke="#eab308" strokeWidth="1" />
                            <line x1="88" y1="37" x2="80" y2="37" stroke="#475569" strokeWidth="1" />
                            {/* Yellow Kapton-Wrapped 3S LiPo Pack */}
                            <rect x="4" y="6" width="88" height="52" rx="5" fill={`url(#lipo-wrap-${id})`} stroke={isActive ? "#fde047" : "#ca8a04"} strokeWidth={isActive ? "2.2" : "1.8"} />
                            <rect x="10" y="12" width="76" height="40" rx="3" fill="#09090b" stroke="#27272a" strokeWidth="0.8" />
                            {/* Animated charge-flow stripe */}
                            {isActive && (
                                <rect className="lipo-charge-stripe" x="10" y="12" width="76" height="40" rx="3" fill={`url(#lipo-flow-${id})`} clipPath={`url(#lipo-clip-${id})`} />
                            )}
                            <text x="48" y="26" fill={isActive ? "#fde047" : "#facc15"} fontSize="8" fontFamily="monospace" fontWeight="900" textAnchor="middle">3S {voltage.toFixed(1)}V LiPo</text>
                            <text x="48" y="36" fill="#e2e8f0" fontSize="5.8" fontFamily="monospace" fontWeight="700" textAnchor="middle">2200mAh • 45C</text>
                            <text x="48" y="45" fill="#94a3b8" fontSize="4.8" fontFamily="monospace" textAnchor="middle">24.4Wh HIGH DISCHARGE</text>
                            {/* Active indicator LED */}
                            <circle cx="17" cy="17" r="2.2" fill={isActive ? "#4ade80" : "#14532d"} stroke={isActive ? "#86efac" : "#052e16"} strokeWidth="0.5" />
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* MPU-6050 6-AXIS GYRO + ACCELEROMETER */}
            {type === "sensor-mpu6050" && (() => {
                const pitch = component?.pitch != null ? component.pitch : 0;
                const roll = component?.roll != null ? component.roll : 0;
                const isActive = Boolean(isSimulating && (simState?.isPowered || simState?.isActive));
                const pins = [
                    { id: "vcc", name: "VCC (3.3V/5V)", x: 16, y: 8 },
                    { id: "gnd", name: "GND", x: 32, y: 8 },
                    { id: "scl", name: "SCL (I2C)", x: 48, y: 8 },
                    { id: "sda", name: "SDA (I2C)", x: 64, y: 8 }
                ];
                // Rotate the axis indicator with live pitch/roll
                const axisRot = `rotate(${roll * 0.3}, 19, 23)`;
                return (
                    <div style={{ width: 96, height: 64, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 96 64" width="96" height="64" className={isActive ? "mpu-active-glow" : ""} style={{ display: "block" }}>
                            <defs>
                                <linearGradient id={`mpu-pcb-${id}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor="#2563eb" />
                                    <stop offset="100%" stopColor="#1e3a8a" />
                                </linearGradient>
                            </defs>
                            <rect x="2" y="2" width="92" height="60" rx="4" fill={`url(#mpu-pcb-${id})`} stroke={isActive ? "#38bdf8" : "#1d4ed8"} strokeWidth="1.8" />
                            {/* Corner Mounting Holes */}
                            <circle cx="9" cy="54" r="4" fill="#ca8a04" stroke="#fde047" strokeWidth="0.6" />
                            <circle cx="9" cy="54" r="2.1" fill="#0f172a" />
                            <circle cx="87" cy="54" r="4" fill="#ca8a04" stroke="#fde047" strokeWidth="0.6" />
                            <circle cx="87" cy="54" r="2.1" fill="#0f172a" />
                            {/* QFN-24 InvenSense MPU-6050 Chip */}
                            <rect x="38" y="27" width="20" height="20" rx="1.5" fill="#09090b" stroke={isActive ? "#38bdf8" : "#475569"} strokeWidth="1" />
                            <circle cx="41" cy="30" r="1.2" fill="#94a3b8" />
                            <text x="48" y="38.5" fill="#e2e8f0" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MPU6050</text>
                            {/* 3.3V Regulator + Pullup Resistors + PWR LED */}
                            <rect x="14" y="30" width="10" height="7" rx="1" fill="#18181b" stroke="#3f3f46" strokeWidth="0.5" />
                            <rect x="66" y="30" width="7" height="4" rx="0.5" fill="#18181b" />
                            <rect x="66" y="37" width="7" height="4" rx="0.5" fill="#18181b" />
                            <circle cx="82" cy="24" r="2.2" fill={isActive ? "#22c55e" : "#14532d"} stroke="#86efac" strokeWidth="0.4" />
                            {/* Live 3D Axis Arrows animating with pitch/roll */}
                            <g transform={axisRot}>
                                {/* X Axis */}
                                <path className="mpu-axis-arrow" d="M 10 23 L 23 23 M 21 21 L 23 23 L 21 25" stroke="#ef4444" strokeWidth="1.2" fill="none" />
                                <text x="26" y="25" fill="#fca5a5" fontSize="4.5" fontWeight="bold">X</text>
                                {/* Y Axis */}
                                <path className="mpu-axis-arrow-y" d="M 10 23 L 10 13 M 8 15 L 10 13 L 12 15" stroke="#4ade80" strokeWidth="1.2" fill="none" />
                                <text x="6" y="12" fill="#86efac" fontSize="4.5" fontWeight="bold">Y</text>
                                {/* Z Axis (perspective diagonal) */}
                                <path className="mpu-axis-arrow-z" d="M 10 23 L 5 28 M 6 26 L 5 28 L 7 28" stroke="#38bdf8" strokeWidth="1.0" fill="none" strokeDasharray="1.5 1" />
                                <text x="2" y="34" fill="#7dd3fc" fontSize="4" fontWeight="bold">Z</text>
                            </g>
                            {/* Silkscreen Labels */}
                            <text x="48" y="57" fill="#bfdbfe" fontSize="5.2" fontFamily="monospace" fontWeight="800" textAnchor="middle">GY-521 • P:{pitch}° R:{roll}°</text>
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="3.4" fill="#ca8a04" stroke="#fde047" strokeWidth="0.6" />
                                    <circle cx={p.x} cy={p.y} r="1.4" fill="#0f172a" />
                                    <text x={p.x} y="19" fill="#ffffff" fontSize="4.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.name.split(" ")[0]}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* SPST TOGGLE SWITCH */}
            {type === "switch-spst" && (() => {
                const switchActive = Boolean(isOn != null ? isOn : switchState === "closed");
                return (
                    <div 
                        className={`spst-toggle-container ${switchActive ? "switch-closed" : "switch-open"}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            onUpdate && onUpdate({ isOn: !switchActive, switchState: switchActive ? "open" : "closed" });
                        }}
                    >
                        <div className="switch-metal-plate">
                            <span className="switch-legend-off">0</span>
                            <div className={`switch-rocker-lever ${switchActive ? "lever-on" : "lever-off"}`}>
                                <div className="lever-bat-knob"></div>
                            </div>
                            <span className="switch-legend-on">I</span>
                        </div>

                        {/* Terminal 1 (0, 16) */}
                        <span 
                            className={`terminal-pin pin-sw-1 ${hoveredTerminal === "sw1" ? "targeted" : ""}`}
                            style={{ left: 0, top: 16 }}
                            onMouseEnter={() => setHoveredTerminal("sw1")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "sw1", 0, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 16)}
                            onClick={(e) => handleTerminalPress(e, "sw1", 0, 16)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 16)}
                        />
                        {hoveredTerminal === "sw1" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 1
                            </div>
                        )}

                        {/* Terminal 2 (32, 16) */}
                        <span 
                            className={`terminal-pin pin-sw-2 ${hoveredTerminal === "sw2" ? "targeted" : ""}`}
                            style={{ left: 32, top: 16 }}
                            onMouseEnter={() => setHoveredTerminal("sw2")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "sw2", 32, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 32, 16)}
                            onClick={(e) => handleTerminalPress(e, "sw2", 32, 16)}
                            onDoubleClick={(e) => handleTerminalAction(e, 32, 16)}
                        />
                        {hoveredTerminal === "sw2" && (
                            <div className="terminal-hover-tooltip" style={{ left: 32, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 2
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* PHOTORESISTOR (LDR): Terminals at (0, 16) and (32, 16) with interactive lux light slider */}
            {type === "photoresistor" && (() => {
                const currentLux = lux != null ? lux : 50;
                // Dark: ~1MΩ, Bright: ~100Ω
                const calculatedR = Math.round(1000000 * Math.pow(10, -(currentLux / 25)));
                const isConducting = Boolean(isSimulating && (simState?.isPowered || simState?.isDischarging));

                return (
                    <div className={`photoresistor-container ${isConducting ? "is-sensing" : ""}`}>
                        {/* Realistic Silver Wire Leads linking Pin 1 (0, 16) and Pin 2 (32, 16) to LDR Disc */}
                        <svg className="ldr-leads-svg" viewBox="-4 0 40 18" width="40" height="18" style={{ position: "absolute", top: 0, left: -4, pointerEvents: "none" }}>
                            <line x1="4" y1="16" x2="10" y2="2" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                            <line x1="36" y1="16" x2="30" y2="2" stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round" />
                        </svg>

                        <div className={`ldr-ceramic-disc ${isConducting ? "active-photo-cell" : ""}`}>
                            <div className="ldr-cadmium-track">
                                <svg className="ldr-wave-svg" viewBox="0 0 24 24">
                                    <path d="M 4,6 Q 8,3 12,6 T 20,6 M 4,12 Q 8,9 12,12 T 20,12 M 4,18 Q 8,15 12,18 T 20,18" fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinecap="round" />
                                </svg>
                            </div>
                            <span className="ldr-brand-pill">X</span>
                            {isConducting && <div className="ldr-sens-halo"></div>}
                        </div>

                        {/* Interactive Lux Light Level Slider (Isolated from component drag) */}
                        <div 
                            className="ldr-lux-control" 
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            onPointerDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                        >
                            <span className="ldr-sun-icon">☀️</span>
                            <input 
                                type="range" 
                                min="0" 
                                max="100" 
                                value={currentLux}
                                onMouseDown={(e) => e.stopPropagation()}
                                onPointerDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                    const nextLux = Number(e.target.value);
                                    const newR = Math.round(1000000 * Math.pow(10, -(nextLux / 25)));
                                    onUpdate && onUpdate({ lux: nextLux, resistance: Math.max(100, newR) });
                                }}
                                className="ldr-slider"
                            />
                        </div>

                        {/* Terminal 1 (0, 16) */}
                        <span 
                            className={`terminal-pin pin-ldr-1 ${hoveredTerminal === "ldr1" ? "targeted" : ""}`}
                            style={{ left: 0, top: 16 }}
                            onMouseEnter={() => setHoveredTerminal("ldr1")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "ldr1", 0, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 16)}
                            onClick={(e) => handleTerminalPress(e, "ldr1", 0, 16)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 16)}
                        />
                        {hoveredTerminal === "ldr1" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 1
                            </div>
                        )}

                        {/* Terminal 2 (32, 16) */}
                        <span 
                            className={`terminal-pin pin-ldr-2 ${hoveredTerminal === "ldr2" ? "targeted" : ""}`}
                            style={{ left: 32, top: 16 }}
                            onMouseEnter={() => setHoveredTerminal("ldr2")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "ldr2", 32, 16)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 32, 16)}
                            onClick={(e) => handleTerminalPress(e, "ldr2", 32, 16)}
                            onDoubleClick={(e) => handleTerminalAction(e, 32, 16)}
                        />
                        {hoveredTerminal === "ldr2" && (
                            <div className="terminal-hover-tooltip" style={{ left: 32, top: 16, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Terminal 2
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* NPN & PNP BIPOLAR TRANSISTORS (TO-92 / 2N2222 / 2N3904 / 2N3906): Terminals (0, 0), (16, 0), (32, 0) */}
            {(type === "transistor" || type === "transistor-npn" || type === "transistor-pnp") && (
                <div className="transistor-to92-container">
                    {/* 3 Realistic Tinned Copper Wire Leads linking down to Pins at (0, 0), (16, 0), (32, 0) */}
                    <svg className="trans-leads-svg" viewBox="-6 -36 44 40" width="44" height="40" style={{ position: "absolute", top: -36, left: -6, pointerEvents: "none" }}>
                        <line x1="0" y1="-14" x2="0" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                        <line x1="16" y1="-14" x2="16" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                        <line x1="32" y1="-14" x2="32" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                    </svg>

                    {/* TO-92 Molded Epoxy Case Body sitting above pins */}
                    <div className="to92-body">
                        <div className="to92-curved-back"></div>
                        <div className="to92-flat-face">
                            <span className="transistor-part-text font-mono">{type === "transistor-pnp" ? "2N3906" : "2N2222"}</span>
                            <span className="transistor-x-mark font-mono">E B C</span>
                        </div>
                    </div>

                    {/* Pin 1: Emitter (E) (0, 0) */}
                    <span 
                        className={`terminal-pin pin-trans-e ${hoveredTerminal === "trE" ? "targeted" : ""}`}
                        style={{ left: 0, top: 0 }}
                        onMouseEnter={() => setHoveredTerminal("trE")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "trE", 0, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                        onClick={(e) => handleTerminalPress(e, "trE", 0, 0)}
                        onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                    />
                    {hoveredTerminal === "trE" && (
                        <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Emitter (E)
                        </div>
                    )}

                    {/* Pin 2: Base (B) (16, 0) */}
                    <span 
                        className={`terminal-pin pin-trans-b ${hoveredTerminal === "trB" ? "targeted" : ""}`}
                        style={{ left: 16, top: 0 }}
                        onMouseEnter={() => setHoveredTerminal("trB")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "trB", 16, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                        onClick={(e) => handleTerminalPress(e, "trB", 16, 0)}
                        onDoubleClick={(e) => handleTerminalAction(e, 16, 0)}
                    />
                    {hoveredTerminal === "trB" && (
                        <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Base (B)
                        </div>
                    )}

                    {/* Pin 3: Collector (C) (32, 0) */}
                    <span 
                        className={`terminal-pin pin-trans-c ${hoveredTerminal === "trC" ? "targeted" : ""}`}
                        style={{ left: 32, top: 0 }}
                        onMouseEnter={() => setHoveredTerminal("trC")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "trC", 32, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 32, 0)}
                        onClick={(e) => handleTerminalPress(e, "trC", 32, 0)}
                        onDoubleClick={(e) => handleTerminalAction(e, 32, 0)}
                    />
                    {hoveredTerminal === "trC" && (
                        <div className="terminal-hover-tooltip" style={{ left: 32, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Collector (C)
                        </div>
                    )}
                </div>
            )}

            {/* POWER MOSFET (TO-220 / IRF540N): Terminals Gate (0, 0), Drain (16, 0), Source (32, 0) */}
            {(type === "mosfet-n" || type === "mosfet-p") && (
                <div 
                    className="mosfet-to220-container"
                    style={{ position: "relative", width: 44, height: 48, pointerEvents: "auto", cursor: "move" }}
                >
                    {/* TO-220 Metal Heatsink Tab + Black Molded Case + 3 Straight Pin Leads */}
                    <svg className="to220-svg" viewBox="-6 -44 44 48" width="44" height="48" style={{ position: "absolute", top: -44, left: -6, pointerEvents: "auto", cursor: "move" }}>
                        <defs>
                            {/* Silver Metal Tab Gradient */}
                            <linearGradient id={`to220-tab-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#94a3b8" />
                                <stop offset="50%" stopColor="#f1f5f9" />
                                <stop offset="100%" stopColor="#64748b" />
                            </linearGradient>
                            {/* Black Molded Body Gradient */}
                            <linearGradient id={`to220-body-grad-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="#27272a" />
                                <stop offset="100%" stopColor="#09090b" />
                            </linearGradient>
                        </defs>

                        {/* Interactive Click/Drag Hitbox Rect */}
                        <rect x="-6" y="-44" width="44" height="40" fill="transparent" pointerEvents="all" cursor="move" />

                        {/* 1. Metal Heat Sink Tab (Top) */}
                        <path d="M 0 -38 L 32 -38 L 32 -18 L 0 -18 Z" fill={`url(#to220-tab-grad-${id})`} stroke="#475569" strokeWidth="0.8" rx="2" />
                        {/* Tab Screw Mounting Hole */}
                        <circle cx="16" cy="-28" r="4.5" fill="#0f172a" stroke="#475569" strokeWidth="0.8" />

                        {/* 2. Black Molded Epoxy Body */}
                        <rect x="-2" y="-20" width="36" height="15" rx="2" fill={`url(#to220-body-grad-${id})`} stroke="#18181b" strokeWidth="1" />
                        <line x1="2" y1="-18" x2="30" y2="-18" stroke="rgba(255,255,255,0.15)" strokeWidth="0.8" />
                        <text x="16" y="-10" fill="#e2e8f0" fontSize="5" fontWeight="900" fontFamily="monospace" textAnchor="middle">IRF540N</text>
                        <text x="16" y="-6" fill="#a1a1aa" fontSize="3.5" fontWeight="700" fontFamily="monospace" textAnchor="middle">G  D  S</text>

                        {/* 3. Three Heavy-Duty Leads extending to Pins at 0, 16, 32 */}
                        <line x1="0" y1="-5" x2="0" y2="0" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                        <line x1="16" y1="-5" x2="16" y2="0" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                        <line x1="32" y1="-5" x2="32" y2="0" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>

                    {/* Pin 1: Gate (G) (0, 0) */}
                    <span 
                        className={`terminal-pin pin-mosfet-g ${hoveredTerminal === "mosG" ? "targeted" : ""}`}
                        style={{ left: 0, top: 0 }}
                        onMouseEnter={() => setHoveredTerminal("mosG")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "mosG", 0, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                        onClick={(e) => handleTerminalPress(e, "mosG", 0, 0)}
                        onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                    />
                    {hoveredTerminal === "mosG" && (
                        <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Gate (G)
                        </div>
                    )}

                    {/* Pin 2: Drain (D) (16, 0) */}
                    <span 
                        className={`terminal-pin pin-mosfet-d ${hoveredTerminal === "mosD" ? "targeted" : ""}`}
                        style={{ left: 16, top: 0 }}
                        onMouseEnter={() => setHoveredTerminal("mosD")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "mosD", 16, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                        onClick={(e) => handleTerminalPress(e, "mosD", 16, 0)}
                        onDoubleClick={(e) => handleTerminalAction(e, 16, 0)}
                    />
                    {hoveredTerminal === "mosD" && (
                        <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Drain (D)
                        </div>
                    )}

                    {/* Pin 3: Source (S) (32, 0) */}
                    <span 
                        className={`terminal-pin pin-mosfet-s ${hoveredTerminal === "mosS" ? "targeted" : ""}`}
                        style={{ left: 32, top: 0 }}
                        onMouseEnter={() => setHoveredTerminal("mosS")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "mosS", 32, 0)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 32, 0)}
                        onClick={(e) => handleTerminalPress(e, "mosS", 32, 0)}
                        onDoubleClick={(e) => handleTerminalAction(e, 32, 0)}
                    />
                    {hoveredTerminal === "mosS" && (
                        <div className="terminal-hover-tooltip" style={{ left: 32, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Source (S)
                        </div>
                    )}
                </div>
            )}

            {/* COIN CELL BATTERY (CR2032 3V): Terminals Negative (16, 32), Positive (48, 32) */}
            {type === "battery-coin" && (
                <div className={`coin-cell-container ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "active-discharging" : ""}`}>
                    <div className="coin-metal-disc">
                        <span className="coin-plus-sign">+</span>
                        <span className="coin-model-label">CR2032</span>
                        <span className={`coin-volt-label ${isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? "coin-volt-discharging" : ""}`}>
                            {isSimulating && (simState?.isDischarging || simState?.currentMa > 0) ? `⚡ 3V • ${simState?.currentMa || 15}mA` : "3V DC • TWINLAB X"}
                        </span>
                        {isSimulating && (simState?.isDischarging || simState?.currentMa > 0) && (
                            <div className="coin-energy-pulse-ring"></div>
                        )}
                    </div>

                    {/* Negative Pin (16, 32) */}
                    <span 
                        className={`terminal-pin pin-coin-neg ${hoveredTerminal === "coinNeg" ? "targeted" : ""}`}
                        style={{ left: 16, top: 32 }}
                        onMouseEnter={() => setHoveredTerminal("coinNeg")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "coinNeg", 16, 32)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 16, 32)}
                        onClick={(e) => handleTerminalPress(e, "coinNeg", 16, 32)}
                        onDoubleClick={(e) => handleTerminalAction(e, 16, 32)}
                    />
                    {hoveredTerminal === "coinNeg" && (
                        <div className="terminal-hover-tooltip" style={{ left: 16, top: 32, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Negative (−) GND
                        </div>
                    )}

                    {/* Positive Pin (48, 32) */}
                    <span 
                        className={`terminal-pin pin-coin-pos ${hoveredTerminal === "coinPos" ? "targeted" : ""}`}
                        style={{ left: 48, top: 32 }}
                        onMouseEnter={() => setHoveredTerminal("coinPos")}
                        onMouseLeave={() => setHoveredTerminal(null)}
                        onMouseDown={(e) => handleTerminalMouseDown(e, "coinPos", 48, 32)}
                        onMouseUp={(e) => handleTerminalMouseUp(e, 48, 32)}
                        onClick={(e) => handleTerminalPress(e, "coinPos", 48, 32)}
                        onDoubleClick={(e) => handleTerminalAction(e, 48, 32)}
                    />
                    {hoveredTerminal === "coinPos" && (
                        <div className="terminal-hover-tooltip" style={{ left: 48, top: 32, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                            Positive (+) 3V DC
                        </div>
                    )}
                </div>
            )}

            {/* ELECTROLYTIC CAPACITOR (REALISTIC CYLINDRICAL CAN): Anode (0, 0), Cathode (16, 0) */}
            {type === "capacitor-electrolytic" && (() => {
                const isOverloaded = Boolean(isSimulating && simState?.isOverloaded);
                const isCharged = Boolean(isSimulating && !isOverloaded && (simState?.isPowered || simState?.isDischarging));
                const capVal = capacitance || "10µF";
                return (
                    <div className={`elec-cap-container ${isCharged ? "is-charged" : ""} ${isOverloaded ? "is-overloaded" : ""}`}>
                        {isOverloaded && (
                            <div className="comp-smoke-plume" style={{ left: 8, top: -48 }} aria-hidden="true">
                                <span className="smoke-wisp w1"></span>
                                <span className="smoke-wisp w2"></span>
                                <span className="smoke-wisp w3"></span>
                            </div>
                        )}
                        {/* High-Fidelity SVG Aluminum Can Body + Polarity Negative Stripe + Two Vertical Wire Leads */}
                        <svg className="elec-realistic-svg" viewBox="-12 -54 40 58" width="40" height="58" style={{ position: "absolute", top: -54, left: -12, pointerEvents: "auto", cursor: "move" }}>
                            <defs>
                                {/* Aluminum Can Sleeve Gradient */}
                                <linearGradient id={`elec-sleeve-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#0369a1" />
                                    <stop offset="35%" stopColor="#0284c7" />
                                    <stop offset="70%" stopColor="#0369a1" />
                                    <stop offset="100%" stopColor="#082f49" />
                                </linearGradient>
                                {/* Top Aluminum Vent Gradient */}
                                <linearGradient id={`elec-vent-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#cbd5e1" />
                                    <stop offset="50%" stopColor="#f8fafc" />
                                    <stop offset="100%" stopColor="#94a3b8" />
                                </linearGradient>
                            </defs>

                            {/* 1. Scored Aluminum Safety Relief Vent (Top) */}
                            <ellipse cx="8" cy="-44" rx="13" ry="4" fill={`url(#elec-vent-grad-${id})`} stroke="#64748b" strokeWidth="0.8" />
                            {/* Vent Cross Etching lines */}
                            <line x1="3" y1="-44" x2="13" y2="-44" stroke="#475569" strokeWidth="0.8" />
                            <line x1="8" y1="-46.5" x2="8" y2="-41.5" stroke="#475569" strokeWidth="0.8" />

                            {/* 2. Cylindrical Sleeve Can Body */}
                            <path d="M -5 -44 L 21 -44 L 21 -12 L -5 -12 Z" fill={`url(#elec-sleeve-grad-${id})`} stroke="#0284c7" strokeWidth="0.8" />
                            
                            {/* 3. Negative Polarity White Stripe (Right side, aligned with Cathode pin at x=16) */}
                            <rect x="12" y="-44" width="7" height="32" fill="#f8fafc" opacity="0.95" />
                            <text x="15.5" y="-35" fill="#0369a1" fontSize="7" fontWeight="900" textAnchor="middle">-</text>
                            <text x="15.5" y="-24" fill="#0369a1" fontSize="7" fontWeight="900" textAnchor="middle">-</text>
                            <text x="15.5" y="-14" fill="#0369a1" fontSize="7" fontWeight="900" textAnchor="middle">-</text>

                            {/* 4. Silkscreen Ratings Stamp */}
                            <text x="3.5" y="-28" fill="#ffffff" fontSize="4.5" fontWeight="900" fontFamily="monospace" textAnchor="middle">{capVal}</text>
                            <text x="3.5" y="-21" fill="#93c5fd" fontSize="3.8" fontWeight="700" fontFamily="monospace" textAnchor="middle">50V</text>
                            <text x="3.5" y="-14" fill="rgba(255,255,255,0.7)" fontSize="3.2" fontWeight="700" fontFamily="monospace" textAnchor="middle">105°C</text>

                            {/* 5. Bottom Molded Rubber Sealing Bung */}
                            <ellipse cx="8" cy="-12" rx="13" ry="3" fill="#18181b" stroke="#27272a" strokeWidth="0.8" />

                            {/* 6. Two Sturdy Tinned Copper Wire Leads going down into breadboard holes (0, 0) and (16, 0) */}
                            {/* Anode (+) Lead */}
                            <line x1="0" y1="-12" x2="0" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                            {/* Cathode (−) Lead */}
                            <line x1="16" y1="-12" x2="16" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>

                        {/* Active Electric Field Glow Pulse during Simulation */}
                        {isCharged && <div className="elec-field-glow-pulse" style={{ left: -5, top: -46, width: 26, height: 34 }} />}

                        {/* Anode (+) Pin at (0, 0) */}
                        <span 
                            className={`terminal-pin pin-elec-anode ${hoveredTerminal === "elAnode" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("elAnode")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "elAnode", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onClick={(e) => handleTerminalPress(e, "elAnode", 0, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                        />
                        {hoveredTerminal === "elAnode" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Anode (+)
                            </div>
                        )}

                        {/* Cathode (−) Pin at (16, 0) */}
                        <span 
                            className={`terminal-pin pin-elec-cathode ${hoveredTerminal === "elCathode" ? "targeted" : ""}`}
                            style={{ left: 16, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("elCathode")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "elCathode", 16, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                            onClick={(e) => handleTerminalPress(e, "elCathode", 16, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 16, 0)}
                        />
                        {hoveredTerminal === "elCathode" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Cathode (−)
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* DC MOTOR: Ultra-Realistic 2D & 3D Interactive Model with 360° Joystick Rotation & Dynamic 3D Leads */}
            {type === "motor-dc" && (() => {
                const isMotor3D = is3D !== false && viewMode !== "2d";
                const currentRot = rot3D != null ? rot3D : 35;
                const currentPitch = pitch3D != null ? pitch3D : 20;
                const motorSpeed = speed != null ? speed : 100;

                // Live electrical simulation state
                const motorSim = simState || {};
                const isSpinning = Boolean(
                    isSimulating && motorSim.isSpinning && (motorSim.rpm > 0 || motorSim.voltage >= 1.0)
                );
                const actualRpm = isSpinning 
                    ? (motorSim.rpm || Math.round((motorSpeed / 100) * 12500)) 
                    : 0;
                const actualVoltage = isSpinning ? (motorSim.voltage || 0) : 0;
                const actualCurrent = isSpinning ? (motorSim.currentMa || 0) : 0;
                const actualDir = motorSim.direction || direction || "cw";
                const activeMount = component?.attachment || accessory || "propeller";
                const isAxleOnly = activeMount === "axle";

                // Dynamic spin rotation speed for 2D animation
                const spinDuration = isSpinning && actualRpm > 0 
                    ? `${Math.max(0.02, (60 / actualRpm)).toFixed(3)}s` 
                    : "0.12s";

                // 3D Lug projection math for the flexible hookup leads
                // Motor center is at (24, -65) in canvas local coordinates.
                const radY = (currentRot * Math.PI) / 180;
                const radX = (currentPitch * Math.PI) / 180;

                const projectLug = (x0, y0, z0) => {
                    const x1 = x0 * Math.cos(radY) + z0 * Math.sin(radY);
                    const y1 = y0;
                    const z1 = -x0 * Math.sin(radY) + z0 * Math.cos(radY);

                    const y2 = y1 * Math.cos(radX) - z1 * Math.sin(radX);
                    const z2 = y1 * Math.sin(radX) + z1 * Math.cos(radX);

                    return {
                        x: Math.round(24 + x1),
                        y: Math.round(-65 + y2),
                        z: z2
                    };
                };

                const posLug = projectLug(-16, 16, -26);
                const negLug = projectLug(16, 16, -26);

                // Natural flexible silicone hookup leads drooping down to breadboard pins (0, 0) and (48, 0)
                const redC1X = Math.round(posLug.x + (0 - posLug.x) * 0.35);
                const redC1Y = Math.round(posLug.y + Math.max(16, (0 - posLug.y) * 0.45));
                const redC2X = Math.round(0 + (posLug.x - 0) * 0.15);
                const redC2Y = -18;
                const redLeadPath = `M ${posLug.x} ${posLug.y} C ${redC1X} ${redC1Y}, ${redC2X} ${redC2Y}, 0 0`;

                const blkC1X = Math.round(negLug.x + (48 - negLug.x) * 0.35);
                const blkC1Y = Math.round(negLug.y + Math.max(16, (0 - negLug.y) * 0.45));
                const blkC2X = Math.round(48 + (negLug.x - 48) * 0.15);
                const blkC2Y = -18;
                const blkLeadPath = `M ${negLug.x} ${negLug.y} C ${blkC1X} ${blkC1Y}, ${blkC2X} ${blkC2Y}, 48 0`;

                return (
                    <div className={`dc-motor-container ${isSpinning ? "is-spinning" : ""} ${isMotor3D ? "mode-3d" : "mode-2d"}`}>
                        {/* DYNAMIC FLEXIBLE SILICONE HOOKUP LEADS (SVG) */}
                        <svg className="dc-motor-dynamic-leads-svg" viewBox="-50 -130 150 145" style={{ position: "absolute", left: -50, top: -130, width: 150, height: 145, pointerEvents: "none", overflow: "visible" }}>
                            <defs>
                                <linearGradient id={`motor-tab-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#f59e0b" />
                                    <stop offset="50%" stopColor="#d97706" />
                                    <stop offset="100%" stopColor="#78350f" />
                                </linearGradient>
                                <radialGradient id={`solder-droplet-grad-${id}`} cx="35%" cy="35%" r="65%">
                                    <stop offset="0%" stopColor="#f8fafc" />
                                    <stop offset="40%" stopColor="#cbd5e1" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </radialGradient>
                                <filter id={`wire-shadow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
                                    <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.55" />
                                </filter>
                            </defs>

                            {/* Drop Shadows for Wires */}
                            <path d={redLeadPath} stroke="rgba(0,0,0,0.4)" strokeWidth="5.5" strokeLinecap="round" fill="none" filter={`url(#wire-shadow-${id})`} />
                            <path d={blkLeadPath} stroke="rgba(0,0,0,0.4)" strokeWidth="5.5" strokeLinecap="round" fill="none" filter={`url(#wire-shadow-${id})`} />

                            {/* Positive (+) Flexible Red Silicone Lead */}
                            <path d={redLeadPath} stroke="#dc2626" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                            <path d={redLeadPath} stroke="#f87171" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.8" />

                            {/* Negative (-) Flexible Black Silicone Lead */}
                            <path d={blkLeadPath} stroke="#18181b" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                            <path d={blkLeadPath} stroke="#52525b" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.8" />

                            {/* Solder Lugs attached directly at projected 3D coordinates */}
                            <g transform={`translate(${posLug.x}, ${posLug.y})`}>
                                <rect x="-3.5" y="-5" width="7" height="10" rx="1.5" fill={`url(#motor-tab-grad-${id})`} stroke="#78350f" strokeWidth="0.8" />
                                <circle cx="0" cy="0" r="2.8" fill={`url(#solder-droplet-grad-${id})`} stroke="#475569" strokeWidth="0.6" />
                                <text x="0" y="-6.5" fill="#ef4444" fontSize="5" fontWeight="900" textAnchor="middle">+</text>
                            </g>

                            <g transform={`translate(${negLug.x}, ${negLug.y})`}>
                                <rect x="-3.5" y="-5" width="7" height="10" rx="1.5" fill={`url(#motor-tab-grad-${id})`} stroke="#78350f" strokeWidth="0.8" />
                                <circle cx="0" cy="0" r="2.8" fill={`url(#solder-droplet-grad-${id})`} stroke="#475569" strokeWidth="0.6" />
                                <text x="0" y="-6.5" fill="#38bdf8" fontSize="5" fontWeight="900" textAnchor="middle">−</text>
                            </g>

                            {/* Breadboard Header Solder Collars at (0, 0) and (48, 0) */}
                            <circle cx="0" cy="0" r="3.2" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                            <circle cx="48" cy="0" r="3.2" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                        </svg>

                        {/* 3D WEBGL MOTOR (POWERED BY THREE.JS) */}
                        {isMotor3D ? (
                            <div key="3d" className="motor-3d-webgl-wrapper motor-mode-anim" style={{ position: "absolute", left: -56, top: -145, width: 160, height: 160, pointerEvents: "auto", cursor: "move" }}>
                                <Suspense fallback={null}>
                                    <ThreeMotorView 
                                        type="motor-dc"
                                        rot3D={currentRot}
                                        pitch3D={currentPitch}
                                        isSpinning={isSpinning}
                                        rpm={actualRpm}
                                        accessory={activeMount}
                                        direction={actualDir}
                                    />
                                </Suspense>
                            </div>
                        ) : (
                            /* 2D HIGH-FIDELITY MABUCHI 130 MOTOR (MATCHING IMAGE 1 WITH ZERO-OFFSET PROPELLER) */
                            <div key="2d" className="motor-2d-stage motor-mode-anim" style={{ position: "absolute", left: -36, top: -125, width: 120, height: 135, pointerEvents: "auto", cursor: "move" }}>
                                <svg viewBox="-36 -125 120 135" width="120" height="135" style={{ overflow: "visible" }}>
                                    <defs>
                                        <radialGradient id={`motor-can-grad-2d-${id}`} cx="38%" cy="32%" r="68%">
                                            <stop offset="0%" stopColor="#ffffff" />
                                            <stop offset="25%" stopColor="#e2e8f0" />
                                            <stop offset="60%" stopColor="#94a3b8" />
                                            <stop offset="90%" stopColor="#475569" />
                                            <stop offset="100%" stopColor="#1e293b" />
                                        </radialGradient>

                                        <radialGradient id={`zinc-boss-grad-${id}`} cx="35%" cy="35%" r="65%">
                                            <stop offset="0%" stopColor="#f8fafc" />
                                            <stop offset="45%" stopColor="#cbd5e1" />
                                            <stop offset="85%" stopColor="#64748b" />
                                            <stop offset="100%" stopColor="#475569" />
                                        </radialGradient>

                                        <radialGradient id={`bronze-bushing-grad-${id}`} cx="35%" cy="35%" r="65%">
                                            <stop offset="0%" stopColor="#fef3c7" />
                                            <stop offset="40%" stopColor="#f59e0b" />
                                            <stop offset="80%" stopColor="#b45309" />
                                            <stop offset="100%" stopColor="#78350f" />
                                        </radialGradient>

                                        <linearGradient id={`prop-blade-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                            <stop offset="0%" stopColor="#38bdf8" />
                                            <stop offset="50%" stopColor="#0284c7" />
                                            <stop offset="100%" stopColor="#0369a1" />
                                        </linearGradient>
                                    </defs>

                                    {/* Main 130 Cylindrical Brushed Steel Can (Diameter 92px centered at 24, -65) */}
                                    <circle cx="24" cy="-65" r="46" fill={`url(#motor-can-grad-2d-${id})`} stroke="#475569" strokeWidth="2.5" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                                    <circle cx="24" cy="-65" r="43" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
                                    <circle cx="24" cy="-65" r="39" fill="#0f172a" opacity="0.08" />

                                    {/* Stamped Curved Side Ventilation Louvers (Left & Right as in Image 1) */}
                                    <g>
                                        <path d="M -11 -75 C -15 -70, -15 -60, -11 -55" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                                        <path d="M -11 -75 C -15 -70, -15 -60, -11 -55" stroke="#cbd5e1" strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.7" />
                                        <line x1="-13" y1="-67" x2="-10" y2="-67" stroke="#d97706" strokeWidth="2" />
                                        <line x1="-13" y1="-63" x2="-10" y2="-63" stroke="#b45309" strokeWidth="2" />
                                    </g>
                                    <g>
                                        <path d="M 59 -75 C 63 -70, 63 -60, 59 -55" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                                        <path d="M 59 -75 C 63 -70, 63 -60, 59 -55" stroke="#cbd5e1" strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.7" />
                                        <line x1="57" y1="-67" x2="60" y2="-67" stroke="#d97706" strokeWidth="2" />
                                        <line x1="57" y1="-63" x2="60" y2="-63" stroke="#b45309" strokeWidth="2" />
                                    </g>

                                    {/* Two Threaded M2 Mounting Screw Holes Flanking Center Collar */}
                                    <circle cx="5" cy="-65" r="3.2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                                    <circle cx="5" cy="-65" r="1.8" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
                                    <circle cx="43" cy="-65" r="3.2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                                    <circle cx="43" cy="-65" r="1.8" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.6" strokeDasharray="1.5 1.5" />

                                    {/* Laser Engraved Hardware Spec Stamping */}
                                    <text x="24" y="-95" fill="#ffffff" fontSize="6" fontWeight="900" textAnchor="middle" letterSpacing="0.08em" style={{ textShadow: "0 1px 2px rgba(0,0,0,0.8)" }}>MABUCHI 130</text>
                                    <text x="24" y="-88" fill="#94a3b8" fontSize="4.5" fontWeight="bold" textAnchor="middle">3V - 6V DC</text>

                                    {/* Center Raised Zinc Bearing Boss Collar (Matching Image 1) */}
                                    <circle cx="24" cy="-65" r="16" fill={`url(#zinc-boss-grad-${id})`} stroke="#64748b" strokeWidth="1.8" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                                    <circle cx="24" cy="-65" r="13" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="0.8" />

                                    {/* Sintered Bronze Bushing Ring */}
                                    <circle cx="24" cy="-65" r="8" fill={`url(#bronze-bushing-grad-${id})`} stroke="#78350f" strokeWidth="1" />
                                    <circle cx="24" cy="-65" r="5" fill="#451a03" opacity="0.3" />

                                    {/* Hardened Steel Axle Rod in Center */}
                                    <circle cx="24" cy="-65" r="3.6" fill="#f8fafc" stroke="#334155" strokeWidth="1" />
                                    <circle cx="23" cy="-66" r="1.2" fill="#ffffff" />

                                    {/* 3-Blade Aerofoil Propeller Fan or RC Wheel: Centered directly at axle (24, -65) */}
                                    {!isAxleOnly && (
                                        <g transform="translate(24, -65)">
                                            <g ref={rotorRef}>
                                                {activeMount === "wheel" ? (
                                                    <>
                                                        {/* Large 65mm RC Rubber Tire (116px diameter - much larger than motor) */}
                                                        <circle cx="0" cy="0" r="58" fill="#18181b" stroke="#09090b" strokeWidth="3" />
                                                        <circle cx="0" cy="0" r="56" fill="none" stroke="#27272a" strokeWidth="4" strokeDasharray="8 4" />
                                                        <circle cx="0" cy="0" r="44" fill="#27272a" stroke="#475569" strokeWidth="1.5" />
                                                        <circle cx="0" cy="0" r="36" fill="#eab308" stroke="#ca8a04" strokeWidth="1.6" />
                                                        <circle cx="0" cy="0" r="31" fill="#facc15" stroke="#a16207" strokeWidth="0.8" />
                                                        {[0, 72, 144, 216, 288].map(deg => (
                                                            <rect key={deg} x="-3.5" y="-33" width="7" height="33" rx="2.5" fill="#0f172a" transform={`rotate(${deg})`} />
                                                        ))}
                                                        <circle cx="0" cy="0" r="11" fill="#cbd5e1" stroke="#475569" strokeWidth="1.4" />
                                                        <circle cx="0" cy="0" r="4.5" fill="#334155" />
                                                    </>
                                                ) : (
                                                    <>
                                                        <path d="M 0 0 C -6 -16, -11 -32, 0 -42 C 11 -32, 6 -16, 0 0" fill={`url(#prop-blade-grad-${id})`} stroke="#0284c7" strokeWidth="1.2" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                                                        <path d="M 0 0 C -6 -16, -11 -32, 0 -42 C 11 -32, 6 -16, 0 0" fill={`url(#prop-blade-grad-${id})`} stroke="#0284c7" strokeWidth="1.2" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" transform="rotate(120)" />
                                                        <path d="M 0 0 C -6 -16, -11 -32, 0 -42 C 11 -32, 6 -16, 0 0" fill={`url(#prop-blade-grad-${id})`} stroke="#0284c7" strokeWidth="1.2" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" transform="rotate(240)" />
                                                        <circle cx="0" cy="0" r="7.5" fill="radial-gradient(circle, #ffffff 0%, #cbd5e1 50%, #0284c7 100%)" stroke="#0369a1" strokeWidth="1.5" />
                                                        <circle cx="0" cy="0" r="3.2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
                                                    </>
                                                )}
                                            </g>
                                        </g>
                                    )}

                                    <text x="24" y="-28" fill="rgba(255,255,255,0.7)" fontSize="4.5" fontWeight="bold" textAnchor="middle">
                                        {isAxleOnly ? "BARE STEEL AXLE" : activeMount === "wheel" ? "RC RUBBER WHEEL" : "3-BLADE PROPELLER"}
                                    </text>
                                </svg>
                            </div>
                        )}

                        {/* LIVE DIGITAL TACHOMETER / RPM OLED HUD TELEMETRY DISPLAY */}
                        <div className="motor-tachometer-hud" style={{ position: "absolute", left: 24, top: -140, transform: "translateX(-50%)" }}>
                            <div className={`tachometer-screen ${isSpinning ? "is-running" : "is-standby"}`}>
                                <div className="tachometer-top-row">
                                    <span className={`tach-pulse-led ${isSpinning ? "pulsing" : ""}`}></span>
                                    <span className="tach-title">130 TACHOMETER</span>
                                    <span className="tach-dir-badge">{actualDir.toUpperCase()}</span>
                                </div>
                                <div className="tachometer-main-val">
                                    <span ref={tachRpmRef} className="tach-number">{isSpinning ? actualRpm.toLocaleString() : "0"}</span>
                                    <span className="tach-unit">RPM</span>
                                </div>
                                <div className="tachometer-sub-bar">
                                    <span>{actualVoltage > 0 ? `${actualVoltage.toFixed(1)}V` : "0.0V"}</span>
                                    <span>•</span>
                                    <span>{actualCurrent > 0 ? `${actualCurrent}mA` : "0mA"}</span>
                                </div>
                            </div>
                        </div>

                        {/* Positive Terminal Pin (0, 0) */}
                        <span 
                            className={`terminal-pin pin-motor-pos ${hoveredTerminal === "motPos" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("motPos")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "motPos", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onClick={(e) => handleTerminalPress(e, "motPos", 0, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                        />
                        {hoveredTerminal === "motPos" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Motor (+) [Red]
                            </div>
                        )}

                        {/* Negative Terminal Pin (48, 0) */}
                        <span 
                            className={`terminal-pin pin-motor-neg ${hoveredTerminal === "motNeg" ? "targeted" : ""}`}
                            style={{ left: 48, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("motNeg")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "motNeg", 48, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 48, 0)}
                            onClick={(e) => handleTerminalPress(e, "motNeg", 48, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 48, 0)}
                        />
                        {hoveredTerminal === "motNeg" && (
                            <div className="terminal-hover-tooltip" style={{ left: 48, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Motor (−) [Black]
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* TT GEARED DC MOTOR (YELLOW BO MOTOR): Ultra-Realistic 2D & 3D Interactive Model (Image 2) */}
            {(type === "motor-geared" || type === "motor-bo") && (() => {
                const isMotor3D = is3D !== false && viewMode !== "2d";
                const currentRot = rot3D != null ? rot3D : 35;
                const currentPitch = pitch3D != null ? pitch3D : 20;
                const motorSpeed = speed != null ? speed : 100;
                const currentRatio = gearRatio || "1:48";

                // Gearbox calculation: 1:48 -> ~220 RPM, 1:120 -> ~90 RPM, 1:220 -> ~45 RPM
                const baseRpm = currentRatio === "1:220" ? 45 : currentRatio === "1:120" ? 90 : 220;

                // Live electrical simulation state
                const motorSim = simState || {};
                const isSpinning = Boolean(
                    isSimulating && motorSim.isSpinning && (motorSim.rpm > 0 || motorSim.voltage >= 1.0)
                );
                const actualRpm = isSpinning 
                    ? (motorSim.rpm || Math.round((motorSpeed / 100) * baseRpm)) 
                    : 0;
                const actualVoltage = isSpinning ? (motorSim.voltage || 0) : 0;
                const actualCurrent = isSpinning ? (motorSim.currentMa || 0) : 0;
                const actualDir = motorSim.direction || direction || "cw";

                const shaftDuration = isSpinning && actualRpm > 0 
                    ? `${Math.max(0.04, (60 / actualRpm)).toFixed(3)}s` 
                    : "0.27s";

                // 3D Lug projection math for the flexible hookup leads
                const radY = (currentRot * Math.PI) / 180;
                const radX = (currentPitch * Math.PI) / 180;

                const projectLug = (x0, y0, z0) => {
                    const x1 = x0 * Math.cos(radY) + z0 * Math.sin(radY);
                    const y1 = y0;
                    const z1 = -x0 * Math.sin(radY) + z0 * Math.cos(radY);

                    const y2 = y1 * Math.cos(radX) - z1 * Math.sin(radX);
                    const z2 = y1 * Math.sin(radX) + z1 * Math.cos(radX);

                    return {
                        x: Math.round(24 + x1),
                        y: Math.round(-70 + y2),
                        z: z2
                    };
                };

                const posLug = isMotor3D ? projectLug(-14, 22, -24) : { x: 14, y: -16, z: 0 };
                const negLug = isMotor3D ? projectLug(14, 22, -24) : { x: 34, y: -16, z: 0 };

                // Natural flexible silicone hookup leads drooping down to breadboard pins (0, 0) and (48, 0)
                const redC1X = Math.round(posLug.x + (0 - posLug.x) * 0.35);
                const redC1Y = Math.round(posLug.y + Math.max(16, (0 - posLug.y) * 0.45));
                const redC2X = Math.round(0 + (posLug.x - 0) * 0.15);
                const redC2Y = -18;
                const redLeadPath = `M ${posLug.x} ${posLug.y} C ${redC1X} ${redC1Y}, ${redC2X} ${redC2Y}, 0 0`;

                const blkC1X = Math.round(negLug.x + (48 - negLug.x) * 0.35);
                const blkC1Y = Math.round(negLug.y + Math.max(16, (0 - negLug.y) * 0.45));
                const blkC2X = Math.round(48 + (negLug.x - 48) * 0.15);
                const blkC2Y = -18;
                const blkLeadPath = `M ${negLug.x} ${negLug.y} C ${blkC1X} ${blkC1Y}, ${blkC2X} ${blkC2Y}, 48 0`;

                return (
                    <div className={`geared-motor-container ${isSpinning ? "is-spinning" : ""} ${isMotor3D ? "mode-3d" : "mode-2d"}`}>
                        {/* DYNAMIC FLEXIBLE SILICONE HOOKUP LEADS (SVG) */}
                        <svg className="dc-motor-dynamic-leads-svg" viewBox="-50 -140 150 155" style={{ position: "absolute", left: -50, top: -140, width: 150, height: 155, pointerEvents: "none", overflow: "visible" }}>
                            <defs>
                                <linearGradient id={`geared-tab-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#f59e0b" />
                                    <stop offset="50%" stopColor="#d97706" />
                                    <stop offset="100%" stopColor="#78350f" />
                                </linearGradient>
                                <radialGradient id={`geared-solder-grad-${id}`} cx="35%" cy="35%" r="65%">
                                    <stop offset="0%" stopColor="#f8fafc" />
                                    <stop offset="40%" stopColor="#cbd5e1" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </radialGradient>
                                <filter id={`geared-wire-shadow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
                                    <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.55" />
                                </filter>
                            </defs>

                            {/* Drop Shadows */}
                            <path d={redLeadPath} stroke="rgba(0,0,0,0.4)" strokeWidth="5.5" strokeLinecap="round" fill="none" filter={`url(#geared-wire-shadow-${id})`} />
                            <path d={blkLeadPath} stroke="rgba(0,0,0,0.4)" strokeWidth="5.5" strokeLinecap="round" fill="none" filter={`url(#geared-wire-shadow-${id})`} />

                            {/* Red Lead (+) */}
                            <path d={redLeadPath} stroke="#dc2626" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                            <path d={redLeadPath} stroke="#f87171" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.8" />

                            {/* Black Lead (−) */}
                            <path d={blkLeadPath} stroke="#18181b" strokeWidth="3.6" strokeLinecap="round" fill="none" />
                            <path d={blkLeadPath} stroke="#52525b" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.8" />

                            {/* Solder Tabs */}
                            <g transform={`translate(${posLug.x}, ${posLug.y})`}>
                                <rect x="-3.5" y="-5" width="7" height="10" rx="1.5" fill={`url(#geared-tab-grad-${id})`} stroke="#78350f" strokeWidth="0.8" />
                                <circle cx="0" cy="0" r="2.8" fill={`url(#geared-solder-grad-${id})`} stroke="#475569" strokeWidth="0.6" />
                                <text x="0" y="-6.5" fill="#ef4444" fontSize="5" fontWeight="900" textAnchor="middle">+</text>
                            </g>
                            <g transform={`translate(${negLug.x}, ${negLug.y})`}>
                                <rect x="-3.5" y="-5" width="7" height="10" rx="1.5" fill={`url(#geared-tab-grad-${id})`} stroke="#78350f" strokeWidth="0.8" />
                                <circle cx="0" cy="0" r="2.8" fill={`url(#geared-solder-grad-${id})`} stroke="#475569" strokeWidth="0.6" />
                                <text x="0" y="-6.5" fill="#38bdf8" fontSize="5" fontWeight="900" textAnchor="middle">−</text>
                            </g>

                            {/* Breadboard Header Pins at (0, 0) and (48, 0) */}
                            <circle cx="0" cy="0" r="3.2" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                            <circle cx="48" cy="0" r="3.2" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                        </svg>

                        {/* 3D WEBGL YELLOW BO GEARBOX MOTOR (POWERED BY THREE.JS) */}
                        {isMotor3D ? (
                            <div key="3d" className="geared-motor-3d-webgl-wrapper motor-mode-anim" style={{ position: "absolute", left: -56, top: -150, width: 160, height: 160, pointerEvents: "auto", cursor: "move" }}>
                                <Suspense fallback={null}>
                                    <ThreeMotorView 
                                        type="motor-geared"
                                        rot3D={currentRot}
                                        pitch3D={currentPitch}
                                        isSpinning={isSpinning}
                                        rpm={actualRpm}
                                        direction={actualDir}
                                        gearRatio={currentRatio}
                                        accessory={component?.attachment || component?.accessory || "axle"}
                                    />
                                </Suspense>
                            </div>
                        ) : (
                            /* 2D HIGH-FIDELITY TT BO GEARED MOTOR (MATCHING USER PHOTO EXACT PROPORTIONS) */
                            <div key="2d" className="geared-motor-2d-stage motor-mode-anim" style={{ position: "absolute", left: -36, top: -175, width: 120, height: 180, pointerEvents: "auto", cursor: "move" }}>
                                <svg viewBox="-36 -175 120 180" width="120" height="180" style={{ overflow: "visible" }}>
                                    <defs>
                                        <linearGradient id={`yellow-abs-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                            <stop offset="0%" stopColor="#fef08a" />
                                            <stop offset="20%" stopColor="#facc15" />
                                            <stop offset="80%" stopColor="#eab308" />
                                            <stop offset="100%" stopColor="#ca8a04" />
                                        </linearGradient>

                                        <linearGradient id={`silver-can-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                            <stop offset="0%" stopColor="#e2e8f0" />
                                            <stop offset="25%" stopColor="#ffffff" />
                                            <stop offset="50%" stopColor="#cbd5e1" />
                                            <stop offset="85%" stopColor="#94a3b8" />
                                            <stop offset="100%" stopColor="#475569" />
                                        </linearGradient>

                                        <linearGradient id={`clear-strap-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                            <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
                                            <stop offset="35%" stopColor="rgba(241,245,249,0.4)" />
                                            <stop offset="70%" stopColor="rgba(241,245,249,0.6)" />
                                            <stop offset="100%" stopColor="rgba(203,213,225,0.85)" />
                                        </linearGradient>

                                        <radialGradient id={`nylon-dshaft-grad-${id}`} cx="35%" cy="35%" r="65%">
                                            <stop offset="0%" stopColor="#ffffff" />
                                            <stop offset="65%" stopColor="#f1f5f9" />
                                            <stop offset="100%" stopColor="#cbd5e1" />
                                        </radialGradient>
                                    </defs>

                                    {/* Ambient Drop Shadow */}
                                    <rect x="0" y="-168" width="48" height="154" rx="8" fill="rgba(0,0,0,0.5)" filter="blur(6px)" />

                                    {/* 1. Yellow ABS Gearbox Body (Elongated 3.3:1 Ratio from User Photo) */}
                                    <rect 
                                        x="2" 
                                        y="-168" 
                                        width="44" 
                                        height="104" 
                                        rx="7" 
                                        fill={`url(#yellow-abs-grad-${id})`} 
                                        stroke="#a16207" 
                                        strokeWidth="1.6" 
                                    />

                                    {/* Highlight inner bevel lines for realistic 3D injection-molded look */}
                                    <path d="M 4 -164 L 44 -164" stroke="rgba(255,255,255,0.6)" strokeWidth="1" strokeLinecap="round" />
                                    <path d="M 4 -164 L 4 -66" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeLinecap="round" />
                                    <path d="M 44 -164 L 44 -66" stroke="rgba(161,98,7,0.3)" strokeWidth="1" strokeLinecap="round" />

                                    {/* Counterbore Screw Recesses with Silver Phillips Screws (Matching User Photo) */}
                                    {/* Top-left screw recess */}
                                    <circle cx="10" cy="-152" r="3.2" fill="#ca8a04" stroke="#854d0e" strokeWidth="0.8" />
                                    <circle cx="10" cy="-152" r="2.2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                                    <line x1="8.5" y1="-152" x2="11.5" y2="-152" stroke="#334155" strokeWidth="0.7" />
                                    <line x1="10" y1="-153.5" x2="10" y2="-150.5" stroke="#334155" strokeWidth="0.7" />

                                    {/* Top-right screw recess */}
                                    <circle cx="38" cy="-152" r="3.2" fill="#ca8a04" stroke="#854d0e" strokeWidth="0.8" />
                                    <circle cx="38" cy="-152" r="2.2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                                    <line x1="36.5" y1="-152" x2="39.5" y2="-152" stroke="#334155" strokeWidth="0.7" />
                                    <line x1="38" y1="-153.5" x2="38" y2="-150.5" stroke="#334155" strokeWidth="0.7" />

                                    {/* Mid-left screw recess */}
                                    <circle cx="10" cy="-84" r="3.2" fill="#ca8a04" stroke="#854d0e" strokeWidth="0.8" />
                                    <circle cx="10" cy="-84" r="2.2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                                    <line x1="8.5" y1="-84" x2="11.5" y2="-84" stroke="#334155" strokeWidth="0.7" />
                                    <line x1="10" y1="-85.5" x2="10" y2="-82.5" stroke="#334155" strokeWidth="0.7" />

                                    {/* Mid-right screw recess */}
                                    <circle cx="38" cy="-84" r="3.2" fill="#ca8a04" stroke="#854d0e" strokeWidth="0.8" />
                                    <circle cx="38" cy="-84" r="2.2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                                    <line x1="36.5" y1="-84" x2="39.5" y2="-84" stroke="#334155" strokeWidth="0.7" />
                                    <line x1="38" y1="-85.5" x2="38" y2="-82.5" stroke="#334155" strokeWidth="0.7" />

                                    {/* Molded Mounting Eyelet Through-Hole */}
                                    <circle cx="24" cy="-104" r="3.5" fill="#ca8a04" stroke="#854d0e" strokeWidth="1" />
                                    <circle cx="24" cy="-104" r="1.8" fill="#0f172a" />

                                    {/* Yellow Snap Tab at bottom junction (Matching User Photo) */}
                                    <rect x="20" y="-68" width="8" height="6" rx="1.5" fill="#fde047" stroke="#ca8a04" strokeWidth="0.8" />

                                    {/* 2. Silver 130 DC Motor Casing (Below Yellow Box) */}
                                    <rect 
                                        x="5" 
                                        y="-64" 
                                        width="38" 
                                        height="44" 
                                        rx="4" 
                                        fill={`url(#silver-can-grad-${id})`} 
                                        stroke="#475569" 
                                        strokeWidth="1.4" 
                                    />
                                    {/* Metallic reflections */}
                                    <line x1="14" y1="-62" x2="14" y2="-22" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" />
                                    <line x1="24" y1="-62" x2="24" y2="-22" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />

                                    {/* 3. Translucent Clear Retention Strap Clamp (Matching User Photo) */}
                                    <rect 
                                        x="2" 
                                        y="-60" 
                                        width="44" 
                                        height="14" 
                                        rx="2.5" 
                                        fill={`url(#clear-strap-grad-${id})`} 
                                        stroke="rgba(203,213,225,0.9)" 
                                        strokeWidth="1.2" 
                                    />
                                    {/* Left and Right retention clip ears */}
                                    <rect x="0" y="-61" width="4" height="16" rx="1.2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.7" />
                                    <rect x="44" y="-61" width="4" height="16" rx="1.2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.7" />

                                    {/* 4. Rear Black Plastic Endbell with Bearing Dot & Solder Terminals */}
                                    <rect x="8" y="-20" width="32" height="8" rx="2" fill="#18181b" stroke="#27272a" strokeWidth="1" />
                                    {/* Center silver bearing dot */}
                                    <circle cx="24" cy="-16" r="2.2" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.6" />
                                    <circle cx="24" cy="-16" r="0.8" fill="#1e293b" />

                                    {/* Brass Solder Lug Terminals */}
                                    <rect x="11" y="-16" width="6" height="5" rx="1" fill="#d97706" stroke="#92400e" strokeWidth="0.7" />
                                    <circle cx="14" cy="-14" r="1.3" fill="#e2e8f0" />
                                    <rect x="31" y="-16" width="6" height="5" rx="1" fill="#d97706" stroke="#92400e" strokeWidth="0.7" />
                                    <circle cx="34" cy="-14" r="1.3" fill="#e2e8f0" />

                                    {/* 5. Output Shaft Boss & White Nylon D-Shaft (Near Top Front End, Matching User Photo) */}
                                    <circle cx="24" cy="-132" r="14" fill="#eab308" stroke="#a16207" strokeWidth="1.5" />
                                    <circle cx="24" cy="-132" r="10" fill="#facc15" stroke="rgba(255,255,255,0.5)" strokeWidth="1" />

                                    {/* Spinning Rotor / Optical Speed Encoder Disk & White D-Shaft */}
                                    <g transform="translate(24, -132)">
                                        <g ref={rotorRef}>
                                            {/* Outer optical speed encoder ring (34px diameter) */}
                                            <circle cx="0" cy="0" r="17" fill="#18181b" stroke="#3f3f46" strokeWidth="1" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                                            <circle cx="0" cy="0" r="13.5" fill="none" stroke="#facc15" strokeWidth="2.4" strokeDasharray="3 2" />
                                            <circle cx="0" cy="0" r="10" fill="#27272a" stroke="#52525b" strokeWidth="0.8" />

                                            {/* Neon Orange Cross Indicator Arms */}
                                            <rect x="-14" y="-1.8" width="28" height="3.6" rx="1.2" fill="#f97316" stroke="#c2410c" strokeWidth="0.5" />
                                            <rect x="-1.8" y="-14" width="3.6" height="28" rx="1.2" fill="#f97316" stroke="#c2410c" strokeWidth="0.5" />

                                            {/* Neon green speed beacon */}
                                            <circle cx="11.5" cy="0" r="2.4" fill="#22c55e" stroke="#15803d" strokeWidth="0.5" filter="drop-shadow(0 0 3px #22c55e)" />

                                            {/* Central White Nylon D-Shaft Keyway (Matching User Photo White Shaft) */}
                                            <circle cx="0" cy="0" r="5.5" fill={`url(#nylon-dshaft-grad-${id})`} stroke="#94a3b8" strokeWidth="0.8" />
                                            <path d="M -2.5 -4.8 L 2.5 -4.8 L 4.8 -1.8 L 4.8 1.8 L 2.5 4.8 L -2.5 4.8 L -4.8 1.8 L -4.8 -1.8 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.5" />
                                            <circle cx="0" cy="0" r="1.5" fill="#64748b" />
                                            {(!component?.attachment || component?.attachment === "axle") && (
                                                <g>
                                                    {/* Protruding Bare Steel / White Nylon D-Shaft Axle */}
                                                    <rect x="-4" y="-22" width="8" height="22" rx="2.5" fill="#f8fafc" stroke="#64748b" strokeWidth="1" />
                                                    <rect x="-2" y="-20" width="4" height="18" rx="1" fill="#e2e8f0" />
                                                    <circle cx="0" cy="0" r="6" fill="#ffffff" stroke="#475569" strokeWidth="1.2" />
                                                </g>
                                            )}
                                            {component?.attachment === "wheel" && (
                                                <g>
                                                    {/* Large 65mm TT Robot Wheel (124px diameter - much larger than BO motor) */}
                                                    <circle cx="0" cy="0" r="62" fill="#18181b" stroke="#09090b" strokeWidth="3" opacity="0.96" />
                                                    <circle cx="0" cy="0" r="60" fill="none" stroke="#27272a" strokeWidth="4.5" strokeDasharray="9 4.5" />
                                                    <circle cx="0" cy="0" r="47" fill="#27272a" stroke="#475569" strokeWidth="1.5" />
                                                    <circle cx="0" cy="0" r="38" fill="#eab308" stroke="#ca8a04" strokeWidth="1.6" />
                                                    <circle cx="0" cy="0" r="33" fill="#facc15" stroke="#a16207" strokeWidth="0.8" />
                                                    {[0, 72, 144, 216, 288].map(deg => (
                                                        <rect key={deg} x="-3.8" y="-35" width="7.6" height="35" rx="2.5" fill="#0f172a" transform={`rotate(${deg})`} />
                                                    ))}
                                                    <circle cx="0" cy="0" r="10" fill="#f8fafc" stroke="#64748b" strokeWidth="1.2" />
                                                    <circle cx="0" cy="0" r="4" fill="#334155" />
                                                </g>
                                            )}
                                            {component?.attachment === "propeller" && (
                                                <g>
                                                    {[0, 120, 240].map(deg => (
                                                        <path key={deg} d="M 0 0 C -5 -14, -9 -28, 0 -36 C 9 -28, 5 -14, 0 0" fill="#0284c7" stroke="#38bdf8" strokeWidth="1" opacity="0.9" transform={`rotate(${deg})`} />
                                                    ))}
                                                    <circle cx="0" cy="0" r="5" fill="#f8fafc" stroke="#0284c7" strokeWidth="1" />
                                                </g>
                                            )}
                                        </g>
                                    </g>

                                    {/* Molded Locator Pin next to shaft (Matching User Photo) */}
                                    <circle cx="24" cy="-154" r="2.2" fill="#fde047" stroke="#ca8a04" strokeWidth="0.8" />

                                    {/* Gearbox Specs Label */}
                                    <text x="24" y="-116" fill="#78350f" fontSize="6" fontWeight="900" textAnchor="middle" letterSpacing="0.04em">TT BO MOTOR</text>
                                    <text x="24" y="-72" fill="#854d0e" fontSize="5" fontWeight="bold" textAnchor="middle">
                                        {currentRatio} • {actualRpm} RPM
                                    </text>
                                </svg>
                            </div>
                        )}

                        {/* LIVE DIGITAL TACHOMETER / RPM OLED HUD TELEMETRY DISPLAY */}
                        <div className="motor-tachometer-hud" style={{ position: "absolute", left: 24, top: -190, transform: "translateX(-50%)" }}>
                            <div className={`tachometer-screen ${isSpinning ? "is-running" : "is-standby"}`}>
                                <div className="tachometer-top-row">
                                    <span className={`tach-pulse-led ${isSpinning ? "pulsing" : ""}`}></span>
                                    <span className="tach-title">TT TACHOMETER</span>
                                    <span className="tach-dir-badge">{actualDir.toUpperCase()}</span>
                                </div>
                                <div className="tachometer-main-val">
                                    <span ref={tachRpmRef} className="tach-number">{isSpinning ? actualRpm.toLocaleString() : "0"}</span>
                                    <span className="tach-unit">RPM</span>
                                </div>
                                <div className="tachometer-sub-bar">
                                    <span>{actualVoltage > 0 ? `${actualVoltage.toFixed(1)}V` : "0.0V"}</span>
                                    <span>•</span>
                                    <span>{actualCurrent > 0 ? `${actualCurrent}mA` : "0mA"}</span>
                                </div>
                            </div>
                        </div>

                        {/* Positive Terminal Pin (0, 0) */}
                        <span 
                            className={`terminal-pin pin-geared-pos ${hoveredTerminal === "gbPos" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("gbPos")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "gbPos", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onClick={(e) => handleTerminalPress(e, "gbPos", 0, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                        />
                        {hoveredTerminal === "gbPos" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Motor (+) [Red]
                            </div>
                        )}

                        {/* Negative Terminal Pin (48, 0) */}
                        <span 
                            className={`terminal-pin pin-geared-neg ${hoveredTerminal === "gbNeg" ? "targeted" : ""}`}
                            style={{ left: 48, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("gbNeg")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "gbNeg", 48, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 48, 0)}
                            onClick={(e) => handleTerminalPress(e, "gbNeg", 48, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 48, 0)}
                        />
                        {hoveredTerminal === "gbNeg" && (
                            <div className="terminal-hover-tooltip" style={{ left: 48, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Motor (−) [Black]
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* SG90 MICRO SERVO (HUGE REALISTIC FULL-SCALE SVG WITH ROTATING HORN): Pins GND (0, 0), 5V (16, 0), PWM (32, 0) */}
            {type === "servo-sg90" && (() => {
                const isPowered = Boolean(isSimulating && simState?.isPowered);
                const hornAngle = angle != null ? angle : 90;
                return (
                    <div className={`servo-sg90-container ${isPowered ? "is-powered" : "is-unpowered"}`}>
                        <svg className="servo-realistic-svg" viewBox="-80 -165 192 175" width="192" height="175" style={{ position: "absolute", left: -80, top: -165, pointerEvents: "auto", cursor: "move" }}>
                            {/* Full Hit-Box to ensure 100% reliable click-to-select anywhere on servo */}
                            <rect x="-80" y="-165" width="192" height="175" fill="transparent" pointerEvents="all" cursor="pointer" />
                            {/* Translucent Cobalt Sky Blue Servo Enclosure: Width 140px, Height 86px from Y=-146 to Y=-60 */}
                            <rect x="-54" y="-146" width="140" height="86" rx="7" fill={isPowered ? "#0284c7" : "#0f3a56"} stroke={isPowered ? "#0369a1" : "#082f49"} strokeWidth="2.5" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                            <rect x="-48" y="-140" width="128" height="4" fill={isPowered ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.15)"} rx="2" />

                            {/* Status Header Badge (Tells user if 5V power is connected) */}
                            <g transform="translate(16, -141)">
                                <rect x="-48" y="0" width="96" height="11" rx="3" fill={isPowered ? "#064e3b" : "#18181b"} stroke={isPowered ? "#10b981" : "#3f3f46"} strokeWidth="0.8" />
                                <circle cx="-40" cy="5.5" r="2.8" fill={isPowered ? "#34d399" : "#64748b"} filter={isPowered ? "drop-shadow(0 0 4px #34d399)" : "none"} />
                                <text x="4" y="8" fill={isPowered ? "#ecfdf5" : "#94a3b8"} fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">
                                    {isPowered ? `5V ACTIVE • ${hornAngle}°` : "OFF • UNPOWERED"}
                                </text>
                            </g>

                            {/* Left & Right Mounting Flanges with Brass Eyelets & Mounting Screws */}
                            {/* Left Flange */}
                            <rect x="-76" y="-115" width="22" height="26" rx="3" fill={isPowered ? "#0284c7" : "#0f3a56"} stroke={isPowered ? "#0369a1" : "#082f49"} strokeWidth="1.8" />
                            <circle cx="-65" cy="-102" r="4.2" fill="#ca8a04" stroke="#713f12" strokeWidth="1.2" />
                            <circle cx="-65" cy="-102" r="2.2" fill="#0f172a" />
                            {/* Right Flange */}
                            <rect x="86" y="-115" width="22" height="26" rx="3" fill={isPowered ? "#0284c7" : "#0f3a56"} stroke={isPowered ? "#0369a1" : "#082f49"} strokeWidth="1.8" />
                            <circle cx="97" cy="-102" r="4.2" fill="#ca8a04" stroke="#713f12" strokeWidth="1.2" />
                            <circle cx="97" cy="-102" r="2.2" fill="#0f172a" />

                            {/* Silkscreen Brand Label on Servo Body (rendered under the servo horn/propeller) */}
                            <text x="16" y="-80" fill="#ffffff" fontSize="9.5" fontWeight="900" textAnchor="middle" letterSpacing="0.06em">MICRO SERVO SG90</text>
                            <text x="16" y="-68" fill={isPowered ? "#bae6fd" : "#64748b"} fontSize="6.5" fontWeight="800" textAnchor="middle">9g • TWINLAB X</text>

                            {/* Splined Drive Gear Output Shaft Hub (Center at (16, -112)) */}
                            <circle cx="16" cy="-112" r="18" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />

                            {/* Large Rotating White Nylon Servo Horn with multiple linkage pushrod holes */}
                            <g style={{ transform: `rotate(${hornAngle - 90}deg)`, transformOrigin: "16px -112px", transition: "transform 0.03s linear", willChange: "transform" }}>
                                <rect x="-38" y="-120" width="108" height="16" rx="8" fill={isPowered ? "#ffffff" : "#cbd5e1"} stroke="#94a3b8" strokeWidth="1.5" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                                <circle cx="-26" cy="-112" r="2.5" fill="#475569" />
                                <circle cx="-14" cy="-112" r="2.5" fill="#475569" />
                                <circle cx="46" cy="-112" r="2.5" fill="#475569" />
                                <circle cx="58" cy="-112" r="2.5" fill="#475569" />
                                {/* Center Mounting Phillips Screw */}
                                <circle cx="16" cy="-112" r="5" fill="#0f172a" />
                                <line x1="12.5" y1="-112" x2="19.5" y2="-112" stroke="#e2e8f0" strokeWidth="1.2" />
                                <line x1="16" y1="-115.5" x2="16" y2="-108.5" stroke="#e2e8f0" strokeWidth="1.2" />
                            </g>

                            {/* 3-Color Flexible Ribbon Cable (Brown GND, Red 5V, Orange PWM) gracefully looping down */}
                            <path d="M 4 -60 C -4 -40, -4 -25, 0 -12" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                            <path d="M 16 -60 C 16 -40, 16 -25, 16 -12" stroke="#dc2626" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                            <path d="M 28 -60 C 36 -40, 36 -25, 32 -12" stroke="#f97316" strokeWidth="4.2" strokeLinecap="round" fill="none" />

                            {/* Molded Black DuPont Connector Housing Block from Y=-14 to Y=-4 */}
                            <rect x="-6" y="-14" width="44" height="10" rx="2" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />

                            {/* Crisp Silkscreen Pin Badges on Connector */}
                            <rect x="-6" y="-22" width="44" height="7.5" rx="1.5" fill="rgba(15, 23, 42, 0.9)" stroke="#334155" strokeWidth="0.8" />
                            <text x="0" y="-16.5" fill="#f8fafc" fontSize="5" fontWeight="900" textAnchor="middle" fontFamily="monospace">GND</text>
                            <text x="16" y="-16.5" fill={isPowered ? "#fca5a5" : "#f8fafc"} fontSize="5" fontWeight="900" textAnchor="middle" fontFamily="monospace">5V</text>
                            <text x="32" y="-16.5" fill="#f8fafc" fontSize="5" fontWeight="900" textAnchor="middle" fontFamily="monospace">PWM</text>

                            {/* 3 Gold Header Terminal Pins extending to (0, 0), (16, 0), (32, 0) */}
                            <rect x="-2.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="13.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="29.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                        </svg>

                        {/* 3 Header Pins with Interactive Hover Tooltips */}
                        {[
                            { name: "GND", x: 0, label: "GND (Brown Wire • Ground)", color: "#78350f" },
                            { name: "5V", x: 16, label: "5V (Red Wire • Power +5V)", color: "#dc2626" },
                            { name: "PWM", x: 32, label: "PWM (Orange Wire • Signal)", color: "#f97316" }
                        ].map((pin) => (
                            <React.Fragment key={pin.name}>
                                <span
                                    className={`terminal-pin pin-servo-${pin.name.toLowerCase()} ${hoveredTerminal === `servo_${pin.name}` ? "targeted" : ""}`}
                                    style={{ left: pin.x, top: 0 }}
                                    onMouseEnter={() => setHoveredTerminal(`servo_${pin.name}`)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, `servo_${pin.name}`, pin.x, 0)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, pin.x, 0)}
                                    onClick={(e) => handleTerminalPress(e, `servo_${pin.name}`, pin.x, 0)}
                                    onDoubleClick={(e) => handleTerminalAction(e, pin.x, 0)}
                                />
                                {hoveredTerminal === `servo_${pin.name}` && (
                                    <div className="terminal-hover-tooltip" style={{ left: pin.x, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                        {pin.label}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* TINKERCAD DIP-14 LOGIC GATES (74HC08 AND, 74HC00 NAND, 74HC32 OR, 74HC04 NOT, 74HC02 NOR, 74HC86 XOR, 74HC132) */}
            {(type?.startsWith("ic-74hc") || type?.includes("l293")) && (() => {
                const icCode = (modelNumber || propIcCode || component?.modelNumber || component?.icCode || type?.replace("ic-", "") || "74HC08").toUpperCase();
                const icTitles = {
                    "74HC08": "Quad 2-Input AND Gate",
                    "74HC00": "Quad 2-Input NAND Gate",
                    "74HC32": "Quad 2-Input OR Gate",
                    "74HC04": "Hex Inverter (NOT)",
                    "74HC02": "Quad 2-Input NOR Gate",
                    "74HC86": "Quad 2-Input XOR Gate",
                    "74HC132": "Quad 2-Input NAND Schmitt",
                    "L293D": "Dual H-Bridge Motor Driver",
                    "555": "Precision Timer (NE555)"
                };
                const icSubtitles = {
                    "74HC08": "QUAD 2-IN AND",
                    "74HC00": "QUAD 2-IN NAND",
                    "74HC32": "QUAD 2-IN OR",
                    "74HC04": "HEX INVERTER",
                    "74HC02": "QUAD 2-IN NOR",
                    "74HC86": "QUAD 2-IN XOR",
                    "74HC132": "QUAD NAND SCHMITT",
                    "L293D": "MOTOR DRIVER",
                    "555": "PRECISION TIMER"
                };
                const partTitle = icTitles[icCode] || `${icCode} Logic Gate`;
                const subtitle = icSubtitles[icCode] || "LOGIC GATE";

                // 14 or 16 Pins strictly snapped across breadboard center trough (Row e at Y=0, Row f at Y=32):
                // Top row at Y=0 (Plugs into breadboard Row e)
                // Bottom row at Y=32 (Plugs into breadboard Row f)
                const is16Pin = icCode.includes("L293") || type?.includes("l293");

                let topPins = [];
                let bottomPins = [];

                if (is16Pin) {
                    // Standard L293D DIP-16 Pinout
                    // Top Row: 16 down to 9 (Left to Right at Y=0)
                    topPins = [
                        { num: 16, name: "VCC1", x: 0, is5V: true, desc: "Logic Supply +5V (Vcc 1)" },
                        { num: 15, name: "4A", x: 16, desc: "Input 4 (4A)" },
                        { num: 14, name: "4Y", x: 32, isOut: true, desc: "Output 4 (4Y)" },
                        { num: 13, name: "GND", x: 48, isGnd: true, desc: "Ground (Heat Sink)" },
                        { num: 12, name: "GND", x: 64, isGnd: true, desc: "Ground (Heat Sink)" },
                        { num: 11, name: "3Y", x: 80, isOut: true, desc: "Output 3 (3Y)" },
                        { num: 10, name: "3A", x: 96, desc: "Input 3 (3A)" },
                        { num: 9, name: "3,4EN", x: 112, desc: "Enable 3,4" }
                    ];
                    // Bottom Row: 1 to 8 (Left to Right at Y=32)
                    bottomPins = [
                        { num: 1, name: "1,2EN", x: 0, desc: "Enable 1,2" },
                        { num: 2, name: "1A", x: 16, desc: "Input 1 (1A)" },
                        { num: 3, name: "1Y", x: 32, isOut: true, desc: "Output 1 (1Y)" },
                        { num: 4, name: "GND", x: 48, isGnd: true, desc: "Ground (Heat Sink)" },
                        { num: 5, name: "GND", x: 64, isGnd: true, desc: "Ground (Heat Sink)" },
                        { num: 6, name: "2Y", x: 80, isOut: true, desc: "Output 2 (2Y)" },
                        { num: 7, name: "2A", x: 96, desc: "Input 2 (2A)" },
                        { num: 8, name: "VCC2", x: 112, is5V: true, desc: "Motor Supply (Vcc 2, 4.5V - 36V)" }
                    ];
                } else if (icCode.includes("74HC04")) {
                    topPins = [
                        { num: 14, name: "VCC", x: 0, is5V: true, desc: "Power +5V" },
                        { num: 13, name: "6A", x: 16, desc: "Input 6A" },
                        { num: 12, name: "6Y", x: 32, isOut: true, desc: "Output 6Y" },
                        { num: 11, name: "5A", x: 48, desc: "Input 5A" },
                        { num: 10, name: "5Y", x: 64, isOut: true, desc: "Output 5Y" },
                        { num: 9, name: "4A", x: 80, desc: "Input 4A" },
                        { num: 8, name: "4Y", x: 96, isOut: true, desc: "Output 4Y" }
                    ];
                    bottomPins = [
                        { num: 1, name: "1A", x: 0, desc: "Input 1A" },
                        { num: 2, name: "1Y", x: 16, isOut: true, desc: "Output 1Y" },
                        { num: 3, name: "2A", x: 32, desc: "Input 2A" },
                        { num: 4, name: "2Y", x: 48, isOut: true, desc: "Output 2Y" },
                        { num: 5, name: "3A", x: 64, desc: "Input 3A" },
                        { num: 6, name: "3Y", x: 80, isOut: true, desc: "Output 3Y" },
                        { num: 7, name: "GND", x: 96, isGnd: true, desc: "Ground 0V" }
                    ];
                } else if (icCode.includes("74HC02")) {
                    topPins = [
                        { num: 14, name: "VCC", x: 0, is5V: true, desc: "Power +5V" },
                        { num: 13, name: "4Y", x: 16, isOut: true, desc: "Output 4Y" },
                        { num: 12, name: "4B", x: 32, desc: "Input 4B" },
                        { num: 11, name: "4A", x: 48, desc: "Input 4A" },
                        { num: 10, name: "3Y", x: 64, isOut: true, desc: "Output 3Y" },
                        { num: 9, name: "3B", x: 80, desc: "Input 3B" },
                        { num: 8, name: "3A", x: 96, desc: "Input 3A" }
                    ];
                    bottomPins = [
                        { num: 1, name: "1Y", x: 0, isOut: true, desc: "Output 1Y" },
                        { num: 2, name: "1A", x: 16, desc: "Input 1A" },
                        { num: 3, name: "1B", x: 32, desc: "Input 1B" },
                        { num: 4, name: "2Y", x: 48, isOut: true, desc: "Output 2Y" },
                        { num: 5, name: "2A", x: 64, desc: "Input 2A" },
                        { num: 6, name: "2B", x: 80, desc: "Input 2B" },
                        { num: 7, name: "GND", x: 96, isGnd: true, desc: "Ground 0V" }
                    ];
                } else {
                    // Default Quad 2-input DIP-14 (74HC08 AND, 74HC00 NAND, 74HC32 OR, 74HC86 XOR, 74HC132)
                    topPins = [
                        { num: 14, name: "VCC", x: 0, is5V: true, desc: "Power +5V" },
                        { num: 13, name: "4B", x: 16, desc: "Input 4B" },
                        { num: 12, name: "4A", x: 32, desc: "Input 4A" },
                        { num: 11, name: "4Y", x: 48, isOut: true, desc: "Output 4Y" },
                        { num: 10, name: "3B", x: 64, desc: "Input 3B" },
                        { num: 9, name: "3A", x: 80, desc: "Input 3A" },
                        { num: 8, name: "3Y", x: 96, isOut: true, desc: "Output 3Y" }
                    ];
                    bottomPins = [
                        { num: 1, name: "1A", x: 0, desc: "Input 1A" },
                        { num: 2, name: "1B", x: 16, desc: "Input 1B" },
                        { num: 3, name: "1Y", x: 32, isOut: true, desc: "Output 1Y" },
                        { num: 4, name: "2A", x: 48, desc: "Input 2A" },
                        { num: 5, name: "2B", x: 64, desc: "Input 2B" },
                        { num: 6, name: "2Y", x: 80, isOut: true, desc: "Output 2Y" },
                        { num: 7, name: "GND", x: 96, isGnd: true, desc: "Ground 0V" }
                    ];
                }
                const isPowered = Boolean(isSimulating && simState?.isPowered);

                const leadXPositions = is16Pin ? [0, 16, 32, 48, 64, 80, 96, 112] : [0, 16, 32, 48, 64, 80, 96];
                const pkgBodyWidth = is16Pin ? 128 : 112;
                const pkgBevelWidth = is16Pin ? 126.4 : 110.4;
                const svgViewBox = is16Pin ? "-14 -6 140 44" : "-14 -6 124 44";
                const svgWidth = is16Pin ? 140 : 124;
                const textCenterX = is16Pin ? 56 : 48;
                const powerLedX = is16Pin ? 114 : 98;

                return (
                    <div className={`dip14-ic-container ${is16Pin ? "is-dip16" : ""} ${isPowered ? "is-powered" : ""}`} style={{ width: is16Pin ? 112 : 96, height: 32 }}>
                        {/* High-Fidelity SVG DIP Package with Metallic Lead Legs & Laser Silkscreen */}
                        <svg
                            className="dip-leads-svg"
                            viewBox={svgViewBox}
                            width={svgWidth}
                            height="44"
                            style={{ position: "absolute", top: -6, left: -14, pointerEvents: "none", zIndex: 1 }}
                        >
                            <defs>
                                <linearGradient id={`dip-lead-metal-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#94a3b8" />
                                    <stop offset="25%" stopColor="#f8fafc" />
                                    <stop offset="60%" stopColor="#cbd5e1" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>
                                <linearGradient id={`dip-body-grad-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#27272a" />
                                    <stop offset="12%" stopColor="#18181b" />
                                    <stop offset="88%" stopColor="#121214" />
                                    <stop offset="100%" stopColor="#09090b" />
                                </linearGradient>
                                <linearGradient id={`dip-body-bevel-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="rgba(255, 255, 255, 0.22)" />
                                    <stop offset="100%" stopColor="rgba(0, 0, 0, 0.45)" />
                                </linearGradient>
                            </defs>

                            {/* Metallic Lead Frame Legs (Plugging into Row e at Y=0 and Row f at Y=32) */}
                            {leadXPositions.map(px => (
                                <g key={`leads-${px}`}>
                                    {/* Top Pin Leg (Row e, Y=0) */}
                                    <rect x={px - 2.6} y="4.5" width="5.2" height="2.2" rx="0.5" fill={`url(#dip-lead-metal-${id})`} stroke="#475569" strokeWidth="0.5" />
                                    <rect x={px - 1.4} y="0" width="2.8" height="5.5" rx="0.4" fill={`url(#dip-lead-metal-${id})`} stroke="#475569" strokeWidth="0.5" />
                                    <circle cx={px} cy="0" r="2.0" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
                                    <circle cx={px} cy="0" r="0.9" fill="#0f172a" />

                                    {/* Bottom Pin Leg (Row f, Y=32) */}
                                    <rect x={px - 2.6} y="25.3" width="5.2" height="2.2" rx="0.5" fill={`url(#dip-lead-metal-${id})`} stroke="#475569" strokeWidth="0.5" />
                                    <rect x={px - 1.4} y="26.5" width="2.8" height="5.5" rx="0.4" fill={`url(#dip-lead-metal-${id})`} stroke="#475569" strokeWidth="0.5" />
                                    <circle cx={px} cy="32" r="2.0" fill="#cbd5e1" stroke="#334155" strokeWidth="0.6" />
                                    <circle cx={px} cy="32" r="0.9" fill="#0f172a" />
                                </g>
                            ))}

                            {/* Molded Plastic DIP Package Body */}
                            <rect
                                x="-8"
                                y="5.5"
                                width={pkgBodyWidth}
                                height="21"
                                rx="2.5"
                                fill={`url(#dip-body-grad-${id})`}
                                stroke="#27272a"
                                strokeWidth="1"
                                filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))"
                            />
                            {/* Inner Bevel Border */}
                            <rect
                                x="-7.2"
                                y="6.3"
                                width={pkgBevelWidth}
                                height="19.4"
                                rx="2"
                                fill="none"
                                stroke={`url(#dip-body-bevel-${id})`}
                                strokeWidth="0.7"
                            />

                            {/* Orientation Notch at Left Edge */}
                            <path d="M -8,12.5 A 3.5,3.5 0 0,1 -8,19.5" fill="#09090b" stroke="#3f3f46" strokeWidth="0.8" />

                            {/* Pin 1 Polarity Indicator Dot */}
                            <circle cx="-2" cy="22.5" r="1.5" fill="#09090b" stroke="#3f3f46" strokeWidth="0.5" />

                            {/* Laser Silkscreen Typography (3 Clean Rows) */}
                            <text x={textCenterX} y="11.2" fill="#71717a" fontSize="3.8" fontWeight="800" fontFamily="sans-serif" textAnchor="middle" letterSpacing="0.12em">TWINLAB</text>
                            <text x={textCenterX} y="17.8" fill="#f8fafc" fontSize="7.2" fontWeight="900" fontFamily="'JetBrains Mono', 'Courier New', monospace" textAnchor="middle" letterSpacing="0.08em">{icCode}</text>
                            <text x={textCenterX} y="23.2" fill="#a1a1aa" fontSize="3.6" fontWeight="600" fontFamily="sans-serif" textAnchor="middle" letterSpacing="0.04em">{subtitle}</text>

                            {/* Subtle Pin Numbers along the Body Edges */}
                            {topPins.map(p => (
                                <text key={`lbl-${p.num}`} x={p.x} y="4.2" fill="#64748b" fontSize="3.0" fontWeight="700" fontFamily="monospace" textAnchor="middle">{p.num}</text>
                            ))}
                            {bottomPins.map(p => (
                                <text key={`lbl-${p.num}`} x={p.x} y="29.8" fill="#64748b" fontSize="3.0" fontWeight="700" fontFamily="monospace" textAnchor="middle">{p.num}</text>
                            ))}

                            {/* Active Silicon Power Indicator LED */}
                            {isPowered && (
                                <circle cx={powerLedX} cy="16" r="1.4" fill="#22c55e" filter="drop-shadow(0 0 2.5px #22c55e)" />
                            )}
                        </svg>

                        {/* Transparent Body Overlay for Project Accent Selection */}
                        <div className={`dip14-chip-body ${isPowered ? "active-silicon" : ""}`} style={{ width: pkgBodyWidth }}></div>

                        {/* Top Pins (14 down to 8 at Y=0) with Interactive Tooltips */}
                        {topPins.map((p) => (
                            <React.Fragment key={`top-${p.num}`}>
                                <span
                                    className={`terminal-pin pin-ic-top ${hoveredTerminal === `ic_${p.num}` ? "targeted" : ""}`}
                                    style={{ left: p.x, top: 0, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(`ic_${p.num}`)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, `ic_${p.num}`, p.x, 0)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, 0)}
                                    onClick={(e) => handleTerminalPress(e, `ic_${p.num}`, p.x, 0)}
                                    onDoubleClick={(e) => handleTerminalAction(e, p.x, 0)}
                                >
                                    {isPowered && p.isOut && (
                                        <span 
                                            className={`ic-logic-status-dot ${simState?.outputs?.[p.num] ? "is-high" : "is-low"}`}
                                            style={{
                                                position: "absolute",
                                                top: "50%",
                                                left: "50%",
                                                transform: "translate(-50%, -50%)",
                                                width: 5,
                                                height: 5,
                                                borderRadius: "50%",
                                                pointerEvents: "none",
                                                backgroundColor: simState?.outputs?.[p.num] ? "#22c55e" : "#475569",
                                                boxShadow: simState?.outputs?.[p.num] ? "0 0 7px #22c55e" : "none"
                                            }}
                                        />
                                    )}
                                    {isPowered && !p.isOut && !p.is5V && !p.isGnd && simState?.inputs?.[p.num] !== undefined && (
                                        <span 
                                            className="ic-input-status-dot"
                                            style={{
                                                position: "absolute",
                                                top: "50%",
                                                left: "50%",
                                                transform: "translate(-50%, -50%)",
                                                width: 4,
                                                height: 4,
                                                borderRadius: "50%",
                                                pointerEvents: "none",
                                                backgroundColor: simState?.inputs?.[p.num] ? "#00f0ff" : "#334155",
                                                boxShadow: simState?.inputs?.[p.num] ? "0 0 5px #00f0ff" : "none"
                                            }}
                                        />
                                    )}
                                </span>
                                {hoveredTerminal === `ic_${p.num}` && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        Pin {p.num}: {p.name} ({p.desc}){
                                            isPowered ? (
                                                p.isOut ? ` — OUT: ${simState?.outputs?.[p.num] ? "HIGH (5V)" : "LOW (0V)"}` :
                                                (!p.is5V && !p.isGnd && simState?.inputs?.[p.num] !== undefined) ? ` — IN: ${simState?.inputs?.[p.num] ? "HIGH (1)" : "LOW (0)"}` :
                                                p.is5V ? " — VCC (+5V)" : p.isGnd ? " — GND (0V)" : ""
                                            ) : ""
                                        }
                                    </div>
                                )}
                            </React.Fragment>
                        ))}

                        {/* Bottom Pins (1 to 7 at Y=32) with Interactive Tooltips */}
                        {bottomPins.map((p) => (
                            <React.Fragment key={`bot-${p.num}`}>
                                <span
                                    className={`terminal-pin pin-ic-bot ${hoveredTerminal === `ic_${p.num}` ? "targeted" : ""}`}
                                    style={{ left: p.x, top: 32, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(`ic_${p.num}`)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, `ic_${p.num}`, p.x, 32)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, 32)}
                                    onClick={(e) => handleTerminalPress(e, `ic_${p.num}`, p.x, 32)}
                                    onDoubleClick={(e) => handleTerminalAction(e, p.x, 32)}
                                >
                                    {isPowered && p.isOut && (
                                        <span 
                                            className={`ic-logic-status-dot ${simState?.outputs?.[p.num] ? "is-high" : "is-low"}`}
                                            style={{
                                                position: "absolute",
                                                top: "50%",
                                                left: "50%",
                                                transform: "translate(-50%, -50%)",
                                                width: 5,
                                                height: 5,
                                                borderRadius: "50%",
                                                pointerEvents: "none",
                                                backgroundColor: simState?.outputs?.[p.num] ? "#22c55e" : "#475569",
                                                boxShadow: simState?.outputs?.[p.num] ? "0 0 7px #22c55e" : "none"
                                            }}
                                        />
                                    )}
                                    {isPowered && !p.isOut && !p.is5V && !p.isGnd && simState?.inputs?.[p.num] !== undefined && (
                                        <span 
                                            className="ic-input-status-dot"
                                            style={{
                                                position: "absolute",
                                                top: "50%",
                                                left: "50%",
                                                transform: "translate(-50%, -50%)",
                                                width: 4,
                                                height: 4,
                                                borderRadius: "50%",
                                                pointerEvents: "none",
                                                backgroundColor: simState?.inputs?.[p.num] ? "#00f0ff" : "#334155",
                                                boxShadow: simState?.inputs?.[p.num] ? "0 0 5px #00f0ff" : "none"
                                            }}
                                        />
                                    )}
                                </span>
                                {hoveredTerminal === `ic_${p.num}` && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: 32, transform: `translate(-50%, 0) translateY(10px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        Pin {p.num}: {p.name} ({p.desc}){
                                            isPowered ? (
                                                p.isOut ? ` — OUT: ${simState?.outputs?.[p.num] ? "HIGH (5V)" : "LOW (0V)"}` :
                                                (!p.is5V && !p.isGnd && simState?.inputs?.[p.num] !== undefined) ? ` — IN: ${simState?.inputs?.[p.num] ? "HIGH (1)" : "LOW (0)"}` :
                                                p.is5V ? " — VCC (+5V)" : p.isGnd ? " — GND (0V)" : ""
                                            ) : ""
                                        }
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* HC-SR04 ULTRASONIC DISTANCE SENSOR (HUGE REALISTIC FULL-SCALE SVG): Pins VCC (0, 0), Trig (16, 0), Echo (32, 0), GND (48, 0) */}
            {type === "sensor-ultrasonic" && (() => {
                const coneRangeCm = component?.rangeCm ?? component?.maxRangeCm ?? rangeCm ?? maxRangeCm ?? (component?.distanceCm && component.distanceCm >= 10 ? component.distanceCm : 200);
                const isPowered = Boolean(isSimulating && simState?.isPowered);
                const isPinging = Boolean(isPowered && (simState?.isPinging ?? true));

                const maxHalfAngleRad = (22 * Math.PI) / 180; // ±22 degrees beam cone
                // Distance provided in component bar decides the cone length/range ONLY:
                const maxRangeR = Math.max(50, 32 + Math.min(400, coneRangeCm) * 1.15);

                // Fixed cone boundaries extending outward from apex (24, -56)
                const innerR = 30;
                const inXL = 24 + innerR * Math.sin(-maxHalfAngleRad);
                const inYL = -56 - innerR * Math.cos(-maxHalfAngleRad);
                const inXR = 24 + innerR * Math.sin(maxHalfAngleRad);
                const inYR = -56 - innerR * Math.cos(maxHalfAngleRad);

                const outXL = 24 + maxRangeR * Math.sin(-maxHalfAngleRad);
                const outYL = -56 - maxRangeR * Math.cos(-maxHalfAngleRad);
                const outXR = 24 + maxRangeR * Math.sin(maxHalfAngleRad);
                const outYR = -56 - maxRangeR * Math.cos(maxHalfAngleRad);

                // Ball position can be anywhere (freely draggable inside or outside the cone, does not alter range)
                const ballX = localBallPos?.x ?? (targetBallX != null ? targetBallX : (component?.targetBallX != null ? component.targetBallX : 24));
                const ballY = localBallPos?.y ?? (targetBallY != null ? targetBallY : (component?.targetBallY != null ? component.targetBallY : (-56 - Math.min(maxRangeR - 20, 120))));

                const ballDx = ballX - 24;
                const ballDy = -56 - ballY;
                const ballDistPx = Math.hypot(ballDx, ballDy);
                const ballPhi = Math.atan2(ballDx, ballDy);
                const isBallInRange = ballDy > 0 && Math.abs(ballPhi) <= maxHalfAngleRad && ballDistPx <= maxRangeR;
                const ballMeasuredDist = Math.max(2, Math.round(Math.max(0, ballDistPx - 32) / 1.15));

                return (
                    <div className={`ultrasonic-container ${isPinging ? "is-pinging" : ""} ${isPowered ? "is-powered" : "is-unpowered"}`}>
                        <svg className="ultrasonic-realistic-svg" viewBox="-100 -115 248 120" width="248" height="120" style={{ position: "absolute", left: -100, top: -115, pointerEvents: "auto", cursor: "move" }}>
                            {/* Hitbox strictly matching PCB dimensions to prevent intercepting clicks on the cone/ball */}
                            <rect x="-86" y="-104" width="220" height="96" rx="8" fill="transparent" pointerEvents="all" cursor="pointer" />
                            <defs>
                                <radialGradient id={`sonar-transducer-grad-${id}`} cx="40%" cy="35%" r="65%">
                                    <stop offset="0%" stopColor="#f8fafc" />
                                    <stop offset="35%" stopColor="#e2e8f0" />
                                    <stop offset="70%" stopColor="#94a3b8" />
                                    <stop offset="100%" stopColor="#475569" />
                                </radialGradient>
                                <radialGradient id={`sonar-cone-grad-${id}`} cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor="#09090b" />
                                    <stop offset="70%" stopColor="#18181b" />
                                    <stop offset="100%" stopColor="#27272a" />
                                </radialGradient>
                            </defs>

                            {/* Blue FR-4 PCB: Width 220px, Height 96px from Y=-104 to Y=-8, X=-86 to X=134 */}
                            <rect x="-86" y="-104" width="220" height="96" rx="8" fill="#0284c7" stroke="#0369a1" strokeWidth="2.5" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />

                            {/* 4 Corner Gold-Plated Mounting Holes with Annular Copper Rings */}
                            <circle cx="-76" cy="-94" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="-76" cy="-94" r="1.8" fill="#0f172a" />
                            <circle cx="124" cy="-94" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="124" cy="-94" r="1.8" fill="#0f172a" />
                            <circle cx="-76" cy="-18" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="-76" cy="-18" r="1.8" fill="#0f172a" />
                            <circle cx="124" cy="-18" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="124" cy="-18" r="1.8" fill="#0f172a" />

                            {/* Power Status LED */}
                            <circle cx="-72" cy="-70" r="3" fill={isPowered ? "#22c55e" : "#1e293b"} filter={isPowered ? "drop-shadow(0 0 6px #22c55e)" : "none"} />
                            <text x="-72" y="-76" fill={isPowered ? "#bbf7d0" : "#cbd5e1"} fontSize="5" fontWeight="900" textAnchor="middle" fontFamily="monospace">PWR</text>

                            {/* 16MHz Metal Quartz Crystal in Center */}
                            <rect x="17.5" y="-70" width="13" height="26" rx="3.5" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.2" />
                            <text x="24" y="-53" fill="#475569" fontSize="5" fontWeight="900" textAnchor="middle">16.0</text>

                            {/* Dual HUGE Aluminum Ultrasonic Transducers (Diameter 64px, radius 32px each) */}
                            {/* T (Transmitter) on Left: Center (-36, -56) */}
                            <circle cx="-36" cy="-56" r="32" fill={`url(#sonar-transducer-grad-${id})`} stroke="#475569" strokeWidth="2.8" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                            <circle cx="-36" cy="-56" r="29" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
                            <circle cx="-36" cy="-56" r="23" fill={`url(#sonar-cone-grad-${id})`} />
                            <circle cx="-36" cy="-56" r="14" fill="#334155" opacity="0.4" />
                            {/* Protective Metallic Speaker Mesh Hatch */}
                            <line x1="-50" y1="-56" x2="-22" y2="-56" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                            <line x1="-36" y1="-70" x2="-36" y2="-42" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                            <text x="-36" y="-50" fill="#f8fafc" fontSize="18" fontWeight="900" textAnchor="middle" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))">T</text>

                            {/* R (Receiver) on Right: Center (84, -56) */}
                            <circle cx="84" cy="-56" r="32" fill={`url(#sonar-transducer-grad-${id})`} stroke="#475569" strokeWidth="2.8" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />
                            <circle cx="84" cy="-56" r="29" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1.2" />
                            <circle cx="84" cy="-56" r="23" fill={`url(#sonar-cone-grad-${id})`} />
                            <circle cx="84" cy="-56" r="14" fill="#334155" opacity="0.4" />
                            {/* Protective Metallic Speaker Mesh Hatch */}
                            <line x1="70" y1="-56" x2="98" y2="-56" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                            <line x1="84" y1="-70" x2="84" y2="-42" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                            <text x="84" y="-50" fill="#f8fafc" fontSize="18" fontWeight="900" textAnchor="middle" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))">R</text>

                            {/* Silkscreen Brand & Spec Labels */}
                            <text x="24" y="-88" fill="#ffffff" fontSize="9.5" fontWeight="900" textAnchor="middle" letterSpacing="0.05em">HC-SR04</text>
                            <text x="24" y="-76" fill="#e0f2fe" fontSize="5.5" fontWeight="800" textAnchor="middle">TWINLAB X • ULTRASONIC</text>
                            <text x="24" y="-30" fill={isPowered ? (isBallInRange ? "#67e8f9" : "#fbbf24") : "#e2e8f0"} fontSize={isPowered ? "8" : "7"} fontWeight="900" textAnchor="middle">
                                {isPowered ? `${ballMeasuredDist} cm${!isBallInRange ? " (Out)" : ""}` : `${coneRangeCm} cm Max`}
                            </text>

                            {/* Black DuPont Connector Block at Y=-14 to Y=-4 */}
                            <rect x="-6" y="-14" width="60" height="10" rx="2" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />

                            {/* Pin Labels directly above the 4 pins without colliding with TWINLAB X */}
                            <text x="0" y="-17" fill={isPowered ? "#4ade80" : "#ffffff"} fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">VCC</text>
                            <text x="16" y="-17" fill="#ffffff" fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">TRIG</text>
                            <text x="32" y="-17" fill="#ffffff" fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">ECHO</text>
                            <text x="48" y="-17" fill="#ffffff" fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">GND</text>

                            {/* 4 Gold Header Pins extending from Y=-6 to Y=0 */}
                            <rect x="-2.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="13.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="29.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="45.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                        </svg>

                        {/* 2. TINKERCAD-STYLE TRANSLUCENT MINT CONE & FREELY DRAGGABLE TARGET OBSTACLE BALL (Rendered ON TOP with zIndex 90) */}
                        {isSimulating && isSelected && (
                            <svg
                                ref={coneSvgRef}
                                className="ultrasonic-cone-svg"
                                viewBox="-220 -500 488 510"
                                width="488"
                                height="510"
                                style={{
                                    position: "absolute",
                                    left: -220,
                                    top: -500,
                                    pointerEvents: "none",
                                    overflow: "visible",
                                    zIndex: 90
                                }}
                            >
                                <defs>
                                    <filter id={`ball-shadow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
                                        <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.4" />
                                    </filter>
                                </defs>

                                {/* Translucent cone sector - Highlights vibrant glowing cyan when obstacle is in range */}
                                <path
                                    d={`M ${inXL.toFixed(1)} ${inYL.toFixed(1)} L ${outXL.toFixed(1)} ${outYL.toFixed(1)} A ${maxRangeR} ${maxRangeR} 0 0 1 ${outXR.toFixed(1)} ${outYR.toFixed(1)} L ${inXR.toFixed(1)} ${inYR.toFixed(1)} A ${innerR} ${innerR} 0 0 0 ${inXL.toFixed(1)} ${inYL.toFixed(1)} Z`}
                                    fill={isBallInRange ? "rgba(56, 189, 248, 0.32)" : "rgba(224, 245, 233, 0.45)"}
                                    stroke={isBallInRange ? "#38bdf8" : "rgba(167, 243, 208, 0.5)"}
                                    strokeWidth={isBallInRange ? "2.5" : "1.2"}
                                    filter={isBallInRange ? "drop-shadow(0 0 16px rgba(56, 189, 248, 0.8))" : "none"}
                                    style={{ pointerEvents: "all", cursor: "crosshair", transition: "fill 0.2s ease, stroke 0.2s ease" }}
                                    onMouseDown={handleBallDragStart}
                                    onPointerDown={handleBallDragStart}
                                />

                                {/* Sound Wave Animation radiating from Transmitter along the beam */}
                                {isPinging && (
                                    <g className="ultrasonic-sound-waves" style={{ pointerEvents: "none" }}>
                                        {[45, 80, 115].map((arcR, i) => {
                                            const startAngle = (-maxHalfAngleRad * 0.9);
                                            const endAngle = (maxHalfAngleRad * 0.9);
                                            const x1 = 24 + arcR * Math.sin(startAngle);
                                            const y1 = -56 - arcR * Math.cos(startAngle);
                                            const x2 = 24 + arcR * Math.sin(endAngle);
                                            const y2 = -56 - arcR * Math.cos(endAngle);
                                            return (
                                                <path
                                                    key={i}
                                                    d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${arcR} ${arcR} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                                                    fill="none"
                                                    stroke="#0284c7"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    opacity={0.65 - i * 0.16}
                                                    className="sonar-cone-arc"
                                                />
                                            );
                                        })}
                                    </g>
                                )}

                                {/* Dashed projection guide line from sensor center (24, -56) to target obstacle ball */}
                                <line
                                    x1="24"
                                    y1="-56"
                                    x2={ballX.toFixed(1)}
                                    y2={ballY.toFixed(1)}
                                    stroke={isBallInRange ? "#38bdf8" : "#94a3b8"}
                                    strokeWidth={isBallInRange ? "2" : "1.6"}
                                    strokeDasharray={isBallInRange ? "3 3" : "4 4"}
                                    style={{ pointerEvents: "none" }}
                                />

                                {/* Acoustic Echo Return Line when active ping */}
                                {isPinging && isBallInRange && (
                                    <line
                                        x1={ballX.toFixed(1)}
                                        y1={ballY.toFixed(1)}
                                        x2="84"
                                        y2="-56"
                                        stroke="#14b8a6"
                                        strokeWidth="1.5"
                                        strokeDasharray="3 3"
                                        className="ultrasonic-echo-pulse"
                                        style={{ pointerEvents: "none" }}
                                    />
                                )}

                                {/* Premium Glassmorphic HUD Distance Badge positioned cleanly above transducers (clear of T & R) */}
                                <g style={{ pointerEvents: "none" }}>
                                    {/* Sleek Dark Capsule Badge with Glow */}
                                    <rect
                                        x="-44"
                                        y="-144"
                                        width="136"
                                        height="26"
                                        rx="6"
                                        fill="rgba(15, 23, 42, 0.92)"
                                        stroke={isBallInRange ? "#38bdf8" : "rgba(100, 116, 139, 0.5)"}
                                        strokeWidth={isBallInRange ? "1.8" : "1"}
                                        filter={isBallInRange ? "drop-shadow(0 0 12px rgba(56, 189, 248, 0.55)) drop-shadow(0 2px 5px rgba(0,0,0,0.16))" : "drop-shadow(0 2px 5px rgba(0,0,0,0.16))"}
                                    />
                                    {/* Status Indicator LED Dot */}
                                    <circle
                                        cx="-32"
                                        cy="-131"
                                        r="3.5"
                                        fill={isBallInRange ? "#22c55e" : "#ef4444"}
                                        filter={isBallInRange ? "drop-shadow(0 0 6px #22c55e)" : "drop-shadow(0 0 4px #ef4444)"}
                                    />
                                    {/* Crisp Dual Imperial/Metric Readout */}
                                    <text
                                        x="28"
                                        y="-127"
                                        textAnchor="middle"
                                        fontFamily="monospace, sans-serif"
                                    >
                                        {isBallInRange ? (
                                            <>
                                                <tspan fill="#38bdf8" fontWeight="800" fontSize="10.5">{(ballMeasuredDist / 2.54).toFixed(1)} in</tspan>
                                                <tspan fill="#64748b" fontSize="9.5"> / </tspan>
                                                <tspan fill="#ffffff" fontWeight="800" fontSize="10.5">{ballMeasuredDist} cm</tspan>
                                            </>
                                        ) : (
                                            <>
                                                <tspan fill="#f43f5e" fontWeight="800" fontSize="10.5">{(ballMeasuredDist / 2.54).toFixed(1)} in</tspan>
                                                <tspan fill="#64748b" fontSize="9.5"> / </tspan>
                                                <tspan fill="#f43f5e" fontWeight="800" fontSize="10.5">{ballMeasuredDist} cm</tspan>
                                                <tspan fill="#fda4af" fontSize="8.5" fontWeight="600"> (Out)</tspan>
                                            </>
                                        )}
                                    </text>
                                </g>

                                {/* 2. CLEAN SIMPLE TEAL BALL DRAGGABLE ANYWHERE (INSIDE OR OUTSIDE RANGE) */}
                                <g
                                    className="ultrasonic-ball-interactive-group"
                                    style={{ pointerEvents: "all", cursor: "move" }}
                                    onMouseDown={handleBallDragStart}
                                    onPointerDown={handleBallDragStart}
                                >
                                    {/* Generous Invisible Hitbox for Ultra-Reliable Dragging */}
                                    <circle cx={ballX.toFixed(1)} cy={ballY.toFixed(1)} r="32" fill="transparent" pointerEvents="all" />

                                    {/* Highlight halo when in range */}
                                    {isBallInRange && (
                                        <circle
                                            cx={ballX.toFixed(1)}
                                            cy={ballY.toFixed(1)}
                                            r="19"
                                            fill="none"
                                            stroke="#38bdf8"
                                            strokeWidth="2"
                                            opacity="0.9"
                                            filter="drop-shadow(0 0 8px #38bdf8)"
                                        />
                                    )}

                                    {/* Simple Teal Ball with White Border */}
                                    <circle
                                        cx={ballX.toFixed(1)}
                                        cy={ballY.toFixed(1)}
                                        r="13"
                                        fill="#00838f"
                                        stroke="#ffffff"
                                        strokeWidth="2.2"
                                        filter={`url(#ball-shadow-${id})`}
                                    />

                                    {/* Specular Highlight Dot */}
                                    <circle
                                        cx={(ballX - 4).toFixed(1)}
                                        cy={(ballY - 4).toFixed(1)}
                                        r="3.2"
                                        fill="#ffffff"
                                        opacity="0.85"
                                    />
                                </g>
                            </svg>
                        )}

                        {/* Dual Ultrasonic Sonar Waves on BOTH T (Transmitter) and R (Receiver) */}
                        {isPinging && (
                            <>
                                {/* Transmitter (T) Acoustic Sonar Pulses */}
                                <div className="sonar-ping-emitter emitter-transmitter" style={{ left: -36, top: -56 }}>
                                    <div className="sonar-wave wave-1"></div>
                                    <div className="sonar-wave wave-2"></div>
                                    <div className="sonar-wave wave-3"></div>
                                </div>

                                {/* Receiver (R) Echo Reflection Pulses */}
                                <div className="sonar-ping-emitter emitter-receiver" style={{ left: 84, top: -56 }}>
                                    <div className="sonar-wave wave-1 echo-wave"></div>
                                    <div className="sonar-wave wave-2 echo-wave"></div>
                                    <div className="sonar-wave wave-3 echo-wave"></div>
                                </div>
                            </>
                        )}

                        {/* 4 Header Pins at Y=0 snapped to 16px breadboard grid with Interactive Hover Tooltips */}
                        {[
                            { name: "VCC", x: 0, label: "VCC (Power +5V)" },
                            { name: "Trig", x: 16, label: "TRIG (Trigger Pulse)" },
                            { name: "Echo", x: 32, label: "ECHO (Echo Receive)" },
                            { name: "GND", x: 48, label: "GND (Ground)" }
                        ].map((pin) => (
                            <React.Fragment key={pin.name}>
                                <span
                                    className={`terminal-pin pin-sonar-${pin.name.toLowerCase()} ${hoveredTerminal === `sonar_${pin.name}` ? "targeted" : ""}`}
                                    style={{ left: pin.x, top: 0 }}
                                    onMouseEnter={() => setHoveredTerminal(`sonar_${pin.name}`)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, `sonar_${pin.name}`, pin.x, 0)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, pin.x, 0)}
                                    onClick={(e) => handleTerminalPress(e, `sonar_${pin.name}`, pin.x, 0)}
                                    onDoubleClick={(e) => handleTerminalAction(e, pin.x, 0)}
                                />
                                {hoveredTerminal === `sonar_${pin.name}` && (
                                    <div className="terminal-hover-tooltip" style={{ left: pin.x, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                        {pin.label}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* PIR MOTION SENSOR (HUGE REALISTIC FULL-SCALE SVG): Pins VCC (0, 0), OUT (16, 0), GND (32, 0) */}
            {type === "sensor-pir" && (() => {
                const isPowered = Boolean(isSimulating && simState?.isPowered);
                const rM = component?.rangeM != null ? component.rangeM : 5;
                const pirAngleRad = (32 * Math.PI) / 180;
                const pirRangeR = 60 + rM * 35;
                const pInR = 40;
                const pBallX = localPirBallPos?.x ?? (pirBallX != null ? pirBallX : (component?.pirBallX != null ? component.pirBallX : 16));
                const pBallY = localPirBallPos?.y ?? (pirBallY != null ? pirBallY : (component?.pirBallY != null ? component.pirBallY : -190));

                const pDx = pBallX - 16;
                const pDy = -70 - pBallY;
                const pDistPx = Math.hypot(pDx, pDy);
                const pPhi = Math.atan2(pDx, pDy);
                const isBallInPirCone = pDy > 0 && Math.abs(pPhi) <= pirAngleRad && pDistPx <= pirRangeR;
                
                // Red LEDs on PIR glow ONLY when simulation is active AND object is within detection range
                const isMotion = Boolean(
                    isSimulating && (
                        isBallInPirCone || 
                        (Boolean(motionActive || component?.motionActive) && !localPirBallPos && component?.pirBallX == null)
                    )
                );
                const isScanning = Boolean(isPowered && simState?.isScanning);
                return (
                    <div className={`pir-container ${isScanning ? "is-scanning" : ""} ${isPowered ? "is-powered" : "is-unpowered"} ${isMotion ? "motion-active" : ""}`}>
                        <svg className="pir-realistic-svg" viewBox="-95 -145 220 150" width="220" height="150" style={{ position: "absolute", left: -95, top: -145, pointerEvents: "auto", cursor: "move" }}>
                            {/* Hitbox strictly matching PCB dimensions to prevent intercepting clicks on the cone/ball */}
                            <rect x="-84" y="-132" width="200" height="124" rx="8" fill="transparent" pointerEvents="all" cursor="pointer" />
                            {/* Dark Green FR-4 PCB: Width 200px, Height 124px from Y=-132 to Y=-8, X=-84 to X=116 */}
                            <rect x="-84" y="-132" width="200" height="124" rx="8" fill="#15803d" stroke="#166534" strokeWidth="2.5" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />

                            {/* 4 Corner Gold Mounting Holes with Annular Copper Rings */}
                            <circle cx="-74" cy="-122" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="-74" cy="-122" r="1.8" fill="#0f172a" />
                            <circle cx="106" cy="-122" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="106" cy="-122" r="1.8" fill="#0f172a" />
                            <circle cx="-74" cy="-18" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="-74" cy="-18" r="1.8" fill="#0f172a" />
                            <circle cx="106" cy="-18" r="3.5" fill="#ca8a04" stroke="#713f12" strokeWidth="1" />
                            <circle cx="106" cy="-18" r="1.8" fill="#0f172a" />

                            {/* Power LED (PWR) */}
                            <circle cx="-74" cy="-30" r="3" fill={isPowered ? "#22c55e" : "#1e293b"} filter={isPowered ? "drop-shadow(0 0 6px #22c55e)" : "none"} />
                            <text x="-74" y="-36" fill={isPowered ? "#86efac" : "#cbd5e1"} fontSize="5" fontWeight="bold" textAnchor="middle" fontFamily="monospace">PWR</text>

                            {/* Detection LED (OUT) */}
                            <circle 
                                cx="104" 
                                cy="-30" 
                                r="3.5" 
                                fill={isMotion ? "#ef4444" : "#450a0a"} 
                                stroke={isMotion ? "#fca5a5" : "#7f1d1d"}
                                strokeWidth="0.8"
                                filter={isMotion ? "drop-shadow(0 0 10px #ef4444) drop-shadow(0 0 20px #dc2626)" : "none"} 
                            />
                            <text x="104" y="-36" fill={isMotion ? "#fde68a" : "#cbd5e1"} fontSize="5" fontWeight="bold" textAnchor="middle" fontFamily="monospace">OUT</text>

                            {/* Dual Large SMD Trimmer Potentiometers (Sensitivity & Time Delay) */}
                            {/* Left Trimmer (Sx - Sensitivity) */}
                            <rect x="-68" y="-78" width="16" height="24" rx="2.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
                            <circle cx="-60" cy="-66" r="6" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                            <line x1="-64" y1="-66" x2="-56" y2="-66" stroke="#451a03" strokeWidth="1.8" />
                            <line x1="-60" y1="-70" x2="-60" y2="-62" stroke="#451a03" strokeWidth="1.8" />
                            <text x="-60" y="-82" fill="#ffffff" fontSize="5.5" fontWeight="900" textAnchor="middle">SENS</text>

                            {/* Left Red Detection Indication Light near SENS */}
                            <circle cx="-60" cy="-48" r="4.8" fill="#18181b" stroke={isMotion ? "#ef4444" : "#3f3f46"} strokeWidth="0.8" />
                            <circle
                                cx="-60"
                                cy="-48"
                                r="3.4"
                                fill={isMotion ? "#ef4444" : "#450a0a"}
                                stroke={isMotion ? "#fca5a5" : "none"}
                                strokeWidth="0.6"
                                filter={isMotion ? "drop-shadow(0 0 10px #ef4444) drop-shadow(0 0 20px rgba(239, 68, 68, 0.95))" : "none"}
                            />
                            <text x="-60" y="-39" fill={isMotion ? "#fca5a5" : "#94a3b8"} fontSize="4.5" fontWeight="900" textAnchor="middle" fontFamily="monospace">DET-1</text>

                            {/* Right Trimmer (Tx - Time Delay) */}
                            <rect x="84" y="-78" width="16" height="24" rx="2.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
                            <circle cx="92" cy="-66" r="6" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                            <line x1="88" y1="-66" x2="96" y2="-66" stroke="#451a03" strokeWidth="1.8" />
                            <line x1="92" y1="-70" x2="92" y2="-62" stroke="#451a03" strokeWidth="1.8" />
                            <text x="92" y="-82" fill="#ffffff" fontSize="5.5" fontWeight="900" textAnchor="middle">TIME</text>

                            {/* Right Red Detection Indication Light near TIME */}
                            <circle cx="92" cy="-48" r="4.8" fill="#18181b" stroke={isMotion ? "#ef4444" : "#3f3f46"} strokeWidth="0.8" />
                            <circle
                                cx="92"
                                cy="-48"
                                r="3.4"
                                fill={isMotion ? "#ef4444" : "#450a0a"}
                                stroke={isMotion ? "#fca5a5" : "none"}
                                strokeWidth="0.6"
                                filter={isMotion ? "drop-shadow(0 0 10px #ef4444) drop-shadow(0 0 20px rgba(239, 68, 68, 0.95))" : "none"}
                            />
                            <text x="92" y="-39" fill={isMotion ? "#fca5a5" : "#94a3b8"} fontSize="4.5" fontWeight="900" textAnchor="middle" fontFamily="monospace">DET-2</text>

                            {/* Center: HUGE Hemispherical White Fresnel Dome (Diameter 80px, Radius 40px at (16, -70)) */}
                            <circle cx="16" cy="-70" r="40" fill={isMotion ? "#fee2e2" : "#f8fafc"} stroke={isMotion ? "#ef4444" : "#cbd5e1"} strokeWidth={isMotion ? "3.5" : "2.5"} filter={isMotion ? "drop-shadow(0 0 20px rgba(239,68,68,0.75))" : "drop-shadow(0 2px 5px rgba(0,0,0,0.16))"} />
                            {isMotion && <circle cx="16" cy="-70" r="36" fill="rgba(239, 68, 68, 0.18)" />}
                            {/* Motion Alert Aura Ring around Fresnel Dome */}
                            {isMotion && (
                                <circle
                                    cx="16"
                                    cy="-70"
                                    r="43"
                                    fill="none"
                                    stroke="#ef4444"
                                    strokeWidth="2.5"
                                    filter="drop-shadow(0 0 14px rgba(239, 68, 68, 0.9))"
                                />
                            )}
                            <circle cx="16" cy="-70" r="33" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="16" cy="-70" r="26" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="16" cy="-70" r="19" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="16" cy="-70" r="12" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="16" cy="-70" r="5" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                            {/* Geometric Faceted Hexagon/Diamond Grid Lines */}
                            <path d="M -18 -70 Q 16 -96 50 -70" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
                            <path d="M -18 -70 Q 16 -44 50 -70" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
                            <line x1="16" y1="-110" x2="16" y2="-30" stroke="#94a3b8" strokeWidth="1.2" />
                            <line x1="-24" y1="-70" x2="56" y2="-70" stroke="#94a3b8" strokeWidth="1.2" />

                            {/* Silkscreen text (Properly spaced without collision) */}
                            <text x="16" y="-118" fill={isMotion ? "#fde047" : "#ffffff"} fontSize="9" fontWeight="900" textAnchor="middle" letterSpacing="0.05em">
                                {isPowered ? (isMotion ? "🚨 MOTION DETECTED (HIGH)" : "PIR MOTION SENSOR") : "HC-SR501 SENSOR"}
                            </text>
                            <text x="16" y="-106" fill="#bbf7d0" fontSize="5.5" fontWeight="800" textAnchor="middle">
                                {isPowered ? "HC-SR501 • TWINLAB X" : "TWINLAB X • INFRARED DETECTOR"}
                            </text>

                            {/* Black DuPont Connector Block at Y=-14 to Y=-4 */}
                            <rect x="-6" y="-14" width="44" height="10" rx="2" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />

                            {/* Pin labels (Clean and separated from silkscreen brand) */}
                            <text x="0" y="-17" fill={isPowered ? "#4ade80" : "#ffffff"} fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">VCC</text>
                            <text x="16" y="-17" fill={isMotion ? "#fde047" : "#ffffff"} fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">OUT</text>
                            <text x="32" y="-17" fill="#ffffff" fontSize="6" fontWeight="900" textAnchor="middle" fontFamily="monospace">GND</text>

                            {/* 3 Gold Header Pins at Y=0 */}
                            <rect x="-2.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="13.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <rect x="29.5" y="-6" width="5" height="7" rx="1" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                        </svg>

                        {/* 2. PIR RANGE CONE & DRAGGABLE TARGET BALL (Rendered ON TOP with zIndex 90) */}
                        {isSimulating && isSelected && (() => {
                            const pInXL = 16 + pInR * Math.sin(-pirAngleRad);
                            const pInYL = -70 - pInR * Math.cos(-pirAngleRad);
                            const pInXR = 16 + pInR * Math.sin(pirAngleRad);
                            const pInYR = -70 - pInR * Math.cos(pirAngleRad);

                            const pOutXL = 16 + pirRangeR * Math.sin(-pirAngleRad);
                            const pOutYL = -70 - pirRangeR * Math.cos(-pirAngleRad);
                            const pOutXR = 16 + pirRangeR * Math.sin(pirAngleRad);
                            const pOutYR = -70 - pirRangeR * Math.cos(pirAngleRad);

                            return (
                                <svg
                                    ref={pirConeSvgRef}
                                    className="pir-cone-svg"
                                    viewBox="-200 -380 432 400"
                                    width="432"
                                    height="400"
                                    style={{
                                        position: "absolute",
                                        left: -200,
                                        top: -380,
                                        pointerEvents: "none",
                                        overflow: "visible",
                                        zIndex: 90
                                    }}
                                >
                                    <defs>
                                        <filter id={`pir-shadow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
                                            <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.4" />
                                        </filter>
                                    </defs>

                                    {/* Soft mint PIR detection sector matching Tinkercad - Highlights glowing red when object enters */}
                                    <path
                                        d={`M ${pInXL.toFixed(1)} ${pInYL.toFixed(1)} L ${pOutXL.toFixed(1)} ${pOutYL.toFixed(1)} A ${pirRangeR} ${pirRangeR} 0 0 1 ${pOutXR.toFixed(1)} ${pOutYR.toFixed(1)} L ${pInXR.toFixed(1)} ${pInYR.toFixed(1)} A ${pInR} ${pInR} 0 0 0 ${pInXL.toFixed(1)} ${pInYL.toFixed(1)} Z`}
                                        fill={isBallInPirCone ? "rgba(239, 68, 68, 0.32)" : "rgba(224, 245, 233, 0.45)"}
                                        stroke={isBallInPirCone ? "#ef4444" : "rgba(167, 243, 208, 0.5)"}
                                        strokeWidth={isBallInPirCone ? "2.5" : "1.2"}
                                        filter={isBallInPirCone ? "drop-shadow(0 0 16px rgba(239, 68, 68, 0.85))" : "none"}
                                        style={{ pointerEvents: "all", cursor: "crosshair", transition: "fill 0.2s ease, stroke 0.2s ease" }}
                                        onMouseDown={handlePirBallDragStart}
                                        onPointerDown={handlePirBallDragStart}
                                    />

                                    {/* Dashed line to ball - turns coral red when in range */}
                                    <line
                                        x1="16"
                                        y1="-70"
                                        x2={pBallX.toFixed(1)}
                                        y2={pBallY.toFixed(1)}
                                        stroke={isBallInPirCone ? "#ef4444" : "#94a3b8"}
                                        strokeWidth={isBallInPirCone ? "2" : "1.6"}
                                        strokeDasharray={isBallInPirCone ? "3 3" : "4 4"}
                                        style={{ pointerEvents: "none" }}
                                    />

                                    {/* Draggable Ball */}
                                    <g
                                        style={{ pointerEvents: "all", cursor: "move" }}
                                        onMouseDown={handlePirBallDragStart}
                                        onPointerDown={handlePirBallDragStart}
                                    >
                                        {/* Generous touch/drag hitbox */}
                                        <circle cx={pBallX.toFixed(1)} cy={pBallY.toFixed(1)} r="32" fill="transparent" pointerEvents="all" />

                                        {/* Highlight alert ring on ball when inside detection zone */}
                                        {isBallInPirCone && (
                                            <circle
                                                cx={pBallX.toFixed(1)}
                                                cy={pBallY.toFixed(1)}
                                                r="19"
                                                fill="none"
                                                stroke="#ef4444"
                                                strokeWidth="2.2"
                                                opacity="0.95"
                                                filter="drop-shadow(0 0 8px #ef4444)"
                                            />
                                        )}

                                        <circle
                                            cx={pBallX.toFixed(1)}
                                            cy={pBallY.toFixed(1)}
                                            r="13"
                                            fill="#00838f"
                                            stroke="#ffffff"
                                            strokeWidth="2.2"
                                            filter={`url(#pir-shadow-${id})`}
                                        />
                                        <circle
                                            cx={(pBallX - 4).toFixed(1)}
                                            cy={(pBallY - 4).toFixed(1)}
                                            r="3.2"
                                            fill="#ffffff"
                                            opacity="0.85"
                                        />
                                    </g>
                                </svg>
                            );
                        })()}

                        {/* Interactive Direct Trigger Button on PIR Sensor */}
                        {isPowered && (
                            <button
                                type="button"
                                className="pir-motion-direct-trigger"
                                style={{
                                    position: "absolute",
                                    left: 16,
                                    top: -152,
                                    transform: "translateX(-50%)",
                                    background: isMotion ? "#f59e0b" : "rgba(15, 23, 42, 0.92)",
                                    color: isMotion ? "#000" : "#38bdf8",
                                    border: `1.5px solid ${isMotion ? "#fbbf24" : "rgba(56, 189, 248, 0.5)"}`,
                                    borderRadius: 18,
                                    padding: "4px 10px",
                                    fontSize: 10,
                                    fontWeight: 800,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 5,
                                    boxShadow: isMotion ? "0 0 16px rgba(245, 158, 11, 0.6)" : "0 4px 12px rgba(0,0,0,0.5)",
                                    zIndex: 10,
                                    whiteSpace: "nowrap"
                                }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const nextMotion = !isMotion;
                                    onUpdate && onUpdate({ motionActive: nextMotion });
                                    if (nextMotion) {
                                        try { soundManager.playSensorPing("pir"); } catch (_) {}
                                    }
                                }}
                                title="Click to Simulate Human Motion in Field of View"
                            >
                                <i className={isMotion ? "ri-user-voice-fill" : "ri-hand"}></i>
                                <span>{isMotion ? "Motion Active (3.3V)" : "Simulate Motion"}</span>
                            </button>
                        )}

                        {/* Perfectly Wrapped 80px Circular Fresnel Dome Radar Scanning Animation */}
                        {isScanning && (
                            <div className="pir-radar-container" style={{ position: "absolute", left: 16, top: -70, width: 80, height: 80, transform: "translate(-50%, -50%)", pointerEvents: "none" }}>
                                <div className="pir-radar-beam"></div>
                                <div className="pir-dome-pulse"></div>
                            </div>
                        )}

                        {/* 3 Header Pins with Interactive Hover Tooltips */}
                        {[
                            { name: "VCC", x: 0, label: "VCC (Power +5V)" },
                            { name: "OUT", x: 16, label: "OUT (Digital Motion Detect)" },
                            { name: "GND", x: 32, label: "GND (Ground)" }
                        ].map((pin) => (
                            <React.Fragment key={pin.name}>
                                <span
                                    className={`terminal-pin pin-pir-${pin.name.toLowerCase()} ${hoveredTerminal === `pir_${pin.name}` ? "targeted" : ""}`}
                                    style={{ left: pin.x, top: 0 }}
                                    onMouseEnter={() => setHoveredTerminal(`pir_${pin.name}`)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, `pir_${pin.name}`, pin.x, 0)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, pin.x, 0)}
                                    onClick={(e) => handleTerminalPress(e, `pir_${pin.name}`, pin.x, 0)}
                                    onDoubleClick={(e) => handleTerminalAction(e, pin.x, 0)}
                                />
                                {hoveredTerminal === `pir_${pin.name}` && (
                                    <div className="terminal-hover-tooltip" style={{ left: pin.x, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                        {pin.label}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}





            {/* PRECISION TEMPERATURE SENSOR (TMP36 TO-92): Pins at (0, 0) VCC, (16, 0) VOUT, (32, 0) GND */}
            {(type === "sensor-temp" || type === "sensor-temperature" || type === "sensor-tmp36") && (() => {
                const isPowered = Boolean(isSimulating && simState?.isPowered);
                const tempVal = temperature != null ? temperature : 25;
                const vOut = isPowered ? (simState?.voltageOut != null ? simState.voltageOut : (0.5 + tempVal * 0.01)) : 0;

                return (
                    <div className={`temp-sensor-container ${isPowered ? "is-powered" : ""}`}>
                        {/* High-Fidelity TO-92 Molded Plastic Case + Flat Face with TMP36 Markings + 3 Silver Wire Leads */}
                        <svg className="to92-temp-svg" viewBox="-6 -52 44 56" width="44" height="56" style={{ position: "absolute", top: -52, left: -6, pointerEvents: "auto", cursor: "move" }}>
                            <defs>
                                <linearGradient id={`to92-temp-grad-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#3f3f46" />
                                    <stop offset="50%" stopColor="#27272a" />
                                    <stop offset="100%" stopColor="#18181b" />
                                </linearGradient>
                                <radialGradient id={`to92-temp-glow-${id}`} cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor="rgba(56, 189, 248, 0.45)" />
                                    <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
                                </radialGradient>
                            </defs>

                            {/* Click target hitbox */}
                            <rect x="-6" y="-52" width="44" height="42" fill="transparent" pointerEvents="all" cursor="move" />

                            {/* Thermal Pulse Halo when powered */}
                            {isPowered && (
                                <circle cx="16" cy="-32" r="22" fill={`url(#to92-temp-glow-${id})`} />
                            )}

                            {/* TO-92 Package: Rounded back arch + flat front face */}
                            <path
                                d="M 0 -20 C 0 -48, 32 -48, 32 -20 Z"
                                fill={`url(#to92-temp-grad-${id})`}
                                stroke="#52525b"
                                strokeWidth="1.2"
                            />
                            {/* Flat Front Face Lip */}
                            <rect x="0" y="-22" width="32" height="4" rx="1" fill="#27272a" stroke="#52525b" strokeWidth="0.8" />

                            {/* Markings */}
                            <text x="16" y="-34" fill="#e4e4e7" fontSize="5.5" fontWeight="900" fontFamily="monospace" textAnchor="middle">TMP36</text>
                            <text x="16" y="-28" fill="#a1a1aa" fontSize="3.8" fontWeight="700" fontFamily="monospace" textAnchor="middle">TWINLAB X</text>
                            <text x="16" y="-24" fill={isPowered ? "#38bdf8" : "#71717a"} fontSize="3.5" fontWeight="800" fontFamily="monospace" textAnchor="middle">
                                {isPowered ? `${tempVal}°C` : "+Vs Vout GND"}
                            </text>

                            {/* 3 Tinned Metal Pin Leads (Local x: 0, 16, 32; y: -18 to 0) */}
                            <line x1="0" y1="-18" x2="0" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                            <line x1="16" y1="-18" x2="16" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                            <line x1="32" y1="-18" x2="32" y2="0" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>

                        {/* Pin 1: VCC (+Vs) at (0, 0) */}
                        <span
                            className={`terminal-pin pin-temp-vcc ${hoveredTerminal === "tmpVcc" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("tmpVcc")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "tmpVcc", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onClick={(e) => handleTerminalPress(e, "tmpVcc", 0, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                        />
                        {hoveredTerminal === "tmpVcc" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Pin 1: +Vs (2.7V - 5.5V)
                            </div>
                        )}

                        {/* Pin 2: VOUT (Analog Temp) at (16, 0) */}
                        <span
                            className={`terminal-pin pin-temp-vout ${hoveredTerminal === "tmpVout" ? "targeted" : ""}`}
                            style={{ left: 16, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("tmpVout")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "tmpVout", 16, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                            onClick={(e) => handleTerminalPress(e, "tmpVout", 16, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 16, 0)}
                        />
                        {hoveredTerminal === "tmpVout" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Pin 2: VOUT ({isPowered ? `${(vOut * 1000).toFixed(0)}mV` : "10mV/°C"})
                            </div>
                        )}

                        {/* Pin 3: GND at (32, 0) */}
                        <span
                            className={`terminal-pin pin-temp-gnd ${hoveredTerminal === "tmpGnd" ? "targeted" : ""}`}
                            style={{ left: 32, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("tmpGnd")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "tmpGnd", 32, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 32, 0)}
                            onClick={(e) => handleTerminalPress(e, "tmpGnd", 32, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 32, 0)}
                        />
                        {hoveredTerminal === "tmpGnd" && (
                            <div className="terminal-hover-tooltip" style={{ left: 32, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                Pin 3: GND (0V)
                            </div>
                        )}
                    </div>
                );
            })()}
            {/* SOIL MOISTURE SENSOR (VCC at (0, 0), GND at (16, 0), SIG at (32, 0)) */}
            {(type === "sensor-soil" || type === "sensor-soil-moisture") && (() => {
                const isPowered = Boolean(isSimulating && simState?.isPowered);
                const currentMoisture = moisture != null ? moisture : 45;
                const vOut = isPowered ? (simState?.voltageOut != null ? simState.voltageOut : (currentMoisture / 100) * 5.0) : 0;

                return (
                    <div className={`soil-sensor-container ${isPowered ? "is-powered" : ""}`}>
                        <svg className="soil-sensor-svg" viewBox="-12 -120 56 128" width="56" height="128" style={{ position: "absolute", top: -120, left: -12, pointerEvents: "auto", cursor: "move" }}>
                            {/* Hitbox */}
                            <rect x="-12" y="-120" width="56" height="128" fill="transparent" pointerEvents="all" cursor="move" />

                            <defs>
                                <linearGradient id={`soil-pcb-grad-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#dc2626" />
                                    <stop offset="100%" stopColor="#991b1b" />
                                </linearGradient>
                                <linearGradient id={`soil-gold-prong-${id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#fef08a" />
                                    <stop offset="50%" stopColor="#ca8a04" />
                                    <stop offset="100%" stopColor="#854d0e" />
                                </linearGradient>
                            </defs>

                            {/* Main Upper Control Board (Width 48, Height 46 from Y=-116 to Y=-70) */}
                            <rect x="-8" y="-116" width="48" height="46" rx="4" fill={`url(#soil-pcb-grad-${id})`} stroke="#7f1d1d" strokeWidth="1.2" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.16))" />

                            {/* Mounting Hole */}
                            <circle cx="16" cy="-94" r="3.2" fill="#ca8a04" stroke="#713f12" strokeWidth="0.8" />
                            <circle cx="16" cy="-94" r="1.6" fill="#0f172a" />

                            {/* Power LED (Green) & Signal LED (Red) */}
                            <circle cx="-1" cy="-106" r="2.2" fill={isPowered ? "#22c55e" : "#14532d"} filter={isPowered ? "drop-shadow(0 0 5px #22c55e)" : "none"} />
                            <text x="-1" y="-110" fill="#f87171" fontSize="3.5" fontWeight="bold" textAnchor="middle" fontFamily="monospace">PWR</text>

                            <circle cx="33" cy="-106" r="2.2" fill={isPowered && currentMoisture > 20 ? "#ef4444" : "#450a0a"} filter={isPowered && currentMoisture > 20 ? "drop-shadow(0 0 5px #ef4444)" : "none"} />
                            <text x="33" y="-110" fill="#f87171" fontSize="3.5" fontWeight="bold" textAnchor="middle" fontFamily="monospace">SIG</text>

                            {/* Silkscreen text */}
                            <text x="16" y="-76" fill="#ffffff" fontSize="4.5" fontWeight="900" textAnchor="middle" fontFamily="monospace">SOIL SENSOR</text>

                            {/* Dual Immersion Probe Prongs Extending Downwards from Y=-70 to Y=0 */}
                            {/* Left Prong */}
                            <path d="M -6 -70 L -6 -6 L -1 0 L -1 -70 Z" fill={`url(#soil-gold-prong-${id})`} stroke="#a16207" strokeWidth="0.6" />
                            {/* Right Prong */}
                            <path d="M 33 -70 L 33 0 L 38 -6 L 38 -70 Z" fill={`url(#soil-gold-prong-${id})`} stroke="#a16207" strokeWidth="0.6" />

                            {/* Immersion Gold Traces on Prongs */}
                            <line x1="-3.5" y1="-64" x2="-3.5" y2="-8" stroke="#fef08a" strokeWidth="1.2" strokeLinecap="round" />
                            <line x1="35.5" y1="-64" x2="35.5" y2="-8" stroke="#fef08a" strokeWidth="1.2" strokeLinecap="round" />

                            {/* Depth Marker Lines */}
                            <line x1="-7" y1="-45" x2="-0.5" y2="-45" stroke="#ffffff" strokeWidth="0.8" />
                            <line x1="32.5" y1="-45" x2="39" y2="-45" stroke="#ffffff" strokeWidth="0.8" />
                            <line x1="-7" y1="-25" x2="-0.5" y2="-25" stroke="#ffffff" strokeWidth="0.8" />
                            <line x1="32.5" y1="-25" x2="39" y2="-25" stroke="#ffffff" strokeWidth="0.8" />

                            {/* Black Header Block at Y=-116 to Y=-108 */}
                            <rect x="-4" y="-118" width="40" height="9" rx="1.5" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
                            <text x="0" y="-111" fill={isPowered ? "#4ade80" : "#ffffff"} fontSize="4.2" fontWeight="900" textAnchor="middle" fontFamily="monospace">VCC</text>
                            <text x="16" y="-111" fill="#ffffff" fontSize="4.2" fontWeight="900" textAnchor="middle" fontFamily="monospace">GND</text>
                            <text x="32" y="-111" fill={isPowered ? "#fde047" : "#ffffff"} fontSize="4.2" fontWeight="900" textAnchor="middle" fontFamily="monospace">SIG</text>
                        </svg>

                        {/* Interactive Soil Moisture Slider overlay on component */}
                        <div 
                            className="soil-moisture-slider-bubble"
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            style={{
                                position: "absolute",
                                left: 16,
                                top: -140,
                                transform: "translateX(-50%)",
                                background: "rgba(15, 23, 42, 0.92)",
                                border: "1px solid rgba(56, 189, 248, 0.4)",
                                borderRadius: 14,
                                padding: "3px 8px",
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                                zIndex: 10,
                                boxShadow: "0 4px 12px rgba(0,0,0,0.5)"
                            }}
                        >
                            <span style={{ fontSize: 10 }}>💧</span>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={currentMoisture}
                                onChange={(e) => onUpdate && onUpdate({ moisture: Number(e.target.value) })}
                                style={{ width: 60, height: 4, cursor: "pointer", accentColor: "#0284c7" }}
                            />
                            <span style={{ color: "#38bdf8", fontFamily: "monospace", fontSize: 10, fontWeight: 800 }}>
                                {currentMoisture}%
                            </span>
                        </div>

                        {/* 3 Header Pins at Y=0 snapped to breadboard grid */}
                        {/* Pin 1: VCC at (0, 0) */}
                        <span
                            className={`terminal-pin pin-soil-vcc ${hoveredTerminal === "soil_vcc" ? "targeted" : ""}`}
                            style={{ left: 0, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("soil_vcc")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "soil_vcc", 0, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 0, 0)}
                            onClick={(e) => handleTerminalPress(e, "soil_vcc", 0, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 0, 0)}
                        />
                        {hoveredTerminal === "soil_vcc" && (
                            <div className="terminal-hover-tooltip" style={{ left: 0, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                VCC (+3.3V - 5V)
                            </div>
                        )}

                        {/* Pin 2: GND at (16, 0) */}
                        <span
                            className={`terminal-pin pin-soil-gnd ${hoveredTerminal === "soil_gnd" ? "targeted" : ""}`}
                            style={{ left: 16, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("soil_gnd")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "soil_gnd", 16, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 16, 0)}
                            onClick={(e) => handleTerminalPress(e, "soil_gnd", 16, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 16, 0)}
                        />
                        {hoveredTerminal === "soil_gnd" && (
                            <div className="terminal-hover-tooltip" style={{ left: 16, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                GND (Ground 0V)
                            </div>
                        )}

                        {/* Pin 3: SIG at (32, 0) */}
                        <span
                            className={`terminal-pin pin-soil-sig ${hoveredTerminal === "soil_sig" ? "targeted" : ""}`}
                            style={{ left: 32, top: 0 }}
                            onMouseEnter={() => setHoveredTerminal("soil_sig")}
                            onMouseLeave={() => setHoveredTerminal(null)}
                            onMouseDown={(e) => handleTerminalMouseDown(e, "soil_sig", 32, 0)}
                            onMouseUp={(e) => handleTerminalMouseUp(e, 32, 0)}
                            onClick={(e) => handleTerminalPress(e, "soil_sig", 32, 0)}
                            onDoubleClick={(e) => handleTerminalAction(e, 32, 0)}
                        />
                        {hoveredTerminal === "soil_sig" && (
                            <div className="terminal-hover-tooltip" style={{ left: 32, top: 0, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}>
                                SIG (Analog Moisture Output: {(vOut * 1000).toFixed(0)}mV)
                            </div>
                        )}
                    </div>
                );
            })()}

                        {/* L298N Dual H-Bridge Motor Driver Module (Photographic layout matching HW-095) */}
            {type === "module-l298n" && (() => {
                const isPowered = isSimulating && Boolean(simState?.isPowered);
                const isFwdA = isSimulating && simState?.directionA === "fwd";
                const isRevA = isSimulating && simState?.directionA === "rev";
                const isFwdB = isSimulating && simState?.directionB === "fwd";
                const isRevB = isSimulating && simState?.directionB === "rev";

                const terminals = [
                    { id: "out1", label: "OUT1 (Motor A +)", x: 136, y: 10 },
                    { id: "out2", label: "OUT2 (Motor A -)", x: 166, y: 10 },
                    { id: "out3", label: "OUT3 (Motor B +)", x: 136, y: 160 },
                    { id: "out4", label: "OUT4 (Motor B -)", x: 166, y: 160 },
                    { id: "12v", label: "12V / VCC (+5V~35V Motor Power)", x: 10, y: 50 },
                    { id: "gnd", label: "GND (Common Ground 0V)", x: 10, y: 82 },
                    { id: "5v", label: "5V (Logic Supply In / Regulated +5V Out)", x: 10, y: 114 },
                    { id: "ena", label: "ENA (Motor A Speed PWM / Enable)", x: 16, y: 158 },
                    { id: "in1", label: "IN1 (Motor A Direction 1)", x: 30, y: 158 },
                    { id: "in2", label: "IN2 (Motor A Direction 2)", x: 44, y: 158 },
                    { id: "in3", label: "IN3 (Motor B Direction 1)", x: 58, y: 158 },
                    { id: "in4", label: "IN4 (Motor B Direction 2)", x: 72, y: 158 },
                    { id: "enb", label: "ENB (Motor B Speed PWM / Enable)", x: 86, y: 158 }
                ];

                return (
                    <div
                        className={`l298n-module-container ${isPowered ? "is-powered" : ""}`}
                        style={{ position: "relative", width: 210, height: 170, userSelect: "none" }}
                    >
                        <svg
                            viewBox="-10 -10 230 190"
                            width="230"
                            height="190"
                            style={{ position: "absolute", left: -10, top: -10, pointerEvents: "auto", cursor: "move" }}
                        >
                            <defs>
                                <linearGradient id="l298n-pcb-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#dc2626" />
                                    <stop offset="50%" stopColor="#b91c1c" />
                                    <stop offset="100%" stopColor="#991b1b" />
                                </linearGradient>
                                <linearGradient id="l298n-heatsink-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#18181b" />
                                    <stop offset="35%" stopColor="#27272a" />
                                    <stop offset="70%" stopColor="#18181b" />
                                    <stop offset="100%" stopColor="#09090b" />
                                </linearGradient>
                                <linearGradient id="l298n-cap-disc" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#ffffff" />
                                    <stop offset="40%" stopColor="#cbd5e1" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>
                                <linearGradient id="l298n-screw-terminal" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#2563eb" />
                                    <stop offset="50%" stopColor="#1d4ed8" />
                                    <stop offset="100%" stopColor="#1e40af" />
                                </linearGradient>
                                <linearGradient id="l298n-screw-terminal-h" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#2563eb" />
                                    <stop offset="50%" stopColor="#1d4ed8" />
                                    <stop offset="100%" stopColor="#1e40af" />
                                </linearGradient>
                                <filter id="l298n-led-glow" x="-50%" y="-50%" width="200%" height="200%">
                                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                                    <feMerge>
                                        <feMergeNode in="blur" />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                                <filter id="l298n-shadow" x="-10%" y="-10%" width="120%" height="120%">
                                    <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#000000" floodOpacity="0.6" />
                                </filter>
                            </defs>

                            {/* Drop shadow & Red PCB Board (210x170) */}
                            <rect x="0" y="0" width="210" height="170" rx="7" fill="url(#l298n-pcb-grad)" stroke="#7f1d1d" strokeWidth="1.5" filter="url(#l298n-shadow)" />

                            {/* 4 Silver Annular Corner Mounting Holes */}
                            <g>
                                <circle cx="12" cy="12" r="5.5" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="1.2" />
                                <circle cx="12" cy="12" r="3.2" fill="#09090b" />
                                <circle cx="198" cy="12" r="5.5" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="1.2" />
                                <circle cx="198" cy="12" r="3.2" fill="#09090b" />
                                <circle cx="12" cy="158" r="5.5" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="1.2" />
                                <circle cx="12" cy="158" r="3.2" fill="#09090b" />
                                <circle cx="198" cy="158" r="5.5" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="1.2" />
                                <circle cx="198" cy="158" r="3.2" fill="#09090b" />
                            </g>

                            {/* Silkscreen Board Trace Borders & Model Info */}
                            <rect x="5" y="5" width="200" height="160" rx="5" fill="none" stroke="#fca5a5" strokeWidth="0.75" strokeDasharray="3 3" opacity="0.65" />
                            <text x="26" y="22" fill="#fecaca" fontSize="6.5" fontFamily="monospace" fontWeight="bold" letterSpacing="0.5">HW-095 L298N</text>
                            <text x="108" y="88" fill="#ffffff" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle" opacity="0.9">DUAL H-BRIDGE</text>

                            {/* Top Blue Screw Terminal (Motor A: OUT1, OUT2) */}
                            <g>
                                <rect x="121" y="-2" width="60" height="22" rx="2.5" fill="url(#l298n-screw-terminal)" stroke="#172554" strokeWidth="1" />
                                <rect x="124" y="3" width="24" height="14" rx="1.5" fill="#1e3a8a" />
                                <rect x="154" y="3" width="24" height="14" rx="1.5" fill="#1e3a8a" />
                                <circle cx="136" cy="10" r="4.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="132.5" y1="10" x2="139.5" y2="10" stroke="#1e293b" strokeWidth="1.5" />
                                <circle cx="166" cy="10" r="4.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="162.5" y1="10" x2="169.5" y2="10" stroke="#1e293b" strokeWidth="1.5" />
                                <text x="136" y="29" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">OUT1</text>
                                <text x="166" y="29" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">OUT2</text>
                            </g>

                            {/* Bottom Blue Screw Terminal (Motor B: OUT3, OUT4) */}
                            <g>
                                <rect x="121" y="150" width="60" height="22" rx="2.5" fill="url(#l298n-screw-terminal)" stroke="#172554" strokeWidth="1" />
                                <rect x="124" y="153" width="24" height="14" rx="1.5" fill="#1e3a8a" />
                                <rect x="154" y="153" width="24" height="14" rx="1.5" fill="#1e3a8a" />
                                <circle cx="136" cy="160" r="4.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="132.5" y1="160" x2="139.5" y2="160" stroke="#1e293b" strokeWidth="1.5" />
                                <circle cx="166" cy="160" r="4.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="162.5" y1="160" x2="169.5" y2="160" stroke="#1e293b" strokeWidth="1.5" />
                                <text x="136" y="145" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">OUT3</text>
                                <text x="166" y="145" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">OUT4</text>
                            </g>

                            {/* Left 3-Way Blue Screw Terminal (12V, GND, 5V) */}
                            <g>
                                <rect x="-2" y="34" width="22" height="96" rx="2.5" fill="url(#l298n-screw-terminal-h)" stroke="#172554" strokeWidth="1" />
                                <rect x="3" y="37" width="14" height="26" rx="1.5" fill="#1e3a8a" />
                                <rect x="3" y="69" width="14" height="26" rx="1.5" fill="#1e3a8a" />
                                <rect x="3" y="101" width="14" height="26" rx="1.5" fill="#1e3a8a" />
                                <circle cx="10" cy="50" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="6.5" y1="50" x2="13.5" y2="50" stroke="#1e293b" strokeWidth="1.5" />
                                <circle cx="10" cy="82" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="6.5" y1="82" x2="13.5" y2="82" stroke="#1e293b" strokeWidth="1.5" />
                                <circle cx="10" cy="114" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="6.5" y1="114" x2="13.5" y2="114" stroke="#1e293b" strokeWidth="1.5" />
                                <text x="24" y="52" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">12V</text>
                                <text x="24" y="84" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">GND</text>
                                <text x="24" y="116" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">5V</text>
                            </g>

                            {/* 5V Enable Jumper */}
                            <g>
                                <rect x="44" y="72" width="8" height="16" rx="1.5" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
                                <circle cx="48" cy="76" r="1.2" fill="#fbbf24" />
                                <circle cx="48" cy="84" r="1.2" fill="#fbbf24" />
                                <text x="48" y="96" fill="#fecaca" fontSize="4" fontFamily="monospace" textAnchor="middle">5V-EN</text>
                            </g>

                            {/* Right Side: Massive Black Heatsink with 6 cooling fins */}
                            <g>
                                <rect x="148" y="34" width="50" height="102" rx="3" fill="url(#l298n-heatsink-grad)" stroke="#09090b" strokeWidth="1.2" />
                                {[...Array(6)].map((_, i) => (
                                    <g key={i}>
                                        <rect x="150" y={37 + i * 16} width="46" height="11" rx="1.5" fill="#27272a" stroke="#18181b" strokeWidth="0.8" />
                                        <line x1="196" y1={42.5 + i * 16} x2="154" y2={42.5 + i * 16} stroke="#3f3f46" strokeWidth="2.2" strokeLinecap="round" />
                                    </g>
                                ))}
                                <rect x="154" y="62" width="16" height="46" rx="2" fill="#3f3f46" stroke="#27272a" strokeWidth="1" />
                                <circle cx="162" cy="85" r="4.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
                                <line x1="159" y1="85" x2="165" y2="85" stroke="#334155" strokeWidth="1.4" />
                                <line x1="162" y1="82" x2="162" y2="88" stroke="#334155" strokeWidth="1.4" />
                                {[...Array(15)].map((_, i) => (
                                    <line
                                        key={i}
                                        x1="152"
                                        y1={38 + i * 6.5}
                                        x2={i % 2 === 0 ? "140" : "143"}
                                        y2={38 + i * 6.5}
                                        stroke="#e2e8f0"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                    />
                                ))}
                            </g>

                            {/* Center Dual 220uF 35V Electrolytic Filter Capacitors */}
                            <g>
                                <circle cx="76" cy="48" r="14" fill="#09090b" stroke="#71717a" strokeWidth="1.2" />
                                <circle cx="76" cy="48" r="11" fill="url(#l298n-cap-disc)" />
                                <line x1="69" y1="48" x2="83" y2="48" stroke="#475569" strokeWidth="1.2" />
                                <line x1="76" y1="41" x2="76" y2="55" stroke="#475569" strokeWidth="1.2" />
                                <text x="76" y="46" fill="#1e293b" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">220</text>
                                <text x="76" y="52" fill="#1e293b" fontSize="3.8" fontFamily="monospace" textAnchor="middle">35V</text>

                                <circle cx="76" cy="114" r="14" fill="#09090b" stroke="#71717a" strokeWidth="1.2" />
                                <circle cx="76" cy="114" r="11" fill="url(#l298n-cap-disc)" />
                                <line x1="69" y1="114" x2="83" y2="114" stroke="#475569" strokeWidth="1.2" />
                                <line x1="76" y1="107" x2="76" y2="121" stroke="#475569" strokeWidth="1.2" />
                                <text x="76" y="112" fill="#1e293b" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">220</text>
                                <text x="76" y="118" fill="#1e293b" fontSize="3.8" fontFamily="monospace" textAnchor="middle">35V</text>
                            </g>

                            {/* 78M05 SMD 5V Voltage Regulator */}
                            <g>
                                <rect x="98" y="62" width="18" height="20" rx="1.5" fill="#18181b" stroke="#27272a" strokeWidth="1" />
                                <rect x="100" y="59" width="14" height="4.5" rx="0.8" fill="#94a3b8" />
                                <text x="107" y="74" fill="#a1a1aa" fontSize="4" fontFamily="monospace" textAnchor="middle">78M05</text>
                            </g>

                            {/* 8x SMD Flyback Diodes */}
                            <g>
                                {[...Array(4)].map((_, i) => (
                                    <g key={`d-top-${i}`}>
                                        <rect x={100 + i * 10} y="34" width="8" height="5" rx="1" fill="#18181b" stroke="#3f3f46" strokeWidth="0.6" />
                                        <line x1={102 + i * 10} y1="34" x2={102 + i * 10} y2="39" stroke="#ffffff" strokeWidth="1.2" />
                                    </g>
                                ))}
                                {[...Array(4)].map((_, i) => (
                                    <g key={`d-bot-${i}`}>
                                        <rect x={100 + i * 10} y="124" width="8" height="5" rx="1" fill="#18181b" stroke="#3f3f46" strokeWidth="0.6" />
                                        <line x1={102 + i * 10} y1="124" x2={102 + i * 10} y2="129" stroke="#ffffff" strokeWidth="1.2" />
                                    </g>
                                ))}
                            </g>

                            {/* Power LED Indicator */}
                            <g>
                                <circle cx="126" cy="82" r="3.8" fill="#450a0a" stroke="#7f1d1d" strokeWidth="0.8" />
                                <circle
                                    cx="126"
                                    cy="82"
                                    r={isPowered ? 3.5 : 2.6}
                                    fill={isPowered ? "#ef4444" : "#991b1b"}
                                    filter={isPowered ? "url(#l298n-led-glow)" : "none"}
                                />
                                <text x="126" y="93" fill={isPowered ? "#fca5a5" : "#71717a"} fontSize="4.2" fontFamily="monospace" textAnchor="middle">PWR</text>
                            </g>

                            {/* Bottom-Left 6-Pin Male Header Strip (ENA, IN1, IN2, IN3, IN4, ENB - 14px spacing) */}
                            <g>
                                <rect x="8" y="151" width="86" height="14" rx="2" fill="#09090b" stroke="#27272a" strokeWidth="0.8" />
                                {[16, 30, 44, 58, 72, 86].map((hx, idx) => (
                                    <g key={idx}>
                                        <rect x={hx - 2.8} y="155" width="5.6" height="5.6" fill="#fbbf24" stroke="#d97706" strokeWidth="0.6" />
                                        <circle cx={hx} cy="158" r="1.5" fill="#78350f" />
                                    </g>
                                ))}
                                <text x="16" y="147" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">ENA</text>
                                <text x="30" y="147" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">IN1</text>
                                <text x="44" y="147" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">IN2</text>
                                <text x="58" y="147" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">IN3</text>
                                <text x="72" y="147" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">IN4</text>
                                <text x="86" y="147" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">ENB</text>
                            </g>

                            {/* Active Motion Badges */}
                            {isFwdA && (
                                <g transform="translate(82, 34)">
                                    <circle cx="0" cy="0" r="7" fill="#10b981" />
                                    <text x="0" y="3" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">▲</text>
                                </g>
                            )}
                            {isRevA && (
                                <g transform="translate(82, 34)">
                                    <circle cx="0" cy="0" r="7" fill="#f59e0b" />
                                    <text x="0" y="3" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">▼</text>
                                </g>
                            )}
                            {isFwdB && (
                                <g transform="translate(82, 126)">
                                    <circle cx="0" cy="0" r="7" fill="#10b981" />
                                    <text x="0" y="3" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">▲</text>
                                </g>
                            )}
                            {isRevB && (
                                <g transform="translate(82, 126)">
                                    <circle cx="0" cy="0" r="7" fill="#f59e0b" />
                                    <text x="0" y="3" fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">▼</text>
                                </g>
                            )}
                        </svg>

                        {/* Interactive Wiring Terminals */}
                        {terminals.map(t => (
                            <Fragment key={t.id}>
                                <span
                                    className={`terminal-pin pin-${t.id} ${hoveredTerminal === t.id ? "targeted" : ""}`}
                                    style={{ left: t.x, top: t.y }}
                                    onMouseEnter={() => setHoveredTerminal(t.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, t.id, t.x, t.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, t.x, t.y)}
                                    onClick={(e) => handleTerminalPress(e, t.id, t.x, t.y)}
                                    onDoubleClick={(e) => handleTerminalAction(e, t.x, t.y)}
                                />
                                {hoveredTerminal === t.id && (
                                    <div
                                        className="terminal-hover-tooltip"
                                        style={{ left: t.x, top: t.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}
                                    >
                                        {t.label}
                                    </div>
                                )}
                            </Fragment>
                        ))}
                    </div>
                );
            })()}



            {/* L293D Arduino Motor Driver Shield (V1 / DK Electronics) */}
            {type === "shield-l293d" && (() => {
                const isPowered = isSimulating && Boolean(simState?.isPowered);
                const isM1 = isSimulating && Boolean(simState?.m1);
                const isM2 = isSimulating && Boolean(simState?.m2);
                const isM3 = isSimulating && Boolean(simState?.m3);
                const isM4 = isSimulating && Boolean(simState?.m4);

                const terminals = [
                    { id: "m3_pos", label: "M3+ (Motor 3 +)", x: 10, y: 48 },
                    { id: "m3_neg", label: "M3- (Motor 3 -)", x: 10, y: 70 },
                    { id: "gnd_m34", label: "GND (M3/M4 Ground)", x: 10, y: 92 },
                    { id: "m4_neg", label: "M4- (Motor 4 -)", x: 10, y: 114 },
                    { id: "m4_pos", label: "M4+ (Motor 4 +)", x: 10, y: 136 },
                    { id: "m1_pos", label: "M1+ (Motor 1 +)", x: 250, y: 48 },
                    { id: "m1_neg", label: "M1- (Motor 1 -)", x: 250, y: 70 },
                    { id: "gnd_m12", label: "GND (M1/M2 Ground)", x: 250, y: 92 },
                    { id: "m2_neg", label: "M2- (Motor 2 -)", x: 250, y: 114 },
                    { id: "m2_pos", label: "M2+ (Motor 2 +)", x: 250, y: 136 },
                    { id: "ext_pwr", label: "EXT_PWR (+4.5V~25V Motor Supply)", x: 42, y: 10 },
                    { id: "ext_gnd", label: "GND (External Ground 0V)", x: 66, y: 10 },
                    { id: "srv1_sig", label: "SERVO_1 Signal (Arduino D10)", x: 140, y: 10 },
                    { id: "srv1_5v", label: "SERVO_1 +5V", x: 156, y: 10 },
                    { id: "srv1_gnd", label: "SERVO_1 GND", x: 172, y: 10 },
                    { id: "srv2_sig", label: "SERVO_2 Signal (Arduino D9)", x: 196, y: 10 },
                    { id: "srv2_5v", label: "SERVO_2 +5V", x: 212, y: 10 },
                    { id: "srv2_gnd", label: "SERVO_2 GND", x: 228, y: 10 },
                    { id: "sh_5v", label: "5V (Logic Power In)", x: 44, y: 165 },
                    { id: "sh_gnd", label: "GND (Logic Ground 0V)", x: 62, y: 165 },
                    { id: "d3", label: "D3 (Motor 2 PWM Speed)", x: 108, y: 165 },
                    { id: "d5", label: "D5 (Motor 4 PWM Speed)", x: 128, y: 165 },
                    { id: "d6", label: "D6 (Motor 3 PWM Speed)", x: 148, y: 165 },
                    { id: "d11", label: "D11 (Motor 1 PWM Speed)", x: 168, y: 165 }
                ];

                return (
                    <div
                        className={`l293d-shield-container ${isPowered ? "is-powered" : ""}`}
                        style={{ position: "relative", width: 260, height: 175, userSelect: "none" }}
                    >
                        <svg
                            viewBox="-10 -10 280 195"
                            width="280"
                            height="195"
                            style={{ position: "absolute", left: -10, top: -10, pointerEvents: "auto", cursor: "move" }}
                        >
                            <defs>
                                <linearGradient id="shield-pcb-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#1e40af" />
                                    <stop offset="50%" stopColor="#1d4ed8" />
                                    <stop offset="100%" stopColor="#1e3a8a" />
                                </linearGradient>
                                <linearGradient id="shield-screw-terminal" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="#2563eb" />
                                    <stop offset="50%" stopColor="#1d4ed8" />
                                    <stop offset="100%" stopColor="#1e40af" />
                                </linearGradient>
                                <linearGradient id="shield-screw-terminal-v" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#2563eb" />
                                    <stop offset="50%" stopColor="#1d4ed8" />
                                    <stop offset="100%" stopColor="#1e40af" />
                                </linearGradient>
                                <filter id="shield-led-glow" x="-50%" y="-50%" width="200%" height="200%">
                                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                                    <feMerge>
                                        <feMergeNode in="blur" />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                                <filter id="shield-shadow" x="-10%" y="-10%" width="120%" height="120%">
                                    <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#000000" floodOpacity="0.6" />
                                </filter>
                            </defs>

                            {/* Royal Blue Arduino Shield PCB Profile (260x175) */}
                            <path
                                d="M 12 0 L 248 0 Q 260 0 260 12 L 260 163 Q 260 175 248 175 L 12 175 Q 0 175 0 163 L 0 12 Q 0 0 12 0 Z"
                                fill="url(#shield-pcb-grad)"
                                stroke="#172554"
                                strokeWidth="1.5"
                                filter="url(#shield-shadow)"
                            />

                            {/* Corner Mounting Holes with Solder Rings */}
                            <circle cx="14" cy="14" r="5.5" fill="#1e3a8a" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="14" cy="14" r="3.2" fill="#0f172a" />
                            <circle cx="246" cy="14" r="5.5" fill="#1e3a8a" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="246" cy="14" r="3.2" fill="#0f172a" />
                            <circle cx="14" cy="161" r="5.5" fill="#1e3a8a" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="14" cy="161" r="3.2" fill="#0f172a" />
                            <circle cx="246" cy="161" r="5.5" fill="#1e3a8a" stroke="#cbd5e1" strokeWidth="1.2" />
                            <circle cx="246" cy="161" r="3.2" fill="#0f172a" />

                            {/* Silkscreen Borders & DK Electronics Typography */}
                            <rect x="6" y="6" width="248" height="163" rx="4" fill="none" stroke="#93c5fd" strokeWidth="0.75" strokeDasharray="3 3" opacity="0.6" />
                            <text x="130" y="136" fill="#ffffff" fontSize="7.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle" letterSpacing="0.8">DK Electronics</text>
                            <text x="130" y="146" fill="#bfdbfe" fontSize="5.5" fontFamily="monospace" textAnchor="middle">L293D Motor Control Shield v1.0</text>

                            {/* Left Blue Screw Terminal (5-way: M3+, M3-, GND, M4-, M4+) */}
                            <g>
                                <rect x="-2" y="36" width="22" height="112" rx="2" fill="url(#shield-screw-terminal-v)" stroke="#1e3a8a" strokeWidth="1" />
                                {[48, 70, 92, 114, 136].map((ty, idx) => (
                                    <g key={idx}>
                                        <rect x="3" y={ty - 8} width="14" height="16" rx="1.2" fill="#1e3a8a" />
                                        <circle cx="10" cy={ty} r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                        <line x1="6.5" y1={ty} x2="13.5" y2={ty} stroke="#1e293b" strokeWidth="1.4" />
                                    </g>
                                ))}
                                <text x="24" y="51" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">M3+</text>
                                <text x="24" y="73" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">M3-</text>
                                <text x="24" y="95" fill="#cbd5e1" fontSize="4.8" fontFamily="monospace" fontWeight="bold">GND</text>
                                <text x="24" y="117" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">M4-</text>
                                <text x="24" y="139" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold">M4+</text>
                            </g>

                            {/* Right Blue Screw Terminal (5-way: M1+, M1-, GND, M2-, M2+) */}
                            <g>
                                <rect x="240" y="36" width="22" height="112" rx="2" fill="url(#shield-screw-terminal-v)" stroke="#1e3a8a" strokeWidth="1" />
                                {[48, 70, 92, 114, 136].map((ty, idx) => (
                                    <g key={idx}>
                                        <rect x="243" y={ty - 8} width="14" height="16" rx="1.2" fill="#1e3a8a" />
                                        <circle cx="250" cy={ty} r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                        <line x1="246.5" y1={ty} x2="253.5" y2={ty} stroke="#1e293b" strokeWidth="1.4" />
                                    </g>
                                ))}
                                <text x="236" y="51" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="end">M1+</text>
                                <text x="236" y="73" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="end">M1-</text>
                                <text x="236" y="95" fill="#cbd5e1" fontSize="4.8" fontFamily="monospace" fontWeight="bold" textAnchor="end">GND</text>
                                <text x="236" y="117" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="end">M2-</text>
                                <text x="236" y="139" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="end">M2+</text>
                            </g>

                            {/* Top EXT_PWR Blue Screw Terminal (2-way: + and -) */}
                            <g>
                                <rect x="30" y="-2" width="48" height="22" rx="2" fill="url(#shield-screw-terminal)" stroke="#1e3a8a" strokeWidth="1" />
                                <rect x="33" y="3" width="18" height="14" rx="1.2" fill="#1e3a8a" />
                                <rect x="57" y="3" width="18" height="14" rx="1.2" fill="#1e3a8a" />
                                <circle cx="42" cy="10" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="38.5" y1="10" x2="45.5" y2="10" stroke="#1e293b" strokeWidth="1.4" />
                                <circle cx="66" cy="10" r="4.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                                <line x1="62.5" y1="10" x2="69.5" y2="10" stroke="#1e293b" strokeWidth="1.4" />
                                <text x="42" y="27" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">+</text>
                                <text x="66" y="27" fill="#ffffff" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">-</text>
                                <text x="54" y="34" fill="#93c5fd" fontSize="4.5" fontFamily="monospace" textAnchor="middle">EXT_PWR</text>
                            </g>

                            {/* PROMINENT BRIGHT YELLOW PWR JUMPER CAP */}
                            <g>
                                <rect x="86" y="6" width="12" height="18" rx="2" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
                                <line x1="88" y1="11" x2="96" y2="11" stroke="#a16207" strokeWidth="1" />
                                <line x1="88" y1="15" x2="96" y2="15" stroke="#a16207" strokeWidth="1" />
                                <line x1="88" y1="19" x2="96" y2="19" stroke="#a16207" strokeWidth="1" />
                                <text x="92" y="32" fill="#fef08a" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">PWR</text>
                            </g>

                            {/* 3x Vertical DIP-16 ICs in Sockets (L293D, 74HC595, L293D) */}
                            <g>
                                <rect x="48" y="42" width="24" height="78" rx="2.5" fill="#09090b" stroke="#334155" strokeWidth="1.2" />
                                <circle cx="60" cy="45" r="3" fill="#1e293b" />
                                <text x="60" y="82" fill="#e2e8f0" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle" transform="rotate(-90 60 82)">L293D</text>
                                {[...Array(8)].map((_, i) => (
                                    <g key={i}>
                                        <rect x="44" y={46 + i * 9} width="5" height="3" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                                        <rect x="71" y={46 + i * 9} width="5" height="3" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                                    </g>
                                ))}
                            </g>

                            <g>
                                <rect x="118" y="42" width="24" height="78" rx="2.5" fill="#09090b" stroke="#334155" strokeWidth="1.2" />
                                <circle cx="130" cy="45" r="3" fill="#1e293b" />
                                <text x="130" y="82" fill="#94a3b8" fontSize="5.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle" transform="rotate(-90 130 82)">74HC595N</text>
                                {[...Array(8)].map((_, i) => (
                                    <g key={i}>
                                        <rect x="114" y={46 + i * 9} width="5" height="3" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                                        <rect x="141" y={46 + i * 9} width="5" height="3" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                                    </g>
                                ))}
                            </g>

                            <g>
                                <rect x="188" y="42" width="24" height="78" rx="2.5" fill="#09090b" stroke="#334155" strokeWidth="1.2" />
                                <circle cx="200" cy="45" r="3" fill="#1e293b" />
                                <text x="200" y="82" fill="#e2e8f0" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle" transform="rotate(-90 200 82)">L293D</text>
                                {[...Array(8)].map((_, i) => (
                                    <g key={i}>
                                        <rect x="184" y={46 + i * 9} width="5" height="3" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                                        <rect x="211" y={46 + i * 9} width="5" height="3" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                                    </g>
                                ))}
                            </g>

                            {/* Green 3mm Power LED */}
                            <g>
                                <circle cx="94" cy="70" r="4.2" fill="#064e3b" stroke="#065f46" strokeWidth="0.8" />
                                <circle
                                    cx="94"
                                    cy="70"
                                    r={isPowered ? 4 : 3}
                                    fill={isPowered ? "#22c55e" : "#15803d"}
                                    filter={isPowered ? "url(#shield-led-glow)" : "none"}
                                />
                                <text x="94" y="84" fill={isPowered ? "#86efac" : "#6ee7b7"} fontSize="4.2" fontFamily="monospace" textAnchor="middle">PWR</text>
                            </g>

                            {/* Filter Capacitors */}
                            <g>
                                <circle cx="94" cy="44" r="8" fill="#09090b" stroke="#64748b" strokeWidth="0.8" />
                                <circle cx="94" cy="44" r="6" fill="#cbd5e1" />
                                <line x1="90" y1="44" x2="98" y2="44" stroke="#475569" strokeWidth="0.8" />
                                <line x1="94" y1="40" x2="94" y2="48" stroke="#475569" strokeWidth="0.8" />

                                <circle cx="166" cy="44" r="8" fill="#09090b" stroke="#64748b" strokeWidth="0.8" />
                                <circle cx="166" cy="44" r="6" fill="#cbd5e1" />
                                <line x1="162" y1="44" x2="170" y2="44" stroke="#475569" strokeWidth="0.8" />
                                <line x1="166" y1="40" x2="166" y2="48" stroke="#475569" strokeWidth="0.8" />
                            </g>

                            {/* Tactile Reset Button */}
                            <g>
                                <rect x="110" y="6" width="14" height="14" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.8" />
                                <circle cx="117" cy="13" r="4.2" fill="#ef4444" stroke="#b91c1c" strokeWidth="0.6" />
                                <text x="117" y="26" fill="#e2e8f0" fontSize="4.2" fontFamily="monospace" textAnchor="middle">RST</text>
                            </g>

                            {/* 2x 3-Pin Servo Headers (Top Right - 16px spacing, well inside 260px board) */}
                            <g>
                                <rect x="132" y="3" width="48" height="14" rx="1.5" fill="#09090b" stroke="#27272a" strokeWidth="0.8" />
                                <rect x="188" y="3" width="48" height="14" rx="1.5" fill="#09090b" stroke="#27272a" strokeWidth="0.8" />
                                {[140, 156, 172, 196, 212, 228].map((hx, idx) => (
                                    <g key={idx}>
                                        <rect x={hx - 2.5} y="7" width="5" height="5" fill="#fbbf24" stroke="#d97706" strokeWidth="0.5" />
                                        <circle cx={hx} cy="9.5" r="1.3" fill="#78350f" />
                                    </g>
                                ))}
                                <text x="156" y="25" fill="#fbbf24" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">SERVO_1</text>
                                <text x="212" y="25" fill="#fbbf24" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">SERVO_2</text>
                            </g>

                            {/* Bottom Header Pins (5V, GND, D3, D5, D6, D11 - 18-20px spacing) */}
                            <g>
                                <rect x="34" y="158" width="144" height="14" rx="1.5" fill="#09090b" stroke="#27272a" strokeWidth="0.8" />
                                {[44, 62, 108, 128, 148, 168].map((hx, idx) => (
                                    <g key={idx}>
                                        <rect x={hx - 2.5} y="162" width="5" height="5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.5" />
                                        <circle cx={hx} cy="164.5" r="1.3" fill="#475569" />
                                    </g>
                                ))}
                                <text x="44" y="154" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">5V</text>
                                <text x="62" y="154" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">GND</text>
                                <text x="108" y="154" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">D3</text>
                                <text x="128" y="154" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">D5</text>
                                <text x="148" y="154" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">D6</text>
                                <text x="168" y="154" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">D11</text>
                            </g>

                            {/* Active Motor Run Badges */}
                            {isM1 && <circle cx="230" cy="60" r="5" fill="#10b981" filter="url(#shield-led-glow)" />}
                            {isM2 && <circle cx="230" cy="124" r="5" fill="#10b981" filter="url(#shield-led-glow)" />}
                            {isM3 && <circle cx="30" cy="60" r="5" fill="#10b981" filter="url(#shield-led-glow)" />}
                            {isM4 && <circle cx="30" cy="124" r="5" fill="#10b981" filter="url(#shield-led-glow)" />}
                        </svg>

                        {/* Interactive Wiring Terminals */}
                        {terminals.map(t => (
                            <Fragment key={t.id}>
                                <span
                                    className={`terminal-pin pin-${t.id} ${hoveredTerminal === t.id ? "targeted" : ""}`}
                                    style={{ left: t.x, top: t.y }}
                                    onMouseEnter={() => setHoveredTerminal(t.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, t.id, t.x, t.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, t.x, t.y)}
                                    onClick={(e) => handleTerminalPress(e, t.id, t.x, t.y)}
                                    onDoubleClick={(e) => handleTerminalAction(e, t.x, t.y)}
                                />
                                {hoveredTerminal === t.id && (
                                    <div
                                        className="terminal-hover-tooltip"
                                        style={{ left: t.x, top: t.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)` }}
                                    >
                                        {t.label}
                                    </div>
                                )}
                            </Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* KEYPAD 4x4 (192x256) */}
            {type === "keypad-4x4" && (() => {
                const lastKey = component?.lastKeypadKey || "--";
                const rows = [
                    ["1", "2", "3", "A"],
                    ["4", "5", "6", "B"],
                    ["7", "8", "9", "C"],
                    ["*", "0", "#", "D"]
                ];
                const pins = ["R1", "R2", "R3", "R4", "C1", "C2", "C3", "C4"].map((label, idx) => ({
                    id: label.toLowerCase(),
                    name: label,
                    x: 40 + idx * 16,
                    y: 256
                }));
                return (
                    <div style={{ width: 192, height: 256, position: "relative", userSelect: "none" }}>
                        {/* Membrane Pad Body */}
                        <div style={{
                            width: 192,
                            height: 204,
                            background: "linear-gradient(160deg, #18181b 0%, #09090b 100%)",
                            border: "3px solid #e2e8f0",
                            borderRadius: 14,
                            padding: 12,
                            boxSizing: "border-box",
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                            boxShadow: "0 3px 6px rgba(0,0,0,0.18)"
                        }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7, flex: 1 }}>
                                {rows.flat().map((k) => {
                                    const isRed = ["A", "B", "C", "D", "*", "#"].includes(k);
                                    const isPressed = lastKey === k;
                                    return (
                                        <button
                                            key={k}
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onUpdate && onUpdate({ lastKeypadKey: k, lastKeypadTime: Date.now() });
                                            }}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            style={{
                                                background: isRed ? "linear-gradient(180deg, #f87171, #dc2626)" : "linear-gradient(180deg, #7dd3fc, #0284c7)",
                                                border: isPressed ? "2px solid #fde047" : "1.5px solid rgba(255,255,255,0.45)",
                                                borderRadius: 8,
                                                color: "#ffffff",
                                                fontSize: 16,
                                                fontWeight: 900,
                                                fontFamily: "monospace",
                                                cursor: "pointer",
                                                boxShadow: isPressed ? "0 0 10px rgba(250,204,21,0.8)" : "0 3px 6px rgba(0,0,0,0.4)",
                                                transform: isPressed ? "scale(0.95)" : "scale(1)",
                                                transition: "all 0.12s ease"
                                            }}
                                        >
                                            {k}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                        {/* Ribbon Cable & 8-Pin Header */}
                        <svg viewBox="0 0 192 52" width="192" height="52" style={{ display: "block" }}>
                            {pins.map((p, idx) => (
                                <g key={p.id}>
                                    <line x1={p.x} y1="0" x2={p.x} y2="38" stroke={idx < 4 ? "#eab308" : "#cbd5e1"} strokeWidth="2.5" opacity="0.85" />
                                    <line x1={p.x} y1="38" x2={p.x} y2="52" stroke="#94a3b8" strokeWidth="2.4" />
                                </g>
                            ))}
                            <rect x="28" y="32" width="136" height="14" rx="2" fill="#09090b" stroke="#334155" strokeWidth="1" />
                            <text x="96" y="42" fill="#38bdf8" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                                KEY: {lastKey}
                            </text>
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* FORCE SENSOR FSR-402 (48x176) */}
            {type === "sensor-force" && (() => {
                const forceN = component?.force != null ? Number(component.force) : 2.5;
                const pressurePct = Math.min(100, (forceN / 10) * 100);
                const pins = [
                    { id: "term1", name: "Terminal 1", x: 16, y: 176 },
                    { id: "term2", name: "Terminal 2", x: 32, y: 176 }
                ];
                return (
                    <div style={{ width: 48, height: 176, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 48 176" width="48" height="176" style={{ display: "block", overflow: "visible" }}>
                            {/* Round Sensing Pad */}
                            <circle cx="24" cy="24" r="22" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                            <circle cx="24" cy="24" r="17" fill="#0f172a" stroke="#475569" strokeWidth="0.8" />
                            {[8, 12, 16, 20, 24, 28, 32, 36, 40].map(y => (
                                <line key={y} x1="10" y1={y} x2="38" y2={y} stroke="#64748b" strokeWidth="0.7" opacity="0.5" />
                            ))}
                            {forceN > 0 && (
                                <circle cx="24" cy="24" r={6 + (pressurePct / 100) * 12} fill="rgba(56, 189, 248, 0.25)" stroke="#38bdf8" strokeWidth="1" />
                            )}
                            {/* Conductive Tail */}
                            <rect x="17" y="45" width="14" height="108" fill="#99f6e4" opacity="0.7" stroke="#0d9488" strokeWidth="0.8" />
                            <line x1="21" y1="45" x2="21" y2="153" stroke="#cbd5e1" strokeWidth="2" />
                            <line x1="27" y1="45" x2="27" y2="153" stroke="#cbd5e1" strokeWidth="2" />
                            <rect x="13" y="148" width="22" height="10" rx="1.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                            <line x1="16" y1="158" x2="16" y2="176" stroke="#cbd5e1" strokeWidth="2.4" />
                            <line x1="32" y1="158" x2="32" y2="176" stroke="#cbd5e1" strokeWidth="2.4" />
                        </svg>
                        <div
                            style={{ position: "absolute", top: 4, left: 54, width: 76, background: "rgba(9,13,22,0.9)", padding: "3px 6px", borderRadius: 6, border: "1px solid rgba(56,189,248,0.35)" }}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div style={{ fontSize: 8, fontFamily: "monospace", color: "#38bdf8", fontWeight: 700 }}>{forceN.toFixed(1)} N</div>
                            <input type="range" min="0" max="10" step="0.5" value={forceN} onChange={(e) => onUpdate && onUpdate({ force: Number(e.target.value) })} style={{ width: "100%", height: 4, accentColor: "#38bdf8" }} />
                        </div>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* FLEX SENSOR (32x192) */}
            {type === "sensor-flex" && (() => {
                const bendDeg = component?.bendAngle != null ? Number(component.bendAngle) : 15;
                const curveOffset = Math.round((bendDeg / 90) * 14);
                const pins = [
                    { id: "term1", name: "Terminal 1", x: 8, y: 192 },
                    { id: "term2", name: "Terminal 2", x: 24, y: 192 }
                ];
                return (
                    <div style={{ width: 32, height: 192, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 32 192" width="32" height="192" style={{ display: "block", overflow: "visible" }}>
                            <path
                                d={`M ${10 + curveOffset} 6 Q 10 90, 10 168 L 22 168 Q 22 90, ${22 + curveOffset} 6 Z`}
                                fill="#d97706"
                                stroke="#92400e"
                                strokeWidth="1.2"
                            />
                            {Array.from({ length: 16 }).map((_, i) => {
                                const y = 16 + i * 9;
                                const xOff = Math.round(curveOffset * (1 - i / 16));
                                return <rect key={i} x={12 + xOff} y={y} width="8" height="4" rx="0.6" fill="#09090b" />;
                            })}
                            <rect x="7" y="164" width="18" height="10" rx="1.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                            <line x1="8" y1="174" x2="8" y2="192" stroke="#cbd5e1" strokeWidth="2.4" />
                            <line x1="24" y1="174" x2="24" y2="192" stroke="#cbd5e1" strokeWidth="2.4" />
                        </svg>
                        <div
                            style={{ position: "absolute", top: 6, left: 38, width: 72, background: "rgba(9,13,22,0.9)", padding: "3px 6px", borderRadius: 6, border: "1px solid rgba(245,158,11,0.35)" }}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div style={{ fontSize: 8, fontFamily: "monospace", color: "#fbbf24", fontWeight: 700 }}>{bendDeg}° flex</div>
                            <input type="range" min="0" max="90" step="5" value={bendDeg} onChange={(e) => onUpdate && onUpdate({ bendAngle: Number(e.target.value) })} style={{ width: "100%", height: 4, accentColor: "#f59e0b" }} />
                        </div>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* RGB LED COMMON CATHODE (Photorealistic 5mm Parabolic Bullet Dome + 4 Compact Bent Metallic Leads) */}
            {type === "led-rgb" && (() => {
                const isOverloaded = Boolean(isSimulating && simState?.isOverloaded);
                const rgbColor = simState?.rgbColor || (isSimulating && simState?.isOn ? (simState.color || "#a855f7") : null);
                const intensity = simState?.intensity != null ? Number(simState.intensity) : 0.85;
                const isLit = Boolean(isSimulating && !isOverloaded && rgbColor && intensity > 0);
                const pins = [
                    { id: "r", name: "Red (+)", x: 0, y: 48 },
                    { id: "gnd", name: "Cathode (GND)", x: 16, y: 48 },
                    { id: "g", name: "Green (+)", x: 32, y: 48 },
                    { id: "b", name: "Blue (+)", x: 48, y: 48 }
                ];
                return (
                    <div className={`led-container ${isLit ? "is-lit is-bright" : ""} ${isOverloaded ? "is-overloaded" : ""}`} style={{ width: 48, height: 48, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 48 48" width="48" height="48" style={{ display: "block", overflow: "visible" }}>
                            <defs>
                                <linearGradient id={`rgb-lead-grad-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#94a3b8" />
                                    <stop offset="40%" stopColor="#f8fafc" />
                                    <stop offset="100%" stopColor="#64748b" />
                                </linearGradient>
                                <radialGradient id={`rgb-dome-${id}`} cx="38%" cy="28%" r="68%">
                                    <stop offset="0%" stopColor={isLit ? "#ffffff" : "#f8fafc"} stopOpacity={isLit ? Math.min(1, 0.72 + 0.28 * intensity) : 0.78} />
                                    <stop offset="45%" stopColor={isLit ? rgbColor : "#e2e8f0"} stopOpacity={isLit ? Math.min(0.95, 0.5 + 0.45 * intensity) : 0.35} />
                                    <stop offset="100%" stopColor={isOverloaded ? "#18181b" : (isLit ? rgbColor : "#94a3b8")} stopOpacity="0.88" />
                                </radialGradient>
                                <radialGradient id={`rgb-halo-${id}`} cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor={rgbColor || "#ffffff"} stopOpacity={0.75 * intensity} />
                                    <stop offset="50%" stopColor={rgbColor || "#ffffff"} stopOpacity={0.3 * intensity} />
                                    <stop offset="100%" stopColor={rgbColor || "#ffffff"} stopOpacity="0" />
                                </radialGradient>
                            </defs>

                            {isLit && (
                                <>
                                    <circle cx="24" cy="14" r={24 + 14 * intensity} fill={`url(#rgb-halo-${id})`} />
                                    <circle cx="24" cy="16" r={6 + 4 * intensity} fill="#ffffff" opacity={0.48 * intensity} />
                                </>
                            )}

                            {/* 4 Compact Bent Metallic Silver Leads Staying in Straight Line */}
                            <path d="M 15 30 L 15 37 L 0 41 L 0 48" fill="none" stroke={`url(#rgb-lead-grad-${id})`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M 21 30 L 21 38 L 16 41 L 16 48" fill="none" stroke={`url(#rgb-lead-grad-${id})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M 27 30 L 27 38 L 32 41 L 32 48" fill="none" stroke={`url(#rgb-lead-grad-${id})`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M 33 30 L 33 37 L 48 41 L 48 48" fill="none" stroke={`url(#rgb-lead-grad-${id})`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

                            {/* Internal Lead Frame + Triple Semiconductor Die + Gold Bond Wires */}
                            <g className="led-internal-frame" opacity={isOverloaded ? 0.35 : 0.78}>
                                <path d="M 15 28 L 17 17 M 21 28 L 21 15 L 27 15 L 27 28 M 33 28 L 31 17" stroke={`url(#rgb-lead-grad-${id})`} strokeWidth="1.3" fill="none" />
                                <rect x="19" y="13.5" width="2" height="2" rx="0.3" fill={isLit ? "#ffffff" : "#ef4444"} />
                                <rect x="23" y="13.5" width="2" height="2" rx="0.3" fill={isLit ? "#ffffff" : "#22c55e"} />
                                <rect x="27" y="13.5" width="2" height="2" rx="0.3" fill={isLit ? "#ffffff" : "#3b82f6"} />
                                {!isOverloaded && (
                                    <path d="M 17 17 Q 18 11 20 14 M 31 17 Q 30 11 28 14" stroke="#f59e0b" strokeWidth="0.6" fill="none" />
                                )}
                            </g>

                            {/* Base Collar / Flange */}
                            <path
                                d="M 10 30 L 38 30 L 40 28 L 40 26 L 10 26 Z"
                                fill={isOverloaded ? "#27272a" : `url(#rgb-dome-${id})`}
                                stroke={isOverloaded ? "#3f3f46" : "#94a3b8"}
                                strokeWidth="0.7"
                            />

                            {/* Cylindrical Body + Parabolic Bullet Dome */}
                            <path
                                className="led-dome-path"
                                d="M 11 26 L 11 14 C 11 2 24 0 24 0 C 24 0 37 2 37 14 L 37 26 Z"
                                fill={isOverloaded ? "#18181b" : `url(#rgb-dome-${id})`}
                                stroke={isOverloaded ? "#27272a" : (isLit ? "#ffffff" : "#94a3b8")}
                                strokeWidth={isLit ? "1" : "0.75"}
                                style={isLit ? { filter: `drop-shadow(0 0 10px ${rgbColor})` } : undefined}
                            />

                            {/* Specular Curved Glass Highlight */}
                            {!isOverloaded && (
                                <path
                                    d="M 14 23 L 14 14 C 14 7 19 3 23 2"
                                    stroke="rgba(255, 255, 255, 0.78)"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    fill="none"
                                />
                            )}

                            {/* Overload Burnout Cracks */}
                            {isOverloaded && (
                                <g className="led-blast-cracks">
                                    <circle cx="24" cy="15" r="8" fill="rgba(0,0,0,0.72)" />
                                    <path d="M 21 5 L 23 13 L 19 19 L 25 25" stroke="#71717a" strokeWidth="1.1" strokeLinecap="round" fill="none" />
                                    <path d="M 23 13 L 29 10 L 31 17" stroke="#52525b" strokeWidth="0.9" strokeLinecap="round" fill="none" />
                                </g>
                            )}
                        </svg>
                        {isOverloaded && (
                            <div className="led-blast-effects" style={{ left: 24, top: 15 }}>
                                <div className="blast-flash-starburst"></div>
                                <div className="blast-smoke-cloud smoke-1"></div>
                                <div className="blast-smoke-cloud smoke-2"></div>
                                <div className="blast-smoke-cloud smoke-3"></div>
                                <div className="blast-sparks-ring"></div>
                            </div>
                        )}
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* RELAY SPDT 5V (80x48) */}
            {type === "relay-spdt" && (() => {
                const isEnergized = Boolean(isSimulating && (simState?.isEnergized || simState?.isPowered));
                const pins = [
                    { id: "coil1", name: "Coil 1", x: 16, y: 0 },
                    { id: "coil2", name: "Coil 2", x: 64, y: 0 },
                    { id: "nc", name: "NC (Normally Closed)", x: 16, y: 48 },
                    { id: "com", name: "COM (Common)", x: 40, y: 48 },
                    { id: "no", name: "NO (Normally Open)", x: 64, y: 48 }
                ];
                return (
                    <div style={{ width: 80, height: 48, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 80 48" width="80" height="48" style={{ display: "block", filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.16))" }}>
                            <rect x="2" y="4" width="76" height="40" rx="4" fill="#18181b" stroke={isEnergized ? "#22c55e" : "#3f3f46"} strokeWidth="1.5" />
                            <text x="26" y="18" fill="#e2e8f0" fontSize="7" fontFamily="monospace" fontWeight="900">LU-5-R</text>
                            <text x="26" y="27" fill="#94a3b8" fontSize="5" fontFamily="monospace">5V DC / 10A</text>
                            {/* Schematic Armature Diagram */}
                            <line x1="16" y1="36" x2="28" y2="36" stroke="#64748b" strokeWidth="1.2" />
                            <line x1="64" y1="36" x2="52" y2="36" stroke="#64748b" strokeWidth="1.2" />
                            <line x1="40" y1="38" x2={isEnergized ? "54" : "26"} y2="33" stroke={isEnergized ? "#4ade80" : "#facc15"} strokeWidth="1.8" strokeLinecap="round" />
                            {pins.map(p => (
                                <circle key={p.id} cx={p.x} cy={p.y === 0 ? 4 : 44} r="2.5" fill="#ca8a04" />
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, ${p.y === 0 ? "-100%) translateY(-6px)" : "8px)"} rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* DIP SWITCH 6-POS (96x64) */}
            {type === "dip-switch-6" && (() => {
                const states = Array.isArray(component?.dipStates) ? component.dipStates : [false, false, false, false, false, false];
                const pins = [];
                for (let i = 0; i < 6; i++) {
                    pins.push({ id: `in${i + 1}`, name: `SW${i + 1} Top`, x: 8 + i * 16, y: 0 });
                    pins.push({ id: `out${i + 1}`, name: `SW${i + 1} Bottom`, x: 8 + i * 16, y: 64 });
                }
                return (
                    <div style={{ width: 96, height: 64, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 96 64" width="96" height="64" style={{ display: "block" }}>
                            {pins.map(p => (
                                <line key={p.id} x1={p.x} y1={p.y === 0 ? 0 : 54} x2={p.x} y2={p.y === 0 ? 10 : 64} stroke="#cbd5e1" strokeWidth="2.4" />
                            ))}
                            <rect x="2" y="10" width="92" height="44" rx="4" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" />
                            <text x="6" y="18" fill="#fecaca" fontSize="5" fontFamily="monospace" fontWeight="bold">ON</text>
                            {[0, 1, 2, 3, 4, 5].map(i => {
                                const isOn = Boolean(states[i]);
                                const sx = 5 + i * 16;
                                return (
                                    <g
                                        key={i}
                                        style={{ cursor: "pointer" }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const next = [...states];
                                            next[i] = !next[i];
                                            onUpdate && onUpdate({ dipStates: next });
                                        }}
                                        onMouseDown={(e) => e.stopPropagation()}
                                    >
                                        <rect x={sx} y="20" width="8" height="24" rx="1.2" fill="#7f1d1d" />
                                        <rect x={sx + 0.8} y={isOn ? 21 : 33} width="6.4" height="10" rx="1" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.5" />
                                        <text x={sx + 4} y="51" fill="#fecaca" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{i + 1}</text>
                                    </g>
                                );
                            })}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, ${p.y === 0 ? "-100%) translateY(-6px)" : "8px)"} rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* VIBRATION MOTOR COIN (48x96) */}
            {type === "motor-vibration" && (() => {
                const isBuzzing = Boolean(isSimulating && (simState?.isSpinning || simState?.isPowered));
                const pins = [
                    { id: "pos", name: "+ (Red)", x: 16, y: 96 },
                    { id: "neg", name: "- (Black)", x: 32, y: 96 }
                ];
                return (
                    <div style={{ width: 48, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 48 96" width="48" height="96" style={{ display: "block", overflow: "visible" }}>
                            {isBuzzing && (
                                <g>
                                    <circle cx="24" cy="28" r="24" fill="none" stroke="#38bdf8" strokeWidth="1.4" opacity="0.7">
                                        <animate attributeName="r" values="21;31" dur="0.5s" repeatCount="indefinite" />
                                        <animate attributeName="opacity" values="0.8;0" dur="0.5s" repeatCount="indefinite" />
                                    </circle>
                                </g>
                            )}
                            <g>
                                {isBuzzing && (
                                    <animateTransform attributeName="transform" type="translate" values="-1.5,0;1.5,0;-1.5,0" dur="0.08s" repeatCount="indefinite" />
                                )}
                                <circle cx="24" cy="28" r="21" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.6" />
                                <circle cx="24" cy="28" r="14" fill="#94a3b8" stroke="#475569" strokeWidth="0.8" />
                                <circle cx="24" cy="28" r="4" fill="#334155" />
                            </g>
                            <path d="M 20 49 L 16 96" stroke="#ef4444" strokeWidth="2.4" fill="none" />
                            <path d="M 28 49 L 32 96" stroke="#1e293b" strokeWidth="2.4" fill="none" />
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* INDUCTOR 1mH (64x24) */}
            {type === "inductor" && (() => {
                const pins = [
                    { id: "term1", name: "Terminal 1", x: 0, y: 12 },
                    { id: "term2", name: "Terminal 2", x: 64, y: 12 }
                ];
                return (
                    <div style={{ width: 64, height: 24, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 64 24" width="64" height="24" style={{ display: "block" }}>
                            <line x1="0" y1="12" x2="64" y2="12" stroke="#cbd5e1" strokeWidth="2.4" />
                            <rect x="12" y="5" width="40" height="14" rx="4" fill="#78350f" stroke="#b45309" strokeWidth="1" />
                            {[16, 21, 26, 31, 36, 41, 46].map(x => (
                                <line key={x} x1={x} y1="5" x2={x + 2} y2="19" stroke="#f59e0b" strokeWidth="2" />
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}




            {/* WS2812B NEOPIXEL STRIP 8-LED (192x54) */}
            {type === "neopixel-strip" && (() => {
                const pixels = Array.isArray(component?.neopixelColors) ? component.neopixelColors : [];
                const pins = [
                    { id: "gnd", name: "GND", x: 8, y: 13 },
                    { id: "vcc", name: "5V VCC", x: 8, y: 27 },
                    { id: "din", name: "DIN (Data In)", x: 8, y: 41 },
                    { id: "dout", name: "DOUT (Data Out)", x: 184, y: 27 }
                ];
                return (
                    <div style={{ width: 192, height: 54, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 192 54" width="192" height="54" style={{ display: "block" }}>
                            <rect x="0" y="3" width="192" height="48" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
                            <rect x="3" y="6" width="186" height="42" rx="2.5" fill="none" stroke="#475569" strokeWidth="0.6" strokeDasharray="3 2" />
                            {/* Copper solder pads */}
                            {[13, 27, 41].map((py, idx) => (
                                <circle key={idx} cx="8" cy={py} r="4" fill="#fbbf24" stroke="#b45309" strokeWidth="0.8" />
                            ))}
                            <circle cx="184" cy="27" r="4" fill="#fbbf24" stroke="#b45309" strokeWidth="0.8" />
                            {/* 8x WS2812B 5050 SMD RGB LEDs */}
                            {Array.from({ length: 8 }).map((_, i) => {
                                const px = 22 + i * 19.5;
                                const col = isSimulating && pixels[i] ? pixels[i] : null;
                                return (
                                    <g key={i}>
                                        <rect x={px} y="15" width="16" height="24" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.9" />
                                        <circle cx={px + 8} cy="27" r="5.5" fill={col || "#334155"} stroke="#64748b" strokeWidth="0.7" />
                                        {col && <circle cx={px + 8} cy="27" r="8" fill={col} opacity="0.35" />}
                                    </g>
                                );
                            })}
                            <text x="96" y="12" fill="#94a3b8" fontSize="4.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">WS2812B 8-BIT NEOPIXEL</text>
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, -100%) translateY(-6px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* LORA SX1278 / RFM95 TRANSCEIVER (136x96) */}
            {type === "module-lora" && (() => {
                const pins = [
                    { id: "vcc", name: "VCC (3.3V)", x: 12, y: 88 },
                    { id: "gnd", name: "GND", x: 28, y: 88 },
                    { id: "nss", name: "NSS / CS", x: 44, y: 88 },
                    { id: "sck", name: "SCK", x: 60, y: 88 },
                    { id: "mosi", name: "MOSI", x: 76, y: 88 },
                    { id: "miso", name: "MISO", x: 92, y: 88 },
                    { id: "rst", name: "RST", x: 108, y: 88 },
                    { id: "dio0", name: "DIO0", x: 124, y: 88 }
                ];
                return (
                    <div style={{ width: 136, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 136 96" width="136" height="96" style={{ display: "block", overflow: "visible" }}>
                            {/* SMA Brass Antenna Connector + Whip */}
                            <rect x="58" y="-14" width="20" height="16" rx="2" fill="#d97706" stroke="#92400e" strokeWidth="1" />
                            <rect x="64" y="-34" width="8" height="22" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                            {/* Dark Purple/Blue LoRa PCB */}
                            <rect x="0" y="0" width="136" height="96" rx="6" fill="#312e81" stroke="#4338ca" strokeWidth="1.5" />
                            {/* Silver RF Shielding Can */}
                            <rect x="28" y="14" width="80" height="50" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
                            <rect x="33" y="19" width="70" height="40" rx="2" fill="#e2e8f0" />
                            <text x="68" y="36" fill="#1e293b" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">SX1278</text>
                            <text x="68" y="47" fill="#475569" fontSize="5.5" fontFamily="monospace" textAnchor="middle">LoRa 433/915MHz</text>
                            {/* Status LED */}
                            <circle cx="16" cy="20" r="3" fill={isSimulating ? "#22c55e" : "#14532d"} />
                            {/* 8-Pin Header */}
                            <rect x="5" y="81" width="126" height="12" rx="2" fill="#09090b" />
                            {pins.map((p) => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.6" fill="#fbbf24" />
                                    <text x={p.x} y="78" fill="#e0e7ff" fontSize="4.2" fontFamily="monospace" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* NRF24L01+ 2.4GHZ RF TRANSCEIVER (128x84) */}
            {type === "module-nrf24" && (() => {
                const pins = [
                    { id: "vcc", name: "VCC (3.3V)", x: 10, y: 76 },
                    { id: "gnd", name: "GND", x: 25, y: 76 },
                    { id: "ce", name: "CE", x: 40, y: 76 },
                    { id: "csn", name: "CSN", x: 55, y: 76 },
                    { id: "sck", name: "SCK", x: 70, y: 76 },
                    { id: "mosi", name: "MOSI", x: 85, y: 76 },
                    { id: "miso", name: "MISO", x: 100, y: 76 },
                    { id: "irq", name: "IRQ", x: 115, y: 76 }
                ];
                return (
                    <div style={{ width: 128, height: 84, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 128 84" width="128" height="84" style={{ display: "block" }}>
                            <rect x="0" y="0" width="128" height="84" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.4" />
                            {/* Gold PCB Meander Trace Antenna */}
                            <path d="M 14 14 L 14 6 L 28 6 L 28 16 L 42 16 L 42 6 L 56 6 L 56 16 L 70 16 L 70 6 L 84 6 L 84 14" fill="none" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="square" />
                            {/* nRF24L01 QFN IC & 16MHz Crystal */}
                            <rect x="26" y="28" width="28" height="28" rx="2" fill="#18181b" stroke="#475569" strokeWidth="1" />
                            <text x="40" y="44" fill="#cbd5e1" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">nRF24L01</text>
                            <rect x="66" y="32" width="26" height="16" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                            <text x="79" y="42" fill="#1e293b" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">16.000</text>
                            <circle cx="108" cy="36" r="3" fill={isSimulating ? "#38bdf8" : "#1e293b"} />
                            {/* 8-Pin Header */}
                            <rect x="4" y="69" width="120" height="11" rx="2" fill="#020617" />
                            {pins.map((p) => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.4" fill="#fbbf24" />
                                    <text x={p.x} y="66" fill="#94a3b8" fontSize="4" fontFamily="monospace" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* MCP2515 CAN BUS TRANSCEIVER (144x88) */}
            {type === "module-can" && (() => {
                const pins = [
                    { id: "vcc", name: "VCC (5V)", x: 14, y: 80 },
                    { id: "gnd", name: "GND", x: 30, y: 80 },
                    { id: "cs", name: "CS", x: 46, y: 80 },
                    { id: "so", name: "SO / MISO", x: 62, y: 80 },
                    { id: "si", name: "SI / MOSI", x: 78, y: 80 },
                    { id: "sck", name: "SCK", x: 94, y: 80 },
                    { id: "int", name: "INT", x: 110, y: 80 },
                    { id: "canh", name: "CANH (CAN High)", x: 134, y: 28 },
                    { id: "canl", name: "CANL (CAN Low)", x: 134, y: 56 }
                ];
                return (
                    <div style={{ width: 144, height: 88, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 144 88" width="144" height="88" style={{ display: "block" }}>
                            <rect x="0" y="0" width="144" height="88" rx="5" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.5" />
                            {/* MCP2515 & TJA1050 ICs */}
                            <rect x="16" y="18" width="38" height="22" rx="2" fill="#18181b" stroke="#475569" strokeWidth="1" />
                            <text x="35" y="31" fill="#e2e8f0" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MCP2515</text>
                            <rect x="64" y="20" width="24" height="18" rx="2" fill="#18181b" stroke="#475569" strokeWidth="1" />
                            <text x="76" y="31" fill="#94a3b8" fontSize="4.2" fontFamily="monospace" textAnchor="middle">TJA1050</text>
                            {/* 8MHz Crystal */}
                            <rect x="22" y="46" width="24" height="12" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
                            <text x="34" y="54" fill="#1e293b" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">8.000M</text>
                            {/* Right 2-Way CAN Screw Terminal */}
                            <rect x="122" y="14" width="20" height="56" rx="2.5" fill="#16a34a" stroke="#14532d" strokeWidth="1" />
                            <circle cx="134" cy="28" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                            <circle cx="134" cy="56" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                            <text x="118" y="30" fill="#ffffff" fontSize="4.5" fontFamily="monospace" textAnchor="end">CANH</text>
                            <text x="118" y="58" fill="#ffffff" fontSize="4.5" fontFamily="monospace" textAnchor="end">CANL</text>
                            {/* 7-Pin SPI Header */}
                            <rect x="6" y="73" width="112" height="11" rx="2" fill="#09090b" />
                            {pins.slice(0, 7).map((p) => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.5" fill="#fbbf24" />
                                    <text x={p.x} y="70" fill="#dbeafe" fontSize="4.2" fontFamily="monospace" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* HC-05 BLUETOOTH MODULE (128x76) */}
            {type === "module-bluetooth" && (() => {
                const pins = [
                    { id: "state", name: "STATE (Link Status)", x: 18, y: 68 },
                    { id: "rxd", name: "RXD (UART Receive 3.3V)", x: 36, y: 68 },
                    { id: "txd", name: "TXD (UART Transmit)", x: 54, y: 68 },
                    { id: "gnd", name: "GND (Ground)", x: 72, y: 68 },
                    { id: "vcc", name: "VCC (3.6V - 6V)", x: 90, y: 68 },
                    { id: "en", name: "EN / KEY (AT Mode)", x: 108, y: 68 }
                ];
                const isBtPaired = Boolean(simState?.isPaired || component?.isBtConnected);
                return (
                    <div style={{ width: 128, height: 76, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 128 76" width="128" height="76" style={{ display: "block" }}>
                            {/* Green Carrier Breakout Board */}
                            <rect x="0" y="0" width="128" height="76" rx="5" fill="#15803d" stroke="#14532d" strokeWidth="1.5" />
                            {/* Clear Protective Heatshrink Accent */}
                            <rect x="3" y="3" width="122" height="70" rx="4" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
                            {/* Blue EGBT-045MS Daughterboard */}
                            <rect x="14" y="8" width="100" height="44" rx="2.5" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.1" />
                            {/* Gold PCB Meander Antenna (Left) */}
                            <path d="M 20 18 L 20 12 L 26 12 L 26 24 L 32 24 L 32 12 L 38 12 L 38 24 L 44 24 L 44 12 L 50 12 L 50 18" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="square" />
                            {/* CSR BC417 QFN Chip & 26MHz Crystal */}
                            <rect x="56" y="16" width="24" height="22" rx="2" fill="#18181b" stroke="#475569" strokeWidth="0.9" />
                            <text x="68" y="29" fill="#e2e8f0" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">BC417</text>
                            <rect x="86" y="18" width="18" height="12" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.8" />
                            <text x="95" y="26" fill="#1e293b" fontSize="4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">26M</text>
                            {/* HC-05 Silkscreen & Status LED */}
                            <text x="64" y="47" fill="#dbeafe" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">HC-05 BLUETOOTH</text>
                            <circle cx="24" cy="40" r="3.4" fill={isSimulating ? (isBtPaired ? "#38bdf8" : "#ef4444") : "#450a0a"} stroke="#09090b" strokeWidth="0.7" />
                            {isSimulating && (
                                <circle cx="24" cy="40" r="6" fill={isBtPaired ? "#38bdf8" : "#ef4444"} opacity="0.32" />
                            )}
                            {/* KEY/EN Tactile Switch */}
                            <rect x="98" y="36" width="12" height="10" rx="1.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" />
                            <circle cx="104" cy="41" r="2.6" fill="#0f172a" />
                            {/* 6-Pin Header Strip */}
                            <rect x="8" y="61" width="110" height="12" rx="2" fill="#09090b" />
                            {pins.map((p) => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.6" fill="#fbbf24" />
                                    <text x={p.x} y="58" fill="#ffffff" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                window.dispatchEvent(new CustomEvent("twinlab:open_bt_terminal"));
                            }}
                            title="Open Real-Time Bluetooth Terminal & Web Bluetooth Pairing"
                            style={{
                                position: "absolute",
                                top: -18,
                                right: 0,
                                padding: "2px 7px",
                                borderRadius: 6,
                                border: "1px solid rgba(56, 189, 248, 0.45)",
                                background: "rgba(15, 23, 42, 0.92)",
                                color: "#38bdf8",
                                fontSize: 10,
                                fontWeight: 700,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: 4
                            }}
                        >
                            <i className="ri-bluetooth-line"></i> BT Terminal
                        </button>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* RECTIFIER & SIGNAL DIODES (1N4007 / 1N4148) (96x32) */}
            {(type === "diode-1n4007" || type === "diode-1n4148") && (() => {
                const isSignal = type === "diode-1n4148";
                const pins = [
                    { id: "anode", name: "Anode (+)", x: 8, y: 16 },
                    { id: "cathode", name: "Cathode (− Band)", x: 88, y: 16 }
                ];
                return (
                    <div style={{ width: 96, height: 32, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 96 32" width="96" height="32" style={{ display: "block" }}>
                            <line x1="8" y1="16" x2="26" y2="16" stroke="#cbd5e1" strokeWidth="2.8" strokeLinecap="round" />
                            <line x1="70" y1="16" x2="88" y2="16" stroke="#cbd5e1" strokeWidth="2.8" strokeLinecap="round" />
                            <rect x="26" y="7" width="44" height="18" rx="3" fill={isSignal ? "#ea580c" : "#18181b"} stroke={isSignal ? "#fb923c" : "#475569"} strokeWidth="1.2" />
                            <rect x="61" y="7" width="5.5" height="18" fill={isSignal ? "#09090b" : "#e2e8f0"} />
                            <text x="43" y="18.5" fill="#f8fafc" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                                {isSignal ? "1N4148" : "1N4007"}
                            </text>
                            <circle cx="8" cy="16" r="2.6" fill="#94a3b8" />
                            <circle cx="88" cy="16" r="2.6" fill="#94a3b8" />
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* 8-PIN DIP ICs (NE555 TIMER & LM358 DUAL OP-AMP) (84x100) */}
            {(type === "ic-555" || type === "ic-lm358") && (() => {
                const is555 = type === "ic-555";
                const leftPins = is555
                    ? [
                        { id: "gnd", name: "1: GND", label: "GND", x: 8, y: 22 },
                        { id: "trig", name: "2: TRIG", label: "TRG", x: 8, y: 40 },
                        { id: "out", name: "3: OUT", label: "OUT", x: 8, y: 58 },
                        { id: "reset", name: "4: RESET", label: "RST", x: 8, y: 76 }
                    ]
                    : [
                        { id: "out1", name: "1: OUT1", label: "O1", x: 8, y: 22 },
                        { id: "in1_neg", name: "2: IN1−", label: "1−", x: 8, y: 40 },
                        { id: "in1_pos", name: "3: IN1+", label: "1+", x: 8, y: 58 },
                        { id: "gnd", name: "4: GND", label: "GND", x: 8, y: 76 }
                    ];
                const rightPins = is555
                    ? [
                        { id: "vcc", name: "8: VCC", label: "VCC", x: 76, y: 22 },
                        { id: "disch", name: "7: DISCH", label: "DIS", x: 76, y: 40 },
                        { id: "thres", name: "6: THRES", label: "THR", x: 76, y: 58 },
                        { id: "ctrl", name: "5: CTRL", label: "CTL", x: 76, y: 76 }
                    ]
                    : [
                        { id: "vcc", name: "8: VCC", label: "VCC", x: 76, y: 22 },
                        { id: "out2", name: "7: OUT2", label: "O2", x: 76, y: 40 },
                        { id: "in2_neg", name: "6: IN2−", label: "2−", x: 76, y: 58 },
                        { id: "in2_pos", name: "5: IN2+", label: "2+", x: 76, y: 76 }
                    ];
                const pins = [...leftPins, ...rightPins];
                return (
                    <div style={{ width: 84, height: 100, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 84 100" width="84" height="100" style={{ display: "block" }}>
                            <rect x="16" y="8" width="52" height="84" rx="4" fill="#18181b" stroke="#475569" strokeWidth="1.5" />
                            <path d="M 36 8 C 36 14, 48 14, 48 8" fill="none" stroke="#64748b" strokeWidth="1.4" />
                            <circle cx="24" cy="17" r="2.3" fill="#64748b" />
                            <text x="42" y="48" fill="#e2e8f0" fontSize="8.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                                {is555 ? "NE555" : "LM358"}
                            </text>
                            <text x="42" y="59" fill="#94a3b8" fontSize="5" fontFamily="monospace" textAnchor="middle">
                                {is555 ? "TIMER" : "OP-AMP"}
                            </text>
                            {leftPins.map(p => (
                                <g key={p.id}>
                                    <rect x="6" y={p.y - 3} width="10" height="6" rx="1" fill="#cbd5e1" />
                                    <text x="19" y={p.y + 2} fill="#94a3b8" fontSize="4.6" fontFamily="monospace">{p.label}</text>
                                </g>
                            ))}
                            {rightPins.map(p => (
                                <g key={p.id}>
                                    <rect x="68" y={p.y - 3} width="10" height="6" rx="1" fill="#cbd5e1" />
                                    <text x="65" y={p.y + 2} fill="#94a3b8" fontSize="4.6" fontFamily="monospace" textAnchor="end">{p.label}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* VARIABLE BENCH DC POWER SUPPLY (148x112) — Tinkercad-style Realistic Bench PSU */}
            {type === "dc-supply" && (() => {
                const volts = Number(component?.voltage ?? 12);
                const ampsLimit = Number(component?.currentLimit ?? 2.0);
                const isOn = component?.isOn !== false;
                const liveMa = isSimulating && isOn ? Number(simState?.currentMa ?? 0) : 0;
                const rawAmps = liveMa / 1000;
                const isCurrentLimited = isSimulating && isOn && rawAmps > ampsLimit;
                const liveAmps = Math.min(ampsLimit, rawAmps).toFixed(2);
                const pins = [
                    { id: "pos", name: `POS (+${isOn ? volts.toFixed(1) : "0.0"}V)`, x: 116, y: 98 },
                    { id: "neg", name: "NEG (GND)", x: 132, y: 98 }
                ];
                return (
                    <div style={{ width: 148, height: 112, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 148 112" width="148" height="112" style={{ display: "block", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.45))" }}>
                            {/* Metallic Instrument Chassis */}
                            <rect x="0" y="0" width="148" height="112" rx="7" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.6" />
                            <rect x="4" y="4" width="140" height="104" rx="5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                            {/* Dual Recessed LCD Displays */}
                            <rect x="10" y="10" width="76" height="28" rx="3" fill="#b8c7b8" stroke="#475569" strokeWidth="1.2" />
                            <text x="48" y="29" fill={isOn ? "#0f172a" : "#64748b"} fontSize="13" fontFamily="monospace" fontWeight="800" textAnchor="middle">
                                {isOn ? `${volts.toFixed(1)} V` : "OFF"}
                            </text>
                            <rect x="10" y="44" width="76" height="26" rx="3" fill="#b8c7b8" stroke="#475569" strokeWidth="1.2" />
                            <text x="48" y="61" fill={isCurrentLimited ? "#dc2626" : (isOn ? "#0f172a" : "#64748b")} fontSize="11" fontFamily="monospace" fontWeight="700" textAnchor="middle">
                                {isOn ? `${liveAmps}/${ampsLimit.toFixed(1)}A${isCurrentLimited ? " CC" : ""}` : "0.00 A"}
                            </text>
                            {/* Rotary Control Knobs */}
                            <circle cx="116" cy="24" r="11" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
                            <circle cx="116" cy="24" r="7.5" fill="#94a3b8" />
                            <line x1="116" y1="24" x2={116 + Math.cos(((volts / 30) * 240 - 210) * Math.PI / 180) * 7} y2={24 + Math.sin(((volts / 30) * 240 - 210) * Math.PI / 180) * 7} stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
                            <text x="134" y="27" fill="#334155" fontSize="6" fontFamily="sans-serif" fontWeight="700">V</text>

                            <circle cx="116" cy="57" r="11" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
                            <circle cx="116" cy="57" r="7.5" fill="#94a3b8" />
                            <line x1="116" y1="57" x2={116 + Math.cos(((ampsLimit / 5) * 240 - 210) * Math.PI / 180) * 7} y2={57 + Math.sin(((ampsLimit / 5) * 240 - 210) * Math.PI / 180) * 7} stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
                            <text x="134" y="60" fill="#334155" fontSize="6" fontFamily="sans-serif" fontWeight="700">A</text>

                            {/* Banana Jacks */}
                            <circle cx="116" cy="98" r="5.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
                            <circle cx="132" cy="98" r="5.5" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />
                            <text x="116" y="88" fill="#dc2626" fontSize="7" fontWeight="800" textAnchor="middle">+</text>
                            <text x="132" y="88" fill="#18181b" fontSize="7" fontWeight="800" textAnchor="middle">−</text>
                            <text x="12" y="82" fill="#475569" fontSize="5.5" fontFamily="sans-serif" fontWeight="700">POWER SUPPLY</text>
                        </svg>
                        {/* Power Switch & Quick +/- Controls */}
                        <div style={{ position: "absolute", left: 10, bottom: 9, display: "flex", gap: 4, alignItems: "center" }}>
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ isOn: !isOn }); }}
                                style={{
                                    padding: "2px 6px", height: 18, borderRadius: 4, border: "1px solid #334155",
                                    background: isOn ? "#16a34a" : "#334155", color: "#fff", fontSize: 9, fontWeight: 800, cursor: "pointer"
                                }}
                                title="Toggle Power Supply Output"
                            >{isOn ? "ON" : "OFF"}</button>
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ voltage: Math.max(0, +(volts - 1).toFixed(1)) }); }}
                                style={{ width: 18, height: 18, borderRadius: 4, border: "1px solid #64748b", background: "#1e293b", color: "#e2e8f0", fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                                title="Decrease Voltage (-1V)"
                            >−</button>
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ voltage: Math.min(30, +(volts + 1).toFixed(1)) }); }}
                                style={{ width: 18, height: 18, borderRadius: 4, border: "1px solid #64748b", background: "#1e293b", color: "#38bdf8", fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                                title="Increase Voltage (+1V)"
                            >+</button>
                        </div>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* FUNCTION GENERATOR (224x144) — Tinkercad-style Realistic Bench Signal Generator */}
            {type === "function-generator" && (() => {
                const freqHz = Number(component?.frequencyHz ?? 1000);
                const ampVpp = Number(component?.amplitudeVpp ?? 5);
                const offsetV = Number(component?.dcOffsetV ?? 2.5);
                const waveform = component?.waveform || "sine";
                const isOn = component?.isOn !== false;
                const freqLabel = freqHz >= 1000 ? `${+(freqHz / 1000).toFixed(2)} kHz` : `${freqHz} Hz`;
                const pins = [
                    { id: "pos", name: `SIGNAL OUT (${waveform.toUpperCase()} ${ampVpp}Vpp)`, x: 104, y: 134 },
                    { id: "neg", name: "NEG (GND)", x: 120, y: 134 }
                ];
                return (
                    <div style={{ width: 224, height: 144, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 224 144" width="224" height="144" style={{ display: "block", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.45))" }}>
                            <rect x="0" y="0" width="224" height="144" rx="7" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.6" />
                            <rect x="4" y="4" width="216" height="136" rx="5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                            {/* 3 LCD Displays: Freq, Amp, DC Offset */}
                            <rect x="10" y="10" width="84" height="28" rx="3" fill="#b8c7b8" stroke="#475569" strokeWidth="1.2" />
                            <text x="52" y="28" fill={isOn ? "#0f172a" : "#64748b"} fontSize="11.5" fontFamily="monospace" fontWeight="800" textAnchor="middle">{isOn ? freqLabel : "OFF"}</text>

                            <rect x="10" y="44" width="84" height="28" rx="3" fill="#b8c7b8" stroke="#475569" strokeWidth="1.2" />
                            <text x="52" y="62" fill={isOn ? "#0f172a" : "#64748b"} fontSize="11.5" fontFamily="monospace" fontWeight="800" textAnchor="middle">{ampVpp.toFixed(1)} Vpp</text>

                            <rect x="10" y="78" width="84" height="28" rx="3" fill="#b8c7b8" stroke="#475569" strokeWidth="1.2" />
                            <text x="52" y="96" fill={isOn ? "#0f172a" : "#64748b"} fontSize="11" fontFamily="monospace" fontWeight="700" textAnchor="middle">{offsetV >= 0 ? "+" : ""}{offsetV.toFixed(1)} Vdc</text>

                            {/* 3 Rotary Knobs */}
                            <circle cx="114" cy="24" r="11" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
                            <circle cx="114" cy="24" r="7" fill="#94a3b8" />
                            <line x1="114" y1="24" x2="119" y2="18" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />

                            <circle cx="114" cy="58" r="11" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
                            <circle cx="114" cy="58" r="7" fill="#94a3b8" />
                            <line x1="114" y1="58" x2="120" y2="54" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />

                            <circle cx="114" cy="92" r="11" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
                            <circle cx="114" cy="92" r="7" fill="#94a3b8" />
                            <line x1="114" y1="92" x2="114" y2="85" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />

                            {/* Waveform Preview Diagram on Right */}
                            <text x="174" y="47" fill="#334155" fontSize="6" fontFamily="sans-serif" fontWeight="700" textAnchor="middle">WAVEFORM: {waveform.toUpperCase()}</text>
                            <path
                                d={
                                    waveform === "square"
                                        ? "M 142 84 L 142 58 L 162 58 L 162 84 L 182 84 L 182 58 L 202 58 L 202 84"
                                        : waveform === "triangle"
                                            ? "M 142 71 L 157 56 L 187 86 L 202 71"
                                            : "M 142 71 Q 157 50 172 71 T 202 71"
                                }
                                fill="none"
                                stroke={isOn ? "#0f172a" : "#64748b"}
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                            <line x1="138" y1="71" x2="206" y2="71" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 2" />

                            {/* Output Banana Jacks */}
                            <circle cx="104" cy="134" r="5.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
                            <circle cx="120" cy="134" r="5.5" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />
                            <text x="104" y="124" fill="#dc2626" fontSize="7" fontWeight="800" textAnchor="middle">+</text>
                            <text x="120" y="124" fill="#18181b" fontSize="7" fontWeight="800" textAnchor="middle">−</text>
                            <text x="212" y="132" fill="#475569" fontSize="5.5" fontFamily="sans-serif" fontWeight="700" textAnchor="end">FUNCTION GEN</text>
                        </svg>

                        {/* Interactive Waveform Selector Buttons */}
                        <div style={{ position: "absolute", right: 12, top: 10, display: "flex", gap: 4 }}>
                            {[
                                { id: "square", title: "Square Wave", d: "M2 10 L2 4 L8 4 L8 10 L14 10 L14 4" },
                                { id: "sine", title: "Sine Wave", d: "M2 7 Q5 2 8 7 T14 7" },
                                { id: "triangle", title: "Triangle Wave", d: "M2 7 L5 3 L11 11 L14 7" }
                            ].map((wf) => (
                                <button
                                    key={wf.id}
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ waveform: wf.id }); }}
                                    title={wf.title}
                                    style={{
                                        width: 24, height: 22, borderRadius: 4,
                                        border: waveform === wf.id ? "1.5px solid #0284c7" : "1px solid #64748b",
                                        background: waveform === wf.id ? "#e0f2fe" : "#e2e8f0",
                                        display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0
                                    }}
                                >
                                    <svg width="16" height="14" viewBox="0 0 16 14">
                                        <path d={wf.d} fill="none" stroke={waveform === wf.id ? "#0369a1" : "#334155"} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </button>
                            ))}
                        </div>

                        {/* Power Switch */}
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ isOn: !isOn }); }}
                            style={{
                                position: "absolute", left: 10, bottom: 10,
                                padding: "2px 8px", height: 18, borderRadius: 4, border: "1px solid #334155",
                                background: isOn ? "#16a34a" : "#334155", color: "#fff", fontSize: 9, fontWeight: 800, cursor: "pointer"
                            }}
                            title="Toggle Output"
                        >{isOn ? "ON" : "OFF"}</button>

                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* BENCH OSCILLOSCOPE (256x168) — Tinkercad Yellow-Bezel Scope + Attached Side Function Pod */}
            {type === "oscilloscope-bench" && (() => {
                const timeDivMs = Number(component?.timeDivMs ?? 10);
                const voltsDiv = Number(component?.voltsDiv ?? 2);
                const coupling = component?.coupling || "DC";
                const isRunning = component?.isRunning !== false;
                const triggerEdge = component?.triggerEdge || "rising";
                const isConnected = Boolean(isSimulating && simState?.isConnected);
                const wf = simState?.waveform || "flat";
                const vpp = Number(simState?.vpp ?? 0);
                const dcOff = coupling === "AC" ? 0 : Number(simState?.dcOffsetV ?? simState?.voltage ?? 0);
                const freqHz = Number(simState?.frequencyHz ?? 0);

                // Generate live SVG waveform inside the 144x132 scope screen (x: 14..158, y: 12..144, center Y = 78)
                const screenX0 = 14;
                const screenW = 144;
                const centerY = 78;
                const pxPerVolt = 13.2 / Math.max(0.2, voltsDiv); // 10 vertical divs -> 13.2px/div
                const totalWindowSec = (timeDivMs / 1000) * 10;
                const rawCycles = freqHz * totalWindowSec;
                const cycles = freqHz > 0 ? Math.max(0.25, Math.min(36, rawCycles)) : 0;
                const timeDivLabel = timeDivMs < 1 ? `${Math.round(timeDivMs * 1000)}µs` : `${timeDivMs}ms`;

                let tracePath = `M ${screenX0} ${centerY} L ${screenX0 + screenW} ${centerY}`;
                if (isConnected && coupling !== "GND") {
                    const pts = [];
                    const steps = Math.min(720, Math.max(240, Math.ceil(cycles * 20)));
                    const trigOffset = triggerEdge === "falling" ? Math.PI : 0;
                    let prevPy = null;
                    for (let i = 0; i <= steps; i++) {
                        const frac = i / steps;
                        const px = screenX0 + frac * screenW;
                        const phase = frac * cycles * 2 * Math.PI + trigOffset + (isRunning ? (scopeTick * 0.35) : 0);
                        let vInst = dcOff;
                        if (wf === "sine") {
                            vInst += (vpp / 2) * Math.sin(phase);
                        } else if (wf === "square") {
                            vInst += (vpp / 2) * (Math.sin(phase) >= 0 ? 1 : -1);
                        } else if (wf === "triangle") {
                            const norm = ((phase / (2 * Math.PI)) % 1 + 1) % 1;
                            const tri = norm < 0.25 ? norm * 4 : norm < 0.75 ? 2 - norm * 4 : norm * 4 - 4;
                            vInst += (vpp / 2) * tri;
                        }
                        const py = Math.max(15, Math.min(141, centerY - vInst * pxPerVolt));
                        if (wf === "square" && prevPy !== null && Math.abs(py - prevPy) > 0.5) {
                            pts.push(`L ${px.toFixed(1)} ${prevPy.toFixed(1)}`);
                        }
                        pts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`);
                        prevPy = py;
                    }
                    tracePath = pts.join(" ");
                }

                const pins = [
                    { id: "pos", name: "CH1 PROBE (+)", x: 80, y: 158 },
                    { id: "neg", name: "GND REF (−)", x: 96, y: 158 }
                ];
                return (
                    <div style={{ width: 256, height: 168, position: "relative", userSelect: "none", display: "flex", alignItems: "center" }}>
                        {/* Left: Yellow-Bezel Tinkercad Oscilloscope (176x168) */}
                        <svg viewBox="0 0 176 168" width="176" height="168" style={{ display: "block", filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.45))" }}>
                            {/* Yellow Outer Instrument Case */}
                            <rect x="0" y="0" width="176" height="168" rx="8" fill="#eab308" stroke="#a16207" strokeWidth="1.8" />
                            {/* Recessed Graticule Screen */}
                            <rect x="14" y="12" width="144" height="132" rx="3" fill="#cbd5e1" stroke="#475569" strokeWidth="1.4" />
                            {/* 10x10 Graticule Grid */}
                            {[1,2,3,4,5,6,7,8,9].map(i => (
                                <g key={i}>
                                    <line x1={14 + i * 14.4} y1="12" x2={14 + i * 14.4} y2="144" stroke={i === 5 ? "#64748b" : "#94a3b8"} strokeWidth={i === 5 ? "1" : "0.6"} />
                                    <line x1="14" y1={12 + i * 13.2} x2="158" y2={12 + i * 13.2} stroke={i === 5 ? "#64748b" : "#94a3b8"} strokeWidth={i === 5 ? "1" : "0.6"} />
                                </g>
                            ))}
                            {/* Live Signal Trace */}
                            <path d={tracePath} fill="none" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                            {/* Axis Labels */}
                            <text x="86" y="153" fill="#422006" fontSize="6.5" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">Time ({timeDivLabel}/div)</text>
                            <text x="166" y="78" fill="#422006" fontSize="6.5" fontFamily="sans-serif" fontWeight="800" textAnchor="middle" transform="rotate(90 166 78)">Voltage ({voltsDiv}V/div)</text>
                            {/* Bottom Probe Terminals */}
                            <circle cx="80" cy="158" r="5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
                            <circle cx="96" cy="158" r="5" fill="#18181b" stroke="#3f3f46" strokeWidth="1.2" />
                            <text x="72" y="161" fill="#991b1b" fontSize="8" fontWeight="900" textAnchor="middle">+</text>
                            <text x="104" y="161" fill="#18181b" fontSize="8" fontWeight="900" textAnchor="middle">−</text>
                        </svg>

                        {/* Right: Attached Side Function Box (80x154) */}
                        <div
                            style={{
                                width: 80, height: 154, marginLeft: -2,
                                background: "linear-gradient(180deg, #1e293b 0%, #0f172a 100%)",
                                border: "1.5px solid #475569", borderLeft: "2px solid #a16207",
                                borderRadius: "0 8px 8px 0", padding: "6px 6px",
                                display: "flex", flexDirection: "column", justifyContent: "space-between",
                                boxShadow: "4px 4px 12px rgba(0,0,0,0.4)", boxSizing: "border-box"
                            }}
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <span style={{ fontSize: 8, fontWeight: 800, color: "#facc15", letterSpacing: "0.4px" }}>SCOPE</span>
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); onOpenOscilloscope && onOpenOscilloscope(); }}
                                    title="Open Full Oscilloscope"
                                    style={{ background: "rgba(56,189,248,0.16)", border: "1px solid #38bdf8", color: "#38bdf8", borderRadius: 4, fontSize: 8.5, padding: "1px 4px", cursor: "pointer", fontWeight: 700 }}
                                >↗</button>
                            </div>

                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ isRunning: !isRunning }); }}
                                style={{
                                    width: "100%", padding: "3px 0", borderRadius: 4, fontSize: 8.5, fontWeight: 800, cursor: "pointer",
                                    border: "1px solid " + (isRunning ? "#22c55e" : "#f59e0b"),
                                    background: isRunning ? "rgba(34,197,94,0.18)" : "rgba(245,158,11,0.18)",
                                    color: isRunning ? "#4ade80" : "#fbbf24"
                                }}
                            >{isRunning ? "● RUN" : "❚❚ HOLD"}</button>

                            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 50, 100, 500];
                                        const idx = steps.indexOf(timeDivMs);
                                        const next = steps[(idx === -1 ? 0 : idx + 1) % steps.length];
                                        onUpdate && onUpdate({ timeDivMs: next });
                                    }}
                                    style={{ width: "100%", padding: "2px 4px", borderRadius: 4, border: "1px solid #334155", background: "#020617", color: "#e2e8f0", fontSize: 8, fontFamily: "monospace", cursor: "pointer", textAlign: "left" }}
                                    title="Cycle Time/Div"
                                >T: {timeDivLabel}</button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const steps = [0.5, 1, 2, 5, 10];
                                        const next = steps[(steps.indexOf(voltsDiv) + 1) % steps.length];
                                        onUpdate && onUpdate({ voltsDiv: next });
                                    }}
                                    style={{ width: "100%", padding: "2px 4px", borderRadius: 4, border: "1px solid #334155", background: "#020617", color: "#38bdf8", fontSize: 8, fontFamily: "monospace", cursor: "pointer", textAlign: "left" }}
                                    title="Cycle Volts/Div"
                                >V: {voltsDiv}V</button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const modes = ["DC", "AC", "GND"];
                                        const next = modes[(modes.indexOf(coupling) + 1) % modes.length];
                                        onUpdate && onUpdate({ coupling: next });
                                    }}
                                    style={{ width: "100%", padding: "2px 4px", borderRadius: 4, border: "1px solid #334155", background: "#020617", color: "#a78bfa", fontSize: 8, fontFamily: "monospace", cursor: "pointer", textAlign: "left" }}
                                    title="Cycle Coupling (DC / AC / GND)"
                                >CPL: {coupling}</button>
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate({ triggerEdge: triggerEdge === "rising" ? "falling" : "rising" }); }}
                                    style={{ width: "100%", padding: "2px 4px", borderRadius: 4, border: "1px solid #334155", background: "#020617", color: "#facc15", fontSize: 8, fontFamily: "monospace", cursor: "pointer", textAlign: "left" }}
                                    title="Toggle Trigger Edge"
                                >TRG: {triggerEdge === "rising" ? "↑" : "↓"}</button>
                            </div>
                        </div>

                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* DHT22 TEMP & HUMIDITY SENSOR (72x96) */}
            {type === "sensor-dht22" && (() => {
                const temp = Number(component?.temperature ?? 24);
                const hum = Number(component?.humidity ?? 55);
                const pins = [
                    { id: "vcc", name: "VCC (3.3V-5V)", x: 16, y: 86 },
                    { id: "data", name: "DATA (1-Wire)", x: 36, y: 86 },
                    { id: "gnd", name: "GND", x: 56, y: 86 }
                ];
                return (
                    <div style={{ width: 72, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 72 96" width="72" height="96" style={{ display: "block" }}>
                            <rect x="6" y="4" width="60" height="68" rx="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                            <rect x="14" y="14" width="44" height="36" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.9" />
                            <text x="36" y="29" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">DHT22</text>
                            <text x="36" y="42" fill="#0284c7" fontSize="7" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{temp}°C {hum}%</text>
                            <rect x="10" y="72" width="52" height="18" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.6" fill="#cbd5e1" />
                                    <text x={p.x} y="66" fill="#334155" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* MQ-2 GAS & SMOKE SENSOR (80x104) */}
            {type === "sensor-mq2" && (() => {
                const ppm = Number(component?.gasPpm ?? 180);
                const isAlarm = isSimulating && ppm > 400;
                const pins = [
                    { id: "vcc", name: "VCC (5V)", x: 16, y: 94 },
                    { id: "gnd", name: "GND", x: 32, y: 94 },
                    { id: "dout", name: "DOUT (Digital)", x: 48, y: 94 },
                    { id: "aout", name: "AOUT (Analog)", x: 64, y: 94 }
                ];
                return (
                    <div style={{ width: 80, height: 104, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 80 104" width="80" height="104" style={{ display: "block" }}>
                            <rect x="4" y="4" width="72" height="82" rx="6" fill="#1d4ed8" stroke="#1e40af" strokeWidth="1.5" />
                            <circle cx="40" cy="34" r="20" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="2" />
                            <circle cx="40" cy="34" r="13" fill="#475569" />
                            <text x="40" y="37" fill="#f8fafc" fontSize="7.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MQ-2</text>
                            <circle cx="16" cy="64" r="3" fill={isAlarm ? "#ef4444" : "#22c55e"} />
                            <text x="44" y="67" fill="#dbeafe" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{ppm} PPM</text>
                            <rect x="8" y="84" width="64" height="16" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.5" fill="#fbbf24" />
                                    <text x={p.x} y="80" fill="#ffffff" fontSize="4.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* KY-026 IR FLAME SENSOR (76x100) */}
            {type === "sensor-flame" && (() => {
                const flameLevel = Number(component?.flameLevel ?? 15);
                const isFire = isSimulating && flameLevel >= 50;
                const pins = [
                    { id: "vcc", name: "VCC (3.3–5V)", x: 14, y: 90 },
                    { id: "gnd", name: "GND", x: 30, y: 90 },
                    { id: "dout", name: "DOUT (Digital)", x: 46, y: 90 },
                    { id: "aout", name: "AOUT (Analog)", x: 62, y: 90 }
                ];
                return (
                    <div style={{ width: 76, height: 100, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 76 100" width="76" height="100" style={{ display: "block" }}>
                            <rect x="4" y="14" width="68" height="68" rx="6" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.5" />
                            <circle cx="38" cy="14" r="9" fill="#09090b" stroke="#475569" strokeWidth="1.5" />
                            {isFire && <circle cx="38" cy="14" r="13" fill="rgba(249,115,22,0.35)" />}
                            <rect x="14" y="30" width="18" height="14" rx="2" fill="#0f172a" />
                            <rect x="44" y="30" width="16" height="14" rx="2" fill="#2563eb" stroke="#60a5fa" strokeWidth="1" />
                            <circle cx="52" cy="37" r="4" fill="#cbd5e1" />
                            <circle cx="15" cy="56" r="3" fill={isFire ? "#f97316" : "#22c55e"} />
                            <text x="43" y="59" fill="#dbeafe" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{flameLevel}% IR</text>
                            <rect x="8" y="80" width="60" height="16" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.5" fill="#fbbf24" />
                                    <text x={p.x} y="76" fill="#ffffff" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* TCRT5000 IR LINE-TRACKING SENSOR (76x100) */}
            {type === "sensor-ir-line" && (() => {
                const onBlackLine = Boolean(component?.onBlackLine);
                const pins = [
                    { id: "vcc", name: "VCC (3.3–5V)", x: 14, y: 90 },
                    { id: "gnd", name: "GND", x: 30, y: 90 },
                    { id: "dout", name: "DOUT (Digital)", x: 46, y: 90 },
                    { id: "aout", name: "AOUT (Analog)", x: 62, y: 90 }
                ];
                return (
                    <div style={{ width: 76, height: 100, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 76 100" width="76" height="100" style={{ display: "block" }}>
                            <rect x="4" y="16" width="68" height="66" rx="6" fill="#0369a1" stroke="#0284c7" strokeWidth="1.5" />
                            <rect x="18" y="4" width="40" height="16" rx="3" fill="#09090b" stroke="#334155" strokeWidth="1.2" />
                            <circle cx="30" cy="12" r="4.5" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="1" />
                            <circle cx="46" cy="12" r="4.5" fill="#020617" stroke="#475569" strokeWidth="1" />
                            <rect x="14" y="30" width="18" height="14" rx="2" fill="#0f172a" />
                            <rect x="44" y="30" width="16" height="14" rx="2" fill="#2563eb" stroke="#60a5fa" strokeWidth="1" />
                            <circle cx="52" cy="37" r="4" fill="#cbd5e1" />
                            <circle cx="15" cy="56" r="3" fill={onBlackLine ? "#ef4444" : "#22c55e"} />
                            <text x="43" y="59" fill="#e0f2fe" fontSize="6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{onBlackLine ? "LINE" : "WHITE"}</text>
                            <rect x="8" y="80" width="60" height="16" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.5" fill="#fbbf24" />
                                    <text x={p.x} y="76" fill="#ffffff" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* KY-040 ROTARY ENCODER (84x96) */}
            {type === "rotary-encoder" && (() => {
                const steps = Number(component?.encoderSteps ?? 0);
                const angle = (steps * 18) % 360;
                const pins = [
                    { id: "clk", name: "CLK (Channel A)", x: 12, y: 86 },
                    { id: "dt", name: "DT (Channel B)", x: 27, y: 86 },
                    { id: "sw", name: "SW (Push Button)", x: 42, y: 86 },
                    { id: "vcc", name: "VCC (+5V/+3V3)", x: 57, y: 86 },
                    { id: "gnd", name: "GND", x: 72, y: 86 }
                ];
                return (
                    <div style={{ width: 84, height: 96, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 84 96" width="84" height="96" style={{ display: "block" }}>
                            <rect x="4" y="4" width="76" height="72" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                            <circle cx="42" cy="36" r="20" fill="#475569" stroke="#cbd5e1" strokeWidth="2" />
                            <circle cx="42" cy="36" r="12" fill="#1e293b" />
                            <g transform={`rotate(${angle}, 42, 36)`}>
                                <line x1="42" y1="36" x2="42" y2="20" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" />
                            </g>
                            <rect x="6" y="76" width="72" height="16" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.4" fill="#cbd5e1" />
                                    <text x={p.x} y="71" fill="#e2e8f0" fontSize="4.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        <div style={{ position: "absolute", top: 6, left: 6, right: 6, display: "flex", justifyContent: "space-between" }}>
                            <button type="button" onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate(id, { encoderSteps: steps - 1, encoderDir: -1 }); }} style={{ padding: "1px 5px", fontSize: 10, borderRadius: 4, border: "1px solid #475569", background: "#1e293b", color: "#f8fafc", cursor: "pointer" }} title="Rotate CCW">↺</button>
                            <button type="button" onClick={(e) => { e.stopPropagation(); onUpdate && onUpdate(id, { encoderSteps: steps + 1, encoderDir: 1 }); }} style={{ padding: "1px 5px", fontSize: 10, borderRadius: 4, border: "1px solid #475569", background: "#1e293b", color: "#f8fafc", cursor: "pointer" }} title="Rotate CW">↻</button>
                        </div>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* RC522 RFID READER (120x136) */}
            {type === "rfid-rc522" && (() => {
                const lastUid = component?.rfidUid || "A1:B2:C3:D4";
                const pins = [
                    { id: "sda", name: "SDA / SS", x: 12, y: 126 },
                    { id: "sck", name: "SCK", x: 25.5, y: 126 },
                    { id: "mosi", name: "MOSI", x: 39, y: 126 },
                    { id: "miso", name: "MISO", x: 52.5, y: 126 },
                    { id: "irq", name: "IRQ", x: 66, y: 126 },
                    { id: "gnd", name: "GND", x: 79.5, y: 126 },
                    { id: "rst", name: "RST", x: 93, y: 126 },
                    { id: "vcc", name: "3.3V", x: 106.5, y: 126 }
                ];
                return (
                    <div style={{ width: 120, height: 136, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 120 136" width="120" height="136" style={{ display: "block" }}>
                            <rect x="4" y="4" width="112" height="114" rx="6" fill="#0284c7" stroke="#0369a1" strokeWidth="1.6" />
                            <rect x="16" y="14" width="88" height="62" rx="4" fill="none" stroke="#bae6fd" strokeWidth="1.6" strokeDasharray="4 2" />
                            <text x="60" y="40" fill="#ffffff" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MFRC522</text>
                            <text x="60" y="54" fill="#e0f2fe" fontSize="6.5" fontFamily="monospace" textAnchor="middle">13.56MHz RFID</text>
                            <text x="60" y="68" fill="#fef08a" fontSize="6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">UID: {lastUid}</text>
                            <rect x="6" y="116" width="108" height="16" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.2" fill="#fbbf24" />
                                    <text x={p.x} y="110" fill="#ffffff" fontSize="3.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onUpdate && onUpdate(id, { rfidTapAt: Date.now(), rfidUid: lastUid });
                            }}
                            style={{ position: "absolute", bottom: 26, left: "50%", transform: "translateX(-50%)", padding: "2px 8px", borderRadius: 5, border: "1px solid #bae6fd", background: "#0f172a", color: "#38bdf8", fontSize: 9.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
                        >
                            Tap Card
                        </button>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

            {/* NEO-6M GPS MODULE (112x92) */}
            {type === "gps-neo6m" && (() => {
                const lat = Number(component?.gpsLat ?? 17.3850);
                const lon = Number(component?.gpsLon ?? 78.4867);
                const pins = [
                    { id: "vcc", name: "VCC (3.3V-5V)", x: 24, y: 82 },
                    { id: "rx", name: "RX (UART In)", x: 44, y: 82 },
                    { id: "tx", name: "TX (UART Out)", x: 64, y: 82 },
                    { id: "gnd", name: "GND", x: 84, y: 82 }
                ];
                return (
                    <div style={{ width: 112, height: 92, position: "relative", userSelect: "none" }}>
                        <svg viewBox="0 0 112 92" width="112" height="92" style={{ display: "block" }}>
                            <rect x="4" y="4" width="104" height="72" rx="6" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.5" />
                            <rect x="12" y="12" width="38" height="38" rx="4" fill="#d97706" stroke="#fbbf24" strokeWidth="1.2" />
                            <circle cx="31" cy="31" r="4" fill="#cbd5e1" />
                            <text x="80" y="25" fill="#ffffff" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">NEO-6M</text>
                            <text x="80" y="38" fill="#93c5fd" fontSize="5.5" fontFamily="monospace" textAnchor="middle">{lat.toFixed(2)},{lon.toFixed(2)}</text>
                            <circle cx="80" cy="50" r="3.2" fill={isSimulating ? "#10b981" : "#334155"} />
                            <rect x="14" y="74" width="80" height="14" rx="2" fill="#09090b" />
                            {pins.map(p => (
                                <g key={p.id}>
                                    <circle cx={p.x} cy={p.y} r="2.5" fill="#fbbf24" />
                                    <text x={p.x} y="68" fill="#ffffff" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{p.id.toUpperCase()}</text>
                                </g>
                            ))}
                        </svg>
                        {pins.map(p => (
                            <React.Fragment key={p.id}>
                                <span
                                    className={`terminal-pin ${hoveredTerminal === p.id ? "targeted" : ""}`}
                                    style={{ left: p.x, top: p.y, zIndex: 50 }}
                                    onMouseEnter={() => setHoveredTerminal(p.id)}
                                    onMouseLeave={() => setHoveredTerminal(null)}
                                    onMouseDown={(e) => handleTerminalMouseDown(e, p.id, p.x, p.y)}
                                    onMouseUp={(e) => handleTerminalMouseUp(e, p.x, p.y)}
                                    onDoubleClick={(e) => { e.stopPropagation(); handleTerminalAction(e, p.x, p.y); }}
                                    onClick={(e) => handleTerminalPress(e, p.id, p.x, p.y)}
                                />
                                {hoveredTerminal === p.id && (
                                    <div className="terminal-hover-tooltip" style={{ left: p.x, top: p.y, transform: `translate(-50%, 8px) rotate(${-(rotation || 0)}deg)`, zIndex: 60 }}>
                                        {p.name}
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })()}

        </div>
    );
}

export default memo(SmallComponent);
