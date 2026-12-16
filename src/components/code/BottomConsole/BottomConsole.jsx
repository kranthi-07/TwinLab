import "./BottomConsole.css";
import { useState, useRef, useEffect, useMemo } from "react";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { protocolBus } from "../../../simulation/protocolBus";

function formatLogMessage(text) {
    if (!text || typeof text !== "string") return text;
    const parts = text.split(/(\b\d+(?:\.\d+)?(?:V|mV|mA|A|Ω|kΩ|MΩ|Hz|kHz|baud|ms|s|%)\b|\b(?:TX|RX)\b|\b(?:HIGH|LOW)\b|\b(?:D\d+|A\d+)\b)/g);
    return parts.map((part, idx) => {
        if (/^\d+(?:\.\d+)?(?:V|mV|mA|A|Ω|kΩ|MΩ|Hz|kHz|baud|ms|s|%)$/.test(part)) {
            return <span key={idx} className="token-highlight token-val">{part}</span>;
        }
        if (/^(?:TX|RX)$/.test(part)) {
            return <span key={idx} className={`token-highlight token-${part.toLowerCase()}`}>{part}</span>;
        }
        if (/^(?:HIGH|LOW)$/.test(part)) {
            return <span key={idx} className={`token-highlight token-logic-${part.toLowerCase()}`}>{part}</span>;
        }
        if (/^(?:D\d+|A\d+)$/.test(part)) {
            return <span key={idx} className="token-highlight token-pin">{part}</span>;
        }
        return part;
    });
}

