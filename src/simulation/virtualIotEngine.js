/**
 * TwinLab X - Virtual IoT, Wi-Fi & Cloud Telemetry Engine
 * Simulates in-memory TCP/IP, WiFi.h, WebServer, and MQTT Broker for ESP32 & Raspberry Pi Pico
 */

class VirtualIotEngine {
    constructor() {
        this.listeners = new Set();
        this.reset();
    }

    reset() {
        this.wifiState = {
            isConnected: false,
            mode: "STA", // "STA" | "AP"
            ssid: "",
            ip: "0.0.0.0",
            rssi: -54,
            mac: "24:6F:28:9A:C4:12"
        };

        this.webServer = {
            isRunning: false,
            port: 80,
            routes: {}, // { "/": handlerFn, "/api/data": handlerFn }
            lastResponse: null
        };

        this.mqtt = {
            isConnected: false,
            broker: "broker.twinlab.io",
            port: 1883,
            clientId: "",
            subscriptions: new Map(), // topic -> callbackFn
            telemetry: {}, // topic -> latestValue
            history: [] // [ { topic, value, timestamp } ]
        };

        this.cloudDashboard = {
            widgets: [
                { id: "w-gauge", type: "gauge", title: "Sensor Gauge", topic: "device/sensor", min: 0, max: 100, unit: "°C", value: 24 },
                { id: "w-chart", type: "chart", title: "Live Telemetry Feed", topic: "device/telemetry", unit: "ADC", history: [] },
                { id: "w-toggle", type: "toggle", title: "Cloud Relay Switch", topic: "device/led", state: false },
                { id: "w-slider", type: "slider", title: "Actuator Throttle", topic: "device/speed", min: 0, max: 255, value: 0 }
            ]
        };

        this.notify();
    }

    // -------------------------------------------------------------
    // WI-FI SIMULATION (WiFi.h / MicroPython network)
    // -------------------------------------------------------------
    connectWifi(ssid, password, mode = "STA") {
        this.wifiState = {
            isConnected: true,
            mode,
            ssid: ssid || "TwinLab_Virtual_AP",
            ip: mode === "AP" ? "192.168.4.1" : "192.168.1.105",
            rssi: -48 - Math.floor(Math.random() * 12),
            mac: "24:6F:28:9A:C4:12"
        };
        this.notify();
        return this.wifiState;
    }

    disconnectWifi() {
        this.wifiState.isConnected = false;
        this.wifiState.ip = "0.0.0.0";
        this.mqtt.isConnected = false;
        this.notify();
    }

    // -------------------------------------------------------------
    // WEBSERVER SIMULATION (WebServer.h / ESPAsyncWebServer)
    // -------------------------------------------------------------
    startWebServer(port = 80) {
        this.webServer.isRunning = true;
        this.webServer.port = port;
        this.notify();
    }

    registerRoute(path, handler) {
        this.webServer.routes[path] = handler;
    }

    async sendResponse(status, contentType, body, headers = {}) {
        let resolvedBody = body;
        if (resolvedBody && typeof resolvedBody.then === "function") {
            resolvedBody = await resolvedBody;
        }
        const resp = { status, contentType, body: resolvedBody != null ? String(resolvedBody) : "", headers: { ...headers } };
        this.webServer.lastResponse = resp;
        this.notify();
        return resp;
    }

    async handleWebRequest(rawPath = "/", method = "GET", query = {}, options = {}) {
        let path = String(rawPath || "/");
        const parsedQuery = { ...(query || {}) };
        const qIdx = path.indexOf("?");
        if (qIdx !== -1) {
            const qs = path.slice(qIdx + 1);
            path = path.slice(0, qIdx) || "/";
            try {
                const sp = new URLSearchParams(qs);
                sp.forEach((v, k) => {
                    parsedQuery[k] = v;
                });
            } catch {}
        }

        if (!this.webServer.isRunning) {
            return {
                status: 503,
                contentType: "text/plain",
                body: "503 Service Unavailable: Simulated WebServer is not started."
            };
        }

        const handler = this.webServer.routes[path];
        if (!handler) {
            // Check wildcard or 404
            const notFoundHandler = this.webServer.routes["notFound"] || this.webServer.routes["*"];
            if (notFoundHandler) {
                try {
                    let res = await notFoundHandler();
                    if (res && res.body && typeof res.body.then === "function") {
                        res.body = await res.body;
                    }
                    return res || { status: 404, contentType: "text/html", body: "<h1>404 Not Found</h1>" };
                } catch (e) {
                    return { status: 500, contentType: "text/plain", body: String(e) };
                }
            }
            return { status: 404, contentType: "text/html", body: `<h1>404 Not Found</h1><p>Route ${path} is not defined.</p>` };
        }

        try {
            // Context object passed to handler
            let responseData = { status: 200, contentType: "text/html", body: "", headers: {} };
            this.webServer.lastResponse = null;
            if (!this.webServer.currentHeaders) this.webServer.currentHeaders = {};

            const reqContext = {
                send: async (...args) => {
                    let resolvedCode = 200;
                    let resolvedType = "text/html";
                    let resolvedContent = "";

                    if (args.length === 1) {
                        if (typeof args[0] === "number") {
                            resolvedCode = args[0];
                            resolvedType = "text/plain";
                            resolvedContent = "";
                        } else {
                            resolvedCode = 200;
                            resolvedType = "text/html";
                            resolvedContent = args[0];
                        }
                    } else if (args.length === 2) {
                        if (typeof args[0] === "number") {
                            resolvedCode = args[0];
                            resolvedType = "text/plain";
                            resolvedContent = args[1];
                        } else {
                            resolvedCode = 200;
                            resolvedType = args[0];
                            resolvedContent = args[1];
                        }
                    } else if (args.length >= 3) {
                        resolvedCode = args[0];
                        resolvedType = args[1];
                        resolvedContent = args[2];
                    }

                    if (resolvedContent && typeof resolvedContent.then === "function") {
                        resolvedContent = await resolvedContent;
                    }
                    responseData = {
                        status: resolvedCode,
                        contentType: resolvedType,
                        body: resolvedContent != null ? String(resolvedContent) : "",
                        headers: { ...this.webServer.currentHeaders }
                    };
                    this.webServer.lastResponse = responseData;
                },
                sendHeader: (name, value) => {
                    if (!this.webServer.currentHeaders) this.webServer.currentHeaders = {};
                    this.webServer.currentHeaders[name] = value;
                },
                method,
                path,
                query: parsedQuery
            };

            await handler(reqContext);

            if (this.webServer.lastResponse) {
                responseData = this.webServer.lastResponse;
            }
            if (responseData.body && typeof responseData.body.then === "function") {
                responseData.body = await responseData.body;
            }
            if (responseData.body != null) {
                responseData.body = String(responseData.body);
            }

            // Check HTTP redirect (301, 302, 303, 307, 308)
            const location = responseData.headers?.["Location"] || responseData.headers?.["location"] || this.webServer.currentHeaders?.["Location"] || this.webServer.currentHeaders?.["location"];
            if ([301, 302, 303, 307, 308].includes(responseData.status) && location) {
                this.webServer.currentHeaders = {};
                this.webServer.lastResponse = null;
                return await this.handleWebRequest(location, "GET");
            }

            this.webServer.currentHeaders = {};
            this.webServer.lastResponse = responseData;
            if (!options?.silent) {
                this.notify();
            }
            return responseData;
        } catch (err) {
            return { status: 500, contentType: "text/plain", body: `500 Server Error: ${err.message}` };
        }
    }

