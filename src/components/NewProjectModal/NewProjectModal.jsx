import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import "./NewProjectModal.css";

const HARDWARE_TEMPLATES = [
    {
        id: "esp32",
        name: "ESP32-S3",
        chip: "Dual-Core 240MHz",
        desc: "Wi-Fi & Bluetooth",
        icon: "ri-cpu-line"
    },
    {
        id: "arduino",
        name: "Arduino Uno",
        chip: "ATmega328P 16MHz",
        desc: "5V Logic Standard",
        icon: "ri-router-line"
    },
    {
        id: "pi",
        name: "Raspberry Pi",
        chip: "RP2040 Dual-Core",
        desc: "Programmable I/O",
        icon: "ri-computer-line"
    },
    {
        id: "blank",
        name: "Blank Canvas",
        chip: "Modular Circuit",
        desc: "Custom Schematics",
        icon: "ri-layout-grid-line"
    }
];

const ACCENT_COLORS = [
    { name: "Solar Orange", color: "#FF8A00" },
    { name: "Electric Blue", color: "#3B82F6" },
    { name: "Emerald Green", color: "#10B981" },
    { name: "Neon Purple", color: "#A855F7" },
    { name: "Ruby Red", color: "#EF4444" }
];

function NewProjectModal({ 
    open, 
    onClose, 
    onCreateProject, 
    suggestedName = "Project - 1", 
    initialTemplate = "esp32" 
}) {
    const [selectedTemplate, setSelectedTemplate] = useState(initialTemplate);
    const [selectedColor, setSelectedColor] = useState(() => {
        if (initialTemplate === "arduino") return "#3B82F6";
        if (initialTemplate === "pi") return "#A855F7";
        if (initialTemplate === "blank") return "#10B981";
        return "#FF8A00";
    });
    const [projectName, setProjectName] = useState("");

    // Sync when initialTemplate prop changes
    const [prevInitialTemplate, setPrevInitialTemplate] = useState(initialTemplate);
    if (initialTemplate !== prevInitialTemplate) {
        setPrevInitialTemplate(initialTemplate);
        setSelectedTemplate(initialTemplate);
        if (initialTemplate === "arduino") setSelectedColor("#3B82F6");
        else if (initialTemplate === "pi") setSelectedColor("#A855F7");
        else if (initialTemplate === "blank") setSelectedColor("#10B981");
        else setSelectedColor("#FF8A00");
    }

    // Reset when modal opens and lock body scroll / toggle modal-open class
    const [prevOpen, setPrevOpen] = useState(open);
    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open) {
            setProjectName("");
        }
    }

    useEffect(() => {
        if (!open) return;
        document.body.classList.add("modal-open");
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                if (onClose) onClose();
            }
        };
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.classList.remove("modal-open");
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, onClose]);

    const handleCreate = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (onCreateProject) {
            onCreateProject({
                name: projectName.trim() || suggestedName,
                template: selectedTemplate,
                color: selectedColor
            });
        }
    };

    const activeColorObj = ACCENT_COLORS.find(c => c.color === selectedColor) || ACCENT_COLORS[0];

    return createPortal(
        <AnimatePresence>
            {open && (
            <motion.div
                key="new-project-modal-overlay"
                className="modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onClick={onClose}
            >
                <motion.form
                    className="new-project-modal"
                    style={{
                        "--accent": selectedColor,
                        "--accent-subtle": `${selectedColor}18`,
                        "--accent-border": `${selectedColor}45`,
                        "--accent-glow": `${selectedColor}35`
                    }}
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 8 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    onClick={(e) => e.stopPropagation()}
                    onSubmit={handleCreate}
                >
                    {/* Ambient Glow matching selected accent */}
                    <div className="modal-ambient-glow"></div>

                    {/* Header - Always Fixed at Top */}
                    <div className="modal-top">
                        <div className="modal-title-group">
                            <div className="modal-badge-icon">
                                <i className="ri-folder-add-line"></i>
                            </div>
                            <div>
                                <h2>Create Project</h2>
                                <p>Set up your hardware base and workspace accent identity</p>
                            </div>
                        </div>

                        <button 
                            type="button"
                            className="modal-close-btn"
                            onClick={onClose}
                            title="Close (Esc)"
                        >
                            <i className="ri-close-line"></i>
                        </button>
                    </div>

                    {/* Modal Body - Scrollable if space is constrained */}
                    <div className="modal-body">
                        {/* 1. Project Name */}
                        <div className="modal-field">
                            <label className="field-label">
                                <span>Project Name</span>
                                <span className="field-hint">Optional • Defaults to auto-sequence</span>
                            </label>
                            <div className="field-input-wrap">
                                <i className="ri-edit-2-line input-icon"></i>
                                <input
                                    type="text"
                                    className="modal-project-name-input"
                                    placeholder={`e.g. ${suggestedName}`}
                                    value={projectName}
                                    onChange={(e) => setProjectName(e.target.value)}
                                    autoFocus
                                />
                            </div>
                        </div>

                        {/* 2. Hardware Base Platform */}
                        <div className="modal-field">
                            <label className="field-label">
                                <span>Hardware Base</span>
                                <span className="field-hint">Select a microcontroller (Double-click to create instantly)</span>
                            </label>
                            <div className="hardware-cards-grid">
                                {HARDWARE_TEMPLATES.map((tmpl) => {
                                    const isSelected = selectedTemplate === tmpl.id;
                                    return (
                                        <div
                                            key={tmpl.id}
                                            className={`hw-card ${isSelected ? "selected" : ""}`}
                                            onClick={() => setSelectedTemplate(tmpl.id)}
                                            onDoubleClick={() => {
                                                setSelectedTemplate(tmpl.id);
                                                if (onCreateProject) {
                                                    onCreateProject({
                                                        name: projectName.trim() || suggestedName,
                                                        template: tmpl.id,
                                                        color: selectedColor
                                                    });
                                                }
                                            }}
                                            title="Click to select, double-click to start"
                                        >
                                            <div className="hw-card-top">
                                                <div className="hw-icon-box">
                                                    <i className={tmpl.icon}></i>
                                                </div>
                                                <span className="hw-chip-tag">{tmpl.chip}</span>
                                            </div>

                                            <div className="hw-card-info">
                                                <h4>{tmpl.name}</h4>
                                                <p>{tmpl.desc}</p>
                                            </div>

                                            {isSelected && (
                                                <div className="hw-selected-check">
                                                    <i className="ri-check-line"></i>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 3. Workspace Accent Color */}
                        <div className="modal-field">
                            <div className="accent-label-row">
                                <label className="field-label">
                                    <span>Workspace Accent Color</span>
                                    <span className="field-hint">Tools &amp; indicators glow</span>
                                </label>
                                <span className="active-color-name" style={{ color: selectedColor }}>
                                    {activeColorObj.name}
                                </span>
                            </div>

                            <div className="color-swatches-row">
                                {ACCENT_COLORS.map((c) => {
                                    const isActive = selectedColor === c.color;
                                    return (
                                        <button
                                            key={c.color}
                                            type="button"
                                            className={`swatch-btn ${isActive ? "active" : ""}`}
                                            onClick={() => setSelectedColor(c.color)}
                                            title={c.name}
                                        >
                                            <span 
                                                className="swatch-circle"
                                                style={{ background: c.color }}
                                            ></span>
                                            {isActive && <span className="swatch-ring" style={{ borderColor: c.color }}></span>}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Modal Footer - Always Fixed & Prominent at the Bottom */}
                    <div className="modal-footer">
                        <button
                            type="button"
                            className="btn-modal-cancel"
                            onClick={onClose}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="btn-modal-create"
                            style={{ background: selectedColor }}
                            title="Click to create project and open workspace"
                        >
                            <i className="ri-add-line"></i>
                            <span>Create {projectName.trim() || suggestedName}</span>
                        </button>
                    </div>
                </motion.form>
            </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}

export default NewProjectModal;
