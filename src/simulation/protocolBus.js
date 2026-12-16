/**
 * TwinLab v4.0 Multi-MCU Shared Protocol Bus & Packet Decoder
 * Supports UART, I2C, SPI, LoRa, nRF24, and CAN bus frame exchange between multiple MCUs.
 */

class ProtocolBus {
    constructor() {
        this.frames = [];
        this.listeners = new Set();
        this.boardQueues = new Map(); // boardId -> unread UART/RF frames
        this.maxFrames = 120;
    }

    subscribe(fn) {
        this.listeners.add(fn);
        fn(this.frames);
        return () => this.listeners.delete(fn);
    }

    emit() {
        for (const fn of this.listeners) {
            try { fn(this.frames); } catch {}
        }
    }

    clear() {
        this.frames = [];
        this.boardQueues.clear();
        this.emit();
    }

    publishFrame({ protocol = "UART", sourceBoardId = "MCU", target = "BUS", summary = "", data = "" }) {
        const now = new Date();
        const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}.${String(now.getMilliseconds()).padStart(3, "0")}`;
        const frame = {
            id: `frm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            time,
            protocol,
            sourceBoardId,
            target,
            summary,
            data
        };
        this.frames = [...this.frames.slice(-(this.maxFrames - 1)), frame];

        // Deliver to other boards listening on UART / LoRa / CAN
        if (data) {
            for (const [bId, q] of this.boardQueues.entries()) {
                if (bId !== sourceBoardId) {
                    q.push(String(data));
                    if (q.length > 64) q.shift();
                }
            }
        }
        this.emit();
    }

    registerBoard(boardId) {
        if (!this.boardQueues.has(boardId)) {
            this.boardQueues.set(boardId, []);
        }
    }

    unregisterBoard(boardId) {
        this.boardQueues.delete(boardId);
    }

    available(boardId) {
        return (this.boardQueues.get(boardId) || []).length;
    }

    readPacket(boardId) {
        const q = this.boardQueues.get(boardId);
        if (!q || q.length === 0) return "";
        return q.shift();
    }
}

export const protocolBus = new ProtocolBus();
export default protocolBus;
