import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import "./IotDashboard.css";
import virtualIotEngine from "../../../simulation/virtualIotEngine";
import { copyTextToClipboard } from "../../../utils/clipboard";
import WifiRemoteModal from "../WifiRemote/WifiRemoteModal";
import VirtualHtmlViewport from "../../common/VirtualHtmlViewport";

const MQTT_STARTER_SNIPPET = `#include <WiFi.h>
#include <PubSubClient.h>

WiFiClient espClient;
PubSubClient client(espClient);

void onMqttMessage(char* topic, byte* payload, unsigned int len) {
  String msg;
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];
  if (String(topic) == "device/led") {
    digitalWrite(2, msg == "1" ? HIGH : LOW);
  } else if (String(topic) == "device/speed") {
    analogWrite(13, msg.toInt());
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(2, OUTPUT);
  WiFi.begin("TwinLab_WiFi", "12345678");
  client.setServer("broker.twinlab.io", 1883);
  client.setCallback(onMqttMessage);
  client.connect("ESP32_IoT");
  client.subscribe("device/led");
  client.subscribe("device/speed");
}

void loop() {
  client.loop();
  int adc = analogRead(34);
  float tempC = 22.0 + (adc / 4095.0) * 18.0;
  client.publish("device/sensor", String(tempC, 1).c_str());
  client.publish("device/telemetry", String(adc).c_str());
  delay(1000);
}`;

