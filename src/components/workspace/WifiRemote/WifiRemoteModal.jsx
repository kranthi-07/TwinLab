import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import QRCode from "qrcode";
import wifiRemoteBridge from "../../../simulation/wifiRemoteBridge";
import { copyTextToClipboard } from "../../../utils/clipboard";
import "./WifiRemoteModal.css";

export default function WifiRemoteModal({ isOpen, onClose }) {
    const [bridgeState, setBridgeState] = useState(() => wifiRemoteBridge.getSnapshot());
    const [selectedIp, setSelectedIp] = useState("");
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        wifiRemoteBridge.startHost();
        wifiRemoteBridge.fetchLanInfo();
        const unsub = wifiRemoteBridge.subscribe(setBridgeState);
        return unsub;
    }, [isOpen]);

    const availableIps = useMemo(() => {
        const list = bridgeState.lanInfo?.ips || [];
        if (list.length > 0) return list;
        const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
        return [{ name: "Current Host", address: host }];
    }, [bridgeState.lanInfo]);

    useEffect(() => {
        if (!selectedIp && availableIps.length > 0) {
            setSelectedIp(bridgeState.lanInfo?.primaryIp || availableIps[0].address);
        }
    }, [availableIps, bridgeState.lanInfo, selectedIp]);

    const activeIp = selectedIp || availableIps[0]?.address || "localhost";
    const port = bridgeState.lanInfo?.port || (typeof window !== "undefined" ? window.location.port || "5174" : "5174");
    const protocol = typeof window !== "undefined" ? window.location.protocol : "http:";

    const remoteUrl = `${protocol}//${activeIp}:${port}/#remote=${bridgeState.sessionId}`;

    const [qrDataUrl, setQrDataUrl] = useState("");
    useEffect(() => {
        let cancelled = false;
        QRCode.toDataURL(remoteUrl, {
            width: 240,
            margin: 3,
            errorCorrectionLevel: "M",
            color: { dark: "#0f172a", light: "#ffffff" }
        })
            .then((url) => {
                if (!cancelled) setQrDataUrl(url);
            })
            .catch(() => {
                if (!cancelled) setQrDataUrl("");
            });
        return () => {
            cancelled = true;
        };
    }, [remoteUrl]);

    const handleCopy = async () => {
        await copyTextToClipboard(remoteUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    const handleOpenTab = () => {
        window.open(`${window.location.origin}/#remote=${bridgeState.sessionId}`, "_blank", "noopener,noreferrer");
    };

    if (!isOpen) return null;

    const mobilesConnected = bridgeState.peerCount?.mobiles || 0;

    return createPortal(
        <AnimatePresence>
            <motion.div
                className="wifi-remote-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
            >
                <motion.div
                    className="wifi-remote-modal"
                    initial={{ opacity: 0, scale: 0.94, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 10 }}
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="wifi-remote-header">
                        <div className="wifi-remote-title-wrap">
                            <div className="wifi-remote-icon">
                                <i className="ri-smartphone-line"></i>
                            </div>
                            <div>
                                <h3>Mobile Wi-Fi Remote</h3>
                                <p>Control circuits, buttons, IoT Cloud & Serial from your phone</p>
                            </div>
                        </div>
                        <div className="wifi-remote-header-actions">
                            <span className={`wifi-peer-pill ${mobilesConnected > 0 ? "online" : ""}`}>
                                <span className="dot"></span>
                                {mobilesConnected > 0
                                    ? `${mobilesConnected} Mobile Connected`
                                    : bridgeState.relayStatus === "connected"
                                        ? "Relay Ready"
                                        : "Connecting..."}
                            </span>
                            <button type="button" className="wifi-close-btn" onClick={onClose} title="Close">
                                <i className="ri-close-line"></i>
                            </button>
                        </div>
                    </div>

                    <div className="wifi-remote-body">
                        <div className="wifi-qr-column">
                            <div className="wifi-qr-card">
                                {qrDataUrl ? (
                                    <img
                                        src={qrDataUrl}
                                        width="196"
                                        height="196"
                                        alt="Scan QR Code with Phone"
                                        className="wifi-qr-svg"
                                        style={{ imageRendering: "pixelated", borderRadius: 6 }}
                                    />
                                ) : (
                                    <div style={{ color: "#64748b", fontSize: 12 }}>Generating QR...</div>
                                )}
                            </div>
                            <div className="wifi-session-badge">
                                <span>Session ID:</span>
                                <strong>{bridgeState.sessionId}</strong>
                                <button
                                    type="button"
                                    className="wifi-regen-btn"
                                    onClick={() => wifiRemoteBridge.regenerateSession()}
                                    title="Generate new pairing session"
                                >
                                    <i className="ri-refresh-line"></i>
                                </button>
                            </div>
                        </div>

                        <div className="wifi-info-column">
                            <div className="wifi-field-group">
                                <label>Wi-Fi / LAN Adapter</label>
                                <select
                                    value={activeIp}
                                    onChange={(e) => setSelectedIp(e.target.value)}
                                    className="wifi-ip-select"
                                >
                                    {availableIps.map((item) => (
                                        <option key={`${item.name}-${item.address}`} value={item.address}>
                                            {item.name} — {item.address}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="wifi-field-group">
                                <label>Controller URL</label>
                                <div className="wifi-url-row">
                                    <input type="text" readOnly value={remoteUrl} className="wifi-url-input" />
                                    <button type="button" className="wifi-action-btn" onClick={handleCopy}>
                                        <i className={copied ? "ri-check-line" : "ri-file-copy-line"}></i>
                                        {copied ? "Copied" : "Copy"}
                                    </button>
                                </div>
                            </div>

                            <div className="wifi-btn-row">
                                <button type="button" className="wifi-test-tab-btn" onClick={handleOpenTab}>
                                    <i className="ri-external-link-line"></i>
                                    Open Controller in New Tab
                                </button>
                            </div>

                            <div className="wifi-activity-box">
                                <div className="wifi-activity-head">
                                    <span>Live Mobile Activity</span>
                                    <span>{bridgeState.activityLog.length} events</span>
                                </div>
                                <div className="wifi-activity-list">
                                    {bridgeState.activityLog.length === 0 ? (
                                        <div className="wifi-activity-empty">
                                            Scan the QR code on your phone (same Wi-Fi) to control buttons, sliders, IoT widgets & Serial in real time.
                                        </div>
                                    ) : (
                                        bridgeState.activityLog.map((item) => (
                                            <div key={item.id} className="wifi-activity-item">
                                                <span className="time">{item.time}</span>
                                                <span className="msg">{item.message}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {activeIp === "localhost" || activeIp === "127.0.0.1" ? (
                                <div className="wifi-hint-banner warn">
                                    <i className="ri-error-warning-line"></i>
                                    <span>
                                        No LAN IP detected. Make sure your PC is connected to Wi-Fi and running via <code>npm run dev</code>.
                                    </span>
                                </div>
                            ) : (
                                <div className="wifi-hint-banner">
                                    <i className="ri-camera-line"></i>
                                    <span>
                                        Scan with your phone&apos;s <strong>Camera app / Google Lens</strong> (not Wi-Fi Settings QR scanner), or open the URL in Chrome/Safari on the same Wi-Fi.
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>,
        document.body
    );
}
