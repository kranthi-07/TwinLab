import "./workspace.css";
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { lazyWithRetry } from "../../utils/lazyWithRetry";
import { solveCircuit } from "../../simulation/circuitSolver";
import { getNextComponentDesignator, formatComponentName, isMcuType, getMcuBoardDetails } from "../../utils/componentNaming";
import { motion, AnimatePresence } from "framer-motion";
import Canvas, { calculateRotatedWiresAndComponents } from "../../components/workspace/Canvas/Canvas";
import TopFloatingBar from "../../components/workspace/TopFloatingBar/TopFloatingBar";
import LeftSidebar from "../../components/workspace/LeftSidebar/LeftSidebar";
import RightSidebar from "../../components/workspace/RightSidebar/RightSidebar";
import BottomConsole from "../../components/code/BottomConsole/BottomConsole";
import Minimap from "../../components/workspace/Minimap/Minimap";
import wifiRemoteBridge from "../../simulation/wifiRemoteBridge";
import { saveSolvedChallenge } from "../../services/troubleshootingService";
import LogicProbe from "../../components/workspace/LogicProbe/LogicProbe";
import collaborationService from "../../services/collaborationService";
import WorkspaceLoader from "../../components/workspace/WorkspaceLoader";
import { ErrorBoundary } from "../../components/common/ErrorBoundary";
import { McuExecutionSession, DEFAULT_SKETCHES } from "../../simulation/mcuRuntime";
import cloudProjectService from "../../services/cloudProjectService";
import { requireOnline } from "../../utils/networkStatus";
import classroomService from "../../services/classroomService";
import authService from "../../services/authService";
import { soundManager } from "../../utils/audioManager";
import { copyTextToClipboard } from "../../utils/clipboard";
import { migrateLegacyComponentWires } from "../../utils/componentGeometry";

const CodeEditor = lazyWithRetry(() => import("../../components/workspace/CodeEditor/CodeEditor"));
const SchematicView = lazyWithRetry(() => import("../../components/workspace/SchematicView/SchematicView"));
const PcbView = lazyWithRetry(() => import("../../components/workspace/PcbView/PcbView"));
const ThreeArenaView = lazyWithRetry(() => import("../../components/workspace/ThreeArena/ThreeArenaView"));
const Oscilloscope = lazyWithRetry(() => import("../../components/workspace/Instruments/Oscilloscope"));
const ComponentSearchModal = lazyWithRetry(() => import("../../components/workspace/SearchModal/ComponentSearchModal"));
const BomModal = lazyWithRetry(() => import("../../components/workspace/BomModal/BomModal"));
const ShareModal = lazyWithRetry(() => import("../../components/workspace/ShareModal/ShareModal"));
const IotDashboard = lazyWithRetry(() => import("../../components/workspace/IotDashboard/IotDashboard"));
const WifiRemoteModal = lazyWithRetry(() => import("../../components/workspace/WifiRemote/WifiRemoteModal"));
const BluetoothTerminalModal = lazyWithRetry(() => import("../../components/workspace/Bluetooth/BluetoothTerminalModal"));
const DroneFlightHud = lazyWithRetry(() => import("../../components/workspace/DroneFlightHud/DroneFlightHud"));
const TroubleshootModal = lazyWithRetry(() => import("../../components/workspace/TroubleshootModal/TroubleshootModal"));
const CollaborationModal = lazyWithRetry(() => import("../../components/workspace/Collaboration/CollaborationModal"));
const CollaborationOverlay = lazyWithRetry(() => import("../../components/workspace/Collaboration/CollaborationOverlay"));
const ConfirmDeleteModal = lazyWithRetry(() => import("../../components/common/ConfirmDeleteModal"));
const LoginModal = lazyWithRetry(() => import("../../components/auth/LoginModal").then((m) => ({ default: m.LoginModal })));

const STORAGE_KEY = "twinlab_active_project";
const DRAFT_KEY = "twinlab_workspace_draft";

function isPureBlankTemplate(code) {
    if (!code) return true;
    const stripped = code
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "")
        .replace(/#.*$/gm, "")
        .replace(/\s+/g, "");
    return stripped === "" || stripped === "voidsetup(){}voidloop(){}";
}

