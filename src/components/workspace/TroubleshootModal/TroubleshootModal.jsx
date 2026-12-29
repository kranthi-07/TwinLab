import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
    TROUBLESHOOTING_CHALLENGES, 
    getSolvedChallenges, 
    saveSolvedChallenge 
} from "../../../services/troubleshootingService.js";
import "./TroubleshootModal.css";

export default function TroubleshootModal({
    isOpen,
    onClose,
    onLoadCircuit,
    components = [],
    wires = [],
    code = "",
    pinStates = {},
    onOpenLogicProbe
}) {
    const [selectedChallengeId, setSelectedChallengeId] = useState(TROUBLESHOOTING_CHALLENGES[0].id);
    const [solvedList, setSolvedList] = useState([]);
    const [revealedHints, setRevealedHints] = useState({});
    const [validationResult, setValidationResult] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setSolvedList(getSolvedChallenges());
            setValidationResult(null);
        }
    }, [isOpen]);

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && isOpen) {
                onClose && onClose();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    const currentChallenge = TROUBLESHOOTING_CHALLENGES.find(c => c.id === selectedChallengeId) || TROUBLESHOOTING_CHALLENGES[0];
    const isSolved = solvedList.includes(currentChallenge.id);

    const handleLoadChallenge = () => {
        if (onLoadCircuit && currentChallenge.circuitSetup) {
            if (components && components.length > 0 && !window.confirm(`Replace current workspace with "${currentChallenge.title}"? Unsaved changes in the current canvas will be replaced.`)) {
                return;
            }
            onLoadCircuit(currentChallenge.circuitSetup, currentChallenge);
            setValidationResult({
                success: null,
                message: `Mystery circuit "${currentChallenge.title}" loaded! Inspect connections, components, and code to resolve the hardware bug.`
            });
        }
    };

    const handleVerify = () => {
        if (!currentChallenge.validator) return;
        const res = currentChallenge.validator(components, wires, code, pinStates);
        if (res.solved) {
            const updated = saveSolvedChallenge(currentChallenge.id);
            setSolvedList(updated);
            setValidationResult({
                success: true,
                message: res.message || "Challenge Solved! Forensic Badge Unlocked!"
            });
        } else {
            setValidationResult({
                success: false,
                message: res.message || "Hardware or firmware bug not resolved yet. Check the diagnostic findings below."
            });
        }
    };

    const toggleHint = (index) => {
        setRevealedHints(prev => ({
            ...prev,
            [`${currentChallenge.id}_${index}`]: !prev[`${currentChallenge.id}_${index}`]
        }));
    };

    const totalPoints = solvedList.reduce((acc, id) => {
        const c = TROUBLESHOOTING_CHALLENGES.find(item => item.id === id);
        return acc + (c ? c.points : 0);
    }, 0);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="troubleshoot-modal-overlay"
                    onClick={onClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                >
                    <motion.div
                        className="troubleshoot-modal-card"
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.95, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 12 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                {/* Header */}
                <div className="troubleshoot-header">
                    <div className="troubleshoot-title-group">
                        <div className="troubleshoot-icon-badge">
                            <i className="ri-bug-2-line"></i>
                        </div>
                        <div>
                            <h2>Mystery Lab: Circuit Troubleshooting</h2>
                            <p className="troubleshoot-subtitle">Real-world hardware bugs, diagnostic forensics & interactive solving</p>
                        </div>
                    </div>
                    
                    <div className="troubleshoot-header-right">
                        <div className="troubleshoot-score-pill">
                            <i className="ri-award-fill"></i>
                            <span>{totalPoints} XP</span>
                            <span className="solved-counter">({solvedList.length}/{TROUBLESHOOTING_CHALLENGES.length} Solved)</span>
                        </div>
                        <button type="button" className="troubleshoot-close-btn" onClick={onClose} title="Close Mystery Lab (Esc)">
                            <i className="ri-close-line"></i>
                        </button>
                    </div>
                </div>

                {/* Main Body */}
                <div className="troubleshoot-body">
                    {/* Left: Challenge Selector List */}
                    <div className="troubleshoot-sidebar">
                        <span className="sidebar-section-title">Diagnostic Scenarios ({TROUBLESHOOTING_CHALLENGES.length})</span>
                        <div className="challenges-scroll-list">
                            {TROUBLESHOOTING_CHALLENGES.map(ch => {
                                const solved = solvedList.includes(ch.id);
                                const isSelected = ch.id === currentChallenge.id;
                                return (
                                    <div
                                        key={ch.id}
                                        className={`challenge-item-card ${isSelected ? "selected" : ""} ${solved ? "completed" : ""}`}
                                        onClick={() => {
                                            setSelectedChallengeId(ch.id);
                                            setValidationResult(null);
                                        }}
                                    >
                                        <div className="challenge-item-left">
                                            <div className="challenge-badge-icon">
                                                <i className={solved ? "ri-checkbox-circle-fill text-green" : ch.badgeIcon}></i>
                                            </div>
                                            <div className="challenge-item-info">
                                                <span className="challenge-item-title">{ch.title}</span>
                                                <div className="challenge-item-tags">
                                                    <span className={`diff-tag ${ch.difficulty.toLowerCase()}`}>{ch.difficulty}</span>
                                                    <span className="pts-tag">+{ch.points} XP</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right: Challenge Briefing & Action Center */}
                    <div className="troubleshoot-content">
                        <div className="troubleshoot-scroll-pane">
                            {/* Briefing Top */}
                            <div className="challenge-briefing-header">
                                <div>
                                    <span className="challenge-cat-crumb">{currentChallenge.category}</span>
                                    <h3>{currentChallenge.title}</h3>
                                </div>
                                <div className="challenge-actions-group">
                                    <button
                                        type="button"
                                        className="load-mystery-circuit-btn"
                                        onClick={handleLoadChallenge}
                                        title="Load this pre-built broken circuit onto your workspace"
                                    >
                                        <i className="ri-download-cloud-2-line"></i>
                                        <span>Load Mystery Circuit</span>
                                    </button>
                                    {onOpenLogicProbe && (
                                        <button
                                            type="button"
                                            className="open-probe-shortcut-btn"
                                            onClick={onOpenLogicProbe}
                                            title="Open handheld Logic Probe"
                                        >
                                            <i className="ri-pulse-line"></i>
                                            <span>Logic Probe</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Symptoms Card */}
                            <div className="briefing-box symptom-box">
                                <div className="briefing-box-header">
                                    <i className="ri-alarm-warning-line"></i>
                                    <span>Reported Symptom</span>
                                </div>
                                <p>{currentChallenge.symptom}</p>
                            </div>

                            {/* Objective / Description */}
                            <div className="briefing-box desc-box">
                                <div className="briefing-box-header">
                                    <i className="ri-focus-2-line"></i>
                                    <span>Mission Objective</span>
                                </div>
                                <p>{currentChallenge.description}</p>
                            </div>

                            {/* Progressive Hints */}
                            <div className="hints-container">
                                <span className="hints-header-label">Investigation Hints</span>
                                <div className="hints-list">
                                    {currentChallenge.hints.map((hint, idx) => {
                                        const hintKey = `${currentChallenge.id}_${idx}`;
                                        const isRevealed = revealedHints[hintKey];
                                        return (
                                            <div key={idx} className="hint-accordion">
                                                <button
                                                    type="button"
                                                    className="hint-toggle-btn"
                                                    onClick={() => toggleHint(idx)}
                                                >
                                                    <i className={isRevealed ? "ri-lightbulb-fill text-amber" : "ri-lightbulb-line"}></i>
                                                    <span>Hint #{idx + 1}</span>
                                                    <i className={isRevealed ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}></i>
                                                </button>
                                                {isRevealed && (
                                                    <div className="hint-body">
                                                        <p>{hint}</p>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Validation Result Notice */}
                            {validationResult && (
                                <div className={`validation-alert ${validationResult.success === true ? "success" : validationResult.success === false ? "fail" : "info"}`}>
                                    <i className={validationResult.success === true ? "ri-award-fill" : validationResult.success === false ? "ri-close-circle-line" : "ri-information-line"}></i>
                                    <div>
                                        <span className="alert-title">
                                            {validationResult.success === true ? "Challenge Conquered!" : validationResult.success === false ? "Diagnostic Scan Alert" : "Notice"}
                                        </span>
                                        <p>{validationResult.message}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Pinned Bottom Action Footer (Always 100% visible) */}
                        <div className="troubleshoot-footer">
                            <div className="badge-preview">
                                <i className={currentChallenge.badgeIcon}></i>
                                <span>Earn Badge: <strong>{currentChallenge.badge}</strong></span>
                            </div>
                            <div className="footer-action-buttons">
                                <button
                                    type="button"
                                    className={`verify-solution-btn ${isSolved ? "already-solved" : ""}`}
                                    onClick={handleVerify}
                                >
                                    <i className={isSolved ? "ri-check-double-line" : "ri-shield-check-line"}></i>
                                    <span>{isSolved ? "Re-Verify Solution" : "Verify Fix & Claim Badge"}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
