import { useEffect, useRef, useState } from "react";
import collaborationService from "../../../services/collaborationService.js";

/**
 * High-frequency, zero-React-rerender multiplayer cursor layer.
 * Updates DOM transforms directly in a 60fps/120fps requestAnimationFrame loop
 * using exponential smoothing (frame-rate independent) inside world-space coordinates.
 */
export default function CollabCursorsLayer({ zoom = 1 }) {
    const [peers, setPeers] = useState(() => collaborationService.getPeers());
    const cursorElRefs = useRef(new Map());
    const cursorPosRefs = useRef(new Map());
    const zoomRef = useRef(zoom);
    const scheduleTickRef = useRef(null);
    zoomRef.current = zoom || 1;

    useEffect(() => {
        let rafId = null;
        let lastTime = performance.now();

        const tick = (now) => {
            rafId = null;
            const dt = Math.min(0.05, (now - lastTime) / 1000);
            lastTime = now;
            const alpha = 1 - Math.exp(-32 * dt);
            const invZoom = 1 / (zoomRef.current || 1);
            let needsMoreFrames = false;

            cursorPosRefs.current.forEach((pos, peerId) => {
                const el = cursorElRefs.current.get(peerId);
                if (!el) return;

                const dx = pos.tx - pos.cx;
                const dy = pos.ty - pos.cy;
                if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
                    pos.cx += dx * alpha;
                    pos.cy += dy * alpha;
                    needsMoreFrames = true;
                } else {
                    pos.cx = pos.tx;
                    pos.cy = pos.ty;
                }

                el.style.opacity = pos.visible ? "1" : "0";
                el.style.transform = `translate3d(${pos.cx}px, ${pos.cy}px, 0) scale(${invZoom})`;
            });

            if (needsMoreFrames) {
                rafId = requestAnimationFrame(tick);
            }
        };

        const scheduleTick = () => {
            if (!rafId && cursorPosRefs.current.size > 0) {
                lastTime = performance.now();
                rafId = requestAnimationFrame(tick);
            }
        };
        scheduleTickRef.current = scheduleTick;

        // Seed initial positions for any existing peers
        collaborationService.getPeers().forEach((p) => {
            if (p.cursor && (p.cursor.x !== 0 || p.cursor.y !== 0)) {
                cursorPosRefs.current.set(p.id, {
                    cx: p.cursor.x,
                    cy: p.cursor.y,
                    tx: p.cursor.x,
                    ty: p.cursor.y,
                    visible: true
                });
            }
        });
        scheduleTick();

        const unsub = collaborationService.subscribe(({ event, data }) => {
            if (event === "CURSOR_UPDATE" && data?.peerId && data?.cursor) {
                const { peerId, cursor } = data;
                if (cursor.x === 0 && cursor.y === 0) return;
                const existing = cursorPosRefs.current.get(peerId);
                if (existing) {
                    existing.tx = cursor.x;
                    existing.ty = cursor.y;
                    existing.visible = true;
                } else {
                    cursorPosRefs.current.set(peerId, {
                        cx: cursor.x,
                        cy: cursor.y,
                        tx: cursor.x,
                        ty: cursor.y,
                        visible: true
                    });
                }
                scheduleTick();
            } else if (event === "PEER_LIST_CHANGED" || event === "ROOM_JOINED") {
                const nextPeers = collaborationService.getPeers();
                setPeers(nextPeers);
                const activeIds = new Set(nextPeers.map((p) => p.id));
                for (const id of cursorPosRefs.current.keys()) {
                    if (!activeIds.has(id)) cursorPosRefs.current.delete(id);
                }
                scheduleTick();
            } else if (event === "ROOM_LEFT") {
                setPeers([]);
                cursorPosRefs.current.clear();
            }
        });

        return () => {
            unsub();
            scheduleTickRef.current = null;
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, []);

    useEffect(() => {
        if (scheduleTickRef.current) scheduleTickRef.current();
    }, [zoom, peers]);

    if (peers.length === 0) return null;

    return (
        <>
            {peers.map((peer) => {
                const pos = cursorPosRefs.current.get(peer.id);
                const initX = pos?.cx ?? peer.cursor?.x ?? 0;
                const initY = pos?.cy ?? peer.cursor?.y ?? 0;
                const isVisible = Boolean(pos?.visible || (peer.cursor && (peer.cursor.x !== 0 || peer.cursor.y !== 0)));

                return (
                    <div
                        key={`world_cursor_${peer.id}`}
                        ref={(el) => {
                            if (el) cursorElRefs.current.set(peer.id, el);
                            else cursorElRefs.current.delete(peer.id);
                        }}
                        className="collab-remote-cursor"
                        style={{
                            opacity: isVisible ? 1 : 0,
                            transform: `translate3d(${initX}px, ${initY}px, 0) scale(${1 / (zoom || 1)})`,
                            transformOrigin: "0 0"
                        }}
                    >
                        <svg
                            width="22"
                            height="22"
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
                        <div className="collab-cursor-label" style={{ backgroundColor: peer.color }}>
                            <span>{peer.name}</span>
                        </div>
                    </div>
                );
            })}
        </>
    );
}
