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
            </div>

            {/* Selection Halos for Teammates */}
            {peers.map(peer => {
                if (!peer.selectedComponentId) return null;
                const comp = components.find(c => c.id === peer.selectedComponentId);
                if (!comp) return null;

                // Screen position calculated via pan and scale
                const screenX = comp.x * scale + pan.x;
                const screenY = comp.y * scale + pan.y;
                const width = (comp.width || 100) * scale;
                const height = (comp.height || 80) * scale;

                return (
                    <div
                        key={`halo_${peer.id}`}
                        className="collab-selection-halo"
                        style={{
                            left: `${screenX - 6}px`,
                            top: `${screenY - 6}px`,
                            width: `${width + 12}px`,
                            height: `${height + 12}px`,
                            borderColor: peer.color,
                            boxShadow: `0 0 16px ${peer.color}40`
                        }}
                    >
                        <div 
                            className="collab-selection-tag"
                            style={{ backgroundColor: peer.color }}
                        >
                            <i className="ri-user-fill"></i>
                            <span>{peer.name}</span>
                        </div>
                    </div>
                );
            })}

            {/* Teammates' Live Mouse Cursors */}
            {peers.map(peer => {
                if (!peer.cursor || (peer.cursor.x === 0 && peer.cursor.y === 0)) return null;

                const screenX = peer.cursor.x * scale + pan.x;
                const screenY = peer.cursor.y * scale + pan.y;

                return (
                    <div
                        key={`cursor_${peer.id}`}
                        className="collab-remote-cursor"
                        style={{
                            transform: `translate3d(${screenX}px, ${screenY}px, 0)`
                        }}
                    >
                        {/* Custom Pointer Arrow SVG */}
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="collab-cursor-svg"
                        >
                            <path
                                d="M5.65376 12.3673H5.46026L5.31717 12.4976L0.500002 16.8829L0.500002 1.19841L11.7841 12.3673H5.65376Z"
                                fill={peer.color}
                                stroke="#ffffff"
                                strokeWidth="1.5"
                            />
                        </svg>

                        {/* Name Tag */}
                        <div
                            className="collab-cursor-label"
                            style={{ backgroundColor: peer.color }}
                        >
                            <span>{peer.name}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
