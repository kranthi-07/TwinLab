import virtualIotEngine from "./virtualIotEngine";

const SESSION_STORAGE_KEY = "twinlab_wifi_remote_session";

function generateSessionId() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) {
        out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
}

function getOrCreateSessionId() {
    try {
        const existing = sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (existing && /^[A-Z0-9]{4,12}$/.test(existing)) return existing;
        const fresh = generateSessionId();
        sessionStorage.setItem(SESSION_STORAGE_KEY, fresh);
        return fresh;
    } catch {
        return generateSessionId();
    }
}

class WifiRemoteBridge {
    constructor() {
        this.sessionId = getOrCreateSessionId();
        this.listeners = new Set();
        this.eventSource = null;
        this.broadcastChannel = null;
        this.relayStatus = "idle"; // "idle" | "connecting" | "connected" | "offline"
        this.peerCount = { hosts: 0, mobiles: 0 };
        this.activityLog = [];
        this.lanInfo = null;
        this.latestWorkspaceSnapshot = {
            isSimulating: false,
            boardName: "No MCU",
            components: [],
            pins: [],
            serialLogs: []
        };
        this.lastPushTimer = null;
        this.iotUnsubscribe = null;
        this.isStarted = false;
    }

    startHost() {
        if (this.isStarted || typeof window === "undefined") return;
        this.isStarted = true;
        this.connectRelay();
        this.fetchLanInfo();

        this.iotUnsubscribe = virtualIotEngine.subscribe(() => {
            this.scheduleStatePush();
        });
    }

    stopHost() {
        this.isStarted = false;
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
        if (this.broadcastChannel) {
            this.broadcastChannel.close();
            this.broadcastChannel = null;
        }
        if (this.iotUnsubscribe) {
            this.iotUnsubscribe();
            this.iotUnsubscribe = null;
        }
        this.relayStatus = "idle";
        this.notify();
    }

    regenerateSession() {
        const fresh = generateSessionId();
        this.sessionId = fresh;
        try {
            sessionStorage.setItem(SESSION_STORAGE_KEY, fresh);
        } catch {}
        this.peerCount = { hosts: 1, mobiles: 0 };
        this.activityLog = [];
        if (this.isStarted) {
            if (this.eventSource) {
                this.eventSource.close();
                this.eventSource = null;
            }
            if (this.broadcastChannel) {
                this.broadcastChannel.close();
                this.broadcastChannel = null;
            }
            this.connectRelay();
        }
        this.notify();
        return fresh;
    }

    async fetchLanInfo() {
        try {
            const res = await fetch("/api/wifi-remote/info");
            if (!res.ok) throw new Error("Info endpoint unavailable");
            const data = await res.json();
            if (data?.ok) {
                this.lanInfo = data;
                this.notify();
                return data;
            }
        } catch {
            this.lanInfo = {
                ok: false,
                ips: [],
                primaryIp: window.location.hostname || "localhost",
                port: Number(window.location.port) || 5174
            };
            this.notify();
        }
        return this.lanInfo;
    }

    connectRelay() {
        this.relayStatus = "connecting";
        this.notify();

        // Same-browser BroadcastChannel fallback
        if (typeof BroadcastChannel !== "undefined") {
            try {
                this.broadcastChannel = new BroadcastChannel(`twinlab-wifi-remote-${this.sessionId}`);
                this.broadcastChannel.onmessage = (e) => {
                    const msg = e.data;
                    if (!msg || msg.from === "host") return;
                    if (msg.type === "mobile_hello") {
                        this.pushStateNow();
                    } else if (msg.type === "command") {
                        this.handleIncomingCommand(msg.payload);
                    }
                };
            } catch {}
        }

        // LAN SSE Relay via Vite dev middleware
        try {
            const url = `/api/wifi-remote/events?session=${encodeURIComponent(this.sessionId)}&role=host`;
            const es = new EventSource(url);
            this.eventSource = es;

            es.addEventListener("connected", () => {
                this.relayStatus = "connected";
                this.notify();
                this.pushStateNow();
            });

            es.addEventListener("peers", (e) => {
                try {
                    const counts = JSON.parse(e.data);
                    const prevMobiles = this.peerCount.mobiles;
                    this.peerCount = counts;
                    if (counts.mobiles > prevMobiles) {
                        this.addLog("Mobile controller connected via Wi-Fi");
                        this.pushStateNow();
                    } else if (counts.mobiles < prevMobiles) {
                        this.addLog("Mobile controller disconnected");
                    }
                    this.notify();
                } catch {}
            });

            es.addEventListener("command", (e) => {
                try {
                    const data = JSON.parse(e.data);
                    this.handleIncomingCommand(data.payload || data);
                } catch {}
            });

            es.onerror = () => {
                this.relayStatus = "offline";
                this.notify();
            };
        } catch {
            this.relayStatus = "offline";
            this.notify();
        }
    }

