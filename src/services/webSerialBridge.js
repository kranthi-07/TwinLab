const USB_VENDOR_NAMES = {
    0x2341: "Arduino",
    0x2a03: "Arduino.org",
    0x1a86: "WCH CH340/CH341",
    0x10c4: "Silicon Labs CP210x (ESP32)",
    0x0403: "FTDI FT232R",
    0x2e8a: "Raspberry Pi Pico (RP2040)",
    0x0483: "STMicroelectronics (STM32)"
};

export function isWebSerialSupported() {
    return typeof navigator !== "undefined" && "serial" in navigator;
}

export function describePortInfo(port) {
    if (!port || typeof port.getInfo !== "function") return "USB Serial Device";
    const info = port.getInfo() || {};
    const vendor = info.usbVendorId ? (USB_VENDOR_NAMES[info.usbVendorId] || `VID:0x${info.usbVendorId.toString(16)}`) : "USB Serial";
    const pid = info.usbProductId ? ` (PID:0x${info.usbProductId.toString(16)})` : "";
    return `${vendor}${pid}`;
}

export async function connectWebSerial({ baudRate = 115200, onData, onError } = {}) {
    if (!isWebSerialSupported()) {
        throw new Error("WebSerial is not supported in this browser. Use Chrome or Edge on desktop.");
    }

    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: Number(baudRate) || 115200 });

    let closed = false;
    const decoder = new TextDecoderStream();
    const readableClosed = port.readable.pipeTo(decoder.writable).catch(() => {});
    const reader = decoder.readable.getReader();

    const encoder = new TextEncoderStream();
    const writableClosed = encoder.readable.pipeTo(port.writable).catch(() => {});
    const writer = encoder.writable.getWriter();

    (async () => {
        try {
            while (!closed) {
                const { value, done } = await reader.read();
                if (done) break;
                if (value && onData) onData(value);
            }
        } catch (err) {
            if (!closed && onError) onError(err);
        }
    })();

    return {
        port,
        label: describePortInfo(port),
        async sendText(text) {
            if (closed) throw new Error("Serial port is closed");
            await writer.write(text);
        },
        async sendLine(line) {
            if (closed) throw new Error("Serial port is closed");
            await writer.write(`${line}\r\n`);
        },
        async pulseReset() {
            try {
                await port.setSignals({ dataTerminalReady: false, requestToSend: true });
                await new Promise((r) => setTimeout(r, 120));
                await port.setSignals({ dataTerminalReady: true, requestToSend: false });
            } catch {
                // Some adapters ignore RTS/DTR signals
            }
        },
        async testStk500Sync() {
            // Send STK_GET_SYNC (0x30 0x20) via raw writer if available
            await this.pulseReset();
            await writer.write("\x30\x20");
        },
        async flashMicroPythonMain(code, onProgress) {
            onProgress?.(15, "Interrupting running script (Ctrl+C)...");
            await writer.write("\x03\x03");
            await new Promise((r) => setTimeout(r, 180));

            onProgress?.(35, "Entering Raw REPL (Ctrl+A)...");
            await writer.write("\x01");
            await new Promise((r) => setTimeout(r, 180));

            onProgress?.(60, "Writing main.py to flash...");
            const escaped = JSON.stringify(code || "");
            const pyCmd = `with open("main.py","w") as f:\n    f.write(${escaped})\n`;
            await writer.write(pyCmd);
            await writer.write("\x04");
            await new Promise((r) => setTimeout(r, 260));

            onProgress?.(90, "Exiting Raw REPL & soft-rebooting...");
            await writer.write("\x02");
            await new Promise((r) => setTimeout(r, 120));
            await writer.write("\x04");
            onProgress?.(100, "Flashed main.py & rebooted!");
        },
        async disconnect() {
            closed = true;
            try { await reader.cancel(); } catch {}
            try { await writer.close(); } catch {}
            try { await readableClosed; } catch {}
            try { await writableClosed; } catch {}
            try { await port.close(); } catch {}
        }
    };
}
