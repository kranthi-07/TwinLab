/**
 * TwinLab X - Real-Time Virtual & Web Bluetooth Engine
 * Supports both in-browser real-time Bluetooth SPP/BLE terminal and real hardware
 * pairing via the browser Web Bluetooth API (Nordic UART & HM-10 / MLT-BT05).
 */

const NUS_SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_RX_CHAR_UUID = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_TX_CHAR_UUID = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

const HM10_SERVICE_UUID = 0xffe0;
const HM10_CHAR_UUID = 0xffe1;

class VirtualBluetoothEngine {
    constructor() {
        this.listeners = new Set();
        this.rxQueue = [];
        this.logs = [];
        this.isConnected = false;
        this.mode = "virtual"; // "virtual" | "web-bluetooth"
        this.deviceName = "HC-05-TwinLab";
        this.baudRate = 9600;
        this.txPulseAt = 0;
        this.rxPulseAt = 0;

        // Web Bluetooth handles
        this._bleDevice = null;
        this._bleWriteChar = null;
        this._txLineBuffer = "";
    }

    connectVirtual(name = "HC-05-TwinLab") {
        this.isConnected = true;
        this.mode = "virtual";
        this.deviceName = name;
        this.addLog("SYS", `Connected to ${name} (Virtual SPP @ ${this.baudRate} baud)`);
        this.notify();
    }

    async connectRealDevice() {
        if (typeof navigator === "undefined" || !navigator.bluetooth) {
            throw new Error("Web Bluetooth is not supported in this browser. Use Chrome or Edge over localhost/HTTPS.");
        }

        const device = await navigator.bluetooth.requestDevice({
            acceptAllDevices: true,
            optionalServices: [NUS_SERVICE_UUID, HM10_SERVICE_UUID]
        });

        device.addEventListener("gattserverdisconnected", () => {
            this.addLog("SYS", `Disconnected from ${device.name || "BLE Device"}`);
            this.isConnected = false;
            this._bleDevice = null;
            this._bleWriteChar = null;
            this.notify();
        });

        const server = await device.gatt.connect();
        let writeChar, notifyChar;

        try {
            const nus = await server.getPrimaryService(NUS_SERVICE_UUID);
            writeChar = await nus.getCharacteristic(NUS_RX_CHAR_UUID);
            notifyChar = await nus.getCharacteristic(NUS_TX_CHAR_UUID);
        } catch {
            const hm10 = await server.getPrimaryService(HM10_SERVICE_UUID);
            const hmChar = await hm10.getCharacteristic(HM10_CHAR_UUID);
            writeChar = hmChar;
            notifyChar = hmChar;
        }

        if (notifyChar) {
            await notifyChar.startNotifications();
            notifyChar.addEventListener("characteristicvaluechanged", (e) => {
                const value = e.target.value;
                const text = new TextDecoder().decode(value);
                if (text) {
                    this.pushIncomingText(text, false);
                }
            });
        }

        this._bleDevice = device;
        this._bleWriteChar = writeChar;
        this.isConnected = true;
        this.mode = "web-bluetooth";
        this.deviceName = device.name || "BLE-UART Device";
        this.addLog("SYS", `Paired real BLE device: ${this.deviceName}`);
        this.notify();
        return this.deviceName;
    }

    disconnect() {
        if (this._bleDevice?.gatt?.connected) {
            try { this._bleDevice.gatt.disconnect(); } catch {}
        }
        this._bleDevice = null;
        this._bleWriteChar = null;
        this.isConnected = false;
        this.addLog("SYS", "Bluetooth disconnected");
        this.notify();
    }

    pushIncomingText(text, appendNewline = true) {
        const str = appendNewline && !text.endsWith("\n") ? `${text}\n` : text;
        for (let i = 0; i < str.length; i++) {
            this.rxQueue.push(str.charCodeAt(i));
        }
        this.rxPulseAt = Date.now();
        this.addLog("RX", text.replace(/\r?\n$/, ""));
        this.notify();
    }

