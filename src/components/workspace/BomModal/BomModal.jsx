import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./BomModal.css";
import { generateBom, exportBomCsv, copyBomMarkdown } from "../../../utils/bomGenerator";

export default function BomModal({ isOpen, onClose, components = [], wires = [], projectName = "TwinLab Project" }) {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [copied, setCopied] = useState(false);

    // Close on Escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                onClose?.();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    // Generate BOM data
    const bomData = useMemo(() => {
        return generateBom(components, wires);
    }, [components, wires]);

    // Unique categories list
    const categories = useMemo(() => {
        const cats = new Set(["All"]);
        (bomData.items || []).forEach(it => {
            if (it.category) cats.add(it.category);
        });
        return Array.from(cats);
    }, [bomData.items]);

    // Filter items based on category and search query
    const filteredItems = useMemo(() => {
        return (bomData.items || []).filter(item => {
            const matchesCategory = selectedCategory === "All" || item.category === selectedCategory;
            const q = searchQuery.toLowerCase().trim();
            const matchesQuery = !q || (
                (item.partName && item.partName.toLowerCase().includes(q)) ||
                (item.designatorText && item.designatorText.toLowerCase().includes(q)) ||
                (item.spec && item.spec.toLowerCase().includes(q)) ||
                (item.packageType && item.packageType.toLowerCase().includes(q)) ||
                (item.category && item.category.toLowerCase().includes(q))
            );
            return matchesCategory && matchesQuery;
        });
    }, [bomData.items, selectedCategory, searchQuery]);

    const handleCopyMarkdown = () => {
        const success = copyBomMarkdown(bomData, projectName);
        if (success) {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleExportCsv = () => {
        exportBomCsv(bomData, projectName);
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="bom-modal-overlay"
                    onClick={onClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                >
                    <motion.div
                        className="bom-modal-card"
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.95, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 12 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                {/* Header */}
                <div className="bom-modal-header">
                    <div className="bom-header-left">
                        <div className="bom-header-icon">
                            <i className="ri-file-list-3-line" />
                        </div>
                        <div className="bom-header-title-wrap">
                            <div className="bom-header-title">Bill of Materials (BOM) & Sourcing</div>
                            <div className="bom-header-sub">
                                {projectName} &bull; Standard Hardware Engineering Parts List
                            </div>
                        </div>
                    </div>
                    <button className="bom-close-btn" onClick={onClose} title="Close BOM (Esc)">
                        <i className="ri-close-line" />
                    </button>
                </div>

                {/* Metric Statistics Row */}
                <div className="bom-stats-bar">
                    <div className="bom-stat-card">
                        <div className="bom-stat-lbl">Unique Line Items</div>
                        <div className="bom-stat-val">{bomData.items.length}</div>
                    </div>
                    <div className="bom-stat-card">
                        <div className="bom-stat-lbl">Total Components</div>
                        <div className="bom-stat-val">{bomData.totalComponentsCount}</div>
                    </div>
                    <div className="bom-stat-card">
                        <div className="bom-stat-lbl">Jumper Wires</div>
                        <div className="bom-stat-val">{bomData.totalWiresCount}</div>
                    </div>
                    <div className="bom-stat-card">
                        <div className="bom-stat-lbl">Est. Sourcing Cost</div>
                        <div className="bom-stat-val accent">${bomData.totalCost.toFixed(2)}</div>
                    </div>
                </div>

                {/* Controls & Search Toolbar */}
                <div className="bom-toolbar">
                    <div className="bom-search-wrap">
                        <i className="ri-search-line" />
                        <input
                            type="text"
                            className="bom-search-input"
                            placeholder="Search parts, values, packages, designators..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            autoFocus
                        />
                        {searchQuery && (
                            <button
                                style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: 0 }}
                                onClick={() => setSearchQuery("")}
                            >
                                <i className="ri-close-circle-fill" />
                            </button>
                        )}
                    </div>

                    <div className="bom-actions-right">
                        <button
                            className="bom-action-btn secondary"
                            onClick={handleCopyMarkdown}
                            title="Copy BOM table as formatted Markdown"
                        >
                            <i className={copied ? "ri-check-line" : "ri-file-copy-line"} />
                            {copied ? "Copied MD!" : "Copy Markdown"}
                        </button>
                        <button
                            className="bom-action-btn secondary"
                            onClick={handlePrint}
                            title="Print or Save as PDF"
                        >
                            <i className="ri-printer-line" />
                            Print / PDF
                        </button>
                        <button
                            className="bom-action-btn primary"
                            onClick={handleExportCsv}
                            title="Download standard RFC 4180 CSV for DigiKey / Mouser"
                        >
                            <i className="ri-download-2-line" />
                            Export CSV
                        </button>
                    </div>
                </div>

                {/* Category Filter Pills */}
                {categories.length > 2 && (
                    <div className="bom-category-pills">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                className={`bom-pill ${selectedCategory === cat ? "active" : ""}`}
                                onClick={() => setSelectedCategory(cat)}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                )}

                {/* Table Container */}
                <div className="bom-table-container">
                    {filteredItems.length === 0 ? (
                        <div className="bom-empty-state">
                            <i className="ri-inbox-line" />
                            <div className="bom-empty-title">
                                {searchQuery ? "No components match your search filter" : "No components in this circuit yet"}
                            </div>
                            <div style={{ fontSize: "12px", color: "#64748b" }}>
                                {searchQuery ? "Try clearing search or picking another category" : "Add components to the workspace to generate a parts list."}
                            </div>
                        </div>
                    ) : (
                        <table className="bom-table">
                            <thead>
                                <tr>
                                    <th className="bom-col-num">#</th>
                                    <th>Part Name & Category</th>
                                    <th>Designators</th>
                                    <th>Specifications / Value</th>
                                    <th>Package / Footprint</th>
                                    <th style={{ textAlign: "center" }}>Qty</th>
                                    <th style={{ textAlign: "right" }}>Est. Unit ($)</th>
                                    <th style={{ textAlign: "right" }}>Total ($)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredItems.map((item) => (
                                    <tr key={`${item.partName}-${item.designatorText}`}>
                                        <td className="bom-col-num">{item.itemNumber}</td>
                                        <td>
                                            <div className="bom-part-cell">
                                                <span className="bom-part-name">{item.partName}</span>
                                                <span className="bom-part-cat">{item.category}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="bom-designator-pill">{item.designatorText}</span>
                                        </td>
                                        <td>
                                            <span className="bom-spec-val">{item.spec}</span>
                                        </td>
                                        <td>
                                            <span className="bom-pkg-val">{item.packageType}</span>
                                        </td>
                                        <td className="bom-qty-cell">{item.qty}</td>
                                        <td style={{ textAlign: "right", fontFamily: "'JetBrains Mono', monospace", color: "#94a3b8" }}>
                                            ${item.unitPrice.toFixed(2)}
                                        </td>
                                        <td className="bom-price-cell">
                                            ${item.totalPrice.toFixed(2)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Footer Total Bar */}
                <div className="bom-modal-footer">
                    <div className="bom-footer-note">
                        <i className="ri-information-line" />
                        <span>Estimated prices are typical retail averages for low-quantity electronic hobbyist/maker prototyping.</span>
                    </div>
                    <div className="bom-footer-total">
                        <span className="bom-total-lbl">Circuit Total Cost:</span>
                        <span className="bom-total-price">${bomData.totalCost.toFixed(2)}</span>
                    </div>
                </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
