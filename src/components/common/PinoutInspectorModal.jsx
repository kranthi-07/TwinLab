import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ComponentArt } from "./ComponentArt";
import { getPinoutDatasheet, PIN_ROLE_META } from "../../data/pinoutDatasheets";
import "./PinoutInspectorModal.css";

export function PinoutInspectorModal({ component, mcuPinStates, onClose }) {
    const datasheet = useMemo(() => getPinoutDatasheet(component), [component]);
    const [roleFilter, setRoleFilter] = useState("all");
    const [selectedPinIdx, setSelectedPinIdx] = useState(0);
    const [copied, setCopied] = useState(false);

    if (!component || !datasheet) return null;

    const filteredPins = roleFilter === "all"
        ? datasheet.pins
        : datasheet.pins.filter((p) => p.role === roleFilter);

    const activePin = filteredPins[selectedPinIdx] || filteredPins[0] || datasheet.pins[0];
    const roleMeta = PIN_ROLE_META[activePin?.role] || PIN_ROLE_META.digital;

    const cleanPinId = String(activePin?.pin || "")
        .replace(/[^a-zA-Z0-9_]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "")
        .toUpperCase();
    const numericMatch = String(activePin?.pin || "").match(/\d+/);
    const defineCode = `#define PIN_${cleanPinId} ${numericMatch ? numericMatch[0] : `"${activePin?.pin}"`}`;

    const liveKey = numericMatch ? numericMatch[0] : null;
    const liveVal = mcuPinStates && liveKey != null ? mcuPinStates[liveKey] : undefined;

    const handleCopy = () => {
        try {
            navigator.clipboard?.writeText(defineCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
        } catch {}
    };

    const modalContent = (
        <motion.div
            className="pinout-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            onWheel={(e) => e.stopPropagation()}
        >
            <motion.div
                className="pinout-modal-card"
                initial={{ opacity: 0, scale: 0.96, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="pinout-modal-header">
                    <div className="pinout-head-left">
                        <div className="pinout-head-art">
                            <ComponentArt type={component.type || component.id} color={component.color || "#ef4444"} />
                        </div>
                        <div>
                            <span className="pinout-head-badge">Interactive Pinout &amp; Datasheet</span>
                            <h2>{component.name || datasheet.mcu}</h2>
                        </div>
                    </div>
                    <button type="button" className="pinout-close-btn" onClick={onClose} title="Close Inspector">
                        <i className="ri-close-line"></i>
                    </button>
                </div>

                <div className="pinout-modal-body">
                    {/* Datasheet Electrical Ratings */}
                    <div className="pinout-specs-strip">
                        <div className="pinout-spec-chip">
                            <span>Architecture / IC</span>
                            <strong>{datasheet.mcu}</strong>
                        </div>
                        <div className="pinout-spec-chip">
                            <span>Operating Voltage</span>
                            <strong>{datasheet.operatingVoltage}</strong>
                        </div>
                        <div className="pinout-spec-chip">
                            <span>Logic Level</span>
                            <strong>{datasheet.logicLevel}</strong>
                        </div>
                        <div className="pinout-spec-chip">
                            <span>Max Current</span>
                            <strong>{datasheet.maxCurrent}</strong>
                        </div>
                    </div>

                    {/* Function Filter Pills */}
                    <div className="pinout-filter-row">
                        <button
                            type="button"
                            className={`pinout-filter-pill ${roleFilter === "all" ? "active" : ""}`}
                            onClick={() => { setRoleFilter("all"); setSelectedPinIdx(0); }}
                        >
                            {roleFilter === "all" && (
                                <motion.span
                                    layoutId="pinoutFilterPill"
                                    className="pinout-filter-bg"
                                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                />
                            )}
                            <span>All Pins ({datasheet.pins.length})</span>
                        </button>
                        {Object.entries(PIN_ROLE_META).map(([roleKey, meta]) => {
                            const count = datasheet.pins.filter((p) => p.role === roleKey).length;
                            if (count === 0) return null;
                            return (
                                <button
                                    key={roleKey}
                                    type="button"
                                    className={`pinout-filter-pill ${roleFilter === roleKey ? "active" : ""}`}
                                    onClick={() => { setRoleFilter(roleKey); setSelectedPinIdx(0); }}
                                >
                                    {roleFilter === roleKey && (
                                        <motion.span
                                            layoutId="pinoutFilterPill"
                                            className="pinout-filter-bg"
                                            transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                        />
                                    )}
                                    <span>{meta.label} ({count})</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Interactive Pin Selector + Detailed Datasheet Card */}
                    <div className="pinout-split-grid">
                        <div className="pinout-pins-grid">
                            {filteredPins.map((p, idx) => {
                                const rm = PIN_ROLE_META[p.role] || PIN_ROLE_META.digital;
                                const isSel = activePin?.pin === p.pin;
                                return (
                                    <button
                                        key={`${p.pin}-${idx}`}
                                        type="button"
                                        className={`pinout-pin-btn ${isSel ? "selected" : ""}`}
                                        onClick={() => setSelectedPinIdx(idx)}
                                    >
                                        <div className="pinout-pin-top">
                                            <span>{p.pin}</span>
                                            <span className="pinout-role-dot" style={{ background: rm.color }} />
                                        </div>
                                        <span className="pinout-pin-sub">{p.name}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <AnimatePresence mode="wait" initial={false}>
                        {activePin && (
                            <motion.div
                                key={`${activePin.pin}-${roleFilter}`}
                                className="pinout-detail-card"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                            >
                                <div className="pinout-detail-head">
                                    <h3>{activePin.pin} — {activePin.name}</h3>
                                    <span
                                        className="pinout-role-badge"
                                        style={{ color: roleMeta.color, background: roleMeta.bg }}
                                    >
                                        {roleMeta.label}
                                    </span>
                                </div>

                                <div style={{ fontSize: 12, color: "#cbd5e1" }}>
                                    <strong>Electrical Rating:</strong> {activePin.voltage}
                                    {liveVal !== undefined && (
                                        <span style={{ marginLeft: 10, color: liveVal ? "#22c55e" : "#94a3b8", fontFamily: "monospace", fontWeight: 700 }}>
                                            ● LIVE: {liveVal ? "HIGH" : "LOW"}
                                        </span>
                                    )}
                                </div>

                                <div className="pinout-fn-tags">
                                    {(activePin.functions || []).map((fn, i) => (
                                        <span key={i} className="pinout-fn-tag">{fn}</span>
                                    ))}
                                </div>

                                <div className="pinout-tip-box">
                                    <strong>Wiring Tip:</strong> {activePin.tip}
                                </div>

                                <button type="button" className="pinout-copy-btn" onClick={handleCopy}>
                                    <i className={copied ? "ri-check-line" : "ri-file-copy-line"}></i>
                                    <span>{copied ? "Copied!" : `Copy: ${defineCode}`}</span>
                                </button>
                            </motion.div>
                        )}
                        </AnimatePresence>
                    </div>
                </div>
            </motion.div>
        </motion.div>
    );

    return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
}
