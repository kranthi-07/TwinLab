import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import bugReportService, { compressScreenshotFile } from "../../services/bugReportService";
import { useOnlineStatus, requireOnline, showOfflineModal, probeOnlineStatus } from "../../utils/networkStatus";
import "./BugReporterPage.css";

const BUG_CATEGORIES = [
    "Circuit Simulation",
    "Code Editor & MCU",
    "3D Arena / PCB View",
    "UI / Layout",
    "Desktop App (.exe / PWA)",
    "Auth / Cloud Sync",
    "Other"
];

export default function BugReporterPage() {
    const isOnline = useOnlineStatus();

    useEffect(() => {
        probeOnlineStatus();
    }, []);
    const [title, setTitle] = useState("");
    const [category, setCategory] = useState("Circuit Simulation");
    const [severity, setSeverity] = useState("Medium");
    const [description, setDescription] = useState("");
    const [steps, setSteps] = useState("");
    const [screenshots, setScreenshots] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const fileInputRef = useRef(null);

    const addFiles = async (files) => {
        const arr = Array.from(files || []).slice(0, Math.max(0, 3 - screenshots.length));
        if (arr.length === 0) return;
        const compressed = [];
        for (const f of arr) {
            try {
                const dataUrl = await compressScreenshotFile(f);
                compressed.push(dataUrl);
            } catch (err) {
                setFeedback({ type: "error", text: err?.message || "Could not process image." });
            }
        }
        if (compressed.length > 0) {
            setScreenshots((prev) => [...prev, ...compressed].slice(0, 3));
        }
    };

    const handlePaste = async (e) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        const images = [];
        for (const item of items) {
            if (item.type?.startsWith("image/")) {
                const f = item.getAsFile();
                if (f) images.push(f);
            }
        }
        if (images.length > 0) {
            e.preventDefault();
            await addFiles(images);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!requireOnline("Bug Report Submission", "Submitting bug reports and screenshots to the TwinLab team requires an active internet connection.")) {
            return;
        }
        setFeedback(null);
        setSubmitting(true);
        try {
            const res = await bugReportService.submitBugReport({
                title,
                category,
                severity,
                description,
                steps,
                screenshots
            });
            if (!res.success) {
                setFeedback({ type: "error", text: res.error || "Could not submit bug report." });
                return;
            }
            setTitle("");
            setDescription("");
            setSteps("");
            setScreenshots([]);
            setFeedback({
                type: "success",
                text: "Bug report sent! Our admin team will review your report and screenshots."
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="bug-page-root" onPaste={handlePaste}>
            <motion.section
                className="bug-hero-card"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
            >
                <div className="bug-badge">
                    <i className="ri-bug-line" />
                    <span>BUG REPORTER &amp; FEEDBACK</span>
                </div>
                <h1>Report a Bug or Glitch</h1>
                <p>
                    Found something broken or irritating? Upload or paste (<code>Ctrl+V</code>) up to 3 screenshots and describe what happened.
                </p>
            </motion.section>

            {!isOnline && (
                <div className="twin-offline-banner">
                    <div className="twin-offline-banner-left">
                        <div className="twin-offline-banner-icon">
                            <i className="ri-wifi-off-line" />
                        </div>
                        <div className="twin-offline-banner-text">
                            <strong>Internet Connection Needed to Submit</strong>
                            <span>You can draft your bug report and attach screenshots now, then send once online.</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="twin-offline-retry-btn"
                        onClick={() =>
                            showOfflineModal({
                                feature: "Bug Report Submission",
                                description: "Sending bug reports and screenshots to the TwinLab team requires an active internet connection."
                            })
                        }
                    >
                        <i className="ri-wifi-off-line" />
                        <span>Status</span>
                    </button>
                </div>
            )}

            {feedback && (
                <div
                    className="bug-success-banner"
                    style={
                        feedback.type === "error"
                            ? { background: "rgba(239,68,68,0.14)", borderColor: "rgba(239,68,68,0.38)", color: "#fca5a5" }
                            : undefined
                    }
                >
                    <i className={feedback.type === "error" ? "ri-error-warning-line" : "ri-checkbox-circle-line"} />
                    <span>{feedback.text}</span>
                </div>
            )}

            <form className="bug-form-card" onSubmit={handleSubmit}>
                <div className="bug-form-grid">
                    <div className="bug-field full">
                        <label>Issue Title *</label>
                        <input
                            type="text"
                            placeholder="e.g., Oscilloscope waveform freezes when switching to AC coupling"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                        />
                    </div>

                    <div className="bug-field">
                        <label>Area / Category</label>
                        <select value={category} onChange={(e) => setCategory(e.target.value)}>
                            {BUG_CATEGORIES.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>

                    <div className="bug-field">
                        <label>Severity</label>
                        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                            <option value="Low">Low (Minor visual glitch)</option>
                            <option value="Medium">Medium (Annoying / workaround exists)</option>
                            <option value="High">High (Feature broken / crash)</option>
                        </select>
                    </div>

                    <div className="bug-field full">
                        <label>What happened? *</label>
                        <textarea
                            rows={4}
                            placeholder="Describe the bug clearly..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            required
                        />
                    </div>

                    <div className="bug-field full">
                        <label>Steps to Reproduce (Optional)</label>
                        <textarea
                            rows={2}
                            placeholder="1. Open Workspace  2. Drag NE555  3. Click Run..."
                            value={steps}
                            onChange={(e) => setSteps(e.target.value)}
                        />
                    </div>

                    <div className="bug-field full">
                        <label>Screenshots (Up to 3 — click to upload or press Ctrl+V anywhere here)</label>
                        <div
                            className="bug-dropzone"
                            onClick={() => fileInputRef.current?.click()}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                addFiles(e.dataTransfer?.files);
                            }}
                        >
                            <i className="ri-image-add-line" />
                            <strong style={{ fontSize: 13 }}>Click to choose screenshots, drag &amp; drop, or press Ctrl+V</strong>
                            <span style={{ fontSize: 11.5, color: "var(--text-muted, #94a3b8)" }}>
                                Automatically compressed for fast upload ({screenshots.length}/3 attached)
                            </span>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                multiple
                                hidden
                                onChange={(e) => {
                                    addFiles(e.target.files);
                                    e.target.value = "";
                                }}
                            />
                        </div>

                        {screenshots.length > 0 && (
                            <div className="bug-thumbs-grid" style={{ marginTop: 8 }}>
                                {screenshots.map((src, idx) => (
                                    <div key={idx} className="bug-thumb-item">
                                        <img src={src} alt={`Bug screenshot ${idx + 1}`} />
                                        <button
                                            type="button"
                                            className="bug-thumb-remove"
                                            onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                                            title="Remove screenshot"
                                        >
                                            ×
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="bug-submit-row">
                    <span className="bug-env-note">
                        Auto-attached: {typeof window !== "undefined" && window.twinlabDesktop?.isDesktopApp ? "Desktop App" : "Web Browser"} • {typeof window !== "undefined" ? `${window.innerWidth}×${window.innerHeight}` : ""}
                    </span>
                    <button type="submit" className="bug-submit-btn" disabled={submitting}>
                        <i className="ri-send-plane-fill" />
                        <span>{submitting ? "Submitting..." : "Submit Bug Report"}</span>
                    </button>
                </div>
            </form>
        </div>
    );
}
