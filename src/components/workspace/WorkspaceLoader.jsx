import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TwinLabMark } from "../common/TwinLabLogo";
import "./WorkspaceLoader.css";

export default function WorkspaceLoader({ onComplete, duration = 750, projectName }) {
    const [progress, setProgress] = useState(25);
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        const startTime = Date.now();
        const interval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const pct = Math.min(100, Math.round(25 + (elapsed / duration) * 75));
            setProgress(pct);

            if (elapsed >= duration) {
                clearInterval(interval);
                setIsExiting(true);
                setTimeout(() => {
                    if (onComplete) onComplete();
                }, 260);
            }
        }, 25);

        return () => clearInterval(interval);
    }, [duration, onComplete]);

    return (
        <AnimatePresence>
            {!isExiting && (
                <motion.div 
                    className="workspace-simple-loader"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                >
                    <div className="ws-simple-box">
                        {/* Centered logo mark with clean spinner ring */}
                        <div className="ws-simple-icon-wrap">
                            <div className="ws-simple-spinner" />
                            <div className="ws-simple-mark">
                                <TwinLabMark size={42} />
                            </div>
                        </div>

                        {/* Clean brand and loading text */}
                        <div className="ws-simple-info">
                            <h2 className="ws-simple-title">
                                Twin<span>Lab</span>
                            </h2>
                            <p className="ws-simple-status">
                                Loading workspace...
                            </p>
                        </div>

                        {/* Minimalist progress bar */}
                        <div className="ws-simple-bar-track">
                            <div 
                                className="ws-simple-bar-fill" 
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
