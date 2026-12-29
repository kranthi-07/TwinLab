import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";

export default function ConfirmDeleteModal({
    isOpen,
    title = "Confirm Delete",
    message = "Are you sure you want to delete this?",
    confirmLabel = "Delete",
    onConfirm,
    onCancel
}) {
    return createPortal(
        <AnimatePresence>
            {isOpen && (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onCancel}
                style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 280000,
                    background: "rgba(2, 6, 23, 0.72)",
                    backdropFilter: "blur(8px)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 20
                }}
            >
                <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 8 }}
                    transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        width: "100%",
                        maxWidth: 420,
                        background: "var(--bg-panel, #0f172a)",
                        border: "1px solid rgba(239, 68, 68, 0.35)",
                        borderRadius: 16,
                        boxShadow: "0 24px 64px rgba(0, 0, 0, 0.55)",
                        padding: 22,
                        color: "var(--text-primary, #f8fafc)"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                        <div
                            style={{
                                width: 42,
                                height: 42,
                                borderRadius: 12,
                                background: "rgba(239, 68, 68, 0.16)",
                                border: "1px solid rgba(239, 68, 68, 0.4)",
                                color: "#f87171",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 20,
                                flexShrink: 0
                            }}
                        >
                            <i className="ri-delete-bin-line" />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{title}</h3>
                        </div>
                    </div>

                    <p style={{ margin: "0 0 20px", fontSize: 13, lineHeight: 1.55, color: "var(--text-secondary, #94a3b8)" }}>
                        {message}
                    </p>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                        <button
                            type="button"
                            onClick={onCancel}
                            style={{
                                padding: "8px 16px",
                                borderRadius: 9,
                                border: "1px solid rgba(148, 163, 184, 0.25)",
                                background: "rgba(30, 41, 59, 0.7)",
                                color: "#e2e8f0",
                                fontSize: 13,
                                fontWeight: 700,
                                cursor: "pointer"
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={onConfirm}
                            style={{
                                padding: "8px 16px",
                                borderRadius: 9,
                                border: "1px solid rgba(239, 68, 68, 0.5)",
                                background: "#ef4444",
                                color: "#ffffff",
                                fontSize: 13,
                                fontWeight: 800,
                                cursor: "pointer"
                            }}
                        >
                            {confirmLabel}
                        </button>
                    </div>
                </motion.div>
            </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}
