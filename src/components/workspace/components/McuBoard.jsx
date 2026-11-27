import "./McuBoard.css";
import { useState, useRef } from "react";
import { 
    ARDUINO_PINS, 
    ARDUINO_MEGA_PINS, 
    ARDUINO_NANO_PINS, 
    RPI_PICO_PINS, 
    ESP32_PINS,
    ESP8266_NODEMCU_PINS,
    STM32_NUCLEO_PINS,
    TEENSY41_PINS,
    STM32_BLUEPILL_PINS,
    ATTINY85_PINS,
    NXP_LPC1768_PINS,
    TI_TIVA_C_PINS,
    TI_MSP430_PINS,
    PIC18F4550_PINS,
    NORDIC_NRF52840_PINS
} from "./mcuPins.js";

export { 
    ARDUINO_PINS, 
    ARDUINO_MEGA_PINS, 
    ARDUINO_NANO_PINS, 
    RPI_PICO_PINS, 
    ESP32_PINS,
    ESP8266_NODEMCU_PINS,
    STM32_NUCLEO_PINS,
    TEENSY41_PINS,
    STM32_BLUEPILL_PINS,
    ATTINY85_PINS,
    NXP_LPC1768_PINS,
    TI_TIVA_C_PINS,
    TI_MSP430_PINS,
    PIC18F4550_PINS,
    NORDIC_NRF52840_PINS
};

// Exact 16px grid alignment constants
const GRID_STEP = 16;

