import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { connectWebSerial, isWebSerialSupported } from "../../../services/webSerialBridge";
import "./HardwareBridgeModal.css";

const FQBN_MAP = {
    "arduino-uno": "arduino:avr:uno",
    "arduino-nano": "arduino:avr:nano",
    "arduino-mega": "arduino:avr:mega",
    "esp32": "esp32:esp32:esp32",
    "esp32-devkit": "esp32:esp32:esp32",
    "esp8266-nodemcu": "esp8266:esp8266:nodemcuv2",
    "rpi-pico": "rp2040:rp2040:rpipico"
};

export function HardwareBridgeModal({ code = "", language = "cpp", boardType = "arduino-uno", onClose }) {
    const supported = isWebSerialSupported();
    const [tab, setTab] = useState("serial"); // "serial" | "flash" | "pins"
    const [baudRate, setBaudRate] = useState(115200);
    const [conn, setConn] = useState(null);
    const [logs, setLogs] = useState([
        `[TwinLab USB Bridge] ${supported ? "WebSerial API ready. Click Connect USB Device." : "WebSerial requires Chrome/Edge desktop."}`
    ]);
    const [txInput, setTxInput] = useState("");
    const [flashPct, setFlashPct] = useState(0);
    const [flashMsg, setFlashMsg] = useState("Idle");
    const [isFlashing, setIsFlashing] = useState(false);
    const [pinMirror, setPinMirror] = useState({ 2: 0, 5: 0, 9: 0, 13: 0 });
    const consoleRef = useRef(null);

    const appendLog = (line) => {
        setLogs((prev) => [...prev.slice(-180), line]);
    };

    useEffect(() => {
        if (consoleRef.current) {
            consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
        }
    }, [logs]);

    useEffect(() => {
        return () => {
            conn?.disconnect?.();
        };
    }, [conn]);

    const handleConnect = async () => {
        try {
            const c = await connectWebSerial({
                baudRate,
                onData: (chunk) => {
                    chunk.split(/\r?\n/).filter(Boolean).forEach((ln) => appendLog(`RX < ${ln}`));
                },
                onError: (err) => appendLog(`[ERR] ${err?.message || "Serial read error"}`)
            });
            setConn(c);
            appendLog(`[CONNECTED] ${c.label} @ ${baudRate} baud`);
        } catch (err) {
            appendLog(`[CANCELLED/ERR] ${err?.message || "Could not open USB serial port"}`);
        }
    };

    const handleDisconnect = async () => {
        await conn?.disconnect?.();
        setConn(null);
        appendLog("[DISCONNECTED] USB Serial closed");
    };

    const handleSend = async () => {
        const msg = txInput.trim();
        if (!msg) return;
        setTxInput("");
        appendLog(`TX > ${msg}`);
        if (conn) {
            await conn.sendLine(msg);
        } else {
            appendLog("[LOOPBACK] (No USB connected — previewing local TX)");
        }
    };

    const handleFlashPython = async () => {
        if (!conn) return;
        setIsFlashing(true);
        try {
            await conn.flashMicroPythonMain(code, (pct, msg) => {
                setFlashPct(pct);
                setFlashMsg(msg);
                appendLog(`[FLASH ${pct}%] ${msg}`);
            });
        } catch (err) {
            setFlashMsg(`Error: ${err?.message}`);
            appendLog(`[FLASH ERR] ${err?.message}`);
        } finally {
            setIsFlashing(false);
        }
    };

    const handleDownloadSketch = () => {
        const isPy = language === "micropython" || language === "circuitpython" || language === "python";
        const ext = isPy ? "py" : "ino";
        const blob = new Blob([code || ""], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `twinlab_firmware.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
        appendLog(`[EXPORT] Downloaded twinlab_firmware.${ext}`);
    };

    const fqbn = FQBN_MAP[boardType] || "arduino:avr:uno";
    const cliCmd = `arduino-cli compile --upload -p COM_PORT --fqbn ${fqbn} twinlab_firmware.ino`;

    const toggleMirrorPin = async (pin) => {
        const next = pinMirror[pin] ? 0 : 1;
        setPinMirror((p) => ({ ...p, [pin]: next }));
        const cmd = `PIN:${pin}:${next}`;
        appendLog(`TX > ${cmd}`);
        if (conn) {
            await conn.sendLine(cmd);
        }
    };

    const modal = (
        <motion.div
            className="hw-bridge-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            onWheel={(e) => e.stopPropagation()}
        >
            <motion.div
                className="hw-bridge-modal"
                initial={{ opacity: 0, scale: 0.96, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="hw-bridge-header">
                    <div className="hw-bridge-title">
                        <i className="ri-usb-line"></i>
                        <div>
                            <h2>Real Hardware Bridge (WebSerial &amp; USB Flash)</h2>
                            <span>Board: {boardType} · Language: {language.toUpperCase()}</span>
                        </div>
                    </div>
                    <button type="button" className="hw-btn" onClick={onClose}>
                        <i className="ri-close-line"></i> Close
                    </button>
                </div>

                <div className="hw-bridge-conn-bar">
                    <span className={`hw-status-pill ${conn ? "connected" : !supported ? "unsupported" : ""}`}>
                        {conn ? `Connected: ${conn.label}` : supported ? "WebSerial Ready" : "Browser Unsupported"}
                    </span>
                    <select
                        className="hw-btn"
                        value={baudRate}
                        onChange={(e) => setBaudRate(Number(e.target.value))}
                        disabled={Boolean(conn)}
                    >
                        {[9600, 38400, 57600, 115200, 921600].map((b) => (
                            <option key={b} value={b}>{b} baud</option>
                        ))}
                    </select>
                    {!conn ? (
                        <button type="button" className="hw-btn primary" onClick={handleConnect} disabled={!supported}>
                            <i className="ri-plug-line"></i> Connect USB Device
                        </button>
                    ) : (
                        <>
                            <button type="button" className="hw-btn" onClick={() => conn.pulseReset()}>
                                <i className="ri-restart-line"></i> Reset (DTR)
                            </button>
                            <button type="button" className="hw-btn danger" onClick={handleDisconnect}>
                                <i className="ri-shut-down-line"></i> Disconnect
                            </button>
                        </>
                    )}
                </div>

                <div className="hw-tabs-row">
                    {[
                        { id: "serial", label: "Live Serial Console" },
                        { id: "flash", label: "Direct USB Flash" },
                        { id: "pins", label: "Pin Bridge" }
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            className={`hw-tab-btn ${tab === t.id ? "active" : ""}`}
                            onClick={() => setTab(t.id)}
                        >
                            <span>{t.label}</span>
                            {tab === t.id && (
                                <motion.span
                                    layoutId="hwBridgeTabLine"
                                    className="hw-tab-underline"
                                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                />
                            )}
                        </button>
                    ))}
                </div>

                <div className="hw-bridge-body">
                    <AnimatePresence mode="wait" initial={false}>
                    {tab === "serial" && (
                        <motion.div
                            key="hw-tab-serial"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            style={{ display: "flex", flexDirection: "column", gap: 12 }}
                        >
                            <div ref={consoleRef} className="hw-console-box">
                                {logs.join("\n")}
                            </div>
                            <div className="hw-send-row">
                                <input
                                    type="text"
                                    placeholder="Send serial command (e.g. AT, STATUS, PIN:13:1)..."
                                    value={txInput}
                                    onChange={(e) => setTxInput(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                                />
                                <button type="button" className="hw-btn primary" onClick={handleSend}>
                                    Send
                                </button>
                                <button type="button" className="hw-btn" onClick={() => setLogs([])}>
                                    Clear
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {tab === "flash" && (
                        <motion.div
                            key="hw-tab-flash"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            style={{ display: "flex", flexDirection: "column", gap: 12 }}
                        >
                            <div className="hw-flash-card">
                                <strong>1. Direct WebSerial MicroPython / CircuitPython Flash (ESP32 / RP2040 Pico)</strong>
                                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                                    Connects via Raw REPL over USB Serial, writes <code>main.py</code> directly to onboard flash, and soft-reboots.
                                </span>
                                <div className="hw-progress-bar">
                                    <div className="hw-progress-fill" style={{ width: `${flashPct}%` }} />
                                </div>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                                    <span style={{ fontSize: 11.5, color: "#7dd3fc", fontFamily: "monospace" }}>{flashMsg}</span>
                                    <button
                                        type="button"
                                        className="hw-btn primary"
                                        disabled={!conn || isFlashing}
                                        onClick={handleFlashPython}
                                    >
                                        <i className="ri-flashlight-line"></i> {isFlashing ? "Flashing..." : "Flash main.py via USB"}
                                    </button>
                                </div>
                            </div>

                            <div className="hw-flash-card">
                                <strong>2. Arduino C++ / Native Binary Flash ({fqbn})</strong>
                                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                                    Browsers cannot run GCC locally; download your <code>.ino</code> sketch or flash via <code>arduino-cli</code>, or test STK500 bootloader sync over USB:
                                </span>
                                <div className="hw-cli-box">{cliCmd}</div>
                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <button type="button" className="hw-btn primary" onClick={handleDownloadSketch}>
                                        <i className="ri-download-line"></i> Download Sketch
                                    </button>
                                    <button type="button" className="hw-btn" onClick={() => navigator.clipboard?.writeText(cliCmd)}>
                                        <i className="ri-file-copy-line"></i> Copy CLI Command
                                    </button>
                                    <button type="button" className="hw-btn" disabled={!conn} onClick={() => conn?.testStk500Sync?.()}>
                                        <i className="ri-pulse-line"></i> Test STK500 Sync
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {tab === "pins" && (
                        <motion.div
                            key="hw-tab-pins"
                            className="hw-flash-card"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <strong>Live Digital Pin Bridge (TX Serial Protocol)</strong>
                            <span style={{ fontSize: 12, color: "#94a3b8" }}>
                                Toggle physical GPIO pins over USB Serial (sends <code>PIN:&lt;num&gt;:&lt;0|1&gt;</code> commands to connected firmware).
                            </span>
                            <div className="hw-pin-mirror-grid">
                                {Object.entries(pinMirror).map(([pin, val]) => (
                                    <button
                                        key={pin}
                                        type="button"
                                        className={`hw-btn ${val ? "primary" : ""}`}
                                        onClick={() => toggleMirrorPin(Number(pin))}
                                    >
                                        <span>GPIO / D{pin}</span>
                                        <strong style={{ marginLeft: "auto" }}>{val ? "HIGH" : "LOW"}</strong>
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </motion.div>
    );

    return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