// Symmetrical Centering Algorithm: takes circuit wherever created in space and centers it symmetrically in viewport
function calculateSymmetricalCenter(compsList, wiresList) {
    if (!compsList || compsList.length === 0) {
        return { pan: { x: 0, y: 0 }, zoom: 1 };
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    compsList.forEach(c => {
        const compW = c.type?.startsWith("breadboard") ? (c.type === "breadboard-full" ? 560 : 320) :
                      c.type?.includes("arduino") ? 180 :
                      c.type?.includes("esp") || c.type?.includes("nodemcu") ? 240 :
                      c.type?.includes("servo") ? 130 :
                      c.type === "sensor-pir" ? 110 :
                      c.type === "sensor-ultrasonic" ? 90 :
                      c.type === "motor-dc" ? 96 :
                      c.type?.startsWith("lcd") ? 180 : 70;
        const compH = c.type?.startsWith("breadboard") ? 288 :
                      c.type?.includes("arduino") ? 130 :
                      c.type?.includes("esp") || c.type?.includes("nodemcu") ? 130 :
                      c.type?.includes("servo") ? 110 :
                      c.type === "sensor-pir" ? 80 :
                      c.type === "sensor-ultrasonic" ? 60 :
                      c.type === "motor-dc" ? 110 :
                      c.type?.startsWith("lcd") ? 75 : 70;
        minX = Math.min(minX, c.x || 0);
        maxX = Math.max(maxX, (c.x || 0) + compW);
        minY = Math.min(minY, c.y || 0);
        maxY = Math.max(maxY, (c.y || 0) + compH);
    });

    if (wiresList && wiresList.length > 0) {
        wiresList.forEach(w => {
            (w.points || []).forEach(pt => {
                minX = Math.min(minX, pt.x);
                maxX = Math.max(maxX, pt.x);
                minY = Math.min(minY, pt.y);
                maxY = Math.max(maxY, pt.y);
            });
        });
    }

    const circuitCenterX = (minX + maxX) / 2;
    const circuitCenterY = (minY + maxY) / 2;
    const circuitW = Math.max(120, maxX - minX);
    const circuitH = Math.max(120, maxY - minY);

    const viewW = typeof window !== "undefined" ? (window.innerWidth || 1200) : 1200;
    const viewH = typeof window !== "undefined" ? (window.innerHeight || 800) : 800;

    let optimalZoom = 1;
    const availW = viewW * 0.86;
    const availH = (viewH - 130) * 0.86;
    if (circuitW > availW || circuitH > availH) {
        const scaleX = availW / circuitW;
        const scaleY = availH / circuitH;
        const rawScale = Math.min(1, Math.min(scaleX, scaleY));
        optimalZoom = rawScale >= 0.92 ? 1 : Math.max(0.4, Math.round(rawScale * 20) / 20);
    }

    // Offset vertical center slightly downward to clear the TopFloatingBar
    const targetCenterY = Math.round(viewH * 0.54);

    return {
        zoom: optimalZoom,
        pan: {
            x: Math.round(viewW / 2 - circuitCenterX * optimalZoom),
            y: Math.round(targetCenterY - circuitCenterY * optimalZoom)
        }
    };
}

function getStarterCircuit(type, originX, originY) {
    const now = Date.now();
    // Default cluster center in starter definition is roughly at (520, 300)
    const hasOrigin = originX != null && originY != null;
    const dx = hasOrigin ? Math.round((originX - 520) / 16) * 16 : 0;
    const dy = hasOrigin ? Math.round((originY - 300) / 16) * 16 : 0;

    if (type === "starter-led-resistor" || type === "starter-battery-led") {
        const bbId = `breadboard-${now}`;
        const batId = `battery-9v-${now + 1}`;
        const resId = `resistor-${now + 2}`;
        const ledId = `led-${now + 3}`;

        const bb = { id: bbId, type: "breadboard-half", name: "Breadboard (Half)", x: 320 + dx, y: 160 + dy, rotation: 0 };
        const bat = { id: batId, type: "battery-9v", name: "9V Battery", x: 160 + dx, y: 208 + dy, rotation: 0, voltage: 9 };
        const res = { id: resId, type: "resistor", name: "Resistor (220Ω)", resistance: 220, x: 512 + dx, y: 272 + dy, rotation: 0 };
        const led = { id: ledId, type: "led", name: "5mm LED (Red)", color: "#ef4444", x: 576 + dx, y: 288 + dy, rotation: 0 };

        // Precise battery snap post terminals: batNeg at (184, 194), batPos at (232, 194)
        // Breadboard connections: Col 10 at (512, 240), Col 15 at (592, 240)
        const wirePos = {
            id: `wire-${now + 4}`,
            color: "#ef4444",
            points: [{ x: 232 + dx, y: 194 + dy }, { x: 512 + dx, y: 240 + dy }],
            routingMode: "curved"
        };
        const wireNeg = {
            id: `wire-${now + 5}`,
            color: "#0f172a",
            points: [{ x: 184 + dx, y: 194 + dy }, { x: 592 + dx, y: 240 + dy }],
            routingMode: "curved"
        };

        return {
            components: [bb, bat, res, led],
            wires: [wirePos, wireNeg],
            selectedId: led.id,
            toast: "Imported Starter: LED + Resistor Circuit"
        };
    }
    if (type === "starter-pot-led") {
        const bbId = `breadboard-${now}`;
        const batId = `battery-9v-${now + 1}`;
        const potId = `potentiometer-${now + 2}`;
        const resId = `resistor-${now + 3}`;
        const ledId = `led-${now + 4}`;

        const bb = { id: bbId, type: "breadboard-half", name: "Breadboard (Half)", x: 320 + dx, y: 160 + dy, rotation: 0 };
        const bat = { id: batId, type: "battery-9v", name: "9V Battery", x: 160 + dx, y: 208 + dy, rotation: 0, voltage: 9 };
        const pot = { id: potId, type: "potentiometer", name: "Potentiometer (10k)", resistance: 10000, wiperValue: 0.7, x: 480 + dx, y: 224 + dy, rotation: 0 };
        const res = { id: resId, type: "resistor", name: "Resistor (330Ω)", resistance: 330, x: 496 + dx, y: 288 + dy, rotation: 0 };
        const led = { id: ledId, type: "led", name: "5mm LED (Green)", color: "#22c55e", x: 560 + dx, y: 272 + dy, rotation: 0 };

        const wirePos = {
            id: `wire-${now + 5}`,
            color: "#ef4444",
            points: [{ x: 232 + dx, y: 194 + dy }, { x: 480 + dx, y: 240 + dy }],
            routingMode: "curved"
        };
        const wireNeg = {
            id: `wire-${now + 6}`,
            color: "#0f172a",
            points: [{ x: 184 + dx, y: 194 + dy }, { x: 576 + dx, y: 240 + dy }],
            routingMode: "curved"
        };

        return {
            components: [bb, bat, pot, res, led],
            wires: [wirePos, wireNeg],
            selectedId: led.id,
            toast: "Imported Starter: Variable LED Dimmer"
        };
    }
    if (type === "starter-button-buzzer") {
        const bbId = `breadboard-${now}`;
        const batId = `battery-9v-${now + 1}`;
        const btnId = `button-${now + 2}`;
        const buzId = `buzzer-${now + 3}`;

        const bb = { id: bbId, type: "breadboard-half", name: "Breadboard (Half)", x: 320 + dx, y: 160 + dy, rotation: 0 };
        const bat = { id: batId, type: "battery-9v", name: "9V Battery", x: 160 + dx, y: 208 + dy, rotation: 0, voltage: 9 };
        const btn = { id: btnId, type: "button", name: "Tactile Pushbutton", x: 480 + dx, y: 256 + dy, rotation: 0 };
        const buz = { id: buzId, type: "buzzer", name: "Piezo Buzzer", x: 512 + dx, y: 240 + dy, rotation: 0 };

        const wirePos = {
            id: `wire-${now + 4}`,
            color: "#ef4444",
            points: [{ x: 232 + dx, y: 194 + dy }, { x: 480 + dx, y: 240 + dy }],
            routingMode: "curved"
        };
        const wireNeg = {
            id: `wire-${now + 5}`,
            color: "#0f172a",
            points: [{ x: 184 + dx, y: 194 + dy }, { x: 528 + dx, y: 240 + dy }],
            routingMode: "curved"
        };

        return {
            components: [bb, bat, btn, buz],
            wires: [wirePos, wireNeg],
            selectedId: buz.id,
            toast: "Imported Starter: Doorbell Buzzer"
        };
    }
    return null;
}

function Workspace({ onBackToHome }) {
    // Futuristic Workspace Loader state
    const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(true);

    useEffect(() => {
        const handleTriggerLoader = () => setIsWorkspaceLoading(true);
        window.addEventListener("twinlab:workspace_loading", handleTriggerLoader);
        return () => window.removeEventListener("twinlab:workspace_loading", handleTriggerLoader);
    }, []);

    // Load initial project: check saved project or draft on reload
    const [components, setComponents] = useState(() => {
        try {
            const draft = sessionStorage.getItem(DRAFT_KEY);
            if (draft) {
                const parsedDraft = JSON.parse(draft);
                if (parsedDraft.components && Array.isArray(parsedDraft.components)) {
                    return parsedDraft.components.filter(c => c && c.id !== "breadboard-default");
                }
            }
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.components && Array.isArray(parsed.components)) {
                    return parsed.components.filter(c => c && c.id !== "breadboard-default");
                }
            }
        } catch (e) {
            console.error("Storage load error:", e);
        }
        return [];
    });

    const [wires, setWires] = useState(() => {
        try {
            let loadedWires = [];
            let loadedComps = [];
            const draft = sessionStorage.getItem(DRAFT_KEY);
            if (draft) {
                const parsedDraft = JSON.parse(draft);
                if (parsedDraft.wires && Array.isArray(parsedDraft.wires)) loadedWires = parsedDraft.wires;
                if (parsedDraft.components && Array.isArray(parsedDraft.components)) loadedComps = parsedDraft.components;
            } else {
                const saved = localStorage.getItem(STORAGE_KEY);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed.wires && Array.isArray(parsed.wires)) loadedWires = parsed.wires;
                    if (parsed.components && Array.isArray(parsed.components)) loadedComps = parsed.components;
                }
            }
            if (loadedWires.length > 0 && loadedComps.length > 0) {
                return migrateLegacyComponentWires(loadedWires, loadedComps);
            }
            return loadedWires;
        } catch (e) {
            console.error("Storage load error:", e);
        }
        return [];
    });

    const [selectedId, setSelectedId] = useState(null);
    const [selectedWireId, setSelectedWireId] = useState(null);

    // Auto-close component bar when left sidebar, components catalog or search opens
    useEffect(() => {
        const handleCloseInspector = () => {
            setSelectedId(null);
            setSelectedWireId(null);
        };
        window.addEventListener("twinlab:close_inspector", handleCloseInspector);
        return () => window.removeEventListener("twinlab:close_inspector", handleCloseInspector);
    }, []);

    // Active project metadata
    const [projectMeta, setProjectMeta] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.name) return parsed;
            }
        } catch (e) {
            console.error("Meta load error:", e);
        }
        return {
            id: "proj-1",
            name: "Project - 1",
            chip: "ESP32-S3",
            accent: "#FF8A00"
        };
    });

    // Save & Unsaved State
    const [isUnsaved, setIsUnsaved] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);
    const [showExitModal, setShowExitModal] = useState(false);
    const [placingComponent, setPlacingComponent] = useState(null);

    // Initial project baseline snapshot for accurate Discard & Exit rollback
    const initialProjectSnapshotRef = useRef(null);
    const isInitialSnapshotSetRef = useRef(false);
    const isDiscardingRef = useRef(false);

    useEffect(() => {
        if (!isInitialSnapshotSetRef.current) {
            try {
                const saved = localStorage.getItem(STORAGE_KEY);
                if (saved) {
                    initialProjectSnapshotRef.current = JSON.parse(saved);
                } else {
                    initialProjectSnapshotRef.current = {
                        ...projectMeta,
                        components,
                        wires,
                        viewport,
                        firmwareCode: userCode
                    };
                }
                isInitialSnapshotSetRef.current = true;
            } catch (e) {
                console.error("Initial snapshot error:", e);
            }
        }
    }, []);

    // Wire Tool State (persisted across sessions)
    const [isWireMode, setIsWireMode] = useState(false);
    const [wireColor, setWireColor] = useState(() => {
        try { return localStorage.getItem("twinlab_wire_color") || "#10b981"; } catch { return "#10b981"; }
    });
    const [routingMode, setRoutingMode] = useState(() => {
        try {
            const draft = sessionStorage.getItem(DRAFT_KEY);
            if (draft) {
                const parsed = JSON.parse(draft);
                if (["curved", "manhattan", "straight"].includes(parsed?.routingMode)) return parsed.routingMode;
            }
            const savedProj = localStorage.getItem(STORAGE_KEY);
            if (savedProj) {
                const parsed = JSON.parse(savedProj);
                if (["curved", "manhattan", "straight"].includes(parsed?.routingMode)) return parsed.routingMode;
            }
            const saved = localStorage.getItem("twinlab_wire_routing_mode");
            return ["curved", "manhattan", "straight"].includes(saved) ? saved : "curved";
        } catch { return "curved"; }
    }); // "curved" | "manhattan" | "straight"

    useEffect(() => {
        try { localStorage.setItem("twinlab_wire_color", wireColor); } catch {}
    }, [wireColor]);

    useEffect(() => {
        try { localStorage.setItem("twinlab_wire_routing_mode", routingMode); } catch {}
    }, [routingMode]);

    // Infinite Workspace Viewport, Zoom, Lock & Focus Mode
    // Symmetrical Auto-Center: wherever circuit is created in space, centers it right on screen
    const [viewport, setViewport] = useState(() => {
        try {
            const draft = sessionStorage.getItem(DRAFT_KEY);
            const saved = localStorage.getItem(STORAGE_KEY);
            const parsed = draft ? JSON.parse(draft) : (saved ? JSON.parse(saved) : null);
            const initComps = parsed?.components?.filter(c => c.id !== "breadboard-default") || [];
            const initWires = parsed?.wires || [];
            if (initComps.length > 0) {
                return calculateSymmetricalCenter(initComps, initWires);
            }
        } catch (e) {}
        return { pan: { x: 0, y: 0 }, zoom: 1 };
    });

    // Auto-center circuit symmetrically on initial workspace load so user never sees empty screen
    useEffect(() => {
        if (components && components.length > 0) {
            const symmetrical = calculateSymmetricalCenter(components, wires);
            setViewport(symmetrical);
        }
    }, []);
    const [isZoomLocked, setIsZoomLocked] = useState(false);
    const [isFocusMode, setIsFocusMode] = useState(() => {
        try {
            return localStorage.getItem("twinlab_focus_mode") === "true";
        } catch (_) {
            return false;
        }
    });

    // Keep focus mode persisted across page reloads
    useEffect(() => {
        try {
            localStorage.setItem("twinlab_focus_mode", isFocusMode ? "true" : "false");
        } catch (_) {}
    }, [isFocusMode]);

    const [showFocusHint, setShowFocusHint] = useState(false);

    // Auto-remove focus mode message after 2.5 seconds (2 or 3 sec per user request)
    useEffect(() => {
        if (isFocusMode) {
            setShowFocusHint(true);
            const timer = setTimeout(() => {
                setShowFocusHint(false);
            }, 2500);
            return () => clearTimeout(timer);
        } else {
            setShowFocusHint(false);
        }
    }, [isFocusMode]);

    // Resurface hint temporarily when mouse moves near the top edge
    useEffect(() => {
        if (!isFocusMode) return;
        let hideTimer = null;
        const handleMouseMove = (e) => {
            if (e.clientY <= 36) {
                setShowFocusHint(true);
                clearTimeout(hideTimer);
                hideTimer = setTimeout(() => {
                    setShowFocusHint(false);
                }, 2500);
            }
        };
        window.addEventListener("mousemove", handleMouseMove);
        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            clearTimeout(hideTimer);
        };
    }, [isFocusMode]);

    // Global capture-phase ESC listener specifically for Focus Mode so Esc ALWAYS exits Focus Mode reliably
    useEffect(() => {
        if (!isFocusMode) return;
        const handleFocusEsc = (e) => {
            if (e.key === "Escape") {
                // Don't intercept if editing text inside an input or textarea
                if (["INPUT", "TEXTAREA"].includes(e.target?.tagName) || e.target?.isContentEditable) {
                    return;
                }
                // If currently placing a component or drawing wire, cancel that first
                if (placingComponent) {
                    setPlacingComponent(null);
                    return;
                }
                if (isWireMode) {
                    setIsWireMode(false);
                    return;
                }
                e.preventDefault();
                e.stopPropagation();
                setIsFocusMode(false);
                setSelectedId(null);
                setSelectedWireId(null);
            }
        };
        window.addEventListener("keydown", handleFocusEsc, true);
        return () => window.removeEventListener("keydown", handleFocusEsc, true);
    }, [isFocusMode, placingComponent, isWireMode]);

    const [isSimulating, setIsSimulating] = useState(false);
    const [isWifiRemoteOpen, setIsWifiRemoteOpen] = useState(false);
    const [isBtTerminalOpen, setIsBtTerminalOpen] = useState(false);
    const [pendingDeleteTarget, setPendingDeleteTarget] = useState(null);
    const [viewMode, setViewMode] = useState("simulation"); // "simulation" | "schematic"
    const [hasOpenedSchematic, setHasOpenedSchematic] = useState(false);

    useEffect(() => {
        if (viewMode === "schematic") {
            setHasOpenedSchematic(true);
        }
    }, [viewMode]);

    // Preload SchematicView chunk in background so first switch is instant
    useEffect(() => {
        const timer = setTimeout(() => {
            import("../../components/workspace/SchematicView/SchematicView").catch(() => {});
        }, 800);
        return () => clearTimeout(timer);
    }, []);
    const [isOscilloscopeOpen, setIsOscilloscopeOpen] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isBomOpen, setIsBomOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isSharedView, setIsSharedView] = useState(false);
    const [sharedAuthorName, setSharedAuthorName] = useState("");
    const [activeClassSession, setActiveClassSession] = useState(() => classroomService.getActiveClassSession());

    // Virtual IoT, Troubleshooting Lab, Logic Probe, and Live Collab
    const [isIotDashboardOpen, setIsIotDashboardOpen] = useState(false);
    const [isDroneLabOpen, setIsDroneLabOpen] = useState(false);
    const [isTroubleshootOpen, setIsTroubleshootOpen] = useState(false);
    const [activeChallenge, setActiveChallenge] = useState(null);
    const [isLogicProbeOpen, setIsLogicProbeOpen] = useState(false);
    const [isCollabModalOpen, setIsCollabModalOpen] = useState(false);
    const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
    const [collabActive, setCollabActive] = useState(() => Boolean(collaborationService.roomId));

    // Handle incoming collab invitation via URL query parameter ?collab=TL-ROOM
    useEffect(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const collabRoom = params.get("collab");
            if (collabRoom) {
                collaborationService.joinRoom(collabRoom);
                setIsCollabModalOpen(true);
            }
        } catch (_) {}
    }, []);

    // Listen to real-time collaboration mutations and room status
    const justJoinedCollabRef = useRef(false);
    const prevPeerCountRef = useRef(0);
    const remoteSimFlagRef = useRef(false);
    const isSimulatingRef = useRef(isSimulating);
    const updateCompBroadcastRef = useRef({});

    useEffect(() => {
        isSimulatingRef.current = isSimulating;
        if (!collabActive || !collaborationService.roomId) {
            remoteSimFlagRef.current = false;
            return;
        }
        if (remoteSimFlagRef.current) {
            remoteSimFlagRef.current = false;
            return;
        }
        collaborationService.broadcastMutation("SIM_STATE", { running: isSimulating });
    }, [isSimulating, collabActive]);

    useEffect(() => {
        const unsubscribe = collaborationService.subscribe(({ event, data }) => {
            if (event === "ROOM_JOINED") {
                setCollabActive(true);
                prevPeerCountRef.current = 0;
                if (!collaborationService.isHost) {
                    // Joining member: clear old local circuit so host's circuit imports cleanly
                    justJoinedCollabRef.current = true;
                    setComponents([]);
                    componentsRef.current = [];
                    setWires([]);
                    wiresRef.current = [];
                    setSelectedId(null);
                    setSelectedWireId(null);
                } else {
                    justJoinedCollabRef.current = false;
                }
            } else if (event === "ROOM_LEFT") {
                setCollabActive(false);
                justJoinedCollabRef.current = false;
                prevPeerCountRef.current = 0;
            } else if (event === "PEER_LIST_CHANGED") {
                const count = Array.isArray(data) ? data.length : 0;
                if (count > prevPeerCountRef.current) {
                    if (collaborationService.isHost) {
                        // Host always pushes authoritative workspace state to newly joined members
                        collaborationService.broadcastMutation("SYNC_STATE", {
                            components: componentsRef.current || [],
                            wires: wiresRef.current || [],
                            code: userCode,
                            isSimulating: isSimulatingRef.current,
                            force: true
                        });
                    } else if (!justJoinedCollabRef.current && (componentsRef.current?.length > 0 || wiresRef.current?.length > 0)) {
                        collaborationService.broadcastMutation("SYNC_STATE", {
                            components: componentsRef.current || [],
                            wires: wiresRef.current || [],
                            code: userCode,
                            isSimulating: isSimulatingRef.current,
                            force: false
                        });
                    }
                }
                prevPeerCountRef.current = count;
            } else if (event === "REMOTE_MUTATION") {
                const { actionType, data: payload } = data;
                if (actionType === "SYNC_STATE" && payload) {
                    if (payload.force || justJoinedCollabRef.current || (componentsRef.current?.length || 0) === 0) {
                        justJoinedCollabRef.current = false;
                        if (Array.isArray(payload.components)) {
                            setComponents(payload.components);
                            componentsRef.current = payload.components;
                        }
                        if (Array.isArray(payload.wires)) {
                            setWires(payload.wires);
                            wiresRef.current = payload.wires;
                        }
                        if (typeof payload.code === "string" && payload.code.trim()) setUserCode(payload.code);
                        if (typeof payload.isSimulating === "boolean") {
                            const nextRunning = payload.isSimulating;
                            if (nextRunning !== isSimulatingRef.current) {
                                remoteSimFlagRef.current = true;
                            }
                            setIsSimulating(nextRunning);
                        }
                    }
                } else if (actionType === "SIM_STATE" && payload) {
                    const nextRunning = Boolean(payload.running);
                    if (nextRunning !== isSimulatingRef.current) {
                        remoteSimFlagRef.current = true;
                    }
                    setIsSimulating(nextRunning);
                } else if (actionType === "ADD_COMPONENT" && payload) {
                    setComponents(prev => prev.some(c => c.id === payload.id) ? prev : [...prev, payload]);
                } else if (actionType === "MOVE_COMPONENT" && payload) {
                    setComponents(prev => prev.map(c => c.id === payload.id ? { ...c, x: payload.x, y: payload.y } : c));
                } else if (actionType === "UPDATE_COMPONENT" && payload) {
                    setComponents(prev => prev.map(c => c.id === payload.id ? { ...c, ...payload.updates } : c));
                } else if (actionType === "DELETE_COMPONENT" && payload) {
                    if (payload.id === "all") {
                        setComponents([]);
                        setWires([]);
                    } else if (Array.isArray(payload.id)) {
                        setComponents(prev => prev.filter(c => !payload.id.includes(c.id)));
                        setWires(prev => prev.filter(w => !payload.id.includes(w.fromComponentId) && !payload.id.includes(w.toComponentId)));
                    } else {
                        setComponents(prev => prev.filter(c => c.id !== payload.id));
                        setWires(prev => prev.filter(w =>
                            w.fromComponentId !== payload.id &&
                            w.toComponentId !== payload.id &&
                            w.from?.componentId !== payload.id &&
                            w.to?.componentId !== payload.id
                        ));
                    }
                } else if (actionType === "ADD_WIRE" && payload) {
                    setWires(prev => prev.some(w => w.id === payload.id) ? prev : [...prev, payload]);
                } else if (actionType === "UPDATE_WIRE" && payload) {
                    setWires(prev => prev.map(w => w.id === payload.id ? { ...w, ...payload.updates } : w));
                } else if (actionType === "BATCH_WIRES" && Array.isArray(payload?.wires)) {
                    setWires(payload.wires);
                } else if (actionType === "DELETE_WIRE" && payload) {
                    setWires(prev => prev.filter(w => w.id !== payload.id));
                } else if (actionType === "UPDATE_CODE") {
                    if (payload && typeof payload.code === "string") setUserCode(payload.code);
                } else if (actionType === "REQUEST_SYNC") {
                    if (collaborationService.isHost) {
                        collaborationService.broadcastMutation("SYNC_STATE", {
                            components: componentsRef.current || [],
                            wires: wiresRef.current || [],
                            code: userCode,
                            isSimulating: isSimulatingRef.current,
                            force: true
                        });
                    }
                }
            }
        });
        return () => unsubscribe();
    }, []);

    const handleLoadTroubleshootCircuit = (scenario, challengeMeta) => {
        if (!scenario) return;
        if (scenario.components) setComponents(scenario.components);
        if (scenario.wires) setWires(scenario.wires);
        if (scenario.sketch) setUserCode(scenario.sketch);
        if (scenario.name) setProjectMeta(prev => ({ ...prev, name: scenario.name }));
        if (challengeMeta) setActiveChallenge(challengeMeta);
        setIsTroubleshootOpen(false);
        soundManager.playTone(660, 0.1);
        setToastMessage(`🔧 Mystery Mission Loaded: "${scenario.name}". Find and fix the bug!`);
        setTimeout(() => setToastMessage(""), 3500);
    };

    const handleWorkspaceMouseMove = useCallback(() => {
        // Cursor broadcasting is handled directly inside Canvas.jsx via screenToWorld()
    }, []);

    useEffect(() => {
        if (collabActive) {
            collaborationService.broadcastSelection(selectedId);
        }
    }, [selectedId, collabActive]);

    const handleSubmitClassWork = () => {
        if (!activeClassSession) return;
        const snapshot = {
            components,
            wires
        };
        classroomService.submitStudentWork(
            activeClassSession.classId,
            activeClassSession.activityId,
            activeClassSession.studentNickname,
            snapshot
        );
        soundManager.playTone(880, 0.15);
        setToastMessage(`🎉 Assignment "${activeClassSession.activityTitle}" turned in to your educator!`);
        setTimeout(() => setToastMessage(""), 3500);
    };

    // MCU Boards & Firmware Execution
    const [isCodeEditorOpen, setIsCodeEditorOpen] = useState(false);
    const [isSerialOpen, setIsSerialOpen] = useState(false);
    const [baudRate, setBaudRate] = useState(9600);
    const [targetMcuId, setTargetMcuId] = useState(null);
    const [uploadPopupData, setUploadPopupData] = useState(null);
    const [mcuRuntimeStates, setMcuRuntimeStates] = useState({});
    const [serialLogs, setSerialLogs] = useState([]);
    const [isFirmwareExecuting, setIsFirmwareExecuting] = useState(false);
    const mcuSessionsRef = useRef({});
    const boardFlashedCodesRef = useRef({});

    // Live refs to components and wires so MCU execution loops always see current sensor data
    const componentsRef = useRef(components);
    useEffect(() => {
        componentsRef.current = components;
    }, [components]);

    const wiresRef = useRef(wires);
    useEffect(() => {
        wiresRef.current = wires;
    }, [wires]);

    // Direct helper to update component state without TDZ
    const updateComponentDirect = useCallback((id, updates) => {
        setComponents(prev => {
            const next = prev.map(c => c.id === id ? { ...c, ...updates } : c);
            componentsRef.current = next;
            return next;
        });
        if (componentsRef.current) {
            componentsRef.current = componentsRef.current.map(c => c.id === id ? { ...c, ...updates } : c);
        }
    }, []);

    const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
    const [isSaveToAccountOpen, setIsSaveToAccountOpen] = useState(false);

    useEffect(() => {
        const unsub = authService.subscribe(u => setCurrentUser(u));
        return () => unsub();
    }, []);

    // Available MCU boards on canvas (matches any microcontroller placed)
    const availableMcuBoards = useMemo(() => {
        return components.filter(c => isMcuType(c.type));
    }, [components]);

    // Intelligently select active target MCU board:
    // 1. If currently selected component on canvas is an MCU, focus on it
    // 2. Else if targetMcuId is in availableMcuBoards, use it
    // 3. Otherwise default to the first available board
    const activeTargetBoard = useMemo(() => {
        if (!availableMcuBoards || availableMcuBoards.length === 0) return null;
        const selectedMcu = availableMcuBoards.find(b => 
            b.id === selectedId || (Array.isArray(selectedId) && selectedId.includes(b.id))
        );
        if (selectedMcu) return selectedMcu;
        const target = availableMcuBoards.find(b => b.id === targetMcuId);
        if (target) return target;
        return availableMcuBoards[0];
    }, [availableMcuBoards, targetMcuId, selectedId]);

    // Keep targetMcuId in sync with activeTargetBoard
    useEffect(() => {
        if (activeTargetBoard && activeTargetBoard.id !== targetMcuId) {
            setTargetMcuId(activeTargetBoard.id);
        } else if (!activeTargetBoard && targetMcuId) {
            setTargetMcuId(null);
        }
    }, [activeTargetBoard, targetMcuId]);

    // User Firmware Sketch Code: check active project first so new projects never inherit stale code from previous ones
    const [userCode, setUserCode] = useState(() => {
        try {
            const draft = sessionStorage.getItem(DRAFT_KEY);
            if (draft) {
                const parsedDraft = JSON.parse(draft);
                if (typeof parsedDraft.firmwareCode === "string") return parsedDraft.firmwareCode;
            }
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (typeof parsed.firmwareCode === "string") return parsed.firmwareCode;
                // Fresh project/template without custom firmwareCode: use board/blank default, not stale code
                return DEFAULT_SKETCHES?.blank || `// Clean Arduino Sketch\nvoid setup() {\n  // put your setup code here, to run once:\n\n}\n\nvoid loop() {\n  // put your main code here, to run repeatedly:\n\n}`;
            }

            const activeCode = localStorage.getItem("twinlab_active_code");
            if (activeCode && activeCode.trim().length > 0) return activeCode;

            const persistentUserCode = localStorage.getItem("twinlab_user_code");
            if (persistentUserCode && persistentUserCode.trim().length > 0) return persistentUserCode;
        } catch (e) {
            console.error("Code load error:", e);
        }
        return DEFAULT_SKETCHES?.blank || `// Clean Arduino Sketch\nvoid setup() {\n  // put your setup code here, to run once:\n\n}\n\nvoid loop() {\n  // put your main code here, to run repeatedly:\n\n}`;
    });

    // Synchronize userCode with active board's flashed firmware or board-specific storage
    useEffect(() => {
        if (activeTargetBoard) {
            let boardCode = activeTargetBoard.flashedCode || 
                            activeTargetBoard.codeDraft || 
                            boardFlashedCodesRef.current[activeTargetBoard.id];
            if (!boardCode) {
                try {
                    boardCode = localStorage.getItem(`twinlab_mcu_code_${activeTargetBoard.id}`);
                } catch (_) {}
            }
            if (boardCode !== undefined && boardCode !== null && boardCode.trim().length > 0) {
                setUserCode(boardCode);
            } else if (activeTargetBoard.type?.includes("esp8266") || activeTargetBoard.type?.includes("nodemcu")) {
                setUserCode(DEFAULT_SKETCHES.esp8266_wifi);
            } else if (activeTargetBoard.type?.includes("pico") || activeTargetBoard.type?.includes("raspberry")) {
                const picoDefault = DEFAULT_SKETCHES.pico_py_blink || `# Raspberry Pi Pico MicroPython Blink\nfrom machine import Pin\nimport utime\n\nled = Pin(25, Pin.OUT)\nprint("Raspberry Pi Pico MicroPython Ready!")\n\nwhile True:\n    led.toggle()\n    print("GP25 LED Toggled")\n    utime.sleep(0.5)\n`;
                setUserCode(picoDefault);
            }
        }
    }, [activeTargetBoard?.id]);

    const stopDroneAndActuators = useCallback(() => {
        const curComps = componentsRef.current || [];
        curComps.forEach((c) => {
            if (c.type === "motor-bldc" && (c.rpm || 0) !== 0) {
                updateComponentDirect(c.id, { rpm: 0 });
            } else if (c.type === "esc-30a" && (c.throttleUs || 1000) !== 1000) {
                updateComponentDirect(c.id, { throttleUs: 1000 });
            } else if (c.type === "buzzer" && c.isBeeping) {
                updateComponentDirect(c.id, { isBeeping: false });
            }
        });
    }, [updateComponentDirect]);

    const pushWorkspaceSerialError = useCallback((msg) => {
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
        setSerialLogs(prev => [...prev.slice(-150), {
            id: `fw-err-${Date.now()}`,
            time: timeStr,
            timestamp: timeStr,
            type: "error",
            source: "serial",
            text: msg
        }]);
    }, []);

    const collabCodeSyncTimerRef = useRef(null);
    const liveCodeRecompileTimerRef = useRef(null);
    const handleCodeChange = useCallback((newCode) => {
        setUserCode(newCode);
        setIsUnsaved(true);
        if (collaborationService.roomId) {
            if (collabCodeSyncTimerRef.current) clearTimeout(collabCodeSyncTimerRef.current);
            collabCodeSyncTimerRef.current = setTimeout(() => {
                collaborationService.broadcastMutation("UPDATE_CODE", { code: newCode });
            }, 300);
        }
        if (activeTargetBoard?.id) {
            boardFlashedCodesRef.current[activeTargetBoard.id] = newCode;
            updateComponentDirect(activeTargetBoard.id, {
                codeDraft: newCode,
                flashedCode: newCode,
                firmwareCode: newCode
            });
            try {
                localStorage.setItem(`twinlab_mcu_code_${activeTargetBoard.id}`, newCode);
            } catch (_) {}
        }
        try {
            localStorage.setItem("twinlab_active_code", newCode);
            localStorage.setItem("twinlab_user_code", newCode);
            localStorage.setItem("twinlab_code_is_custom", "true");
        } catch (_) {}

        // If simulation is running, live-update or halt with Serial error if code is removed/invalid
        if (isSimulatingRef.current && activeTargetBoard?.id) {
            if (liveCodeRecompileTimerRef.current) clearTimeout(liveCodeRecompileTimerRef.current);
            liveCodeRecompileTimerRef.current = setTimeout(() => {
                const session = mcuSessionsRef.current[activeTargetBoard.id];
                const trimmed = (newCode || "").trim();
                if (!trimmed || isPureBlankTemplate(newCode)) {
                    if (session) session.stop();
                    stopDroneAndActuators();
                    setIsFirmwareExecuting(false);
                    pushWorkspaceSerialError("⚠️ [FIRMWARE ERROR] Code removed or empty! Add valid firmware to run the controller.");
                    return;
                }
                if (session) {
                    const res = session.compileAndRun(newCode);
                    if (!res?.success) {
                        stopDroneAndActuators();
                        pushWorkspaceSerialError(`❌ [COMPILE ERROR] ${res?.error || "Syntax error in firmware"}`);
                    }
                }
            }, 450);
        }
    }, [activeTargetBoard?.id, updateComponentDirect, stopDroneAndActuators, pushWorkspaceSerialError]);

    // Listen to global toggle code editor event (Ctrl+D from anywhere)
    useEffect(() => {
        const handleToggleCode = () => setIsCodeEditorOpen(true);
        window.addEventListener("twinlab:toggle_code_editor", handleToggleCode);
        return () => window.removeEventListener("twinlab:toggle_code_editor", handleToggleCode);
    }, []);

    // Real-Time SPICE/EDA Circuit Simulation
    const simulationResult = useMemo(() => {
        return solveCircuit({
            components: Array.isArray(components) ? components : [],
            wires: Array.isArray(wires) ? wires : [],
            isSimulating,
            mcuStates: mcuRuntimeStates
        });
    }, [components, wires, isSimulating, mcuRuntimeStates]);

    // Real-Time Overload Burnout & Polarity Diagnostics Notification
    const hasWarnedBurnoutRef = useRef(false);
    const hasWarnedReverseRef = useRef(false);
    useEffect(() => {
        if (!isSimulating) {
            hasWarnedBurnoutRef.current = false;
            hasWarnedReverseRef.current = false;
            return;
        }
        const burnedLed = Object.values(simulationResult?.ledStates || {}).find(s => s?.isOverloaded || s?.status === "burned");
        if (burnedLed && !hasWarnedBurnoutRef.current) {
            hasWarnedBurnoutRef.current = true;
            setToastMessage(`💥 OVERLOAD BURNOUT: LED destroyed by excessive current (${burnedLed.currentMa || 150}mA)! Add a 220Ω resistor.`);
            try { soundManager.playExplosion && soundManager.playExplosion(); } catch (_) {}
            setTimeout(() => setToastMessage(""), 4500);
            return;
        }

        const reverseLed = Object.values(simulationResult?.ledStates || {}).find(s => s?.status === "reverse_biased");
        if (reverseLed && !hasWarnedReverseRef.current) {
            hasWarnedReverseRef.current = true;
            setToastMessage(`⚠️ Reverse Polarity: LED is connected backwards! Connect (+) to Anode and (−) to Cathode.`);
            setTimeout(() => setToastMessage(""), 4200);
        }
    }, [isSimulating, simulationResult?.ledStates]);

    const combinedLogs = useMemo(() => {
        const simLogs = simulationResult.logs || [];
        return [...simLogs, ...serialLogs];
    }, [simulationResult.logs, serialLogs]);

    // Mobile Wi-Fi Remote Bridge (LAN QR + live sync)
    useEffect(() => {
        wifiRemoteBridge.startHost();

        const onOpenModal = () => {
            if (!requireOnline("Wi-Fi Remote Control", "Connecting a mobile device over the cloud Wi-Fi remote relay requires an active internet connection.", () => setIsWifiRemoteOpen(true))) {
                return;
            }
            setIsWifiRemoteOpen(true);
        };
        const onOpenBtModal = () => setIsBtTerminalOpen(true);
        const onRemoteComponent = (e) => {
            const { componentId, updates } = e.detail || {};
            if (componentId && updates) {
                updateComponentDirect(componentId, updates);
            }
        };
        const onRemoteSimToggle = (e) => {
            const run = e.detail?.run;
            if (typeof run === "boolean") setIsSimulating(run);
            else setIsSimulating((prev) => !prev);
        };
        const onRemoteSerial = (e) => {
            const text = String(e.detail?.text || "").trim();
            if (!text) return;
            const now = new Date();
            const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
            setSerialLogs((prev) => [...prev.slice(-150), {
                id: `serial-mobile-${Date.now()}`,
                timestamp: timeStr,
                source: "MOBILE_TX",
                text: `📱 > ${text}`,
                type: "input"
            }]);
            const board = activeTargetBoard;
            if (board && mcuSessionsRef.current[board.id]) {
                try {
                    mcuSessionsRef.current[board.id].receiveSerialInput?.(text);
                } catch {}
            }
        };

        window.addEventListener("twinlab:open_wifi_remote", onOpenModal);
        window.addEventListener("twinlab:open_bt_terminal", onOpenBtModal);
        window.addEventListener("twinlab:remote_component_action", onRemoteComponent);
        window.addEventListener("twinlab:remote_sim_toggle", onRemoteSimToggle);
        window.addEventListener("twinlab:remote_serial_send", onRemoteSerial);
        return () => {
            window.removeEventListener("twinlab:open_wifi_remote", onOpenModal);
            window.removeEventListener("twinlab:open_bt_terminal", onOpenBtModal);
            window.removeEventListener("twinlab:remote_component_action", onRemoteComponent);
            window.removeEventListener("twinlab:remote_sim_toggle", onRemoteSimToggle);
            window.removeEventListener("twinlab:remote_serial_send", onRemoteSerial);
        };
    }, [updateComponentDirect, activeTargetBoard]);

    useEffect(() => {
        const board = activeTargetBoard;
        const boardMcuState = board ? mcuRuntimeStates[board.id] : Object.values(mcuRuntimeStates)[0];
        const pinEntries = boardMcuState?.pins
            ? Object.entries(boardMcuState.pins).slice(0, 24).map(([pin, val]) => {
                const high = typeof val === "object" ? Boolean(val.high ?? val.value > 0) : Boolean(val);
                const pwm = typeof val === "object" && val.pwm != null ? val.pwm : null;
                return { pin, high, pwm };
            })
            : [];

        wifiRemoteBridge.publishWorkspaceSnapshot({
            isSimulating,
            boardName: board?.name || board?.type || "Circuit Studio",
            components: (components || []).map((c) => ({
                id: c.id,
                type: c.type,
                name: c.name,
                label: c.label,
                pressed: c.pressed,
                isClosed: c.isClosed,
                wiper: c.wiper,
                value: c.value,
                voltage: c.voltage
            })),
            pins: pinEntries,
            serialLogs: serialLogs.slice(-30)
        });
    }, [isSimulating, components, mcuRuntimeStates, serialLogs, activeTargetBoard]);

    // Sync MCU runtime when simulation starts or stops
    useEffect(() => {
        if (!isSimulating) {
            // Stop all audio synthesis immediately on simulation stop
            soundManager.stopAll();

            // Stop all MCU execution sessions
            Object.values(mcuSessionsRef.current).forEach(session => session.stop && session.stop());
            mcuSessionsRef.current = {};
            setMcuRuntimeStates({});
            stopDroneAndActuators();
            setIsFirmwareExecuting(false);
            return;
        }

        // When simulation is active, ensure all MCU boards have an active session running
        // Throttle pin state -> React/solveCircuit updates to ~60ms (~16Hz) so 250Hz MCU loops
        // and ultrasonic TRIG toggles don't saturate the main thread during OBS recording.
        let pendingPinUpdates = {};
        let pinFlushTimer = null;
        let lastPinFlushTime = 0;
        const flushPinUpdates = () => {
            pinFlushTimer = null;
            lastPinFlushTime = Date.now();
            const batch = pendingPinUpdates;
            pendingPinUpdates = {};
            const keys = Object.keys(batch);
            if (keys.length === 0) return;
            setMcuRuntimeStates(prev => {
                const next = { ...prev };
                for (const bId of keys) {
                    next[bId] = { ...(prev[bId] || {}), ...batch[bId] };
                }
                return next;
            });
        };
        const queuePinUpdate = (bId, patch) => {
            pendingPinUpdates[bId] = { ...(pendingPinUpdates[bId] || {}), ...patch };
            if (!pinFlushTimer) {
                const elapsed = Date.now() - lastPinFlushTime;
                const delay = elapsed >= 60 ? 0 : 60 - elapsed;
                pinFlushTimer = setTimeout(flushPinUpdates, delay);
            }
        };

        let txPulseTimer = null;

        availableMcuBoards.forEach(board => {
            const hasExplicitCode = Boolean(
                board.flashedCode ||
                board.firmwareCode ||
                board.codeDraft ||
                boardFlashedCodesRef.current[board.id]
            );
            if (board.id !== targetMcuId && !hasExplicitCode) return;
            if (!mcuSessionsRef.current[board.id]) {
                const session = new McuExecutionSession(board.id, board.type, {
                    onPinStateChange: (bId, pins, d13High, d2High, gp25High, modes) => {
                        queuePinUpdate(bId, {
                            pins,
                            modes: modes || {},
                            d13High,
                            d2High,
                            gp25High: pins?.["25"] === 1 || gp25High,
                            isPowered: true
                        });
                    },
                    onSerialLog: (logItem) => {
                        setSerialLogs(prev => [...prev.slice(-150), logItem]);
                    },
                    onTxPulse: () => {
                        queuePinUpdate(board.id, { txrxActive: true });
                        if (txPulseTimer) clearTimeout(txPulseTimer);
                        txPulseTimer = setTimeout(() => {
                            queuePinUpdate(board.id, { txrxActive: false });
                        }, 90);
                    },
                    getComponents: () => componentsRef.current,
                    getWires: () => wiresRef.current,
                    onUpdateComponent: (cId, updates) => {
                        updateComponentDirect(cId, updates);
                    }
                });

                mcuSessionsRef.current[board.id] = session;

                // Check for flashed or saved code for this board
                let flashed = board.flashedCode || 
                              board.codeDraft || 
                              boardFlashedCodesRef.current[board.id] || 
                              (board.id === targetMcuId ? userCode : null);
                if (!flashed) {
                    try {
                        flashed = localStorage.getItem(`twinlab_mcu_code_${board.id}`);
                    } catch (_) {}
                }
                let isCustomCode = false;
                try {
                    isCustomCode = localStorage.getItem("twinlab_code_is_custom") === "true";
                } catch (_) {}

                const curComps = componentsRef.current || [];
                const hasPir = curComps.some(c => c.type === "sensor-pir" || c.type === "pir");
                const hasUltrasonic = curComps.some(c => c.type === "sensor-ultrasonic" || c.type === "ultrasonic");
                const hasServo = curComps.some(c => c.type === "servo-sg90");
                const hasButton = curComps.some(c => c.type === "button" || c.type === "pushbutton");

                const isGenericOrBlank = !flashed || 
                                         isPureBlankTemplate(flashed) || 
                                         flashed === DEFAULT_SKETCHES.blank ||
                                         (!isCustomCode && hasPir && !flashed.toLowerCase().includes("pir"));

                if (isGenericOrBlank) {
                    if (board.type?.includes("pico") || board.type?.includes("raspberry")) {
                        flashed = DEFAULT_SKETCHES.pico_py_blink || `# Raspberry Pi Pico MicroPython Blink\nfrom machine import Pin\nimport utime\n\nled = Pin(25, Pin.OUT)\nprint("Raspberry Pi Pico MicroPython Ready!")\n\nwhile True:\n    led.toggle()\n    print("GP25 LED Toggled")\n    utime.sleep(0.5)\n`;
                    } else if (hasPir) {
                        flashed = DEFAULT_SKETCHES.pir;
                    } else if (hasUltrasonic) {
                        flashed = DEFAULT_SKETCHES.ultrasonic;
                    } else if (hasServo) {
                        flashed = DEFAULT_SKETCHES.servo;
                    } else if (hasButton) {
                        flashed = DEFAULT_SKETCHES.button_led;
                    } else if (board.type?.includes("esp8266") || board.type?.includes("nodemcu")) {
                        flashed = DEFAULT_SKETCHES.esp8266_wifi;
                    } else {
                        flashed = DEFAULT_SKETCHES.blink;
                    }
                    if (board.id === targetMcuId) {
                        setUserCode(flashed);
                    }
                }

                const hasExecutableCode = flashed && !isPureBlankTemplate(flashed);

                if (hasExecutableCode) {
                    const res = session.compileAndRun(flashed);
                    if (!res?.success) {
                        stopDroneAndActuators();
                        pushWorkspaceSerialError(`❌ [COMPILE ERROR] ${res?.error || "Firmware failed to compile"}`);
                    }
                    setIsFirmwareExecuting(Boolean(res?.success));
                } else {
                    session.stop();
                    stopDroneAndActuators();
                    pushWorkspaceSerialError("⚠️ [FIRMWARE ERROR] No executable code found on MCU! Add firmware in Code Studio.");
                }
            }
        });
    }, [isSimulating, availableMcuBoards, targetMcuId, userCode]);

    const handleUploadAndRunSketch = useCallback((sketchCode, cb) => {
        if (sketchCode) {
            setUserCode(sketchCode);
            try {
                localStorage.setItem("twinlab_user_code", sketchCode);
                localStorage.setItem("twinlab_active_code", sketchCode);
            } catch (_) {}
        }
        let boardId = activeTargetBoard?.id || availableMcuBoards[0]?.id;
        let boardType = activeTargetBoard?.type || availableMcuBoards[0]?.type;

        if (!boardId) {
            setToastMessage("⚠️ No Microcontroller on Canvas. Please place a board (NodeMCU, Arduino, ESP32, Pico) first!");
            setTimeout(() => setToastMessage(""), 3500);
            return;
        }

        // Store and flash code to MCU component so closing editor and restarting simulation never loses it
        boardFlashedCodesRef.current[boardId] = sketchCode;
        try {
            localStorage.setItem(`twinlab_mcu_code_${boardId}`, sketchCode);
        } catch (_) {}
        updateComponentDirect(boardId, {
            flashedCode: sketchCode,
            codeDraft: sketchCode,
            isFlashed: true,
            firmwareCode: sketchCode
        });

        if (!isSimulating) {
            setIsSimulating(true);
        }

        if (mcuSessionsRef.current[boardId]) {
            mcuSessionsRef.current[boardId].stop();
        }

        const session = new McuExecutionSession(boardId, boardType, {
            onPinStateChange: (bId, pins, d13High, d2High, gp25High, modes) => {
                setMcuRuntimeStates(prev => ({
                    ...prev,
                    [bId]: {
                        ...prev[bId],
                        pins,
                        modes: modes || prev[bId]?.modes || {},
                        d13High,
                        d2High,
                        gp25High: pins?.["25"] === 1 || gp25High,
                        isPowered: true
                    }
                }));
            },
            onSerialLog: (logItem) => {
                setSerialLogs(prev => [...prev.slice(-150), logItem]);
            },
            onTxPulse: () => {
                setMcuRuntimeStates(prev => ({
                    ...prev,
                    [boardId]: {
                        ...prev[boardId],
                        txrxActive: true
                    }
                }));
                setTimeout(() => {
                    setMcuRuntimeStates(prev => ({
                        ...prev,
                        [boardId]: {
                            ...prev[boardId],
                            txrxActive: false
                        }
                    }));
                }, 80);
            },
            onCompileError: (err) => {
                cb && cb(err);
            },
            getComponents: () => componentsRef.current,
            getWires: () => wiresRef.current,
            onUpdateComponent: (cId, updates) => {
                updateComponentDirect(cId, updates);
            }
        });

        mcuSessionsRef.current[boardId] = session;
        const trimmedSketch = (sketchCode || "").trim();
        if (!trimmedSketch || isPureBlankTemplate(sketchCode)) {
            session.stop();
            stopDroneAndActuators();
            setIsFirmwareExecuting(false);
            pushWorkspaceSerialError("⚠️ [FIRMWARE ERROR] Code is empty! Write or load firmware before uploading.");
            cb && cb("Code is empty");
            return;
        }
        const result = session.compileAndRun(sketchCode);
        setIsFirmwareExecuting(Boolean(result.success));
        if (!result.success) {
            stopDroneAndActuators();
            pushWorkspaceSerialError(`❌ [COMPILE ERROR] ${result.error || "Syntax error in firmware"}`);
        }
        cb && cb(result.success ? null : result.error);

        const targetBoardObj = components.find(c => c.id === boardId) || activeTargetBoard;
        const boardDetails = getMcuBoardDetails(targetBoardObj);

        // Show dedicated upload confirmation popup for specific board
        setUploadPopupData({
            boardName: boardDetails.name,
            designator: boardDetails.designator,
            port: boardDetails.port,
            boardType: boardType,
            timestamp: new Date().toLocaleTimeString()
        });
        setTimeout(() => {
            setUploadPopupData(null);
        }, 4000);

        setToastMessage(`⚡ Firmware Uploaded to ${boardDetails.name}${boardDetails.designator ? ` (${boardDetails.designator})` : ""}`);
        setTimeout(() => setToastMessage(""), 2600);
    }, [activeTargetBoard, availableMcuBoards, components, isSimulating, updateComponentDirect]);

    const handleStopFirmware = useCallback(() => {
        const boardId = activeTargetBoard?.id || availableMcuBoards[0]?.id;
        if (boardId && mcuSessionsRef.current[boardId]) {
            mcuSessionsRef.current[boardId].stop();
        }
        Object.values(mcuSessionsRef.current || {}).forEach((sess) => {
            try { sess?.stop?.(); } catch (_) {}
        });
        setIsFirmwareExecuting(false);
        setIsSimulating(false);
        setToastMessage("⏹ Simulation & Firmware Stopped");
        setTimeout(() => setToastMessage(""), 2000);
    }, [activeTargetBoard, availableMcuBoards]);

    const selectedComponent = Array.isArray(selectedId)
        ? (selectedId.length === 1 ? components.find(c => c.id === selectedId[0]) : null)
        : components.find(c => c.id === selectedId);

    // Keep draft updated in storage (debounced 400ms) for browser refresh without blocking simulation frames
    useEffect(() => {
        if (isDiscardingRef.current) return;
        const timer = setTimeout(() => {
            if (isDiscardingRef.current) return;
            try {
                const projectData = {
                    ...projectMeta,
                    components,
                    wires,
                    routingMode,
                    firmwareCode: userCode,
                    lastEdited: "Just now",
                    updatedAt: new Date().toISOString()
                };
                sessionStorage.setItem(DRAFT_KEY, JSON.stringify(projectData));
                localStorage.setItem(STORAGE_KEY, JSON.stringify(projectData));
            } catch (e) {
                // ignore
            }
        }, 400);
        return () => clearTimeout(timer);
    }, [components, wires, routingMode, userCode, projectMeta]);

    // Save Project handler
    
    const handleRenameProject = useCallback((newName) => {
        if (!newName || !newName.trim()) return;
        const trimmed = newName.trim();
        setProjectMeta(prev => {
            const updated = { ...prev, name: trimmed, lastEdited: "Just now", updatedAt: new Date().toISOString() };
            try {
                // Always use the correct projects list key and move most recent to front
                const listRaw = localStorage.getItem("twinlab_user_projects") || "[]";
                const savedList = JSON.parse(listRaw);
                const idx = savedList.findIndex(p => p.id === updated.id);
                const baseEntry = idx >= 0 ? { ...savedList[idx], ...updated } : { ...updated };
                const reordered = [baseEntry, ...savedList.filter(p => p.id !== updated.id)];
                localStorage.setItem("twinlab_user_projects", JSON.stringify(reordered));
                localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...updated, components, wires, firmwareCode: userCode }));
                // Notify dashboard to sync immediately
                window.dispatchEvent(new CustomEvent("twinlab:project_saved", { detail: updated }));
            } catch (e) {
                console.error("Rename storage error", e);
            }
            return updated;
        });
        setToastMessage(`Project renamed to "${trimmed}"`);
        setTimeout(() => setToastMessage(""), 2200);
    }, [components, wires, userCode]);

    const handleSaveProject = useCallback(() => {
        const projectData = {
            ...projectMeta,
            components,
            wires,
            viewport,
            routingMode,
            firmwareCode: userCode,
            status: "Saved",
            lastEdited: "Just now",
            updatedAt: new Date().toISOString()
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(projectData));
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(projectData));
        initialProjectSnapshotRef.current = projectData; // Update baseline snapshot to newly saved state

        try {
            const listStr = localStorage.getItem("twinlab_user_projects");
            let list = listStr ? JSON.parse(listStr) : [];
            list = [projectData, ...list.filter(p => p.id !== projectData.id)];
            localStorage.setItem("twinlab_user_projects", JSON.stringify(list));
            window.dispatchEvent(new CustomEvent("twinlab:project_saved", { detail: projectData }));
        } catch (e) {
            console.error("Project sync error:", e);
        }

        setIsUnsaved(false);
        // Persist to cloud storage service
        cloudProjectService.saveProjectToCloud(projectData).catch(console.error);
        const isGuestUser = Boolean(currentUser?.isGuest);
        const saveNotice = !isGuestUser 
            ? `Project "${projectData.name}" synced to Cloud ☁️` 
            : `Project "${projectData.name}" saved locally • Click "Save to Account" to sync to Cloud ☁️`;
        setToastMessage(saveNotice);
        setTimeout(() => setToastMessage(null), 2500);
    }, [components, wires, projectMeta, userCode, viewport, routingMode]);

    const handleSaveToAccountSuccess = useCallback((user) => {
        setIsSaveToAccountOpen(false);
        const projectData = {
            ...projectMeta,
            components,
            wires,
            viewport,
            routingMode,
            firmwareCode: userCode,
            status: "Cloud Synced",
            lastEdited: "Just now",
            updatedAt: new Date().toISOString()
        };
        cloudProjectService.saveProjectToCloud(projectData).catch(console.error);
        setToastMessage(`Project "${projectMeta.name}" saved to your account (${user.email || user.name}) ☁️`);
        setTimeout(() => setToastMessage(null), 3000);
    }, [projectMeta, components, wires, viewport, userCode]);

    // ==========================================
    // UNDO / REDO & CLIPBOARD STATE
    // ==========================================
    const historyRef = useRef({ past: [], future: [] });
    const clipboardRef = useRef(null);
    const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });

    // Record snapshot to history stack before changes
    const recordSnapshot = useCallback((label = "Circuit Change") => {
        historyRef.current.past.push({
            label,
            components: JSON.parse(JSON.stringify(components)),
            wires: JSON.parse(JSON.stringify(wires)),
            selectedId,
            selectedWireId
        });
        if (historyRef.current.past.length > 40) {
            historyRef.current.past.shift();
        }
        historyRef.current.future = [];
        setHistoryCounts({ past: historyRef.current.past.length, future: 0 });
    }, [components, wires, selectedId, selectedWireId]);

    // Undo action (Ctrl+Z)
    const handleUndo = useCallback(() => {
        if (historyRef.current.past.length === 0) {
            setToastMessage("Nothing to undo");
            setTimeout(() => setToastMessage(""), 1600);
            return;
        }
        const prev = historyRef.current.past.pop();
        historyRef.current.future.push({
            label: prev.label || "Circuit Change",
            components: JSON.parse(JSON.stringify(components)),
            wires: JSON.parse(JSON.stringify(wires)),
            selectedId,
            selectedWireId
        });
        setComponents(prev.components);
        setWires(prev.wires);
        setSelectedId(prev.selectedId);
        setSelectedWireId(prev.selectedWireId);
        setIsUnsaved(true);
        setHistoryCounts({ past: historyRef.current.past.length, future: historyRef.current.future.length });
        setToastMessage(`↩ Undo: ${prev.label || "Circuit Change"} (Ctrl+Z)`);
        setTimeout(() => setToastMessage(""), 1600);
    }, [components, wires, selectedId, selectedWireId]);

    // Redo action (Ctrl+Y or Ctrl+Shift+Z)
    const handleRedo = useCallback(() => {
        if (historyRef.current.future.length === 0) {
            setToastMessage("Nothing to redo");
            setTimeout(() => setToastMessage(""), 1600);
            return;
        }
        const next = historyRef.current.future.pop();
        historyRef.current.past.push({
            label: next.label || "Circuit Change",
            components: JSON.parse(JSON.stringify(components)),
            wires: JSON.parse(JSON.stringify(wires)),
            selectedId,
            selectedWireId
        });
        setComponents(next.components);
        setWires(next.wires);
        setSelectedId(next.selectedId);
        setSelectedWireId(next.selectedWireId);
        setIsUnsaved(true);
        setHistoryCounts({ past: historyRef.current.past.length, future: historyRef.current.future.length });
        setToastMessage(`↪ Redo: ${next.label || "Circuit Change"} (Ctrl+Y)`);
        setTimeout(() => setToastMessage(""), 1600);
    }, [components, wires, selectedId, selectedWireId]);

    // Copy action (Ctrl+C)
    const handleCopy = useCallback(() => {
        if (selectedId === "all" || selectedWireId === "all") {
            clipboardRef.current = {
                type: "all",
                data: {
                    components: JSON.parse(JSON.stringify(components)),
                    wires: JSON.parse(JSON.stringify(wires))
                }
            };
            setToastMessage(`📋 Copied All ${components.length} Components & ${wires.length} Wires (Ctrl+C)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (Array.isArray(selectedId) && selectedId.length > 0) {
            const selectedComps = components.filter(c => selectedId.includes(c.id));
            clipboardRef.current = { type: "multiple", data: JSON.parse(JSON.stringify(selectedComps)) };
            setToastMessage(`📋 Copied ${selectedComps.length} Components (Ctrl+C)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (Array.isArray(selectedId) && selectedId.length > 0) {
            recordSnapshot();
            const selectedComps = components.filter(c => selectedId.includes(c.id));
            clipboardRef.current = { type: "multiple", data: JSON.parse(JSON.stringify(selectedComps)) };
            setComponents(prev => prev.filter(c => !selectedId.includes(c.id)));
            setWires(prev => prev.filter(w => !selectedId.includes(w.fromComponentId) && !selectedId.includes(w.toComponentId)));
            setSelectedId(null);
            setIsUnsaved(true);
            setToastMessage(`✂ Cut ${selectedComps.length} Components (Ctrl+X)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (selectedComponent) {
            clipboardRef.current = { type: "component", data: JSON.parse(JSON.stringify(selectedComponent)) };
            copyTextToClipboard(JSON.stringify(selectedComponent, null, 2)).catch(() => {});
            setToastMessage(`📋 Copied Component "${selectedComponent.name || 'Component'}" (Ctrl+C)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (selectedWireId) {
            const wire = wires.find(w => w.id === selectedWireId);
            if (wire) {
                clipboardRef.current = { type: "wire", data: JSON.parse(JSON.stringify(wire)) };
                setToastMessage("📋 Copied Wire (Ctrl+C)");
                setTimeout(() => setToastMessage(""), 1800);
            }
        }
    }, [selectedComponent, selectedWireId, selectedId, components, wires]);

    // Cut action (Ctrl+X)
    const handleCut = useCallback(() => {
        if (selectedId === "all" || selectedWireId === "all") {
            recordSnapshot();
            clipboardRef.current = {
                type: "all",
                data: {
                    components: JSON.parse(JSON.stringify(components)),
                    wires: JSON.parse(JSON.stringify(wires))
                }
            };
            setComponents([]);
            setWires([]);
            setSelectedId(null);
            setSelectedWireId(null);
            setIsUnsaved(true);
            setToastMessage("✂ Cut All (Ctrl+X)");
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (Array.isArray(selectedId) && selectedId.length > 0) {
            recordSnapshot();
            const selectedComps = components.filter(c => selectedId.includes(c.id));
            clipboardRef.current = { type: "multiple", data: JSON.parse(JSON.stringify(selectedComps)) };
            setComponents(prev => prev.filter(c => !selectedId.includes(c.id)));
            setWires(prev => prev.filter(w => !selectedId.includes(w.fromComponentId) && !selectedId.includes(w.toComponentId)));
            setSelectedId(null);
            setIsUnsaved(true);
            setToastMessage(`✂ Cut ${selectedComps.length} Components (Ctrl+X)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (selectedComponent) {
            recordSnapshot();
            clipboardRef.current = { type: "component", data: JSON.parse(JSON.stringify(selectedComponent)) };
            const compId = selectedId;
            setComponents(prev => prev.filter(c => c.id !== compId));
            setSelectedId(null);
            setIsUnsaved(true);
            setToastMessage(`✂ Cut "${selectedComponent.name || 'Component'}" (Ctrl+X)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (selectedWireId) {
            const wire = wires.find(w => w.id === selectedWireId);
            if (wire) {
                recordSnapshot();
                clipboardRef.current = { type: "wire", data: JSON.parse(JSON.stringify(wire)) };
                const wireId = selectedWireId;
                setWires(prev => prev.filter(w => w.id !== wireId));
                setSelectedWireId(null);
                setIsUnsaved(true);
                setToastMessage("✂ Cut Wire (Ctrl+X)");
                setTimeout(() => setToastMessage(""), 1800);
            }
        }
    }, [selectedComponent, selectedWireId, selectedId, components, wires, recordSnapshot]);

    const getNextUniqueIndexedName = useCallback((label, takenNames) => {
        const base = String(label || "Part").trim();
        const m = base.match(/^(.*?)(\d+)$/);
        const prefix = m ? m[1] : `${base} `;
        let num = m ? Number(m[2]) + 1 : 2;
        let candidate = `${prefix}${num}`;
        while (takenNames.has(candidate)) {
            num += 1;
            candidate = `${prefix}${num}`;
        }
        takenNames.add(candidate);
        return candidate;
    }, []);

    // Paste action (Ctrl+V)
    const handlePaste = useCallback(() => {
        if (!clipboardRef.current) {
            setToastMessage("Clipboard is empty");
            setTimeout(() => setToastMessage(""), 1600);
            return;
        }
        recordSnapshot();
        const offset = 32;
        const takenNames = new Set(components.flatMap(c => [c.name, c.designator].filter(Boolean)));
        if (clipboardRef.current.type === "all") {
            const data = clipboardRef.current.data;
            const pastedComps = (data.components || []).map(c => ({
                ...c,
                id: `${c.type}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                name: getNextUniqueIndexedName(c.name, takenNames),
                designator: c.designator ? getNextUniqueIndexedName(c.designator, takenNames) : undefined,
                x: (c.x || 100) + offset,
                y: (c.y || 100) + offset
            }));
            const pastedWires = (data.wires || []).map(w => ({
                ...w,
                id: `wire-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                points: w.points ? w.points.map(p => ({ x: p.x + offset, y: p.y + offset })) : []
            }));
            setComponents(prev => [...prev, ...pastedComps]);
            setWires(prev => [...prev, ...pastedWires]);
            setSelectedId("all");
            setSelectedWireId("all");
            setIsUnsaved(true);
            setToastMessage("📋 Pasted All (Ctrl+V)");
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (clipboardRef.current.type === "multiple" && Array.isArray(clipboardRef.current.data)) {
            const data = clipboardRef.current.data;
            const now = Date.now();
            const pastedComps = data.map((c, idx) => ({
                ...c,
                id: `${c.type}-${now}-${idx}`,
                name: getNextUniqueIndexedName(c.name, takenNames),
                designator: c.designator ? getNextUniqueIndexedName(c.designator, takenNames) : undefined,
                x: (c.x || 100) + offset,
                y: (c.y || 100) + offset
            }));
            setComponents(prev => [...prev, ...pastedComps]);
            setSelectedId(pastedComps.map(c => c.id));
            setIsUnsaved(true);
            setToastMessage(`📋 Pasted ${pastedComps.length} Components (Ctrl+V)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (clipboardRef.current.type === "component") {
            const original = clipboardRef.current.data;
            const newId = `${original.type}-${Date.now()}`;
            const newComp = {
                ...original,
                id: newId,
                name: getNextUniqueIndexedName(original.name, takenNames),
                designator: original.designator ? getNextUniqueIndexedName(original.designator, takenNames) : undefined,
                x: (original.x || 320) + offset,
                y: (original.y || 112) + offset
            };
            setComponents(prev => [...prev, newComp]);
            setSelectedId(newId);
            setIsUnsaved(true);
            setToastMessage(`📋 Pasted "${newComp.name}" (Ctrl+V)`);
            setTimeout(() => setToastMessage(""), 1800);
        } else if (clipboardRef.current.type === "wire") {
            const original = clipboardRef.current.data;
            const newId = `wire-${Date.now()}`;
            const newWire = {
                ...original,
                id: newId,
                points: original.points.map(p => ({ x: p.x + 16, y: p.y + 16 }))
            };
            setWires(prev => [...prev, newWire]);
            setSelectedWireId(newId);
            setIsUnsaved(true);
            setToastMessage("📋 Pasted Wire (Ctrl+V)");
            setTimeout(() => setToastMessage(""), 1800);
        }
    }, [recordSnapshot, components, getNextUniqueIndexedName]);

    // Duplicate action (Ctrl+D)
    const handleDuplicate = useCallback(() => {
        const takenNames = new Set(components.flatMap(c => [c.name, c.designator].filter(Boolean)));
        if (Array.isArray(selectedId) && selectedId.length > 0) {
            recordSnapshot();
            const offset = 32;
            const now = Date.now();
            const selectedComps = components.filter(c => selectedId.includes(c.id));
            const newComps = selectedComps.map((c, idx) => ({
                ...c,
                id: `${c.type}-${now}-${idx}`,
                name: getNextUniqueIndexedName(c.name, takenNames),
                designator: c.designator ? getNextUniqueIndexedName(c.designator, takenNames) : undefined,
                x: (c.x || 320) + offset,
                y: (c.y || 112) + offset
            }));
            setComponents(prev => [...prev, ...newComps]);
            setSelectedId(newComps.map(c => c.id));
            setIsUnsaved(true);
            setToastMessage(`Duplicated ${newComps.length} Components (Ctrl+D)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (selectedComponent) {
            recordSnapshot();
            const offset = 32;
            const newId = `${selectedComponent.type}-${Date.now()}`;
            const cloned = {
                ...selectedComponent,
                id: newId,
                name: getNextUniqueIndexedName(selectedComponent.name, takenNames),
                designator: selectedComponent.designator ? getNextUniqueIndexedName(selectedComponent.designator, takenNames) : undefined,
                x: (selectedComponent.x || 320) + offset,
                y: (selectedComponent.y || 112) + offset
            };
            setComponents(prev => [...prev, cloned]);
            setSelectedId(newId);
            setIsUnsaved(true);
            setToastMessage(`Duplicate: "${cloned.name}" (Ctrl+D)`);
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (selectedWireId) {
            const wire = wires.find(w => w.id === selectedWireId);
            if (wire) {
                recordSnapshot();
                const newId = `wire-${Date.now()}`;
                const cloned = {
                    ...wire,
                    id: newId,
                    points: wire.points.map(p => ({ x: p.x + 16, y: p.y + 16 }))
                };
                setWires(prev => [...prev, cloned]);
                setSelectedWireId(newId);
                setIsUnsaved(true);
                setToastMessage("Duplicate Wire (Ctrl+D)");
                setTimeout(() => setToastMessage(""), 1800);
            }
        }
    }, [selectedComponent, selectedWireId, wires, recordSnapshot]);

    // Global Keybindings: Undo, Redo, Save, Copy, Cut, Paste, Duplicate, Delete, Rotate
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Ignore if active element is an input, textarea, select, code editor or contentEditable
            const isInput =
                e.target.tagName === "INPUT" ||
                e.target.tagName === "TEXTAREA" ||
                e.target.tagName === "SELECT" ||
                e.target.isContentEditable ||
                Boolean(e.target.closest?.("[contenteditable='true'], .monaco-editor, .cm-editor"));
            if (isInput) return;

            const isCtrl = e.ctrlKey || e.metaKey;

            // Check if user has active text selection (e.g. in serial monitor, console, or editor)
            const activeSelection = typeof window !== "undefined" && window.getSelection ? window.getSelection().toString() : "";
            const isInsideTerminalOrEditor = Boolean(
                e.target.closest && (
                    e.target.closest(".code-editor-modal") ||
                    e.target.closest(".code-editor-dock") ||
                    e.target.closest(".code-editor-body") ||
                    e.target.closest(".inbuilt-serial-output") ||
                    e.target.closest(".code-inbuilt-serial-pane") ||
                    e.target.closest(".bottom-console") ||
                    e.target.closest(".console-body") ||
                    e.target.closest(".code-textarea") ||
                    e.target.closest(".split-code-preview")
                )
            );

            // Handle Copy: Ctrl+C / Cmd+C
            if (isCtrl && (e.key === "c" || e.key === "C")) {
                if (activeSelection && activeSelection.length > 0) {
                    // User highlighted text in serial monitor/console/editor - copy THAT text to clipboard!
                    copyTextToClipboard(activeSelection).then((ok) => {
                        if (ok) {
                            setToastMessage("📋 Copied text to clipboard");
                            setTimeout(() => setToastMessage(""), 1400);
                        }
                    });
                    return; // Let native browser copy work and DO NOT hijack with canvas components!
                }
                if (isInsideTerminalOrEditor) {
                    // Inside serial monitor or code editor with no text selected: do not copy canvas components
                    return;
                }
                e.preventDefault();
                handleCopy();
                return;
            }

            // Do not hijack Select All, Cut, or Paste if inside terminal or code editor
            if (isInsideTerminalOrEditor && (e.key === "a" || e.key === "A" || e.key === "x" || e.key === "X" || e.key === "v" || e.key === "V")) {
                return;
            }

            // 1. SAVE: Ctrl+S / Cmd+S
            if (isCtrl && (e.key === "s" || e.key === "S")) {
                e.preventDefault();
                handleSaveProject();
                return;
            }

            // SEARCH: Ctrl+F / Cmd+F
            if (isCtrl && (e.key === "f" || e.key === "F")) {
                e.preventDefault();
                setIsSearchOpen(true);
                return;
            }

            // SELECT ALL: Ctrl+A / Cmd+A
            if (isCtrl && (e.key === "a" || e.key === "A")) {
                e.preventDefault();
                setSelectedId("all");
                setSelectedWireId("all");
                setToastMessage(`✓ Selected All (${components.length} components, ${wires.length} wires)`);
                setTimeout(() => setToastMessage(""), 1600);
                return;
            }

            // 2. UNDO: Ctrl+Z / Cmd+Z (without Shift)
            if (isCtrl && !e.shiftKey && (e.key === "z" || e.key === "Z")) {
                e.preventDefault();
                handleUndo();
                return;
            }

            // 3. REDO: Ctrl+Y or Ctrl+Shift+Z / Cmd+Shift+Z
            if ((isCtrl && (e.key === "y" || e.key === "Y")) || (isCtrl && e.shiftKey && (e.key === "z" || e.key === "Z"))) {
                e.preventDefault();
                handleRedo();
                return;
            }

            // 5. CUT: Ctrl+X / Cmd+X
            if (isCtrl && (e.key === "x" || e.key === "X")) {
                e.preventDefault();
                handleCut();
                return;
            }

            // 6. PASTE: Ctrl+V / Cmd+V
            if (isCtrl && (e.key === "v" || e.key === "V")) {
                e.preventDefault();
                handlePaste();
                return;
            }

            // 7. LAUNCH / TOGGLE CODE EDITOR: Ctrl+D / Cmd+D
            if (isCtrl && (e.key === "d" || e.key === "D") && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                setIsCodeEditorOpen(prev => !prev);
                setToastMessage(isCodeEditorOpen ? "Firmware Editor Closed (Ctrl+D)" : "⚡ Firmware Studio Opened (Ctrl+D)");
                setTimeout(() => setToastMessage(""), 1600);
                return;
            }

            // DUPLICATE COMPONENT: Alt+D or Ctrl+Shift+D
            if ((e.altKey && (e.key === "d" || e.key === "D")) || (isCtrl && e.shiftKey && (e.key === "d" || e.key === "D"))) {
                e.preventDefault();
                handleDuplicate();
                return;
            }

            // LAUNCH / FOCUS WORKSPACE: Ctrl+L / Cmd+L
            if (isCtrl && (e.key === "l" || e.key === "L")) {
                e.preventDefault();
                setToastMessage("⚡ Workspace Active (Ctrl+L)");
                setTimeout(() => setToastMessage(""), 1500);
                return;
            }

            // TOGGLE SERIAL MONITOR: Ctrl+M / Cmd+M
            if (isCtrl && (e.key === "m" || e.key === "M")) {
                e.preventDefault();
                setIsSerialOpen(prev => !prev);
                return;
            }

            // KEYBOARD SHORTCUTS CHEAT SHEET: ?
            if (e.key === "?" && !isCtrl && !e.altKey) {
                e.preventDefault();
                setIsShortcutsOpen(prev => !prev);
                return;
            }

            if (e.key === "Escape" && isShortcutsOpen) {
                e.preventDefault();
                setIsShortcutsOpen(false);
                return;
            }

            // 8. DELETE: Delete or Backspace
            if (e.key === "Delete" || e.key === "Backspace") {
                if (selectedId === "all" || selectedWireId === "all") {
                    e.preventDefault();
                    recordSnapshot();
                    setComponents([]);
                    setWires([]);
                    setSelectedId(null);
                    setSelectedWireId(null);
                    setIsUnsaved(true);
                    setToastMessage("Deleted All (Del)");
                    setTimeout(() => setToastMessage(""), 1600);
                    return;
                }
                if (selectedWireId) {
                    e.preventDefault();
                    recordSnapshot();
                    setWires(prev => prev.filter(w => w.id !== selectedWireId));
                    setSelectedWireId(null);
                    setIsUnsaved(true);
                    setToastMessage("Deleted Wire (Del)");
                    setTimeout(() => setToastMessage(""), 1600);
                    return;
                }
                if (selectedId) {
                    e.preventDefault();
                    if (Array.isArray(selectedId)) {
                        recordSnapshot();
                        setComponents(prev => prev.filter(c => !selectedId.includes(c.id)));
                        setWires(prev => prev.filter(w => !selectedId.includes(w.fromComponentId) && !selectedId.includes(w.toComponentId)));
                        setSelectedId(null);
                        setIsUnsaved(true);
                        setToastMessage(`Deleted ${selectedId.length} Components (Del)`);
                        setTimeout(() => setToastMessage(""), 1600);
                    } else {
                        const targetComp = components.find(c => c.id === selectedId);
                        const isBoard = targetComp && /^(arduino|esp|rpi|stm32|teensy)/i.test(targetComp.type || "");
                        if (isBoard) {
                            handleDeleteComponent(selectedId);
                        } else {
                            recordSnapshot();
                            setComponents(prev => prev.filter(c => c.id !== selectedId));
                            setSelectedId(null);
                            setIsUnsaved(true);
                            setToastMessage("Deleted Component (Del)");
                            setTimeout(() => setToastMessage(""), 1600);
                        }
                    }
                    return;
                }
            }

            // 9. ROTATE: 'R' or 'r'
            if (!isCtrl && (e.key === "r" || e.key === "R")) {
                if (selectedId && selectedComponent) {
                    e.preventDefault();
                    handleRotateSelected(selectedId);
                    return;
                }
            }

            // 10. DESELECT & EXIT FOCUS MODE: Escape
            if (e.key === "Escape") {
                if (isFocusMode) {
                    setIsFocusMode(false);
                }
                if (selectedId || selectedWireId) {
                    setSelectedId(null);
                    setSelectedWireId(null);
                }
            }

            // 11. WIRE COLOR SHORTCUTS: '1' through '9'
            const wireKeyMap = {
                "1": { name: "Green", color: "#10b981" },
                "2": { name: "Red", color: "#ef4444" },
                "3": { name: "Black", color: "#1e293b" },
                "4": { name: "Blue", color: "#3b82f6" },
                "5": { name: "Yellow", color: "#eab308" },
                "6": { name: "Orange", color: "#f97316" },
                "7": { name: "White", color: "#f8fafc" },
                "8": { name: "Purple", color: "#8b5cf6" },
                "9": { name: "Brown", color: "#78350f" }
            };

            if (!isCtrl && wireKeyMap[e.key]) {
                const chosen = wireKeyMap[e.key];
                setWireColor(chosen.color);
                if (selectedWireId) {
                    recordSnapshot();
                    setWires(prev => prev.map(w => w.id === selectedWireId ? { ...w, color: chosen.color } : w));
                    setIsUnsaved(true);
                    setToastMessage(`Wire recolored: ${chosen.name} (Key ${e.key})`);
                } else {
                    setToastMessage(`Wire color: ${chosen.name} (Key ${e.key})`);
                }
                setTimeout(() => setToastMessage(""), 1400);
            }
            // 12. CANVAS ZOOM SHORTCUTS: '+', '=', '-', '0' (when no input field is focused)
            if (!isCtrl && !e.altKey && (e.key === "+" || e.key === "=")) {
                e.preventDefault();
                if (!isZoomLocked) {
                    setViewport(prev => ({
                        ...prev,
                        zoom: Math.min(3, +(prev.zoom + 0.15).toFixed(2))
                    }));
                }
                return;
            }
            if (!isCtrl && !e.altKey && (e.key === "-" || e.key === "_")) {
                e.preventDefault();
                if (!isZoomLocked) {
                    setViewport(prev => ({
                        ...prev,
                        zoom: Math.max(0.25, +(prev.zoom - 0.15).toFixed(2))
                    }));
                }
                return;
            }
            if (!isCtrl && !e.altKey && e.key === "0") {
                e.preventDefault();
                if (!isZoomLocked) {
                    setViewport(prev => ({ ...prev, zoom: 1 }));
                }
                return;
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        handleSaveProject, 
        handleUndo, 
        handleRedo, 
        handleCopy, 
        handleCut, 
        handlePaste, 
        handleDuplicate, 
        selectedId, 
        selectedWireId, 
        selectedComponent, 
        isFocusMode,
        isZoomLocked,
        recordSnapshot
    ]);

    // Browser back button / popstate handling: Shows in-app popup modal instead of native alert
    useEffect(() => {
        const handlePopState = () => {
            if (isUnsaved) {
                window.history.pushState(null, "", window.location.href);
                setShowExitModal(true);
            }
        };

        window.history.pushState(null, "", window.location.href);
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, [isUnsaved]);

    // Mutually exclusive selection and mode handlers to prevent UI collisions
    const handleSelectComponent = useCallback((id, e) => {
        const isMulti = e && (e.ctrlKey || e.metaKey);
        if (isMulti) {
            if (!id) return;
            setSelectedId(prev => {
                let current = [];
                if (Array.isArray(prev)) {
                    current = [...prev];
                } else if (prev && prev !== "all") {
                    current = [prev];
                }
                let next;
                if (current.includes(id)) {
                    next = current.filter(item => item !== id);
                } else {
                    next = [...current, id];
                }
                return next.length === 1 ? next[0] : (next.length === 0 ? null : next);
            });
            setSelectedWireId(null);
            setIsWireMode(false);
            setToastMessage("💡 You can select multiple components using Ctrl + Click");
            setTimeout(() => setToastMessage(""), 2800);
            return;
        }

        setSelectedId(id);
        if (id) {
            setSelectedWireId(null);
            setIsWireMode(false);
            const comp = componentsRef.current?.find(c => c.id === id);
            if (comp && isMcuType(comp.type)) {
                setTargetMcuId(id);
            }
        }
    }, []);

    const handleSelectWire = useCallback((id) => {
        setSelectedWireId(id);
        if (id) {
            setSelectedId(null);
        }
    }, []);

    const handleToggleWireMode = useCallback((val) => {
        setIsWireMode((prev) => {
            const nextVal = typeof val === "boolean" ? val : !prev;
            if (nextVal) {
                setSelectedId(null);
                setSelectedWireId(null);
            }
            return nextVal;
        });
    }, []);

    // Component modification handlers
    const handleAddComponent = (newComp) => {
        setIsWireMode(false);
        setSelectedWireId(null);

        const isStarter = Boolean(
            newComp.isStarter ||
            newComp.category === "starters" ||
            newComp.type?.startsWith("starter-") ||
            newComp.id?.startsWith("starter-")
        );

        if (isStarter) {
            // If explicit coordinates were passed (e.g. from Drag & Drop directly onto canvas):
            if (newComp.x != null && newComp.y != null) {
                recordSnapshot();
                const starter = getStarterCircuit(newComp.type, newComp.x, newComp.y);
                if (starter) {
                    setComponents(prev => [...prev, ...starter.components]);
                    setWires(prev => [...prev, ...starter.wires]);
                    setSelectedId(starter.selectedId);
                    setIsUnsaved(true);
                    soundManager?.play?.("snap");
                    setToastMessage(`⚡ ${starter.toast || "Imported Starter Circuit"}`);
                    setTimeout(() => setToastMessage(""), 2200);
                    return;
                }
            }

            // Interactive cursor-following placement mode for starter kits:
            // Clicking on starter kit shows a miniature preview that follows the cursor
            setPlacingComponent({
                ...newComp,
                isStarter: true,
                starterType: newComp.type,
                name: newComp.name || "Starter Kit"
            });
            setToastMessage(`Positioning ${newComp.name}: Move cursor and click canvas to place • [Esc] Cancel`);
            setTimeout(() => setToastMessage(""), 3500);
            return;
        }

        // Automatic reference designator (R1, R2, LED1, C1, BAT1, etc.)
        const designator = newComp.designator || getNextComponentDesignator(newComp.type, components);
        const name = newComp.name || formatComponentName(newComp.type, designator, newComp);

        const currentComps = componentsRef.current || components;
        const needsFreshId =
            !newComp.id ||
            Boolean(newComp.category || newComp.tag) ||
            newComp.id === newComp.type ||
            currentComps.some(c => c.id === newComp.id);
        const uniqueInstanceId = needsFreshId
            ? `${newComp.type}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
            : newComp.id;

        const compPrepared = {
            id: uniqueInstanceId,
            type: newComp.type,
            designator,
            name,
            color: newComp.color,
            resistance: newComp.resistance != null ? newComp.resistance : (newComp.type === "resistor" ? 220 : undefined),
            capacitance: newComp.capacitance,
            voltage: newComp.voltage != null ? newComp.voltage : (newComp.type === "battery-9v" ? 9 : (newComp.type === "battery-coin" ? 3 : undefined)),
            rotation: 0,
            mountedBoardId: newComp.mountedBoardId || null
        };

        // If explicit coordinates were passed (e.g. from Drag & Drop directly onto canvas):
        if (newComp.x != null && newComp.y != null) {
            recordSnapshot();
            const placed = { ...compPrepared, x: newComp.x, y: newComp.y };
            setComponents(prev => [...prev, placed]);
            setSelectedId(placed.id);
            setIsUnsaved(true);
            if (collaborationService.roomId) {
                collaborationService.broadcastMutation("ADD_COMPONENT", placed);
            }
            return;
        }

        // Interactive cursor-following placement mode for all components:
        setPlacingComponent(compPrepared);
        setToastMessage(`Positioning ${designator}: Move cursor and click to place • [R] Rotate • [Esc] Cancel`);
        setTimeout(() => setToastMessage(""), 3500);
    };

    const handleOpenMultimeter = useCallback(() => {
        const dmm = components.find(c => c.type === "multimeter");
        if (dmm) {
            handleSelectComponent(dmm.id);
        } else {
            handleAddComponent({ type: "multimeter", x: 260, y: 320 });
        }
    }, [components, handleSelectComponent]);

    const handleCommitPlacingComponent = (placedComp) => {
        if (placedComp.isStarter) {
            recordSnapshot();
            const clickX = placedComp.x != null ? placedComp.x : 480;
            const clickY = placedComp.y != null ? placedComp.y : 260;
            const starter = getStarterCircuit(placedComp.starterType || placedComp.type, clickX, clickY);
            if (starter) {
                setComponents(prev => [...prev, ...starter.components]);
                setWires(prev => [...prev, ...starter.wires]);
                setSelectedId(starter.selectedId);
                setPlacingComponent(null);
                setIsUnsaved(true);
                soundManager?.play?.("snap");
                setToastMessage(`⚡ ${starter.toast || "Imported Starter Circuit"}`);
                setTimeout(() => setToastMessage(""), 2200);
                return;
            }
        }

        recordSnapshot();
        const currentComps = componentsRef.current || components;
        const safePlacedComp = currentComps.some(c => c.id === placedComp.id)
            ? { ...placedComp, id: `${placedComp.type}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}` }
            : placedComp;
        setComponents(prev => [...prev, safePlacedComp]);
        setSelectedId(safePlacedComp.id);
        if (collaborationService.roomId) {
            collaborationService.broadcastMutation("ADD_COMPONENT", safePlacedComp);
        }
        if (isMcuType(placedComp.type)) {
            setTargetMcuId(placedComp.id);
        }
        setPlacingComponent(null);
        setIsUnsaved(true);
        setToastMessage(`Placed ${placedComp.designator || placedComp.name}`);
        setTimeout(() => setToastMessage(""), 2000);
    };

    const handleCancelPlacingComponent = () => {
        setPlacingComponent(null);
    };

    const handleUpdateComponent = (id, updates, record = false) => {
        if (record) recordSnapshot();
        if (updates.rotation !== undefined) {
            const currentComps = componentsRef.current || components;
            const comp = currentComps.find(c => c.id === id);
            if (comp && comp.rotation !== updates.rotation) {
                const currentWires = wiresRef.current || wires;
                const { updatedWires, updatedComps } = calculateRotatedWiresAndComponents(
                    comp,
                    updates.rotation,
                    currentWires,
                    currentComps
                );
                const finalComps = updatedComps.map(c => c.id === id ? { ...c, ...updates } : c);
                setWires(updatedWires);
                wiresRef.current = updatedWires;
                setComponents(finalComps);
                componentsRef.current = finalComps;
                setIsUnsaved(true);
                if (collaborationService.roomId) {
                    collaborationService.broadcastMutation("SYNC_STATE", {
                        components: finalComps,
                        wires: updatedWires,
                        force: true
                    });
                }
                return;
            }
        }
        updateComponentDirect(id, updates);
        if (collaborationService.roomId) {
            const now = Date.now();
            const map = updateCompBroadcastRef.current;
            const entry = map[id] || { lastSent: 0, timer: null, pending: {} };
            entry.pending = { ...entry.pending, ...updates };
            map[id] = entry;

            const flush = () => {
                if (entry.timer) {
                    clearTimeout(entry.timer);
                    entry.timer = null;
                }
                const payload = entry.pending;
                entry.pending = {};
                entry.lastSent = Date.now();
                if (collaborationService.roomId && Object.keys(payload).length > 0) {
                    collaborationService.broadcastMutation("UPDATE_COMPONENT", { id, updates: payload });
                }
            };

            if (now - entry.lastSent >= 32) {
                flush();
            } else if (!entry.timer) {
                entry.timer = setTimeout(flush, 32 - (now - entry.lastSent));
            }
        }
    };

    const executeDeleteComponent = (id, record = true) => {
        if (!id) return;
        if (record) recordSnapshot();
        if (collaborationService.roomId) {
            collaborationService.broadcastMutation("DELETE_COMPONENT", { id });
        }
        if (id === "all") {
            setComponents([]);
            setWires([]);
            setSelectedId(null);
            setSelectedWireId(null);
            setIsUnsaved(true);
            setToastMessage("🗑 Deleted All Components & Wires");
            setTimeout(() => setToastMessage(""), 1800);
            return;
        }
        if (Array.isArray(id)) {
            setComponents(prev => prev.filter(c => !id.includes(c.id)));
            setWires(prev => prev.filter(w => !id.includes(w.fromComponentId) && !id.includes(w.toComponentId)));
            setSelectedId(null);
            setIsUnsaved(true);
            setToastMessage(`🗑 Deleted ${id.length} Components`);
            setTimeout(() => setToastMessage(""), 1600);
            return;
        }
        setComponents(prev => prev.filter(c => c.id !== id));
        setWires(prev => prev.filter(w =>
            w.fromComponentId !== id &&
            w.toComponentId !== id &&
            w.from?.componentId !== id &&
            w.to?.componentId !== id
        ));
        if (selectedId === id || (Array.isArray(selectedId) && selectedId.includes(id))) setSelectedId(null);
        setIsUnsaved(true);
        setToastMessage("🗑 Deleted Component");
        setTimeout(() => setToastMessage(""), 1500);
    };

    const handleDeleteComponent = (id, record = true) => {
        if (!id) return;
        if (id === "all") {
            if (components.length === 0 && wires.length === 0) return;
            setPendingDeleteTarget({
                id: "all",
                record,
                title: "Delete All Components & Wires?",
                message: `This will remove all ${components.length} component(s) and ${wires.length} wire(s) from the canvas.`,
                confirmLabel: "Delete All"
            });
            return;
        }
        if (Array.isArray(id) && id.length > 1) {
            setPendingDeleteTarget({
                id,
                record,
                title: `Delete ${id.length} Selected Components?`,
                message: `Are you sure you want to delete these ${id.length} selected components and their connected wires?`,
                confirmLabel: `Delete ${id.length} Items`
            });
            return;
        }
        executeDeleteComponent(id, record);
    };

    const handleRotateSelected = (targetId) => {
        const id = (typeof targetId === "string" || Array.isArray(targetId)) ? targetId : selectedId;
        if (!id) return;

        recordSnapshot();
        const currentWires = wiresRef.current || wires;
        const currentComps = componentsRef.current || components;

        const idsToRotate = id === "all"
            ? currentComps.map(c => c.id)
            : (Array.isArray(id) ? id : [id]);
        let runningWires = currentWires;
        let runningComps = currentComps;

        idsToRotate.forEach(singleId => {
            const comp = runningComps.find(c => c.id === singleId);
            if (comp) {
                const newRot = ((comp.rotation || 0) + 90) % 360;
                const result = calculateRotatedWiresAndComponents(
                    comp, 
                    newRot, 
                    runningWires, 
                    runningComps
                );
                runningWires = result.updatedWires;
                runningComps = result.updatedComps;
            }
        });

        setWires(runningWires);
        wiresRef.current = runningWires;
        setComponents(runningComps);
        componentsRef.current = runningComps;
        setIsUnsaved(true);
        setToastMessage("Rotated 90° (R)");
        setTimeout(() => setToastMessage(""), 1400);
    };

    // Wire handlers
    const handleAddWire = (wire) => {
        const wireWithMode = wire?.routingMode ? wire : { ...wire, routingMode };
        recordSnapshot();
        setWires(prev => [...prev, wireWithMode]);
        setIsUnsaved(true);
        if (collaborationService.roomId) {
            collaborationService.broadcastMutation("ADD_WIRE", wireWithMode);
        }
    };

    const handleDeleteWire = (id, record = true) => {
        const targetId = id || selectedWireId;
        if (!targetId) return;
        if (record) recordSnapshot();
        setWires(prev => prev.filter(w => w.id !== targetId));
        if (collaborationService.roomId) {
            collaborationService.broadcastMutation("DELETE_WIRE", { id: targetId });
        }
        if (selectedWireId === targetId) setSelectedWireId(null);
        setIsUnsaved(true);
        setToastMessage("🗑 Deleted Wire (Del)");
        setTimeout(() => setToastMessage(""), 1600);
    };

    // Batch update wires when breadboard or component is dragged (extends connected wires)
    const batchWiresCollabTimerRef = useRef(null);
    const handleBatchUpdateWires = useCallback((attachedPoints, deltaX, deltaY) => {
        setWires(prevWires => {
            const pointMap = new Map();
            attachedPoints.forEach(ap => {
                const key = `${ap.wireId}-${ap.ptIndex}`;
                pointMap.set(key, { initialX: ap.initialX, initialY: ap.initialY });
            });

            const nextWires = (prevWires || []).map(w => {
                if (!w || !Array.isArray(w.points)) return w;
                const newPoints = w.points.map((pt, idx) => {
                    const key = `${w.id}-${idx}`;
                    if (pointMap.has(key)) {
                        const init = pointMap.get(key);
                        return { x: init.initialX + deltaX, y: init.initialY + deltaY };
                    }
                    return pt;
                });
                return { ...w, points: newPoints };
            });

            if (collaborationService.roomId) {
                if (batchWiresCollabTimerRef.current) clearTimeout(batchWiresCollabTimerRef.current);
                batchWiresCollabTimerRef.current = setTimeout(() => {
                    collaborationService.broadcastMutation("BATCH_WIRES", { wires: nextWires });
                }, 45);
            }

            return nextWires;
        });
        setIsUnsaved(true);
    }, []);

    // Double tap move all components and wires
    const moveAllCollabTimerRef = useRef(null);
    const handleUpdateAllComponentsAndWires = useCallback((newComps, newWires) => {
        setComponents(newComps);
        setWires(newWires);
        setIsUnsaved(true);
        if (collaborationService.roomId) {
            if (moveAllCollabTimerRef.current) clearTimeout(moveAllCollabTimerRef.current);
            moveAllCollabTimerRef.current = setTimeout(() => {
                collaborationService.broadcastMutation("SYNC_STATE", {
                    components: newComps,
                    wires: newWires,
                    force: true
                });
            }, 45);
        }
    }, []);

    // Zoom & Viewport Actions
    const handleZoomIn = () => {
        if (isZoomLocked) return;
        setViewport(prev => ({
            ...prev,
            zoom: Math.min(3, +(prev.zoom + 0.15).toFixed(2))
        }));
    };

    const handleZoomOut = () => {
        if (isZoomLocked) return;
        setViewport(prev => ({
            ...prev,
            zoom: Math.max(0.25, +(prev.zoom - 0.15).toFixed(2))
        }));
    };

    const handleResetZoom = () => {
        setViewport(prev => ({ ...prev, zoom: 1 }));
    };

    const handleResetView = () => {
        setViewport(calculateSymmetricalCenter(components, wires));
    };

    const handlePanTo = ({ x, y }) => {
        setViewport(prev => ({ ...prev, pan: { x, y } }));
    };

    // Discard & Exit handler: completely reverts any uncommitted changes back to last saved snapshot
    const handleDiscardAndExit = useCallback(() => {
        isDiscardingRef.current = true;
        setShowExitModal(false);
        setIsUnsaved(false);

        try {
            sessionStorage.removeItem(DRAFT_KEY);

            const initialSnap = initialProjectSnapshotRef.current;
            if (initialSnap) {
                // 1. Revert active project in localStorage
                localStorage.setItem(STORAGE_KEY, JSON.stringify(initialSnap));

                // 2. Revert in twinlab_user_projects list
                const listStr = localStorage.getItem("twinlab_user_projects");
                if (listStr && initialSnap.id) {
                    let list = JSON.parse(listStr);
                    const idx = list.findIndex(p => p.id === initialSnap.id);
                    if (idx >= 0) {
                        list[idx] = initialSnap;
                        localStorage.setItem("twinlab_user_projects", JSON.stringify(list));
                    }
                }

                // 3. Revert in twinlab_projects list (if present)
                const oldListStr = localStorage.getItem("twinlab_projects");
                if (oldListStr && initialSnap.id) {
                    let oldList = JSON.parse(oldListStr);
                    const idx = oldList.findIndex(p => p.id === initialSnap.id);
                    if (idx >= 0) {
                        oldList[idx] = initialSnap;
                        localStorage.setItem("twinlab_projects", JSON.stringify(oldList));
                    }
                }

                // 4. Revert code if snapshot had code
                if (initialSnap.firmwareCode != null) {
                    localStorage.setItem("twinlab_active_code", initialSnap.firmwareCode);
                    localStorage.setItem("twinlab_user_code", initialSnap.firmwareCode);
                }
            } else {
                sessionStorage.removeItem(DRAFT_KEY);
            }
        } catch (e) {
            console.error("Discard revert error:", e);
        }

        onBackToHome && onBackToHome();
    }, [onBackToHome]);

    // Exit flow
    const handleBackClick = () => {
        try {
            if (userCode) {
                localStorage.setItem("twinlab_active_code", userCode);
                localStorage.setItem("twinlab_user_code", userCode);
            }
        } catch (_) {}
        if (isUnsaved) {
            setShowExitModal(true);
        } else {
            onBackToHome && onBackToHome();
        }
    };

    // Check for incoming shared circuit via URL hash (#share=<id> or #share=snap:<base64>)
    useEffect(() => {
        const checkShareParam = async () => {
            const hash = window.location.hash || "";
            let shareKey = null;

            if (hash.startsWith("#share=")) {
                shareKey = hash.slice(7);
            } else if (hash.startsWith("#/share=")) {
                shareKey = hash.slice(8);
            } else {
                const params = new URLSearchParams(window.location.search);
                if (params.get("share")) {
                    shareKey = params.get("share");
                }
            }

            if (!shareKey) return;

            try {
                let sharedProj = null;
                if (shareKey.startsWith("snap:")) {
                    const rawBase64 = shareKey.slice(5);
                    sharedProj = cloudProjectService.decodeProjectSharePayload(rawBase64);
                } else {
                    sharedProj = await cloudProjectService.getProjectById(shareKey);
                }

                if (sharedProj) {
                    if (sharedProj.components && Array.isArray(sharedProj.components)) {
                        setComponents(sharedProj.components);
                    }
                    if (sharedProj.wires && Array.isArray(sharedProj.wires)) {
                        setWires(sharedProj.wires);
                    }
                    if (sharedProj.firmwareCode) {
                        setUserCode(sharedProj.firmwareCode);
                    }
                    setProjectMeta({
                        id: sharedProj.id || `shared-${Date.now().toString(36)}`,
                        name: sharedProj.name || "Shared Circuit",
                        chip: sharedProj.chip || "ATmega328P",
                        accent: sharedProj.accent || "#FF8A00",
                        ownerName: sharedProj.ownerName || sharedProj.ownerEmail || "Community Maker"
                    });
                    setIsSharedView(true);
                    setSharedAuthorName(sharedProj.ownerName || sharedProj.ownerEmail || "Community Maker");
                    setToastMessage(`🚀 Loaded Shared Circuit: ${sharedProj.name || "Circuit"}`);
                    setTimeout(() => setToastMessage(null), 3000);
                }
            } catch (err) {
                console.error("Failed to load shared circuit:", err);
            }
        };

        checkShareParam();
    }, []);

    // Copy & Tinker (Remix / Fork) Circuit Handler
    const handleForkProject = async () => {
        try {
            const currentProjData = {
                ...projectMeta,
                components,
                wires,
                firmwareCode: userCode,
                viewport
            };

            const forked = await cloudProjectService.forkProject(currentProjData);
            if (forked) {
                setProjectMeta(forked);
                setIsSharedView(false);
                window.location.hash = "workspace";
                soundManager.play("connect");
                setToastMessage(`✨ Circuit Forked! You're now tinkering with your own remix.`);
                setTimeout(() => setToastMessage(null), 3500);
            }
        } catch (err) {
            console.error("Fork error:", err);
            setToastMessage("Failed to remix project");
            setTimeout(() => setToastMessage(null), 2000);
        }
    };

    return (
        <section 
            className={`workspace ${isFocusMode ? "focus-active" : ""}`}
            onMouseMove={handleWorkspaceMouseMove}
            style={{
                "--project-accent": projectMeta.accent || "#FF8A00",
                "--project-accent-glow": `${projectMeta.accent || "#FF8A00"}40`,
                "--project-accent-subtle": `${projectMeta.accent || "#FF8A00"}15`,
                "--project-accent-border": `${projectMeta.accent || "#FF8A00"}45`
            }}
        >
            {/* Clean Minimal Workspace Loader */}
            {isWorkspaceLoading && (
                <WorkspaceLoader
                    projectName={projectMeta.name || "Project"}
                    duration={700}
                    onComplete={() => setIsWorkspaceLoading(false)}
                />
            )}

            {/* View Mode Toggle: Keep Canvas & opened views mounted for instant switching */}
            <Suspense fallback={null}>
                {(hasOpenedSchematic || viewMode === "schematic") && (
                    <div style={{ display: viewMode === "schematic" ? "contents" : "none" }}>
                        <SchematicView
                            components={components}
                            wires={wires}
                            simulationResult={simulationResult}
                            isVisible={viewMode === "schematic"}
                            projectName={projectMeta.name || "Project - 1"}
                            zoom={viewport.zoom}
                            onUpdateZoom={(newZoom) => setViewport(prev => ({ ...prev, zoom: newZoom }))}
                            onClose={() => setViewMode("simulation")}
                        />
                    </div>
                )}
                {viewMode === "pcb" && (
                    <PcbView
                        components={components}
                        wires={wires}
                        projectName={projectMeta.name || "Project - 1"}
                        onClose={() => setViewMode("simulation")}
                    />
                )}
                {viewMode === "arena" && (
                    <ThreeArenaView
                        components={components}
                        simulationResult={simulationResult}
                        isSimulating={isSimulating}
                        onSensorFeedback={(distCm) => {
                            const sonar = (componentsRef.current || []).find(c => c.type === "sensor-ultrasonic");
                            if (sonar && Math.abs((sonar.distanceCm ?? 100) - distCm) >= 2) {
                                updateComponentDirect(sonar.id, { distanceCm: distCm });
                            }
                        }}
                        onClose={() => setViewMode("simulation")}
                    />
                )}
            </Suspense>

            <div style={{ display: viewMode === "simulation" ? "contents" : "none" }}>
                <Canvas
                    components={components}
                    wires={wires}
                    simulationResult={simulationResult}
                    isSimulating={isSimulating}
                    onAddComponent={handleAddComponent}
                    onUpdateComponent={handleUpdateComponent}
                    onRotateComponent={handleRotateSelected}
                    onDeleteComponent={handleDeleteComponent}
                    onAddWire={handleAddWire}
                    onDeleteWire={handleDeleteWire}
                    onUpdateWire={(id, upd) => {
                        setWires(prev => prev.map(w => w.id === id ? { ...w, ...upd } : w));
                        if (collaborationService.roomId) {
                            collaborationService.broadcastMutation("UPDATE_WIRE", { id, updates: upd });
                        }
                    }}
                    onBatchUpdateWires={handleBatchUpdateWires}
                    onUpdateAllComponentsAndWires={handleUpdateAllComponentsAndWires}
                    selectedId={selectedId}
                    onSelectComponent={handleSelectComponent}
                    selectedWireId={selectedWireId}
                    onSelectWire={handleSelectWire}
                    isWireMode={isWireMode}
                    onDeactivateWireMode={() => setIsWireMode(false)}
                    wireColor={wireColor}
                    routingMode={routingMode}
                    onNotifyChange={() => setIsUnsaved(true)}
                    viewport={viewport}
                    onUpdateViewport={setViewport}
                    placingComponent={placingComponent}
                    onCommitPlacingComponent={handleCommitPlacingComponent}
                    onCancelPlacingComponent={handleCancelPlacingComponent}
                    isZoomLocked={isZoomLocked}
                    isFocusMode={isFocusMode}
                    onToggleFocusMode={() => setIsFocusMode(!isFocusMode)}
                    onOpenOscilloscope={() => setIsOscilloscopeOpen(true)}
                />
            </div>

            {/* Live Real-Time Multi-Cursor Collaboration Overlay */}
            {viewMode === "simulation" && (
                <CollaborationOverlay 
                    components={components}
                    scale={viewport.zoom}
                    pan={viewport.pan}
                    onOpenCollabModal={() => {
                        if (!requireOnline("Live Collaboration", "Real-time multi-user collaboration requires an active internet connection.", () => setIsCollabModalOpen(true))) return;
                        setIsCollabModalOpen(true);
                    }}
                />
            )}

            {/* Minimap (Smoothly animated in Focus Mode per user request) */}
            <AnimatePresence>
                {isFocusMode && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.28, ease: "easeOut" }}
                    >
                        <Minimap
                            components={components}
                            wires={wires}
                            viewport={viewport}
                            canvasSize={{ width: window.innerWidth, height: window.innerHeight }}
                            onPanTo={handlePanTo}
                            onResetView={handleResetView}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* FOCUS ESC HINT PILL (Centered floating banner - auto-hides after 2.5s) */}
            <AnimatePresence>
                {isFocusMode && showFocusHint && (
                    <motion.div 
                        className="focus-esc-hint-pill"
                        initial={{ opacity: 0, x: "-50%", y: -30, scale: 0.95 }}
                        animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: "-50%", y: -20, scale: 0.95 }}
                        transition={{ type: "spring", stiffness: 450, damping: 30 }}
                    >
                        <i className="ri-fullscreen-exit-line" style={{ color: "#38bdf8", fontSize: "16px" }}></i>
                        <span>Press <kbd>Esc</kbd> to exit focus mode</span>
                        <button 
                            type="button" 
                            className="focus-esc-exit-btn"
                            onClick={() => setIsFocusMode(false)}
                            title="Exit focus mode (Esc)"
                        >
                            Exit
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Top Controls: Seamlessly fades out & in via CSS transitions */}
            <TopFloatingBar 
                isHidden={Boolean(isTroubleshootOpen || isBomOpen || isIotDashboardOpen || isDroneLabOpen || isCodeEditorOpen || isCollabModalOpen || isShareOpen || isSaveToAccountOpen)}
                projectName={projectMeta.name}
                projectAccent={projectMeta.accent || "#FF8A00"}
                isUnsaved={isUnsaved}
                onRenameProject={handleRenameProject}
                onBackToHome={handleBackClick} 
                onOpenSearch={() => setIsSearchOpen(true)}
                onUndo={handleUndo}
                onRedo={handleRedo}
                canUndo={historyCounts.past > 0}
                canRedo={historyCounts.future > 0}
                selectedComponent={viewMode === "schematic" ? null : selectedComponent}
                onUpdateComponent={handleUpdateComponent}
                selectedWire={viewMode === "schematic" ? null : wires.find(w => w.id === selectedWireId)}
                onUpdateWire={(id, upd) => setWires(prev => prev.map(w => w.id === id ? { ...w, ...upd } : w))}
                onDeleteWire={handleDeleteWire}
                onRotate={handleRotateSelected}
                onDelete={() => selectedId && handleDeleteComponent(selectedId)}
                onCopy={handleDuplicate}
                onDeleteAll={() => handleDeleteComponent("all")}
                selectedId={viewMode === "schematic" ? null : selectedId}
                onAddComponent={handleAddComponent}
                isWireMode={isWireMode}
                onToggleWireMode={handleToggleWireMode}
                wireColor={wireColor}
                onChangeWireColor={setWireColor}
                routingMode={routingMode}
                onChangeRoutingMode={setRoutingMode}
                zoom={viewport.zoom}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onResetZoom={handleResetZoom}
                onResetView={handleResetView}
                isZoomLocked={isZoomLocked}
                onToggleZoomLock={() => setIsZoomLocked(!isZoomLocked)}
                isFocusMode={isFocusMode}
                onToggleFocusMode={() => setIsFocusMode(!isFocusMode)}
                isSimulating={isSimulating}
                onStartSimulation={() => {
                    setIsSimulating(true);
                    setToastMessage("⚡ Real-Time Circuit Simulation Started");
                    setTimeout(() => setToastMessage(""), 2200);
                }}
                onStopSimulation={() => {
                    setIsSimulating(false);
                    setToastMessage("⏹ Circuit Simulation Stopped");
                    setTimeout(() => setToastMessage(""), 2200);
                }}
                isCodeOpen={isCodeEditorOpen}
                onToggleCodeEditor={() => setIsCodeEditorOpen(prev => !prev)}
                viewMode={viewMode}
                onChangeViewMode={(mode) => setViewMode(mode)}
                onCloseInspector={() => {
                    setSelectedId(null);
                    setSelectedWireId(null);
                }}
                isGuest={Boolean(currentUser?.isGuest)}
                userEmail={currentUser?.email}
                onOpenSaveToAccount={() => setIsSaveToAccountOpen(true)}
                onOpenBom={() => setIsBomOpen(true)}
                onOpenShare={() => {
                    if (!requireOnline("Share & Publish Online", "Generating a shareable cloud link or publishing your circuit requires an active internet connection.", () => setIsShareOpen(true))) return;
                    setIsShareOpen(true);
                }}
                isSharedView={isSharedView}
                onForkProject={handleForkProject}
                activeClassSession={activeClassSession}
                onSubmitClassWork={() => {
                    if (!requireOnline("Submit Classroom Work", "Submitting your circuit to the classroom requires an active internet connection.", handleSubmitClassWork)) return;
                    handleSubmitClassWork();
                }}
                onOpenIotDashboard={() => setIsIotDashboardOpen(prev => !prev)}
                isIotDashboardOpen={isIotDashboardOpen}
                onOpenDroneLab={() => setIsDroneLabOpen(prev => !prev)}
                isDroneLabOpen={isDroneLabOpen}
                onOpenTroubleshoot={() => setIsTroubleshootOpen(true)}
                onOpenLogicProbe={() => setIsLogicProbeOpen(prev => !prev)}
                isLogicProbeOpen={isLogicProbeOpen}
                onOpenCollab={() => {
                    if (!requireOnline("Live Collaboration", "Real-time multi-user collaboration requires an active internet connection.", () => setIsCollabModalOpen(true))) return;
                    setIsCollabModalOpen(true);
                }}
                collabActive={collabActive}
            />

            {/* Left Sidebar: Seamlessly fades out & in via CSS transitions */}
            <LeftSidebar 
                onAddComponent={handleAddComponent} 
                onCloseInspector={() => {
                    setSelectedId(null);
                    setSelectedWireId(null);
                }}
            />

            {/* Right Sidebar: Seamlessly fades out & in via CSS transitions */}
            <RightSidebar 
                onOpenOscilloscope={() => setIsOscilloscopeOpen(true)}
                onOpenSerial={() => setIsSerialOpen(prev => !prev)}
                onOpenMultimeter={handleOpenMultimeter}
                selectedComponent={viewMode === "schematic" ? null : selectedComponent}
                components={components}
                wires={wires}
                onSelectComponent={handleSelectComponent}
                onUpdateComponent={handleUpdateComponent}
                onDeleteComponent={handleDeleteComponent}
                onDeleteWire={handleDeleteWire}
                onRotateComponent={handleRotateSelected}
                onAddComponent={handleAddComponent}
                simulationResult={simulationResult}
            />

            {/* Bottom Console: Hidden in Focus Mode OR when Code Editor is Open */}
            {!isFocusMode && !isCodeEditorOpen && (
                <BottomConsole 
                    logs={combinedLogs} 
                    isSimulating={isSimulating} 
                    supplyVoltage={simulationResult.supplyVoltage}
                    isOpen={isSerialOpen}
                    onToggleOpen={(open) => setIsSerialOpen(typeof open === "boolean" ? open : !isSerialOpen)}
                    onClearLogs={() => setSerialLogs([])}
                    onSendSerialInput={(text) => {
                        if (!text || !text.trim()) return;
                        const now = new Date();
                        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
                        const logItem = {
                            id: `serial-in-${Date.now()}`,
                            time: timeStr,
                            timestamp: timeStr,
                            source: "USER_TX",
                            text: `> ${text.trim()}`,
                            type: "input"
                        };
                        setSerialLogs(prev => [...prev.slice(-150), logItem]);
                        const board = activeTargetBoard || availableMcuBoards[0];
                        if (board && mcuSessionsRef.current[board.id]) {
                            try {
                                mcuSessionsRef.current[board.id].receiveSerialInput?.(text.trim());
                            } catch (e) {}
                        }
                    }}
                />
            )}

            {/* Embedded MCU Firmware Code Studio */}
            <AnimatePresence>
                {isCodeEditorOpen && (
                    <Suspense fallback={null}>
                        <CodeEditor
                        isOpen={isCodeEditorOpen}
                        onClose={() => setIsCodeEditorOpen(false)}
                        onSaveProject={handleSaveProject}
                        code={userCode}
                        onCodeChange={handleCodeChange}
                        targetBoard={activeTargetBoard}
                        availableBoards={availableMcuBoards}
                        onSelectTargetBoard={(id) => {
                            setTargetMcuId(id);
                            const board = availableMcuBoards.find(b => b.id === id);
                            if (board) {
                                let boardCode = board.flashedCode || board.codeDraft || boardFlashedCodesRef.current[board.id];
                                if (!boardCode) {
                                    try {
                                        boardCode = localStorage.getItem(`twinlab_mcu_code_${board.id}`);
                                    } catch (_) {}
                                }
                                if (boardCode && boardCode.trim().length > 0) {
                                    setUserCode(boardCode);
                                } else if (board.type?.includes("pico") || board.type?.includes("raspberry")) {
                                    const picoDefault = DEFAULT_SKETCHES.pico_py_blink || `# Raspberry Pi Pico MicroPython Blink\nfrom machine import Pin\nimport utime\n\nled = Pin(25, Pin.OUT)\nprint("Raspberry Pi Pico MicroPython Ready!")\n\nwhile True:\n    led.toggle()\n    print("GP25 LED Toggled")\n    utime.sleep(0.5)\n`;
                                    setUserCode(picoDefault);
                                }
                            }
                        }}
                        onUploadAndRun={handleUploadAndRunSketch}
                        onStopExecution={handleStopFirmware}
                        isExecuting={isFirmwareExecuting}
                        onToggleSerialMonitor={() => setIsSerialOpen(prev => !prev)}
                        isSerialOpen={isSerialOpen}
                        baudRate={baudRate}
                        onChangeBaudRate={setBaudRate}
                        serialLogs={serialLogs}
                        onClearSerialLogs={() => setSerialLogs([])}
                        onSendSerialInput={(text) => {
                            if (!text || !text.trim()) return;
                            const now = new Date();
                            const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
                            const logItem = {
                                id: `serial-in-${Date.now()}`,
                                timestamp: timeStr,
                                source: "USER_TX",
                                text: `> ${text.trim()}`,
                                type: "input"
                            };
                            setSerialLogs(prev => [...prev.slice(-150), logItem]);
                            if (activeTargetBoard && mcuSessionsRef.current[activeTargetBoard.id]) {
                                try {
                                    mcuSessionsRef.current[activeTargetBoard.id].receiveSerialInput?.(text.trim());
                                } catch (e) {}
                            }
                        }}
                    />
                    </Suspense>
                )}
            </AnimatePresence>

            {/* Dual-Trace Digital Oscilloscope Virtual Instrument */}
            <AnimatePresence>
                {isOscilloscopeOpen && (
                    <ErrorBoundary>
                        <Suspense fallback={null}>
                            <Oscilloscope
                                isOpen={isOscilloscopeOpen}
                                onClose={() => setIsOscilloscopeOpen(false)}
                                isSimulating={isSimulating}
                                mcuStates={mcuRuntimeStates}
                                components={components}
                                simulationResult={simulationResult}
                            />
                        </Suspense>
                    </ErrorBoundary>
                )}
            </AnimatePresence>

            {/* Component Search Spotlight Modal (Ctrl+F) */}
            <ComponentSearchModal
                isOpen={isSearchOpen}
                onClose={() => setIsSearchOpen(false)}
                onAddComponent={handleAddComponent}
                onOpenInstrument={(inst) => {
                    if (inst === "oscilloscope") setIsOscilloscopeOpen(true);
                    else if (inst === "multimeter") handleOpenMultimeter();
                }}
            />

            {/* Smooth In-App Animated Toast (Ctrl+S / Save feedback) */}
            <ConfirmDeleteModal
                isOpen={Boolean(pendingDeleteTarget)}
                title={pendingDeleteTarget?.title}
                message={pendingDeleteTarget?.message}
                confirmLabel={pendingDeleteTarget?.confirmLabel}
                onConfirm={() => {
                    if (pendingDeleteTarget) {
                        executeDeleteComponent(pendingDeleteTarget.id, pendingDeleteTarget.record);
                    }
                    setPendingDeleteTarget(null);
                }}
                onCancel={() => setPendingDeleteTarget(null)}
            />
            <WifiRemoteModal isOpen={isWifiRemoteOpen} onClose={() => setIsWifiRemoteOpen(false)} />
            <BluetoothTerminalModal isOpen={isBtTerminalOpen} onClose={() => setIsBtTerminalOpen(false)} />
            <AnimatePresence>
                {toastMessage && (
                    <motion.div 
                        className="save-toast"
                        initial={{ opacity: 0, y: 24, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -12, scale: 0.94 }}
                        transition={{ duration: 0.22, ease: "easeOut" }}
                    >
                        <i className="ri-checkbox-circle-fill"></i>
                        <span>{toastMessage}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Firmware Uploaded Confirmation Popup */}
            <AnimatePresence>
                {uploadPopupData && (
                    <motion.div
                        className="firmware-upload-popup-wrap"
                        initial={{ opacity: 0, y: -24, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -18, scale: 0.94 }}
                        transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    >
                        <div className="firmware-upload-popup-card">
                            <div className="popup-glow-bar" />
                            <div className="popup-chip-icon">
                                <i className={uploadPopupData.boardType?.includes("esp") ? "ri-wifi-line" : uploadPopupData.boardType?.includes("pico") ? "ri-computer-line" : "ri-cpu-line"}></i>
                            </div>
                            <div className="popup-content-col">
                                <div className="popup-header-row">
                                    <span className="popup-badge">⚡ Firmware Uploaded</span>
                                    <span className="popup-time font-mono">{uploadPopupData.timestamp}</span>
                                </div>
                                <h4 className="popup-board-title">
                                    {uploadPopupData.boardName}
                                    {uploadPopupData.designator ? <span className="popup-board-tag">[{uploadPopupData.designator}]</span> : null}
                                </h4>
                                <div className="popup-meta-row font-mono">
                                    <span className="meta-item"><i className="ri-usb-line"></i> {uploadPopupData.port}</span>
                                    <span className="meta-bullet">•</span>
                                    <span className="meta-item status-live">● Execution Live</span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="popup-close-btn"
                                onClick={() => setUploadPopupData(null)}
                                title="Dismiss notification"
                            >
                                <i className="ri-close-line"></i>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Smooth In-App Animated Save Project Modal (No native browser alerts) */}
            <AnimatePresence>
                {showExitModal && (
                    <motion.div 
                        className="exit-modal-overlay" 
                        onClick={() => setShowExitModal(false)}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    >
                        <motion.div 
                            className="exit-modal" 
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        >
                            <div className="exit-modal-icon">
                                <i className="ri-alert-line"></i>
                            </div>
                            <h3>Save your project?</h3>
                            <p>You have unsaved changes in your workspace. Do you want to save before leaving?</p>

                            <div className="exit-modal-actions">
                                <button 
                                    className="exit-btn cancel"
                                    onClick={() => setShowExitModal(false)}
                                >
                                    Keep Editing
                                </button>
                                <button 
                                    className="exit-btn discard"
                                    onClick={handleDiscardAndExit}
                                >
                                    Discard & Exit
                                </button>
                                <button 
                                    className="exit-btn save"
                                    onClick={() => {
                                        handleSaveProject();
                                        setShowExitModal(false);
                                        onBackToHome && onBackToHome();
                                    }}
                                >
                                    Save & Exit
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Save Guest Project to Permanent Account Modal */}
            <LoginModal 
                isOpen={isSaveToAccountOpen}
                onClose={() => setIsSaveToAccountOpen(false)}
                guestProject={{
                    ...projectMeta,
                    components,
                    wires,
                    viewport,
                    firmwareCode: userCode,
                    status: "Cloud Synced",
                    lastEdited: "Just now",
                    updatedAt: new Date().toISOString()
                }}
                onLoginSuccess={handleSaveToAccountSuccess}
            />

            {/* Bill of Materials (BOM) & Hardware Sourcing Exporter */}
            <BomModal 
                isOpen={isBomOpen}
                onClose={() => setIsBomOpen(false)}
                components={components}
                wires={wires}
                projectName={projectMeta.name || "TwinLab Circuit"}
            />

            {/* Project Sharing & Remix (Copy & Tinker) Modal */}
            <ShareModal
                isOpen={isShareOpen}
                onClose={() => setIsShareOpen(false)}
                project={{
                    ...projectMeta,
                    components,
                    wires,
                    firmwareCode: userCode,
                    viewport
                }}
                onForkProject={handleForkProject}
                isSharedView={isSharedView}
            />

            {/* ESP32 & Pico Virtual IoT Wi-Fi, WebServer & Cloud Dashboard */}
            <IotDashboard
                isOpen={isIotDashboardOpen}
                onClose={() => setIsIotDashboardOpen(false)}
            />

            {/* Drone Flight Lab HUD Dock */}
            <DroneFlightHud
                isOpen={isDroneLabOpen}
                onClose={() => setIsDroneLabOpen(false)}
                components={components}
                wires={wires}
                simulationResult={simulationResult}
                isSimulating={isSimulating}
                onToggleSimulation={() => {
                    const next = !isSimulating;
                    setIsSimulating(next);
                    setToastMessage(next ? "⚡ Real-Time Circuit Simulation Started" : "⏹ Circuit Simulation Stopped");
                    setTimeout(() => setToastMessage(""), 2200);
                }}
                onUpdateComponent={updateComponentDirect}
                onAddComponent={handleAddComponent}
                onSpawnDroneBench={() => {
                    const base = Date.now();
                    const fcX = 416, fcY = 192;
                    const fcId = `fc_${base}`;
                    const droneCode = `// ============================================================
// TwinLab ESP32 X-Quadcopter Flight Controller Firmware
// ============================================================
// HOW THIS DRONE WORKS:
// 1. 4 Brushless Motors (BLDC) are driven by 30A ESCs using
//    1000us (STOP) to 2000us (FULL THROTTLE) PWM signals.
// 2. X-Quad Motor Layout & Spin Directions:
//      M1 (Front-Left,  Pin 13, CW)  |  M2 (Front-Right, Pin 12, CCW)
//      M3 (Rear-Left,   Pin 14, CCW) |  M4 (Rear-Right,  Pin 27, CW)
// 3. I2C Bus (SDA=21, SCL=22) connects MPU-6050 IMU & OLED Display.
// 4. Serial Commands (open Serial Monitor & type):
//      ARM       -> Arms ESCs & plays buzzer beep
//      DISARM    -> Stops all 4 motors immediately (1000us)
//      THR 1500  -> Sets base throttle (1000 - 2000 us)
//      PITCH 10  -> Tilts forward/back (-20 to +20)
//      ROLL 10   -> Tilts left/right (-20 to +20)
// ============================================================
#include <WiFi.h>
#include <WebServer.h>
#include <Wire.h>
#include <Servo.h>
#include <Adafruit_SSD1306.h>

const char* ssid = "TWINLAB_XQUAD_AP";
const char* password = "drone1234";

WebServer server(80);
Servo esc1, esc2, esc3, esc4;
Adafruit_SSD1306 display(128, 64);

const int PIN_ESC1 = 13; // Front-Left  (CW)
const int PIN_ESC2 = 12; // Front-Right (CCW)
const int PIN_ESC3 = 14; // Rear-Left   (CCW)
const int PIN_ESC4 = 27; // Rear-Right  (CW)
const int PIN_BUZZER = 26;

bool isArmed = true;
int baseThrottle = 1200; // 1000 = 0%, 1500 = 50%, 2000 = 100%
int pitchCmd = 0;        // -20..+20 (+ leans forward, boosts rear M3/M4)
int rollCmd = 0;         // -20..+20 (+ rolls right, boosts left M1/M3)
int yawCmd = 0;          // -20..+20 (+ yaws right, boosts CW M1/M4)
String flightMode = "STABILIZE";

int m1 = 1000, m2 = 1000, m3 = 1000, m4 = 1000;

void updateMixer() {
  m1 = 1000; m2 = 1000; m3 = 1000; m4 = 1000;
  if (isArmed) {
    int pMix = pitchCmd * 8;
    int rMix = rollCmd * 8;
    int yMix = yawCmd * 8;
    m1 = constrain(baseThrottle - pMix + rMix + yMix, 1000, 2000); // Front-Left  (CW)
    m2 = constrain(baseThrottle - pMix - rMix - yMix, 1000, 2000); // Front-Right (CCW)
    m3 = constrain(baseThrottle + pMix + rMix - yMix, 1000, 2000); // Rear-Left   (CCW)
    m4 = constrain(baseThrottle + pMix - rMix + yMix, 1000, 2000); // Rear-Right  (CW)
  }
  esc1.writeMicroseconds(m1);
  esc2.writeMicroseconds(m2);
  esc3.writeMicroseconds(m3);
  esc4.writeMicroseconds(m4);
}

void handleRoot() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<meta name='viewport' content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no'>";
  html += "<title>X-QUAD GCS v4.0 // Flight Deck</title>";
  html += "<style>";
  html += "*{box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:none;}";
  html += "html,body{margin:0;padding:0;width:100%;height:100%;background:#040812;color:#e2e8f0;font-family:'Segoe UI',system-ui,sans-serif;overflow:hidden;}";
  html += ".gcs{width:100%;height:100%;display:flex;flex-direction:column;padding:8px 10px;gap:8px;background:radial-gradient(circle at 50% 0%,#0f1c34 0%,#040812 72%);}";
  html += ".hdr{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;background:rgba(11,18,34,0.92);border:1px solid #1e293b;border-radius:12px;flex-shrink:0;}";
  html += ".brand{display:flex;align-items:center;gap:8px;}";
  html += ".dot{width:9px;height:9px;border-radius:50%;background:#10b981;box-shadow:0 0 10px #10b981;}";
  html += ".dot.dis{background:#f59e0b;box-shadow:0 0 10px #f59e0b;}";
  html += ".ttl{font-size:13px;font-weight:800;letter-spacing:0.9px;color:#f8fafc;}";
  html += ".sub{font-size:9px;color:#64748b;font-family:monospace;}";
  html += ".pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}";
  html += ".pill{background:#091122;border:1px solid #1e293b;border-radius:7px;padding:3px 7px;font-family:monospace;font-size:10px;color:#38bdf8;}";
  html += ".pill b{color:#f8fafc;}";
  html += ".hbtns{display:flex;align-items:center;gap:5px;}";
  html += ".btn{border:1px solid #334155;background:#0f172a;color:#cbd5e1;border-radius:7px;padding:5px 9px;font-size:10px;font-weight:800;cursor:pointer;letter-spacing:0.4px;}";
  html += ".btn.arm{background:#059669;border-color:#10b981;color:#fff;box-shadow:0 0 12px rgba(16,185,129,0.35);}";
  html += ".btn.dis{background:#d97706;border-color:#f59e0b;color:#fff;}";
  html += ".btn.kill{background:#dc2626;border-color:#ef4444;color:#fff;box-shadow:0 0 14px rgba(239,68,68,0.45);}";
  html += ".btn.act{background:#0284c7;border-color:#38bdf8;color:#fff;}";
  html += ".deck{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1.35fr 1fr;gap:8px;}";
  html += ".col{background:rgba(10,16,30,0.88);border:1px solid #1e293b;border-radius:14px;padding:8px 10px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;min-height:0;}";
  html += ".chdr{width:100%;display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.7px;}";
  html += ".gimbal{position:relative;width:154px;height:154px;border-radius:18px;background:radial-gradient(circle,#0f172a 0%,#030712 80%);border:2px solid #1e293b;box-shadow:inset 0 0 26px rgba(0,0,0,0.85);cursor:crosshair;flex-shrink:0;}";
  html += ".g-ring{position:absolute;inset:20px;border-radius:50%;border:1px dashed #334155;pointer-events:none;}";
  html += ".g-h{position:absolute;left:8px;right:8px;top:50%;height:1px;background:#1e293b;pointer-events:none;}";
  html += ".g-v{position:absolute;top:8px;bottom:8px;left:50%;width:1px;background:#1e293b;pointer-events:none;}";
  html += ".g-knob{position:absolute;width:44px;height:44px;border-radius:50%;left:50%;top:50%;transform:translate(-50%,-50%);background:radial-gradient(circle at 32% 32%,#38bdf8,#0369a1);border:2px solid #bae6fd;box-shadow:0 4px 16px rgba(56,189,248,0.5);pointer-events:none;}";
  html += ".g-knob.thr{background:radial-gradient(circle at 32% 32%,#34d399,#047857);border-color:#a7f3d0;box-shadow:0 4px 16px rgba(16,185,129,0.45);}";
  html += ".qrow{display:flex;gap:4px;width:100%;}";
  html += ".qbtn{flex:1;background:#111c33;border:1px solid #1e293b;color:#cbd5e1;border-radius:6px;padding:4px 2px;font-size:9.5px;font-weight:700;cursor:pointer;}";
  html += ".qbtn.act{background:#0284c7;color:#fff;border-color:#38bdf8;}";
  html += ".center-hud{display:flex;flex-direction:column;gap:6px;width:100%;height:100%;min-height:0;}";
  html += "canvas{width:100%;flex:1;min-height:110px;border-radius:10px;background:#020617;border:1px solid #1e293b;display:block;}";
  html += ".motors{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;width:100%;}";
  html += ".mbox{background:#070d1c;border:1px solid #1e293b;border-radius:8px;padding:4px 6px;font-family:monospace;font-size:9.5px;}";
  html += ".mbar{height:4px;background:#1e293b;border-radius:2px;margin-top:3px;overflow:hidden;}";
  html += ".mfill{height:100%;background:linear-gradient(90deg,#38bdf8,#10b981);width:0%;transition:width 0.08s;}";
  html += "@media(max-height:520px){.hdr{padding:4px 8px;}.gimbal{width:128px;height:128px;}.g-knob{width:36px;height:36px;}.col{padding:6px 8px;}.sub{display:none;}}";
  html += "@media(max-width:680px) and (orientation:portrait){.deck{grid-template-columns:1fr;overflow-y:auto;}html,body{overflow:auto;}}";
  html += "</style></head><body>";

  html += "<div class='gcs'>";
  html += "<div class='hdr'>";
  html += "<div class='brand'><div id='stDot' class='dot'></div><div><div class='ttl'>X-QUAD GCS v4.0</div><div class='sub'>192.168.4.1 // ESP32-FC // 4x BLDC</div></div></div>";
  html += "<div class='pills'>";
  html += "<div class='pill'>STATE: <b id='stTxt'>ARMED</b></div>";
  html += "<div class='pill'>THR: <b id='thrPct'>20%</b> (<span id='thrUs'>1200</span>us)</div>";
  html += "<div class='pill'>ATT: <b id='attTxt'>P0 R0 Y0</b></div>";
  html += "</div>";
  html += "<div class='hbtns'>";
  html += "<button class='btn act' id='modeBtn' onclick='cycleMode()'>STABILIZE</button>";
  html += "<button class='btn arm' id='armBtn' onclick='toggleArm()'>ARMED</button>";
  html += "<button class='btn' onclick='autoHover()'>HOVER</button>";
  html += "<button class='btn kill' onclick='eKill()'>KILL</button>";
  html += "<button class='btn' onclick='toggleFs()' title='Fullscreen'>&#x26F6;</button>";
  html += "</div></div>";

  html += "<div class='deck'>";
  html += "<div class='col'>";
  html += "<div class='chdr'><span>Left Stick: THR / YAW</span><span id='lyTxt'>1200us | Y:0</span></div>";
  html += "<div class='gimbal' id='gLeft'><div class='g-ring'></div><div class='g-h'></div><div class='g-v'></div><div class='g-knob thr' id='kLeft'></div></div>";
  html += "<div class='qrow'>";
  html += "<button class='qbtn' onclick='setThr(1000)'>0%</button>";
  html += "<button class='qbtn' onclick='setThr(1250)'>25%</button>";
  html += "<button class='qbtn' onclick='setThr(1500)'>50%</button>";
  html += "<button class='qbtn' onclick='setThr(1750)'>75%</button>";
  html += "<button class='qbtn' onclick='setThr(2000)'>MAX</button>";
  html += "</div></div>";

  html += "<div class='col'><div class='center-hud'>";
  html += "<div class='chdr'><span>Primary Flight Display &amp; X-Quad Mixer</span><span id='oledMini'>OLED 0x3C SYNC</span></div>";
  html += "<canvas id='pfd' width='420' height='190'></canvas>";
  html += "<div class='motors'>";
  html += "<div class='mbox'>M1 FL <b id='m1v'>1000</b><div class='mbar'><div class='mfill' id='m1b'></div></div></div>";
  html += "<div class='mbox'>M2 FR <b id='m2v'>1000</b><div class='mbar'><div class='mfill' id='m2b'></div></div></div>";
  html += "<div class='mbox'>M3 RL <b id='m3v'>1000</b><div class='mbar'><div class='mfill' id='m3b'></div></div></div>";
  html += "<div class='mbox'>M4 RR <b id='m4v'>1000</b><div class='mbar'><div class='mfill' id='m4b'></div></div></div>";
  html += "</div></div></div>";

  html += "<div class='col'>";
  html += "<div class='chdr'><span>Right Stick: PITCH / ROLL</span><span id='prTxt'>P:0 | R:0</span></div>";
  html += "<div class='gimbal' id='gRight'><div class='g-ring'></div><div class='g-h'></div><div class='g-v'></div><div class='g-knob' id='kRight'></div></div>";
  html += "<div class='qrow'>";
  html += "<button class='qbtn' onclick='nudgePR(0,-10)'>ROLL L</button>";
  html += "<button class='qbtn' onclick='nudgePR(10,0)'>FWD</button>";
  html += "<button class='qbtn' onclick='nudgePR(0,0,true)'>LEVEL</button>";
  html += "<button class='qbtn' onclick='nudgePR(-10,0)'>BACK</button>";
  html += "<button class='qbtn' onclick='nudgePR(0,10)'>ROLL R</button>";
  html += "</div></div>";

  html += "</div></div>";

  html += "<script>";
  html += "let arm=1,thr=1200,yaw=0,pitch=0,roll=0,hdg=0,rotorPh=0,lastTx=0;";
  html += "const modes=['STABILIZE','ALT-HOLD','POS-HOLD','ACRO'];let mIdx=0;";
  html += "function clamp(v,a,b){return Math.max(a,Math.min(b,Math.round(v)));}";
  html += "function computeMix(){if(!arm)return[1000,1000,1000,1000];const pm=pitch*8,rm=roll*8,ym=yaw*8;return[clamp(thr-pm+rm+ym,1000,2000),clamp(thr-pm-rm-ym,1000,2000),clamp(thr+pm+rm-ym,1000,2000),clamp(thr+pm-rm+ym,1000,2000)];}";
  html += "function syncUI(){document.getElementById('stTxt').innerText=arm?'ARMED':'DISARMED';document.getElementById('stDot').classList.toggle('dis',!arm);const ab=document.getElementById('armBtn');ab.innerText=arm?'ARMED':'DISARMED';ab.className='btn '+(arm?'arm':'dis');document.getElementById('thrUs').innerText=thr;document.getElementById('thrPct').innerText=Math.round((thr-1000)/10)+'%';document.getElementById('attTxt').innerText='P'+pitch+' R'+roll+' Y'+yaw;document.getElementById('lyTxt').innerText=thr+'us | Y:'+yaw;document.getElementById('prTxt').innerText='P:'+pitch+' | R:'+roll;const ms=computeMix();ms.forEach((v,i)=>{document.getElementById('m'+(i+1)+'v').innerText=v;document.getElementById('m'+(i+1)+'b').style.width=((v-1000)/10)+'%';});}";
  html += "function pushFlight(force){syncUI();const now=Date.now();if(!force&&now-lastTx<65)return;lastTx=now;fetch('/flight?thr='+thr+'&yaw='+yaw+'&pitch='+pitch+'&roll='+roll+'&arm='+arm+'&mode='+modes[mIdx]);}";
  html += "function setThr(u){thr=clamp(u,1000,2000);const pct=100-((thr-1000)/1000)*80;document.getElementById('kLeft').style.top=pct+'%';pushFlight(true);}";
  html += "function toggleArm(){arm=arm?0:1;pushFlight(true);}";
  html += "function autoHover(){arm=1;setThr(1500);yaw=0;pitch=0;roll=0;document.getElementById('kLeft').style.left='50%';document.getElementById('kRight').style.left='50%';document.getElementById('kRight').style.top='50%';pushFlight(true);}";
  html += "function eKill(){arm=0;setThr(1000);yaw=0;pitch=0;roll=0;document.getElementById('kLeft').style.left='50%';document.getElementById('kRight').style.left='50%';document.getElementById('kRight').style.top='50%';fetch('/kill');syncUI();}";
  html += "function cycleMode(){mIdx=(mIdx+1)%modes.length;document.getElementById('modeBtn').innerText=modes[mIdx];pushFlight(true);}";
  html += "function nudgePR(p,r,rst){pitch=rst?0:clamp(pitch+p,-20,20);roll=rst?0:clamp(roll+r,-20,20);const kr=document.getElementById('kRight');kr.style.left=(50+roll*2)+'%';kr.style.top=(50-pitch*2)+'%';pushFlight(true);}";
  html += "function toggleFs(){const d=document.documentElement;if(!document.fullscreenElement){d.requestFullscreen&&d.requestFullscreen().catch(()=>{});}else{document.exitFullscreen&&document.exitFullscreen().catch(()=>{});}}";
  html += "function bindStick(boxId,knobId,isLeft){const box=document.getElementById(boxId),knob=document.getElementById(knobId);let drag=false;";
  html += "function upd(e){if(!drag)return;const r=box.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,maxR=r.width/2-22;";
  html += "let dx=Math.max(-maxR,Math.min(maxR,e.clientX-cx)),dy=Math.max(-maxR,Math.min(maxR,e.clientY-cy));";
  html += "knob.style.left=(50+dx/r.width*100)+'%';knob.style.top=(50+dy/r.height*100)+'%';";
  html += "if(isLeft){thr=clamp(1000+((-dy+maxR)/(2*maxR))*1000,1000,2000);yaw=clamp((dx/maxR)*20,-20,20);}else{roll=clamp((dx/maxR)*20,-20,20);pitch=clamp((-dy/maxR)*20,-20,20);}pushFlight(false);}";
  html += "box.addEventListener('pointerdown',e=>{drag=true;box.setPointerCapture(e.pointerId);upd(e);});";
  html += "box.addEventListener('pointermove',upd);";
  html += "box.addEventListener('pointerup',()=>{drag=false;if(isLeft){yaw=0;knob.style.left='50%';}else{pitch=0;roll=0;knob.style.left='50%';knob.style.top='50%';}pushFlight(true);});}";
  html += "bindStick('gLeft','kLeft',true);bindStick('gRight','kRight',false);";
  html += "const cvs=document.getElementById('pfd'),ctx=cvs.getContext('2d');";
  html += "function drawPfd(){const ms=computeMix();const avg=(ms[0]+ms[1]+ms[2]+ms[3])/4;if(arm&&avg>1050)rotorPh+=(avg-1000)*0.0005;hdg=(hdg+yaw*0.08+360)%360;";
  html += "const w=cvs.width,h=cvs.height;ctx.fillStyle='#020617';ctx.fillRect(0,0,w,h);";
  html += "ctx.save();ctx.beginPath();ctx.rect(12,12,190,h-24);ctx.clip();";
  html += "ctx.translate(107,h/2);ctx.rotate(-roll*Math.PI/180*1.4);ctx.translate(0,pitch*2.2);";
  html += "ctx.fillStyle='#0c4a6e';ctx.fillRect(-160,-180,320,180);ctx.fillStyle='#451a03';ctx.fillRect(-160,0,320,180);";
  html += "ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-140,0);ctx.lineTo(140,0);ctx.stroke();";
  html += "ctx.strokeStyle='rgba(248,250,252,0.45)';ctx.lineWidth=1;for(let p=-40;p<=40;p+=20){if(p===0)continue;ctx.beginPath();ctx.moveTo(-22,p);ctx.lineTo(22,p);ctx.stroke();}ctx.restore();";
  html += "ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(92,h/2);ctx.lineTo(102,h/2);ctx.lineTo(107,h/2+5);ctx.lineTo(112,h/2);ctx.lineTo(122,h/2);ctx.stroke();";
  html += "ctx.strokeStyle='#1e293b';ctx.strokeRect(12,12,190,h-24);";
  html += "const qx=312,qy=h/2+6;ctx.strokeStyle='#475569';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(qx-42,qy-42);ctx.lineTo(qx+42,qy+42);ctx.moveTo(qx+42,qy-42);ctx.lineTo(qx-42,qy+42);ctx.stroke();";
  html += "const pos=[[-42,-42],[42,-42],[-42,42],[42,42]];pos.forEach((p,i)=>{const mx=qx+p[0],my=qy+p[1],pct=(ms[i]-1000)/1000;ctx.strokeStyle=arm?'#38bdf8':'#334155';ctx.lineWidth=2;ctx.beginPath();ctx.arc(mx,my,20,0,Math.PI*2);ctx.stroke();";
  html += "if(arm&&pct>0.03){const dir=(i===0||i===3)?1:-1;const a=rotorPh*dir+i;ctx.strokeStyle='#34d399';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(mx-Math.cos(a)*16,my-Math.sin(a)*16);ctx.lineTo(mx+Math.cos(a)*16,my+Math.sin(a)*16);ctx.stroke();}";
  html += "ctx.fillStyle='#94a3b8';ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillText('M'+(i+1),mx,my+3);});";
  html += "ctx.fillStyle='#0f172a';ctx.strokeStyle='#38bdf8';ctx.lineWidth=1.8;ctx.fillRect(qx-14,qy-18,28,36);ctx.strokeRect(qx-14,qy-18,28,36);";
  html += "ctx.fillStyle='#38bdf8';ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.fillText('HDG '+Math.round(hdg)+'d',qx,22);";
  html += "requestAnimationFrame(drawPfd);}syncUI();setThr(thr);requestAnimationFrame(drawPfd);";
  html += "</script></body></html>";
  server.send(200, "text/html", html);
}

void handleFlight() {
  if (server.hasArg("thr")) baseThrottle = constrain(server.arg("thr").toInt(), 1000, 2000);
  if (server.hasArg("yaw")) yawCmd = constrain(server.arg("yaw").toInt(), -20, 20);
  if (server.hasArg("pitch")) pitchCmd = constrain(server.arg("pitch").toInt(), -20, 20);
  if (server.hasArg("roll")) rollCmd = constrain(server.arg("roll").toInt(), -20, 20);
  if (server.hasArg("arm")) {
    bool nextArm = server.arg("arm").toInt() == 1;
    if (nextArm != isArmed) {
      isArmed = nextArm;
      tone(PIN_BUZZER, isArmed ? 1800 : 700, 110);
    }
  }
  if (server.hasArg("mode")) flightMode = server.arg("mode");
  updateMixer();
  server.send(200, "application/json", "{\\"arm\\":" + String(isArmed ? 1 : 0) + ",\\"thr\\":" + String(baseThrottle) + ",\\"m1\\":" + String(m1) + ",\\"m2\\":" + String(m2) + ",\\"m3\\":" + String(m3) + ",\\"m4\\":" + String(m4) + "}");
}

void handleKill() {
  isArmed = false;
  baseThrottle = 1000;
  pitchCmd = 0;
  rollCmd = 0;
  yawCmd = 0;
  tone(PIN_BUZZER, 500, 220);
  updateMixer();
  server.send(200, "text/plain", "KILLED");
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);

  // Attach PWM signal pins to the 4 Electronic Speed Controllers
  esc1.attach(PIN_ESC1);
  esc2.attach(PIN_ESC2);
  esc3.attach(PIN_ESC3);
  esc4.attach(PIN_ESC4);

  // Play LiPo arming confirmation chirp on Buzzer (Pin 26)
  pinMode(PIN_BUZZER, OUTPUT);
  tone(PIN_BUZZER, 1200, 120);
  delay(160);
  tone(PIN_BUZZER, 1800, 150);

  WiFi.mode(WIFI_AP);
  WiFi.softAP(ssid, password);
  Serial.print("X-Quad GCS Web Controller Ready! IP: ");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/flight", handleFlight);
  server.on("/kill", handleKill);
  server.begin();

  Serial.println("Commands: ARM | DISARM | THR <1000-2000> | YAW <-20..20> | PITCH <-20..20> | ROLL <-20..20>");
}

void loop() {
  server.handleClient();

  // 1. Read optional commands from Serial Monitor
  if (Serial.available() > 0) {
    String cmd = Serial.readString();
    cmd.trim();
    cmd.toUpperCase();
    if (cmd == "DISARM") {
      isArmed = false;
      Serial.println("FC DISARMED -> Motors Stopped (1000us)");
    } else if (cmd == "ARM") {
      isArmed = true;
      tone(PIN_BUZZER, 1800, 120);
      Serial.println("FC ARMED!");
    } else if (cmd.startsWith("THR ")) {
      baseThrottle = constrain(cmd.substring(4).toInt(), 1000, 2000);
    } else if (cmd.startsWith("YAW ")) {
      yawCmd = constrain(cmd.substring(4).toInt(), -20, 20);
    } else if (cmd.startsWith("PITCH ")) {
      pitchCmd = constrain(cmd.substring(6).toInt(), -20, 20);
    } else if (cmd.startsWith("ROLL ")) {
      rollCmd = constrain(cmd.substring(5).toInt(), -20, 20);
    }
  }

  // 2. X-Quadcopter Flight Mixer + ESC Output
  updateMixer();

  // 3. Update OLED Telemetry Display (I2C 0x3C)
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(WHITE);
  display.setCursor(4, 4);
  display.println(isArmed ? "X-QUAD: ARMED" : "X-QUAD: DISARMED");
  display.setCursor(4, 22);
  display.print("THR: ");
  display.print(baseThrottle);
  display.println(" us");
  display.setCursor(4, 38);
  display.print("M1:");
  display.print(m1);
  display.print(" M2:");
  display.println(m2);
  display.setCursor(4, 52);
  display.print("M3:");
  display.print(m3);
  display.print(" M4:");
  display.println(m4);
  display.display();

  // 4. Stream live motor telemetry to Serial Monitor
  Serial.print("FC | ");
  Serial.print(isArmed ? "ARMED" : "DISARMED");
  Serial.print(" | M1:"); Serial.print(m1);
  Serial.print(" M2:"); Serial.print(m2);
  Serial.print(" M3:"); Serial.print(m3);
  Serial.print(" M4:"); Serial.println(m4);

  delay(150);
}`;
                    const benchComps = [
                        // Flight Controller (ESP32)
                        { id: fcId, type: "esp32-devkit", name: "ESP32 Flight Controller", x: fcX, y: fcY, rotation: 0, flashedCode: droneCode, codeDraft: droneCode, firmwareCode: droneCode, isFlashed: true },
                        // 4x Brushless Drone Motors (X-Quad Corners)
                        { id: `bldc1_${base}`, type: "motor-bldc", name: "M1 FL (2300KV CW)", x: 64, y: 64, rotation: 0, rpm: 0 },
                        { id: `bldc2_${base}`, type: "motor-bldc", name: "M2 FR (2300KV CCW)", x: 832, y: 64, rotation: 0, rpm: 0 },
                        { id: `bldc3_${base}`, type: "motor-bldc", name: "M3 RL (2300KV CCW)", x: 64, y: 384, rotation: 0, rpm: 0 },
                        { id: `bldc4_${base}`, type: "motor-bldc", name: "M4 RR (2300KV CW)", x: 832, y: 384, rotation: 0, rpm: 0 },
                        // 4x 30A BLDC ESCs
                        { id: `esc1_${base}`, type: "esc-30a", name: "ESC 1 (FL)", x: 208, y: 96, rotation: 0, throttleUs: 1000 },
                        { id: `esc2_${base}`, type: "esc-30a", name: "ESC 2 (FR)", x: 656, y: 96, rotation: 0, throttleUs: 1000 },
                        { id: `esc3_${base}`, type: "esc-30a", name: "ESC 3 (RL)", x: 208, y: 416, rotation: 0, throttleUs: 1000 },
                        { id: `esc4_${base}`, type: "esc-30a", name: "ESC 4 (RR)", x: 656, y: 416, rotation: 0, throttleUs: 1000 },
                        // 3S 11.1V LiPo Battery
                        { id: `lipo_${base}`, type: "battery-lipo", name: "3S 11.1V LiPo", x: 464, y: 480, rotation: 0, voltage: 11.1 },
                        // MPU-6050 6-Axis IMU
                        { id: `imu_${base}`, type: "sensor-mpu6050", name: "MPU-6050 IMU", x: 480, y: 64, rotation: 0, pitch: 0, roll: 0 },
                        // 0.96" OLED Telemetry Screen
                        { id: `oled_${base}`, type: "oled-ssd1306", name: "OLED Telemetry", x: 672, y: 224, rotation: 0 },
                        // Arming / Alarm Buzzer
                        { id: `buz_${base}`, type: "buzzer", name: "Arming Buzzer", x: 336, y: 480, rotation: 0 }
                    ];

                    const benchWires = [
                        // ESP32 PWM -> ESC 1..4 Signal Pins
                        { id: `w_pwm1_${base}`, color: "#f97316", points: [{ x: fcX + 16, y: fcY + 208 }, { x: 208, y: 96 + 48 }] },
                        { id: `w_pwm2_${base}`, color: "#f97316", points: [{ x: fcX + 16, y: fcY + 192 }, { x: 656, y: 96 + 48 }] },
                        { id: `w_pwm3_${base}`, color: "#f97316", points: [{ x: fcX + 16, y: fcY + 176 }, { x: 208, y: 416 + 48 }] },
                        { id: `w_pwm4_${base}`, color: "#f97316", points: [{ x: fcX + 16, y: fcY + 160 }, { x: 656, y: 416 + 48 }] },
                        // ESC 1 -> BLDC 1 (3-Phase U/V/W)
                        { id: `w_m1u_${base}`, color: "#ef4444", points: [{ x: 208 + 128, y: 96 + 16 }, { x: 64 + 16, y: 64 + 96 }] },
                        { id: `w_m1v_${base}`, color: "#eab308", points: [{ x: 208 + 128, y: 96 + 32 }, { x: 64 + 48, y: 64 + 96 }] },
                        { id: `w_m1w_${base}`, color: "#3b82f6", points: [{ x: 208 + 128, y: 96 + 48 }, { x: 64 + 80, y: 64 + 96 }] },
                        // ESC 2 -> BLDC 2 (3-Phase U/V/W)
                        { id: `w_m2u_${base}`, color: "#ef4444", points: [{ x: 656 + 128, y: 96 + 16 }, { x: 832 + 16, y: 64 + 96 }] },
                        { id: `w_m2v_${base}`, color: "#eab308", points: [{ x: 656 + 128, y: 96 + 32 }, { x: 832 + 48, y: 64 + 96 }] },
                        { id: `w_m2w_${base}`, color: "#3b82f6", points: [{ x: 656 + 128, y: 96 + 48 }, { x: 832 + 80, y: 64 + 96 }] },
                        // ESC 3 -> BLDC 3 (3-Phase U/V/W)
                        { id: `w_m3u_${base}`, color: "#ef4444", points: [{ x: 208 + 128, y: 416 + 16 }, { x: 64 + 16, y: 384 + 96 }] },
                        { id: `w_m3v_${base}`, color: "#eab308", points: [{ x: 208 + 128, y: 416 + 32 }, { x: 64 + 48, y: 384 + 96 }] },
                        { id: `w_m3w_${base}`, color: "#3b82f6", points: [{ x: 208 + 128, y: 416 + 48 }, { x: 64 + 80, y: 384 + 96 }] },
                        // ESC 4 -> BLDC 4 (3-Phase U/V/W)
                        { id: `w_m4u_${base}`, color: "#ef4444", points: [{ x: 656 + 128, y: 416 + 16 }, { x: 832 + 16, y: 384 + 96 }] },
                        { id: `w_m4v_${base}`, color: "#eab308", points: [{ x: 656 + 128, y: 416 + 32 }, { x: 832 + 48, y: 384 + 96 }] },
                        { id: `w_m4w_${base}`, color: "#3b82f6", points: [{ x: 656 + 128, y: 416 + 48 }, { x: 832 + 80, y: 384 + 96 }] },
                        // 3S LiPo Power -> ESC 1..4 (+11.1V & GND)
                        { id: `w_p1_${base}`, color: "#ef4444", points: [{ x: 464 + 112, y: 480 + 16 }, { x: 208, y: 96 + 16 }] },
                        { id: `w_p2_${base}`, color: "#ef4444", points: [{ x: 464 + 112, y: 480 + 16 }, { x: 656, y: 96 + 16 }] },
                        { id: `w_p3_${base}`, color: "#ef4444", points: [{ x: 464 + 112, y: 480 + 16 }, { x: 208, y: 416 + 16 }] },
                        { id: `w_p4_${base}`, color: "#ef4444", points: [{ x: 464 + 112, y: 480 + 16 }, { x: 656, y: 416 + 16 }] },
                        { id: `w_g1_${base}`, color: "#1e293b", points: [{ x: 464 + 112, y: 480 + 48 }, { x: 208, y: 96 + 32 }] },
                        { id: `w_g2_${base}`, color: "#1e293b", points: [{ x: 464 + 112, y: 480 + 48 }, { x: 656, y: 96 + 32 }] },
                        { id: `w_g3_${base}`, color: "#1e293b", points: [{ x: 464 + 112, y: 480 + 48 }, { x: 208, y: 416 + 32 }] },
                        { id: `w_g4_${base}`, color: "#1e293b", points: [{ x: 464 + 112, y: 480 + 48 }, { x: 656, y: 416 + 32 }] },
                        // ESP32 I2C (D22 SCL, D21 SDA) -> MPU-6050 & OLED
                        { id: `w_scl1_${base}`, color: "#8b5cf6", points: [{ x: fcX + 192, y: fcY + 32 }, { x: 480 + 48, y: 64 + 8 }] },
                        { id: `w_sda1_${base}`, color: "#10b981", points: [{ x: fcX + 192, y: fcY + 80 }, { x: 480 + 64, y: 64 + 8 }] },
                        { id: `w_scl2_${base}`, color: "#8b5cf6", points: [{ x: fcX + 192, y: fcY + 32 }, { x: 672 + 96, y: 224 + 8 }] },
                        { id: `w_sda2_${base}`, color: "#10b981", points: [{ x: fcX + 192, y: fcY + 80 }, { x: 672 + 112, y: 224 + 8 }] },
                        // ESP32 D26 & GND -> Arming Buzzer (+ at 336,512, - at 352,512)
                        { id: `w_buzp_${base}`, color: "#eab308", points: [{ x: fcX + 16, y: fcY + 144 }, { x: 336, y: 480 + 32 }] },
                        { id: `w_buzn_${base}`, color: "#1e293b", points: [{ x: fcX + 16, y: fcY + 224 }, { x: 336 + 16, y: 480 + 32 }] }
                    ];

                    setComponents(prev => [...prev, ...benchComps]);
                    setWires(prev => [...prev, ...benchWires]);
                    setTargetMcuId(fcId);
                    boardFlashedCodesRef.current[fcId] = droneCode;
                    setUserCode(droneCode);
                    setIsUnsaved(true);
                    try {
                        localStorage.setItem(`twinlab_mcu_code_${fcId}`, droneCode);
                        localStorage.setItem("twinlab_user_code", droneCode);
                        localStorage.setItem("twinlab_active_code", droneCode);
                        localStorage.setItem("twinlab_active_language", "cpp");
                        localStorage.setItem("twinlab_active_filename", "sketch.ino");
                    } catch {}
                    setToastMessage("Added Complete Quadcopter + Flight Controller Code loaded in Code Studio!");
                    setTimeout(() => setToastMessage(""), 3200);
                }}
            />

            {/* Mystery Lab: Broken Circuit Scenarios & Diagnostic Challenges */}
            <TroubleshootModal
                isOpen={isTroubleshootOpen}
                onClose={() => setIsTroubleshootOpen(false)}
                onLoadCircuit={handleLoadTroubleshootCircuit}
                components={components}
                wires={wires}
                code={userCode}
                pinStates={targetMcuId ? mcuRuntimeStates[targetMcuId]?.pins : Object.values(mcuRuntimeStates)[0]?.pins}
                onOpenLogicProbe={() => setIsLogicProbeOpen(true)}
            />

            {/* Handheld Virtual Logic Probe */}
            <LogicProbe
                isOpen={isLogicProbeOpen}
                onClose={() => setIsLogicProbeOpen(false)}
                pinStates={targetMcuId ? mcuRuntimeStates[targetMcuId]?.pins : Object.values(mcuRuntimeStates)[0]?.pins}
                pinModes={targetMcuId ? mcuRuntimeStates[targetMcuId]?.modes : Object.values(mcuRuntimeStates)[0]?.modes}
                components={components}
                wires={wires}
                isSimulating={isSimulating}
            />

            {/* Real-Time Team Collaboration & Lab Room Modal */}
            <CollaborationModal
                isOpen={isCollabModalOpen}
                onClose={() => setIsCollabModalOpen(false)}
            />

            {/* Active Mystery Mission HUD (Floating in Workspace for Rapid Diagnosis) */}
            {activeChallenge && !(isTroubleshootOpen || isBomOpen || isIotDashboardOpen || isCollabModalOpen || isShareOpen) && (
                <div className="active-mystery-challenge-hud">
                    <div className="hud-badge-icon">
                        <i className="ri-bug-2-line"></i>
                    </div>
                    <div className="hud-info">
                        <span className="hud-tag">MYSTERY LAB CHALLENGE</span>
                        <strong className="hud-title">{activeChallenge.title}</strong>
                    </div>
                    <div className="hud-actions">
                        <button
                            type="button"
                            className="hud-action-btn briefing"
                            onClick={() => setIsTroubleshootOpen(true)}
                            title="Open Mission Briefing & Hints"
                        >
                            <i className="ri-file-list-3-line"></i>
                            <span>Briefing</span>
                        </button>
                        <button
                            type="button"
                            className="hud-action-btn verify"
                            onClick={() => {
                                if (activeChallenge.validator) {
                                    const targetPins = targetMcuId ? mcuRuntimeStates[targetMcuId]?.pins : Object.values(mcuRuntimeStates)[0]?.pins;
                                    const res = activeChallenge.validator(components, wires, userCode, targetPins);
                                    if (res.solved) {
                                        saveSolvedChallenge(activeChallenge.id);
                                        soundManager.playSuccess();
                                        setToastMessage(`🎉 CHALLENGE CONQUERED! ${res.message}`);
                                    } else {
                                        soundManager.playTone(330, 0.15);
                                        setToastMessage(`⚠️ ${res.message}`);
                                    }
                                    setTimeout(() => setToastMessage(""), 5000);
                                }
                            }}
                            title="Verify hardware wiring and code fix"
                        >
                            <i className="ri-shield-check-line"></i>
                            <span>Verify Fix</span>
                        </button>
                        <button
                            type="button"
                            className="hud-action-btn close"
                            onClick={() => setActiveChallenge(null)}
                            title="Exit Mystery Mission"
                        >
                            <i className="ri-close-line"></i>
                        </button>
                    </div>
                </div>
            )}

            {/* Floating Shared Circuit Banner when viewing someone's shared circuit */}
            {isSharedView && (
                <div className="shared-circuit-floating-banner">
                    <div className="shared-banner-left">
                        <span className="shared-banner-pill">Shared Circuit</span>
                        <span className="shared-banner-text">
                            Viewing <strong>{projectMeta.name}</strong> {sharedAuthorName ? `by ${sharedAuthorName}` : ""}
                        </span>
                    </div>
                    <button 
                        className="shared-banner-btn"
                        onClick={handleForkProject}
                        title="Copy and Tinker: Fork this circuit into your personal workspace"
                    >
                        <i className="ri-file-copy-2-line" />
                        <span>Copy & Tinker</span>
                    </button>
                    <button 
                        className="shared-banner-dismiss"
                        onClick={() => setIsSharedView(false)}
                        title="Dismiss banner"
                    >
                        <i className="ri-close-line" />
                    </button>
                </div>
            )}

            {/* Keyboard Shortcuts Cheat-Sheet Modal (Press ?) */}
            {isShortcutsOpen && (
                <div
                    onClick={() => setIsShortcutsOpen(false)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(4, 7, 13, 0.72)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 2500,
                        padding: 20
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: "min(480px, 95vw)",
                            background: "#0f172a",
                            border: "1px solid rgba(56, 189, 248, 0.3)",
                            borderRadius: 14,
                            padding: 20,
                            color: "#e2e8f0",
                            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.65)"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                            <span style={{ fontWeight: 700, fontSize: 15 }}>⌨️ Workspace Keyboard Shortcuts</span>
                            <button
                                type="button"
                                onClick={() => setIsShortcutsOpen(false)}
                                style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 18 }}
                            >
                                <i className="ri-close-line" />
                            </button>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "10px 16px", fontSize: 13 }}>
                            <span>Undo / Redo</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Ctrl+Z / Ctrl+Y</span>
                            <span>Rotate Selected Component</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>R</span>
                            <span>Toggle Code Editor</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Ctrl+D</span>
                            <span>Toggle Serial Monitor</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Ctrl+M</span>
                            <span>Upload &amp; Run (in Editor)</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Ctrl+Enter</span>
                            <span>Save Sketch (in Editor)</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Ctrl+S</span>
                            <span>Delete Selected</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Delete / Backspace</span>
                            <span>Wire Colors</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Keys 1 – 9</span>
                            <span>Exit Focus Mode / Close</span><span style={{ fontFamily: "monospace", color: "#38bdf8" }}>Esc</span>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}

export default Workspace;
