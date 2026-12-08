import { useState, useEffect } from "react";
import collaborationService from "../../../services/collaborationService.js";
import "./CollaborationOverlay.css";

export default function CollaborationOverlay({
    components = [],
    scale = 1,
    pan = { x: 0, y: 0 },
    onOpenCollabModal
}) {
    const [peers, setPeers] = useState([]);
    const [myProfile, setMyProfile] = useState(collaborationService.profile);
    const [roomActive, setRoomActive] = useState(Boolean(collaborationService.roomId));

    useEffect(() => {
        const unsubscribe = collaborationService.subscribe(({ event, data }) => {
            if (event === "PEER_LIST_CHANGED" || event === "CURSOR_UPDATE" || event === "SELECTION_UPDATE") {
                setPeers(collaborationService.getPeers());
            } else if (event === "ROOM_JOINED") {
                setRoomActive(true);
                setMyProfile(collaborationService.profile);
                setPeers(collaborationService.getPeers());
            } else if (event === "ROOM_LEFT") {
                setRoomActive(false);
                setPeers([]);
            } else if (event === "PROFILE_CHANGE") {
                setMyProfile(data);
            }
        });

        // Initialize state
        setRoomActive(Boolean(collaborationService.roomId));
        setPeers(collaborationService.getPeers());
        setMyProfile(collaborationService.profile);

        return () => unsubscribe();
    }, []);

    if (!roomActive) return null;

    return (
        <div className="collab-overlay-root pointer-events-none">
            {/* Top-Right Active Team Roster Pill */}
            <div className="collab-active-roster-pill pointer-events-auto" onClick={onOpenCollabModal}>
                <div className="collab-roster-avatars">
                    {/* Self */}
                    <div 
                        className="collab-avatar-bubble self" 
                        style={{ backgroundColor: myProfile.color }}
                        title={`${myProfile.name} (You)`}
                    >
                        <span>{myProfile.name.charAt(0).toUpperCase()}</span>
                    </div>

                    {/* Remote Peers */}
                    {peers.map(peer => (
                        <div 
                            key={peer.id}
                            className="collab-avatar-bubble"
                            style={{ backgroundColor: peer.color }}
                            title={`${peer.name} (${peer.role})`}
                        >
                            <span>{peer.name.charAt(0).toUpperCase()}</span>
                        </div>
                    ))}
                </div>

                <div className="collab-roster-meta">
                    <span className="collab-room-badge">{collaborationService.roomId}</span>
                    <span className="collab-count-badge">
                        <span className="online-dot"></span>
                        {peers.length + 1} Online
                    </span>
                </div>

                <button
                    type="button"
                    className="collab-resync-btn"
                    title="Resync Workspace with Room"
                    onClick={(e) => {
                        e.stopPropagation();
                        collaborationService.broadcastMutation("REQUEST_SYNC", {});
                    }}
                    style={{
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        border: "1px solid rgba(56, 189, 248, 0.35)",
                        background: "rgba(56, 189, 248, 0.12)",
                        color: "#38bdf8",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        fontSize: 13
                    }}
                >
                    <i className="ri-refresh-line" />
                </button>
            </div>
        </div>
    );
}
