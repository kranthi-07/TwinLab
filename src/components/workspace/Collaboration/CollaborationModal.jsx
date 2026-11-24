import { useState, useEffect } from "react";
import collaborationService from "../../../services/collaborationService.js";
import "./CollaborationModal.css";

const PEER_COLORS = [
    "#38bdf8", "#ec4899", "#10b981", "#f59e0b",
    "#8b5cf6", "#06b6d4", "#f43f5e", "#84cc16"
];

const ROLES = [
    "Hardware Specialist (Circuit & Wires)",
    "Firmware Engineer (MCU Code)",
    "QA & Diagnostics (Multimeter/Scope)",
    "Project Lead"
];

export default function CollaborationModal({
    isOpen,
    onClose
}) {
    const [roomIdInput, setRoomIdInput] = useState(collaborationService.roomId || "TL-LAB-402");
    const [nameInput, setNameInput] = useState(collaborationService.profile.name);
    const [roleInput, setRoleInput] = useState(collaborationService.profile.role);
    const [colorInput, setColorInput] = useState(collaborationService.profile.color);
    const [isJoined, setIsJoined] = useState(Boolean(collaborationService.roomId));
    const [peers, setPeers] = useState(collaborationService.getPeers());
    const [chatMessages, setChatMessages] = useState([]);
    const [chatInput, setChatInput] = useState("");
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!isOpen) return;

        setIsJoined(Boolean(collaborationService.roomId));
        setPeers(collaborationService.getPeers());
        setNameInput(collaborationService.profile.name);
        setRoleInput(collaborationService.profile.role);
        setColorInput(collaborationService.profile.color);

        const unsubscribe = collaborationService.subscribe(({ event, data }) => {
            if (event === "PEER_LIST_CHANGED" || event === "ROOM_JOINED") {
                setPeers(collaborationService.getPeers());
                setIsJoined(Boolean(collaborationService.roomId));
            } else if (event === "ROOM_LEFT") {
                setIsJoined(false);
                setPeers([]);
            } else if (event === "NEW_CHAT") {
                setChatMessages(prev => [...prev, data]);
            }
        });

        return () => unsubscribe();
    }, [isOpen]);

    if (!isOpen) return null;

    const handleJoin = (e) => {
        e.preventDefault();
        const rid = roomIdInput.trim() || "TL-LAB-402";
        collaborationService.setProfile(nameInput, roleInput, colorInput);
        collaborationService.joinRoom(rid);
        setIsJoined(true);
    };

    const handleLeave = () => {
        collaborationService.leaveRoom();
        setIsJoined(false);
    };

    const handleProfileSave = (name, role, color) => {
        setNameInput(name);
        setRoleInput(role);
        setColorInput(color);
        collaborationService.setProfile(name, role, color);
    };

    const handleSendChat = (e) => {
        e.preventDefault();
        if (!chatInput.trim()) return;
        collaborationService.broadcastChat(chatInput.trim());
        setChatInput("");
    };

    const handleCopyLink = () => {
        const url = `${window.location.origin}${window.location.pathname}?collab=${collaborationService.roomId || roomIdInput}`;
        navigator.clipboard.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <div className="collab-modal-overlay" onClick={onClose}>
            <div className="collab-modal-card" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="collab-modal-header">
                    <div className="collab-modal-title">
                        <div className="collab-icon-box">
                            <i className="ri-team-line"></i>
                        </div>
                        <div>
                            <h2>Live Team Collaboration</h2>
                            <p className="collab-subtitle">Simultaneous multi-user co-editing & real-time presence</p>
                        </div>
                    </div>
                    <button type="button" className="collab-close-btn" onClick={onClose}>
                        <i className="ri-close-line"></i>
                    </button>
                </div>

                {/* Body */}
                <div className="collab-modal-body">
                    {/* Left Column: Room Setup & Profile */}
                    <div className="collab-left-col">
                        {/* Room Status Card */}
                        <div className="collab-section-card">
                            <div className="collab-section-title">
                                <i className="ri-door-open-line"></i>
                                <span>Collaboration Room</span>
                            </div>

                            {isJoined ? (
                                <div className="room-connected-banner">
                                    <div className="connected-status-row">
                                        <div className="status-indicator-live"></div>
                                        <div>
                                            <span className="connected-label">Connected to Room:</span>
                                            <strong className="room-id-display">{collaborationService.roomId}</strong>
                                        </div>
                                    </div>
                                    <div className="connected-actions">
                                        <button 
                                            type="button" 
                                            className="copy-collab-btn"
                                            onClick={handleCopyLink}
                                        >
                                            <i className={copied ? "ri-check-line" : "ri-file-copy-line"}></i>
                                            <span>{copied ? "Link Copied!" : "Copy Share Link"}</span>
                                        </button>
                                        <button 
                                            type="button" 
                                            className="leave-room-btn"
                                            onClick={handleLeave}
                                        >
                                            <i className="ri-logout-box-r-line"></i>
                                            <span>Leave Room</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleJoin} className="room-join-form">
                                    <div className="form-group">
                                        <label>Room Code or Name</label>
                                        <input 
                                            type="text" 
                                            value={roomIdInput} 
                                            onChange={(e) => setRoomIdInput(e.target.value)}
                                            placeholder="e.g. TL-LAB-402"
                                            className="collab-text-input"
                                            required
                                        />
                                    </div>
                                    <button type="submit" className="join-room-btn">
                                        <i className="ri-user-add-line"></i>
                                        <span>Join / Create Room</span>
                                    </button>
                                </form>
                            )}
                        </div>

                        {/* Co-Editor Profile */}
                        <div className="collab-section-card">
                            <div className="collab-section-title">
                                <i className="ri-user-settings-line"></i>
                                <span>Your Collaborator Profile</span>
                            </div>

                            <div className="form-group">
                                <label>Your Display Name</label>
                                <input 
                                    type="text" 
                                    value={nameInput} 
                                    onChange={(e) => handleProfileSave(e.target.value, roleInput, colorInput)}
                                    placeholder="Enter your name"
                                    className="collab-text-input"
                                />
                            </div>

                            <div className="form-group">
                                <label>Your Specialty / Role</label>
                                <select 
                                    value={roleInput} 
                                    onChange={(e) => handleProfileSave(nameInput, e.target.value, colorInput)}
                                    className="collab-select"
                                >
                                    {ROLES.map(r => (
                                        <option key={r} value={r}>{r}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Cursor & Highlight Color</label>
                                <div className="collab-color-palette">
                                    {PEER_COLORS.map(c => (
                                        <button
                                            key={c}
                                            type="button"
                                            className={`palette-swatch ${colorInput === c ? "active" : ""}`}
                                            style={{ backgroundColor: c }}
                                            onClick={() => handleProfileSave(nameInput, roleInput, c)}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Teammates & Lab Chat */}
                    <div className="collab-right-col">
                        {/* Online Teammates */}
                        <div className="collab-section-card team-roster-card">
                            <div className="collab-section-title">
                                <i className="ri-group-line"></i>
                                <span>Teammates Online ({peers.length + 1})</span>
                            </div>

                            <div className="peers-roster-list">
                                {/* Self */}
                                <div className="peer-row self">
                                    <div className="peer-avatar" style={{ backgroundColor: colorInput }}>
                                        <span>{nameInput.charAt(0).toUpperCase()}</span>
                                    </div>
                                    <div className="peer-details">
                                        <span className="peer-name">{nameInput} <em>(You)</em></span>
                                        <span className="peer-role">{roleInput}</span>
                                    </div>
                                    <div className="peer-status-tag you">ACTIVE</div>
                                </div>

                                {/* Remote Peers */}
                                {peers.map(peer => (
                                    <div key={peer.id} className="peer-row">
                                        <div className="peer-avatar" style={{ backgroundColor: peer.color }}>
                                            <span>{peer.name.charAt(0).toUpperCase()}</span>
                                        </div>
                                        <div className="peer-details">
                                            <span className="peer-name">{peer.name}</span>
                                            <span className="peer-role">{peer.role}</span>
                                        </div>
                                        <div className="peer-status-tag peer">SYNCED</div>
                                    </div>
                                ))}

                                {peers.length === 0 && isJoined && (
                                    <div className="no-peers-msg">
                                        <i className="ri-user-search-line"></i>
                                        <p>Waiting for teammates to enter <strong>{collaborationService.roomId}</strong>. Share the link above!</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Real-Time Lab Chat */}
                        <div className="collab-section-card chat-card">
                            <div className="collab-section-title">
                                <i className="ri-chat-3-line"></i>
                                <span>Lab Room Chat</span>
                            </div>

                            <div className="chat-messages-container">
                                {chatMessages.length === 0 ? (
                                    <div className="chat-empty-prompt">
                                        <span>No messages yet. Say hello to your lab partners!</span>
                                    </div>
                                ) : (
                                    chatMessages.map(msg => (
                                        <div key={msg.id} className="chat-bubble">
                                            <div className="chat-meta">
                                                <span className="chat-author" style={{ color: msg.color }}>{msg.senderName}</span>
                                                <span className="chat-time">{msg.time}</span>
                                            </div>
                                            <p className="chat-text">{msg.text}</p>
                                        </div>
                                    ))
                                )}
                            </div>

                            <form onSubmit={handleSendChat} className="chat-form">
                                <input 
                                    type="text" 
                                    value={chatInput} 
                                    onChange={(e) => setChatInput(e.target.value)}
                                    placeholder={isJoined ? "Message your teammates..." : "Join a room to chat"}
                                    disabled={!isJoined}
                                    className="chat-text-input"
                                />
                                <button type="submit" disabled={!isJoined || !chatInput.trim()} className="chat-send-btn">
                                    <i className="ri-send-plane-fill"></i>
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