    sendFromTerminal(text) {
        if (!text) return;
        if (!this.isConnected) {
            this.connectVirtual(this.deviceName);
        }
        this.pushIncomingText(text, true);

        // Respond to AT commands when unpaired or explicitly testing AT
        const upper = text.trim().toUpperCase();
        if (upper === "AT") {
            setTimeout(() => { this.addLog("TX", "OK"); this.notify(); }, 60);
        } else if (upper === "AT+NAME?") {
            setTimeout(() => { this.addLog("TX", `+NAME:${this.deviceName}`); this.notify(); }, 60);
        } else if (upper === "AT+VERSION?") {
            setTimeout(() => { this.addLog("TX", "+VERSION:HC-05-TwinLab-v4.0"); this.notify(); }, 60);
        } else if (upper === "AT+UART?") {
            setTimeout(() => { this.addLog("TX", `+UART:${this.baudRate},0,0`); this.notify(); }, 60);
        }
    }

    mcuTransmit(text, isLine = false) {
        const str = String(text != null ? text : "");
        this.txPulseAt = Date.now();

        if (this.mode === "web-bluetooth" && this._bleWriteChar) {
            const payload = isLine ? `${str}\n` : str;
            try {
                const bytes = new TextEncoder().encode(payload);
                this._bleWriteChar.writeValueWithoutResponse
                    ? this._bleWriteChar.writeValueWithoutResponse(bytes).catch(() => {})
                    : this._bleWriteChar.writeValue(bytes).catch(() => {});
            } catch {}
        }

        this._txLineBuffer += str;
        if (isLine || this._txLineBuffer.includes("\n")) {
            const lines = this._txLineBuffer.split(/\r?\n/);
            this._txLineBuffer = isLine ? "" : (lines.pop() || "");
            lines.forEach((line) => {
                if (line.length > 0 || isLine) {
                    this.addLog("TX", line);
                }
            });
            this.notify();
        }
    }

    available() {
        return this.rxQueue.length;
    }

    readByte() {
        if (this.rxQueue.length === 0) return -1;
        return this.rxQueue.shift();
    }

    peekByte() {
        return this.rxQueue.length === 0 ? -1 : this.rxQueue[0];
    }

    readString() {
        if (this.rxQueue.length === 0) return "";
        const out = String.fromCharCode(...this.rxQueue);
        this.rxQueue = [];
        return out;
    }

    readStringUntil(terminator = "\n") {
        const termCode = typeof terminator === "string" ? terminator.charCodeAt(0) : Number(terminator);
        const idx = this.rxQueue.indexOf(termCode);
        if (idx === -1) return this.readString();
        const slice = this.rxQueue.splice(0, idx + 1);
        slice.pop(); // strip terminator
        return String.fromCharCode(...slice).replace(/\r$/, "");
    }

    clearRx() {
        this.rxQueue = [];
    }

    clearLogs() {
        this.logs = [];
        this.notify();
    }

    addLog(dir, text) {
        this.logs = [
            ...this.logs.slice(-99),
            {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                time: new Date().toLocaleTimeString(),
                dir, // "TX" | "RX" | "SYS"
                text
            }
        ];
    }

    subscribe(fn) {
        this.listeners.add(fn);
        fn(this.getSnapshot());
        return () => this.listeners.delete(fn);
    }

    getSnapshot() {
        return {
            isConnected: this.isConnected,
            mode: this.mode,
            deviceName: this.deviceName,
            baudRate: this.baudRate,
            rxPending: this.rxQueue.length,
            logs: [...this.logs],
            txPulseAt: this.txPulseAt,
            rxPulseAt: this.rxPulseAt
        };
    }

    notify() {
        const snap = this.getSnapshot();
        this.listeners.forEach((fn) => {
            try { fn(snap); } catch {}
        });
    }
}

export const virtualBluetoothEngine = new VirtualBluetoothEngine();
export default virtualBluetoothEngine;
