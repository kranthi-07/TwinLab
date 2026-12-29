import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import virtualBluetoothEngine from "../../../simulation/virtualBluetoothEngine";
import { copyTextToClipboard } from "../../../utils/clipboard";
import "./BluetoothTerminalModal.css";

const HC05_SAMPLE = `#include <SoftwareSerial.h>
SoftwareSerial bt(10, 11); // RX=10 (to HC-05 TXD), TX=11 (to HC-05 RXD)

void setup() {
  Serial.begin(9600);
  bt.begin(9600);
  pinMode(13, OUTPUT);
  bt.println("HC-05 Bluetooth Ready!");
}

void loop() {
  if (bt.available()) {
    String cmd = bt.readStringUntil('\\n');
    cmd.trim();
    if (cmd == "1" || cmd == "ON") {
      digitalWrite(13, HIGH);
      bt.println("LED -> ON");
    } else if (cmd == "0" || cmd == "OFF") {
      digitalWrite(13, LOW);
      bt.println("LED -> OFF");
    } else {
      bt.print("Echo: ");
      bt.println(cmd);
    }
  }
  delay(20);
}`;

export default function BluetoothTerminalModal({ isOpen, onClose }) {
    const [btState, setBtState] = useState(() => virtualBluetoothEngine.getSnapshot());
    const [input, setInput] = useState("");
    const [bleError, setBleError] = useState("");
    const [copiedSketch, setCopiedSketch] = useState(false);
    const logEndRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        return virtualBluetoothEngine.subscribe(setBtState);
    }, [isOpen]);

    useEffect(() => {
        logEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [btState.logs.length]);

    const handleSend = (e) => {
        e.preventDefault();
        const txt = input.trim();
        if (!txt) return;
        virtualBluetoothEngine.sendFromTerminal(txt);
        setInput("");
    };

    const handleConnectReal = async () => {
        setBleError("");
        try {
            await virtualBluetoothEngine.connectRealDevice();
        } catch (err) {
            setBleError(err?.message || "Failed to pair Web Bluetooth device.");
        }
    };

    const handleCopySketch = async () => {
        await copyTextToClipboard(HC05_SAMPLE);
        setCopiedSketch(true);
        setTimeout(() => setCopiedSketch(false), 1800);
    };

    return createPortal(
        <AnimatePresence>
            {isOpen && (
            <motion.div
                className="bt-modal-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
            >
                <motion.div
                    className="bt-modal"
                    initial={{ opacity: 0, scale: 0.95, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 8 }}
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="bt-header">
                        <div className="bt-title-wrap">
                            <div className="bt-icon">
                                <i className="ri-bluetooth-line"></i>
                            </div>
                            <div>
                                <h3>Bluetooth Real-Time Terminal</h3>
                                <p>HC-05 SPP &amp; ESP32 BluetoothSerial · Virtual + Web Bluetooth</p>
                            </div>
                        </div>

                        <div className="bt-header-right">
                            <span className={`bt-status-pill ${btState.isConnected ? "connected" : ""}`}>
                                <span className="dot"></span>
                                {btState.isConnected
                                    ? `${btState.deviceName} (${btState.mode === "web-bluetooth" ? "BLE Hardware" : "Virtual"})`
                                    : "Disconnected"}
                            </span>
                            <button type="button" className="bt-close-btn" onClick={onClose}>
                                <i className="ri-close-line"></i>
                            </button>
                        </div>
                    </div>

                    <div className="bt-toolbar">
                        {btState.isConnected ? (
                            <button
                                type="button"
                                className="bt-btn danger"
                                onClick={() => virtualBluetoothEngine.disconnect()}
                            >
                                <i className="ri-link-unlink-m"></i> Disconnect
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="bt-btn primary"
                                onClick={() => virtualBluetoothEngine.connectVirtual("HC-05-TwinLab")}
                            >
                                <i className="ri-bluetooth-connect-line"></i> Connect Virtual HC-05
                            </button>
                        )}

                        <button type="button" className="bt-btn ble" onClick={handleConnectReal}>
                            <i className="ri-radar-line"></i> Pair Real BLE Device
                        </button>

                        <button type="button" className="bt-btn ghost" onClick={handleCopySketch}>
                            <i className={copiedSketch ? "ri-check-line" : "ri-code-s-slash-line"}></i>
                            {copiedSketch ? "Copied Sketch!" : "Copy HC-05 Sketch"}
                        </button>

                        <button
                            type="button"
                            className="bt-btn ghost"
                            onClick={() => virtualBluetoothEngine.clearLogs()}
                        >
                            <i className="ri-delete-bin-line"></i> Clear
                        </button>
                    </div>

                    {bleError && (
                        <div className="bt-error-banner">
                            <i className="ri-error-warning-line"></i>
                            <span>{bleError}</span>
                        </div>
                    )}

                    <div className="bt-log-box">
                        {btState.logs.length === 0 ? (
                            <div className="bt-log-empty">
                                Connect Virtual HC-05 or Pair a Real BLE Device, then send commands below or run your Arduino/ESP32 Bluetooth sketch.
                            </div>
                        ) : (
                            btState.logs.map((item) => (
                                <div key={item.id} className={`bt-log-line dir-${item.dir.toLowerCase()}`}>
                                    <span className="time">{item.time}</span>
                                    <span className="dir">{item.dir}</span>
                                    <span className="txt">{item.text}</span>
                                </div>
                            ))
                        )}
                        <div ref={logEndRef} />
                    </div>

                    <div className="bt-quick-pad">
                        {["1", "0", "ON", "OFF", "AT", "AT+NAME?"].map((cmd) => (
                            <button
                                key={cmd}
                                type="button"
                                onClick={() => virtualBluetoothEngine.sendFromTerminal(cmd)}
                            >
                                {cmd}
                            </button>
                        ))}
                    </div>

                    <form className="bt-send-form" onSubmit={handleSend}>
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Send Bluetooth data (e.g. ON, OFF, AT, hello)..."
                        />
                        <button type="submit">
                            <i className="ri-send-plane-2-line"></i> Send
                        </button>
                    </form>
                </motion.div>
            </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}
