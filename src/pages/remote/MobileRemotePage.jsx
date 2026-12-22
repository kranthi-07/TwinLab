import { useCallback, useEffect, useRef, useState } from "react";
import { CloudRemoteClient } from "../../simulation/cloudRemoteClient";
import VirtualHtmlViewport from "../../components/common/VirtualHtmlViewport";
import "./MobileRemotePage.css";

const INTERACTIVE_TYPES = new Set([
    "pushbutton",
    "tactile-switch",
    "button",
    "slide-switch",
    "spdt-switch",
    "toggle-switch",
    "potentiometer",
    "rotary-pot",
    "dc-supply",
    "power-supply"
]);

export default function MobileRemotePage({ sessionId }) {
    const [status, setStatus] = useState("connecting"); // connecting | connected | offline
    const [hostPresent, setHostPresent] = useState(false);
    const [remoteState, setRemoteState] = useState(null);
    const [webResponse, setWebResponse] = useState(null);
    const [isWebLoading, setIsWebLoading] = useState(false);
    const [customPath, setCustomPath] = useState("/");
    const [serialInput, setSerialInput] = useState("");
    const [activeTab, setActiveTab] = useState("controls"); // controls | iot | serial
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        const onFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
        };
        document.addEventListener("fullscreenchange", onFsChange);
        document.addEventListener("webkitfullscreenchange", onFsChange);
        return () => {
            document.removeEventListener("fullscreenchange", onFsChange);
            document.removeEventListener("webkitfullscreenchange", onFsChange);
        };
    }, []);

    const toggleFullscreen = useCallback(() => {
        const docEl = document.documentElement;
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        if (!isFs) {
            setIsFullscreen(true);
            if (docEl.requestFullscreen) docEl.requestFullscreen().catch(() => {});
            else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
        } else {
            setIsFullscreen(false);
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
    }, []);

    const exitRemote = useCallback(() => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (document.webkitFullscreenElement) document.webkitExitFullscreen?.();
        setIsFullscreen(false);
        window.location.hash = "workspace";
    }, []);
    const bcRef = useRef(null);
    const cloudRef = useRef(null);
    const clientIdRef = useRef(`mob_${Math.random().toString(36).slice(2, 9)}`);

    const sendCommand = useCallback(async (payload) => {
        const enrichedPayload = {
            ...payload,
            cmdId: payload?.cmdId || `${clientIdRef.current}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        };
        if (bcRef.current) {
            try {
                bcRef.current.postMessage({ from: "mobile", type: "command", payload: enrichedPayload });
            } catch {}
        }
        if (cloudRef.current?.isConnected) {
            cloudRef.current.publish({
                from: "mobile",
                clientId: clientIdRef.current,
                type: "command",
                payload: enrichedPayload
            });
        }
        try {
            await fetch("/api/wifi-remote/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session: sessionId,
                    from: "mobile",
                    type: "command",
                    payload: enrichedPayload
                })
            });
        } catch {}
    }, [sessionId]);

    useEffect(() => {
        if (!sessionId) return;

        const handleWebResponsePayload = (payload) => {
            if (String(payload?.requestId || "").startsWith("bg_")) return;
            setWebResponse(payload?.response || null);
            if (payload?.path) setCustomPath(payload.path);
            setIsWebLoading(false);
        };

        // Cloud Internet Relay (works on 4G/5G Mobile Data without same Wi-Fi)
        const cloud = new CloudRemoteClient({
            topic: `twinlab/v3/remote/${sessionId}`,
            onStatusChange: (st) => {
                if (st === "connected") setStatus("connected");
            },
            onConnect: () => {
                cloud.publish({
                    from: "mobile",
                    clientId: clientIdRef.current,
                    type: "mobile_hello"
                });
            },
            onMessage: (msg) => {
                if (!msg || msg.from === "mobile") return;
                if (msg.type === "state") {
                    setRemoteState(msg.payload);
                    setHostPresent(true);
                    setStatus("connected");
                } else if (msg.type === "web_response") {
                    handleWebResponsePayload(msg.payload);
                }
            }
        });
        cloudRef.current = cloud;
        cloud.connect();

        // Same-browser BroadcastChannel fallback
        let bc = null;
        if (typeof BroadcastChannel !== "undefined") {
            try {
                bc = new BroadcastChannel(`twinlab-wifi-remote-${sessionId}`);
                bcRef.current = bc;
                bc.onmessage = (e) => {
                    const msg = e.data;
                    if (!msg || msg.from === "mobile") return;
                    if (msg.type === "state") {
                        setRemoteState(msg.payload);
                        setHostPresent(true);
                        setStatus("connected");
                    } else if (msg.type === "web_response") {
                        handleWebResponsePayload(msg.payload);
                    }
                };
                bc.postMessage({ from: "mobile", type: "mobile_hello" });
            } catch {}
        }

        // LAN SSE Relay (when on local Vite dev server)
        const es = new EventSource(`/api/wifi-remote/events?session=${encodeURIComponent(sessionId)}&role=mobile`);

        es.addEventListener("connected", () => {
            setStatus("connected");
        });

        es.addEventListener("peers", (e) => {
            try {
                const counts = JSON.parse(e.data);
                setHostPresent((counts.hosts || 0) > 0);
            } catch {}
        });

        es.addEventListener("state", (e) => {
            try {
                const payload = JSON.parse(e.data);
                setRemoteState(payload);
                setHostPresent(true);
                setStatus("connected");
            } catch {}
        });

        es.addEventListener("web_response", (e) => {
            try {
                const payload = JSON.parse(e.data);
                handleWebResponsePayload(payload);
            } catch {}
        });

        es.onerror = () => {
            if (!cloud.isConnected) {
                setStatus("offline");
            }
        };

        const handleBeforeUnload = () => {
            if (cloud.isConnected) {
                cloud.publish({
                    from: "mobile",
                    clientId: clientIdRef.current,
                    type: "mobile_bye"
                });
            }
        };
        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            window.removeEventListener("beforeunload", handleBeforeUnload);
            handleBeforeUnload();
            cloud.close();
            cloudRef.current = null;
            es.close();
            if (bc) bc.close();
            bcRef.current = null;
        };
    }, [sessionId]);

    const workspace = remoteState?.workspace || {};
    const iot = remoteState?.iot || {};
    const widgets = iot.widgets || [];
    const routes = iot.webServer?.routes || [];
    const interactiveComponents = (workspace.components || []).filter((c) => INTERACTIVE_TYPES.has(c.type));
    const pins = workspace.pins || [];
    const serialLogs = workspace.serialLogs || [];

    const requestWebPage = useCallback((path = "/") => {
        const target = path || "/";
        setCustomPath(target);
        setIsWebLoading(true);
        sendCommand({
            action: "iot:web_request",
            path: target,
            method: "GET",
            requestId: Date.now()
        });
    }, [sendCommand]);

    useEffect(() => {
        if (activeTab === "iot" && hostPresent && iot.webServer?.isRunning && !webResponse && !isWebLoading) {
            requestWebPage("/");
        }
    }, [activeTab, hostPresent, iot.webServer?.isRunning, webResponse, isWebLoading, requestWebPage]);

    const handleSendSerial = (e) => {
        e.preventDefault();
        const txt = serialInput.trim();
        if (!txt) return;
        sendCommand({ action: "mcu:serial_send", text: txt });
        setSerialInput("");
    };

    return (
        <div className={`mobile-remote-shell ${isFullscreen ? "is-fullscreen" : ""}`}>
            {isFullscreen && (
                <div className="mr-fs-floating-controls">
                    <button
                        type="button"
                        className="mr-fs-pill-btn"
                        onClick={toggleFullscreen}
                        title="Exit Fullscreen"
                    >
                        <i className="ri-fullscreen-exit-line"></i>
                        <span>Exit Full</span>
                    </button>
                    <button
                        type="button"
                        className="mr-fs-pill-btn exit"
                        onClick={exitRemote}
                        title="Exit Mobile Controller"
                    >
                        <i className="ri-logout-box-r-line"></i>
                        <span>Exit</span>
                    </button>
                </div>
            )}

            {!isFullscreen && (
                <header className="mobile-remote-header">
                <div className="mr-brand">
                    <div className="mr-logo">
                        <i className="ri-cpu-line"></i>
                    </div>
                    <div>
                        <h1>TwinLab Wi-Fi Remote</h1>
                        <div className="mr-sub">
                            <span className={`mr-dot ${hostPresent ? "live" : status === "connected" ? "wait" : "off"}`}></span>
                            <span>
                                {hostPresent
                                    ? `Synced · ${workspace.boardName || "Workspace"}`
                                    : status === "connected"
                                        ? "Waiting for Studio..."
                                        : "Reconnecting..."}
                            </span>
                            <span className="mr-sess">#{sessionId}</span>
                        </div>
                    </div>
                </div>

                <div className="mr-header-actions">
                    <button
                        type="button"
                        className={`mr-sim-btn ${workspace.isSimulating ? "running" : ""}`}
                        onClick={() => sendCommand({ action: "sim:toggle", run: !workspace.isSimulating })}
                    >
                        <i className={workspace.isSimulating ? "ri-stop-fill" : "ri-play-fill"}></i>
                        <span>{workspace.isSimulating ? "Stop" : "Run"}</span>
                    </button>
                    <button
                        type="button"
                        className="mr-exit-btn"
                        onClick={toggleFullscreen}
                        title="Fullscreen (Hide Chrome Top/Bottom Bars)"
                    >
                        <i className="ri-fullscreen-line"></i>
                        <span>Full</span>
                    </button>
                    <button
                        type="button"
                        className="mr-exit-btn"
                        onClick={exitRemote}
                        title="Exit Remote & Return to Studio"
                    >
                        <i className="ri-logout-box-r-line"></i>
                        <span>Exit</span>
                    </button>
                </div>
            </header>
            )}

            {!isFullscreen && (
            <nav className="mr-tabs">
                <button
                    type="button"
                    className={activeTab === "controls" ? "active" : ""}
                    onClick={() => setActiveTab("controls")}
                >
                    <i className="ri-gamepad-line"></i>
                    Controls
                </button>
                <button
                    type="button"
                    className={activeTab === "iot" ? "active" : ""}
                    onClick={() => setActiveTab("iot")}
                >
                    <i className="ri-wifi-line"></i>
                    IoT & Web
                </button>
                <button
                    type="button"
                    className={activeTab === "serial" ? "active" : ""}
                    onClick={() => setActiveTab("serial")}
                >
                    <i className="ri-terminal-box-line"></i>
                    Pins & Serial
                </button>
            </nav>
            )}

            <main className="mr-content">
                {activeTab === "controls" && (
                    <>
                        <section className="mr-section">
                            <div className="mr-section-title">
                                <span>Circuit Inputs</span>
                                <span className="mr-count">{interactiveComponents.length}</span>
                            </div>

                            {interactiveComponents.length === 0 ? (
                                <div className="mr-empty">
                                    No pushbuttons, switches, or potentiometers on the canvas yet. Add one in TwinLab Studio or switch to the <strong>IoT & Web</strong> tab!
                                </div>
                            ) : (
                                <div className="mr-grid">
                                    {interactiveComponents.map((comp) => {
                                        const name = comp.label || comp.name || comp.type;
                                        if (comp.type === "pushbutton" || comp.type === "tactile-switch" || comp.type === "button") {
                                            return (
                                                <div key={comp.id} className="mr-card">
                                                    <div className="mr-card-head">
                                                        <strong>{name}</strong>
                                                        <span className={`mr-tag ${comp.pressed ? "on" : ""}`}>
                                                            {comp.pressed ? "PRESSED" : "RELEASED"}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={`mr-push-pad ${comp.pressed ? "pressed" : ""}`}
                                                        onPointerDown={() =>
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { pressed: true },
                                                                description: `pressed ${name}`
                                                            })
                                                        }
                                                        onPointerUp={() =>
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { pressed: false },
                                                                description: `released ${name}`
                                                            })
                                                        }
                                                        onPointerLeave={() =>
                                                            comp.pressed &&
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { pressed: false },
                                                                description: `released ${name}`
                                                            })
                                                        }
                                                        onPointerCancel={() =>
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { pressed: false },
                                                                description: `released ${name}`
                                                            })
                                                        }
                                                    >
                                                        <i className="ri-fingerprint-line"></i>
                                                        HOLD TO PRESS
                                                    </button>
                                                </div>
                                            );
                                        }

                                        if (comp.type === "slide-switch" || comp.type === "spdt-switch" || comp.type === "toggle-switch") {
                                            const isOn = Boolean(comp.isClosed);
                                            return (
                                                <div key={comp.id} className="mr-card">
                                                    <div className="mr-card-head">
                                                        <strong>{name}</strong>
                                                        <span className={`mr-tag ${isOn ? "on" : ""}`}>{isOn ? "ON" : "OFF"}</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={`mr-toggle-btn ${isOn ? "on" : ""}`}
                                                        onClick={() =>
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { isClosed: !isOn },
                                                                description: `switched ${name} ${!isOn ? "ON" : "OFF"}`
                                                            })
                                                        }
                                                    >
                                                        <span>{isOn ? "Turn OFF" : "Turn ON"}</span>
                                                    </button>
                                                </div>
                                            );
                                        }

                                        if (comp.type === "potentiometer" || comp.type === "rotary-pot") {
                                            const pct = Math.round(((comp.wiper ?? comp.value ?? 0.5) <= 1 ? (comp.wiper ?? comp.value ?? 0.5) * 100 : comp.value) || 0);
                                            return (
                                                <div key={comp.id} className="mr-card">
                                                    <div className="mr-card-head">
                                                        <strong>{name}</strong>
                                                        <span className="mr-tag on">{pct}%</span>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="100"
                                                        value={pct}
                                                        className="mr-slider"
                                                        onChange={(e) => {
                                                            const nextPct = Number(e.target.value);
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { wiper: nextPct / 100, value: nextPct / 100 },
                                                                description: `set ${name} to ${nextPct}%`
                                                            });
                                                        }}
                                                    />
                                                </div>
                                            );
                                        }

                                        if (comp.type === "dc-supply" || comp.type === "power-supply") {
                                            const volts = Number(comp.voltage ?? 5);
                                            return (
                                                <div key={comp.id} className="mr-card">
                                                    <div className="mr-card-head">
                                                        <strong>{name}</strong>
                                                        <span className="mr-tag on">{volts.toFixed(1)} V</span>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="12"
                                                        step="0.5"
                                                        value={volts}
                                                        className="mr-slider"
                                                        onChange={(e) => {
                                                            const v = Number(e.target.value);
                                                            sendCommand({
                                                                action: "circuit:component_action",
                                                                componentId: comp.id,
                                                                updates: { voltage: v },
                                                                description: `set ${name} to ${v}V`
                                                            });
                                                        }}
                                                    />
                                                </div>
                                            );
                                        }

                                        return null;
                                    })}
                                </div>
                            )}
                        </section>

                        <section className="mr-section">
                            <div className="mr-section-title">
                                <span>IoT Cloud Quick Controls</span>
                                <span className="mr-count">{widgets.length}</span>
                            </div>
                            <div className="mr-grid">
                                {widgets.map((w) => (
                                    <div key={w.id} className="mr-card">
                                        <div className="mr-card-head">
                                            <strong>{w.title}</strong>
                                            <span className="mr-topic">{w.topic}</span>
                                        </div>
                                        {w.type === "toggle" && (
                                            <button
                                                type="button"
                                                className={`mr-toggle-btn ${w.state ? "on" : ""}`}
                                                onClick={() =>
                                                    sendCommand({
                                                        action: "iot:control",
                                                        widgetId: w.id,
                                                        value: !w.state,
                                                        label: w.title
                                                    })
                                                }
                                            >
                                                {w.state ? "ON (Tap to Turn OFF)" : "OFF (Tap to Turn ON)"}
                                            </button>
                                        )}
                                        {w.type === "slider" && (
                                            <div>
                                                <div className="mr-slider-val">{w.value ?? 0}</div>
                                                <input
                                                    type="range"
                                                    min={w.min ?? 0}
                                                    max={w.max ?? 255}
                                                    value={w.value ?? 0}
                                                    className="mr-slider"
                                                    onChange={(e) =>
                                                        sendCommand({
                                                            action: "iot:control",
                                                            widgetId: w.id,
                                                            value: Number(e.target.value),
                                                            label: w.title
                                                        })
                                                    }
                                                />
                                            </div>
                                        )}
                                        {(w.type === "gauge" || w.type === "chart") && (
                                            <div className="mr-telemetry-val">
                                                {w.type === "gauge"
                                                    ? `${w.value ?? 0} ${w.unit || ""}`
                                                    : `${w.history?.[w.history.length - 1]?.val ?? "—"} ${w.unit || ""}`}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </section>
                    </>
                )}

                {activeTab === "iot" && (
                    <section className="mr-section">
                        <div className="mr-section-title">
                            <span>MCU Virtual Website</span>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                {webResponse?.body && (
                                    <button
                                        type="button"
                                        className="mr-launch-web-btn"
                                        style={{ padding: "5px 10px", fontSize: "11px" }}
                                        onClick={() => {
                                            if (!isFullscreen) toggleFullscreen();
                                        }}
                                        title="Launch Web App in Fullscreen"
                                    >
                                        <i className="ri-fullscreen-line"></i>
                                        <span>Launch Fullscreen App</span>
                                    </button>
                                )}
                                <span className={`mr-tag ${iot.webServer?.isRunning ? "on" : ""}`}>
                                    {iot.webServer?.isRunning ? `PORT ${iot.webServer.port || 80}` : "STOPPED"}
                                </span>
                            </div>
                        </div>

                        <div className="mr-card">
                            <form
                                className="mr-browser-bar"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    requestWebPage(customPath || "/");
                                }}
                            >
                                <span className="mr-browser-prefix">
                                    http://{iot.wifiState?.ip || "192.168.1.105"}
                                </span>
                                <input
                                    type="text"
                                    value={customPath}
                                    onChange={(e) => setCustomPath(e.target.value)}
                                    placeholder="/"
                                />
                                <button
                                    type="button"
                                    className="mr-refresh-btn"
                                    onClick={() => requestWebPage(customPath || "/")}
                                    title="Refresh Website"
                                >
                                    <i className={isWebLoading ? "ri-loader-4-line spin" : "ri-refresh-line"}></i>
                                </button>
                                <button type="submit" className="mr-go-btn">Go</button>
                            </form>

                            {routes.length > 0 && (
                                <div className="mr-route-pills">
                                    {routes.map((r) => (
                                        <button
                                            key={r}
                                            type="button"
                                            className="mr-route-btn"
                                            onClick={() => requestWebPage(r)}
                                        >
                                            {r}
                                        </button>
                                    ))}
                                </div>
                            )}

                                {webResponse?.body ? (
                                    typeof webResponse.body === "string" &&
                                    (webResponse.contentType?.includes("html") || webResponse.body.trim().startsWith("<")) ? (
                                        <VirtualHtmlViewport
                                            className="mr-html-viewport"
                                            html={webResponse.body}
                                            onNavigate={(href) => requestWebPage(href)}
                                            onFetch={async (url, method) => {
                                                sendCommand({
                                                    action: "iot:web_request",
                                                    path: url,
                                                    method,
                                                    requestId: `bg_${Date.now()}`
                                                });
                                                return { status: 200, body: "OK" };
                                            }}
                                        />
                                    ) : (
                                    <div className="mr-http-resp">
                                        <div className="mr-http-meta">
                                            HTTP {webResponse.status} · {webResponse.contentType}
                                        </div>
                                        <pre>{webResponse.body}</pre>
                                    </div>
                                )
                            ) : (
                                <div className="mr-web-empty">
                                    <i className="ri-global-line"></i>
                                    <p>
                                        {iot.webServer?.isRunning
                                            ? "Tap Go or Refresh to load the live MCU website."
                                            : "Start the simulation on your PC (or tap Run above) to launch the MCU website."}
                                    </p>
                                    {iot.webServer?.isRunning && (
                                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                                            <button
                                                type="button"
                                                className="mr-launch-web-btn"
                                                onClick={() => requestWebPage("/")}
                                            >
                                                <i className="ri-rocket-line"></i>
                                                Load Website (/)
                                            </button>
                                            <button
                                                type="button"
                                                className="mr-launch-web-btn"
                                                style={{ background: "linear-gradient(135deg, #0284c7, #2563eb)" }}
                                                onClick={() => {
                                                    requestWebPage("/");
                                                    if (!isFullscreen) toggleFullscreen();
                                                }}
                                            >
                                                <i className="ri-fullscreen-line"></i>
                                                Launch Fullscreen App
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {activeTab === "serial" && (
                    <>
                        <section className="mr-section">
                            <div className="mr-section-title">
                                <span>Live MCU Pins</span>
                                <span className="mr-count">{pins.length}</span>
                            </div>
                            {pins.length === 0 ? (
                                <div className="mr-empty">Start simulation to view live GPIO pin states.</div>
                            ) : (
                                <div className="mr-pin-grid">
                                    {pins.map((p) => (
                                        <div key={p.pin} className={`mr-pin-chip ${p.high ? "high" : ""}`}>
                                            <span className="pin-name">{p.pin}</span>
                                            <span className="pin-val">
                                                {p.pwm != null ? `${Math.round(p.pwm)}%` : p.high ? "HIGH" : "LOW"}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="mr-section">
                            <div className="mr-section-title">
                                <span>Serial Monitor</span>
                            </div>
                            <div className="mr-serial-box">
                                {serialLogs.length === 0 ? (
                                    <div className="mr-serial-empty">No serial output yet...</div>
                                ) : (
                                    serialLogs.map((line, i) => (
                                        <div key={i} className="mr-serial-line">
                                            {typeof line === "string" ? line : line.text || JSON.stringify(line)}
                                        </div>
                                    ))
                                )}
                            </div>
                            <form className="mr-path-form" onSubmit={handleSendSerial}>
                                <input
                                    type="text"
                                    value={serialInput}
                                    onChange={(e) => setSerialInput(e.target.value)}
                                    placeholder="Send command to MCU Serial..."
                                />
                                <button type="submit">Send</button>
                            </form>
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}
