import { useState, useEffect, useMemo } from "react";
import "./ShareModal.css";
import cloudProjectService from "../../../services/cloudProjectService";

export default function ShareModal({ 
    isOpen, 
    onClose, 
    project, 
    onForkProject, 
    isSharedView = false 
}) {
    const [copiedLink, setCopiedLink] = useState(false);
    const [copiedEmbed, setCopiedEmbed] = useState(false);
    const [showEmbedCode, setShowEmbedCode] = useState(false);

    // Close on Escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose?.();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    // Compute portable cross-laptop share URL
    const shareUrl = useMemo(() => {
        if (!project) return window.location.href;
        const base = `${window.location.origin}${window.location.pathname}`;
        const payload = cloudProjectService.encodeProjectSharePayload(project);
        if (payload && payload.length < 16000) {
            return `${base}#share=snap:${payload}`;
        }
        const targetId = project.cloudId || project.id;
        if (targetId) {
            return `${base}#share=${targetId}`;
        }
        return `${base}#workspace`;
    }, [project]);

    // Embed snippet
    const embedCode = useMemo(() => {
        return `<iframe src="${shareUrl}" width="100%" height="600px" frameborder="0" allow="fullscreen; accelerometer; gyroscope" style="border: 1px solid rgba(255,138,0,0.3); border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.4);" title="${project?.name || "TwinLab Circuit"}"></iframe>`;
    }, [shareUrl, project?.name]);

    const handleCopyLink = () => {
        if (navigator?.clipboard?.writeText) {
            navigator.clipboard.writeText(shareUrl);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2000);
        }
    };

    const handleCopyEmbed = () => {
        if (navigator?.clipboard?.writeText) {
            navigator.clipboard.writeText(embedCode);
            setCopiedEmbed(true);
            setTimeout(() => setCopiedEmbed(false), 2000);
        }
    };

    const handleExportFile = () => {
        if (project) {
            cloudProjectService.exportProjectFile(project);
        }
    };

    const handleImportFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const text = await file.text();
            const res = cloudProjectService.importProjectFromText(text);
            if (!res.success) {
                alert(res.error || "Failed to import .twin file.");
                return;
            }
            onClose?.();
            window.location.hash = "workspace";
            window.location.reload();
        } catch {
            alert("Could not read the selected project file.");
        }
    };

    const handleTwitterShare = () => {
        const text = encodeURIComponent(`Check out my electronic circuit "${project?.name || "Hardware Twin"}" built on @TwinLabX! Simulate and Remix:`);
        const url = encodeURIComponent(shareUrl);
        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank");
    };

    const handleWhatsAppShare = () => {
        const text = encodeURIComponent(`Check out my circuit "${project?.name || "Hardware Twin"}" on TwinLab X: ${shareUrl}`);
        window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
    };

    if (!isOpen || !project) return null;

    const componentsCount = project.components?.length || 0;
    const wiresCount = project.wires?.length || 0;
    const chip = project.chip || "ATmega328P";

    return (
        <div className="share-modal-overlay" onClick={onClose}>
            <div className="share-modal-card" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="share-modal-header">
                    <div className="share-header-left">
                        <div className="share-header-icon">
                            <i className="ri-share-forward-line" />
                        </div>
                        <div className="share-header-title-wrap">
                            <div className="share-header-title">Share Circuit & Remix Hub</div>
                            <div className="share-header-sub">
                                Public Collaboration & "Copy & Tinker" System
                            </div>
                        </div>
                    </div>
                    <button className="share-close-btn" onClick={onClose} title="Close (Esc)">
                        <i className="ri-close-line" />
                    </button>
                </div>

                {/* Body */}
                <div className="share-modal-body">
                    {/* Project Preview Bar */}
                    <div className="share-project-preview-bar">
                        <div className="share-preview-meta">
                            <span className="share-preview-name">{project.name || "Untitled Circuit"}</span>
                            <div className="share-preview-tags">
                                <span>Chip: <strong style={{ color: "#ff8a00" }}>{chip}</strong></span>
                                &bull;
                                <span>Author: <strong>{project.ownerName || "You"}</strong></span>
                            </div>
                        </div>
                        <div style={{ display: "flex", gap: "6px" }}>
                            <span className="share-tag-chip">
                                <i className="ri-cpu-line" /> {componentsCount} parts
                            </span>
                            <span className="share-tag-chip">
                                <i className="ri-git-branch-line" /> {wiresCount} wires
                            </span>
                        </div>
                    </div>

                    {/* Share Link Box */}
                    <div className="share-section-card">
                        <div className="share-section-label">
                            <span>Public Share Link</span>
                            <span style={{ fontSize: "11px", color: "#10b981", fontWeight: 600 }}>
                                <i className="ri-global-line" /> Anyone with link can view & tinker
                            </span>
                        </div>
                        <div className="share-input-group">
                            <input
                                type="text"
                                readOnly
                                value={shareUrl}
                                className="share-link-input"
                                onClick={(e) => e.target.select()}
                            />
                            <button
                                className={`share-copy-btn ${copiedLink ? "copied" : ""}`}
                                onClick={handleCopyLink}
                            >
                                <i className={copiedLink ? "ri-check-line" : "ri-file-copy-line"} />
                                {copiedLink ? "Copied Link!" : "Copy Link"}
                            </button>
                        </div>
                        <div className="share-hint-text">
                            Recipients can explore this 3D simulation in real-time, test the firmware, and click <strong>"Copy and Tinker"</strong> to fork their own editable version.
                        </div>
                    </div>

                    {/* Tinkercad "Copy and Tinker" (Remix / Fork) Callout */}
                    <div className="share-fork-callout">
                        <div className="share-fork-info">
                            <div className="share-fork-title">
                                <i className="ri-git-fork-line" style={{ color: "#ff8a00" }} />
                                <span>Copy & Tinker (Remix Circuit)</span>
                            </div>
                            <div className="share-fork-desc">
                                Create an independent branch of this circuit with all components, wiring, and C++ code duplicated into your personal workspace.
                            </div>
                        </div>
                        <button
                            className="share-fork-btn"
                            onClick={() => {
                                onForkProject?.(project);
                                onClose?.();
                            }}
                        >
                            <i className="ri-file-copy-2-line" />
                            <span>Remix Now</span>
                        </button>
                    </div>

                    {/* Embed Section */}
                    {showEmbedCode ? (
                        <div className="share-section-card">
                            <div className="share-section-label">
                                <span>Embed Circuit Viewer</span>
                                <button
                                    style={{ background: "none", border: "none", color: "#38bdf8", cursor: "pointer", fontSize: "11px", padding: 0 }}
                                    onClick={() => setShowEmbedCode(false)}
                                >
                                    Hide Embed
                                </button>
                            </div>
                            <div className="share-input-group" style={{ padding: "8px 10px" }}>
                                <textarea
                                    readOnly
                                    value={embedCode}
                                    rows={2}
                                    style={{
                                        width: "100%",
                                        background: "transparent",
                                        border: "none",
                                        outline: "none",
                                        color: "#cbd5e1",
                                        fontFamily: "'JetBrains Mono', monospace",
                                        fontSize: "11px",
                                        resize: "none"
                                    }}
                                    onClick={(e) => e.target.select()}
                                />
                                <button
                                    className={`share-copy-btn ${copiedEmbed ? "copied" : ""}`}
                                    onClick={handleCopyEmbed}
                                >
                                    <i className={copiedEmbed ? "ri-check-line" : "ri-code-s-slash-line"} />
                                    {copiedEmbed ? "Copied!" : "Copy Code"}
                                </button>
                            </div>
                        </div>
                    ) : null}

                    {/* Secondary Actions Grid */}
                    <div className="share-secondary-grid">
                        <button
                            className="share-sub-action-btn"
                            onClick={() => setShowEmbedCode(!showEmbedCode)}
                        >
                            <i className="ri-code-box-line" />
                            <span>{showEmbedCode ? "Hide Embed" : "Embed in Web"}</span>
                        </button>
                        <button
                            className="share-sub-action-btn"
                            onClick={handleExportFile}
                            title="Download project as standalone .twin file to share with another laptop"
                        >
                            <i className="ri-download-2-line" />
                            <span>Export .twin</span>
                        </button>
                        <label
                            className="share-sub-action-btn"
                            style={{ cursor: "pointer" }}
                            title="Open a .twin or .json project file"
                        >
                            <i className="ri-upload-2-line" />
                            <span>Import .twin</span>
                            <input
                                type="file"
                                accept=".twin,.json"
                                onChange={handleImportFile}
                                style={{ display: "none" }}
                            />
                        </label>
                        <button
                            className="share-sub-action-btn"
                            onClick={handleTwitterShare}
                            title="Share to Twitter / X"
                        >
                            <i className="ri-twitter-x-line" />
                            <span>Share on X</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
