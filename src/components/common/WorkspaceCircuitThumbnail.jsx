import { memo, useEffect, useMemo, useRef, useState } from "react";
import Breadboard from "../workspace/components/Breadboard";
import SmallComponent from "../workspace/components/SmallComponent";
import Multimeter from "../workspace/components/Multimeter";
import McuBoard from "../workspace/components/McuBoard";
import WireLayer from "../workspace/components/WireLayer";
import { getComponentTerminalPoints } from "../../utils/componentGeometry";

const noop = () => {};

const MCU_TYPES = new Set([
    "arduino-uno", "arduino-mega", "arduino-nano",
    "esp32", "esp32-devkit", "esp32-s3",
    "rpi-pico", "raspberry-pi", "raspberry-pi-pico", "rpi-pico-2",
    "esp8266-nodemcu", "esp8266",
    "stm32-nucleo", "stm32-f401re", "stm32-blue-pill", "stm32-bluepill", "stm32-black-pill",
    "teensy-41", "teensy41",
    "nxp-lpc1768", "ti-tiva-c", "ti-msp430", "pic18f4550", "nordic-nrf52840", "attiny85"
]);

/**
 * Renders a 1:1 exact workspace circuit preview inside any sized container
 * using the real Breadboard, McuBoard, Multimeter, SmallComponent, and WireLayer components.
 */
const WorkspaceCircuitThumbnail = memo(function WorkspaceCircuitThumbnail({
    components = [],
    wires = [],
    routingMode = "curved",
    maxScale = 1.15,
    padding = 28,
    className = ""
}) {
    const effectiveRoutingMode = routingMode || "curved";
    const containerRef = useRef(null);
    const [boxSize, setBoxSize] = useState({ width: 420, height: 210 });

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        const updateSize = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 10 && rect.height > 10) {
                setBoxSize((prev) =>
                    Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
                        ? prev
                        : { width: rect.width, height: rect.height }
                );
            }
        };

        updateSize();
        if (typeof ResizeObserver !== "undefined") {
            const ro = new ResizeObserver(updateSize);
            ro.observe(el);
            return () => ro.disconnect();
        }
        window.addEventListener("resize", updateSize);
        return () => window.removeEventListener("resize", updateSize);
    }, []);

    const viewportTransform = useMemo(() => {
        const boxW = boxSize.width || 420;
        const boxH = boxSize.height || 210;
        if (components.length === 0 && wires.length === 0) {
            return { scale: 1, tx: 0, ty: 0 };
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        const expand = (x, y) => {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
        };

        components.forEach((c) => {
            const cx = Number(c.x) || 0;
            const cy = Number(c.y) || 0;
            const t = (c.type || "").toLowerCase();
            let w = 96, h = 96;
            if (t.startsWith("breadboard-full")) { w = 1040; h = 340; }
            else if (t.startsWith("breadboard-mini")) { w = 310; h = 210; }
            else if (t.startsWith("breadboard")) { w = 520; h = 310; }
            else if (MCU_TYPES.has(t) || t.includes("nucleo") || t.includes("pico")) { w = 240; h = 280; }
            else if (t === "solar-panel") { w = 224; h = 240; }
            else if (t === "keypad-4x4") { w = 192; h = 256; }
            else if (t === "ir-remote") { w = 128; h = 240; }
            else if (t === "neopixel-ring") { w = 160; h = 160; }
            else if (t.startsWith("lcd")) { w = 260; h = 130; }
            else if (t.startsWith("oled")) { w = 160; h = 110; }

            expand(cx - 24, cy - 24);
            expand(cx + w + 24, cy + h + 24);

            getComponentTerminalPoints(c).forEach((pt) => expand(pt.x, pt.y));
        });

        wires.forEach((w) => {
            (w.points || []).forEach((pt) => expand(pt.x, pt.y));
        });

        if (!Number.isFinite(minX)) return { scale: 1, tx: 0, ty: 0 };

        const rawW = Math.max(160, maxX - minX + padding * 2);
        const rawH = Math.max(120, maxY - minY + padding * 2);
        const scale = Math.min(maxScale, Math.min(boxW / rawW, boxH / rawH));
        const contentCenterX = (minX + maxX) / 2;
        const contentCenterY = (minY + maxY) / 2;
        const tx = boxW / 2 - contentCenterX * scale;
        const ty = boxH / 2 - contentCenterY * scale;

        return { scale, tx, ty };
    }, [components, wires, boxSize, maxScale, padding]);

    return (
        <div
            ref={containerRef}
            className={`workspace-circuit-thumb ${className}`}
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                overflow: "hidden",
                pointerEvents: "none",
                backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px)",
                backgroundSize: "14px 14px"
            }}
        >
            <div
                style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "4000px",
                    height: "4000px",
                    transform: `translate(${viewportTransform.tx}px, ${viewportTransform.ty}px) scale(${viewportTransform.scale})`,
                    transformOrigin: "0 0",
                    pointerEvents: "none"
                }}
            >
                {components.map((comp) => {
                    const t = (comp.type || "").toLowerCase();
                    if (t.startsWith("breadboard")) {
                        return (
                            <Breadboard
                                key={comp.id}
                                {...comp}
                                rotation={comp.rotation || 0}
                                onSelect={noop}
                                onDelete={noop}
                                onMouseDown={noop}
                                onStartWireAtPoint={noop}
                            />
                        );
                    }
                    if (MCU_TYPES.has(t) || t.includes("nucleo") || t.includes("pico")) {
                        return (
                            <McuBoard
                                key={comp.id}
                                {...comp}
                                rotation={comp.rotation || 0}
                                onSelect={noop}
                                onDelete={noop}
                                onMouseDown={noop}
                                onStartWireAtPoint={noop}
                            />
                        );
                    }
                    if (t === "multimeter") {
                        return (
                            <Multimeter
                                key={comp.id}
                                {...comp}
                                rotation={comp.rotation || 0}
                                onSelect={noop}
                                onDelete={noop}
                                onMouseDown={noop}
                                onStartWireAtPoint={noop}
                            />
                        );
                    }
                    return (
                        <SmallComponent
                            key={comp.id}
                            {...comp}
                            component={comp}
                            rotation={comp.rotation || 0}
                            onSelect={noop}
                            onDelete={noop}
                            onRotate={noop}
                            onMouseDown={noop}
                            onUpdate={noop}
                            onStartWireAtPoint={noop}
                        />
                    );
                })}

                <div style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
                    <WireLayer
                        wires={wires}
                        routingMode={effectiveRoutingMode}
                        onSelectWire={noop}
                        onDeleteWire={noop}
                        onStartWireAtPoint={noop}
                        onUpdateWire={noop}
                        onStartDragWirePoint={noop}
                    />
                </div>
            </div>
        </div>
    );
});

export default WorkspaceCircuitThumbnail;
