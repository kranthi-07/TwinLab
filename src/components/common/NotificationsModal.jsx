import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./NotificationsModal.css";

const NOTIFICATIONS_STORAGE_KEY = "twinlab_read_notifications";

export const SESSION_UPDATES = [
    {
        id: "update-v4-major-release",
        title: "TwinLab X v4.0 // DIGITAL TWIN & EDA SUITE",
        tag: "MAJOR v4.0",
        date: "Today",
        unread: true,
        summary: "Major v4.0 upgrade featuring True Nodal (MNA) Analog/Transient Solver, 2-Layer PCB Layout & Gerber Export, 3D Physics Arena, Multi-MCU Bus Analyzer, Full IEEE Schematics, and Web Worker Engine.",
        details: "Switch seamlessly across Circuit, Schematic, PCB, and 3D Arena from the workspace view switcher while your live firmware and circuit physics drive every view in real time.",
        type: "release",
        color: "#FF8A00"
    },
    {
        id: "update-v4-mna-solver",
        title: "True Nodal (MNA) Analog & Transient Circuit Solver",
        tag: "SOLVER v4.0",
        date: "Today",
        unread: true,
        summary: "Lightweight Modified Nodal Analysis DC + transient solver for NE555 RC timing, LM358 op-amp gain/feedback, 1N4007/1N4148 rectifiers, and RC/RL filter waveforms.",
        details: "Produces physically accurate node voltages, branch currents, diode forward drops, and real-time Oscilloscope transient curves.",
        type: "physics",
        color: "#ef4444"
    },
    {
        id: "update-v4-pcb-gerber",
        title: "Interactive 2-Layer PCB Layout & Gerber (.gbr) Export",
        tag: "PCB EDA",
        date: "Today",
        unread: true,
        summary: "Full PCB View with component footprints, netlist-synced ratsnest airwires, top/bottom copper trace routing, Design Rule Check (DRC), and manufacturing Gerber export.",
        details: "Route traces on F.Cu / B.Cu layers, verify clearances with live DRC checks, and download Gerber files ready for fabrication.",
        type: "simulation",
        color: "#10b981"
    },
    {
        id: "update-v4-3d-arena",
        title: "3D Digital Twin Physics Arena (City Truck, Factory Arm & Drone)",
        tag: "3D ARENA",
        date: "Today",
        unread: true,
        summary: "Circuit-driven Three.js sandbox with themed atmospheres, collision obstacles, real-time sensor feedback (HC-SR04 / MPU-6050), full drone yaw/pitch/roll control, and synthesized engine/propeller audio.",
        details: "EXP-01 Truck drives through a live city with roaming vehicles, EXP-02 Robotic Arm lifts objects on a factory workstation, and Drone Lab flies with full 4-axis control.",
        type: "simulation",
        color: "#38bdf8"
    },
    {
        id: "update-v4-multi-mcu-bus",
        title: "Multi-MCU Networking & Live Bus Protocol Analyzer",
        tag: "COMMS & BUS",
        date: "Today",
        unread: true,
        summary: "Simulate board-to-board UART, I2C, SPI, LoRa SX1278, nRF24L01+, and MCP2515 CAN Bus links with a live Bus Decoder tab in the bottom console.",
        details: "Inspect real-time I2C device addresses (0x3C, 0x27), SPI frames, and NMEA/CAN packets directly alongside Serial Monitor logs.",
        type: "iot",
        color: "#06b6d4"
    },
    {
        id: "update-v4-ieee-schematics",
        title: "100% IEEE Schematic Symbol Coverage & Netlist Routing",
        tag: "SCHEMATIC v4.0",
        date: "Today",
        unread: true,
        summary: "Complete IEEE schematic symbols and exact pin-to-netlist routing across all 92+ catalog components, including BLDC motors, 30A ESCs, 3S LiPo, MPU-6050, ESP32, Pico, L298N, OLED, and all sensors.",
        details: "Auto-layout prevents symbol overlap on tall MCUs and modules, and every wire routes orthogonally to its exact pin terminal.",
        type: "simulation",
        color: "#a855f7"
    },
    {
        id: "update-v4-web-worker",
        title: "Web Worker Simulation Engine & 60fps Performance",
        tag: "WORKER v4.0",
        date: "Today",
        unread: true,
        summary: "Offloaded mcuRuntime and solveCircuit execution into a dedicated Web Worker with lazy-split workspace modules for locked 60fps UI responsiveness.",
        details: "Keeps canvas dragging, 3D rendering, and screen recording smooth even on large 50+ component circuits.",
        type: "release",
        color: "#f59e0b"
    },
    {
        id: "update-live-collab-sync-v2",
        title: "Live Team Collaboration v2 & Real-Time Code Sync",
        tag: "COLLAB",
        date: "Today",
        unread: true,
        summary: "World-space 60fps interpolated cursors, automatic host circuit import for joining teammates, unified Play/Stop simulation sync, live code editing sync, and 1-click Resync.",
        details: "Joining members automatically clear stale local circuits and import the host's authoritative workspace, code, and simulation state. Use the Resync icon in the room pill anytime to re-pull.",
        type: "release",
        color: "#38bdf8"
    },
    {
        id: "update-code-editor-autodetect-circuitpython",
        title: "Code Editor Auto-Detect & Full CircuitPython Support",
        tag: "CODE STUDIO",
        date: "Today",
        unread: true,
        summary: "Write or paste Arduino C++, MicroPython, or CircuitPython and the editor automatically switches languages, filenames, and syntax highlighting—with mismatch error protection.",
        details: "Includes full CircuitPython runtime support for board, digitalio, analogio, and pwmio modules alongside Arduino C++ and MicroPython.",
        type: "code",
        color: "#10b981"
    },
    {
        id: "update-obs-gpu-performance",
        title: "Zero-Lag Canvas & OBS Recording Performance Mode",
        tag: "PERFORMANCE",
        date: "Today",
        unread: true,
        summary: "On-demand cursor animation loops, eliminated per-frame backdrop blur readbacks over the live canvas, and faster workspace chunk splitting.",
        details: "Keeps UI interactions smooth during OBS Studio screen recording and reduces initial workspace bundle overhead.",
        type: "release",
        color: "#f59e0b"
    },
    {
        id: "update-serial-alerts-shortcuts",
        title: "Serial Monitor TX Bar, Burnout Alerts & Shortcuts (?)",
        tag: "WORKSPACE UX",
        date: "Today",
        unread: true,
        summary: "Send serial input directly from the bottom Serial Monitor, catch 2V+ LED overload burnout alerts, press '?' for a shortcuts cheat sheet, and see labeled Undo/Redo toasts.",
        details: "Also features 1:1 exact circuit thumbnails on the dashboard matching the preview popup and an overlap-free Schematic Mode toolbar.",
        type: "simulation",
        color: "#a855f7"
    },
    {
        id: "update-v3-major-release",
        title: "TwinLab X v3.0 // QUANTUM CORE Major Release",
        tag: "MAJOR v3.0",
        date: "Today",
        unread: true,
        summary: "Quantum leap release delivering Tinkercad-grade interactivity, Virtual IoT cloud networking, physics overload engine, and C++ library suite.",
        details: "Full parity with Autodesk Tinkercad Circuits combined with advanced virtual ESP32 networking, live MQTT telemetry streams, and realistic electronic burnout alerts.",
        type: "release",
        color: "#FF8A00"
    },
    {
        id: "update-tinkercad-breadboard-wire",
        title: "Tinkercad Breadboard & Wire Highlighting",
        tag: "CAD ENGINE",
        date: "Today",
        unread: true,
        summary: "Hovering any breadboard hole illuminates all 5 vertical column pins in Tinkercad green (#22c55e) with underlying copper strip continuity. Full 30-pin continuous power bus rail lighting.",
        details: "Wires now feature radiant hover/selection halo glows, real-time voltage/current net inspection badges, and instant keyboard recoloring shortcuts (Keys 1 through 9).",
        type: "simulation",
        color: "#22c55e"
    },
    {
        id: "update-virtual-iot-cloud",
        title: "Virtual IoT & Network Cloud Simulation",
        tag: "IOT & CLOUD",
        date: "Today",
        unread: true,
        summary: "Simulated TCP/IP Wi-Fi stack for ESP32 and Raspberry Pi Pico with real-time WebServer endpoints, local IP leasing (192.168.1.105), and MQTT Broker telemetry streams.",
        details: "Dedicated 'IoT Cloud' studio panel accessible in 1-click directly from the topbar featuring live Wi-Fi signal monitor, virtual HTTP browser, and interactive gauges.",
        type: "iot",
        color: "#06b6d4"
    },
    {
        id: "update-electrical-burnout-physics",
        title: "Electrical Physics & Overload Burnout Alerts",
        tag: "PHYSICS",
        date: "Today",
        unread: true,
        summary: "Overcurrent and overload physics simulator. Connecting LEDs directly to 9V/5V rails without current-limiting resistors triggers explosive burnout alerts and physical component smoke states.",
        details: "Includes real-time diode reverse-bias checks, Ohm's law series resistance calculation, and dynamic power budget diagnostics.",
        type: "physics",
        color: "#ef4444"
    },
    {
        id: "update-cpp-libraries-runtime",
        title: "C++ Firmware Library Transpiler v3.0",
        tag: "FIRMWARE",
        date: "Today",
        unread: true,
        summary: "Native browser transpilation for <Servo.h> (live horn rotation), <LiquidCrystal_I2C.h> & <LiquidCrystal.h> (live 16x2 text), <WiFi.h>, and <PubSubClient.h>.",
        details: "One-click example sketch loader in the code editor filebar allows instant flashing of servo sweeps, LCD counters, and IoT telemetry without local toolchains.",
        type: "code",
        color: "#a855f7"
    }
];