    // -------------------------------------------------------------
    // VIRTUAL MQTT BROKER & TELEMETRY PUBSUB
    // -------------------------------------------------------------
    connectMqtt(broker = "broker.twinlab.io", clientId = "ESP32_Client") {
        if (!this.wifiState.isConnected) {
            return false;
        }
        this.mqtt.isConnected = true;
        this.mqtt.broker = broker;
        this.mqtt.clientId = clientId;
        this.notify();
        return true;
    }

    publishMqtt(topic, payload) {
        const strVal = typeof payload === "object" ? JSON.stringify(payload) : String(payload);
        const numVal = parseFloat(payload);

        this.mqtt.telemetry[topic] = strVal;
        const entry = {
            topic,
            value: strVal,
            numValue: !isNaN(numVal) ? numVal : null,
            timestamp: new Date().toLocaleTimeString()
        };

        this.mqtt.history.push(entry);
        if (this.mqtt.history.length > 50) {
            this.mqtt.history.shift();
        }

        // Update any matching dashboard widget
        this.cloudDashboard.widgets.forEach(w => {
            if (w.topic === topic) {
                if (w.type === "gauge" || w.type === "slider") {
                    w.value = !isNaN(numVal) ? numVal : w.value;
                } else if (w.type === "toggle") {
                    w.state = strVal === "1" || strVal.toLowerCase() === "true" || strVal.toLowerCase() === "on";
                } else if (w.type === "chart") {
                    if (!w.history) w.history = [];
                    w.history.push({ time: entry.timestamp, val: !isNaN(numVal) ? numVal : 0 });
                    if (w.history.length > 20) w.history.shift();
                }
            }
        });

        // Notify topic subscribers
        const subCallback = this.mqtt.subscriptions.get(topic);
        if (subCallback) {
            try { subCallback(topic, strVal, strVal.length); } catch (e) { console.error("MQTT sub error:", e); }
        }

        this.notify();
        return true;
    }

    subscribeMqtt(topic, callback) {
        this.mqtt.subscriptions.set(topic, callback);
        this.notify();
    }

    // Called when the user flips a switch or moves a slider on the Cloud Dashboard
    dispatchDashboardControl(widgetId, newValue) {
        const widget = this.cloudDashboard.widgets.find(w => w.id === widgetId);
        if (!widget) return;

        if (widget.type === "toggle") {
            widget.state = Boolean(newValue);
            this.publishMqtt(widget.topic, widget.state ? "1" : "0");
        } else if (widget.type === "slider" || widget.type === "gauge") {
            widget.value = Number(newValue);
            this.publishMqtt(widget.topic, String(widget.value));
        }

        this.notify();
    }

    updateWidgetTopic(widgetId, newTopic) {
        const trimmed = String(newTopic || "").trim();
        if (!trimmed) return;
        const widget = this.cloudDashboard.widgets.find(w => w.id === widgetId);
        if (!widget) return;
        widget.topic = trimmed;
        this.notify();
    }

    clearMqttHistory() {
        this.mqtt.history = [];
        this.notify();
    }

    // -------------------------------------------------------------
    // LISTENERS & REACT INTEGRATION
    // -------------------------------------------------------------
    subscribe(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    notify() {
        if (!this.listeners) return;
        const snapshot = {
            wifiState: { ...this.wifiState },
            webServer: { ...this.webServer },
            mqtt: {
                isConnected: this.mqtt.isConnected,
                broker: this.mqtt.broker,
                telemetry: { ...this.mqtt.telemetry },
                history: [...this.mqtt.history]
            },
            cloudDashboard: {
                widgets: [...this.cloudDashboard.widgets]
            }
        };

        this.listeners.forEach(fn => {
            try { fn(snapshot); } catch (e) { console.error(e); }
        });
    }
}

export const virtualIotEngine = new VirtualIotEngine();
export default virtualIotEngine;
