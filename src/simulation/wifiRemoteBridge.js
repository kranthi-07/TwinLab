import virtualIotEngine from "./virtualIotEngine";
import { CloudRemoteClient } from "./cloudRemoteClient";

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
        this.cloudClient = null;
        this.cloudStatus = "idle";
        this.cloudPeers = new Set();
        this.processedCmdIds = new Set();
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
        if (this.cloudClient) {
            this.cloudClient.close();
            this.cloudClient = null;
        }
        this.cloudPeers.clear();
        this.cloudStatus = "idle";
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
            if (this.cloudClient) {
                this.cloudClient.close();
                this.cloudClient = null;
            }
            this.cloudPeers.clear();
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
                port: window.location.port || ""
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

        // Cloud Internet Relay (works over Mobile Data / 4G / 5G & different networks)
        try {
            this.cloudClient = new CloudRemoteClient({
                topic: `twinlab/v3/remote/${this.sessionId}`,
                onStatusChange: (status) => {
                    this.cloudStatus = status;
                    if (status === "connected") {
                        this.relayStatus = "connected";
                    }
                    this.notify();
                },
                onConnect: () => {
                    this.pushStateNow();
                },
                onMessage: (msg) => {
                    if (!msg || msg.from === "host") return;
                    if (msg.type === "mobile_hello") {
                        const cid = msg.clientId || "mobile";
                        const isNew = !this.cloudPeers.has(cid);
                        this.cloudPeers.add(cid);
                        this.peerCount = {
                            hosts: Math.max(1, this.peerCount.hosts),
                            mobiles: Math.max(this.peerCount.mobiles, this.cloudPeers.size)
                        };
                        if (isNew) {
                            this.addLog("Mobile controller connected via Internet Relay");
                        }
                        this.pushStateNow();
                        this.notify();
                    } else if (msg.type === "mobile_bye") {
                        if (msg.clientId) this.cloudPeers.delete(msg.clientId);
                        this.peerCount = {
                            hosts: Math.max(1, this.peerCount.hosts),
                            mobiles: this.cloudPeers.size
                        };
                        this.addLog("Mobile controller disconnected");
                        this.notify();
                    } else if (msg.type === "command") {
                        this.handleIncomingCommand(msg.payload);
                    }
                }
            });
            this.cloudClient.connect();
        } catch {}

        // LAN SSE Relay via Vite dev middleware (when running locally)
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
                    this.peerCount = {
                        hosts: Math.max(counts.hosts || 0, 1),
                        mobiles: Math.max(counts.mobiles || 0, this.cloudPeers.size)
                    };
                    if (this.peerCount.mobiles > prevMobiles) {
                        this.addLog("Mobile controller connected via Wi-Fi");
                        this.pushStateNow();
                    } else if (this.peerCount.mobiles < prevMobiles) {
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
                if (this.cloudStatus !== "connected") {
                    this.relayStatus = "offline";
                    this.notify();
                }
            };
        } catch {
            if (this.cloudStatus !== "connected") {
                this.relayStatus = "offline";
                this.notify();
            }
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
        if (this.peerCount.mobiles === 0 && this.cloudPeers.size === 0) return;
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

        if (this.cloudClient && this.cloudStatus === "connected") {
            this.cloudClient.publish({ from: "host", type: "state", payload: statePayload });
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
        if (this.cloudClient && this.cloudStatus === "connected") {
            this.cloudClient.publish({ from: "host", type, payload });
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
        if (cmd.cmdId) {
            if (this.processedCmdIds.has(cmd.cmdId)) return;
            this.processedCmdIds.add(cmd.cmdId);
            if (this.processedCmdIds.size > 150) {
                const first = this.processedCmdIds.values().next().value;
                this.processedCmdIds.delete(first);
            }
        }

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
                let finalPath = path;
                let res = await virtualIotEngine.handleWebRequest(path, method, cmd.query || {});
                if (res && [301, 302, 303, 307, 308].includes(res.status) && (res.headers?.Location || res.headers?.location)) {
                    finalPath = res.headers.Location || res.headers.location;
                    res = await virtualIotEngine.handleWebRequest(finalPath, "GET");
                }
                this.addLog(`Mobile HTTP ${method} ${path} (${res?.status || 200})`);
                await this.sendToMobiles("web_response", { requestId, path: finalPath, response: res });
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
            cloudStatus: this.cloudStatus,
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
