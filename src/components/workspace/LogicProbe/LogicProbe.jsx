import { useState, useEffect, useRef } from "react";
import "./LogicProbe.css";

export default function LogicProbe({
    isOpen,
    onClose,
    pinStates = {},
    pinModes = {},
    components = [],
    wires = [],
    isSimulating = false
}) {
    const [selectedPin, setSelectedPin] = useState("13");
    const [soundEnabled, setSoundEnabled] = useState(false);
    const [pos, setPos] = useState({ x: 80, y: 160 });
    const isDraggingRef = useRef(false);
    const dragOffsetRef = useRef({ x: 0, y: 0 });
    const audioCtxRef = useRef(null);
    const oscRef = useRef(null);

    // Derive logic state for the selected pin
    const mode = pinModes[selectedPin] || "OUTPUT";
    const rawVal = pinStates[selectedPin];
    
    let state = "LOW"; // "HIGH" | "LOW" | "PULSE" | "FLOATING"
    let voltage = 0.0;
    let frequency = null;

    if (!isSimulating) {
        state = "LOW";
        voltage = 0.0;
    } else if (mode === "INPUT" && rawVal == null) {
        state = "FLOATING";
        voltage = 1.4 + Math.random() * 0.8; // Floating drift voltage
    } else if (typeof rawVal === "number" && rawVal > 1) {
        // PWM duty cycle
        state = "PULSE";
        voltage = Number(((rawVal / 255) * 5.0).toFixed(2));
        frequency = 490; // Standard Arduino PWM freq
    } else if (rawVal === 1 || rawVal === true) {
        state = "HIGH";
        voltage = 5.0;
    } else {
        state = "LOW";
        voltage = 0.0;
    }

    // Audio feedback synth
    useEffect(() => {
        if (!soundEnabled || !isSimulating) {
            if (oscRef.current) {
                try { oscRef.current.stop(); } catch (_) {}
                oscRef.current = null;
            }
            return;
        }

        if (!audioCtxRef.current) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) audioCtxRef.current = new AudioCtx();
        }

        const ctx = audioCtxRef.current;
        if (!ctx) return;

        if (oscRef.current) {
            try { oscRef.current.stop(); } catch (_) {}
            oscRef.current = null;
        }

        if (state === "HIGH") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = 1200; // High beep
            gain.gain.value = 0.05;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            oscRef.current = osc;
        } else if (state === "LOW") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = 300; // Low hum
            gain.gain.value = 0.03;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            oscRef.current = osc;
        } else if (state === "PULSE") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "square";
            osc.frequency.value = 800;
            gain.gain.value = 0.04;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            oscRef.current = osc;
        }

        return () => {
            if (oscRef.current) {
                try { oscRef.current.stop(); } catch (_) {}
                oscRef.current = null;
            }
        };
    }, [state, soundEnabled, isSimulating]);

    // Cleanup audio on unmount
    useEffect(() => {
        return () => {
            if (oscRef.current) {
                try { oscRef.current.stop(); } catch (_) {}
            }
            if (audioCtxRef.current) {
                try { audioCtxRef.current.close(); } catch (_) {}
            }
        };
    }, []);

    // Drag handlers
    const handleMouseDown = (e) => {
        if (e.target.closest("button") || e.target.closest("select")) return;
        isDraggingRef.current = true;
        dragOffsetRef.current = {
            x: e.clientX - pos.x,
            y: e.clientY - pos.y
        };

        const handleMouseMove = (moveE) => {
            if (!isDraggingRef.current) return;
            setPos({
                x: Math.max(10, Math.min(window.innerWidth - 300, moveE.clientX - dragOffsetRef.current.x)),
                y: Math.max(60, Math.min(window.innerHeight - 320, moveE.clientY - dragOffsetRef.current.y))
            });
        };

        const handleMouseUp = () => {
            isDraggingRef.current = false;
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
    };

    if (!isOpen) return null;

    const PIN_OPTIONS = [
        "13", "12", "11", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "0",
        "A0", "A1", "A2", "A3", "A4", "A5"
    ];

    return (
        <div 
            className="logic-probe-hud"
            style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            onMouseDown={handleMouseDown}
        >
            {/* Header */}
            <div className="logic-probe-header">
                <div className="probe-title-badge">
                    <i className="ri-pulse-line"></i>
                    <span>LOGIC PROBE</span>
                </div>
                <div className="probe-actions">
                    <button 
                        type="button" 
                        className={`probe-sound-btn ${soundEnabled ? "active" : ""}`}
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        title={soundEnabled ? "Mute Probe Audio" : "Enable Audio Tone"}
                    >
                        <i className={soundEnabled ? "ri-volume-up-line" : "ri-volume-mute-line"}></i>
                    </button>
                    <button type="button" className="probe-close-btn" onClick={onClose} title="Close Logic Probe">
                        <i className="ri-close-line"></i>
                    </button>
                </div>
            </div>

            {/* Probe Needle Body */}
            <div className="probe-body">
                {/* Target Pin Selector */}
                <div className="probe-pin-selector">
                    <label>Probing MCU Terminal:</label>
                    <select 
                        value={selectedPin} 
                        onChange={(e) => setSelectedPin(e.target.value)}
                        className="probe-select"
                    >
                        {PIN_OPTIONS.map(p => (
                            <option key={p} value={p}>Pin {p} {p === "13" ? "(Builtin LED)" : ""}</option>
                        ))}
                    </select>
                </div>

                {/* Triple LED Visualizer */}
                <div className="probe-leds-panel">
                    <div className={`probe-led-slot ${state === "HIGH" ? "lit-high" : ""}`}>
                        <div className="probe-led green"></div>
                        <span className="probe-led-label">HIGH (1)</span>
                    </div>

                    <div className={`probe-led-slot ${state === "LOW" ? "lit-low" : ""}`}>
                        <div className="probe-led red"></div>
                        <span className="probe-led-label">LOW (0)</span>
                    </div>

                    <div className={`probe-led-slot ${state === "PULSE" ? "lit-pulse" : ""}`}>
                        <div className="probe-led amber"></div>
                        <span className="probe-led-label">PULSE</span>
                    </div>
                </div>

                {/* Floating State Warning */}
                {state === "FLOATING" && (
                    <div className="probe-floating-alert">
                        <i className="ri-error-warning-fill"></i>
                        <span>HIGH-Z / FLOATING DETECTED</span>
                    </div>
                )}

                {/* Readout Metrics */}
                <div className="probe-metrics-grid">
                    <div className="metric-box">
                        <span className="metric-label">VOLTAGE</span>
                        <span className="metric-val">{voltage.toFixed(2)} V</span>
                    </div>
                    <div className="metric-box">
                        <span className="metric-label">MODE</span>
                        <span className="metric-val">{mode}</span>
                    </div>
                    <div className="metric-box">
                        <span className="metric-label">FREQ</span>
                        <span className="metric-val">{frequency ? `${frequency} Hz` : "DC"}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