export default function IotDashboard({ isOpen, onClose }) {
    const [engineState, setEngineState] = useState(() => ({
        wifiState: virtualIotEngine.wifiState,
        webServer: virtualIotEngine.webServer,
        mqtt: virtualIotEngine.mqtt,
        cloudDashboard: virtualIotEngine.cloudDashboard
    }));

    const [isWebClientOpen, setIsWebClientOpen] = useState(false);
    const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
    const [webClientUrl, setWebClientUrl] = useState("http://192.168.1.105/");
    const [webClientResponse, setWebClientResponse] = useState(null);
    const [isWebLoading, setIsWebLoading] = useState(false);
    const [editingTopicId, setEditingTopicId] = useState(null);
    const [topicDraft, setTopicDraft] = useState("");
    const [testTopic, setTestTopic] = useState("device/sensor");
    const [testPayload, setTestPayload] = useState("28");
    const [copiedMqtt, setCopiedMqtt] = useState(false);
    const [isWifiRemoteOpen, setIsWifiRemoteOpen] = useState(false);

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
        if (res && [301, 302, 303, 307, 308].includes(res.status) && (res.headers?.Location || res.headers?.location)) {
            const loc = res.headers.Location || res.headers.location;
            const redirectRes = await virtualIotEngine.handleWebRequest(loc, "GET");
            setWebClientResponse(redirectRes);
        } else {
            setWebClientResponse(res);
        }
        setIsWebLoading(false);
    };

    const handleOpenWebClient = () => {
        setIsBrowserFullscreen(false);
        setIsWebClientOpen(true);
        handleVisitVirtualWeb("/");
    };

    const handleLaunchFullscreenApp = () => {
        setIsBrowserFullscreen(true);
        setIsWebClientOpen(true);
        document.documentElement.requestFullscreen?.().catch(() => {});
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

                <div className="iot-header-right" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <button
                        type="button"
                        onClick={() => setIsWifiRemoteOpen(true)}
                        title="Pair Mobile Phone over Wi-Fi (QR Code)"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: "1px solid rgba(16, 185, 129, 0.4)",
                            background: "rgba(16, 185, 129, 0.14)",
                            color: "#34d399",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer"
                        }}
                    >
                        <i className="ri-qr-code-line"></i>
                        <span>Phone Remote</span>
                    </button>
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
            <WifiRemoteModal isOpen={isWifiRemoteOpen} onClose={() => setIsWifiRemoteOpen(false)} />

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
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                            type="button"
                            className="open-web-client-btn"
                            onClick={handleOpenWebClient}
                            title="Open device web server page in virtual tablet browser"
                        >
                            <i className="ri-tablet-line"></i>
                            <span>Tablet View</span>
                        </button>
                        <button
                            type="button"
                            className="open-web-client-btn"
                            onClick={handleLaunchFullscreenApp}
                            title="Launch device web app in fullscreen mode"
                            style={{ background: "linear-gradient(135deg, #0284c7, #2563eb)", borderColor: "#38bdf8" }}
                        >
                            <i className="ri-fullscreen-line"></i>
                            <span>Launch Fullscreen App</span>
                        </button>
                    </div>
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
                                {editingTopicId === w.id ? (
                                    <input
                                        type="text"
                                        className="widget-topic-input font-mono"
                                        value={topicDraft}
                                        autoFocus
                                        onChange={(e) => setTopicDraft(e.target.value)}
                                        onBlur={() => {
                                            virtualIotEngine.updateWidgetTopic(w.id, topicDraft);
                                            setEditingTopicId(null);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                virtualIotEngine.updateWidgetTopic(w.id, topicDraft);
                                                setEditingTopicId(null);
                                            } else if (e.key === "Escape") {
                                                setEditingTopicId(null);
                                            }
                                        }}
                                    />
                                ) : (
                                    <span
                                        className="widget-topic font-mono"
                                        title="Click to edit MQTT topic"
                                        style={{ cursor: "pointer" }}
                                        onClick={() => {
                                            setEditingTopicId(w.id);
                                            setTopicDraft(w.topic);
                                        }}
                                    >
                                        {w.topic} <i className="ri-edit-line" style={{ fontSize: 9, opacity: 0.7 }}></i>
                                    </span>
                                )}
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

                {/* MQTT Live Stream Terminal + Interactive Publisher */}
                <div className="mqtt-terminal-panel">
                    <div className="mqtt-term-header">
                        <i className="ri-terminal-line"></i>
                        <span>Virtual MQTT Telemetry Log</span>
                        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                            <button
                                type="button"
                                className="mqtt-mini-btn"
                                title="Copy starter ESP32/ESP8266 MQTT code for these 4 widgets"
                                onClick={async () => {
                                    const ok = await copyTextToClipboard(MQTT_STARTER_SNIPPET);
                                    if (ok) {
                                        setCopiedMqtt(true);
                                        setTimeout(() => setCopiedMqtt(false), 1800);
                                    }
                                }}
                            >
                                <i className={copiedMqtt ? "ri-check-line" : "ri-code-s-slash-line"}></i>
                                <span>{copiedMqtt ? "Copied!" : "Copy Code"}</span>
                            </button>
                            <button
                                type="button"
                                className="mqtt-mini-btn"
                                title="Clear MQTT log"
                                onClick={() => virtualIotEngine.clearMqttHistory()}
                            >
                                <i className="ri-delete-bin-line"></i>
                            </button>
                            <span className="mqtt-broker-chip font-mono" style={{ marginLeft: 0 }}>{mqtt.broker}</span>
                        </div>
                    </div>

                    {/* Interactive MQTT Publish Tester */}
                    <form
                        className="mqtt-publish-bar"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!testTopic.trim()) return;
                            virtualIotEngine.publishMqtt(testTopic.trim(), testPayload);
                        }}
                    >
                        <input
                            type="text"
                            className="mqtt-pub-input font-mono"
                            value={testTopic}
                            onChange={(e) => setTestTopic(e.target.value)}
                            placeholder="topic (e.g. device/sensor)"
                        />
                        <input
                            type="text"
                            className="mqtt-pub-input mqtt-pub-val font-mono"
                            value={testPayload}
                            onChange={(e) => setTestPayload(e.target.value)}
                            placeholder="value"
                        />
                        <button type="submit" className="mqtt-pub-send-btn">
                            <i className="ri-send-plane-fill"></i>
                            <span>Publish</span>
                        </button>
                    </form>

                    <div className="mqtt-term-logs font-mono">
                        {mqtt.history.length === 0 ? (
                            <span className="empty-log-line">Publish from sketch or use the bar above to test widgets live...</span>
                        ) : (
                            mqtt.history.slice(-15).map((msg, i) => (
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
               4. VIRTUAL WEB CLIENT POPUP (PORTALED OVER FULL WORKSPACE)
            ============================================================ */}
            {typeof document !== "undefined" && createPortal(
                <AnimatePresence>
                    {isWebClientOpen && (
                        <div className={`virtual-browser-layer ${isBrowserFullscreen ? "is-fullscreen" : ""}`}>
                            <motion.div 
                                className={`virtual-browser-window ${isBrowserFullscreen ? "is-fullscreen" : ""}`}
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                            >
                                <div className="browser-titlebar">
                                    <div className="browser-controls">
                                        <span className="circle red" onClick={() => {
                                            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                                            setIsBrowserFullscreen(false);
                                            setIsWebClientOpen(false);
                                        }}></span>
                                        <span className="circle yellow"></span>
                                        <span className="circle green" onClick={() => {
                                            const next = !isBrowserFullscreen;
                                            setIsBrowserFullscreen(next);
                                            if (next) {
                                                document.documentElement.requestFullscreen?.().catch(() => {});
                                            } else if (document.fullscreenElement) {
                                                document.exitFullscreen?.().catch(() => {});
                                            }
                                        }}></span>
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
                                        onClick={() => {
                                            const next = !isBrowserFullscreen;
                                            setIsBrowserFullscreen(next);
                                            if (next) {
                                                document.documentElement.requestFullscreen?.().catch(() => {});
                                            } else if (document.fullscreenElement) {
                                                document.exitFullscreen?.().catch(() => {});
                                            }
                                        }}
                                        title={isBrowserFullscreen ? "Exit Fullscreen" : "Fullscreen (Hide Chrome Bars)"}
                                    >
                                        <i className={isBrowserFullscreen ? "ri-fullscreen-exit-line" : "ri-fullscreen-line"}></i>
                                    </button>

                                    <button 
                                        type="button" 
                                        className="browser-close-btn"
                                        onClick={() => {
                                            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                                            setIsBrowserFullscreen(false);
                                            setIsWebClientOpen(false);
                                        }}
                                        title="Close Browser"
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
                                        <VirtualHtmlViewport
                                            className="browser-html-content"
                                            html={typeof webClientResponse.body === "string" ? webClientResponse.body : ""}
                                            onNavigate={(href) => handleVisitVirtualWeb(href)}
                                            onFetch={(url, method) => virtualIotEngine.handleWebRequest(url, method, {}, { silent: true })}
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
                </AnimatePresence>,
                document.body
            )}
        </motion.div>
    );
}