    addLog(message) {
        const entry = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            time: new Date().toLocaleTimeString(),
            message
        };
        this.activityLog = [entry, ...this.activityLog].slice(0, 25);
        this.notify();
    }

    publishWorkspaceSnapshot(snapshot) {
        this.latestWorkspaceSnapshot = {
            ...this.latestWorkspaceSnapshot,
            ...snapshot
        };
        this.scheduleStatePush();
    }

    scheduleStatePush() {
        if (!this.isStarted) return;
        if (this.lastPushTimer) return;
        this.lastPushTimer = setTimeout(() => {
            this.lastPushTimer = null;
            this.pushStateNow();
        }, 80);
    }

    buildFullState() {
        return {
            sessionId: this.sessionId,
            timestamp: Date.now(),
            workspace: this.latestWorkspaceSnapshot,
            iot: {
                wifiState: virtualIotEngine.wifiState,
                webServer: {
                    isRunning: virtualIotEngine.webServer.isRunning,
                    port: virtualIotEngine.webServer.port,
                    routes: Object.keys(virtualIotEngine.webServer.routes || {})
                },
                mqtt: {
                    isConnected: virtualIotEngine.mqtt.isConnected,
                    broker: virtualIotEngine.mqtt.broker,
                    telemetry: virtualIotEngine.mqtt.telemetry
                },
                widgets: virtualIotEngine.cloudDashboard.widgets
            }
        };
    }

    async pushStateNow() {
        const statePayload = this.buildFullState();

        if (this.broadcastChannel) {
            try {
                this.broadcastChannel.postMessage({ from: "host", type: "state", payload: statePayload });
            } catch {}
        }

        if (this.relayStatus === "connected" || this.peerCount.mobiles > 0) {
            try {
                await fetch("/api/wifi-remote/send", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        session: this.sessionId,
                        from: "host",
                        type: "state",
                        payload: statePayload
                    })
                });
            } catch {}
        }
    }

    async sendToMobiles(type, payload) {
        if (this.broadcastChannel) {
            try {
                this.broadcastChannel.postMessage({ from: "host", type, payload });
            } catch {}
        }
        try {
            await fetch("/api/wifi-remote/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session: this.sessionId,
                    from: "host",
                    type,
                    payload
                })
            });
        } catch {}
    }

    async handleIncomingCommand(cmd) {
        if (!cmd || !cmd.action) return;

        switch (cmd.action) {
            case "iot:control": {
                const { widgetId, value, label } = cmd;
                virtualIotEngine.dispatchDashboardControl(widgetId, value);
                this.addLog(`Mobile set ${label || widgetId} → ${value}`);
                break;
            }
            case "iot:mqtt_publish": {
                const { topic, payload } = cmd;
                if (topic) {
                    virtualIotEngine.publishMqtt(topic, payload);
                    this.addLog(`Mobile MQTT → ${topic}: ${payload}`);
                }
                break;
            }
            case "iot:web_request": {
                const { path = "/", method = "GET", requestId } = cmd;
                const res = await virtualIotEngine.handleWebRequest(path, method, cmd.query || {});
                this.addLog(`Mobile HTTP ${method} ${path} (${res?.status || 200})`);
                await this.sendToMobiles("web_response", { requestId, path, response: res });
                break;
            }
            case "circuit:component_action": {
                window.dispatchEvent(new CustomEvent("twinlab:remote_component_action", { detail: cmd }));
                this.addLog(`Mobile ${cmd.description || `updated ${cmd.componentId}`}`);
                break;
            }
            case "sim:toggle": {
                window.dispatchEvent(new CustomEvent("twinlab:remote_sim_toggle", { detail: cmd }));
                this.addLog(`Mobile ${cmd.run ? "started" : "stopped"} simulation`);
                break;
            }
            case "mcu:serial_send": {
                window.dispatchEvent(new CustomEvent("twinlab:remote_serial_send", { detail: cmd }));
                this.addLog(`Mobile Serial TX: ${cmd.text}`);
                break;
            }
            default:
                break;
        }
    }

    subscribe(fn) {
        this.listeners.add(fn);
        fn(this.getSnapshot());
        return () => this.listeners.delete(fn);
    }

    getSnapshot() {
        return {
            sessionId: this.sessionId,
            relayStatus: this.relayStatus,
            peerCount: { ...this.peerCount },
            activityLog: [...this.activityLog],
            lanInfo: this.lanInfo
        };
    }

    notify() {
        const snap = this.getSnapshot();
        this.listeners.forEach((fn) => {
            try { fn(snap); } catch {}
        });
    }
}

export const wifiRemoteBridge = new WifiRemoteBridge();
export default wifiRemoteBridge;
