import { useEffect, useState } from "react";
import "./WorkspaceLayout.css";
import Workspace from "../pages/workspace/workspace";

function isMobilePortrait() {
    if (typeof window === "undefined") return false;
    return window.innerWidth <= 900 && window.innerHeight > window.innerWidth;
}

function WorkspaceLayout({ onBackToHome }) {
    const [portraitLock, setPortraitLock] = useState(() => isMobilePortrait());

    useEffect(() => {
        const updateOrientation = () => setPortraitLock(isMobilePortrait());
        window.addEventListener("resize", updateOrientation);
        window.addEventListener("orientationchange", updateOrientation);
        try {
            if (window.innerWidth <= 900 && screen?.orientation?.lock) {
                screen.orientation.lock("landscape").catch(() => {});
            }
        } catch {}
        return () => {
            window.removeEventListener("resize", updateOrientation);
            window.removeEventListener("orientationchange", updateOrientation);
        };
    }, []);

    return (
        <div className="workspace-layout">
            <Workspace onBackToHome={onBackToHome} />

            {portraitLock && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 260000,
                        background: "rgba(2, 6, 23, 0.94)",
                        backdropFilter: "blur(12px)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 24,
                        textAlign: "center",
                        color: "#f8fafc"
                    }}
                >
                    <div
                        style={{
                            width: 68,
                            height: 68,
                            borderRadius: 18,
                            background: "rgba(56, 189, 248, 0.14)",
                            border: "1px solid rgba(56, 189, 248, 0.35)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 32,
                            color: "#38bdf8",
                            marginBottom: 16,
                            transform: "rotate(90deg)"
                        }}
                    >
                        <i className="ri-smartphone-line"></i>
                    </div>
                    <h2 style={{ margin: "0 0 8px", fontSize: 19, fontWeight: 800 }}>
                        Rotate to Landscape Mode
                    </h2>
                    <p style={{ margin: "0 0 20px", maxWidth: 300, fontSize: 13, lineHeight: 1.5, color: "#94a3b8" }}>
                        Tilt your phone sideways to use TwinLab Studio Workspace in landscape mode.
                    </p>
                    {onBackToHome && (
                        <button
                            type="button"
                            onClick={onBackToHome}
                            style={{
                                padding: "10px 18px",
                                borderRadius: 10,
                                border: "1px solid rgba(255, 255, 255, 0.16)",
                                background: "rgba(255, 255, 255, 0.08)",
                                color: "#e2e8f0",
                                fontSize: 13,
                                fontWeight: 700,
                                cursor: "pointer"
                            }}
                        >
                            Back to Home
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default WorkspaceLayout;