export function NotificationsModal({ isOpen, onClose, onUnreadChange }) {
    const [readIds, setReadIds] = useState(() => {
        try {
            const saved = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    });

    const markAllAsRead = () => {
        const allIds = SESSION_UPDATES.map(u => u.id);
        setReadIds(allIds);
        try {
            localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(allIds));
            window.dispatchEvent(new CustomEvent("twinlab:notifications_updated"));
        } catch (e) {}
        onUnreadChange && onUnreadChange(0);
    };

    const markSingleAsRead = (id) => {
        if (!readIds.includes(id)) {
            const updated = [...readIds, id];
            setReadIds(updated);
            try {
                localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(updated));
                window.dispatchEvent(new CustomEvent("twinlab:notifications_updated"));
            } catch (e) {}
            onUnreadChange && onUnreadChange(SESSION_UPDATES.length - updated.length);
        }
    };

    const unreadCount = SESSION_UPDATES.filter(u => !readIds.includes(u.id)).length;

    return (
        <AnimatePresence>
            {isOpen && (
            <motion.div className="notif-dropdown-backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                <motion.div 
                    className="notif-dropdown-menu"
                    onClick={(e) => e.stopPropagation()}
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                >
                    {/* Header */}
                    <div className="notif-header">
                        <div className="notif-header-title">
                            <i className="ri-notification-3-line" />
                            <span>System Updates & Changelog</span>
                            {unreadCount > 0 && (
                                <span className="notif-unread-pill font-mono">{unreadCount} New</span>
                            )}
                        </div>
                        <div className="notif-header-actions">
                            {unreadCount > 0 && (
                                <button type="button" className="notif-mark-all-btn" onClick={markAllAsRead}>
                                    Mark as read
                                </button>
                            )}
                            <button type="button" className="notif-close-btn" onClick={onClose}>
                                <i className="ri-close-line" />
                            </button>
                        </div>
                    </div>

                    {/* Updates List */}
                    <div className="notif-list">
                        {SESSION_UPDATES.map((item) => {
                            const isRead = readIds.includes(item.id);
                            return (
                                <div 
                                    key={item.id} 
                                    className={`notif-item ${isRead ? "read" : "unread"}`}
                                    onClick={() => markSingleAsRead(item.id)}
                                >
                                    <div className="notif-item-left">
                                        {/* Visual Simulation Thumbnail */}
                                        <div className="notif-sim-thumb" style={{ borderColor: `${item.color}40` }}>
                                            {item.type === "simulation" && (
                                                <svg viewBox="0 0 40 40" className="thumb-svg">
                                                    <rect x="6" y="10" width="28" height="20" rx="3" fill="#18181b" stroke="#3b82f6" strokeWidth="1.2" />
                                                    <circle cx="20" cy="20" r="5" fill="#10b981" />
                                                    <path d="M 6 20 L 15 20 M 25 20 L 34 20" stroke="#10b981" strokeWidth="1.5" strokeDasharray="2 2" />
                                                </svg>
                                            )}
                                            {item.type === "servo" && (
                                                <svg viewBox="0 0 40 40" className="thumb-svg">
                                                    <rect x="8" y="12" width="24" height="20" rx="3" fill="#0284c7" />
                                                    <circle cx="20" cy="22" r="6" fill="#0369a1" />
                                                    <line x1="20" y1="22" x2="20" y2="8" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                                                </svg>
                                            )}
                                            {item.type === "theme" && (
                                                <svg viewBox="0 0 40 40" className="thumb-svg">
                                                    <circle cx="20" cy="20" r="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
                                                    <path d="M 20 6 A 14 14 0 0 1 20 34 Z" fill="#0f172a" />
                                                </svg>
                                            )}
                                            {item.type === "inspector" && (
                                                <svg viewBox="0 0 40 40" className="thumb-svg">
                                                    <rect x="4" y="8" width="32" height="10" rx="2" fill="#1e293b" />
                                                    <rect x="4" y="22" width="32" height="10" rx="2" fill="#0284c7" />
                                                </svg>
                                            )}
                                        </div>
                                    </div>

                                    <div className="notif-item-content">
                                        <div className="notif-row-top">
                                            <span className="notif-tag font-mono" style={{ color: item.color }}>{item.tag}</span>
                                            <span className="notif-date">{item.date}</span>
                                        </div>
                                        <h4 className="notif-title">{item.title}</h4>
                                        <p className="notif-summary">{item.summary}</p>
                                        <p className="notif-details">{item.details}</p>
                                    </div>

                                    {!isRead && <span className="notif-unread-dot" />}
                                </div>
                            );
                        })}
                    </div>
                </motion.div>
            </motion.div>
            )}
        </AnimatePresence>
    );
}

export default NotificationsModal;
