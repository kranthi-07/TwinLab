/**
 * TwinLab X - Real-Time Multi-User Collaboration Service
 * Enables simultaneous co-editing and live multi-cursor presence across devices & networks.
 */

import { CloudRemoteClient } from "../simulation/cloudRemoteClient";

const PEER_COLORS = [
    "#38bdf8", // Sky Blue
    "#ec4899", // Pink
    "#10b981", // Emerald
    "#f59e0b", // Amber
    "#8b5cf6", // Purple
    "#06b6d4", // Cyan
    "#f43f5e", // Rose
    "#84cc16"  // Lime
];

const COLLAB_STORAGE_KEY = "twinlab_collab_profile_v1";

export function generateRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return `TL-${code}`;
}

class CollaborationService {
    constructor() {
        this.channel = null;
        this.cloudClient = null;
        this.cloudStatus = "idle"; // "idle" | "connecting" | "connected" | "offline"
        this.roomId = null;
        this.isHost = false;
        this.myId = "user_" + Math.random().toString(36).substring(2, 9);
        this.profile = this.loadProfile();
        this.peers = new Map(); // peerId -> { id, name, role, color, cursor: {x,y}, selectedComponentId, lastSeen }
        this.chatHistory = [];
        this.seenMsgIds = new Set();
        this.listeners = new Set();
        this.heartbeatTimer = null;
    }

