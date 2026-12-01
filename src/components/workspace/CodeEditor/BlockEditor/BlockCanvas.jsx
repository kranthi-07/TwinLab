import React, { useState, useEffect, useMemo, useCallback } from "react";
import "./BlockCanvas.css";
import { 
    BLOCK_CATEGORIES, 
    BLOCK_TEMPLATES, 
    BLOCK_PRESETS 
} from "./blockDefinitions";
import { generateCppFromBlocks, parseCppToBlocks } from "./blockToCpp";

export default function BlockCanvas({ onBlocksCodeChange, initialPresetId = "blink", sourceCode = "" }) {
    const [selectedCategory, setSelectedCategory] = useState("output");
    const [targetStack, setTargetStack] = useState("loop"); // "loop" | "setup"

    // Initialize from current C++ sourceCode if available, otherwise fall back to Blink preset
    const initialParsed = useMemo(() => parseCppToBlocks(sourceCode), []); // eslint-disable-line react-hooks/exhaustive-deps
    const [preamble, setPreamble] = useState(() => initialParsed?.preamble || "");
    const [onStartBlocks, setOnStartBlocks] = useState(() => initialParsed ? initialParsed.onStartBlocks : []);
    const [loopBlocks, setLoopBlocks] = useState(() => {
        if (initialParsed) return initialParsed.loopBlocks;
        const found = BLOCK_PRESETS.find(p => p.id === initialPresetId) || BLOCK_PRESETS[0];
        return JSON.parse(JSON.stringify(found.blocks));
    });

    // Notify parent whenever blocks change
    useEffect(() => {
        const cpp = generateCppFromBlocks(onStartBlocks, loopBlocks, preamble);
        if (onBlocksCodeChange) {
            onBlocksCodeChange(cpp);
        }
    }, [onStartBlocks, loopBlocks, preamble, onBlocksCodeChange]);

    // Add block from drawer to target stack
    const handleAddBlock = (templateType, stack = targetStack) => {
        const tmpl = BLOCK_TEMPLATES[templateType];
        if (!tmpl) return;

        const newBlock = {
            id: `b-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            type: templateType
        };

        (tmpl.fields || []).forEach(f => {
            newBlock[f.name] = f.default !== undefined ? f.default : "";
        });

        if (tmpl.hasBody) newBlock.body = [];
        if (tmpl.hasElseBody) newBlock.elseBody = [];

        if (stack === "setup") {
            setOnStartBlocks(prev => [...prev, newBlock]);
        } else {
            setLoopBlocks(prev => [...prev, newBlock]);
        }
    };

    // Update field value inside a block
    const handleUpdateField = (blockId, fieldName, value) => {
        const updateRecursive = (list) => {
            return list.map(b => {
                if (b.id === blockId) {
                    return { ...b, [fieldName]: value };
                }
                const copy = { ...b };
                if (b.body) copy.body = updateRecursive(b.body);
                if (b.elseBody) copy.elseBody = updateRecursive(b.elseBody);
                return copy;
            });
        };

        setOnStartBlocks(prev => updateRecursive(prev));
        setLoopBlocks(prev => updateRecursive(prev));
    };

    // Move block up or down in stack
    const handleMoveBlock = (stackName, index, delta) => {
        const setStack = stackName === "setup" ? setOnStartBlocks : setLoopBlocks;
        setStack(prev => {
            const next = [...prev];
            const targetIdx = index + delta;
            if (targetIdx < 0 || targetIdx >= next.length) return prev;
            const temp = next[index];
            next[index] = next[targetIdx];
            next[targetIdx] = temp;
            return next;
        });
    };

    // Delete block
    const handleDeleteBlock = (blockId) => {
        const deleteRecursive = (list) => {
            return list.filter(b => b.id !== blockId).map(b => {
                const copy = { ...b };
                if (b.body) copy.body = deleteRecursive(b.body);
                if (b.elseBody) copy.elseBody = deleteRecursive(b.elseBody);
                return copy;
            });
        };

        setOnStartBlocks(prev => deleteRecursive(prev));
        setLoopBlocks(prev => deleteRecursive(prev));
    };

    // Duplicate block
    const handleDuplicateBlock = (stackName, block) => {
        const clone = JSON.parse(JSON.stringify(block));
        clone.id = `b-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const setStack = stackName === "setup" ? setOnStartBlocks : setLoopBlocks;
        setStack(prev => [...prev, clone]);
    };

    // Load example preset
    const handleLoadPreset = (preset) => {
        if (!preset) return;
        setPreamble("");
        setOnStartBlocks([]);
        setLoopBlocks(JSON.parse(JSON.stringify(preset.blocks)));
    };

    // Clear all
    const handleClearAll = () => {
        setPreamble("");
        setOnStartBlocks([]);
        setLoopBlocks([]);
    };

    // Filter templates by selected category
    const categoryTemplates = useMemo(() => {
        return Object.values(BLOCK_TEMPLATES).filter(t => t.category === selectedCategory);
    }, [selectedCategory]);

    // Render a single visual block
    const renderBlock = (b, index, stackName) => {
        const tmpl = BLOCK_TEMPLATES[b.type];
        if (!tmpl) return null;

        // If block has a nested body (e.g. if, repeat)
        if (tmpl.hasBody) {
            return (
                <div 
                    key={b.id} 
                    className="block-c-bracket"
                    style={{ "--block-color": tmpl.color }}
                >
                    <div className="block-c-header">
                        <div className="block-item-content">
                            <span>{tmpl.label}</span>
                            {(tmpl.fields || []).map(f => (
                                <span key={f.name} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                    {f.label && <span style={{ opacity: 0.9 }}>{f.label}</span>}
                                    {f.type === "select" ? (
                                        <select
                                            value={b[f.name] || f.default}
                                            onChange={(e) => handleUpdateField(b.id, f.name, e.target.value)}
                                        >
                                            {f.options.map(opt => (
                                                <option key={opt} value={opt}>{opt}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            type={f.type || "text"}
                                            value={b[f.name] !== undefined ? b[f.name] : f.default}
                                            onChange={(e) => handleUpdateField(b.id, f.name, e.target.value)}
                                        />
                                    )}
                                </span>
                            ))}
                        </div>
                        <div className="block-item-actions">
                            <button
                                type="button"
                                className="block-action-mini-btn"
                                onClick={() => handleMoveBlock(stackName, index, -1)}
                                disabled={index === 0}
                                title="Move Up"
                            >
                                ▲
                            </button>
                            <button
                                type="button"
                                className="block-action-mini-btn"
                                onClick={() => handleMoveBlock(stackName, index, 1)}
                                title="Move Down"
                            >
                                ▼
                            </button>
                            <button
                                type="button"
                                className="block-action-mini-btn delete"
                                onClick={() => handleDeleteBlock(b.id)}
                                title="Delete Block"
                            >
                                <i className="ri-delete-bin-line" />
                            </button>
                        </div>
                    </div>

                    {/* Nested Body Mouth */}
                    <div className="block-c-mouth">
                        {(!b.body || b.body.length === 0) ? (
                            <span style={{ fontSize: "11px", color: "#94a3b8", fontStyle: "italic" }}>
                                (then blocks execute here)
                            </span>
                        ) : (
                            b.body.map((subB, subIdx) => renderBlock(subB, subIdx, stackName))
                        )}
                    </div>

                    {tmpl.hasElseBody && (
                        <>
                            <div style={{ padding: "2px 8px", fontSize: "12px", fontWeight: 800 }}>else</div>
                            <div className="block-c-mouth">
                                {(!b.elseBody || b.elseBody.length === 0) ? (
                                    <span style={{ fontSize: "11px", color: "#94a3b8", fontStyle: "italic" }}>
                                        (else blocks execute here)
                                    </span>
                                ) : (
                                    b.elseBody.map((subB, subIdx) => renderBlock(subB, subIdx, stackName))
                                )}
                            </div>
                        </>
                    )}

                    <div className="block-c-footer" />
                </div>
            );
        }

        // Standard Block
        return (
            <div 
                key={b.id} 
                className="block-item-card"
                style={{ "--block-color": tmpl.color }}
            >
                <div className="block-item-content">
                    <span>{tmpl.label}</span>
                    {(tmpl.fields || []).map(f => (
                        <span key={f.name} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            {f.label && <span style={{ opacity: 0.9 }}>{f.label}</span>}
                            {f.type === "select" ? (
                                <select
                                    value={b[f.name] || f.default}
                                    onChange={(e) => handleUpdateField(b.id, f.name, e.target.value)}
                                >
                                    {f.options.map(opt => (
                                        <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    type={f.type || "text"}
                                    value={b[f.name] !== undefined ? b[f.name] : f.default}
                                    onChange={(e) => handleUpdateField(b.id, f.name, e.target.value)}
                                />
                            )}
                        </span>
                    ))}
                </div>

                <div className="block-item-actions">
                    <button
                        type="button"
                        className="block-action-mini-btn"
                        onClick={() => handleMoveBlock(stackName, index, -1)}
                        disabled={index === 0}
                        title="Move Up"
                    >
                        ▲
                    </button>
                    <button
                        type="button"
                        className="block-action-mini-btn"
                        onClick={() => handleMoveBlock(stackName, index, 1)}
                        title="Move Down"
                    >
                        ▼
                    </button>
                    <button
                        type="button"
                        className="block-action-mini-btn"
                        onClick={() => handleDuplicateBlock(stackName, b)}
                        title="Duplicate"
                    >
                        <i className="ri-file-copy-line" />
                    </button>
                    <button
                        type="button"
                        className="block-action-mini-btn delete"
                        onClick={() => handleDeleteBlock(b.id)}
                        title="Delete Block"
                    >
                        <i className="ri-delete-bin-line" />
                    </button>
                </div>
            </div>
        );
    };

    return (
        <div className="block-canvas-root">
            {/* 1. LEFT DRAWER: CATEGORIES & TEMPLATES */}
            <div className="block-drawer-panel">
                {/* Category Selector Chips */}
                <div className="block-categories-strip">
                    {BLOCK_CATEGORIES.map(cat => (
                        <button
                            key={cat.id}
                            type="button"
                            className={`block-category-chip ${selectedCategory === cat.id ? "active" : ""}`}
                            style={{ "--cat-color": cat.color }}
                            onClick={() => setSelectedCategory(cat.id)}
                        >
                            <i className={cat.icon} />
                            <span>{cat.name}</span>
                        </button>
                    ))}
                </div>

                {/* Templates List */}
                <div className="block-templates-list">
                    {categoryTemplates.map(tmpl => (
                        <div
                            key={tmpl.type}
                            className="block-template-card"
                            style={{ "--block-color": tmpl.color }}
                            onClick={() => handleAddBlock(tmpl.type)}
                            title={`Click to add to ${targetStack === "setup" ? "On Start" : "Forever Loop"}`}
                        >
                            <span>{tmpl.label}</span>
                            <button
                                type="button"
                                className="block-template-add-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddBlock(tmpl.type);
                                }}
                            >
                                <i className="ri-add-line" />
                            </button>
                        </div>
                    ))}
                </div>

                {/* Presets Library */}
                <div className="block-presets-bar">
                    <span className="block-presets-title">Starters & Examples</span>
                    {BLOCK_PRESETS.map(pre => (
                        <button
                            key={pre.id}
                            type="button"
                            className="block-preset-btn"
                            onClick={() => handleLoadPreset(pre)}
                            title={pre.desc}
                        >
                            <i className="ri-flashlight-line" style={{ color: "#ff8a00" }} />
                            <span>{pre.name}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* 2. MAIN VISUAL CANVAS */}
            <div className="block-workspace-area">
                {/* Workspace Toolbar */}
                <div className="block-workspace-toolbar">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "11px", color: "#94a3b8", fontWeight: 700 }}>
                            Target Stack:
                        </span>
                        <div className="block-target-pill-group">
                            <button
                                type="button"
                                className={`block-target-btn ${targetStack === "setup" ? "active" : ""}`}
                                onClick={() => setTargetStack("setup")}
                            >
                                On Start
                            </button>
                            <button
                                type="button"
                                className={`block-target-btn ${targetStack === "loop" ? "active" : ""}`}
                                onClick={() => setTargetStack("loop")}
                            >
                                Forever (Loop)
                            </button>
                        </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "11px", color: "#64748b", fontFamily: "monospace" }}>
                            {onStartBlocks.length + loopBlocks.length} blocks total
                        </span>
                        <button
                            type="button"
                            className="block-clear-btn"
                            onClick={handleClearAll}
                            title="Clear all blocks"
                        >
                            <i className="ri-delete-bin-line" />
                            <span>Clear</span>
                        </button>
                    </div>
                </div>

                {/* Stacks Canvas */}
                <div className="block-stacks-canvas">
                    {/* STACK 1: On Start (setup) */}
                    <div className="block-stack-container">
                        <div className="block-stack-hat">
                            <i className="ri-play-circle-line" />
                            <span>On Start (setup)</span>
                        </div>
                        <div className="block-stack-body">
                            {onStartBlocks.length === 0 ? (
                                <div className="block-empty-placeholder">
                                    Click template blocks on the left to add startup logic here...
                                </div>
                            ) : (
                                onStartBlocks.map((b, idx) => renderBlock(b, idx, "setup"))
                            )}
                        </div>
                    </div>

                    {/* STACK 2: Forever (loop) */}
                    <div className="block-stack-container">
                        <div className="block-stack-hat loop">
                            <i className="ri-repeat-line" />
                            <span>Forever Loop (loop)</span>
                        </div>
                        <div className="block-stack-body">
                            {loopBlocks.length === 0 ? (
                                <div className="block-empty-placeholder">
                                    Click template blocks on the left to add recurring logic here...
                                </div>
                            ) : (
                                loopBlocks.map((b, idx) => renderBlock(b, idx, "loop"))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
