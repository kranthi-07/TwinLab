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

    sendResponse(status, contentType, body) {
        const resp = { status, contentType, body };
        this.webServer.lastResponse = resp;
        this.notify();
        return resp;
    }

    async handleWebRequest(path = "/", method = "GET", query = {}) {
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
                    const res = await notFoundHandler();
                    return res || { status: 404, contentType: "text/html", body: "<h1>404 Not Found</h1>" };
                } catch (e) {
                    return { status: 500, contentType: "text/plain", body: String(e) };
                }
            }
            return { status: 404, contentType: "text/html", body: `<h1>404 Not Found</h1><p>Route ${path} is not defined.</p>` };
        }

        try {
            // Context object passed to handler
            let responseData = { status: 200, contentType: "text/html", body: "" };
            this.webServer.lastResponse = null;
            const reqContext = {
                send: (code, type, content) => {
                    responseData = { status: code, contentType: type, body: content };
                    this.webServer.lastResponse = responseData;
                },
                method,
                path,
                query
            };

            await handler(reqContext);
            if (this.webServer.lastResponse && this.webServer.lastResponse.body) {
                responseData = this.webServer.lastResponse;
            }
            this.webServer.lastResponse = responseData;
            this.notify();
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