function BottomConsole({
    logs = [],
    isSimulating = false,
    supplyVoltage = 9,
    isOpen,
    onToggleOpen,
    onClearLogs,
    onSendSerialInput
}) {
    const [isCollapsed, setIsCollapsed] = useState(true);
    const [clearedOffset, setClearedOffset] = useState(0);
    const [filterCategory, setFilterCategory] = useState("all");
    const [searchFilter, setSearchFilter] = useState("");
    const [serialInputText, setSerialInputText] = useState("");
    const [autoScroll, setAutoScroll] = useState(true);
    const [isCopied, setIsCopied] = useState(false);
    const [copyFeedback, setCopyFeedback] = useState("");
    const [busFrames, setBusFrames] = useState([]);
    const logContainerRef = useRef(null);

    useEffect(() => {
        return protocolBus.subscribe((frames) => setBusFrames(frames));
    }, []);

    const handleCopyLogs = async () => {
        if (!displayLogs || displayLogs.length === 0) return;
        const textToCopy = displayLogs
            .map(l => {
                const time = l.time ? `[${l.time}] ` : "";
                const badge = l.type ? `[${l.type.toUpperCase()}] ` : "";
                return `${time}${badge}${l.text || ""}`;
            })
            .join("\n");

        const ok = await copyTextToClipboard(textToCopy);
        if (ok) {
            setIsCopied(true);
            setCopyFeedback("Copied to clipboard!");
            setTimeout(() => {
                setIsCopied(false);
                setCopyFeedback("");
            }, 1800);
        }
    };

    // Sync with external isOpen prop
    const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
    if (typeof isOpen === "boolean" && isOpen !== prevIsOpen) {
        setPrevIsOpen(isOpen);
        setIsCollapsed(!isOpen);
    }

    // Auto-scroll when new logs arrive
    useEffect(() => {
        if (!isCollapsed && autoScroll && logContainerRef.current) {
            logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
        }
    }, [logs, isCollapsed, autoScroll]);

    // Reset cleared offset when logs shrink or simulation restarts
    useEffect(() => {
        if (logs.length < clearedOffset) {
            setClearedOffset(0);
        }
    }, [logs.length, clearedOffset]);

    useEffect(() => {
        setClearedOffset(0);
    }, [isSimulating]);

    const isSerialLog = (l) =>
        l?.source === "serial" ||
        l?.source === "USER_TX" ||
        l?.source === "MOBILE_TX" ||
        l?.type === "serial" ||
        l?.type === "input" ||
        l?.text?.includes("Serial") ||
        l?.text?.includes("[UART]");

    const displayLogs = useMemo(() => {
        const visibleSlice = clearedOffset > 0 ? logs.slice(clearedOffset) : logs;
        return visibleSlice.filter((l) => {
            if (filterCategory === "serial" && !isSerialLog(l)) return false;
            if (filterCategory === "spice" && isSerialLog(l)) return false;
            if (filterCategory === "alerts" && l.type !== "warn" && l.type !== "error") return false;
            if (searchFilter.trim()) {
                const q = searchFilter.toLowerCase();
                return l.text && l.text.toLowerCase().includes(q);
            }
            return true;
        });
    }, [logs, clearedOffset, filterCategory, searchFilter]);

    const handleSendSerial = (e) => {
        e.preventDefault();
        if (!serialInputText.trim() || !onSendSerialInput) return;
        onSendSerialInput(serialInputText.trim());
        setSerialInputText("");
    };

    return (
        <div className={`bottom-console ${isCollapsed ? "collapsed" : ""}`}>
            <div 
                className="console-header" 
                onClick={() => {
                    const next = !isCollapsed;
                    setIsCollapsed(next);
                    onToggleOpen?.(!next);
                }}
                title={isCollapsed ? "Expand Console & Serial Monitor" : "Collapse Console"}
            >
                <div className="console-title">
                    <i className="ri-terminal-box-line"></i>
                    <span>{isCollapsed ? "Console & Serial Monitor" : "Serial Monitor"}</span>
                    {isSimulating ? (
                        <>
                            <span className="console-status-pill running">
                                <span className="dot"></span> {supplyVoltage}V DC
                            </span>
                            {logs.some(l => l.type === "warn" || l.type === "error" || l.text?.includes("short")) && isCollapsed && (
                                <span className="console-status-pill warning-pill" style={{ background: "rgba(245, 158, 11, 0.15)", color: "#f59e0b", borderColor: "rgba(245, 158, 11, 0.3)" }}>
                                    <i className="ri-alert-line"></i> Alert
                                </span>
                            )}
                        </>
                    ) : (
                        <span className="console-status-pill standby">STANDBY</span>
                    )}
                </div>

                <div className="console-actions">
                    {!isCollapsed && (
                        <div className="console-nav-tabs" onClick={(e) => e.stopPropagation()}>
                            <button
                                type="button"
                                className={`console-tab-btn ${filterCategory === "all" ? "active" : ""}`}
                                onClick={() => setFilterCategory("all")}
                            >
                                All ({logs.length})
                            </button>
                            <button
                                type="button"
                                className={`console-tab-btn ${filterCategory === "serial" ? "active" : ""}`}
                                onClick={() => setFilterCategory("serial")}
                            >
                                UART
                            </button>
                            <button
                                type="button"
                                className={`console-tab-btn ${filterCategory === "spice" ? "active" : ""}`}
                                onClick={() => setFilterCategory("spice")}
                            >
                                EDA
                            </button>
                            <button
                                type="button"
                                className={`console-tab-btn alerts-tab ${filterCategory === "alerts" ? "active" : ""}`}
                                onClick={() => setFilterCategory("alerts")}
                            >
                                Alerts
                            </button>
                            <button
                                type="button"
                                className={`console-tab-btn ${filterCategory === "bus" ? "active" : ""}`}
                                onClick={() => setFilterCategory("bus")}
                            >
                                Protocol ({busFrames.length})
                            </button>
                            <input
                                type="text"
                                className="console-filter-input"
                                placeholder="Filter..."
                                value={searchFilter}
                                onChange={(e) => setSearchFilter(e.target.value)}
                            />
                        </div>
                    )}

                    {!isCollapsed && (
                        <button 
                            type="button" 
                            title={autoScroll ? "Auto-scroll ON" : "Auto-scroll OFF"}
                            className={`console-icon-btn ${autoScroll ? "active-tool" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                setAutoScroll(!autoScroll);
                            }}
                        >
                            <i className="ri-arrow-down-double-line"></i>
                        </button>
                    )}

                    {!isCollapsed && (
                        <button 
                            type="button" 
                            title={copyFeedback || "Copy Console & Serial Logs to Clipboard"}
                            className={`console-icon-btn ${isCopied ? "active-tool copy-success" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                handleCopyLogs();
                            }}
                        >
                            <i className={isCopied ? "ri-check-line" : "ri-file-copy-line"}></i>
                        </button>
                    )}

                    {!isCollapsed && (
                        <button 
                            type="button" 
                            title="Clear Console Output"
                            className="console-icon-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                setClearedOffset(logs.length);
                                onClearLogs?.();
                            }}
                        >
                            <i className="ri-delete-bin-line"></i>
                        </button>
                    )}

                    <button 
                        type="button" 
                        className="console-icon-btn expand-btn"
                        onClick={(e) => {
                            e.stopPropagation();
                            const next = !isCollapsed;
                            setIsCollapsed(next);
                            onToggleOpen?.(!next);
                        }}
                    >
                        <i className={isCollapsed ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}></i>
                    </button>
                </div>
            </div>

            {!isCollapsed && (
                <>
                    <div className="console-body" ref={logContainerRef}>
                        {filterCategory === "bus" ? (
                            busFrames.length === 0 ? (
                                <div className="console-empty">
                                    <i className="ri-radar-line"></i>
                                    <p>No decoded I2C / SPI / UART / CAN bus frames yet. Start simulation with an OLED, LCD, LoRa, or multi-MCU setup.</p>
                                </div>
                            ) : (
                                <div className="console-log-list">
                                    {busFrames.map((f) => (
                                        <div key={f.id} className="console-log-item log-info is-serial">
                                            <span className="log-time">{f.time}</span>
                                            <span className="log-badge badge-serial">{f.protocol}</span>
                                            <span className="log-msg">[{f.sourceBoardId} → {f.target}] {f.summary}</span>
                                        </div>
                                    ))}
                                </div>
                            )
                        ) : displayLogs.length === 0 ? (
                            <div className="console-empty">
                                <i className="ri-terminal-line"></i>
                                <p>
                                    {!isSimulating
                                        ? "Simulation standby. Click Play in the top bar to run real-time hardware simulation."
                                        : filterCategory === "serial"
                                            ? "No UART / Serial messages yet. Connect an Arduino, ESP32, or Pico and use Serial.print()."
                                            : filterCategory === "alerts"
                                                ? "No warnings or errors in the current simulation."
                                                : "Circuit active. Ready for Serial Monitor and SPICE EDA messages."}
                                </p>
                            </div>
                        ) : (
                            <div className="console-log-list">
                                {displayLogs.map((log, index) => {
                                    const isErr = log.type === "error" || log.text?.includes("Error") || log.text?.includes("Short");
                                    const isWarn = log.type === "warn" || log.text?.includes("Notice") || log.text?.includes("Heating");
                                    const isSerial = log.source === "serial" || log.type === "serial" || log.type === "input";

                                    return (
                                        <div key={log.id || index} className={`console-log-item log-${log.type || "info"} ${isErr ? "is-error" : isWarn ? "is-warn" : isSerial ? "is-serial" : ""}`}>
                                            <span className="log-time">{log.time || log.timestamp || "0.00s"}</span>
                                            <span className={`log-badge badge-${log.type || "info"}`}>
                                                {isErr ? "ERR" : isWarn ? "WARN" : log.type === "input" ? "TX" : isSerial ? "UART" : (log.type?.toUpperCase() || "OK")}
                                            </span>
                                            <span className="log-msg">
                                                {formatLogMessage(log.text || log.message)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {onSendSerialInput && (
                        <form className="console-serial-input-bar" onSubmit={handleSendSerial} onClick={(e) => e.stopPropagation()}>
                            <span className="console-serial-prompt">&gt;</span>
                            <input
                                type="text"
                                className="console-serial-input"
                                placeholder="Send serial input to MCU (e.g. ON, 1, hello)..."
                                value={serialInputText}
                                onChange={(e) => setSerialInputText(e.target.value)}
                            />
                            <button type="submit" className="console-serial-send-btn" title="Send Serial Data">
                                <i className="ri-send-plane-2-fill"></i>
                                <span>Send</span>
                            </button>
                        </form>
                    )}
                </>
            )}
        </div>
    );
}

export default BottomConsole;
