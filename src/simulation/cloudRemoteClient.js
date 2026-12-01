/**
 * Lightweight pure-JS MQTT v3.1.1 over Secure WebSockets (WSS) client.
 * Enables real-time PC <-> Mobile communication across different networks
 * (e.g., PC on Wi-Fi/Ethernet and Phone on 4G/5G Mobile Data) with zero backend.
 */

const BROKER_URLS = [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt"
];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeRemainingLength(len) {
    const bytes = [];
    let x = len;
    do {
        let encoded = x % 128;
        x = Math.floor(x / 128);
        if (x > 0) encoded |= 128;
        bytes.push(encoded);
    } while (x > 0);
    return bytes;
}

function encodeString(str) {
    const utf8 = encoder.encode(str);
    const out = new Uint8Array(2 + utf8.length);
    out[0] = (utf8.length >> 8) & 0xff;
    out[1] = utf8.length & 0xff;
    out.set(utf8, 2);
    return out;
}

function buildConnectPacket(clientId) {
    const proto = encodeString("MQTT");
    const cid = encodeString(clientId);
    // Variable header: proto (6) + level (1) + flags (1) + keepalive (2) = 10 bytes
    const varHeader = new Uint8Array([
        ...proto,
        0x04, // MQTT 3.1.1
        0x02, // Clean session
        0x00, 0x3c // KeepAlive 60s
    ]);
    const remLen = encodeRemainingLength(varHeader.length + cid.length);
    const packet = new Uint8Array(1 + remLen.length + varHeader.length + cid.length);
    let offset = 0;
    packet[offset++] = 0x10; // CONNECT
    packet.set(remLen, offset); offset += remLen.length;
    packet.set(varHeader, offset); offset += varHeader.length;
    packet.set(cid, offset);
    return packet;
}

function buildSubscribePacket(packetId, topic) {
    const topicBytes = encodeString(topic);
    const remLen = encodeRemainingLength(2 + topicBytes.length + 1);
    const packet = new Uint8Array(1 + remLen.length + 2 + topicBytes.length + 1);
    let offset = 0;
    packet[offset++] = 0x82; // SUBSCRIBE (QoS 1 header)
    packet.set(remLen, offset); offset += remLen.length;
    packet[offset++] = (packetId >> 8) & 0xff;
    packet[offset++] = packetId & 0xff;
    packet.set(topicBytes, offset); offset += topicBytes.length;
    packet[offset] = 0x00; // Requested QoS 0
    return packet;
}

function buildPublishPacket(topic, messageStr) {
    const topicBytes = encodeString(topic);
    const msgBytes = encoder.encode(messageStr);
    const remLen = encodeRemainingLength(topicBytes.length + msgBytes.length);
    const packet = new Uint8Array(1 + remLen.length + topicBytes.length + msgBytes.length);
    let offset = 0;
    packet[offset++] = 0x30; // PUBLISH QoS 0
    packet.set(remLen, offset); offset += remLen.length;
    packet.set(topicBytes, offset); offset += topicBytes.length;
    packet.set(msgBytes, offset);
    return packet;
}

export class CloudRemoteClient {
    constructor({ topic, onConnect, onMessage, onStatusChange }) {
        this.topic = topic;
        this.onConnect = onConnect;
        this.onMessage = onMessage;
        this.onStatusChange = onStatusChange;
        this.ws = null;
        this.pingTimer = null;
        this.reconnectTimer = null;
        this.brokerIndex = 0;
        this.closed = false;
        this.isConnected = false;
        this.rxBuffer = new Uint8Array(0);
    }