    loadProfile() {
        try {
            const raw = localStorage.getItem(COLLAB_STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {}

        const colorIndex = Math.floor(Math.random() * PEER_COLORS.length);
        const defaultNames = ["Alex (Hardware)", "Jordan (Firmware)", "Taylor (Testing)", "Morgan (Lead)"];
        const randomName = defaultNames[Math.floor(Math.random() * defaultNames.length)];

        const prof = {
            name: randomName,
            color: PEER_COLORS[colorIndex],
            role: "Hardware Partner"
        };
        try { localStorage.setItem(COLLAB_STORAGE_KEY, JSON.stringify(prof)); } catch (_) {}
        return prof;
    }

    setProfile(name, role, color) {
        this.profile = {
            name: name || this.profile.name,
            role: role || this.profile.role,
            color: color || this.profile.color
        };
        try { localStorage.setItem(COLLAB_STORAGE_KEY, JSON.stringify(this.profile)); } catch (_) {}
        this.broadcast("PEER_UPDATE", { profile: this.profile });
        this.notify("PROFILE_CHANGE", this.profile);
    }

    createRoom() {
        const uniqueCode = generateRoomCode();
        this.joinRoom(uniqueCode, true);
        return uniqueCode;
    }

    joinRoom(roomId, isHost = false) {
        const cleanId = (roomId || "").trim().toUpperCase();
        if (!cleanId) return;
        this.isHost = Boolean(isHost);

        if (this.channel || this.cloudClient) {
            this.leaveRoom();
        }

        this.roomId = cleanId;
        this.peers.clear();
        this.chatHistory = [];
        this.seenMsgIds.clear();

        if (typeof BroadcastChannel !== "undefined") {
            try {
                this.channel = new BroadcastChannel(`twinlab_collab_${cleanId}`);
                this.channel.onmessage = (e) => {
                    const msg = e.data;
                    if (!msg || msg.senderId === this.myId) return;
                    this.handleIncomingMessage(msg);
                };
            } catch (_) {}
        }

        // Cross-Device Cloud Relay (works across different PCs, phones, Wi-Fi & Mobile Data)
        this.cloudStatus = "connecting";
        this.cloudClient = new CloudRemoteClient({
            topic: `twinlab/v3/collab/${cleanId}`,
            onStatusChange: (status) => {
                this.cloudStatus = status;
                this.notify("CLOUD_STATUS", status);
            },
            onConnect: () => {
                this.broadcast("PEER_JOIN", { profile: this.profile });
            },
            onMessage: (msg) => {
                if (!msg || msg.senderId === this.myId) return;
                this.handleIncomingMessage(msg);
            }
        });
        this.cloudClient.connect();

        // Announce presence locally right away
        this.broadcast("PEER_JOIN", { profile: this.profile });

        // Start heartbeat to maintain active peer list and cull stale connections
        if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = setInterval(() => {
            this.broadcast("HEARTBEAT", { profile: this.profile });
            this.cullStalePeers();
        }, 3000);

        this.notify("ROOM_JOINED", { roomId: cleanId, myId: this.myId, profile: this.profile });
    }

    leaveRoom() {
        if (!this.channel && !this.cloudClient && !this.roomId) return;
        this.broadcast("PEER_LEAVE", {});
        if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
        if (this.channel) {
            try { this.channel.close(); } catch (_) {}
            this.channel = null;
        }
        if (this.cloudClient) {
            try { this.cloudClient.close(); } catch (_) {}
            this.cloudClient = null;
        }
        this.cloudStatus = "idle";
        this.roomId = null;
        this.isHost = false;
        this.peers.clear();
        this.chatHistory = [];
        this.seenMsgIds.clear();
        this.notify("ROOM_LEFT", {});
    }

    broadcast(type, payload = {}) {
        if (!this.roomId) return;
        const msg = {
            msgId: `${this.myId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: this.myId,
            roomId: this.roomId,
            type,
            payload,
            timestamp: Date.now()
        };
        if (this.channel) {
            try {
                this.channel.postMessage(msg);
            } catch (err) {
                console.error("Collab broadcast error:", err);
            }
        }
        if (this.cloudClient?.isConnected) {
            this.cloudClient.publish(msg);
        }
    }

    // -----------------------------------------------------------------
    // REAL-TIME ACTIONS
    // -----------------------------------------------------------------
    broadcastCursor(x, y) {
        if (!this.roomId) return;
        this.broadcast("CURSOR_MOVE", { x, y });
    }

    broadcastSelection(componentId) {
        if (!this.roomId) return;
        this.broadcast("SELECTION_CHANGE", { componentId });
    }

    broadcastWirePreview(wirePreview) {
        if (!this.roomId) return;
        this.broadcast("WIRE_PREVIEW", wirePreview || { active: false });
    }

    broadcastPlacingPreview(placingPreview) {
        if (!this.roomId) return;
        this.broadcast("PLACING_PREVIEW", placingPreview || { active: false });
    }

    broadcastMutation(actionType, data) {
        // e.g. "ADD_COMPONENT", "MOVE_COMPONENT", "ADD_WIRE", "UPDATE_CODE"
        if (!this.roomId) return;
        this.broadcast("MUTATION", { actionType, data });
    }

    broadcastChat(text) {
        if (!this.roomId) return;
        const chatItem = {
            id: "msg_" + Date.now(),
            senderId: this.myId,
            senderName: this.profile.name,
            color: this.profile.color,
            text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };
        this.chatHistory.push(chatItem);
        this.broadcast("CHAT_MESSAGE", chatItem);
        this.notify("NEW_CHAT", chatItem);
        return chatItem;
    }

    // -----------------------------------------------------------------
    // INCOMING MESSAGE ROUTER
    // -----------------------------------------------------------------
    handleIncomingMessage(msg) {
        if (msg.msgId) {
            if (this.seenMsgIds.has(msg.msgId)) return;
            this.seenMsgIds.add(msg.msgId);
            if (this.seenMsgIds.size > 300) {
                const first = this.seenMsgIds.values().next().value;
                this.seenMsgIds.delete(first);
            }
        }
        const { senderId, type, payload } = msg;

        // Ensure peer exists
        if (!this.peers.has(senderId)) {
            const peerData = {
                id: senderId,
                name: payload.profile?.name || "Teammate",
                role: payload.profile?.role || "Co-Editor",
                color: payload.profile?.color || PEER_COLORS[this.peers.size % PEER_COLORS.length],
                cursor: { x: 0, y: 0 },
                selectedComponentId: null,
                wirePreview: null,
                placingPreview: null,
                lastSeen: Date.now()
            };
            this.peers.set(senderId, peerData);
            this.notify("PEER_LIST_CHANGED", this.getPeers());
            
            // Reply with our presence so the new peer knows about us immediately
            if (type === "PEER_JOIN") {
                this.broadcast("HEARTBEAT", { profile: this.profile });
            }
        }

        const peer = this.peers.get(senderId);
        peer.lastSeen = Date.now();

        if (payload.profile) {
            peer.name = payload.profile.name || peer.name;
            peer.role = payload.profile.role || peer.role;
            peer.color = payload.profile.color || peer.color;
        }

        switch (type) {
            case "CURSOR_MOVE":
                peer.cursor = { x: payload.x, y: payload.y };
                this.notify("CURSOR_UPDATE", { peerId: senderId, cursor: peer.cursor, peer });
                break;

            case "SELECTION_CHANGE":
                peer.selectedComponentId = payload.componentId;
                this.notify("SELECTION_UPDATE", { peerId: senderId, selectedComponentId: payload.componentId, peer });
                break;

            case "WIRE_PREVIEW":
                peer.wirePreview = payload?.active ? payload : null;
                this.notify("WIRE_PREVIEW_UPDATE", { peerId: senderId, wirePreview: peer.wirePreview, peer });
                break;

            case "PLACING_PREVIEW":
                peer.placingPreview = payload?.active ? payload : null;
                this.notify("PLACING_PREVIEW_UPDATE", { peerId: senderId, placingPreview: peer.placingPreview, peer });
                break;

            case "MUTATION":
                if (payload.actionType === "ADD_WIRE" && peer.wirePreview) {
                    peer.wirePreview = null;
                    this.notify("WIRE_PREVIEW_UPDATE", { peerId: senderId, wirePreview: null, peer });
                } else if (payload.actionType === "ADD_COMPONENT" && peer.placingPreview) {
                    peer.placingPreview = null;
                    this.notify("PLACING_PREVIEW_UPDATE", { peerId: senderId, placingPreview: null, peer });
                }
                this.notify("REMOTE_MUTATION", {
                    senderId,
                    peer,
                    actionType: payload.actionType,
                    data: payload.data
                });
                break;

            case "CHAT_MESSAGE":
                this.chatHistory.push(payload);
                this.notify("NEW_CHAT", payload);
                break;

            case "PEER_LEAVE":
                this.peers.delete(senderId);
                this.notify("PEER_LIST_CHANGED", this.getPeers());
                break;

            case "HEARTBEAT":
            case "PEER_JOIN":
            case "PEER_UPDATE":
                this.notify("PEER_LIST_CHANGED", this.getPeers());
                break;

            default:
                break;
        }
    }

    cullStalePeers() {
        const now = Date.now();
        let changed = false;
        for (const [id, peer] of this.peers.entries()) {
            if (now - peer.lastSeen > 10000) { // 10 seconds timeout
                this.peers.delete(id);
                changed = true;
            }
        }
        if (changed) {
            this.notify("PEER_LIST_CHANGED", this.getPeers());
        }
    }

    getPeers() {
        return Array.from(this.peers.values());
    }

    // -----------------------------------------------------------------
    // OBSERVER SUBSCRIPTION
    // -----------------------------------------------------------------
    subscribe(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    notify(event, data) {
        this.listeners.forEach(fn => {
            try { fn({ event, data }); } catch (e) { console.error(e); }
        });
    }
}

export const collaborationService = new CollaborationService();
export default collaborationService;
