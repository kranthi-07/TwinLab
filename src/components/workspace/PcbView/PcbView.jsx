import "./PcbView.css";
import { useEffect, useMemo, useState } from "react";
import { getComponentTerminalPoints } from "../../../utils/componentGeometry";

const MASK_THEMES = {
    green: { bg: "#063b24", pour: "#0a4f31", border: "#eab308", label: "FR4 Green" },
    black: { bg: "#111827", pour: "#1f2937", border: "#94a3b8", label: "Matte Black" },
    blue: { bg: "#0c2d5e", pour: "#143d7a", border: "#fbbf24", label: "Royal Blue" },
    red: { bg: "#4c0d14", pour: "#69141e", border: "#fde047", label: "Crimson Red" }
};

function PcbView({
    components = [],
    wires = [],
    projectName = "Project - 1",
    onClose
}) {
    const [activeLayer, setActiveLayer] = useState("F.Cu");
    const [traceWidthMm, setTraceWidthMm] = useState(0.5);
    const [maskTheme, setMaskTheme] = useState("green");
    const [showPour, setShowPour] = useState(true);
    const [showRatsnest, setShowRatsnest] = useState(true);
    const [showSilk, setShowSilk] = useState(true);
    const [snapGrid, setSnapGrid] = useState(true);

    const [pcbOffsets, setPcbOffsets] = useState({}); // compId -> { dx, dy }
    const [draggingComp, setDraggingComp] = useState(null);
    const [traces, setTraces] = useState([]); // { id, layer, widthMm, points, fromKey, toKey }
    const [vias, setVias] = useState([]); // { id, x, y }
    const [selectedTraceId, setSelectedTraceId] = useState(null);
    const [pendingPad, setPendingPad] = useState(null);
    const [pan, setPan] = useState({ x: 80, y: 135 });
    const [zoom, setZoom] = useState(1);
    const [draggingPan, setDraggingPan] = useState(null);

    const visibleComps = useMemo(
        () => (components || []).filter(c => c && !c.type?.startsWith("breadboard")),
        [components]
    );

    // Base normalization origin
    const baseOrigin = useMemo(() => {
        if (visibleComps.length === 0) return { ox: 0, oy: 0 };
        let minX = Infinity, minY = Infinity;
        visibleComps.forEach(c => {
            minX = Math.min(minX, c.x || 0);
            minY = Math.min(minY, c.y || 0);
            getComponentTerminalPoints(c).forEach(p => {
                minX = Math.min(minX, p.x);
                minY = Math.min(minY, p.y);
            });
        });
        return { ox: isFinite(minX) ? minX - 50 : 0, oy: isFinite(minY) ? minY - 50 : 0 };
    }, [visibleComps]);

    // Footprints & Pads (with interactive dragging offsets)
    const { footprints, padLookup, boardBounds } = useMemo(() => {
        if (visibleComps.length === 0) {
            return {
                footprints: [],
                padLookup: new Map(),
                boardBounds: { x: 0, y: 0, width: 640, height: 380 }
            };
        }

        let maxX = 480, maxY = 300;
        const lookup = new Map();

        const fps = visibleComps.map(c => {
            const off = pcbOffsets[c.id] || { dx: 0, dy: 0 };
            const fx = Math.round((c.x || 0) - baseOrigin.ox + off.dx);
            const fy = Math.round((c.y || 0) - baseOrigin.oy + off.dy);
            const fw = c.width || 72;
            const fh = c.height || 48;
            maxX = Math.max(maxX, fx + fw + 60);
            maxY = Math.max(maxY, fy + fh + 60);

            const pads = getComponentTerminalPoints(c).map((p, idx) => {
                const px = Math.round(p.x - baseOrigin.ox + off.dx);
                const py = Math.round(p.y - baseOrigin.oy + off.dy);
                maxX = Math.max(maxX, px + 50);
                maxY = Math.max(maxY, py + 50);
                const key = `${c.id}:${p.term || idx}`;
                const pad = { key, compId: c.id, term: p.term || `P${idx + 1}`, x: px, y: py, worldX: p.x, worldY: p.y };
                lookup.set(key, pad);
                return pad;
            });

            return {
                id: c.id,
                des: c.designator || c.name || c.type,
                x: fx,
                y: fy,
                w: fw,
                h: fh,
                pads
            };
        });

        return {
            footprints: fps,
            padLookup: lookup,
            boardBounds: { x: 0, y: 0, width: Math.max(580, maxX), height: Math.max(360, maxY) }
        };
    }, [visibleComps, pcbOffsets, baseOrigin]);

    // Ratsnest airwires computed from workspace wires
    const ratsnest = useMemo(() => {
        const allPads = Array.from(padLookup.values());
        if (allPads.length === 0) return [];
        const findNearestPad = (wx, wy) => {
            let best = null;
            let minD = 34;
            for (const p of allPads) {
                const d = Math.hypot(p.worldX - wx, p.worldY - wy);
                if (d < minD) {
                    minD = d;
                    best = p;
                }
            }
            return best;
        };

        return (wires || [])
            .filter(w => w && Array.isArray(w.points) && w.points.length >= 2)
            .map(w => {
                const p0 = findNearestPad(w.points[0].x, w.points[0].y);
                const p1 = findNearestPad(w.points[w.points.length - 1].x, w.points[w.points.length - 1].y);
                if (!p0 || !p1 || p0.key === p1.key) return null;
                return { id: w.id, from: p0, to: p1 };
            })
            .filter(Boolean);
    }, [wires, padLookup]);

    // Resolve live trace endpoints from padLookup so dragging a footprint stretches/updates connected traces!
    const liveTraces = useMemo(() => {
        return traces.map(t => {
            const pFrom = padLookup.get(t.fromKey);
            const pTo = padLookup.get(t.toKey);
            if (!pFrom || !pTo) return t;
            const dx = pTo.x - pFrom.x;
            const dy = pTo.y - pFrom.y;
            // 45-degree chamfered octilinear trace routing
            const step = Math.min(Math.abs(dx), Math.abs(dy));
            const sx = dx >= 0 ? 1 : -1;
            const sy = dy >= 0 ? 1 : -1;
            const mid = { x: pFrom.x + sx * step, y: pFrom.y + sy * step };
            return {
                ...t,
                points: [{ x: pFrom.x, y: pFrom.y }, mid, { x: pTo.x, y: pTo.y }]
            };
        });
    }, [traces, padLookup]);

    const routedPairs = useMemo(() => {
        const set = new Set();
        liveTraces.forEach(t => {
            set.add(`${t.fromKey}->${t.toKey}`);
            set.add(`${t.toKey}->${t.fromKey}`);
        });
        return set;
    }, [liveTraces]);

    const unroutedNets = useMemo(
        () => ratsnest.filter(n => !routedPairs.has(`${n.from.key}->${n.to.key}`)),
        [ratsnest, routedPairs]
    );

    const boardW = boardBounds?.width || 640;
    const boardH = boardBounds?.height || 380;

    const offBoardCount = useMemo(() => {
        let errs = 0;
        footprints.forEach(fp => {
            if (fp.x < 6 || fp.y < 6 || fp.x + fp.w > boardW - 6 || fp.y + fp.h > boardH - 6) errs++;
        });
        liveTraces.forEach(tr => {
            if ((tr.points || []).some(p => p.x < 6 || p.y < 6 || p.x > boardW - 6 || p.y > boardH - 6)) errs++;
        });
        return errs;
    }, [footprints, liveTraces, boardW, boardH]);

    const overlapCount = useMemo(() => {
        let overlaps = 0;
        for (let i = 0; i < footprints.length; i++) {
            const a = footprints[i];
            for (let j = i + 1; j < footprints.length; j++) {
                const b = footprints[j];
                const sepX = a.x + a.w + 4 <= b.x || b.x + b.w + 4 <= a.x;
                const sepY = a.y + a.h + 4 <= b.y || b.y + b.h + 4 <= a.y;
                if (!sepX && !sepY) overlaps++;
            }
        }
        return overlaps;
    }, [footprints]);

    const drcErrorsTotal = unroutedNets.length + offBoardCount + overlapCount;

    // Delete selected trace with Delete/Backspace
    useEffect(() => {
        const onKey = (e) => {
            if ((e.key === "Delete" || e.key === "Backspace") && selectedTraceId) {
                setTraces(prev => prev.filter(t => t.id !== selectedTraceId));
                setSelectedTraceId(null);
            } else if (e.key === "Escape") {
                setPendingPad(null);
                setSelectedTraceId(null);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [selectedTraceId]);

    const handlePadClick = (e, pad) => {
        e.stopPropagation();
        if (!pendingPad) {
            setPendingPad(pad);
            return;
        }
        if (pendingPad.key === pad.key) {
            setPendingPad(null);
            return;
        }
        const id = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        setTraces(prev => [
            ...prev,
            {
                id,
                layer: activeLayer,
                widthMm: traceWidthMm,
                fromKey: pendingPad.key,
                toKey: pad.key,
                points: [{ x: pendingPad.x, y: pendingPad.y }, { x: pad.x, y: pad.y }]
            }
        ]);
        setPendingPad(null);
    };

    const handleAutoRoute = () => {
        if (unroutedNets.length === 0) return;
        const clampX = (v) => Math.max(12, Math.min(boardW - 12, v));
        const clampY = (v) => Math.max(12, Math.min(boardH - 12, v));
        const newTraces = unroutedNets.map((n, idx) => {
            const x1 = clampX(n.from.x);
            const y1 = clampY(n.from.y);
            const x2 = clampX(n.to.x);
            const y2 = clampY(n.to.y);
            const dx = x2 - x1;
            const dy = y2 - y1;
            const pts = Math.abs(dx) < 2 || Math.abs(dy) < 2
                ? [{ x: x1, y: y1 }, { x: x2, y: y2 }]
                : (() => {
                    const step = Math.min(Math.abs(dx), Math.abs(dy), 18);
                    const mx = clampX(x1 + Math.sign(dx) * (Math.abs(dx) - step));
                    return [{ x: x1, y: y1 }, { x: mx, y: y1 }, { x: x2, y: y2 }];
                })();
            return {
                id: `auto_${n.id}_${idx}`,
                layer: idx % 2 === 0 ? "F.Cu" : "B.Cu",
                widthMm: traceWidthMm,
                fromKey: n.from.key,
                toKey: n.to.key,
                points: pts
            };
        });
        setTraces(prev => [...prev, ...newTraces]);
    };

    const handleToggleTraceLayer = () => {
        if (!selectedTraceId) return;
        setTraces(prev => prev.map(t => t.id === selectedTraceId ? { ...t, layer: t.layer === "F.Cu" ? "B.Cu" : "F.Cu" } : t));
    };

    const handleAddViaOnSelected = () => {
        const tr = liveTraces.find(t => t.id === selectedTraceId);
        if (!tr || !tr.points?.[1]) return;
        setVias(prev => [...prev, { id: `via_${Date.now()}`, x: tr.points[1].x, y: tr.points[1].y }]);
    };

    const downloadFile = (filename, content) => {
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    const exportGerberBundle = () => {
        const safeName = projectName.replace(/[^a-zA-Z0-9_-]/g, "_");
        const buildLayerGbr = (layerName) => {
            const lines = [
                `G04 TwinLab v4.0 RS-274X Gerber (${layerName})*`,
                `G04 Project: ${projectName}*`,
                "%FSLAX34Y34*%",
                "%MOMM*%",
                "%ADD10C,0.250*%",
                "%ADD11C,0.500*%",
                "%ADD12C,1.600*%",
                "G01*",
                "D12*"
            ];
            padLookup.forEach(p => {
                lines.push(`X${Math.round(p.x * 254)}Y${Math.round(p.y * 254)}D03*`);
            });
            vias.forEach(v => {
                lines.push(`X${Math.round(v.x * 254)}Y${Math.round(v.y * 254)}D03*`);
            });
            liveTraces.filter(t => t.layer === layerName).forEach(tr => {
                lines.push(tr.widthMm >= 0.5 ? "D11*" : "D10*");
                tr.points.forEach((pt, idx) => {
                    lines.push(`X${Math.round(pt.x * 254)}Y${Math.round(pt.y * 254)}${idx === 0 ? "D02" : "D01"}*`);
                });
            });
            lines.push("M02*");
            return lines.join("\n");
        };

        const drillLines = [
            "M48",
            "METRIC,TZ",
            "T1C0.800",
            "%",
            "T1",
            ...Array.from(padLookup.values()).map(p => `X${(p.x * 0.254).toFixed(3)}Y${(p.y * 0.254).toFixed(3)}`),
            ...vias.map(v => `X${(v.x * 0.254).toFixed(3)}Y${(v.y * 0.254).toFixed(3)}`),
            "M30"
        ].join("\n");

        downloadFile(`${safeName}_F_Cu.gbr`, buildLayerGbr("F.Cu"));
        setTimeout(() => downloadFile(`${safeName}_B_Cu.gbr`, buildLayerGbr("B.Cu")), 150);
        setTimeout(() => downloadFile(`${safeName}_PTH.drl`, drillLines), 300);
    };

    const theme = MASK_THEMES[maskTheme] || MASK_THEMES.green;
    const strokePx = traceWidthMm === 1.0 ? 5.2 : traceWidthMm === 0.5 ? 3.4 : 2.0;

    return (
        <div
            className="pcb-view-container"
            onWheel={(e) => {
                e.preventDefault();
                setZoom(z => Math.max(0.4, Math.min(2.6, +(z + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))));
            }}
            onMouseDown={(e) => {
                if (e.target.closest(".pcb-toolbar, .pcb-bottom-bar")) return;
                setSelectedTraceId(null);
                setPendingPad(null);
                setDraggingPan({ sx: e.clientX - pan.x, sy: e.clientY - pan.y });
            }}
            onMouseMove={(e) => {
                if (draggingComp) {
                    const dx = (e.clientX - draggingComp.sx) / zoom;
                    const dy = (e.clientY - draggingComp.sy) / zoom;
                    let nx = draggingComp.ox + dx;
                    let ny = draggingComp.oy + dy;
                    if (snapGrid) {
                        nx = Math.round(nx / 10) * 10;
                        ny = Math.round(ny / 10) * 10;
                    }
                    setPcbOffsets(prev => ({ ...prev, [draggingComp.id]: { dx: nx, dy: ny } }));
                } else if (draggingPan) {
                    setPan({ x: e.clientX - draggingPan.sx, y: e.clientY - draggingPan.sy });
                }
            }}
            onMouseUp={() => {
                setDraggingComp(null);
                setDraggingPan(null);
            }}
        >
            <header className="pcb-toolbar">
                <div className="pcb-toolbar-group">
                    <button type="button" className="pcb-btn" onClick={onClose}>
                        <i className="ri-arrow-left-line"></i>
                        <span>Circuit</span>
                    </button>
                    <select className="pcb-select" value={maskTheme} onChange={(e) => setMaskTheme(e.target.value)} title="Soldermask Color">
                        {Object.entries(MASK_THEMES).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                        ))}
                    </select>
                </div>

                <div className="pcb-toolbar-group">
                    <button type="button" className={`pcb-btn layer-top ${activeLayer === "F.Cu" ? "active" : ""}`} onClick={() => setActiveLayer("F.Cu")}>
                        F.Cu (Top)
                    </button>
                    <button type="button" className={`pcb-btn layer-bot ${activeLayer === "B.Cu" ? "active" : ""}`} onClick={() => setActiveLayer("B.Cu")}>
                        B.Cu (Bottom)
                    </button>
                    <select className="pcb-select" value={traceWidthMm} onChange={(e) => setTraceWidthMm(Number(e.target.value))} title="Trace Width">
                        <option value={0.25}>0.25mm Signal</option>
                        <option value={0.5}>0.50mm Standard</option>
                        <option value={1.0}>1.00mm Power</option>
                    </select>
                    <button type="button" className={`pcb-btn ${showPour ? "active" : ""}`} onClick={() => setShowPour(p => !p)}>
                        GND Pour
                    </button>
                    <button type="button" className={`pcb-btn ${showRatsnest ? "active" : ""}`} onClick={() => setShowRatsnest(p => !p)}>
                        Ratsnest
                    </button>
                    <button type="button" className={`pcb-btn ${showSilk ? "active" : ""}`} onClick={() => setShowSilk(p => !p)}>
                        Silk
                    </button>
                    <button type="button" className={`pcb-btn ${snapGrid ? "active" : ""}`} onClick={() => setSnapGrid(p => !p)}>
                        Snap
                    </button>
                </div>

                <div className="pcb-toolbar-group">
                    <button type="button" className="pcb-btn" onClick={handleAutoRoute}>
                        <i className="ri-magic-line"></i>
                        <span>Auto-Route ({unroutedNets.length})</span>
                    </button>
                    {selectedTraceId && (
                        <>
                            <button type="button" className="pcb-btn" onClick={handleToggleTraceLayer}>Flip Layer</button>
                            <button type="button" className="pcb-btn" onClick={handleAddViaOnSelected}>+ Via</button>
                        </>
                    )}
                    <button type="button" className="pcb-btn" onClick={() => { setTraces([]); setVias([]); setPendingPad(null); }}>
                        Clear
                    </button>
                    <span className={`pcb-drc-pill ${drcErrorsTotal === 0 ? "ok" : "warn"}`}>
                        DRC: {drcErrorsTotal === 0
                            ? "PASS (0 Errors)"
                            : `${unroutedNets.length} Unrouted${offBoardCount > 0 ? ` · ${offBoardCount} Off-Board` : ""}${overlapCount > 0 ? ` · ${overlapCount} Overlap` : ""}`}
                    </span>
                    <button type="button" className="pcb-btn primary" onClick={exportGerberBundle}>
                        <i className="ri-download-2-line"></i>
                        <span>Export Gerber + Drill</span>
                    </button>
                </div>
            </header>

            <svg className="pcb-svg-viewport">
                <defs>
                    <pattern id="pcb-gnd-hatch" width="10" height="10" patternUnits="userSpaceOnUse">
                        <path d="M 0 10 L 10 0" stroke={theme.pour} strokeWidth="1.2" opacity="0.55" />
                    </pattern>
                </defs>
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                    {/* FR4 PCB Board */}
                    <rect
                        x={boardBounds.x}
                        y={boardBounds.y}
                        width={boardBounds.width}
                        height={boardBounds.height}
                        rx="10"
                        fill={theme.bg}
                        stroke={theme.border}
                        strokeWidth="2.5"
                    />
                    {/* Ground Copper Pour */}
                    {showPour && (
                        <rect
                            x={boardBounds.x + 8}
                            y={boardBounds.y + 8}
                            width={boardBounds.width - 16}
                            height={boardBounds.height - 16}
                            rx="6"
                            fill="url(#pcb-gnd-hatch)"
                            stroke={theme.pour}
                            strokeWidth="1"
                            pointerEvents="none"
                        />
                    )}
                    {/* Mounting Holes */}
                    {[
                        [18, 18],
                        [boardBounds.width - 18, 18],
                        [18, boardBounds.height - 18],
                        [boardBounds.width - 18, boardBounds.height - 18]
                    ].map(([hx, hy], idx) => (
                        <circle key={idx} cx={hx} cy={hy} r="8" fill="#060911" stroke="#fbbf24" strokeWidth="2.5" />
                    ))}

                    {/* B.Cu Traces */}
                    {liveTraces.filter(t => t.layer === "B.Cu").map(t => {
                        const sel = selectedTraceId === t.id;
                        const w = t.widthMm === 1.0 ? 5.2 : t.widthMm === 0.5 ? 3.4 : 2.0;
                        return (
                            <polyline
                                key={t.id}
                                points={t.points.map(p => `${p.x},${p.y}`).join(" ")}
                                fill="none"
                                stroke={sel ? "#facc15" : "#3b82f6"}
                                strokeWidth={sel ? w + 2 : w}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                opacity="0.88"
                                style={{ cursor: "pointer" }}
                                onClick={(e) => { e.stopPropagation(); setSelectedTraceId(t.id); }}
                            />
                        );
                    })}

                    {/* F.Cu Traces */}
                    {liveTraces.filter(t => t.layer === "F.Cu").map(t => {
                        const sel = selectedTraceId === t.id;
                        const w = t.widthMm === 1.0 ? 5.2 : t.widthMm === 0.5 ? 3.4 : 2.0;
                        return (
                            <polyline
                                key={t.id}
                                points={t.points.map(p => `${p.x},${p.y}`).join(" ")}
                                fill="none"
                                stroke={sel ? "#facc15" : "#ef4444"}
                                strokeWidth={sel ? w + 2 : w}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                opacity="0.92"
                                style={{ cursor: "pointer" }}
                                onClick={(e) => { e.stopPropagation(); setSelectedTraceId(t.id); }}
                            />
                        );
                    })}

                    {/* Vias */}
                    {vias.map(v => (
                        <g key={v.id}>
                            <circle cx={v.x} cy={v.y} r="4.5" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1" />
                            <circle cx={v.x} cy={v.y} r="2" fill="#060911" />
                        </g>
                    ))}

                    {/* Ratsnest */}
                    {showRatsnest && unroutedNets.map(n => (
                        <line
                            key={n.id}
                            x1={n.from.x}
                            y1={n.from.y}
                            x2={n.to.x}
                            y2={n.to.y}
                            stroke="#eab308"
                            strokeWidth="1.1"
                            strokeDasharray="4 4"
                            opacity="0.7"
                            pointerEvents="none"
                        />
                    ))}

                    {/* Draggable Footprints & Pads */}
                    {footprints.map(fp => (
                        <g
                            key={fp.id}
                            style={{ cursor: "grab" }}
                            onMouseDown={(e) => {
                                e.stopPropagation();
                                const cur = pcbOffsets[fp.id] || { dx: 0, dy: 0 };
                                setDraggingComp({ id: fp.id, sx: e.clientX, sy: e.clientY, ox: cur.dx, oy: cur.dy });
                            }}
                        >
                            {showSilk && (
                                <>
                                    <rect
                                        x={fp.x - 4}
                                        y={fp.y - 4}
                                        width={fp.w + 8}
                                        height={fp.h + 8}
                                        rx="3"
                                        fill="rgba(255,255,255,0.02)"
                                        stroke="#e2e8f0"
                                        strokeWidth="1"
                                        strokeDasharray="3 2"
                                        opacity="0.6"
                                    />
                                    <text x={fp.x} y={fp.y - 8} fill="#f8fafc" fontSize="9" fontFamily="monospace" fontWeight="bold">
                                        {fp.des}
                                    </text>
                                </>
                            )}
                            {fp.pads.map(p => {
                                const isSel = pendingPad?.key === p.key;
                                return (
                                    <g key={p.key} onClick={(e) => handlePadClick(e, p)} style={{ cursor: "crosshair" }}>
                                        <circle
                                            cx={p.x}
                                            cy={p.y}
                                            r={isSel ? 6.5 : Math.max(4.8, strokePx + 1.5)}
                                            fill="#d97706"
                                            stroke={isSel ? "#38bdf8" : "#fbbf24"}
                                            strokeWidth={isSel ? 2 : 1.2}
                                        />
                                        <circle cx={p.x} cy={p.y} r="2" fill="#060911" />
                                    </g>
                                );
                            })}
                        </g>
                    ))}
                </g>
            </svg>

            <div className="pcb-bottom-bar">
                <span>Layer: <b style={{ color: activeLayer === "F.Cu" ? "#fca5a5" : "#93c5fd" }}>{activeLayer}</b></span>
                <span>• Drag footprints to place</span>
                <span>• Click 2 pads to route 45° trace</span>
                <span>• Click trace + Del to delete</span>
            </div>
        </div>
    );
}

export default PcbView;