function McuBoard({
    id,
    type, // "arduino-uno" | "arduino-mega" | "arduino-nano" | "esp32-devkit" | "esp32" | "esp32-s3"
    name,
    x,
    y,
    rotation = 0,
    isSelected,
    onSelect,
    onDelete,
    onRotate,
    onMouseDown,
    isWireMode,
    activeWire,
    onStartWireAtPoint,
    simState,
    isSimulating = false
}) {
    const [hoveredPin, setHoveredPin] = useState(null);

    const getPinWorldCoords = (localX, localY) => {
        const rad = ((rotation || 0) * Math.PI) / 180;
        const worldX = Math.round(x + localX * Math.cos(rad) - localY * Math.sin(rad));
        const worldY = Math.round(y + localX * Math.sin(rad) + localY * Math.cos(rad));
        return { worldX, worldY, x: worldX, y: worldY };
    };

    // Instant wire start from any board pin on click, mousedown or double-click
    const handlePinAction = (e, localX, localY) => {
        e && e.stopPropagation && e.stopPropagation();
        const pt = getPinWorldCoords(localX, localY);
        onStartWireAtPoint && onStartWireAtPoint({ x: pt.x, y: pt.y });
    };

    const handlePinMouseUp = (e, localX, localY) => {
        e && e.stopPropagation && e.stopPropagation();
        if (activeWire && onStartWireAtPoint) {
            const pt = getPinWorldCoords(localX, localY);
            const startPt = activeWire.points?.[0];
            if (startPt && (startPt.x !== pt.worldX || startPt.y !== pt.worldY)) {
                onStartWireAtPoint({ x: pt.x, y: pt.y });
            }
        }
    };

    /**
     * Renders an individual pin header hole with permanent crisp silkscreen text label
     */
    const renderPinSocket = (pin, keyPrefix, labelPos = "auto") => {
        const pinKey = `${keyPrefix}_${pin.name}_${pin.x}_${pin.y}`;
        const isHovered = hoveredPin === pinKey;

        // Position label cleanly beside the hole
        let labelClass = "pin-label-bot";
        if (labelPos === "top" || (labelPos === "auto" && pin.y > 100)) {
            labelClass = "pin-label-top";
        } else if (labelPos === "espLeft") {
            labelClass = "pin-label-esp-left";
        } else if (labelPos === "espRight") {
            labelClass = "pin-label-esp-right";
        } else if (labelPos === "right") {
            labelClass = "pin-label-right";
        } else if (labelPos === "left") {
            labelClass = "pin-label-left";
        } else if (labelPos === "nodemcuTop") {
            labelClass = "pin-label-nodemcu-top";
        } else if (labelPos === "nodemcuBot") {
            labelClass = "pin-label-nodemcu-bot";
        }

        return (
            <div
                key={pinKey}
                className={`mcu-socket-hole ${pin.isGnd ? "socket-gnd" : pin.is5V ? "socket-5v" : pin.is3V3 ? "socket-3v3" : "socket-gpio"} ${isHovered ? "targeted" : ""}`}
                style={{ left: pin.x - 7, top: pin.y - 7 }}
                onMouseEnter={() => setHoveredPin(pinKey)}
                onMouseLeave={() => setHoveredPin(null)}
                onMouseDown={(e) => handlePinAction(e, pin.x, pin.y)}
                onMouseUp={(e) => handlePinMouseUp(e, pin.x, pin.y)}
                onClick={(e) => handlePinAction(e, pin.x, pin.y)}
                onDoubleClick={(e) => handlePinAction(e, pin.x, pin.y)}
            >
                <div className="socket-inner-metal"></div>
                {/* Permanent Silkscreen Pin Label directly beside the hole */}
                <span className={`mcu-silkscreen-pin-label ${labelClass}`}>
                    {pin.name}
                </span>
                {isHovered && (
                    <div className="mcu-pin-hover-badge">
                        {pin.isGnd ? "GND (Ground)" : pin.is5V ? "5V (VCC)" : pin.is3V3 ? "3.3V (VCC)" : pin.isAnalog ? `${pin.name} (ADC)` : pin.name}
                    </div>
                )}
            </div>
        );
    };

    // ==========================================
    // 1. ARDUINO UNO R3 RENDERER
    // ==========================================
    if (type === "arduino-uno") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isD13Lit = Boolean(isPowered && simState?.d13High);
        const isTxRxActive = Boolean(isPowered && (simState?.txrxActive || simState?.serialActive));

        return (
            <div
                className={`mcu-board-container arduino-uno-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0"
                }}
                onMouseDown={(e) => {
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* Tinkercad-Style Animated USB Module Plug-In (No awkward tail wire) */}
                <div className={`tinkercad-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell">
                        <div className="usb-plug-hole hole-1"></div>
                        <div className="usb-plug-hole hole-2"></div>
                    </div>
                </div>

                {/* Ultra-Realistic Italian Arduino Teal PCB */}
                <div className="arduino-pcb-surface">
                    {/* Metallic Silver USB-B Port */}
                    <div className="arduino-usb-port">
                        <div className="usb-shield-metallic">
                            <div className="usb-socket-opening"></div>
                        </div>
                    </div>

                    {/* DC Power Barrel Jack (Black with center pin) */}
                    <div className="arduino-dc-jack">
                        <div className="barrel-inner-hole">
                            <div className="barrel-pin-metal"></div>
                        </div>
                    </div>

                    {/* Reset Button (Top left) with red plunger & brass collar - Tinkercad exact */}
                    <div className="arduino-reset-btn" title="Reset Button">
                        <div className="reset-brass-ring">
                            <div className="reset-actuator"></div>
                        </div>
                    </div>

                    {/* 16MHz Crystal Oscillator (SPK 16.000 silver can) */}
                    <div className="arduino-crystal" title="16.000 MHz Crystal Oscillator">
                        <span className="crystal-text">SPK 16.000</span>
                    </div>

                    {/* AMS1117 Voltage Regulator with heatsink tab */}
                    <div className="arduino-voltage-regulator" title="AMS1117 5.0V Regulator">
                        <div className="regulator-heat-tab"></div>
                        <div className="regulator-body">
                            <span className="regulator-text">AMS1117</span>
                        </div>
                        <div className="regulator-pins">
                            <span></span><span></span><span></span>
                        </div>
                    </div>

                    {/* Dual Aluminum Electrolytic Filter Capacitors */}
                    <div className="arduino-capacitors-pair">
                        <div className="arduino-elec-cap cap-1" title="47µF Power Filter Capacitor">
                            <div className="cap-silver-top">
                                <div className="cap-negative-stripe"></div>
                            </div>
                        </div>
                        <div className="arduino-elec-cap cap-2" title="47µF Power Filter Capacitor">
                            <div className="cap-silver-top">
                                <div className="cap-negative-stripe"></div>
                            </div>
                        </div>
                    </div>

                    {/* ATmega16U2 USB-Serial Chip */}
                    <div className="atmega16u2-chip" title="ATmega16U2 USB Bridge"></div>

                    {/* ATmega328P DIP-28 Main Microcontroller IC */}
                    <div className="arduino-atmega-ic">
                        <div className="ic-notch"></div>
                        <span className="ic-label">ATMEGA328P-PU</span>
                        <div className="ic-pins-row top-pins"></div>
                        <div className="ic-pins-row bot-pins"></div>
                    </div>

                    {/* 6-Pin ICSP Header */}
                    <div className="arduino-icsp-header" title="ICSP Header">
                        <span className="icsp-dot"></span><span className="icsp-dot"></span>
                        <span className="icsp-dot"></span><span className="icsp-dot"></span>
                        <span className="icsp-dot"></span><span className="icsp-dot"></span>
                    </div>

                    {/* Gold Ground Rings / Mounting Holes */}
                    <div className="mcu-mount-hole hole-tl"></div>
                    <div className="mcu-mount-hole hole-tr"></div>
                    <div className="mcu-mount-hole hole-bl"></div>
                    <div className="mcu-mount-hole hole-br"></div>

                    {/* Silkscreen Arduino Uno + X Branding (Tinkercad Exact) */}
                    <div className="arduino-silkscreen-labels">
                        <div className="arduino-brand-row">
                            <div className="infinity-logo-svg">
                                <span className="inf-sign">∞</span>
                            </div>
                            <span className="board-title">ARDUINO</span>
                            <div className="uno-bubble-badge">
                                <span className="uno-bubble-text">UNO</span>
                                <span className="uno-x-badge">X</span>
                            </div>
                        </div>
                    </div>

                    {/* Onboard Status SMD LEDs */}
                    <div className="arduino-leds-cluster">
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-pwr ${isPowered ? "lit" : ""}`}></span>
                            <span className="smd-label">ON</span>
                        </div>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-d13 ${isD13Lit ? "lit" : ""}`}></span>
                            <span className="smd-label">L</span>
                        </div>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-tx ${isTxRxActive ? "pulse" : ""}`}></span>
                            <span className="smd-label">TX</span>
                        </div>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-rx ${isTxRxActive ? "pulse" : ""}`}></span>
                            <span className="smd-label">RX</span>
                        </div>
                    </div>

                    {/* Silkscreen Section Header Brackets */}
                    <div className="header-legend digital-high-legend">DIGITAL (PWM ~)</div>
                    <div className="header-legend power-legend">POWER</div>
                    <div className="header-legend analog-legend">ANALOG IN</div>
                </div>

                {/* Female Header Strips & Holes with permanent silkscreen labels */}
                <div className="mcu-pin-sockets-layer">
                    {/* Header Plastic Shroud Bases */}
                    <div className="header-strip-shroud shroud-top-right"></div>
                    <div className="header-strip-shroud shroud-top-left"></div>
                    <div className="header-strip-shroud shroud-bot-left"></div>
                    <div className="header-strip-shroud shroud-bot-right"></div>

                    {ARDUINO_PINS.digitalHigh.map((p) => renderPinSocket(p, "digHigh", "bot"))}
                    {ARDUINO_PINS.digitalLow.map((p) => renderPinSocket(p, "digLow", "bot"))}
                    {ARDUINO_PINS.power.map((p) => renderPinSocket(p, "pwr", "top"))}
                    {ARDUINO_PINS.analog.map((p) => renderPinSocket(p, "ana", "top"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 2. ARDUINO MEGA 2560 RENDERER
    // ==========================================
    if (type === "arduino-mega") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isD13Lit = Boolean(isPowered && simState?.d13High);
        const isTxRxActive = Boolean(isPowered && (simState?.txrxActive || simState?.serialActive));

        return (
            <div
                className={`mcu-board-container arduino-mega-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0"
                }}
                onMouseDown={(e) => {
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* Tinkercad USB Plug Module */}
                <div className={`tinkercad-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell"></div>
                </div>

                <div className="arduino-pcb-surface mega-pcb-surface">
                    <div className="arduino-usb-port">
                        <div className="usb-shield-metallic"></div>
                    </div>
                    <div className="arduino-dc-jack">
                        <div className="barrel-inner-hole"></div>
                    </div>
                    <div className="arduino-reset-btn" title="Reset Button">
                        <div className="reset-actuator"></div>
                    </div>
                    <div className="arduino-crystal">
                        <span className="crystal-text">16.000</span>
                    </div>

                    {/* ATmega2560 Quad Flat Pack 45° Main IC */}
                    <div className="arduino-mega-ic">
                        <span className="mega-ic-label">MEGA 2560</span>
                    </div>

                    <div className="arduino-silkscreen-labels" style={{ left: 160, top: 52 }}>
                        <div className="arduino-brand-row">
                            <span className="board-title">ARDUINO</span>
                            <div className="uno-bubble-badge" style={{ marginTop: 0 }}>
                                <span className="uno-bubble-text">MEGA 2560</span>
                                <span className="uno-x-badge">X</span>
                            </div>
                        </div>
                    </div>

                    <div className="arduino-leds-cluster" style={{ left: 240, top: 54 }}>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-pwr ${isPowered ? "lit" : ""}`}></span>
                            <span className="smd-label">ON</span>
                        </div>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-d13 ${isD13Lit ? "lit" : ""}`}></span>
                            <span className="smd-label">L</span>
                        </div>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-tx ${isTxRxActive ? "pulse" : ""}`}></span>
                            <span className="smd-label">TX</span>
                        </div>
                        <div className="status-led-item">
                            <span className={`micro-smd-led led-rx ${isTxRxActive ? "pulse" : ""}`}></span>
                            <span className="smd-label">RX</span>
                        </div>
                    </div>

                    <div className="header-legend digital-high-legend">DIGITAL (PWM ~)</div>
                    <div className="header-legend mega-comm-legend">COMMUNICATION (14-21)</div>
                    <div className="header-legend power-legend">POWER</div>
                    <div className="header-legend mega-analog-legend">ANALOG IN (A0-A15)</div>
                </div>

                <div className="mcu-pin-sockets-layer">
                    {ARDUINO_MEGA_PINS.digitalHigh.map((p) => renderPinSocket(p, "megaDigHigh", "bot"))}
                    {ARDUINO_MEGA_PINS.digitalLow.map((p) => renderPinSocket(p, "megaDigLow", "bot"))}
                    {ARDUINO_MEGA_PINS.communication.map((p) => renderPinSocket(p, "megaComm", "bot"))}
                    {ARDUINO_MEGA_PINS.power.map((p) => renderPinSocket(p, "megaPwr", "top"))}
                    {ARDUINO_MEGA_PINS.analog.map((p) => renderPinSocket(p, "megaAna", "top"))}
                    {ARDUINO_MEGA_PINS.dualDigital.map((p) => renderPinSocket(p, "megaDual", "left"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 3. ARDUINO NANO RENDERER
    // ==========================================
    if (type === "arduino-nano") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isD13Lit = Boolean(isPowered && simState?.d13High);
        const isTxRxActive = Boolean(isPowered && (simState?.txrxActive || simState?.serialActive));

        return (
            <div
                className={`mcu-board-container arduino-nano-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0"
                }}
                onMouseDown={(e) => {
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* Tinkercad USB Plug Module */}
                <div className={`tinkercad-usb-cable nano-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell mini-shell"></div>
                </div>

                <div className="nano-pcb-surface">
                    <div className="nano-usb-port">
                        <div className="usb-shield-metallic"></div>
                    </div>
                    <div className="nano-reset-btn" title="Reset Button">
                        <div className="reset-actuator"></div>
                    </div>
                    <div className="nano-atmega-ic"></div>
                    <div className="nano-branding">
                        <span className="nano-title">ARDUINO</span>
                        <span className="nano-subtitle">NANO</span>
                    </div>

                    <div className="nano-leds-cluster">
                        <span className={`micro-smd-led led-pwr ${isPowered ? "lit" : ""}`} title="PWR"></span>
                        <span className={`micro-smd-led led-d13 ${isD13Lit ? "lit" : ""}`} title="Pin 13"></span>
                        <span className={`micro-smd-led led-tx ${isTxRxActive ? "pulse" : ""}`} title="TX"></span>
                        <span className={`micro-smd-led led-rx ${isTxRxActive ? "pulse" : ""}`} title="RX"></span>
                    </div>
                </div>

                <div className="mcu-pin-sockets-layer">
                    {ARDUINO_NANO_PINS.topRow.map((p) => renderPinSocket(p, "nanoTop", "bot"))}
                    {ARDUINO_NANO_PINS.botRow.map((p) => renderPinSocket(p, "nanoBot", "top"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4. RASPBERRY PI PICO (RP2040 40-PIN)
    // ==========================================
    if (type === "rpi-pico" || type === "raspberry-pi") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isLedLit = Boolean(isPowered && (simState?.pins?.["25"] === 1 || simState?.gp25High));

        return (
            <div
                className={`mcu-board-container rpi-pico-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 128,
                    height: 368
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* USB Cable Plug inserting from Top */}
                <div className={`tinkercad-usb-cable pico-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell micro-shell"></div>
                </div>

                {/* Raspberry Pi Signature Green PCB Surface */}
                <div className="pico-pcb-surface">
                    {/* Micro-USB B Receptacle (Top Center) */}
                    <div className="pico-usb-port" title="Micro-USB Power & Data Port">
                        <div className="pico-usb-metal-shell"></div>
                    </div>

                    {/* RP2040 Dual-Core ARM Cortex-M0+ SoC */}
                    <div className="pico-rp2040-chip" title="RP2040 Microcontroller (Dual ARM Cortex-M0+ @ 133MHz)">
                        <div className="rp2040-die-square"></div>
                        <span className="rp2040-label">RP2-B2</span>
                        <span className="rp2040-sub">21/04</span>
                    </div>

                    {/* 2MB QSPI Flash Memory */}
                    <div className="pico-flash-chip" title="2MB QSPI Flash (W25Q16JV)">
                        <span className="flash-label">WINBOND</span>
                    </div>

                    {/* 12.000 MHz Crystal Oscillator */}
                    <div className="pico-crystal" title="12.000 MHz Crystal">
                        <span className="crystal-text">12.000</span>
                    </div>

                    {/* Tactile BOOTSEL Push Button */}
                    <div className="pico-bootsel-btn" title="BOOTSEL (USB Mass Storage Boot)">
                        <div className="bootsel-cap"></div>
                        <span className="bootsel-label">BOOTSEL</span>
                    </div>

                    {/* User Onboard Green LED (GP25) */}
                    <div className="pico-led-item" title="User LED (GP25)">
                        <span className={`micro-smd-led led-gp25 ${isLedLit ? "lit" : ""}`}></span>
                        <span className="smd-label">LED</span>
                    </div>

                    {/* Silkscreen Raspberry Pi Pico Branding */}
                    <div className="pico-silkscreen-branding">
                        <div className="pico-raspberry-logo">🍇</div>
                        <div className="pico-brand-text">
                            <span className="pico-title">Raspberry Pi</span>
                            <span className="pico-model">Pico</span>
                        </div>
                        <span className="pico-tw-badge">TWINLAB X</span>
                    </div>

                    {/* Castellated Gold Edge Pads */}
                    <div className="pico-castellated-edge left-edge"></div>
                    <div className="pico-castellated-edge right-edge"></div>
                </div>

                {/* Dual 20-Pin Pin Sockets (Left: GP0-GP15, Right: VBUS-GP16) */}
                <div className="mcu-pin-sockets-layer">
                    {RPI_PICO_PINS.leftCol.map((p) => renderPinSocket(p, "picoL", "espLeft"))}
                    {RPI_PICO_PINS.rightCol.map((p) => renderPinSocket(p, "picoR", "espRight"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4b. ESP8266 NODEMCU (12-E / 30-PIN)
    // ==========================================
    if (type === "esp8266-nodemcu" || type === "esp8266") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isD4Lit = Boolean(
            isPowered && (
                simState?.d4High || 
                simState?.d2High || 
                simState?.pins?.["2"] === 1 || 
                simState?.pins?.["D4"] === 1 || 
                simState?.pins?.["16"] === 1 || 
                simState?.pins?.["D0"] === 1
            )
        );

        return (
            <div
                className={`mcu-board-container esp8266-nodemcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 304,
                    height: 144
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* Tinkercad-Style USB Cable Plug from Right */}
                <div className={`tinkercad-usb-cable nodemcu-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell micro-shell">
                        <div className="usb-plug-hole hole-1"></div>
                        <div className="usb-plug-hole hole-2"></div>
                    </div>
                </div>

                {/* Main NodeMCU PCB Surface */}
                <div className="nodemcu-pcb-surface">
                    {/* PCB Silkscreen Trace Border */}
                    <div className="nodemcu-silkscreen-border"></div>

                    {/* 4 Plated Through-Hole Corner Mount Holes */}
                    <div className="nodemcu-mount-hole hole-tl"></div>
                    <div className="nodemcu-mount-hole hole-bl"></div>
                    <div className="nodemcu-mount-hole hole-tr"></div>
                    <div className="nodemcu-mount-hole hole-br"></div>

                    {/* Dual Black Header Shrouds */}
                    <div className="nodemcu-header-shroud header-top"></div>
                    <div className="nodemcu-header-shroud header-bot"></div>

                    {/* ESP-12E Module Substrate (Left) */}
                    <div className="nodemcu-esp12-module">
                        {/* Castellated Edge Solder Pads */}
                        <div className="nodemcu-castellations top-castellations">
                            {[...Array(8)].map((_, i) => (
                                <span key={`ct-${i}`} className="castellation-pad"></span>
                            ))}
                        </div>
                        <div className="nodemcu-castellations bot-castellations">
                            {[...Array(8)].map((_, i) => (
                                <span key={`cb-${i}`} className="castellation-pad"></span>
                            ))}
                        </div>

                        {/* Gold MIFA Inverted-F PCB Antenna */}
                        <div className="nodemcu-wifi-antenna">
                            <svg width="34" height="64" viewBox="0 0 34 64" fill="none">
                                <rect x="1" y="2" width="32" height="60" rx="2" fill="#070d18" />
                                <path d="M 32 8 L 6 8 L 6 56 L 32 56" stroke="#ca8a04" strokeWidth="2.2" strokeLinecap="round" />
                                <line x1="6" y1="18" x2="32" y2="18" stroke="#ca8a04" strokeWidth="2.2" strokeLinecap="round" />
                                <path
                                    d="M 12 18 L 12 26 L 28 26 L 28 34 L 12 34 L 12 42 L 28 42 L 28 50 L 12 50"
                                    stroke="#eab308"
                                    strokeWidth="2"
                                    strokeLinecap="square"
                                    strokeLinejoin="miter"
                                />
                            </svg>
                        </div>

                        {/* Brushed Silver Metal RF Shield Box with Authentic Laser Engravings */}
                        <div className="nodemcu-rf-can">
                            <div className="rf-can-beveled-edge"></div>
                            {/* Stamped Grounding Dimples */}
                            <span className="rf-dimple dimple-tl"></span>
                            <span className="rf-dimple dimple-tr"></span>
                            <span className="rf-dimple dimple-bl"></span>
                            <span className="rf-dimple dimple-br"></span>

                            <div className="rf-laser-engravings">
                                <div className="rf-header-line">
                                    <svg className="rf-wifi-icon" viewBox="0 0 24 24" width="9" height="9">
                                        <path d="M12 4c4.97 0 9.24 2.1 12 5.46L12 21 0 9.46C2.76 6.1 7.03 4 12 4zm0 4c-3.87 0-7.2 1.63-9.35 4.25L12 18.5l9.35-6.25C19.2 9.63 15.87 8 12 8z" fill="#334155" />
                                    </svg>
                                    <span className="rf-brand-text">Wi-Fi</span>
                                </div>
                                <span className="rf-title-text">ESP8266MOD</span>
                                <div className="rf-spec-block">
                                    <span>ISM 2.4GHz • PA +25dBm</span>
                                    <span>802.11 b/g/n</span>
                                </div>
                                <div className="rf-cert-row">
                                    <span className="rf-fcc-mark">FC</span>
                                    <span className="rf-ce-mark">CE</span>
                                    <span className="rf-rohs-mark">RoHS</span>
                                </div>
                            </div>
                        </div>

                        {/* Blue User LED (GPIO 2 / D4) on ESP-12 module */}
                        <div className="nodemcu-mod-led-wrap" title="User LED (GPIO 2 / D4)">
                            <span className={`nodemcu-mod-led ${isD4Lit ? "lit" : ""}`}></span>
                            <span className="mod-led-label">D4</span>
                        </div>
                    </div>

                    {/* Central & Right Silkscreen Branding */}
                    <div className="nodemcu-brand-silkscreen">
                        <span className="brand-main">NodeMCU V3</span>
                        <span className="brand-sub">ESP8266 ESP-12E</span>
                    </div>

                    {/* Silicon Labs CP2102 USB Bridge IC */}
                    <div className="nodemcu-ic-bridge" title="Silicon Labs CP2102 USB-UART Bridge">
                        <span className="ic-dot"></span>
                        <div className="ic-laser-text">
                            <span>SILABS</span>
                            <span>CP2102</span>
                        </div>
                    </div>

                    {/* 26 MHz Quartz Crystal Oscillator */}
                    <div className="nodemcu-crystal" title="26.000 MHz Master Oscillator">
                        <span>26.000</span>
                    </div>

                    {/* AMS1117-3.3 Linear Voltage Regulator */}
                    <div className="nodemcu-regulator" title="AMS1117 3.3V Low-Dropout Voltage Regulator">
                        <div className="nodemcu-regulator-tab"></div>
                        <div className="nodemcu-regulator-body">
                            <span>AMS1117</span>
                            <span>3.3V</span>
                        </div>
                        <div className="nodemcu-regulator-pins">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>
                    </div>

                    {/* Tantalum Decoupling Capacitors */}
                    <div className="nodemcu-tantalum-cap cap-1" title="Tantalum Decoupling Capacitor">
                        <span className="cap-stripe">+</span>
                    </div>
                    <div className="nodemcu-tantalum-cap cap-2" title="Tantalum Filter Capacitor">
                        <span className="cap-stripe">+</span>
                    </div>

                    {/* Tactile Pushbutton: RST (Reset) */}
                    <div 
                        className="nodemcu-tactile-btn nodemcu-btn-rst" 
                        title="RST (Reset MCU)"
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    >
                        <div className="tactile-frame">
                            <span className="corner-leg leg-tl"></span>
                            <span className="corner-leg leg-tr"></span>
                            <span className="corner-leg leg-bl"></span>
                            <span className="corner-leg leg-br"></span>
                            <div className="tactile-disc"></div>
                        </div>
                        <span className="tactile-label">RST</span>
                    </div>

                    {/* Tactile Pushbutton: FLASH (GPIO 0 Bootloader) */}
                    <div 
                        className="nodemcu-tactile-btn nodemcu-btn-flash" 
                        title="FLASH (Bootloader GPIO 0)"
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    >
                        <div className="tactile-frame">
                            <span className="corner-leg leg-tl"></span>
                            <span className="corner-leg leg-tr"></span>
                            <span className="corner-leg leg-bl"></span>
                            <span className="corner-leg leg-br"></span>
                            <div className="tactile-disc"></div>
                        </div>
                        <span className="tactile-label">FLASH</span>
                    </div>

                    {/* SMD Status LEDs: Power (Red) & Built-in User LED (Blue) */}
                    <div className="nodemcu-status-leds">
                        <div className="nodemcu-led-item" title="3.3V Main Power LED">
                            <span className={`micro-smd-led nodemcu-led-pwr ${isPowered ? "lit" : ""}`}></span>
                            <span className="smd-label">PWR</span>
                        </div>
                        <div className="nodemcu-led-item" title="Built-in User LED (GPIO 2 / D4 / LED_BUILTIN)">
                            <span className={`micro-smd-led led-d4 ${isD4Lit ? "lit" : ""}`}></span>
                            <span className="smd-label">USER</span>
                        </div>
                    </div>

                    {/* Stainless Steel Micro-USB Receptacle */}
                    <div className="nodemcu-usb-port" title="Micro-USB 5V Programming & Power Port">
                        <div className="usb-metal-housing">
                            <div className="usb-latch-hole latch-1"></div>
                            <div className="usb-latch-hole latch-2"></div>
                            <div className="usb-inner-cavity">
                                <div className="usb-contact-tongue">
                                    <span></span><span></span><span></span><span></span><span></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Dual 15-Pin Sockets with Horizontal Silkscreen Labels */}
                <div className="mcu-pin-sockets-layer">
                    {ESP8266_NODEMCU_PINS.topRow.map((p) => renderPinSocket(p, "nodemcuTop", "nodemcuTop"))}
                    {ESP8266_NODEMCU_PINS.botRow.map((p) => renderPinSocket(p, "nodemcuBot", "nodemcuBot"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4c. STM32 NUCLEO-64 (NUCLEO-F401RE)
    // ==========================================
    if (type === "stm32-nucleo" || type === "stm32-f401re") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isLD2Lit = Boolean(isPowered && (simState?.d13High || simState?.pins?.["13"] === 1 || simState?.pins?.["PA5"] === 1));

        return (
            <div
                className={`mcu-board-container stm32-nucleo-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 384,
                    height: 240
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* USB Cable Plug from Left (ST-LINK) */}
                <div className={`tinkercad-usb-cable nucleo-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell mini-shell"></div>
                </div>

                <div className="nucleo-pcb-surface">
                    {/* ST-LINK Breakaway Perforation Divider */}
                    <div className="nucleo-breakaway-line" title="ST-LINK/V2-1 Breakaway Perforation"></div>
                    <div className="nucleo-stlink-label">ST-LINK/V2-1</div>

                    {/* ST-LINK CN2 Jumper Header & LD1 COM LED */}
                    <div className="nucleo-stlink-jumpers" title="CN2 ST-LINK Mode Jumpers">
                        <span></span><span></span>
                    </div>
                    <span className={`nucleo-led-com ${isPowered ? "lit" : ""}`} title="LD1 ST-LINK COM LED"></span>
                    <span className="nucleo-led-lbl" style={{ top: 51, left: 53 }}>LD1</span>

                    {/* Mounting Holes with Brass/Gold Washers */}
                    <div className="nucleo-mount-hole" style={{ top: 10, left: 10 }}></div>
                    <div className="nucleo-mount-hole" style={{ bottom: 10, left: 10 }}></div>
                    <div className="nucleo-mount-hole" style={{ top: 10, right: 10 }}></div>
                    <div className="nucleo-mount-hole" style={{ bottom: 10, right: 10 }}></div>

                    {/* Arduino Header Background Rails */}
                    <div className="nucleo-morpho-top"></div>
                    <div className="nucleo-morpho-bot"></div>
                    <div className="nucleo-arduino-right" title="CN10 Morpho Header"></div>

                    {/* ST Logo (Top Left) */}
                    <div className="nucleo-st-logo">
                        <svg width="34" height="26" viewBox="0 0 34 26">
                            <path d="M 4 20 L 14 6 L 24 6 L 14 20 Z" fill="#0284c7" />
                            <path d="M 18 20 L 26 8 L 32 8 L 24 20 Z" fill="#0284c7" />
                        </svg>
                    </div>

                    {/* Mini-USB Port on Left (ST-LINK V2-1) */}
                    <div className="nucleo-usb-port" title="CN1 ST-LINK Mini-USB Port"></div>

                    {/* 32.768 kHz RTC Crystal & SMD Components */}
                    <div className="nucleo-rtc-crystal" title="X2 32.768 kHz LSE Crystal"></div>
                    <div className="nucleo-smd-cap" style={{ top: 102, left: 136 }}></div>
                    <div className="nucleo-smd-cap" style={{ top: 120, left: 136 }}></div>
                    <div className="nucleo-smd-cap" style={{ top: 102, left: 230 }}></div>

                    {/* Central STM32F401RET6 LQFP64 ARM Cortex-M4 MCU with Gull-Wing Pins */}
                    <div className="nucleo-mcu-chip" title="STM32F401RET6 ARM Cortex-M4 @ 84MHz">
                        <div className="nucleo-chip-pin1"></div>
                        <div className="nucleo-chip-brand">ST</div>
                        <div className="nucleo-chip-model">STM32F401</div>
                        <div className="nucleo-chip-details">RET6 • ARM</div>
                    </div>

                    {/* 8.000 MHz Metal Can Crystal */}
                    <div className="nucleo-crystal" title="X3 8.000 MHz HSE Crystal">
                        8.000
                    </div>

                    {/* Blue USER Button (B1 PC13) */}
                    <div 
                        className="nucleo-btn-user" 
                        title="B1 USER Button (PC13)"
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    >
                        <div className="nucleo-btn-user-cap"></div>
                        <span className="nucleo-btn-user-label">B1 USER</span>
                    </div>

                    {/* Black RESET Button (B2 NRST) */}
                    <div 
                        className="nucleo-btn-reset" 
                        title="B2 RESET Button (NRST)"
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    >
                        <div className="nucleo-btn-reset-cap"></div>
                        <span className="nucleo-btn-reset-label">B2 RESET</span>
                    </div>

                    {/* Status LEDs: LD2 (PA5/D13 Green) and LD3 (PWR Red) */}
                    <span 
                        className={`nucleo-led-ld2 ${isLD2Lit ? "lit" : ""}`} 
                        title="User LED LD2 (PA5 / Arduino D13)"
                    ></span>
                    <span className="nucleo-led-lbl" style={{ top: 75, right: 165 }}>LD2</span>
                    <span 
                        className={`nucleo-led-pwr ${isPowered ? "lit" : ""}`} 
                        title="PWR 5V LED (LD3)"
                    ></span>
                    <span className="nucleo-led-lbl" style={{ top: 135, right: 133 }}>PWR</span>

                    {/* Large ST Nucleo Silkscreen Branding */}
                    <div className="nucleo-big-logo">
                        <div className="nucleo-title">NUCLEO</div>
                        <div className="nucleo-subtitle">F401RE</div>
                        <div className="nucleo-rev">MB1136 C-04</div>
                    </div>
                </div>

                {/* Arduino Uno-compatible & Morpho Header Sockets */}
                <div className="mcu-pin-sockets-layer">
                    {STM32_NUCLEO_PINS.topDigital.map((p) => renderPinSocket(p, "nucleoTop", "bot"))}
                    {STM32_NUCLEO_PINS.botAnalogPower.map((p) => renderPinSocket(p, "nucleoBot", "top"))}
                    {STM32_NUCLEO_PINS.rightMorpho.map((p) => renderPinSocket(p, "nucleoRight", "left"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4d. TEENSY 4.1 (ARM CORTEX-M7 @ 600MHz)
    // ==========================================
    if (type === "teensy-41" || type === "teensy41") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isPin13Lit = Boolean(isPowered && (simState?.d13High || simState?.pins?.["13"] === 1));

        return (
            <div
                className={`mcu-board-container teensy41-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 416,
                    height: 112
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                {/* Micro-USB Cable Plug from Left */}
                <div className={`tinkercad-usb-cable teensy-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell micro-shell"></div>
                </div>

                <div className="teensy41-pcb-surface">
                    {/* Micro-USB Connector on Left */}
                    <div className="teensy41-usb-port" title="Micro-USB 480 Mbit/sec High Speed">
                        <div className="teensy41-usb-tongue"></div>
                    </div>

                    {/* NXP i.MX RT1062 ARM Cortex-M7 @ 600 MHz Processor */}
                    <div className="teensy41-nxp-chip" title="NXP i.MX RT1062 ARM Cortex-M7 @ 600 MHz">
                        <div className="teensy41-chip-logo">NXP</div>
                        <div className="teensy41-chip-text">
                            MIMXRT1062<br />DVJ6A
                        </div>
                    </div>

                    {/* Winbond 8MB QSPI Flash Memory */}
                    <div className="teensy41-flash-chip" title="8MB QSPI Flash Memory"></div>

                    {/* Gold Tactile Program Button */}
                    <div 
                        className="teensy41-btn-prog" 
                        title="Program Button (HalfKay Bootloader)"
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    >
                        <div className="teensy41-btn-prog-cap"></div>
                    </div>

                    {/* Micro-SD Push-Push Socket on Right */}
                    <div className="teensy41-sd-slot" title="Micro-SD Card Slot (4-bit SDIO)">
                        <div className="teensy41-sd-notch"></div>
                    </div>

                    {/* Amber/Orange LED on Pin 13 */}
                    <span 
                        className={`teensy41-led-13 ${isPin13Lit ? "lit" : ""}`} 
                        title="User LED (Pin 13)"
                    ></span>
                </div>

                {/* 48-Pin DIP Layout: 24 pins top, 24 pins bottom */}
                <div className="mcu-pin-sockets-layer">
                    {TEENSY41_PINS.topRow.map((p) => renderPinSocket(p, "teensyTop", "bot"))}
                    {TEENSY41_PINS.botRow.map((p) => renderPinSocket(p, "teensyBot", "top"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4e. RASPBERRY PI PICO 2 (RP2350 ARM/RISC-V)
    // ==========================================
    if (type === "rpi-pico-2") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isLedLit = Boolean(isPowered && (simState?.pins?.["25"] === 1 || simState?.gp25High));

        return (
            <div
                className={`mcu-board-container rpi-pico-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 128,
                    height: 368
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div className={`tinkercad-usb-cable pico-usb-cable ${isPowered ? "connected" : "unplugged"}`}>
                    <div className="usb-plug-strain-relief"></div>
                    <div className="usb-plug-metal-shell micro-shell"></div>
                </div>

                <div className="pico-pcb-surface">
                    <div className="pico-usb-port" title="Micro-USB Power & Data Port">
                        <div className="pico-usb-metal-shell"></div>
                    </div>
                    <div className="pico-rp2040-chip" title="RP2350 Microcontroller (Dual ARM Cortex-M33 / Hazard3 RISC-V @ 150MHz)">
                        <div className="rp2040-die-square"></div>
                        <span className="rp2040-label">RP2350</span>
                        <span className="rp2040-sub">24/16</span>
                    </div>
                    <div className="pico-flash-chip" title="4MB QSPI Flash (W25Q32JV)">
                        <span className="flash-label">WINBOND</span>
                    </div>
                    <div className="pico-crystal" title="12.000 MHz Crystal">
                        <span className="crystal-text">12.000</span>
                    </div>
                    <div className="pico-bootsel-btn" title="BOOTSEL (USB Bootloader)">
                        <div className="bootsel-cap"></div>
                        <span className="bootsel-label">BOOTSEL</span>
                    </div>
                    <div className="pico-led-item" title="User LED (GP25)">
                        <span className={`micro-smd-led led-gp25 ${isLedLit ? "lit" : ""}`}></span>
                        <span className="smd-label">LED</span>
                    </div>
                    <div className="pico-silkscreen-branding">
                        <div className="pico-raspberry-logo">🍇</div>
                        <div className="pico-brand-text">
                            <span className="pico-title">Raspberry Pi</span>
                            <span className="pico-model">Pico 2</span>
                        </div>
                        <span className="pico-tw-badge">TWINLAB X</span>
                    </div>
                    <div className="pico-castellated-edge left-edge"></div>
                    <div className="pico-castellated-edge right-edge"></div>
                </div>

                <div className="mcu-pin-sockets-layer">
                    {RPI_PICO_PINS.leftCol.map((p) => renderPinSocket(p, "picoL", "espLeft"))}
                    {RPI_PICO_PINS.rightCol.map((p) => renderPinSocket(p, "picoR", "espRight"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4f. STM32 BLUE PILL & BLACK PILL (Cortex-M3/M4)
    // ==========================================
    if (type === "stm32-blue-pill" || type === "stm32-bluepill" || type === "stm32-black-pill") {
        const isBlackPill = type === "stm32-black-pill";
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isPC13Lit = Boolean(isPowered && (simState?.pins?.["13"] === 1 || simState?.d13High));

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 128,
                    height: 352
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div 
                    className="stm32-bluepill-pcb"
                    style={{
                        position: "relative",
                        width: "100%",
                        height: "100%",
                        background: isBlackPill ? "#18181b" : "#1d4ed8",
                        borderRadius: 6,
                        border: isBlackPill ? "1.5px solid #27272a" : "1.5px solid #1e40af",
                        boxShadow: "0 6px 16px rgba(0,0,0,0.5)",
                        overflow: "hidden"
                    }}
                >
                    {/* Micro-USB Port on Top */}
                    <div style={{ position: "absolute", top: -2, left: 44, width: 40, height: 22, background: "linear-gradient(180deg, #cbd5e1, #94a3b8)", borderRadius: 3, border: "1px solid #64748b" }}></div>

                    {/* Reset Button */}
                    <div style={{ position: "absolute", top: 32, left: 52, width: 24, height: 24, background: "#1e293b", borderRadius: "50%", border: "1.5px solid #ef4444", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 14, height: 14, borderRadius: "50%", background: "#ef4444" }}></div>
                    </div>

                    {/* Yellow BOOT0 and BOOT1 Jumpers */}
                    <div style={{ position: "absolute", top: 66, left: 38, display: "flex", gap: 12 }}>
                        <div style={{ width: 18, height: 12, background: "#eab308", borderRadius: 2, border: "1px solid #a16207" }}></div>
                        <div style={{ width: 18, height: 12, background: "#eab308", borderRadius: 2, border: "1px solid #a16207" }}></div>
                    </div>

                    {/* Center STM32F103 / STM32F401 LQFP-48 Chip */}
                    <div 
                        style={{
                            position: "absolute",
                            top: 130,
                            left: 36,
                            width: 56,
                            height: 56,
                            background: "#09090b",
                            borderRadius: 3,
                            border: "1px solid #27272a",
                            transform: "rotate(45deg)",
                            boxShadow: "0 3px 8px rgba(0,0,0,0.6)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center"
                        }}
                    >
                        <span style={{ transform: "rotate(-45deg)", color: "#cbd5e1", fontSize: 6.5, fontWeight: 900, fontFamily: "monospace", textAlign: "center", lineHeight: 1.1 }}>
                            {isBlackPill ? "STM32F401\nCCU6" : "STM32F103\nC8T6"}
                        </span>
                    </div>

                    {/* 8.000 MHz Crystal Oscillator */}
                    <div style={{ position: "absolute", top: 210, left: 44, width: 40, height: 16, background: "linear-gradient(135deg, #e2e8f0, #cbd5e1)", borderRadius: 8, border: "1px solid #94a3b8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 6.5, fontWeight: 800, color: "#334155", fontFamily: "monospace" }}>
                        8.000
                    </div>

                    {/* LEDs: Red PWR & Green User PC13 */}
                    <div style={{ position: "absolute", bottom: 44, left: 36, display: "flex", gap: 32 }}>
                        <div style={{ width: 6, height: 6, borderRadius: 1, background: isPowered ? "#ef4444" : "#475569", boxShadow: isPowered ? "0 0 6px #ef4444" : "none" }}></div>
                        <div style={{ width: 6, height: 6, borderRadius: 1, background: isPC13Lit ? "#22c55e" : "#475569", boxShadow: isPC13Lit ? "0 0 6px #22c55e" : "none" }}></div>
                    </div>

                    {/* Silkscreen text */}
                    <div style={{ position: "absolute", bottom: 12, left: 0, width: "100%", textAlign: "center", color: "#ffffff", fontSize: 8, fontWeight: 900, letterSpacing: "0.06em" }}>
                        {isBlackPill ? "STM32 BLACK PILL" : "STM32 BLUE PILL"}
                    </div>
                </div>

                {/* Dual 20-Pin Pin Sockets */}
                <div className="mcu-pin-sockets-layer">
                    {STM32_BLUEPILL_PINS.leftCol.map((p) => renderPinSocket(p, "bpL", "espLeft"))}
                    {STM32_BLUEPILL_PINS.rightCol.map((p) => renderPinSocket(p, "bpR", "espRight"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4g. ATTINY85 (DIP-8 Microcontroller)
    // ==========================================
    if (type === "attiny85") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 64,
                    height: 80
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div 
                    style={{
                        position: "relative",
                        width: "100%",
                        height: "100%",
                        background: "#09090b",
                        borderRadius: 4,
                        border: "1.5px solid #27272a",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.6)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center"
                    }}
                >
                    {/* Top Notch */}
                    <div style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 14, height: 6, borderRadius: "0 0 7px 7px", background: "#18181b", border: "1px solid #27272a" }}></div>
                    {/* Pin 1 Dot */}
                    <div style={{ position: "absolute", top: 12, left: 10, width: 4, height: 4, borderRadius: "50%", background: "#3f3f46" }}></div>
                    <span style={{ color: "#f8fafc", fontSize: 6.5, fontWeight: 900, fontFamily: "monospace", letterSpacing: "0.02em" }}>ATTINY85</span>
                    <span style={{ color: "#94a3b8", fontSize: 5, fontFamily: "monospace" }}>20PU 8MHz</span>
                    <div style={{ position: "absolute", bottom: 6, display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: isPowered ? "#22c55e" : "#ef4444" }}></span>
                        <span style={{ color: "#64748b", fontSize: 5, fontWeight: 700 }}>8-BIT</span>
                    </div>
                </div>

                <div className="mcu-pin-sockets-layer">
                    {ATTINY85_PINS.leftCol.map((p) => renderPinSocket(p, "atL", "espLeft"))}
                    {ATTINY85_PINS.rightCol.map((p) => renderPinSocket(p, "atR", "espRight"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4h. NXP LPC1768 (mbed 40-Pin DIP-40)
    // ==========================================
    if (type === "nxp-lpc1768") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isLed1Lit = Boolean(isPowered && (simState?.pins?.["13"] === 1 || simState?.d13High));

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 352,
                    height: 96
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div style={{
                    position: "relative", width: "100%", height: "100%",
                    background: "linear-gradient(135deg, #1e3a8a, #1d4ed8)",
                    borderRadius: 6, border: "2px solid #1e40af",
                    boxShadow: "0 8px 20px rgba(0,0,0,0.55)", overflow: "hidden"
                }}>
                    {/* Mini-USB Connector on Left */}
                    <div style={{ position: "absolute", top: 34, left: -2, width: 20, height: 28, background: "linear-gradient(90deg, #cbd5e1, #94a3b8)", borderRadius: "0 4px 4px 0", border: "1px solid #64748b" }}></div>
                    {/* Reset Button */}
                    <div style={{ position: "absolute", top: 38, left: 46, width: 20, height: 20, background: "#e2e8f0", borderRadius: 3, border: "1px solid #94a3b8", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#38bdf8" }}></div>
                    </div>
                    {/* NXP LPC1768 LQFP-100 Chip */}
                    <div style={{ position: "absolute", top: 28, left: 145, width: 42, height: 42, background: "#09090b", borderRadius: 3, border: "1px solid #334155", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>
                        <span style={{ color: "#f8fafc", fontSize: 7, fontWeight: 900, fontFamily: "monospace" }}>NXP</span>
                        <span style={{ color: "#94a3b8", fontSize: 5.5, fontFamily: "monospace" }}>LPC1768</span>
                    </div>
                    {/* 4 Blue mbed Status LEDs */}
                    <div style={{ position: "absolute", top: 42, right: 32, display: "flex", gap: 6 }}>
                        {[0, 1, 2, 3].map((idx) => {
                            const lit = idx === 0 ? isLed1Lit : false;
                            return <div key={idx} style={{ width: 7, height: 10, borderRadius: 1, background: lit ? "#38bdf8" : "#0f172a", border: "1px solid #0284c7", boxShadow: lit ? "0 0 8px #38bdf8" : "none" }}></div>;
                        })}
                    </div>
                    {/* mbed Silkscreen */}
                    <div style={{ position: "absolute", top: 38, left: 202, color: "#ffffff", fontSize: 10, fontWeight: 900, letterSpacing: "0.04em" }}>mbed</div>
                    <div style={{ position: "absolute", top: 51, left: 202, color: "#93c5fd", fontSize: 6.5, fontFamily: "monospace", fontWeight: 700 }}>Cortex-M3 96MHz</div>
                    {/* Power LED */}
                    <div style={{ position: "absolute", top: 28, left: 28, width: 5, height: 5, borderRadius: "50%", background: isPowered ? "#22c55e" : "#475569", boxShadow: isPowered ? "0 0 6px #22c55e" : "none" }}></div>
                </div>
                <div className="mcu-pin-sockets-layer">
                    {NXP_LPC1768_PINS.topRow.map((p) => renderPinSocket(p, "nxpT", "nanoTop"))}
                    {NXP_LPC1768_PINS.botRow.map((p) => renderPinSocket(p, "nxpB", "nanoBot"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4i. TI TIVA C LAUNCHPAD (EK-TM4C123GXL)
    // ==========================================
    if (type === "ti-tiva-c") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isRedLit = Boolean(isPowered && (simState?.pins?.["13"] === 1 || simState?.d13High));
        const isBlueLit = Boolean(isPowered && simState?.pins?.["12"] === 1);
        const isGreenLit = Boolean(isPowered && simState?.pins?.["11"] === 1);
        const rgbColor = isRedLit ? "#ef4444" : isBlueLit ? "#3b82f6" : isGreenLit ? "#22c55e" : "#334155";

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 224,
                    height: 144
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div style={{
                    position: "relative", width: "100%", height: "100%",
                    background: "linear-gradient(145deg, #b91c1c, #7f1d1d)",
                    borderRadius: 6, border: "2px solid #991b1b",
                    boxShadow: "0 8px 20px rgba(0,0,0,0.55)", overflow: "hidden"
                }}>
                    {/* Top Debug Micro-USB & Left Device Micro-USB */}
                    <div style={{ position: "absolute", top: -2, left: 94, width: 36, height: 16, background: "linear-gradient(180deg, #cbd5e1, #94a3b8)", borderRadius: "0 0 3px 3px", border: "1px solid #64748b" }}></div>
                    <div style={{ position: "absolute", top: 56, left: -2, width: 14, height: 32, background: "linear-gradient(90deg, #cbd5e1, #94a3b8)", borderRadius: "0 3px 3px 0", border: "1px solid #64748b" }}></div>
                    {/* ICDI White Dashed Divider */}
                    <div style={{ position: "absolute", top: 30, left: 32, right: 32, borderTop: "1.5px dashed rgba(254,202,202,0.7)" }}></div>
                    <div style={{ position: "absolute", top: 16, left: 40, color: "#fecaca", fontSize: 6.5, fontWeight: 900, fontFamily: "monospace" }}>ICDI</div>
                    {/* TM4C123GH6PM QFP-64 Chip */}
                    <div style={{ position: "absolute", top: 48, left: 88, width: 48, height: 48, background: "#09090b", borderRadius: 3, border: "1px solid #27272a", transform: "rotate(45deg)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 10px rgba(0,0,0,0.65)" }}>
                        <span style={{ transform: "rotate(-45deg)", color: "#e2e8f0", fontSize: 6, fontWeight: 900, fontFamily: "monospace", textAlign: "center", lineHeight: 1.15 }}>TM4C123{"\n"}GH6PM</span>
                    </div>
                    {/* RGB User LED */}
                    <div style={{ position: "absolute", bottom: 18, left: 106, width: 12, height: 12, borderRadius: "50%", background: rgbColor, border: "1.5px solid #ffffff", boxShadow: rgbColor !== "#334155" ? `0 0 10px ${rgbColor}` : "none" }}></div>
                    {/* SW1 & SW2 Tactile Switches */}
                    <div style={{ position: "absolute", bottom: 14, left: 52, width: 16, height: 16, background: "#e2e8f0", borderRadius: 3, border: "1px solid #94a3b8", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#334155" }}></div>
                    </div>
                    <div style={{ position: "absolute", bottom: 14, right: 52, width: 16, height: 16, background: "#e2e8f0", borderRadius: 3, border: "1px solid #94a3b8", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#334155" }}></div>
                    </div>
                    {/* Power LED & Title */}
                    <div style={{ position: "absolute", top: 14, right: 38, width: 6, height: 6, borderRadius: "50%", background: isPowered ? "#22c55e" : "#475569", boxShadow: isPowered ? "0 0 6px #22c55e" : "none" }}></div>
                    <div style={{ position: "absolute", bottom: 4, left: 0, width: "100%", textAlign: "center", color: "#ffffff", fontSize: 7.5, fontWeight: 900, letterSpacing: "0.05em" }}>TI TIVA C LAUNCHPAD</div>
                </div>
                <div className="mcu-pin-sockets-layer">
                    {TI_TIVA_C_PINS.leftCol.map((p) => renderPinSocket(p, "tvL", "espLeft"))}
                    {TI_TIVA_C_PINS.rightCol.map((p) => renderPinSocket(p, "tvR", "espRight"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4j. TI MSP430 LAUNCHPAD (MSP-EXP430G2)
    // ==========================================
    if (type === "ti-msp430") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isRedLit = Boolean(isPowered && (simState?.pins?.["2"] === 1 || simState?.d2High));
        const isGreenLit = Boolean(isPowered && (simState?.pins?.["13"] === 1 || simState?.d13High));

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 208,
                    height: 128
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div style={{
                    position: "relative", width: "100%", height: "100%",
                    background: "linear-gradient(145deg, #b91c1c, #7f1d1d)",
                    borderRadius: 6, border: "2px solid #991b1b",
                    boxShadow: "0 8px 20px rgba(0,0,0,0.55)", overflow: "hidden"
                }}>
                    {/* Mini-USB on Left */}
                    <div style={{ position: "absolute", top: 48, left: -2, width: 18, height: 32, background: "linear-gradient(90deg, #cbd5e1, #94a3b8)", borderRadius: "0 3px 3px 0", border: "1px solid #64748b" }}></div>
                    {/* eZ430 Emulator Dashed Divider */}
                    <div style={{ position: "absolute", top: 10, bottom: 10, left: 34, borderLeft: "1.5px dashed rgba(254,202,202,0.75)" }}></div>
                    {/* 20-Pin DIP Socket + MSP430G2553 IC */}
                    <div style={{ position: "absolute", top: 42, left: 66, width: 84, height: 42, background: "#18181b", borderRadius: 3, border: "1px solid #3f3f46", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 72, height: 30, background: "#09090b", borderRadius: 2, border: "1px solid #27272a", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                            <span style={{ color: "#e2e8f0", fontSize: 6.5, fontWeight: 900, fontFamily: "monospace" }}>MSP430G2553</span>
                            <span style={{ color: "#94a3b8", fontSize: 5, fontFamily: "monospace" }}>16-BIT RISC</span>
                        </div>
                    </div>
                    {/* User LED1 (Red) & LED2 (Green) */}
                    <div style={{ position: "absolute", top: 44, right: 20, width: 8, height: 8, borderRadius: "50%", background: isRedLit ? "#ef4444" : "#450a0a", border: "1px solid #fca5a5", boxShadow: isRedLit ? "0 0 8px #ef4444" : "none" }}></div>
                    <div style={{ position: "absolute", top: 58, right: 20, width: 8, height: 8, borderRadius: "50%", background: isGreenLit ? "#22c55e" : "#052e16", border: "1px solid #86efac", boxShadow: isGreenLit ? "0 0 8px #22c55e" : "none" }}></div>
                    {/* S2 Pushbutton */}
                    <div style={{ position: "absolute", bottom: 32, right: 16, width: 14, height: 14, background: "#e2e8f0", borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#334155" }}></div>
                    </div>
                    {/* Power LED & Label */}
                    <div style={{ position: "absolute", top: 24, left: 14, width: 6, height: 6, borderRadius: "50%", background: isPowered ? "#22c55e" : "#475569" }}></div>
                    <div style={{ position: "absolute", bottom: 32, left: 42, color: "#ffffff", fontSize: 7, fontWeight: 900 }}>TI MSP430</div>
                </div>
                <div className="mcu-pin-sockets-layer">
                    {TI_MSP430_PINS.topRow.map((p) => renderPinSocket(p, "mspT", "nanoTop"))}
                    {TI_MSP430_PINS.botRow.map((p) => renderPinSocket(p, "mspB", "nanoBot"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4k. MICROCHIP PIC18F4550 (PDIP-40)
    // ==========================================
    if (type === "pic18f4550") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 336,
                    height: 80
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div style={{
                    position: "relative", width: "100%", height: "100%",
                    background: "#09090b", borderRadius: 5, border: "2px solid #27272a",
                    boxShadow: "0 6px 18px rgba(0,0,0,0.65)", overflow: "hidden",
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center"
                }}>
                    {/* Left U-Notch & Pin 1 Dot */}
                    <div style={{ position: "absolute", left: -4, top: "50%", transform: "translateY(-50%)", width: 12, height: 22, borderRadius: "0 11px 11px 0", background: "#18181b", border: "1.5px solid #3f3f46" }}></div>
                    <div style={{ position: "absolute", left: 18, bottom: 22, width: 6, height: 6, borderRadius: "50%", background: "#52525b" }}></div>
                    {/* Laser-Etched Microchip Markings */}
                    <span style={{ color: "#e2e8f0", fontSize: 10, fontWeight: 900, fontFamily: "monospace", letterSpacing: "0.08em" }}>MICROCHIP</span>
                    <span style={{ color: "#94a3b8", fontSize: 8.5, fontFamily: "monospace", fontWeight: 700 }}>PIC18F4550-I/P</span>
                    {/* Status Indicator */}
                    <div style={{ position: "absolute", right: 20, top: "50%", transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: isPowered ? "#22c55e" : "#475569", boxShadow: isPowered ? "0 0 6px #22c55e" : "none" }}></span>
                    </div>
                </div>
                <div className="mcu-pin-sockets-layer">
                    {PIC18F4550_PINS.topRow.map((p) => renderPinSocket(p, "picT", "nanoTop"))}
                    {PIC18F4550_PINS.botRow.map((p) => renderPinSocket(p, "picB", "nanoBot"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 4l. NORDIC NRF52840 (BLE 5.4 / 2.4GHz)
    // ==========================================
    if (type === "nordic-nrf52840") {
        const isPowered = Boolean(isSimulating || simState?.isPowered);
        const isD13Lit = Boolean(isPowered && (simState?.pins?.["13"] === 1 || simState?.d13High));

        return (
            <div
                className={`mcu-board-container custom-mcu-board ${isSelected ? "selected" : ""}`}
                style={{
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    transformOrigin: "0 0",
                    width: 224,
                    height: 96
                }}
                onMouseDown={(e) => {
                    if (isWireMode) return;
                    onSelect && onSelect(id, e);
                    onMouseDown && onMouseDown(e, id);
                }}
            >
                <div style={{
                    position: "relative", width: "100%", height: "100%",
                    background: "linear-gradient(135deg, #0369a1, #0284c7)",
                    borderRadius: 6, border: "2px solid #0ea5e9",
                    boxShadow: "0 8px 20px rgba(0,0,0,0.55)", overflow: "hidden"
                }}>
                    {/* Micro-USB Port on Left */}
                    <div style={{ position: "absolute", top: 34, left: -2, width: 18, height: 28, background: "linear-gradient(90deg, #cbd5e1, #94a3b8)", borderRadius: "0 4px 4px 0", border: "1px solid #64748b" }}></div>
                    {/* nRF52840 QFN-73 SoC */}
                    <div style={{ position: "absolute", top: 28, left: 78, width: 40, height: 40, background: "#09090b", borderRadius: 3, border: "1px solid #334155", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ color: "#38bdf8", fontSize: 7, fontWeight: 900, fontFamily: "monospace" }}>nRF</span>
                        <span style={{ color: "#e2e8f0", fontSize: 6.5, fontFamily: "monospace", fontWeight: 700 }}>52840</span>
                    </div>
                    {/* Gold PCB Meander 2.4GHz BLE Antenna on Right */}
                    <svg viewBox="0 0 24 44" style={{ position: "absolute", top: 26, right: 6, width: 22, height: 44 }}>
                        <path d="M 4 6 L 18 6 L 18 12 L 4 12 L 4 18 L 18 18 L 18 24 L 4 24 L 4 30 L 18 30 L 18 36 L 4 36" fill="none" stroke="#eab308" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                    {/* User LED & Reset Button */}
                    <div style={{ position: "absolute", top: 32, left: 32, width: 7, height: 7, borderRadius: "50%", background: isD13Lit ? "#22c55e" : "#0f172a", border: "1px solid #86efac", boxShadow: isD13Lit ? "0 0 8px #22c55e" : "none" }}></div>
                    <div style={{ position: "absolute", top: 46, left: 28, width: 14, height: 14, background: "#e2e8f0", borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#334155" }}></div>
                    </div>
                    {/* Silkscreen */}
                    <div style={{ position: "absolute", top: 38, left: 126, color: "#ffffff", fontSize: 8, fontWeight: 900 }}>NORDIC</div>
                    <div style={{ position: "absolute", top: 50, left: 126, color: "#bae6fd", fontSize: 6.5, fontFamily: "monospace", fontWeight: 700 }}>BLE 5.4</div>
                </div>
                <div className="mcu-pin-sockets-layer">
                    {NORDIC_NRF52840_PINS.topRow.map((p) => renderPinSocket(p, "nrfT", "nanoTop"))}
                    {NORDIC_NRF52840_PINS.botRow.map((p) => renderPinSocket(p, "nrfB", "nanoBot"))}
                </div>
            </div>
        );
    }

    // ==========================================
    // 5. ESP32 DEVKIT V1 (30-PIN DUAL-ROW)
    // ==========================================
    const isPowered = Boolean(isSimulating || simState?.isPowered);
    const isD2Lit = Boolean(isPowered && simState?.d2High);
    const isTxRxActive = Boolean(isPowered && (simState?.txrxActive || simState?.serialActive));

    return (
        <div
            className={`mcu-board-container esp32-board ${isSelected ? "selected" : ""}`}
            style={{
                transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                transformOrigin: "0 0"
            }}
            onMouseDown={(e) => {
                if (isWireMode) return;
                onSelect && onSelect(id, e);
                onMouseDown && onMouseDown(e, id);
            }}
        >
            {/* Tinkercad USB Type-C Plug Module inserting from Bottom */}
            <div className={`tinkercad-usb-cable esp32-typec-cable ${isPowered ? "connected" : "unplugged"}`}>
                <div className="typec-plug-strain-relief"></div>
                <div className="typec-plug-metal-shell"></div>
            </div>

            {/* Matte Dark PCB Surface with Gold Traces */}
            <div className="esp32-pcb-surface">
                {/* ESP-WROOM-32 Metal RF Shielding Can with Meandered Antenna */}
                <div className="esp32-metal-can">
                    <div className="pcb-antenna-trace"></div>
                    <div className="metal-can-plate">
                        <span className="can-brand">ESPRESSIF</span>
                        <span className="can-model">ESP-WROOM-32</span>
                        <span className="can-fcc">FCC ID: 2AC7Z-ESPWROOM32</span>
                        <div className="esp32-x-badge">TWINLAB X</div>
                    </div>
                </div>

                {/* CP2102 USB-to-UART Bridge IC */}
                <div className="esp32-uart-ic">
                    <span className="uart-label">CP2102</span>
                </div>

                {/* Modern USB Type-C Receptacle Hub at bottom */}
                <div className="esp32-typec-hub" title="USB Type-C Connector">
                    <div className="typec-slot-inner">
                        <div className="typec-center-tongue"></div>
                    </div>
                </div>

                {/* Tactile Push Buttons: EN and BOOT */}
                <div className="esp32-button-left" title="EN (Reset)">
                    <div className="esp-btn-cap"></div>
                    <span className="esp-btn-label">EN</span>
                </div>
                <div className="esp32-button-right" title="BOOT (GPIO 0)">
                    <div className="esp-btn-cap"></div>
                    <span className="esp-btn-label">BOOT</span>
                </div>

                {/* Onboard LEDs: Red PWR and Blue D2 */}
                <div className="esp32-leds">
                    <div className="esp-led-item">
                        <span className={`micro-smd-led led-pwr ${isPowered ? "lit" : ""}`}></span>
                        <span className="smd-label">PWR</span>
                    </div>
                    <div className="esp-led-item">
                        <span className={`micro-smd-led led-d2 ${isD2Lit ? "lit" : ""}`}></span>
                        <span className="smd-label">D2</span>
                    </div>
                </div>
            </div>

            {/* Dual 15-pin Headers with Permanent Silkscreen Labels positioned on the outer board margin (never covering the middle chip) */}
            <div className="mcu-pin-sockets-layer">
                {ESP32_PINS.leftCol.map((p) => renderPinSocket(p, "espL", "espLeft"))}
                {ESP32_PINS.rightCol.map((p) => renderPinSocket(p, "espR", "espRight"))}
            </div>
        </div>
    );
}

export default McuBoard;
