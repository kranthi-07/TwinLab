import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./IotDashboard.css";
import virtualIotEngine from "../../../simulation/virtualIotEngine";

export default function IotDashboard({ isOpen, onClose }) {
    const [engineState, setEngineState] = useState(() => ({
        wifiState: virtualIotEngine.wifiState,
        webServer: virtualIotEngine.webServer,
        mqtt: virtualIotEngine.mqtt,
        cloudDashboard: virtualIotEngine.cloudDashboard
    }));

    const [isWebClientOpen, setIsWebClientOpen] = useState(false);
    const [webClientUrl, setWebClientUrl] = useState("http://192.168.1.105/");
    const [webClientResponse, setWebClientResponse] = useState(null);
    const [isWebLoading, setIsWebLoading] = useState(false);

    useEffect(() => {
        const unsubscribe = virtualIotEngine.subscribe((snapshot) => {
            setEngineState(snapshot);
        });
        return unsubscribe;
    }, []);

    // Fetch virtual web page from simulated ESP32 WebServer
    const handleVisitVirtualWeb = async (path = "/") => {
        setIsWebLoading(true);
        const res = await virtualIotEngine.handleWebRequest(path, "GET");
        setWebClientResponse(res);
        setIsWebLoading(false);
    };

    const handleOpenWebClient = () => {
        setIsWebClientOpen(true);
        handleVisitVirtualWeb("/");
    };

    const handleWidgetControlChange = (widgetId, val) => {
        virtualIotEngine.dispatchDashboardControl(widgetId, val);
    };

    const wifi = engineState.wifiState;
    const mqtt = engineState.mqtt;
    const widgets = engineState.cloudDashboard.widgets;

    if (!isOpen) return null;

    return (
        <motion.div 
            className="iot-dashboard-dock"
            initial={{ opacity: 0, x: 30, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 30, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
        >
            {/* ============================================================
               1. IOT DASHBOARD HEADER
            ============================================================ */}
            <div className="iot-header-bar">
                <div className="iot-header-left">
                    <div className="iot-icon-wrap">
                        <i className="ri-wifi-line"></i>
                    </div>
                    <div className="iot-header-titles">
                        <h3>Virtual IoT Cloud Studio</h3>
                        <span className="iot-sub">ESP32 & Pico WebServer & Telemetry</span>
                    </div>
                </div>

                <div className="iot-header-right">
                    <button 
                        type="button" 
                        className="iot-close-btn"
                        onClick={onClose}
                        title="Close IoT Dashboard"
                    >
                        <i className="ri-close-line"></i>
                    </button>
                </div>
            </div>

            {/* ============================================================
               2. WI-FI & WEBSERVER STATUS BAR
            ============================================================ */}
            <div className="iot-network-strip">
                <div className="network-item">
                    <span className="net-lbl">Wi-Fi Status</span>
                    <span className={`net-val ${wifi.isConnected ? "online" : "offline"}`}>
                        <span className="net-dot"></span>
                        {wifi.isConnected ? `${wifi.ssid} (Connected)` : "Disconnected"}
                    </span>
                </div>

                <div className="network-item">
                    <span className="net-lbl">Assigned IP</span>
                    <span className="net-val font-mono">
                        {wifi.isConnected ? wifi.ip : "0.0.0.0"}
                    </span>
                </div>

                {wifi.isConnected && (
                    <button
                        type="button"
                        className="open-web-client-btn"
                        onClick={handleOpenWebClient}
                        title="Open device web server page in virtual browser"
                    >
                        <i className="ri-global-line"></i>
                        <span>Open Web UI</span>
                    </button>
                )}
            </div>

            {/* ============================================================
               3. INTERACTIVE CLOUD DASHBOARD WIDGETS
            ============================================================ */}
            <div className="iot-body-scroll">
                <div className="widgets-grid">
                    {widgets.map((w) => (
                        <div key={w.id} className="iot-widget-card">
                            <div className="widget-card-header">
                                <span className="widget-title">{w.title}</span>
                                <span className="widget-topic font-mono">{w.topic}</span>
                            </div>

                            {/* WIDGET A: RADIAL GAUGE */}
                            {w.type === "gauge" && (() => {
                                const min = w.min || 0;
                                const max = w.max || 100;
                                const val = w.value != null ? w.value : min;
                                const pct = Math.max(0, Math.min(1, (val - min) / (max - min)));
                                const strokeDash = Math.round(pct * 188); // Circumference for r=30 is ~188

                                return (
                                    <div className="gauge-widget-body">
                                        <div className="gauge-svg-wrap">
                                            <svg width="100" height="70" viewBox="0 0 100 70">
                                                <path 
                                                    d="M 20 60 A 30 30 0 0 1 80 60" 
                                                    fill="none" 
                                                    stroke="rgba(255,255,255,0.1)" 
                                                    strokeWidth="8" 
                                                    strokeLinecap="round" 
                                                />
                                                <path 
                                                    d="M 20 60 A 30 30 0 0 1 80 60" 
                                                    fill="none" 
                                                    stroke="#00f0ff" 
                                                    strokeWidth="8" 
                                                    strokeLinecap="round" 
                                                    strokeDasharray="94" 
                                                    strokeDashoffset={94 - (pct * 94)} 
                                                />
                                            </svg>
                                            <div className="gauge-center-reading font-mono">
                                                <strong>{val}</strong>
                                                <span>{w.unit || ""}</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* WIDGET B: TIME SERIES CHART */}
                            {w.type === "chart" && (() => {
                                const pts = w.history || [];
                                const maxPts = 16;
                                const slice = pts.slice(-maxPts);
                                const maxVal = Math.max(1, ...slice.map(p => p.val || 0));

                                return (
                                    <div className="chart-widget-body">
                                        <div className="chart-svg-wrap">
                                            <svg width="100%" height="60" preserveAspectRatio="none">
                                                {slice.length > 1 ? (
                                                    <polyline
                                                        fill="none"
                                                        stroke="#10b981"
                                                        strokeWidth="2.5"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        points={slice.map((p, i) => {
                                                            const x = (i / (maxPts - 1)) * 100;
                                                            const y = 50 - ((p.val / maxVal) * 40);
                                                            return `${x}%,${y}`;
                                                        }).join(" ")}
                                                    />
                                                ) : (
                                                    <text x="50%" y="35" textAnchor="middle" fill="#64748b" fontSize="11">
                                                        Awaiting Telemetry...
                                                    </text>
                                                )}
                                            </svg>
                                        </div>
                                        <div className="chart-footer-row font-mono">
                                            <span>Live Feed</span>
                                            <span className="live-val">{slice.length > 0 ? slice[slice.length - 1].val : 0} {w.unit}</span>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* WIDGET C: CLOUD TOGGLE SWITCH */}
                            {w.type === "toggle" && (
                                <div className="toggle-widget-body">
                                    <span className="toggle-state-text font-mono">
                                        STATE: <strong className={w.state ? "text-emerald" : "text-muted"}>{w.state ? "HIGH (ON)" : "LOW (OFF)"}</strong>
                                    </span>
                                    <button
                                        type="button"
                                        className={`cloud-switch-btn ${w.state ? "on" : "off"}`}
                                        onClick={() => handleWidgetControlChange(w.id, !w.state)}
                                    >
                                        <span className="cloud-switch-thumb"></span>
                                    </button>
                                </div>
                            )}

                            {/* WIDGET D: SLIDER THROTTLE */}
                            {w.type === "slider" && (
                                <div className="slider-widget-body">
                                    <div className="slider-val-row font-mono">
                                        <span>PWM Level</span>
                                        <strong>{w.value || 0} / {w.max || 255}</strong>
                                    </div>
                                    <input 
                                        type="range"
                                        min={w.min || 0}
                                        max={w.max || 255}
                                        value={w.value || 0}
                                        onChange={(e) => handleWidgetControlChange(w.id, e.target.value)}
                                        className="cloud-range-slider"
                                    />
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                {/* MQTT Live Stream Terminal */}
                <div className="mqtt-terminal-panel">
                    <div className="mqtt-term-header">
                        <i className="ri-terminal-line"></i>
                        <span>Virtual MQTT Telemetry Log</span>
                        <span className="mqtt-broker-chip font-mono">{mqtt.broker}</span>
                    </div>
                    <div className="mqtt-term-logs font-mono">
                        {mqtt.history.length === 0 ? (
                            <span className="empty-log-line">Publish messages with client.publish("topic", value) to see telemetry...</span>
                        ) : (
                            mqtt.history.slice(-8).map((msg, i) => (
                                <div key={i} className="mqtt-log-row">
                                    <span className="log-time">[{msg.timestamp}]</span>
                                    <span className="log-topic">{msg.topic}:</span>
                                    <span className="log-val">{msg.value}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* ============================================================
               4. VIRTUAL WEB CLIENT POPUP (HTTP BROWSER)
            ============================================================ */}
            <AnimatePresence>
                {isWebClientOpen && (
                    <div className="virtual-browser-layer">
                        <motion.div 
                            className="virtual-browser-window"
                            initial={{ opacity: 0, scale: 0.95, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        >
                            <div className="browser-titlebar">
                                <div className="browser-controls">
                                    <span className="circle red" onClick={() => setIsWebClientOpen(false)}></span>
                                    <span className="circle yellow"></span>
                                    <span className="circle green"></span>
                                </div>

                                <div className="browser-address-bar font-mono">
                                    <i className="ri-lock-line"></i>
                                    <span>http://{wifi.ip}/</span>
                                    <button 
                                        type="button" 
                                        className="refresh-web-btn"
                                        onClick={() => handleVisitVirtualWeb("/")}
                                        title="Refresh Page"
                                    >
                                        <i className="ri-refresh-line"></i>
                                    </button>
                                </div>

                                <button 
                                    type="button" 
                                    className="browser-close-btn"
                                    onClick={() => setIsWebClientOpen(false)}
                                >
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <div className="browser-viewport">
                                {isWebLoading ? (
                                    <div className="browser-loading font-mono">
                                        <i className="ri-loader-4-line spin"></i>
                                        <span>Connecting to ESP32 WebServer...</span>
                                    </div>
                                ) : webClientResponse?.body ? (
                                    <div 
                                        className="browser-html-content"
                                        dangerouslySetInnerHTML={{ __html: webClientResponse.body }}
                                        onClick={(e) => {
                                            const anchor = e.target.closest("a");
                                            if (anchor) {
                                                e.preventDefault();
                                                const href = anchor.getAttribute("href") || "/";
                                                handleVisitVirtualWeb(href);
                                            }
                                        }}
                                    />
                                ) : (
                                    <div className="browser-empty font-mono">
                                        <i className="ri-server-line"></i>
                                        <h4>No Web Page Served Yet</h4>
                                        <p>Start a server in your firmware with:</p>
                                        <code>WebServer server(80); server.on("/", ...); server.begin();</code>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
