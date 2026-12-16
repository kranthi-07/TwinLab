import "./SchematicView.css";
import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
    calculateSchematicLayout, 
    mapWiresToSchematicNets,
    getSchematicTerminalWorldPos,
    getDynamicSchematicSpec
} from "./schematicLayout";

function SchematicView({
    components = [],
    wires = [],
    simulationResult = {},
    isVisible = true,
    selectedId: externalSelectedId,
    onSelectComponent,
    projectName = "Project - 1",
    zoom: externalZoom,
    onUpdateZoom,
    onClose
}) {
    // -------------------------------------------------------------
    // 1. ZOOM & PAN STATE
    // -------------------------------------------------------------
    const [internalZoom, setInternalZoom] = useState(1);
    const zoom = externalZoom !== undefined ? externalZoom : internalZoom;

    const setZoom = (valOrFn) => {
        const nextVal = typeof valOrFn === "function" ? valOrFn(zoom) : valOrFn;
        const clamped = Math.max(0.35, Math.min(2.5, +(nextVal).toFixed(2)));
        if (onUpdateZoom) {
            onUpdateZoom(clamped);
        } else {
            setInternalZoom(clamped);
        }
    };

    const [pan, setPan] = useState({ x: 60, y: 60 });
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState({ x: 0, y: 0 });

    const containerRef = useRef(null);

    // -------------------------------------------------------------
    // 2. SCHEMATIC POSITIONS & ROTATIONS (Auto-Arranged & Draggable)
    // -------------------------------------------------------------
    const [schematicPositions, setSchematicPositions] = useState(() => {
        try {
            const saved = sessionStorage.getItem(`twinlab_sch_pos_${projectName}`);
            if (saved) return JSON.parse(saved);
        } catch (_) {}
        return calculateSchematicLayout(components);
    });

    const [schematicRotations, setSchematicRotations] = useState({});
    const [isGridSnapEnabled, setIsGridSnapEnabled] = useState(true);
    const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
    const [isBomOpen, setIsBomOpen] = useState(false);

    // Selected symbol ID
    const [localSelectedId, setLocalSelectedId] = useState(null);
    const activeSelectedId = externalSelectedId !== undefined ? externalSelectedId : localSelectedId;

    // Filter out breadboards for schematic display
    const visibleComponents = useMemo(() => {
        return components.filter(c => !c.type?.startsWith("breadboard"));
    }, [components]);

    // Save positions to session cache (debounced so dragging stays 60fps)
    useEffect(() => {
        const timer = setTimeout(() => {
            try {
                sessionStorage.setItem(`twinlab_sch_pos_${projectName}`, JSON.stringify(schematicPositions));
            } catch (_) {}
        }, 300);
        return () => clearTimeout(timer);
    }, [schematicPositions, projectName]);

    // Ensure all visible components have a schematic position
    useEffect(() => {
        setSchematicPositions(prev => {
            const updated = { ...prev };
            let hasChange = false;
            visibleComponents.forEach(c => {
                if (!updated[c.id]) {
                    updated[c.id] = { x: c.x || 140, y: c.y || 120 };
                    hasChange = true;
                }
            });
            return hasChange ? updated : prev;
        });
    }, [visibleComponents]);

    // Auto-arrange handler
    const handleTidySchematic = useCallback(() => {
        const layout = calculateSchematicLayout(components);
        setSchematicPositions(layout);
        setPan({ x: 60, y: 60 });
        setZoom(1);
    }, [components]);

    // Rotate selected symbol by 90°
    const handleRotateSymbol = useCallback((idToRotate) => {
        const targetId = idToRotate || activeSelectedId;
        if (!targetId) return;
        setSchematicRotations(prev => ({
            ...prev,
            [targetId]: ((prev[targetId] || 0) + 90) % 360
        }));
    }, [activeSelectedId]);

    // Keyboard Shortcuts: 'R' to rotate, Esc to exit, Fit view
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (!isVisible) return;
            if (["INPUT", "TEXTAREA"].includes(e.target?.tagName)) return;
            if (e.key === "r" || e.key === "R") {
                e.preventDefault();
                handleRotateSymbol();
            } else if (e.key === "Escape") {
                if (isBomOpen) {
                    setIsBomOpen(false);
                } else if (isExportMenuOpen) {
                    setIsExportMenuOpen(false);
                } else if (localSelectedId) {
                    setLocalSelectedId(null);
                }
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isVisible, handleRotateSymbol, isBomOpen, isExportMenuOpen, localSelectedId]);

    // -------------------------------------------------------------
    // 3. INTERACTIVE DRAGGING OF SCHEMATIC SYMBOLS
    // -------------------------------------------------------------
    const [draggingSymbol, setDraggingSymbol] = useState(null); // { id, startMouseX, startMouseY, startX, startY }

    const handleSymbolMouseDown = (e, comp) => {
        e.stopPropagation();
        setLocalSelectedId(comp.id);
        if (onSelectComponent) onSelectComponent(comp.id);

        const currentPos = schematicPositions[comp.id] || { x: comp.x || 0, y: comp.y || 0 };
        setDraggingSymbol({
            id: comp.id,
            startMouseX: e.clientX,
            startMouseY: e.clientY,
            startX: currentPos.x,
            startY: currentPos.y
        });
    };

    // Global canvas pan handler + empty-space deselect
    const handleCanvasMouseDown = (e) => {
        if (e.target.closest(".schematic-toolbar, .bom-drawer-wrapper, .schematic-title-block")) return;
        setLocalSelectedId(null);
        if (onSelectComponent) onSelectComponent(null);
        setIsPanning(true);
        setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    };

    const handleMouseMove = (e) => {
        if (draggingSymbol) {
            const dx = (e.clientX - draggingSymbol.startMouseX) / zoom;
            const dy = (e.clientY - draggingSymbol.startMouseY) / zoom;
            let nextX = draggingSymbol.startX + dx;
            let nextY = draggingSymbol.startY + dy;

            if (isGridSnapEnabled) {
                nextX = Math.round(nextX / 20) * 20;
                nextY = Math.round(nextY / 20) * 20;
            }

            setSchematicPositions(prev => ({
                ...prev,
                [draggingSymbol.id]: { x: nextX, y: nextY }
            }));
        } else if (isPanning) {
            setPan({
                x: e.clientX - panStart.x,
                y: e.clientY - panStart.y
            });
        }
    };

    const handleMouseUp = () => {
        setIsPanning(false);
        setDraggingSymbol(null);
    };

    // Wheel zoom
    const handleWheel = (e) => {
        e.preventDefault();
        const zoomDelta = e.deltaY < 0 ? 0.08 : -0.08;
        setZoom(prev => prev + zoomDelta);
    };

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        el.addEventListener("wheel", handleWheel, { passive: false });
        return () => el.removeEventListener("wheel", handleWheel);
    }, []);

    // -------------------------------------------------------------
    // 4. COMPUTED SCHEMATIC NETLINES (Orthogonal Wires)
    // -------------------------------------------------------------
    const schematicNets = useMemo(() => {
        return mapWiresToSchematicNets(components, wires, schematicPositions, schematicRotations);
    }, [components, wires, schematicPositions, schematicRotations]);

    // -------------------------------------------------------------
    // 5. EXPORT UTILITIES (SVG, PNG, Print / PDF, Netlist, BOM)
    // -------------------------------------------------------------
    const exportSchematicSvg = () => {
        const svgEl = document.querySelector(".schematic-svg-viewport");
        if (!svgEl) return;
        const svgData = new XMLSerializer().serializeToString(svgEl);
        const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}_Schematic.svg`;
        a.click();
        URL.revokeObjectURL(url);
        setIsExportMenuOpen(false);
    };

    const exportSchematicPng = () => {
        const svgEl = document.querySelector(".schematic-svg-viewport");
        if (!svgEl) return;
        const svgData = new XMLSerializer().serializeToString(svgEl);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const img = new Image();
        const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(svgBlob);
        img.onload = () => {
            canvas.width = (svgEl.clientWidth || 1920) * 2;
            canvas.height = (svgEl.clientHeight || 1080) * 2;
            ctx.scale(2, 2);
            ctx.drawImage(img, 0, 0);
            URL.revokeObjectURL(url);
            const pngUrl = canvas.toDataURL("image/png");
            const a = document.createElement("a");
            a.href = pngUrl;
            a.download = `${projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}_Schematic.png`;
            a.click();
        };
        img.src = url;
        setIsExportMenuOpen(false);
    };

    const handlePrintPdf = () => {
        setIsExportMenuOpen(false);
        window.print();
    };

    // Generate Bill of Materials (BOM)
    const bomItems = useMemo(() => {
        const groups = {};
        visibleComponents.forEach((c) => {
            let key = c.type;
            let rating = "";
            let desc = "";

            if (c.type === "resistor") {
                const r = c.resistance || 220;
                const rStr = r >= 1e6 ? `${r / 1e6}MΩ` : r >= 1e3 ? `${r / 1e3}kΩ` : `${r}Ω`;
                rating = `${rStr} • 1/4W Metal Film`;
                desc = "Through-Hole Resistor";
                key = `resistor_${r}`;
            } else if (c.type === "capacitor-ceramic") {
                rating = `${c.capacitance || "100nF"} • 50V`;
                desc = "Ceramic Disc Capacitor";
                key = `cap_${c.capacitance}`;
            } else if (c.type === "capacitor-electrolytic") {
                rating = `${c.capacitance || "10µF"} • 50V Polarized`;
                desc = "Aluminum Electrolytic Capacitor";
                key = `cap_elec_${c.capacitance}`;
            } else if (c.type === "led") {
                rating = `${c.color || "Red"} • 2.05V / 25mA`;
                desc = "5mm Diffused Through-Hole LED";
                key = `led_${c.color}`;
            } else if (c.type === "battery-9v") {
                rating = `${c.voltage != null ? c.voltage : 9}V DC`;
                desc = "DC Power Supply / 9V Battery";
                key = `bat_${c.voltage}`;
            } else if (c.type === "battery-coin") {
                rating = "3.0V DC • CR2032";
                desc = "Coin Cell Battery";
                key = "bat_coin";
            } else if (c.type === "battery-aa" || c.type === "battery-aaa") {
                rating = `${c.voltage != null ? c.voltage : 3}V DC`;
                desc = `${c.type === "battery-aaa" ? "AAA" : "AA"} Battery Pack`;
                key = `bat_${c.type}`;
            } else if (c.type === "motor-dc") {
                rating = "3V-6V DC • 12,500 RPM";
                desc = "130 Cylindrical DC Hobby Motor";
                key = "motor_dc";
            } else if (c.type === "motor-geared" || c.type === "motor-bo") {
                rating = "3V-6V DC • TT BO Dual Shaft";
                desc = "TT Gearbox BO DC Motor (Yellow)";
                key = "motor_geared";
            } else if (c.type === "servo-sg90") {
                rating = "4.8V-6V • 180° Micro Servo";
                desc = "TowerPro SG90 Mini Servo";
                key = "servo";
            } else if (c.type === "potentiometer") {
                rating = "10kΩ Linear";
                desc = "Rotary Potentiometer";
                key = "pot";
            } else if (c.type === "buzzer") {
                rating = "3V-12V • 2.4kHz";
                desc = "Active Piezo Transducer";
                key = "buzzer";
            } else if (c.type === "arduino-uno") {
                rating = "16MHz ATmega328P • 5V";
                desc = "Arduino Uno R3 Microcontroller";
                key = "arduino";
            } else {
                rating = "-";
                desc = c.name || c.type;
            }

            if (!groups[key]) {
                groups[key] = {
                    key,
                    desc,
                    rating,
                    type: c.type,
                    designators: [c.designator || c.name || c.id],
                    count: 1
                };
            } else {
                groups[key].designators.push(c.designator || c.name || c.id);
                groups[key].count += 1;
            }
        });
        return Object.values(groups);
    }, [visibleComponents]);

    const exportBomCsv = () => {
        const headers = ["Item", "Reference Designators", "Description", "Value / Rating", "Quantity"];
        const rows = bomItems.map((item, idx) => [
            idx + 1,
            `"${item.designators.join(", ")}"`,
            `"${item.desc}"`,
            `"${item.rating}"`,
            item.count
        ]);
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}_BOM.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportNetlist = () => {
        let netText = `* SPICE Netlist generated by TwinLab EDA\n* Project: ${projectName}\n* Date: ${new Date().toLocaleString()}\n\n`;
        visibleComponents.forEach((c) => {
            const des = c.designator || c.name || c.id;
            if (c.type === "resistor") {
                netText += `${des} N_${c.id}_1 N_${c.id}_2 ${c.resistance || 220}\n`;
            } else if (c.type === "capacitor-ceramic") {
                netText += `${des} N_${c.id}_1 N_${c.id}_2 ${c.capacitance || "100nF"}\n`;
            } else if (c.type === "battery-9v") {
                netText += `${des} N_${c.id}_POS N_${c.id}_NEG DC ${c.voltage != null ? c.voltage : 9}V\n`;
            } else if (c.type === "led") {
                netText += `${des} N_${c.id}_ANODE N_${c.id}_CATHODE DIODE_LED_${c.color || "RED"}\n`;
            } else {
                netText += `* ${des} (${c.type})\n`;
            }
        });
        netText += "\n.end\n";

        const blob = new Blob([netText], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}.net`;
        a.click();
        URL.revokeObjectURL(url);
        setIsExportMenuOpen(false);
    };

    // -------------------------------------------------------------
    // 6. RENDER
    // -------------------------------------------------------------
    return (
        <div 
            className="schematic-view-container" 
            ref={containerRef}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
        >
            {/* ============================================================
               ENGINEERING SCHEMATIC TOP TOOLBAR
            ============================================================ */}
            <header className="schematic-toolbar">
                <div className="toolbar-left">
                    {/* Back to Circuit Button */}
                    <button
                        type="button"
                        className="schematic-exit-btn"
                        onClick={onClose}
                        title="Return to Realistic Circuit Simulation Workspace"
                    >
                        <i className="ri-arrow-left-line"></i>
                        <span>Circuit View</span>
                    </button>

                    <div className="toolbar-sub-divider"></div>

                    <div className="schematic-badge">
                        <i className="ri-git-branch-line"></i>
                        <span>IEEE Schematic Mode</span>
                    </div>

                    <span className="schematic-proj-name font-mono">{projectName}</span>
                </div>

                <div className="toolbar-center">
                    {/* Rotate Selected Symbol Button */}
                    <button 
                        type="button"
                        className={`schematic-ui-btn ${activeSelectedId ? "active-accent" : ""}`}
                        onClick={() => handleRotateSymbol()}
                        disabled={!activeSelectedId}
                        title="Rotate Selected Symbol 90° (R)"
                    >
                        <i className="ri-refresh-line"></i>
                        <span>Rotate 90°</span>
                        <kbd className="sch-kbd-chip font-mono">R</kbd>
                    </button>

                    {/* Tidy / Auto-Arrange Layout */}
                    <button 
                        type="button"
                        className="schematic-ui-btn"
                        onClick={handleTidySchematic}
                        title="Auto-Arrange Symbols into Clean IEEE Engineering Columns"
                    >
                        <i className="ri-magic-line"></i>
                        <span>Tidy Schematic</span>
                    </button>

                    {/* Snap to Grid Toggle */}
                    <button 
                        type="button"
                        className={`schematic-ui-btn ${isGridSnapEnabled ? "active" : ""}`}
                        onClick={() => setIsGridSnapEnabled(prev => !prev)}
                        title="Toggle 20px Blueprint Grid Snapping"
                    >
                        <i className="ri-grid-line"></i>
                        <span>Snap {isGridSnapEnabled ? "ON" : "OFF"}</span>
                    </button>
                </div>

                <div className="toolbar-right">
                    {/* Zoom Quick Pill */}
                    <div className="sch-zoom-cluster">
                        <button 
                            type="button"
                            className="sch-zoom-btn"
                            onClick={() => setZoom(prev => prev - 0.1)}
                            title="Zoom Out (-)"
                        >
                            <i className="ri-subtract-line"></i>
                        </button>
                        <button 
                            type="button"
                            className="sch-zoom-label font-mono"
                            onClick={() => { setZoom(1); setPan({ x: 60, y: 60 }); }}
                            title="Reset Zoom to 100%"
                        >
                            {Math.round(zoom * 100)}%
                        </button>
                        <button 
                            type="button"
                            className="sch-zoom-btn"
                            onClick={() => setZoom(prev => prev + 0.1)}
                            title="Zoom In (+)"
                        >
                            <i className="ri-add-line"></i>
                        </button>
                    </div>

                    {/* Bill of Materials (BOM) Drawer Toggle */}
                    <button 
                        type="button"
                        className={`schematic-ui-btn ${isBomOpen ? "active" : ""}`}
                        onClick={() => setIsBomOpen(!isBomOpen)}
                        title="View Schematic Bill of Materials (BOM)"
                    >
                        <i className="ri-file-list-3-line"></i>
                        <span>BOM ({visibleComponents.length})</span>
                    </button>

                    {/* Export Dropdown Menu */}
                    <div className="sch-export-wrap">
                        <button 
                            type="button"
                            className={`schematic-ui-btn primary-export-btn ${isExportMenuOpen ? "active" : ""}`}
                            onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                            title="Export Schematic Diagram"
                        >
                            <i className="ri-download-2-line"></i>
                            <span>Export</span>
                            <i className="ri-arrow-down-s-line"></i>
                        </button>

                        <AnimatePresence>
                            {isExportMenuOpen && (
                                <motion.div 
                                    className="sch-export-popover"
                                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                                    transition={{ duration: 0.14 }}
                                >
                                    <button type="button" className="sch-popover-item" onClick={exportSchematicSvg}>
                                        <i className="ri-file-code-line"></i>
                                        <div>
                                            <strong>Export SVG (Vector)</strong>
                                            <span>Resolution-independent blueprint</span>
                                        </div>
                                    </button>
                                    <button type="button" className="sch-popover-item" onClick={exportSchematicPng}>
                                        <i className="ri-image-line"></i>
                                        <div>
                                            <strong>Export PNG (Image)</strong>
                                            <span>High-res 2X raster diagram</span>
                                        </div>
                                    </button>
                                    <button type="button" className="sch-popover-item" onClick={handlePrintPdf}>
                                        <i className="ri-printer-line"></i>
                                        <div>
                                            <strong>Print / Save as PDF</strong>
                                            <span>Ready for lab reports and A4 printing</span>
                                        </div>
                                    </button>
                                    <div className="sch-popover-divider"></div>
                                    <button type="button" className="sch-popover-item" onClick={exportNetlist}>
                                        <i className="ri-cpu-line"></i>
                                        <div>
                                            <strong>SPICE Netlist (.net)</strong>
                                            <span>Textual wire connection netlist</span>
                                        </div>
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </header>

            {/* ============================================================
               INTERACTIVE SVG SCHEMATIC CANVAS
            ============================================================ */}
            <svg 
                className="schematic-svg-viewport"
                width="100%"
                height="100%"
            >
                <defs>
                    {/* Standard Blueprint Grid (20px minor, 100px major) */}
                    <pattern id="schematic-grid-small" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(56, 189, 248, 0.08)" strokeWidth="0.8" />
                    </pattern>
                    <pattern id="schematic-grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
                        <rect width="100" height="100" fill="url(#schematic-grid-small)" />
                        <path d="M 100 0 L 0 0 0 100" fill="none" stroke="rgba(56, 189, 248, 0.18)" strokeWidth="1.2" />
                    </pattern>

                    {/* Arrow Marker for Light Rays and Wipers */}
                    <marker id="sch-arrow-marker" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 1 L 8 5 L 0 9 z" fill="#38bdf8" />
                    </marker>
                    <marker id="sch-arrow-amber" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 1 L 8 5 L 0 9 z" fill="#f59e0b" />
                    </marker>
                </defs>

                {/* Grid Background */}
                <rect width="100%" height="100%" fill="url(#schematic-grid-major)" />

                {/* Transform Group (Zoom & Pan) */}
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                    
                    {/* ========================================================
                        1. SCHEMATIC WIRES (Orthogonal Netlines with Junction Dots)
                    ======================================================== */}
                    <g className="schematic-nets-layer">
                        {schematicNets.map((net) => {
                            if (!net || !net.pathD) return null;
                            return (
                                <g key={net.id} className="schematic-wire-group">
                                    {/* Orthogonal Netline */}
                                    <path 
                                        d={net.pathD}
                                        fill="none"
                                        stroke={net.color || "#38bdf8"}
                                        strokeWidth="2.4"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="schematic-netline"
                                    />
                                    {/* Solder Junction Terminal Dots */}
                                    <circle cx={net.start.x} cy={net.start.y} r="3.5" fill="#38bdf8" className="sch-terminal-dot" />
                                    <circle cx={net.end.x} cy={net.end.y} r="3.5" fill="#38bdf8" className="sch-terminal-dot" />
                                </g>
                            );
                        })}
                    </g>

                    {/* ========================================================
                        2. SCHEMATIC COMPONENT SYMBOLS (IEEE Standards)
                    ======================================================== */}
                    <g className="schematic-components-layer">
                        {visibleComponents.map((c) => {
                            const isSelected = activeSelectedId === c.id;
                            const pos = schematicPositions[c.id] || { x: c.x || 100, y: c.y || 100 };
                            const rot = (schematicRotations[c.id] || c.rotation || 0) % 360;
                            const des = c.designator || c.name || c.id;

                            return (
                                <g 
                                    key={c.id} 
                                    className={`schematic-symbol-item ${isSelected ? "selected" : ""}`}
                                    transform={`translate(${pos.x}, ${pos.y}) rotate(${rot})`}
                                    onMouseDown={(e) => handleSymbolMouseDown(e, c)}
                                    style={{ cursor: "move" }}
                                >
                                    {/* Bounding Halo & Component Name Badge when Selected */}
                                    {isSelected && (() => {
                                        const displayName = c.name || c.designator || c.type || "Component";
                                        const pillW = Math.max(84, Math.min(240, displayName.length * 7.2 + 22));
                                        return (
                                            <>
                                                <rect 
                                                    x="-14" 
                                                    y="-26" 
                                                    width="92" 
                                                    height="52" 
                                                    rx="6" 
                                                    fill="rgba(255, 138, 0, 0.12)" 
                                                    stroke="#FF8A00" 
                                                    strokeWidth="1.5"
                                                    strokeDasharray="4 3"
                                                />
                                                <g transform={`translate(32, -38) rotate(${-rot})`} style={{ pointerEvents: "none" }}>
                                                    <rect
                                                        x={-pillW / 2}
                                                        y="-20"
                                                        width={pillW}
                                                        height="22"
                                                        rx="6"
                                                        fill="#0f172a"
                                                        stroke="#FF8A00"
                                                        strokeWidth="1.2"
                                                    />
                                                    <text
                                                        x="0"
                                                        y="-5.5"
                                                        textAnchor="middle"
                                                        fill="#f8fafc"
                                                        fontSize="10.5"
                                                        fontWeight="700"
                                                        fontFamily="Inter, system-ui, sans-serif"
                                                    >
                                                        {displayName}
                                                    </text>
                                                </g>
                                            </>
                                        );
                                    })()}

                                    {/* ---------------- A. RESISTOR ---------------- */}
                                    {c.type === "resistor" && (() => {
                                        const r = c.resistance || 220;
                                        const rStr = r >= 1e6 ? `${r / 1e6}MΩ` : r >= 1e3 ? `${r / 1e3}kΩ` : `${r}Ω`;

                                        return (
                                            <g className="sym-resistor">
                                                <path 
                                                    d="M 0 0 L 14 0 L 18 -9 L 26 9 L 34 -9 L 42 9 L 50 -9 L 54 0 L 64 0" 
                                                    fill="none" 
                                                    stroke={isSelected ? "#FF8A00" : "#f8fafc"} 
                                                    strokeWidth="2.2" 
                                                    strokeLinecap="round" 
                                                    strokeLinejoin="round" 
                                                />
                                                <circle cx="0" cy="0" r="3" fill="#38bdf8" />
                                                <circle cx="64" cy="0" r="3" fill="#38bdf8" />
                                                <text x="32" y="-14" textAnchor="middle" className="sch-ref-des">{des}</text>
                                                <text x="32" y="22" textAnchor="middle" className="sch-val-label">{rStr}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- B. CERAMIC CAPACITOR ---------------- */}
                                    {(c.type === "capacitor-ceramic" || c.type === "capacitor") && (
                                        <g className="sym-capacitor">
                                            <line x1="0" y1="16" x2="6" y2="16" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <line x1="6" y1="4" x2="6" y2="28" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.6" strokeLinecap="round" />
                                            <line x1="10" y1="4" x2="10" y2="28" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.6" strokeLinecap="round" />
                                            <line x1="10" y1="16" x2="16" y2="16" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <circle cx="0" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="16" cy="16" r="3" fill="#38bdf8" />
                                            <text x="8" y="-4" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="8" y="40" textAnchor="middle" className="sch-val-label">{c.capacitance || "100nF"}</text>
                                        </g>
                                    )}

                                    {/* ---------------- C. ELECTROLYTIC CAPACITOR ---------------- */}
                                    {(c.type === "capacitor-electrolytic" || c.type === "capacitor-elec") && (
                                        <g className="sym-capacitor-elec">
                                            <line x1="0" y1="0" x2="6" y2="0" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <line x1="6" y1="-10" x2="6" y2="10" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" />
                                            <text x="3" y="-12" fontSize="9" fill="#ef4444" fontWeight="bold">+</text>
                                            <path d="M 12 -10 C 9 -5, 9 5, 12 10" fill="none" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
                                            <line x1="10" y1="0" x2="16" y2="0" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <circle cx="0" cy="0" r="3.5" fill="#38bdf8" />
                                            <circle cx="16" cy="0" r="3.5" fill="#38bdf8" />
                                            <text x="8" y="-18" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="8" y="24" textAnchor="middle" className="sch-val-label">{c.capacitance || "10µF"}</text>
                                        </g>
                                    )}

                                    {/* ---------------- D. LED (LIGHT EMITTING DIODE) ---------------- */}
                                    {c.type === "led" && (() => {
                                        const isLit = Boolean(simulationResult?.ledStates?.[c.id]?.isOn);

                                        return (
                                            <g className="sym-led">
                                                <line x1="0" y1="0" x2="4" y2="0" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                                <polygon 
                                                    points="4,-8 14,0 4,8" 
                                                    fill={isLit ? (c.color || "#ef4444") : "rgba(255, 255, 255, 0.15)"} 
                                                    stroke={isSelected ? "#FF8A00" : (c.color || "#ef4444")} 
                                                    strokeWidth="2" 
                                                />
                                                <line x1="14" y1="-8" x2="14" y2="8" stroke={isSelected ? "#FF8A00" : (c.color || "#ef4444")} strokeWidth="2.4" strokeLinecap="round" />
                                                <line x1="14" y1="0" x2="16" y2="0" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                                {/* Light Rays */}
                                                <line x1="11" y1="-10" x2="15" y2="-15" stroke={c.color || "#ef4444"} strokeWidth="1.5" markerEnd="url(#sch-arrow-marker)" />
                                                <line x1="15" y1="-7" x2="19" y2="-12" stroke={c.color || "#ef4444"} strokeWidth="1.5" markerEnd="url(#sch-arrow-marker)" />
                                                <circle cx="0" cy="0" r="3" fill="#38bdf8" />
                                                <circle cx="16" cy="0" r="3" fill="#38bdf8" />
                                                <text x="8" y="-18" textAnchor="middle" className="sch-ref-des">{des}</text>
                                                <text x="8" y="20" textAnchor="middle" className="sch-val-label">{c.color || "LED"}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- E. 9V BATTERY ---------------- */}
                                    {(c.type === "battery-9v" || c.type === "battery") && (
                                        <g className="sym-battery">
                                            <line x1="24" y1="-14" x2="24" y2="10" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2" />
                                            <line x1="72" y1="-14" x2="72" y2="10" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2" />
                                            <line x1="48" y1="10" x2="72" y2="10" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="24" y1="10" x2="40" y2="10" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="48" y1="2" x2="48" y2="18" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
                                            <line x1="40" y1="5" x2="40" y2="15" stroke="#f8fafc" strokeWidth="4.5" strokeLinecap="round" />
                                            <text x="52" y="0" className="sch-polarity">+</text>
                                            <text x="34" y="0" className="sch-polarity">−</text>
                                            <circle cx="24" cy="-14" r="3.5" fill="#38bdf8" />
                                            <circle cx="72" cy="-14" r="3.5" fill="#38bdf8" />
                                            <text x="48" y="-22" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="48" y="32" textAnchor="middle" className="sch-val-label">{c.voltage != null ? `${c.voltage}V` : "9V"}</text>
                                        </g>
                                    )}

                                    {/* ---------------- F. AA / AAA / COIN BATTERIES ---------------- */}
                                    {(c.type === "battery-aa" || c.type === "battery-aaa" || c.type === "battery-coin") && (() => {
                                        const isCoin = c.type === "battery-coin";
                                        const negX = isCoin ? 16 : 20;
                                        const posX = isCoin ? 48 : 76;
                                        const leadY = isCoin ? 32 : -14;
                                        const midX = (posX + negX) / 2;

                                        return (
                                            <g className="sym-battery-cells">
                                                <line x1={negX} y1={leadY} x2={negX} y2={leadY + 18} stroke="#f8fafc" strokeWidth="2" />
                                                <line x1={posX} y1={leadY} x2={posX} y2={leadY + 18} stroke="#f8fafc" strokeWidth="2" />
                                                <line x1={negX} y1={leadY + 18} x2={midX - 6} y2={leadY + 18} stroke="#f8fafc" strokeWidth="2" />
                                                <line x1={midX + 6} y1={leadY + 18} x2={posX} y2={leadY + 18} stroke="#f8fafc" strokeWidth="2" />
                                                <line x1={midX + 6} y1={leadY + 10} x2={midX + 6} y2={leadY + 26} stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" />
                                                <line x1={midX - 6} y1={leadY + 13} x2={midX - 6} y2={leadY + 23} stroke="#f8fafc" strokeWidth="4.5" strokeLinecap="round" />
                                                <text x={midX + 10} y={leadY + 14} fontSize="9" fill="#ef4444" fontWeight="bold">+</text>
                                                <text x={midX - 14} y={leadY + 14} fontSize="9" fill="#94a3b8" fontWeight="bold">−</text>
                                                <circle cx={negX} cy={leadY} r="3.5" fill="#38bdf8" />
                                                <circle cx={posX} cy={leadY} r="3.5" fill="#38bdf8" />
                                                <text x={midX} y={leadY - 6} textAnchor="middle" className="sch-ref-des">{des}</text>
                                                <text x={midX} y={leadY + 40} textAnchor="middle" className="sch-val-label">{isCoin ? "3V COIN" : "BATTERY"}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- G. MOTORS (DC & TT GEARED MOTOR) ---------------- */}
                                    {(c.type === "motor-dc" || c.type === "motor-geared" || c.type === "motor-bo") && (() => {
                                        const isGeared = c.type === "motor-geared" || c.type === "motor-bo";
                                        const isSpinning = Boolean(simulationResult?.motorStates?.[c.id]?.isSpinning);

                                        return (
                                            <g className="sym-motor">
                                                <line x1="0" y1="0" x2="8" y2="0" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                                <line x1="40" y1="0" x2="48" y2="0" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                                {/* Motor Circle */}
                                                <circle 
                                                    cx="24" 
                                                    cy="0" 
                                                    r="16" 
                                                    fill={isSpinning ? "rgba(56, 189, 248, 0.15)" : "rgba(15, 23, 42, 0.9)"} 
                                                    stroke={isSelected ? "#FF8A00" : "#38bdf8"} 
                                                    strokeWidth="2.4" 
                                                />
                                                <text x="24" y="5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#38bdf8" fontFamily="sans-serif">M</text>
                                                <text x="4" y="-4" fontSize="9" fill="#ef4444" fontWeight="bold">+</text>
                                                <text x="44" y="-4" fontSize="9" fill="#94a3b8" fontWeight="bold">−</text>
                                                <circle cx="0" cy="0" r="3.5" fill="#38bdf8" />
                                                <circle cx="48" cy="0" r="3.5" fill="#38bdf8" />
                                                <text x="24" y="-22" textAnchor="middle" className="sch-ref-des">{des}</text>
                                                <text x="24" y="28" textAnchor="middle" className="sch-val-label">{isGeared ? "TT GEARED" : "DC MOTOR"}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- H. PUSHBUTTON & SWITCHES ---------------- */}
                                    {(c.type === "button" || c.type === "pushbutton") && (
                                        <g className="sym-button">
                                            <circle cx="0" cy="0" r="3.5" fill="#38bdf8" />
                                            <circle cx="32" cy="0" r="3.5" fill="#38bdf8" />
                                            <circle cx="0" cy="32" r="3.5" fill="#38bdf8" />
                                            <circle cx="32" cy="32" r="3.5" fill="#38bdf8" />
                                            <line x1="0" y1="0" x2="0" y2="10" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="32" y1="0" x2="32" y2="10" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="-2" y1="10" x2="34" y2="10" stroke="#f8fafc" strokeWidth="2.5" />
                                            <line x1="16" y1="10" x2="16" y2="4" stroke="#f8fafc" strokeWidth="2" />
                                            <text x="16" y="-8" textAnchor="middle" className="sch-ref-des">{des}</text>
                                        </g>
                                    )}

                                    {(c.type === "slide-switch" || c.type === "switch-spdt") && (
                                        <g className="sym-switch">
                                            <circle cx="0" cy="16" r="3.5" fill="#38bdf8" />
                                            <circle cx="16" cy="16" r="3.5" fill="#38bdf8" />
                                            <circle cx="32" cy="16" r="3.5" fill="#38bdf8" />
                                            <line 
                                                x1="16" 
                                                y1="16" 
                                                x2={c.switchState === "right" ? "32" : "0"} 
                                                y2="16" 
                                                stroke={isSelected ? "#FF8A00" : "#f8fafc"} 
                                                strokeWidth="2.5" 
                                                strokeLinecap="round" 
                                            />
                                            <text x="16" y="2" textAnchor="middle" className="sch-ref-des">{des}</text>
                                        </g>
                                    )}

                                    {/* ---------------- I. POTENTIOMETER ---------------- */}
                                    {c.type === "potentiometer" && (
                                        <g className="sym-potentiometer">
                                            <path d="M 0 48 L 0 32 L 6 32 L 8 24 L 12 40 L 16 24 L 20 40 L 24 24 L 26 32 L 32 32 L 32 48" fill="none" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="16" y1="48" x2="16" y2="34" stroke="#38bdf8" strokeWidth="2" markerEnd="url(#sch-arrow-marker)" />
                                            <circle cx="0" cy="48" r="3.5" fill="#38bdf8" />
                                            <circle cx="16" cy="48" r="3.5" fill="#38bdf8" />
                                            <circle cx="32" cy="48" r="3.5" fill="#38bdf8" />
                                            <text x="16" y="14" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="16" y="62" textAnchor="middle" className="sch-val-label">10k POT</text>
                                        </g>
                                    )}

                                    {/* ---------------- J. PIEZO BUZZER ---------------- */}
                                    {c.type === "buzzer" && (
                                        <g className="sym-buzzer">
                                            <line x1="0" y1="32" x2="0" y2="20" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="16" y1="32" x2="16" y2="20" stroke="#f8fafc" strokeWidth="2.2" />
                                            <circle cx="8" cy="14" r="12" fill="rgba(15, 23, 42, 0.9)" stroke="#38bdf8" strokeWidth="2.2" />
                                            <path d="M 2 14 L 14 6 L 14 22 Z" fill="#38bdf8" />
                                            <circle cx="0" cy="32" r="3.5" fill="#38bdf8" />
                                            <circle cx="16" cy="32" r="3.5" fill="#38bdf8" />
                                            <text x="8" y="-4" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="8" y="46" textAnchor="middle" className="sch-val-label">BUZZER</text>
                                        </g>
                                    )}

                                    {/* ---------------- K. ARDUINO UNO MCU (Standard IEEE IC Box with Dual Pinout Rails) ---------------- */}
                                    {c.type === "arduino-uno" && (() => {
                                        const w = 200;
                                        const h = 360;

                                        const leftPins = [
                                            { name: "VIN", y: 44 },
                                            { name: "5V", y: 68 },
                                            { name: "3.3V", y: 92 },
                                            { name: "RESET", y: 116 },
                                            { name: "GND", y: 140 },
                                            { name: "A0", y: 180 },
                                            { name: "A1", y: 204 },
                                            { name: "A2", y: 228 },
                                            { name: "A3", y: 252 },
                                            { name: "A4", y: 276 },
                                            { name: "A5", y: 300 }
                                        ];

                                        const rightPins = [
                                            { name: "AREF", y: 36 },
                                            { name: "GND", y: 56 },
                                            { name: "13", y: 76 },
                                            { name: "12", y: 96 },
                                            { name: "~11", y: 116 },
                                            { name: "~10", y: 136 },
                                            { name: "~9", y: 156 },
                                            { name: "8", y: 176 },
                                            { name: "7", y: 196 },
                                            { name: "~6", y: 216 },
                                            { name: "~5", y: 236 },
                                            { name: "4", y: 256 },
                                            { name: "~3", y: 276 },
                                            { name: "2", y: 296 },
                                            { name: "TX>1", y: 316 },
                                            { name: "RX<0", y: 336 }
                                        ];

                                        return (
                                            <g className="sym-arduino-mcu">
                                                {/* Main IC Box */}
                                                <rect 
                                                    x="0" 
                                                    y="0" 
                                                    width={w} 
                                                    height={h} 
                                                    rx="6" 
                                                    fill="rgba(15, 23, 42, 0.94)" 
                                                    stroke={isSelected ? "#FF8A00" : "#38bdf8"} 
                                                    strokeWidth="2.2" 
                                                />
                                                {/* IC Header Notch */}
                                                <path d={`M ${w / 2 - 10} 0 C ${w / 2 - 10} 8, ${w / 2 + 10} 8, ${w / 2 + 10} 0`} fill="none" stroke="#38bdf8" strokeWidth="1.8" />
                                                {/* Labels */}
                                                <text x={w / 2} y="22" textAnchor="middle" className="sch-mcu-title font-mono">ARDUINO UNO R3</text>
                                                <text x={w / 2} y="34" textAnchor="middle" className="sch-mcu-chip font-mono">ATmega328P</text>
                                                
                                                {/* Left Pinout Rail (Power & Analog) */}
                                                {leftPins.map(p => (
                                                    <g key={p.name + p.y}>
                                                        <line x1="-14" y1={p.y} x2="0" y2={p.y} stroke="#38bdf8" strokeWidth="2" />
                                                        <circle cx="-14" cy={p.y} r="3" fill="#38bdf8" />
                                                        <text x="6" y={p.y + 4} fontSize="9.5" fill="#cbd5e1" fontWeight="600" fontFamily="monospace">{p.name}</text>
                                                    </g>
                                                ))}

                                                {/* Right Pinout Rail (Digital & Comm) */}
                                                {rightPins.map(p => (
                                                    <g key={p.name + p.y}>
                                                        <line x1={w} y1={p.y} x2={w + 14} y2={p.y} stroke="#38bdf8" strokeWidth="2" />
                                                        <circle cx={w + 14} cy={p.y} r="3" fill="#38bdf8" />
                                                        <text x={w - 6} y={p.y + 4} textAnchor="end" fontSize="9.5" fill="#cbd5e1" fontWeight="600" fontFamily="monospace">{p.name}</text>
                                                    </g>
                                                ))}

                                                <text x={w / 2} y={h - 10} textAnchor="middle" className="sch-ref-des">{des}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- L. TRANSISTORS (NPN & PNP) ---------------- */}
                                    {(c.type === "transistor" || c.type === "transistor-npn" || c.type === "transistor-pnp") && (() => {
                                        const isPnp = c.type === "transistor-pnp";
                                        return (
                                            <g className="sym-transistor">
                                                <circle cx="16" cy="8" r="16" fill="rgba(15, 23, 42, 0.9)" stroke="#38bdf8" strokeWidth="2" />
                                                <line x1="16" y1="0" x2="16" y2="16" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
                                                <line x1="16" y1="16" x2="16" y2="24" stroke="#f8fafc" strokeWidth="2" />
                                                <line x1="0" y1="16" x2="8" y2="16" stroke="#f8fafc" strokeWidth="2" />
                                                <line x1="8" y1="16" x2="16" y2="4" stroke="#f8fafc" strokeWidth="2" />
                                                <line x1="32" y1="16" x2="24" y2="16" stroke="#f8fafc" strokeWidth="2" />
                                                <line x1="24" y1="16" x2="16" y2="12" stroke="#f8fafc" strokeWidth="2" />
                                                <circle cx="0" cy="16" r="3.5" fill="#38bdf8" />
                                                <circle cx="16" cy="16" r="3.5" fill="#38bdf8" />
                                                <circle cx="32" cy="16" r="3.5" fill="#38bdf8" />
                                                <text x="16" y="-14" textAnchor="middle" className="sch-ref-des">{des}</text>
                                                <text x="16" y="38" textAnchor="middle" className="sch-val-label">{isPnp ? "PNP" : "NPN"}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- M. SENSORS (Ultrasonic HC-SR04 & PIR) ---------------- */}
                                    {(c.type === "sensor-ultrasonic" || c.type === "sensor-pir") && (() => {
                                        const isPir = c.type === "sensor-pir";
                                        const w = isPir ? 48 : 64;
                                        return (
                                            <g className="sym-sensor-module">
                                                <rect x="-8" y="-42" width={w} height="36" rx="4" fill="rgba(15, 23, 42, 0.9)" stroke="#38bdf8" strokeWidth="2" />
                                                <circle cx={isPir ? 16 : 24} cy="-24" r="9" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
                                                <text x={isPir ? 16 : 24} y="-21" textAnchor="middle" fontSize="6.5" fill="#38bdf8" fontWeight="bold">{isPir ? "PIR" : "SONAR"}</text>
                                                <circle cx="0" cy="0" r="3.5" fill="#38bdf8" />
                                                <circle cx="16" cy="0" r="3.5" fill="#38bdf8" />
                                                <circle cx="32" cy="0" r="3.5" fill="#38bdf8" />
                                                {!isPir && <circle cx="48" cy="0" r="3.5" fill="#38bdf8" />}
                                                <line x1="0" y1="-6" x2="0" y2="0" stroke="#f8fafc" strokeWidth="2" />
                                                <line x1="16" y1="-6" x2="16" y2="0" stroke="#f8fafc" strokeWidth="2" />
                                                <line x1="32" y1="-6" x2="32" y2="0" stroke="#f8fafc" strokeWidth="2" />
                                                {!isPir && <line x1="48" y1="-6" x2="48" y2="0" stroke="#f8fafc" strokeWidth="2" />}
                                                <text x={isPir ? 16 : 24} y="-48" textAnchor="middle" className="sch-ref-des">{des}</text>
                                                <text x={isPir ? 16 : 24} y="14" textAnchor="middle" className="sch-val-label">{isPir ? "HC-SR501" : "HC-SR04"}</text>
                                            </g>
                                        );
                                    })()}

                                    {/* ---------------- N. DIODES (1N4007 / 1N4148) ---------------- */}
                                    {(c.type === "diode-1n4007" || c.type === "diode-1n4148") && (
                                        <g className="sym-diode">
                                            <line x1="0" y1="16" x2="26" y2="16" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <polygon points="26,6 48,16 26,26" fill="rgba(56, 189, 248, 0.15)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2.2" />
                                            <line x1="48" y1="6" x2="48" y2="26" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.6" strokeLinecap="round" />
                                            <line x1="48" y1="16" x2="80" y2="16" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <circle cx="0" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="80" cy="16" r="3" fill="#38bdf8" />
                                            <text x="40" y="0" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="40" y="38" textAnchor="middle" className="sch-val-label">{c.type === "diode-1n4148" ? "1N4148" : "1N4007"}</text>
                                        </g>
                                    )}

                                    {/* ---------------- O. DISCRETE IEEE SYMBOLS (SPST, LDR, MOSFET, INDUCTOR, LAMP, SOLAR, RGB, RELAY, VIB, SENSORS) ---------------- */}
                                    {c.type === "switch-spst" && (
                                        <g className="sym-spst">
                                            <circle cx="0" cy="16" r="3.5" fill="#38bdf8" />
                                            <circle cx="32" cy="16" r="3.5" fill="#38bdf8" />
                                            <line x1="0" y1="16" x2="8" y2="16" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="24" y1="16" x2="32" y2="16" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="8" y1="16" x2="22" y2={c.switchState === "closed" ? "16" : "6"} stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.4" strokeLinecap="round" />
                                            <text x="16" y="0" textAnchor="middle" className="sch-ref-des">{des}</text>
                                        </g>
                                    )}

                                    {(c.type === "photoresistor" || c.type === "ldr" || c.type === "sensor-light") && (
                                        <g className="sym-ldr">
                                            <circle cx="16" cy="16" r="13" fill="rgba(15, 23, 42, 0.85)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="1.6" />
                                            <path d="M 0 16 L 6 16 L 9 11 L 13 21 L 17 11 L 21 21 L 24 16 L 32 16" fill="none" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="4" y1="2" x2="10" y2="7" stroke="#fbbf24" strokeWidth="1.4" markerEnd="url(#sch-arrow-marker)" />
                                            <line x1="10" y1="-1" x2="16" y2="4" stroke="#fbbf24" strokeWidth="1.4" markerEnd="url(#sch-arrow-marker)" />
                                            <circle cx="0" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="32" cy="16" r="3" fill="#38bdf8" />
                                            <text x="16" y="-6" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="16" y="38" textAnchor="middle" className="sch-val-label">LDR</text>
                                        </g>
                                    )}

                                    {(c.type === "mosfet-n" || c.type === "mosfet-p" || c.type === "mosfet") && (
                                        <g className="sym-mosfet">
                                            <circle cx="22" cy="16" r="15" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="1.8" />
                                            <line x1="0" y1="16" x2="14" y2="16" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="14" y1="7" x2="14" y2="25" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="18" y1="6" x2="18" y2="11" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="18" y1="13.5" x2="18" y2="18.5" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="18" y1="21" x2="18" y2="26" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="18" y1="8" x2="32" y2="8" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="32" y1="0" x2="32" y2="8" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="18" y1="16" x2="32" y2="16" stroke="#f8fafc" strokeWidth="1.8" />
                                            <line x1="18" y1="24" x2="32" y2="24" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="32" y1="16" x2="32" y2="32" stroke="#f8fafc" strokeWidth="2" />
                                            <circle cx="0" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="32" cy="0" r="3" fill="#38bdf8" />
                                            <circle cx="32" cy="32" r="3" fill="#38bdf8" />
                                            <text x="16" y="-8" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="16" y="44" textAnchor="middle" className="sch-val-label">{c.type === "mosfet-p" ? "PMOS" : "NMOS"}</text>
                                        </g>
                                    )}

                                    {c.type === "inductor" && (
                                        <g className="sym-inductor">
                                            <path d="M 0 12 L 10 12 A 5.5 6 0 0 1 21 12 A 5.5 6 0 0 1 32 12 A 5.5 6 0 0 1 43 12 A 5.5 6 0 0 1 54 12 L 64 12" fill="none" stroke={isSelected ? "#FF8A00" : "#f8fafc"} strokeWidth="2.2" />
                                            <circle cx="0" cy="12" r="3" fill="#38bdf8" />
                                            <circle cx="64" cy="12" r="3" fill="#38bdf8" />
                                            <text x="32" y="-2" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="32" y="28" textAnchor="middle" className="sch-val-label">{c.inductance || "10mH"}</text>
                                        </g>
                                    )}

                                    {c.type === "light-bulb" && (
                                        <g className="sym-lamp">
                                            <line x1="0" y1="16" x2="10" y2="16" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="38" y1="16" x2="48" y2="16" stroke="#f8fafc" strokeWidth="2.2" />
                                            <circle cx="24" cy="16" r="14" fill="rgba(250, 204, 21, 0.1)" stroke={isSelected ? "#FF8A00" : "#facc15"} strokeWidth="2.2" />
                                            <line x1="15" y1="7" x2="33" y2="25" stroke="#facc15" strokeWidth="2" />
                                            <line x1="33" y1="7" x2="15" y2="25" stroke="#facc15" strokeWidth="2" />
                                            <circle cx="0" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="48" cy="16" r="3" fill="#38bdf8" />
                                            <text x="24" y="-4" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="24" y="42" textAnchor="middle" className="sch-val-label">LAMP</text>
                                        </g>
                                    )}

                                    {c.type === "solar-panel" && (
                                        <g className="sym-solar">
                                            <rect x="6" y="-4" width="52" height="26" rx="3" fill="rgba(30, 58, 138, 0.45)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2" />
                                            <line x1="6" y1="9" x2="58" y2="9" stroke="#38bdf8" strokeWidth="1" />
                                            <line x1="23" y1="-4" x2="23" y2="22" stroke="#38bdf8" strokeWidth="1" />
                                            <line x1="41" y1="-4" x2="41" y2="22" stroke="#38bdf8" strokeWidth="1" />
                                            <line x1="16" y1="22" x2="16" y2="32" stroke="#ef4444" strokeWidth="2" />
                                            <line x1="48" y1="22" x2="48" y2="32" stroke="#94a3b8" strokeWidth="2" />
                                            <circle cx="16" cy="32" r="3" fill="#ef4444" />
                                            <circle cx="48" cy="32" r="3" fill="#38bdf8" />
                                            <text x="32" y="-10" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="32" y="46" textAnchor="middle" className="sch-val-label">SOLAR PV</text>
                                        </g>
                                    )}

                                    {c.type === "led-rgb" && (
                                        <g className="sym-led-rgb">
                                            <rect x="-4" y="0" width="56" height="36" rx="4" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2" />
                                            <text x="24" y="21" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#f8fafc" fontFamily="monospace">RGB LED</text>
                                            {[{ x: 0, l: "R", c: "#ef4444" }, { x: 16, l: "−", c: "#94a3b8" }, { x: 32, l: "G", c: "#22c55e" }, { x: 48, l: "B", c: "#3b82f6" }].map(p => (
                                                <g key={p.l}>
                                                    <line x1={p.x} y1="36" x2={p.x} y2="48" stroke="#f8fafc" strokeWidth="1.8" />
                                                    <circle cx={p.x} cy="48" r="2.8" fill={p.c} />
                                                    <text x={p.x} y="32" textAnchor="middle" fontSize="7" fill={p.c} fontWeight="bold">{p.l}</text>
                                                </g>
                                            ))}
                                            <text x="24" y="-6" textAnchor="middle" className="sch-ref-des">{des}</text>
                                        </g>
                                    )}

                                    {c.type === "relay-spdt" && (
                                        <g className="sym-relay">
                                            <rect x="-4" y="-4" width="72" height="40" rx="4" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="1.8" strokeDasharray="4 2" />
                                            <rect x="6" y="6" width="14" height="20" rx="2" fill="none" stroke="#f8fafc" strokeWidth="1.8" />
                                            <line x1="0" y1="0" x2="13" y2="6" stroke="#f8fafc" strokeWidth="1.8" />
                                            <line x1="0" y1="32" x2="13" y2="26" stroke="#f8fafc" strokeWidth="1.8" />
                                            <line x1="48" y1="16" x2="64" y2="32" stroke="#38bdf8" strokeWidth="2.2" />
                                            <circle cx="0" cy="0" r="3" fill="#38bdf8" />
                                            <circle cx="0" cy="32" r="3" fill="#38bdf8" />
                                            <circle cx="48" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="64" cy="0" r="3" fill="#38bdf8" />
                                            <circle cx="64" cy="32" r="3" fill="#38bdf8" />
                                            <text x="32" y="-10" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="32" y="48" textAnchor="middle" className="sch-val-label">SPDT RELAY</text>
                                        </g>
                                    )}

                                    {c.type === "motor-vibration" && (
                                        <g className="sym-motor-vib">
                                            <line x1="0" y1="0" x2="8" y2="0" stroke="#f8fafc" strokeWidth="2.2" />
                                            <line x1="40" y1="0" x2="48" y2="0" stroke="#f8fafc" strokeWidth="2.2" />
                                            <circle cx="24" cy="0" r="15" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2.2" />
                                            <text x="24" y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#38bdf8">M~</text>
                                            <circle cx="0" cy="0" r="3" fill="#38bdf8" />
                                            <circle cx="48" cy="0" r="3" fill="#38bdf8" />
                                            <text x="24" y="-20" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="24" y="26" textAnchor="middle" className="sch-val-label">VIB MOTOR</text>
                                        </g>
                                    )}

                                    {(c.type === "sensor-temp" || c.type === "sensor-temperature" || c.type === "sensor-tmp36" || c.type === "sensor-soil" || c.type === "sensor-soil-moisture") && (
                                        <g className="sym-sensor-3pin">
                                            <rect x="-8" y="-36" width="48" height="30" rx="4" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2" />
                                            <text x="16" y="-18" textAnchor="middle" fontSize="8" fill="#38bdf8" fontWeight="bold">
                                                {c.type.includes("soil") ? "SOIL" : "TMP36"}
                                            </text>
                                            <line x1="0" y1="-6" x2="0" y2="0" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="16" y1="-6" x2="16" y2="0" stroke="#f8fafc" strokeWidth="2" />
                                            <line x1="32" y1="-6" x2="32" y2="0" stroke="#f8fafc" strokeWidth="2" />
                                            <circle cx="0" cy="0" r="3.2" fill="#38bdf8" />
                                            <circle cx="16" cy="0" r="3.2" fill="#38bdf8" />
                                            <circle cx="32" cy="0" r="3.2" fill="#38bdf8" />
                                            <text x="16" y="-42" textAnchor="middle" className="sch-ref-des">{des}</text>
                                        </g>
                                    )}

                                    {(c.type === "sensor-force" || c.type === "sensor-flex") && (
                                        <g className="sym-sensor-2pin">
                                            <rect x="-4" y="4" width="40" height="24" rx="3" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2" />
                                            <text x="16" y="19" textAnchor="middle" fontSize="8" fill="#38bdf8" fontWeight="bold">
                                                {c.type === "sensor-force" ? "FSR" : "FLEX"}
                                            </text>
                                            <circle cx="0" cy="16" r="3" fill="#38bdf8" />
                                            <circle cx="32" cy="16" r="3" fill="#38bdf8" />
                                            <text x="16" y="-4" textAnchor="middle" className="sch-ref-des">{des}</text>
                                        </g>
                                    )}

                                    {/* ---------------- P. DRONE DISCRETE SYMBOLS (BLDC, 3S LIPO) ---------------- */}
                                    {c.type === "motor-bldc" && (
                                        <g className="sym-bldc">
                                            <circle cx="24" cy="18" r="16" fill="rgba(15, 23, 42, 0.9)" stroke={isSelected ? "#FF8A00" : "#38bdf8"} strokeWidth="2.2" />
                                            <text x="24" y="22" textAnchor="middle" fontSize="10" fontWeight="900" fill="#38bdf8" fontFamily="monospace">3Φ M</text>
                                            <line x1="0" y1="8" x2="10" y2="12" stroke="#f8fafc" strokeWidth="1.8" />
                                            <line x1="0" y1="18" x2="8" y2="18" stroke="#f8fafc" strokeWidth="1.8" />
                                            <line x1="0" y1="28" x2="10" y2="24" stroke="#f8fafc" strokeWidth="1.8" />
                                            <circle cx="0" cy="8" r="2.8" fill="#38bdf8" />
                                            <circle cx="0" cy="18" r="2.8" fill="#38bdf8" />
                                            <circle cx="0" cy="28" r="2.8" fill="#38bdf8" />
                                            <text x="24" y="-4" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="24" y="46" textAnchor="middle" className="sch-val-label">2300KV BLDC</text>
                                        </g>
                                    )}

                                    {c.type === "battery-lipo" && (
                                        <g className="sym-lipo">
                                            <line x1="0" y1="16" x2="16" y2="16" stroke="#ef4444" strokeWidth="2.2" />
                                            <line x1="48" y1="16" x2="64" y2="16" stroke="#94a3b8" strokeWidth="2.2" />
                                            <line x1="16" y1="4" x2="16" y2="28" stroke="#ef4444" strokeWidth="3" />
                                            <line x1="24" y1="9" x2="24" y2="23" stroke="#f8fafc" strokeWidth="4" />
                                            <line x1="34" y1="4" x2="34" y2="28" stroke="#f8fafc" strokeWidth="3" />
                                            <line x1="42" y1="9" x2="42" y2="23" stroke="#94a3b8" strokeWidth="4" />
                                            <circle cx="0" cy="16" r="3" fill="#ef4444" />
                                            <circle cx="64" cy="16" r="3" fill="#38bdf8" />
                                            <text x="8" y="8" fontSize="9" fill="#ef4444" fontWeight="bold">+</text>
                                            <text x="54" y="8" fontSize="9" fill="#94a3b8" fontWeight="bold">−</text>
                                            <text x="32" y="-4" textAnchor="middle" className="sch-ref-des">{des}</text>
                                            <text x="32" y="40" textAnchor="middle" className="sch-val-label">3S 11.1V LiPo</text>
                                        </g>
                                    )}

                                    {/* ---------------- Q. UNIVERSAL IEEE IC / MCU / MODULE BLOCKS ---------------- */}
                                    {(() => {
                                        const spec = getDynamicSchematicSpec(c.type);
                                        if (!spec) return null;
                                        const { width: w, height: h, title, leftPins, rightPins } = spec;
                                        const displayTitle = c.type === "dc-supply"
                                            ? `${Number(c.voltage ?? 12).toFixed(1)}V DC PSU`
                                            : title;
                                        return (
                                            <g className="sym-ic-dynamic">
                                                <rect
                                                    x="0"
                                                    y="0"
                                                    width={w}
                                                    height={h}
                                                    rx="5"
                                                    fill="rgba(15, 23, 42, 0.94)"
                                                    stroke={isSelected ? "#FF8A00" : "#38bdf8"}
                                                    strokeWidth="2"
                                                />
                                                <text x={w / 2} y="16" textAnchor="middle" className="sch-mcu-title font-mono">{displayTitle}</text>
                                                {leftPins.map((p, idx) => (
                                                    <g key={`l-${p.key}-${idx}`}>
                                                        <line x1={p.x} y1={p.y} x2="0" y2={p.y} stroke="#38bdf8" strokeWidth="1.8" />
                                                        <circle cx={p.x} cy={p.y} r="2.6" fill="#38bdf8" />
                                                        <text x="6" y={p.y + 3} fontSize="7.8" fill="#cbd5e1" fontFamily="monospace">{p.label}</text>
                                                    </g>
                                                ))}
                                                {rightPins.map((p, idx) => (
                                                    <g key={`r-${p.key}-${idx}`}>
                                                        <line x1={w} y1={p.y} x2={p.x} y2={p.y} stroke="#38bdf8" strokeWidth="1.8" />
                                                        <circle cx={p.x} cy={p.y} r="2.6" fill="#38bdf8" />
                                                        <text x={w - 6} y={p.y + 3} textAnchor="end" fontSize="7.8" fill="#cbd5e1" fontFamily="monospace">{p.label}</text>
                                                    </g>
                                                ))}
                                                <text x={w / 2} y={h + 14} textAnchor="middle" className="sch-ref-des">{des}</text>
                                            </g>
                                        );
                                    })()}
                                </g>
                            );
                        })}
                    </g>
                </g>
            </svg>

            {/* ============================================================
               ENGINEERING TITLE BLOCK (ANSI / IEEE Standard)
            ============================================================ */}
            <div className="schematic-title-block">
                <div className="title-block-row header-row">
                    <strong>TWINLAB ELECTRONICS EDA</strong>
                </div>
                <div className="title-block-row">
                    <span className="lbl">PROJECT:</span>
                    <span className="val font-mono">{projectName}</span>
                </div>
                <div className="title-block-row double-col">
                    <div>
                        <span className="lbl">REV:</span>
                        <span className="val font-mono">1.0</span>
                    </div>
                    <div>
                        <span className="lbl">PARTS:</span>
                        <span className="val font-mono">{visibleComponents.length}</span>
                    </div>
                </div>
                <div className="title-block-row">
                    <span className="lbl">DATE:</span>
                    <span className="val font-mono">{new Date().toLocaleDateString()}</span>
                </div>
            </div>

            {/* ============================================================
               BILL OF MATERIALS (BOM) SLIDE-OVER DRAWER
            ============================================================ */}
            <AnimatePresence>
                {isBomOpen && (
                    <motion.div 
                        className="bom-drawer-wrapper"
                        initial={{ x: 440, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: 440, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    >
                        <div className="bom-drawer-header">
                            <div className="bom-title-wrap">
                                <i className="ri-file-list-3-fill"></i>
                                <span>Schematic Bill of Materials</span>
                            </div>
                            <button 
                                type="button"
                                className="bom-close-btn"
                                onClick={() => setIsBomOpen(false)}
                            >
                                <i className="ri-close-line"></i>
                            </button>
                        </div>

                        <div className="bom-drawer-body">
                            <div className="bom-summary-badge">
                                <span>Unique Components: <strong>{bomItems.length}</strong></span>
                                <span>Total Placed Parts: <strong>{visibleComponents.length}</strong></span>
                            </div>

                            <table className="bom-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Designator</th>
                                        <th>Description</th>
                                        <th>Value / Rating</th>
                                        <th>Qty</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {bomItems.map((item, idx) => (
                                        <tr key={item.key}>
                                            <td className="item-num">{idx + 1}</td>
                                            <td className="item-des font-mono">{item.designators.join(", ")}</td>
                                            <td className="item-desc">{item.desc}</td>
                                            <td className="item-val font-mono">{item.rating}</td>
                                            <td className="item-qty font-mono">{item.count}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="bom-drawer-footer">
                            <button 
                                type="button"
                                className="bom-export-btn"
                                onClick={exportBomCsv}
                            >
                                <i className="ri-download-cloud-line"></i>
                                <span>Download CSV Parts List</span>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default SchematicView;
