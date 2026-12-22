import "./ProjectPreviewModal.css";
import { useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import Breadboard from "../workspace/components/Breadboard";
import SmallComponent from "../workspace/components/SmallComponent";
import Multimeter from "../workspace/components/Multimeter";
import McuBoard from "../workspace/components/McuBoard";
import WireLayer from "../workspace/components/WireLayer";
import { getComponentTerminalPoints } from "../../utils/componentGeometry";
import TwinFileIcon from "./TwinFileIcon";

const noop = () => {};

const MCU_TYPES = new Set([
    "arduino-uno", "arduino-mega", "arduino-nano",
    "esp32", "esp32-devkit", "esp32-s3",
    "rpi-pico", "raspberry-pi", "raspberry-pi-pico", "rpi-pico-2",
    "esp8266-nodemcu", "esp8266",
    "stm32-nucleo", "stm32-f401re", "stm32-blue-pill", "stm32-bluepill", "stm32-black-pill",
    "teensy-41", "teensy41",
    "nxp-lpc1768", "ti-tiva-c", "ti-msp430", "pic18f4550", "nordic-nrf52840", "attiny85"
]);

export default function ProjectPreviewModal({ project, onTwinThis, onImportOnly, onCancel }) {
    const components = useMemo(() => (Array.isArray(project?.components) ? project.components : []), [project]);
    const wires = useMemo(() => (Array.isArray(project?.wires) ? project.wires : []), [project]);

    // Compute exact bounding box of all components + wires so the circuit auto-fits cleanly
    const viewportTransform = useMemo(() => {
        const boxW = 640;
        const boxH = 420;
        if (components.length === 0 && wires.length === 0) {
            return { scale: 1, tx: 0, ty: 0 };
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        const expand = (x, y) => {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
        };

        components.forEach((c) => {
            const cx = Number(c.x) || 0;
            const cy = Number(c.y) || 0;
            const t = (c.type || "").toLowerCase();
            let w = 96, h = 96;
            if (t.startsWith("breadboard-full")) { w = 1040; h = 340; }
            else if (t.startsWith("breadboard-mini")) { w = 310; h = 210; }
            else if (t.startsWith("breadboard")) { w = 520; h = 310; }
            else if (MCU_TYPES.has(t) || t.includes("nucleo") || t.includes("pico")) { w = 240; h = 280; }
            else if (t === "solar-panel") { w = 224; h = 240; }
            else if (t === "keypad-4x4") { w = 192; h = 256; }
            else if (t === "ir-remote") { w = 128; h = 240; }
            else if (t === "neopixel-ring") { w = 160; h = 160; }
            else if (t.startsWith("lcd")) { w = 260; h = 130; }
            else if (t.startsWith("oled")) { w = 160; h = 110; }

            expand(cx - 24, cy - 24);
            expand(cx + w + 24, cy + h + 24);

            getComponentTerminalPoints(c).forEach((pt) => expand(pt.x, pt.y));
        });

        wires.forEach((w) => {
            (w.points || []).forEach((pt) => expand(pt.x, pt.y));
        });

        if (!Number.isFinite(minX)) return { scale: 1, tx: 0, ty: 0 };

        const pad = 36;
        const rawW = Math.max(180, maxX - minX + pad * 2);
        const rawH = Math.max(140, maxY - minY + pad * 2);
        const scale = Math.min(1.15, Math.min(boxW / rawW, boxH / rawH));
        const contentCenterX = (minX + maxX) / 2;
        const contentCenterY = (minY + maxY) / 2;
        const tx = boxW / 2 - contentCenterX * scale;
        const ty = boxH / 2 - contentCenterY * scale;

        return { scale, tx, ty };
    }, [components, wires]);

    // Group BOM summary for Details panel
    const partCounts = useMemo(() => {
        const map = new Map();
        components.forEach((c) => {
            const label = c.name || c.type || "Component";
            map.set(label, (map.get(label) || 0) + 1);
        });
        return Array.from(map.entries());
    }, [components]);

    if (!project) return null;

    const accent = project.accent || "#FF8A00";
    const securityReport = project.securityReport;
    const hasMalwareWarning = Boolean(securityReport && !securityReport.isSafe);
    const isHighRisk = securityReport?.riskLevel === "high";

    return createPortal(
        <AnimatePresence>
            <motion.div
                className="project-preview-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onCancel}
            >
                <motion.div
                    className="project-preview-modal"
                    style={{ "--preview-accent": accent }}
                    initial={{ opacity: 0, scale: 0.96, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 14 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Top Header */}
                    <div className="pp-header">
                        <div className="pp-title-wrap">
                            <div className="pp-icon" style={{ color: accent, borderColor: `${accent}44`, background: `${accent}18` }}>
                                {project.isImportPreview ? (
                                    <TwinFileIcon size={28} />
                                ) : (
                                    <i className={project.icon || "ri-cpu-line"}></i>
                                )}
                            </div>
                            <div>
                                <h2>{project.name}</h2>
                                <div className="pp-sub-badges">
                                    <span className="pp-badge chip">{project.chip || "Modular"}</span>
                                    {project.badge && <span className="pp-badge">{project.badge}</span>}
                                    <span className="pp-badge">{components.length} {components.length === 1 ? "Part" : "Parts"}</span>
                                    <span className="pp-badge">{wires.length} {wires.length === 1 ? "Wire" : "Wires"}</span>
                                </div>
                            </div>
                        </div>
                        <button type="button" className="pp-close-btn" onClick={onCancel} title="Close">
                            <i className="ri-close-line"></i>
                        </button>
                    </div>

                    {/* Main Split Body: Left 100% Workspace Circuit View | Right Details */}
                    <div className="pp-body">
                        <div className="pp-canvas-pane">
                            <div className="pp-canvas-topbar">
                                <span><i className="ri-layout-masonry-line"></i> CIRCUIT DIAGRAM PREVIEW</span>
                                <span className="pp-canvas-pill">1:1 WORKSPACE VIEW</span>
                            </div>

                            <div className="pp-canvas-viewport">
                                {components.length === 0 && wires.length === 0 ? (
                                    <div className="pp-empty-canvas">
                                        <i className="ri-layout-grid-line"></i>
                                        <p>Blank Workspace Canvas</p>
                                        <span>Click Twin This to start placing boards, sensors & wires.</span>
                                    </div>
                                ) : (
                                    <div
                                        className="pp-world-layer"
                                        style={{
                                            transform: `translate(${viewportTransform.tx}px, ${viewportTransform.ty}px) scale(${viewportTransform.scale})`,
                                            transformOrigin: "0 0"
                                        }}
                                    >
                                        {components.map((comp) => {
                                            const t = (comp.type || "").toLowerCase();
                                            if (t.startsWith("breadboard")) {
                                                return (
                                                    <Breadboard
                                                        key={comp.id}
                                                        {...comp}
                                                        rotation={comp.rotation || 0}
                                                        onSelect={noop}
                                                        onDelete={noop}
                                                        onMouseDown={noop}
                                                        onStartWireAtPoint={noop}
                                                    />
                                                );
                                            }
                                            if (MCU_TYPES.has(t) || t.includes("nucleo") || t.includes("pico")) {
                                                return (
                                                    <McuBoard
                                                        key={comp.id}
                                                        {...comp}
                                                        rotation={comp.rotation || 0}
                                                        onSelect={noop}
                                                        onDelete={noop}
                                                        onMouseDown={noop}
                                                        onStartWireAtPoint={noop}
                                                    />
                                                );
                                            }
                                            if (t === "multimeter") {
                                                return (
                                                    <Multimeter
                                                        key={comp.id}
                                                        {...comp}
                                                        rotation={comp.rotation || 0}
                                                        onSelect={noop}
                                                        onDelete={noop}
                                                        onMouseDown={noop}
                                                        onStartWireAtPoint={noop}
                                                    />
                                                );
                                            }
                                            return (
                                                <SmallComponent
                                                    key={comp.id}
                                                    {...comp}
                                                    component={comp}
                                                    rotation={comp.rotation || 0}
                                                    onSelect={noop}
                                                    onDelete={noop}
                                                    onRotate={noop}
                                                    onMouseDown={noop}
                                                    onUpdate={noop}
                                                    onStartWireAtPoint={noop}
                                                />
                                            );
                                        })}

                                        <div style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
                                            <WireLayer
                                                wires={wires}
                                                routingMode={project?.routingMode || "curved"}
                                                onSelectWire={noop}
                                                onDeleteWire={noop}
                                                onStartWireAtPoint={noop}
                                                onUpdateWire={noop}
                                                onStartDragWirePoint={noop}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pp-details-pane">
                            {hasMalwareWarning && (
                                <div
                                    className="pp-detail-card"
                                    style={{
                                        background: "rgba(239, 68, 68, 0.14)",
                                        borderColor: "rgba(239, 68, 68, 0.55)"
                                    }}
                                >
                                    <span className="pp-section-label" style={{ color: "#f87171", display: "flex", alignItems: "center", gap: 6 }}>
                                        <i className="ri-shield-keyhole-line"></i>
                                        SECURITY ALERT: SUSPICIOUS CODE DETECTED ({securityReport.riskLevel.toUpperCase()})
                                    </span>
                                    <p className="pp-desc" style={{ color: "#fecaca", marginBottom: 6 }}>
                                        This <strong>.twin</strong> file contains potentially unsafe or malicious patterns and was flagged by TwinLab Security Scanner:
                                    </p>
                                    <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: "#fca5a5", display: "flex", flexDirection: "column", gap: 3 }}>
                                        {securityReport.findings.map((f, idx) => (
                                            <li key={`${f.id}-${idx}`}>
                                                <strong>{f.label}</strong> <span style={{ opacity: 0.8 }}>in {f.source}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {project.isImportPreview && !hasMalwareWarning && (
                                <div
                                    className="pp-detail-card"
                                    style={{
                                        background: "rgba(56, 189, 248, 0.1)",
                                        borderColor: "rgba(56, 189, 248, 0.35)"
                                    }}
                                >
                                    <span className="pp-section-label" style={{ color: "#38bdf8" }}>
                                        IMPORT .TWIN PROJECT (VERIFIED SAFE)
                                    </span>
                                    <p className="pp-desc" style={{ marginBottom: 0 }}>
                                        <strong>Do you want to import this project?</strong> Add it to My Circuits &amp; Projects or open and Twin it directly in the Studio.
                                    </p>
                                </div>
                            )}

                            <div className="pp-detail-card">
                                <span className="pp-section-label">ABOUT THIS PROJECT</span>
                                <p className="pp-desc">
                                    {project.desc || `Interactive ${project.chip || "embedded"} digital twin circuit ready for real-time SPICE simulation, C++/Block coding, and serial telemetry.`}
                                </p>
                                {Array.isArray(project.specs) && project.specs.length > 0 && (
                                    <div className="pp-spec-list">
                                        {project.specs.map((s) => (
                                            <span key={s} className="pp-spec-chip"><i className="ri-check-line"></i>{s}</span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="pp-detail-card pp-parts-card">
                                <span className="pp-section-label">HARDWARE COMPONENTS ({components.length})</span>
                                {partCounts.length > 0 ? (
                                    <div className="pp-parts-list">
                                        {partCounts.map(([label, count]) => (
                                            <div key={label} className="pp-part-row">
                                                <span className="pp-part-name">{label}</span>
                                                <span className="pp-part-qty">×{count}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="pp-no-parts">No components placed yet.</div>
                                )}
                            </div>

                            <div className="pp-meta-row">
                                <div>
                                    <span>Last Edited</span>
                                    <strong>{project.lastEdited || "Ready"}</strong>
                                </div>
                                <div>
                                    <span>Connections</span>
                                    <strong>{wires.length} Wires</strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions: Cancel + (Import Only) + Twin This */}
                    <div className="pp-footer">
                        <button type="button" className="pp-btn-cancel" onClick={onCancel}>
                            Cancel
                        </button>
                        {project.isImportPreview && onImportOnly && !isHighRisk && (
                            <button
                                type="button"
                                className="pp-btn-cancel"
                                style={{
                                    borderColor: "rgba(56, 189, 248, 0.45)",
                                    color: "#38bdf8",
                                    background: "rgba(56, 189, 248, 0.12)"
                                }}
                                onClick={() => onImportOnly(project)}
                            >
                                <i className="ri-folder-add-line" style={{ marginRight: 6 }}></i>
                                Import Project
                            </button>
                        )}
                        <button
                            type="button"
                            className="pp-btn-twin"
                            disabled={isHighRisk}
                            title={isHighRisk ? "Blocked due to high-risk code detected in .twin file" : ""}
                            style={{
                                background: isHighRisk
                                    ? "#475569"
                                    : `linear-gradient(135deg, ${accent}, #f97316)`,
                                opacity: isHighRisk ? 0.6 : 1,
                                cursor: isHighRisk ? "not-allowed" : "pointer"
                            }}
                            onClick={() => !isHighRisk && onTwinThis && onTwinThis(project)}
                        >
                            <i className={isHighRisk ? "ri-shield-cross-line" : "ri-play-circle-line"}></i>
                            <span>
                                {isHighRisk
                                    ? "Blocked (Unsafe .twin)"
                                    : (project.isImportPreview ? "Twin This Directly" : "Twin This")}
                            </span>
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>,
        document.body
    );
}