    connect() {
        if (this.closed || typeof WebSocket === "undefined") return;
        this.cleanupSocket();
        this.onStatusChange?.("connecting");

        const url = BROKER_URLS[this.brokerIndex % BROKER_URLS.length];
        const clientId = `twinlab_${Math.random().toString(36).slice(2, 10)}`;

        try {
            const ws = new WebSocket(url, "mqtt");
            ws.binaryType = "arraybuffer";
            this.ws = ws;

            ws.onopen = () => {
                if (this.closed) {
                    ws.close();
                    return;
                }
                ws.send(buildConnectPacket(clientId));
            };

            ws.onmessage = (evt) => {
                if (!(evt.data instanceof ArrayBuffer)) return;
                this.handleBytes(new Uint8Array(evt.data));
            };

            ws.onerror = () => {
                // Handled by onclose
            };

            ws.onclose = () => {
                const wasConnected = this.isConnected;
                this.isConnected = false;
                if (this.pingTimer) {
                    clearInterval(this.pingTimer);
                    this.pingTimer = null;
                }
                if (this.closed) return;

                if (!wasConnected) {
                    this.brokerIndex = (this.brokerIndex + 1) % BROKER_URLS.length;
                }
                this.onStatusChange?.("offline");
                this.reconnectTimer = setTimeout(() => this.connect(), 2500);
            };
        } catch {
            this.onStatusChange?.("offline");
            this.reconnectTimer = setTimeout(() => this.connect(), 3000);
        }
    }

    handleBytes(chunk) {
        const merged = new Uint8Array(this.rxBuffer.length + chunk.length);
        merged.set(this.rxBuffer, 0);
        merged.set(chunk, this.rxBuffer.length);
        this.rxBuffer = merged;

        while (this.rxBuffer.length >= 2) {
            const headerByte = this.rxBuffer[0];
            const packetType = headerByte >> 4;

            let multiplier = 1;
            let remLen = 0;
            let idx = 1;
            let encodedByte = 0;
            let incomplete = false;

            do {
                if (idx >= this.rxBuffer.length) {
                    incomplete = true;
                    break;
                }
                encodedByte = this.rxBuffer[idx++];
                remLen += (encodedByte & 127) * multiplier;
                multiplier *= 128;
            } while ((encodedByte & 128) !== 0 && idx < 5);

            if (incomplete || this.rxBuffer.length < idx + remLen) break;

            const payload = this.rxBuffer.slice(idx, idx + remLen);
            this.rxBuffer = this.rxBuffer.slice(idx + remLen);

            if (packetType === 2) {
                // CONNACK
                if (payload.length >= 2 && payload[1] === 0) {
                    this.isConnected = true;
                    this.ws?.send(buildSubscribePacket(1, this.topic));
                    this.pingTimer = setInterval(() => {
                        if (this.ws?.readyState === WebSocket.OPEN) {
                            this.ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
                        }
                    }, 30000);
                    this.onStatusChange?.("connected");
                    this.onConnect?.();
                }
            } else if (packetType === 3) {
                // PUBLISH
                if (payload.length >= 2) {
                    const topicLen = (payload[0] << 8) | payload[1];
                    const qos = (headerByte >> 1) & 0x03;
                    const msgStart = 2 + topicLen + (qos > 0 ? 2 : 0);
                    if (msgStart <= payload.length) {
                        const text = decoder.decode(payload.slice(msgStart));
                        try {
                            const parsed = JSON.parse(text);
                            this.onMessage?.(parsed);
                        } catch {}
                    }
                }
            }
        }
    }

    publish(data) {
        if (!this.isConnected || this.ws?.readyState !== WebSocket.OPEN) return false;
        try {
            this.ws.send(buildPublishPacket(this.topic, JSON.stringify(data)));
            return true;
        } catch {
            return false;
        }
    }

    cleanupSocket() {
        if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
        }
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        if (this.ws) {
            try {
                this.ws.onopen = null;
                this.ws.onmessage = null;
                this.ws.onerror = null;
                this.ws.onclose = null;
                this.ws.close();
            } catch {}
            this.ws = null;
        }
        this.rxBuffer = new Uint8Array(0);
        this.isConnected = false;
    }

    close() {
        this.closed = true;
        this.cleanupSocket();
    }
}
