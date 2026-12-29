import "./TopFloatingBar.css";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "../../../context/ThemeContext";
import { soundManager } from "../../../utils/audioManager";
import authService from "../../../services/authService";
import { PinoutInspectorModal } from "../../common/PinoutInspectorModal";

const COMPONENT_META = {
    "resistor": { label: "Resistor", icon: "ri-pulse-line" },
    "led": { label: "LED", icon: "ri-lightbulb-line" },
    "battery-9v": { label: "9V Battery", icon: "ri-battery-charge-line" },
    "battery-aa": { label: "AA Battery Pack", icon: "ri-battery-2-charge-line" },
    "battery-aaa": { label: "AAA Battery Pack", icon: "ri-battery-charge-line" },
    "battery-coin": { label: "Coin Cell (3V)", icon: "ri-copper-coin-line" },
    "capacitor-ceramic": { label: "Capacitor", icon: "ri-contrast-2-line" },
    "capacitor-electrolytic": { label: "Electrolytic Cap", icon: "ri-contrast-2-fill" },
    "potentiometer": { label: "Potentiometer", icon: "ri-equalizer-line" },
    "buzzer": { label: "Piezo Buzzer", icon: "ri-volume-up-line" },
    "button": { label: "Pushbutton", icon: "ri-radio-button-line" },
    "pushbutton": { label: "Pushbutton", icon: "ri-radio-button-line" },
    "switch-spdt": { label: "Slide Switch", icon: "ri-toggle-line" },
    "slide-switch": { label: "Slide Switch", icon: "ri-toggle-line" },
    "switch-spst": { label: "Toggle Switch", icon: "ri-toggle-line" },
    "lcd": { label: "Character LCD", icon: "ri-tv-line" },
    "lcd-1602": { label: "16x2 Character LCD", icon: "ri-tv-line" },
    "lcd-2004": { label: "20x4 Character LCD", icon: "ri-tv-line" },
    "oled-ssd1306": { label: "0.96\" OLED Display (SSD1306)", icon: "ri-smartphone-line" },
    "motor-dc": { label: "130 DC Motor", icon: "ri-refresh-line" },
    "motor-geared": { label: "TT Geared DC Motor (Yellow BO)", icon: "ri-steering-2-line" },
    "motor-bldc": { label: "Brushless Drone Motor (2300KV)", icon: "ri-flight-takeoff-line" },
    "esc-30a": { label: "30A BLDC ESC", icon: "ri-speed-up-line" },
    "motor-stepper": { label: "NEMA 17 Stepper Motor", icon: "ri-compass-3-line" },
    "driver-a4988": { label: "A4988 Stepper Driver", icon: "ri-cpu-line" },
    "battery-lipo": { label: "3S 11.1V LiPo Battery", icon: "ri-battery-2-charge-line" },
    "sensor-mpu6050": { label: "MPU-6050 6-Axis IMU", icon: "ri-compass-line" },
    "sensor-soil": { label: "Soil Moisture Sensor", icon: "ri-drop-line" },
    "sensor-soil-moisture": { label: "Soil Moisture Sensor", icon: "ri-drop-line" },
    "diode": { label: "1N4007 Diode", icon: "ri-arrow-right-s-line" },
    "diode-1n4007": { label: "1N4007 Rectifier Diode", icon: "ri-arrow-right-circle-line" },
    "diode-1n4148": { label: "1N4148 Signal Diode", icon: "ri-arrow-right-circle-line" },
    "ic-555": { label: "NE555 Timer IC", icon: "ri-timer-flash-line" },
    "ic-lm358": { label: "LM358 Dual Op-Amp", icon: "ri-pulse-line" },
    "dc-supply": { label: "Bench Power Supply", icon: "ri-battery-charge-line" },
    "function-generator": { label: "Function Generator", icon: "ri-pulse-line" },
    "oscilloscope-bench": { label: "Oscilloscope", icon: "ri-line-chart-line" },
    "sensor-dht22": { label: "DHT22 Temp/Hum", icon: "ri-temp-hot-line" },
    "sensor-mq2": { label: "MQ-2 Gas Sensor", icon: "ri-fire-line" },
    "sensor-flame": { label: "KY-026 Flame Sensor", icon: "ri-fire-fill" },
    "sensor-ir-line": { label: "TCRT5000 IR Line Sensor", icon: "ri-route-line" },
    "rotary-encoder": { label: "KY-040 Encoder", icon: "ri-refresh-line" },
    "rfid-rc522": { label: "RC522 RFID Reader", icon: "ri-bank-card-line" },
    "gps-neo6m": { label: "NEO-6M GPS", icon: "ri-map-pin-line" },
    "relay": { label: "5V Relay Module", icon: "ri-toggle-fill" },
    "servo-sg90": { label: "Micro Servo SG90", icon: "ri-settings-4-line" },
    "transistor": { label: "NPN Transistor (2N2222)", icon: "ri-git-commit-line" },
    "transistor-npn": { label: "NPN Transistor (2N2222)", icon: "ri-git-commit-line" },
    "transistor-pnp": { label: "PNP Transistor (2N3906)", icon: "ri-git-commit-line" },
    "mosfet-n": { label: "N-MOSFET (IRF540N)", icon: "ri-flashlight-line" },
    "sensor-ultrasonic": { label: "Ultrasonic (HC-SR04)", icon: "ri-radar-line" },
    "sensor-pir": { label: "PIR Motion Sensor", icon: "ri-user-voice-line" },
    "sensor-temp": { label: "TMP36 Temp Sensor", icon: "ri-temp-hot-line" },
    "sensor-tmp36": { label: "TMP36 Temp Sensor", icon: "ri-temp-hot-line" },
    "photoresistor": { label: "Photoresistor (LDR)", icon: "ri-sun-line" },
    "ic-74hc08": { label: "74HC08 Quad AND", icon: "ri-mind-map" },
    "ic-74hc00": { label: "74HC00 Quad NAND", icon: "ri-mind-map" },
    "ic-74hc32": { label: "74HC32 Quad OR", icon: "ri-mind-map" },
    "ic-74hc04": { label: "74HC04 Hex Inverter", icon: "ri-mind-map" },
    "ic-74hc02": { label: "74HC02 Quad NOR", icon: "ri-mind-map" },
    "ic-74hc86": { label: "74HC86 Quad XOR", icon: "ri-mind-map" },
    "ic-74hc132": { label: "74HC132 NAND Schmitt", icon: "ri-mind-map" },
    "ic-l293d": { label: "L293D Motor Driver", icon: "ri-cpu-line" },
    "module-l298n": { label: "L298N Motor Driver", icon: "ri-cpu-line" },
    "shield-l293d": { label: "L293D Motor Shield", icon: "ri-dashboard-3-line" },
    "multimeter": { label: "Multimeter", icon: "ri-dashboard-3-line" },
    "breadboard": { label: "Breadboard (Half)", icon: "ri-layout-grid-line" },
    "breadboard-half": { label: "Breadboard (Half)", icon: "ri-layout-grid-line" },
    "breadboard-full": { label: "Breadboard (Full)", icon: "ri-layout-grid-fill" },
    "breadboard-mini": { label: "Breadboard (Mini)", icon: "ri-grid-line" },
    "arduino-uno": { label: "Arduino Uno", icon: "ri-cpu-line" },
    "arduino-mega": { label: "Arduino Mega", icon: "ri-cpu-line" },
    "arduino-nano": { label: "Arduino Nano", icon: "ri-cpu-line" },
    "esp32": { label: "ESP32", icon: "ri-cpu-line" },
    "esp32-devkit": { label: "ESP32", icon: "ri-cpu-line" },
    "esp32-s3": { label: "ESP32", icon: "ri-cpu-line" },
    "rpi-pico": { label: "Raspberry Pi Pico (RP2040)", icon: "ri-cpu-line" },
    "raspberry-pi": { label: "Raspberry Pi Pico (RP2040)", icon: "ri-cpu-line" },
    "esp8266-nodemcu": { label: "ESP8266 NodeMCU V3", icon: "ri-wifi-line" },
    "stm32-nucleo": { label: "STM32 Nucleo-64", icon: "ri-microchip-line" },
    "stm32-blue-pill": { label: "STM32 Blue Pill", icon: "ri-microchip-line" },
    "stm32-bluepill": { label: "STM32 Blue Pill", icon: "ri-microchip-line" },
    "stm32-black-pill": { label: "STM32 Black Pill", icon: "ri-microchip-line" },
    "nxp-lpc1768": { label: "NXP LPC1768 (mbed)", icon: "ri-cpu-line" },
    "ti-tiva-c": { label: "TI Tiva C LaunchPad", icon: "ri-microchip-line" },
    "ti-msp430": { label: "TI MSP430 LaunchPad", icon: "ri-cpu-line" },
    "pic18f4550": { label: "PIC18F4550 (PDIP-40)", icon: "ri-cpu-line" },
    "nordic-nrf52840": { label: "Nordic nRF52840 (BLE)", icon: "ri-bluetooth-line" },
    "attiny85": { label: "ATtiny85 (DIP-8)", icon: "ri-cpu-fill" },
    "teensy-41": { label: "Teensy 4.1 (600MHz)", icon: "ri-speed-up-line" },
    "solar-panel": { label: "Solar Panel (6V)", icon: "ri-sun-fill" },
    "light-bulb": { label: "Light Bulb", icon: "ri-lightbulb-flash-line" },
    "neopixel-ring": { label: "NeoPixel Ring (12)", icon: "ri-donut-chart-line" },
    "seven-seg-4digit": { label: "4-Digit 7-Seg", icon: "ri-numbers-line" },
    "ir-remote": { label: "IR Remote (NEC)", icon: "ri-remote-control-line" },
    "keypad-4x4": { label: "Keypad 4x4", icon: "ri-grid-line" },
    "sensor-force": { label: "Force Sensor (FSR)", icon: "ri-hand-coin-line" },
    "sensor-flex": { label: "Flex Sensor", icon: "ri-contract-left-right-line" },
    "led-rgb": { label: "RGB LED", icon: "ri-lightbulb-line" },
    "relay-spdt": { label: "Relay SPDT (5V)", icon: "ri-toggle-fill" },
    "dip-switch-6": { label: "DIP Switch (6-Pos)", icon: "ri-equalizer-line" },
    "motor-vibration": { label: "Vibration Motor", icon: "ri-pulse-line" },
    "inductor": { label: "Inductor (1mH)", icon: "ri-loop-right-line" },
    "camera-fpv": { label: "FPV / ESP32-CAM", icon: "ri-camera-lens-line" },
    "module-microsd": { label: "MicroSD Logger", icon: "ri-sd-card-line" },
    "led-matrix-max7219": { label: "MAX7219 8x8 Matrix", icon: "ri-grid-fill" },
    "led-red": { label: "Red LED (5mm)", icon: "ri-lightbulb-line" },
    "led-green": { label: "Green LED (5mm)", icon: "ri-lightbulb-line" },
    "push-button": { label: "Pushbutton", icon: "ri-radio-button-line" },
    "oled-spi": { label: "0.96\" SPI OLED (SSD1306)", icon: "ri-smartphone-line" },
    "neopixel-strip": { label: "NeoPixel Strip (8-LED)", icon: "ri-rainbow-line" },
    "module-lora": { label: "SX1278 LoRa Radio", icon: "ri-wireless-charging-line" },
    "module-nrf24": { label: "nRF24L01+ 2.4GHz RF", icon: "ri-base-station-line" },
    "module-can": { label: "MCP2515 CAN Bus", icon: "ri-route-line" },
    "module-bluetooth": { label: "HC-05 Bluetooth", icon: "ri-bluetooth-line" },
};

const WIRE_COLORS = [
    { key: "1", name: "Green", color: "#10b981" },
    { key: "2", name: "Red", color: "#ef4444" },
    { key: "3", name: "Black", color: "#1e293b" },
    { key: "4", name: "Blue", color: "#3b82f6" },
    { key: "5", name: "Yellow", color: "#eab308" },
    { key: "6", name: "Orange", color: "#f97316" },
    { key: "7", name: "White", color: "#f8fafc" },
    { key: "8", name: "Purple", color: "#8b5cf6" },
    { key: "9", name: "Brown", color: "#78350f" }
];

const BREADBOARD_COLORS = [
    { name: "Studio White", color: "#f8fafc", border: "#cbd5e1" },
    { name: "Ivory Cream", color: "#fefce8", border: "#fef08a" },
    { name: "Bone Gray", color: "#f1f5f9", border: "#cbd5e1" },
    { name: "Arctic Frost", color: "#f0fdfa", border: "#99f6e4" },
    { name: "Quartz White", color: "#faf5ff", border: "#e9d5ff" },
    { name: "Alabaster", color: "#fffbf5", border: "#fed7aa" },
];

const RESISTOR_PRESETS = ["100", "220", "330", "470", "1k", "2.2k", "4.7k", "10k", "100k", "1M"];
const CAPACITOR_PRESETS = ["10pF", "100pF", "1nF", "10nF", "100nF", "1µF", "10µF", "100µF"];
const VOLTAGE_PRESETS = ["1V", "1.5V", "3.3V", "5V", "9V", "12V"];

// Helper to parse resistor string to numeric Ohms (e.g., "100" -> 100, "100k" -> 100000, "1M" -> 1000000)
const parseResistanceValue = (val) => {
    if (typeof val === "number") return val;
    if (!val) return 220;
    const str = String(val).trim().replace(/[Ω\s]/g, "");
    if (str.endsWith("M")) return parseFloat(str) * 1000000;
    if (str.endsWith("k")) return parseFloat(str) * 1000;
    return parseFloat(str) || 220;
};

function StudioValueUnitControl({
    label = "Value",
    numericValue = "",
    unit = "",
    units = [],
    presets = [],
    onNumericChange,
    onUnitChange,
    onPresetSelect,
    subtext = ""
}) {
    const [localVal, setLocalVal] = useState(String(numericValue));
    const [isPresetsOpen, setIsPresetsOpen] = useState(false);
    const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });
    const wrapRef = useRef(null);
    const btnRef = useRef(null);
    const popoverRef = useRef(null);

    useEffect(() => {
        setLocalVal(String(numericValue));
    }, [numericValue]);

    useEffect(() => {
        if (!isPresetsOpen) return;
        if (btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect();
            setPopoverPos({
                top: rect.bottom + 6,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - 230))
            });
        }
        const onDocDown = (e) => {
            if (
                wrapRef.current && !wrapRef.current.contains(e.target) &&
                (!popoverRef.current || !popoverRef.current.contains(e.target))
            ) {
                setIsPresetsOpen(false);
            }
        };
        document.addEventListener("mousedown", onDocDown);
        return () => document.removeEventListener("mousedown", onDocDown);
    }, [isPresetsOpen]);

    const currentCompact = `${numericValue}${unit}`;

    return (
        <div className="premium-param-bar" ref={wrapRef}>
            <span className="premium-param-label">{label}</span>

            <div className="premium-param-controls">
                {/* Unified Numeric Input + Segmented Unit Pill */}
                <div className="premium-input-group">
                    <input
                        type="number"
                        step="any"
                        className="premium-number-input"
                        value={localVal}
                        onChange={(e) => {
                            const val = e.target.value;
                            setLocalVal(val);
                            onNumericChange(val);
                        }}
                        onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") e.target.blur();
                        }}
                        placeholder="Val"
                        title="Type custom numerical value"
                    />

                    {units && units.length > 0 && (
                        <div className="premium-unit-segmented" role="group" aria-label={`${label} unit`}>
                            {units.map((u) => (
                                <button
                                    key={u}
                                    type="button"
                                    className={`premium-unit-btn ${unit === u ? "active" : ""}`}
                                    onClick={() => onUnitChange(u)}
                                >
                                    {u}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Custom Presets Popover */}
                {presets && presets.length > 0 && (
                    <div className="premium-presets-wrap">
                        <button
                            ref={btnRef}
                            type="button"
                            className={`premium-presets-btn ${isPresetsOpen ? "open" : ""}`}
                            onClick={() => setIsPresetsOpen((p) => !p)}
                            title="Quick standard presets"
                        >
                            <span>Presets</span>
                            <i className={`ri-arrow-${isPresetsOpen ? "up" : "down"}-s-line`}></i>
                        </button>

                        {isPresetsOpen && createPortal(
                            <div
                                ref={popoverRef}
                                className="premium-presets-popover"
                                style={{
                                    position: "fixed",
                                    top: popoverPos.top,
                                    left: popoverPos.left,
                                    zIndex: 9999
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                            >
                                <div className="premium-presets-grid">
                                    {presets.map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            className={`premium-preset-chip ${currentCompact === p ? "active" : ""}`}
                                            onClick={() => {
                                                onPresetSelect(p);
                                                setIsPresetsOpen(false);
                                            }}
                                        >
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            </div>,
                            document.body
                        )}
                    </div>
                )}

                {subtext && <span className="premium-spec-chip">{subtext}</span>}
            </div>
        </div>
    );
}

function ResistorValueControl({ component, onUpdate }) {
    const rawR = component.resistance != null ? Number(component.resistance) : 220;
    let initialUnit = "Ω";
    let initialNum = rawR;
    if (rawR >= 1e6) {
        initialUnit = "MΩ";
        initialNum = +(rawR / 1e6).toFixed(3);
    } else if (rawR >= 1e3) {
        initialUnit = "kΩ";
        initialNum = +(rawR / 1e3).toFixed(3);
    }

    const [unit, setUnit] = useState(initialUnit);

    useEffect(() => {
        if (rawR >= 1e6) setUnit("MΩ");
        else if (rawR >= 1e3) setUnit("kΩ");
        else setUnit("Ω");
    }, [rawR]);

    const displayNum = unit === "MΩ" ? +(rawR / 1e6).toFixed(3) : unit === "kΩ" ? +(rawR / 1e3).toFixed(3) : rawR;

    return (
        <StudioValueUnitControl
            label="Resistance"
            numericValue={displayNum}
            unit={unit}
            units={["Ω", "kΩ", "MΩ"]}
            presets={["10Ω", "47Ω", "100Ω", "220Ω", "330Ω", "470Ω", "1kΩ", "2.2kΩ", "4.7kΩ", "10kΩ", "47kΩ", "100kΩ", "470kΩ", "1MΩ"]}
            onNumericChange={(typedStr) => {
                const n = parseFloat(typedStr);
                if (!isNaN(n) && n > 0) {
                    const mult = unit === "MΩ" ? 1e6 : unit === "kΩ" ? 1e3 : 1;
                    const ohms = Math.round(n * mult * 100) / 100;
                    onUpdate && onUpdate(component.id, {
                        resistance: ohms,
                        name: `Resistor (${n}${unit})`
                    });
                }
            }}
            onUnitChange={(newUnit) => {
                setUnit(newUnit);
                const mult = newUnit === "MΩ" ? 1e6 : newUnit === "kΩ" ? 1e3 : 1;
                const ohms = Math.round(displayNum * mult * 100) / 100;
                onUpdate && onUpdate(component.id, {
                    resistance: ohms,
                    name: `Resistor (${displayNum}${newUnit})`
                });
            }}
            onPresetSelect={(presetStr) => {
                const ohms = parseResistanceValue(presetStr);
                if (presetStr.includes("M")) setUnit("MΩ");
                else if (presetStr.includes("k")) setUnit("kΩ");
                else setUnit("Ω");

                onUpdate && onUpdate(component.id, {
                    resistance: ohms,
                    name: `Resistor (${presetStr})`
                });
            }}
            subtext="1/4W Metal Film"
        />
    );
}

function CapacitorValueControl({ component, onUpdate }) {
    const capStr = component.capacitance || "100nF";
    const match = capStr.match(/^([\d.]+)\s*([a-zA-ZµμF]+)$/);
    const initialNum = match ? match[1] : "100";
    const initialUnit = match ? match[2] : "nF";

    const [unit, setUnit] = useState(initialUnit);

    useEffect(() => {
        const m = (component.capacitance || "100nF").match(/^([\d.]+)\s*([a-zA-ZµμF]+)$/);
        if (m) setUnit(m[2]);
    }, [component.capacitance]);

    return (
        <StudioValueUnitControl
            label="Capacitance"
            numericValue={initialNum}
            unit={unit}
            units={["pF", "nF", "µF", "mF"]}
            presets={["10pF", "47pF", "100pF", "1nF", "10nF", "47nF", "100nF", "1µF", "10µF", "47µF", "100µF", "470µF"]}
            onNumericChange={(typedStr) => {
                const n = parseFloat(typedStr);
                if (!isNaN(n) && n > 0) {
                    const fullCap = `${n}${unit}`;
                    onUpdate && onUpdate(component.id, {
                        capacitance: fullCap,
                        name: `Ceramic Cap (${fullCap})`
                    });
                }
            }}
            onUnitChange={(newUnit) => {
                setUnit(newUnit);
                const fullCap = `${initialNum}${newUnit}`;
                onUpdate && onUpdate(component.id, {
                    capacitance: fullCap,
                    name: `Ceramic Cap (${fullCap})`
                });
            }}
            onPresetSelect={(presetStr) => {
                const m = presetStr.match(/^([\d.]+)\s*([a-zA-ZµμF]+)$/);
                if (m) setUnit(m[2]);
                onUpdate && onUpdate(component.id, {
                    capacitance: presetStr,
                    name: `Ceramic Cap (${presetStr})`
                });
            }}
            subtext="50V Ceramic Disk"
        />
    );
}

function ElectrolyticCapValueControl({ component, onUpdate }) {
    const capStr = component.capacitance || "10µF";
    const voltageRating = component.voltageRating || 50;

    const CAP_PRESETS = ["1µF", "4.7µF", "10µF", "22µF", "47µF", "100µF", "220µF", "470µF", "1000µF"];
    const VOLT_RATINGS = [16, 25, 35, 50, 63, 100];

    return (
        <div className="inspector-elec-cap-controls">
            <div className="inspector-label-inline">
                <i className="ri-contrast-2-fill"></i>
                <span>Capacitance</span>
            </div>

            <div className="compact-pill-selector-row">
                {CAP_PRESETS.map((val) => (
                    <button
                        key={val}
                        type="button"
                        className={`compact-pill-btn font-mono ${capStr === val ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { 
                            capacitance: val,
                            name: `Electrolytic Cap (${val})`
                        })}
                    >
                        {val}
                    </button>
                ))}
            </div>

            <div className="inspector-separator" />

            <div className="inspector-label-inline">
                <i className="ri-shield-check-line"></i>
                <span>Max Voltage</span>
            </div>

            <div className="compact-pill-selector-row">
                {VOLT_RATINGS.map((volt) => (
                    <button
                        key={volt}
                        type="button"
                        className={`compact-pill-btn font-mono ${voltageRating === volt ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { voltageRating: volt })}
                    >
                        {volt}V
                    </button>
                ))}
            </div>

            <span className="specs-subtext font-mono">
                ±Polarized
            </span>
        </div>
    );
}

function TransistorValueControl({ component, onUpdate }) {
    const isMosfet = component.type === "mosfet-n" || component.type === "mosfet-p" || component.type?.includes("mosfet");
    const isPnp = component.type === "transistor-pnp";

    const currentModel = component.model || (isMosfet ? "IRF540N" : isPnp ? "2N3906" : "2N2222");

    const BJT_MODELS = isPnp 
        ? [
            { name: "2N3906", hfe: 200, vce: "40V", ic: "200mA" },
            { name: "BC557", hfe: 250, vce: "45V", ic: "100mA" },
            { name: "BD140", hfe: 100, vce: "80V", ic: "1.5A" }
          ]
        : [
            { name: "2N2222", hfe: 150, vce: "40V", ic: "800mA" },
            { name: "2N3904", hfe: 200, vce: "40V", ic: "200mA" },
            { name: "BC547", hfe: 300, vce: "45V", ic: "100mA" },
            { name: "BD139", hfe: 100, vce: "80V", ic: "1.5A" }
          ];

    const MOSFET_MODELS = [
        { name: "IRF540N", type: "N-Ch Power", vds: "100V", id: "33A", rdson: "44mΩ" },
        { name: "IRLZ44N", type: "Logic N-Ch", vds: "55V", id: "47A", rdson: "22mΩ" },
        { name: "2N7000", type: "Small N-Ch", vds: "60V", id: "200mA", rdson: "5Ω" },
        { name: "FQP30N06L", type: "Logic N-Ch", vds: "60V", id: "32A", rdson: "35mΩ" }
    ];

    const activeList = isMosfet ? MOSFET_MODELS : BJT_MODELS;

    return (
        <div className="inspector-transistor-controls">
            <div className="inspector-label-inline">
                <i className={isMosfet ? "ri-flashlight-line" : "ri-git-commit-line"}></i>
                <span>{isMosfet ? "MOSFET Model" : "BJT Part Number"}</span>
            </div>

            <div className="compact-pill-selector-row">
                {activeList.map((m) => (
                    <button
                        key={m.name}
                        type="button"
                        className={`compact-pill-btn font-mono ${currentModel === m.name ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { 
                            model: m.name,
                            name: m.name,
                            designator: component.designator || m.name
                        })}
                    >
                        {m.name}
                    </button>
                ))}
            </div>

            <div className="inspector-separator" />

            <div className="transistor-pinout-strip font-mono">
                {isMosfet ? (
                    <span className="pinout-tag mosfet-tag">
                        <strong>TO-220 Pinout:</strong> 1: Gate (G) • 2: Drain (D) • 3: Source (S)
                    </span>
                ) : (
                    <span className="pinout-tag bjt-tag">
                        <strong>TO-92 Pinout:</strong> 1: Emitter (E) • 2: Base (B) • 3: Collector (C)
                    </span>
                )}
            </div>
        </div>
    );
}

function BatteryValueControl({ component, onUpdate }) {
    const rawV = component.voltage != null ? parseFloat(component.voltage) : 9;
    const [unit, setUnit] = useState("V");

    const displayNum = unit === "mV" ? +(rawV * 1000).toFixed(0) : rawV;

    return (
        <StudioValueUnitControl
            label="Voltage"
            numericValue={displayNum}
            unit={unit}
            units={["V", "mV"]}
            presets={["1.5V", "3V", "3.3V", "5V", "9V", "12V", "24V"]}
            onNumericChange={(typedStr) => {
                const n = parseFloat(typedStr);
                if (!isNaN(n) && n >= 0) {
                    const volts = unit === "mV" ? n / 1000 : n;
                    onUpdate && onUpdate(component.id, {
                        voltage: volts,
                        name: `Battery (${n}${unit})`
                    });
                }
            }}
            onUnitChange={(newUnit) => {
                setUnit(newUnit);
                const volts = newUnit === "mV" ? displayNum / 1000 : displayNum;
                onUpdate && onUpdate(component.id, {
                    voltage: volts,
                    name: `Battery (${volts}V)`
                });
            }}
            onPresetSelect={(presetStr) => {
                const volts = parseFloat(presetStr);
                setUnit("V");
                onUpdate && onUpdate(component.id, {
                    voltage: volts,
                    name: `Battery (${presetStr})`
                });
            }}
            subtext="DC Supply"
        />
    );
}

function AaBatteryValueControl({ component, onUpdate }) {
    const isAAA = component.type === "battery-aaa";
    const cellCount = component.cells || (component.voltage === 1.5 ? 1 : component.voltage === 6 ? 4 : component.voltage === 4.5 ? 3 : 2);
    const userHasSwitch = Boolean(component.hasSwitch);
    const isSwitchOn = userHasSwitch ? (component.switchState !== false && component.isOn !== false) : true;
    const caseColor = component.color || "#18181b";
    const totalVolts = (cellCount * 1.5).toFixed(1);

    return (
        <div className="inspector-aa-controls-premium" style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
            {/* Row 1: Cell Count Picker + Voltage Pill Badge */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div className="inspector-field-group" style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                        <span className="studio-control-label" style={{ fontWeight: 700, letterSpacing: "0.05em" }}>BATTERY CELLS & VOLTAGE</span>
                        <span className="specs-subtext" style={{ fontSize: "11px", fontWeight: 800, color: "var(--project-accent, #FF8A00)", background: "rgba(255, 138, 0, 0.12)", padding: "2px 8px", borderRadius: "999px", border: "1px solid rgba(255, 138, 0, 0.25)" }}>
                            ⚡ {totalVolts}V DC Nominal
                        </span>
                    </div>
                    <div className="cells-segmented-picker" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, width: "100%" }}>
                        {[1, 2, 3, 4].map((count) => {
                            const v = (count * 1.5).toFixed(1);
                            return (
                                <button
                                    key={count}
                                    type="button"
                                    className={`cell-seg-btn ${cellCount === count ? "active" : ""}`}
                                    onClick={() => {
                                        const volts = count * 1.5;
                                        onUpdate && onUpdate(component.id, {
                                            cells: count,
                                            voltage: volts,
                                            name: `${count}× ${isAAA ? "AAA" : "AA"} Pack (${volts}V)`
                                        });
                                    }}
                                    style={{ padding: "6px 8px", textAlign: "center" }}
                                >
                                    <div style={{ fontWeight: 800, fontSize: "12px" }}>{count} {count === 1 ? "Cell" : "Cells"}</div>
                                    <div style={{ fontSize: "10px", opacity: 0.85 }}>{v}V</div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Row 2: Symmetric Enclosure & Switch Options */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "center", background: "rgba(15, 23, 42, 0.4)", padding: "8px 12px", borderRadius: "8px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
                {/* Left: Case Enclosure Finish */}
                <div className="inspector-field-group">
                    <span className="studio-control-label" style={{ fontSize: "10px", marginBottom: 4, display: "block" }}>ENCLOSURE FINISH</span>
                    <div className="wire-color-swatches compact-swatches" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {[
                            { name: "Matte Black", color: "#18181b" },
                            { name: "Duracell Gold", color: "#b45309" },
                            { name: "Industrial Slate", color: "#334155" },
                            { name: "Energy Cyan", color: "#0284c7" },
                            { name: "Safety Orange", color: "#ea580c" }
                        ].map((c) => (
                            <button
                                key={c.name}
                                type="button"
                                className={`color-swatch-btn ${caseColor === c.color ? "active" : ""}`}
                                style={{ "--swatch-color": c.color, width: 20, height: 20 }}
                                onClick={() => onUpdate && onUpdate(component.id, { color: c.color })}
                                title={c.name}
                            />
                        ))}
                    </div>
                </div>

                {/* Right: Integrated Switch Control */}
                <div className="inspector-field-group" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span className="studio-control-label" style={{ fontSize: "10px", display: "block" }}>POWER SWITCH</span>
                    <div style={{ display: "flex", gap: 6 }}>
                        <button
                            type="button"
                            className={`battery-switch-toggle-btn ${userHasSwitch ? "is-on" : "is-off"}`}
                            onClick={() => {
                                onUpdate && onUpdate(component.id, { hasSwitch: !userHasSwitch });
                            }}
                            title={userHasSwitch ? "Switch Installed on Holder" : "Direct Wire Output (No Switch)"}
                            style={{ flex: 1, padding: "4px 8px", fontSize: "11px" }}
                        >
                            <span>{userHasSwitch ? "🔘 Switch ON" : "⚪ Direct Wire"}</span>
                        </button>
                        {userHasSwitch && (
                            <button
                                type="button"
                                className={`battery-switch-toggle-btn ${isSwitchOn ? "is-on" : "is-off"}`}
                                onClick={() => {
                                    const nextState = !isSwitchOn;
                                    onUpdate && onUpdate(component.id, {
                                        switchState: nextState,
                                        isOn: nextState
                                    });
                                }}
                                style={{ flex: 1, padding: "4px 8px", fontSize: "11px" }}
                            >
                                <span className="switch-status-dot"></span>
                                <span>{isSwitchOn ? "PWR ON" : "PWR OFF"}</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function LcdValueControl({ component, onUpdate }) {
    const is4Pin = component.is4Pin != null ? Boolean(component.is4Pin) : (component.interfaceType === "16pin" ? false : true);
    const contrast = component.contrast != null ? component.contrast : 85;
    const backlightOn = component.backlightOn !== false;
    const backlightColor = component.backlightColor || "#0284c7";

    const LCD_BACKLIGHTS = [
        { name: "Classic Blue", color: "#0284c7", textColor: "#ffffff" },
        { name: "Retro Green", color: "#059669", textColor: "#022c22" },
        { name: "Amber Gold", color: "#d97706", textColor: "#451a03" },
        { name: "Ice Cyan", color: "#06b6d4", textColor: "#083344" },
        { name: "Ruby Red", color: "#e11d48", textColor: "#ffffff" },
        { name: "Monochrome Dark", color: "#18181b", textColor: "#f8fafc" }
    ];

    return (
        <div className="inspector-lcd-controls" style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* Display Interface / Pin Configuration Toggle: 4 Pin vs 16 Pin */}
            <div className="inspector-field-group">
                <span className="studio-control-label">Pins</span>
                <div className="cells-segmented-picker">
                    <button
                        type="button"
                        className={`cell-seg-btn ${is4Pin ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { 
                            is4Pin: true, 
                            interfaceType: "4pin", 
                            pinCount: 4, 
                            name: "16x2 Character LCD (4 Pin)" 
                        })}
                    >
                        4 Pin
                    </button>
                    <button
                        type="button"
                        className={`cell-seg-btn ${!is4Pin ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { 
                            is4Pin: false, 
                            interfaceType: "16pin", 
                            pinCount: 16, 
                            name: "16x2 Character LCD (16 Pin)" 
                        })}
                    >
                        16 Pin
                    </button>
                </div>
            </div>

            {/* Contrast Slider */}
            <div className="inspector-field-group">
                <span className="studio-control-label">Contrast: {contrast}%</span>
                <div className="slider-with-val" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={contrast}
                        className="studio-range-slider"
                        style={{ width: 68 }}
                        onChange={(e) => onUpdate && onUpdate(component.id, { contrast: Number(e.target.value) })}
                        title="V0 Contrast Trimmer"
                    />
                </div>
            </div>

            {/* Backlight Toggle */}
            <div className="inspector-field-group">
                <span className="studio-control-label">Backlight</span>
                <button
                    type="button"
                    className={`cell-seg-btn ${backlightOn ? "active" : ""}`}
                    style={{ padding: "3px 8px", fontSize: 11 }}
                    onClick={() => onUpdate && onUpdate(component.id, { backlightOn: !backlightOn })}
                >
                    <i className={backlightOn ? "ri-lightbulb-fill" : "ri-lightbulb-line"} style={{ color: backlightOn ? backlightColor : "inherit", marginRight: 3 }}></i>
                    {backlightOn ? "ON" : "OFF"}
                </button>
            </div>

            {/* Backlight Theme Swatches */}
            <div className="inspector-field-group">
                <span className="studio-control-label">Color</span>
                <div className="wire-color-swatches compact-swatches">
                    {LCD_BACKLIGHTS.map((bl) => (
                        <button
                            key={bl.name}
                            type="button"
                            className={`color-swatch-btn ${backlightColor === bl.color ? "active" : ""}`}
                            style={{ "--swatch-color": bl.color }}
                            onClick={() => onUpdate && onUpdate(component.id, { backlightColor: bl.color, lcdTextColor: bl.textColor })}
                            title={bl.name}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

function SoilValueControl({ component, onUpdate }) {
    const moisture = component.moisture != null ? component.moisture : 45;
    return (
        <div className="inspector-soil-controls" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="inspector-field-group">
                <span className="studio-control-label" style={{ fontWeight: 700 }}>SOIL MOISTURE CONTENT</span>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={moisture}
                        onChange={(e) => onUpdate && onUpdate(component.id, { moisture: Number(e.target.value) })}
                        className="studio-range-slider"
                        style={{ width: 120 }}
                    />
                    <span style={{ fontSize: "12px", fontWeight: 800, color: "#38bdf8", fontFamily: "monospace", minWidth: 40 }}>
                        {moisture}%
                    </span>
                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>
                        ({((moisture / 100) * 5.0).toFixed(2)}V Out)
                    </span>
                </div>
            </div>
            <div className="cells-segmented-picker">
                {[
                    { label: "Dry Soil", val: 15 },
                    { label: "Moist Soil", val: 55 },
                    { label: "Water", val: 95 }
                ].map(p => (
                    <button
                        key={p.label}
                        type="button"
                        className={`cell-seg-btn ${Math.abs(moisture - p.val) < 15 ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { moisture: p.val })}
                    >
                        {p.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

function UltrasonicValueControl({ component, onUpdate }) {
    const range = component.rangeCm || component.maxRangeCm || (component.distanceCm && component.distanceCm >= 10 ? component.distanceCm : 200);
    const pct = Math.min(100, Math.max(0, ((range - 10) / (400 - 10)) * 100));

    return (
        <div className="inspector-ultrasonic-premium">
            {/* Top Row: Futuristic Telemetry Header */}
            <div className="ultrasonic-header-row">
                <div className="ultrasonic-title-group">
                    <span className="sonar-radar-pulse"></span>
                    <span className="studio-control-label" style={{ fontWeight: 700, letterSpacing: "0.05em" }}>CONE RANGE (MAX DISTANCE)</span>
                </div>
                <div className="ultrasonic-telemetry-badge">
                    <span className="telemetry-radar-icon">🎯</span>
                    <input
                        type="number"
                        min="10"
                        max="400"
                        value={range}
                        onChange={(e) => {
                            const val = Math.max(10, Math.min(400, Number(e.target.value) || 10));
                            onUpdate && onUpdate(component.id, { rangeCm: val, maxRangeCm: val });
                        }}
                        className="telemetry-number-input font-mono"
                    />
                    <span className="telemetry-unit">cm</span>
                    <span className="telemetry-specs-chip">Cone Radius: {range}cm</span>
                </div>
            </div>

            {/* Bottom Row: Glowing Track & Preset Pills */}
            <div className="ultrasonic-slider-presets-row">
                <div className="ultrasonic-slider-track-wrap">
                    <input 
                        type="range"
                        min="10"
                        max="400"
                        value={range}
                        onChange={(e) => {
                            const val = Number(e.target.value);
                            onUpdate && onUpdate(component.id, { rangeCm: val, maxRangeCm: val });
                        }}
                        className="ultrasonic-range-slider"
                        style={{
                            background: `linear-gradient(to right, #0284c7 0%, #38bdf8 ${pct}%, rgba(255,255,255,0.08) ${pct}%, rgba(255,255,255,0.08) 100%)`
                        }}
                    />
                </div>
                <div className="ultrasonic-preset-pills">
                    {[50, 100, 200, 300, 400].map(cm => (
                        <button
                            key={cm}
                            type="button"
                            className={`preset-pill ${range === cm ? "active" : ""}`}
                            onClick={() => onUpdate && onUpdate(component.id, { rangeCm: cm, maxRangeCm: cm })}
                        >
                            {cm}cm
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

function IcLogicGateControl({ component, onUpdate }) {
    const currentCode = (component.modelNumber || component.icCode || component.type.replace("ic-", "")).toUpperCase();
    const IC_MODELS = [
        { code: "74HC08", name: "Quad AND" },
        { code: "74HC00", name: "Quad NAND" },
        { code: "74HC32", name: "Quad OR" },
        { code: "74HC04", name: "Hex NOT" },
        { code: "74HC02", name: "Quad NOR" },
        { code: "74HC86", name: "Quad XOR" },
        { code: "74HC132", name: "Schmitt NAND" },
        { code: "L293D", name: "Motor Driver" }
    ];

    const is16 = currentCode.includes("L293") || component.type?.includes("l293");

    return (
        <div className="inspector-ic-controls" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="studio-control-label" style={{ fontWeight: 700, fontSize: "11px" }}>IC MODEL</span>
                <div className="cells-segmented-picker" style={{ display: "flex", gap: 4 }}>
                    {IC_MODELS.map(m => (
                        <button
                            key={m.code}
                            type="button"
                            className={`cell-seg-btn ${currentCode === m.code ? "active" : ""}`}
                            onClick={() => {
                                onUpdate && onUpdate(component.id, {
                                    type: `ic-${m.code.toLowerCase()}`,
                                    modelNumber: m.code,
                                    name: `${m.code} (${m.name})`
                                });
                            }}
                            title={`${m.code}: ${m.name}`}
                            style={{ padding: "4px 8px", fontSize: "11px", fontWeight: 700 }}
                        >
                            {m.code}
                        </button>
                    ))}
                </div>
            </div>
            <span className="specs-subtext" style={{ fontSize: "10px", color: "#94a3b8" }}>{is16 ? "DIP-16 • 4.5V-36V" : "DIP-14 • 5V"}</span>
        </div>
    );
}

function PirValueControl({ component, onUpdate }) {
    const isMotion = Boolean(component.motionActive);
    const rangeM = component.rangeM != null ? component.rangeM : 5;
    return (
        <div className="inspector-pir-controls" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", width: "100%" }}>
            <div className="inspector-field-group">
                <span className="studio-control-label" style={{ display: "block", marginBottom: 2 }}>Sensor State</span>
                <button
                    type="button"
                    className={`cell-seg-btn ${isMotion ? "active" : ""}`}
                    style={{
                        background: isMotion ? "#ef4444" : "rgba(255,255,255,0.08)",
                        color: "#fff",
                        fontWeight: 700,
                        padding: "4px 10px",
                        borderRadius: 6,
                        boxShadow: isMotion ? "0 0 10px rgba(239, 68, 68, 0.6)" : "none",
                        cursor: "pointer"
                    }}
                    onClick={() => {
                        const next = !isMotion;
                        onUpdate && onUpdate(component.id, { motionActive: next, isMotion: next });
                        if (next) {
                            try { soundManager.playSensorPing("pir"); } catch (_) {}
                        }
                    }}
                >
                    {isMotion ? "🚨 Motion Active" : "Simulate Motion"}
                </button>
            </div>

            {/* Range distance control that decides cone length */}
            <div className="inspector-field-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
                    <span className="studio-control-label">Range: {rangeM}m</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <input
                        type="range"
                        min="2"
                        max="7"
                        step="0.5"
                        value={rangeM}
                        className="studio-range-slider"
                        style={{ width: 65 }}
                        onChange={(e) => onUpdate && onUpdate(component.id, { rangeM: Number(e.target.value) })}
                    />
                    <div style={{ display: "flex", gap: 3 }}>
                        {[3, 5, 7].map(m => (
                            <button
                                key={m}
                                type="button"
                                className={`preset-pill ${rangeM === m ? "active" : ""}`}
                                style={{ padding: "1px 5px", fontSize: 10 }}
                                onClick={() => onUpdate && onUpdate(component.id, { rangeM: m })}
                            >
                                {m}m
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <span className="specs-subtext">HC-SR501</span>
        </div>
    );
}

function ServoValueControl({ component, onUpdate }) {
    const curAngle = component.angle != null ? component.angle : 90;
    const handleAngleChange = (newAngle) => {
        const delta = Math.abs(curAngle - newAngle);
        onUpdate && onUpdate(component.id, { angle: newAngle });
        if (delta > 2) {
            try { soundManager.playServoMovement(component.id, delta); } catch (_) {}
        }
    };
    return (
        <div className="inspector-servo-controls" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="inspector-field-group">
                <span className="studio-control-label">Horn Angle</span>
                <div className="slider-with-val" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input 
                        type="range" 
                        min="0" 
                        max="180" 
                        value={curAngle} 
                        onChange={(e) => handleAngleChange(Number(e.target.value))}
                        className="studio-manual-number-input"
                    />
                    <span className="specs-subtext" style={{ minWidth: 36, fontWeight: 700 }}>{curAngle}°</span>
                </div>
            </div>
            <div className="cells-segmented-picker">
                {[0, 45, 90, 135, 180].map(a => (
                    <button
                        key={a}
                        type="button"
                        className={`cell-seg-btn ${curAngle === a ? "active" : ""}`}
                        onClick={() => handleAngleChange(a)}
                    >
                        {a}°
                    </button>
                ))}
            </div>
            <span className="specs-subtext">SG90 9g • 4.8V - 6V</span>
        </div>
    );
}

function MotorValueControl({ component, onUpdate, onJoystickDragChange }) {
    const is3D = component.is3D !== false && component.viewMode !== "2d";
    const speed = component.speed != null ? component.speed : 100;
    const rot3D = component.rot3D != null ? component.rot3D : 35;
    const pitch3D = component.pitch3D != null ? component.pitch3D : 20;
    const isGeared = component.type === "motor-geared" || component.type === "motor-bo";
    const accessory = component.accessory || "propeller"; // "propeller" | "axle"
    const gearRatio = component.gearRatio || "1:48";
    const direction = component.direction || "cw";

    const joystickRef = useRef(null);
    const [isDraggingJoystick, setIsDraggingJoystick] = useState(false);

    const updateRotationFromPointer = (clientX, clientY) => {
        if (!joystickRef.current) return;
        const rect = joystickRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;

        // Angle in degrees from 0 to 359
        let rad = Math.atan2(dy, dx);
        let deg = Math.round((rad * 180) / Math.PI);
        let normalizedDeg = (deg + 360) % 360;

        // Radius for slight pitch dynamic
        const maxR = rect.width / 2 - 6;
        const dist = Math.min(maxR, Math.hypot(dx, dy));
        const factor = dist / maxR;
        const dynamicPitch = Math.round(15 + factor * 22);

        onUpdate && onUpdate(component.id, {
            rot3D: normalizedDeg,
            pitch3D: dynamicPitch,
            is3D: true,
            viewMode: "3d"
        });
    };

    const handlePointerDown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch (_) {}
        setIsDraggingJoystick(true);
        onJoystickDragChange && onJoystickDragChange(true);
        updateRotationFromPointer(e.clientX, e.clientY);
    };

    const handlePointerMove = (e) => {
        if (!isDraggingJoystick) return;
        e.preventDefault();
        e.stopPropagation();
        updateRotationFromPointer(e.clientX, e.clientY);
    };

    const handlePointerUp = (e) => {
        try {
            e.currentTarget.releasePointerCapture(e.pointerId);
        } catch (_) {}
        setIsDraggingJoystick(false);
        onJoystickDragChange && onJoystickDragChange(false);
    };

    // Calculate thumb position within joystick ring (radius ~ 13px)
    const angleRad = (rot3D * Math.PI) / 180;
    const thumbDist = isDraggingJoystick ? 15 : 12;
    const thumbX = Math.cos(angleRad) * thumbDist;
    const thumbY = Math.sin(angleRad) * thumbDist;

    const activeMount = component.attachment || component.accessory || (isGeared ? "axle" : "propeller");
    return (
        <div className="inspector-motor-controls" style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
            {/* ROW 1: Compact Futuristic Controls (View, Dir, Ratio/Mount Dropdowns) */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div className="motor-mode-toggle-group">
                    <button
                        type="button"
                        className={`motor-mode-btn ${!is3D ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { is3D: false, viewMode: "2d" })}
                    >2D</button>
                    <button
                        type="button"
                        className={`motor-mode-btn ${is3D ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { is3D: true, viewMode: "3d" })}
                    >3D</button>
                </div>

                <div className="motor-mode-toggle-group">
                    <button
                        type="button"
                        className={`motor-mode-btn ${direction === "cw" ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { direction: "cw" })}
                    >CW ↻</button>
                    <button
                        type="button"
                        className={`motor-mode-btn ${direction === "ccw" ? "active" : ""}`}
                        onClick={() => onUpdate && onUpdate(component.id, { direction: "ccw" })}
                    >CCW ↺</button>
                </div>

                {isGeared && (
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "rgba(9, 13, 22, 0.85)", border: "1px solid rgba(56, 189, 248, 0.25)", borderRadius: 8, padding: "2px 6px" }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" }}>Gear</span>
                        <select
                            value={gearRatio}
                            onChange={(e) => onUpdate && onUpdate(component.id, { gearRatio: e.target.value })}
                            style={{ background: "transparent", color: "#38bdf8", border: "none", fontSize: 11, fontWeight: 800, fontFamily: "monospace", outline: "none", cursor: "pointer" }}
                        >
                            {["1:48", "1:120", "1:220"].map(r => (
                                <option key={r} value={r} style={{ background: "#0f172a", color: "#e2e8f0" }}>{r}</option>
                            ))}
                        </select>
                    </label>
                )}

                <label style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "rgba(9, 13, 22, 0.85)", border: "1px solid rgba(167, 139, 250, 0.3)", borderRadius: 8, padding: "2px 6px" }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" }}>Mount</span>
                    <select
                        value={activeMount}
                        onChange={(e) => onUpdate && onUpdate(component.id, { attachment: e.target.value, accessory: e.target.value })}
                        style={{ background: "transparent", color: "#c4b5fd", border: "none", fontSize: 11, fontWeight: 800, outline: "none", cursor: "pointer" }}
                    >
                        <option value="axle" style={{ background: "#0f172a", color: "#e2e8f0" }}>Axle</option>
                        <option value="propeller" style={{ background: "#0f172a", color: "#e2e8f0" }}>Propeller</option>
                        <option value="wheel" style={{ background: "#0f172a", color: "#e2e8f0" }}>Wheel</option>
                    </select>
                </label>
            </div>

            {/* ROW 2: Compact Telemetry RPM Meter + 3D Orbit Gimbal */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div
                    style={{
                        display: "inline-flex", alignItems: "center", gap: 7,
                        background: "linear-gradient(135deg, rgba(2, 6, 23, 0.9), rgba(15, 23, 42, 0.8))",
                        padding: "4px 9px", borderRadius: 9,
                        border: "1px solid rgba(56, 189, 248, 0.28)"
                    }}
                >
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: speed > 0 ? "#22c55e" : "#64748b", boxShadow: speed > 0 ? "0 0 8px #22c55e" : "none", flexShrink: 0 }}></span>
                    <span style={{ fontSize: 10, fontWeight: 800, color: "#94a3b8" }}>RPM</span>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={speed}
                        onChange={(e) => onUpdate && onUpdate(component.id, { speed: Number(e.target.value) })}
                        style={{ width: 88 }}
                    />
                    <span style={{ fontFamily: "monospace", color: "#38bdf8", fontWeight: 800, fontSize: "11px", whiteSpace: "nowrap" }}>
                        {speed > 0
                            ? (isGeared
                                ? `${Math.round((speed / 100) * (gearRatio === "1:220" ? 45 : gearRatio === "1:120" ? 90 : 220))}`
                                : `${Math.round((speed / 100) * 12500).toLocaleString()}`)
                            : "0"} ({speed}%)
                    </span>
                </div>

                {is3D && (
                    <div
                        style={{
                            display: "inline-flex", alignItems: "center", gap: 6,
                            background: "rgba(9, 13, 22, 0.82)", padding: "3px 8px", borderRadius: 9,
                            border: "1px solid rgba(255, 255, 255, 0.1)"
                        }}
                    >
                        <div
                            ref={joystickRef}
                            className={`motor-joystick-pad ${isDraggingJoystick ? "active-drag" : ""}`}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerUp}
                            title="Drag or click to rotate 3D Motor 360°"
                            style={{ transform: "scale(0.8)", margin: "-3px" }}
                        >
                            <div className="joystick-crosshair-h"></div>
                            <div className="joystick-crosshair-v"></div>
                            <div className="joystick-center-well"></div>
                            <div
                                className="motor-joystick-thumb"
                                style={{ transform: `translate(calc(-50% + ${thumbX}px), calc(-50% + ${thumbY}px))` }}
                            >
                                <span className="thumb-led-dot"></span>
                            </div>
                        </div>
                        <span className="joystick-angle-badge" style={{ fontSize: "10px", fontWeight: 800 }}>{rot3D}°</span>
                        <div style={{ display: "flex", gap: 3 }}>
                            {[
                                { label: "0°", rot: 0, pitch: 20 },
                                { label: "45°", rot: 45, pitch: 25 },
                                { label: "90°", rot: 90, pitch: 20 },
                                { label: "180°", rot: 180, pitch: 20 }
                            ].map(p => (
                                <button
                                    key={p.rot}
                                    type="button"
                                    className={`joystick-snap-btn ${rot3D === p.rot ? "snap-active" : ""}`}
                                    onClick={() => onUpdate && onUpdate(component.id, { rot3D: p.rot, pitch3D: p.pitch })}
                                    style={{ fontSize: "10px", padding: "2px 6px" }}
                                >{p.label}</button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function PhotoresistorValueControl({ component, onUpdate }) {
    const rawLux = component.lux != null ? Number(component.lux) : 300;
    const calcR = Math.round(500000 / (Math.pow(Math.max(1, rawLux), 0.7) + 1));
    const rStr = calcR >= 1e6 ? `${(calcR / 1e6).toFixed(2)} MΩ` : calcR >= 1e3 ? `${(calcR / 1e3).toFixed(1)} kΩ` : `${calcR} Ω`;

    return (
        <div className="inspector-field-group" style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="studio-control-label">Ambient Light (Lux)</span>
                <span style={{ fontFamily: "monospace", color: "#f59e0b", fontWeight: 800, fontSize: "11px" }}>
                    ☀️ {rawLux} Lux ({rStr})
                </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                    type="range"
                    min="0"
                    max="1000"
                    value={rawLux}
                    onChange={(e) => onUpdate && onUpdate(component.id, { lux: Number(e.target.value), resistance: calcR })}
                    className="studio-manual-number-input"
                    style={{ flex: 1 }}
                />
            </div>

            <div style={{ display: "flex", gap: 4 }}>
                {[
                    { label: "Dark (10 lx)", lux: 10 },
                    { label: "Room (300 lx)", lux: 300 },
                    { label: "Sunlight (1000 lx)", lux: 1000 }
                ].map(p => (
                    <button
                        key={p.lux}
                        type="button"
                        className={`motor-mode-btn ${rawLux === p.lux ? "active" : ""}`}
                        style={{ fontSize: "10px", padding: "2px 6px" }}
                        onClick={() => onUpdate && onUpdate(component.id, { lux: p.lux, resistance: Math.round(500000 / (Math.pow(p.lux, 0.7) + 1)) })}
                    >
                        {p.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

function TempSensorValueControl({ component, onUpdate }) {
    const rawTemp = component.temperature != null ? Number(component.temperature) : 25;
    const vOut = Math.min(5.0, Math.max(0.1, 0.5 + rawTemp * 0.01));

    return (
        <div className="inspector-field-group" style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="studio-control-label">Temperature (°C)</span>
                <span style={{ fontFamily: "monospace", color: "#38bdf8", fontWeight: 800, fontSize: "11px" }}>
                    🌡️ {rawTemp}°C (VOUT: {(vOut * 1000).toFixed(0)}mV)
                </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                    type="range"
                    min="-40"
                    max="125"
                    value={rawTemp}
                    onChange={(e) => onUpdate && onUpdate(component.id, { temperature: Number(e.target.value) })}
                    className="studio-manual-number-input"
                    style={{ flex: 1 }}
                />
                <span className="specs-subtext" style={{ minWidth: 32, fontWeight: 700 }}>{rawTemp}°C</span>
            </div>

            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {[
                    { label: "Freezing (0°C)", temp: 0 },
                    { label: "Room (25°C)", temp: 25 },
                    { label: "Body (37°C)", temp: 37 },
                    { label: "Boiling (100°C)", temp: 100 }
                ].map(p => (
                    <button
                        key={p.temp}
                        type="button"
                        className={`motor-mode-btn ${rawTemp === p.temp ? "active" : ""}`}
                        style={{ fontSize: "10px", padding: "2px 6px" }}
                        onClick={() => onUpdate && onUpdate(component.id, { temperature: p.temp })}
                    >
                        {p.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

function PotentiometerValueControl({ component, onUpdate }) {
    const rawR = component.resistance != null ? Number(component.resistance) : 10000;
    const [unit, setUnit] = useState(rawR >= 1e6 ? "MΩ" : rawR >= 1e3 ? "kΩ" : "Ω");

    const displayNum = unit === "MΩ" ? +(rawR / 1e6).toFixed(3) : unit === "kΩ" ? +(rawR / 1e3).toFixed(3) : rawR;

    return (
        <StudioValueUnitControl
            label="Resistance"
            numericValue={displayNum}
            unit={unit}
            units={["kΩ", "Ω", "MΩ"]}
            presets={["1kΩ", "5kΩ", "10kΩ", "20kΩ", "50kΩ", "100kΩ", "1MΩ"]}
            onNumericChange={(typedStr) => {
                const n = parseFloat(typedStr);
                if (!isNaN(n) && n > 0) {
                    const mult = unit === "MΩ" ? 1e6 : unit === "kΩ" ? 1e3 : 1;
                    const ohms = Math.round(n * mult);
                    onUpdate && onUpdate(component.id, {
                        resistance: ohms,
                        name: `Potentiometer (${n}${unit})`
                    });
                }
            }}
            onUnitChange={(newUnit) => {
                setUnit(newUnit);
                const mult = newUnit === "MΩ" ? 1e6 : newUnit === "kΩ" ? 1e3 : 1;
                const ohms = Math.round(displayNum * mult);
                onUpdate && onUpdate(component.id, {
                    resistance: ohms,
                    name: `Potentiometer (${displayNum}${newUnit})`
                });
            }}
            onPresetSelect={(presetStr) => {
                const ohms = parseResistanceValue(presetStr);
                if (presetStr.includes("M")) setUnit("MΩ");
                else if (presetStr.includes("k")) setUnit("kΩ");
                else setUnit("Ω");
                onUpdate && onUpdate(component.id, {
                    resistance: ohms,
                    name: `Potentiometer (${presetStr})`
                });
            }}
            subtext={`Wiper: ${Math.round((component.wiperValue ?? 0.5) * 100)}%`}
        />
    );
}

function TopFloatingBar({
    isHidden = false,
    projectName = "Project - 1",
    projectAccent = "#FF8A00",
    isUnsaved = false,
    onRenameProject,
    onBackToHome, 
    selectedComponent,
    onUpdateComponent,
    onRotate, 
    onDelete,
    onCopy,
    onDeleteAll,
    selectedId,
    onAddComponent,
    isWireMode,
    onToggleWireMode,
    wireColor = "#10b981",
    onChangeWireColor,
    routingMode = "curved",
    onChangeRoutingMode,
    selectedWire,
    onUpdateWire,
    onDeleteWire,
    zoom = 1,
    onZoomIn,
    onZoomOut,
    onResetZoom,
    onResetView,
    isZoomLocked = false,
    onToggleZoomLock,
    isFocusMode = false,
    onToggleFocusMode,
    isSimulating = false,
    onStartSimulation,
    onStopSimulation,
    isCodeOpen = false,
    onToggleCodeEditor,
    viewMode = "simulation",
    onChangeViewMode,
    onUndo,
    onRedo,
    canUndo = false,
    canRedo = false,
    onOpenSearch,
    onCloseInspector,
    isGuest = false,
    onOpenSaveToAccount,
    userEmail = null,
    onOpenBom,
    onOpenShare,
    isSharedView = false,
    onForkProject,
    activeClassSession = null,
    onSubmitClassWork,
    onOpenIotDashboard,
    isIotDashboardOpen = false,
    onOpenDroneLab,
    isDroneLabOpen = false,
    onOpenTroubleshoot,
    onOpenLogicProbe,
    isLogicProbeOpen = false,
    onOpenCollab,
    collabActive = false
}) {
    const { isDark, toggleTheme } = useTheme();
    const [user, setUser] = useState(() => authService.getCurrentUser());
    const [isComponentsOpen, setIsComponentsOpen] = useState(false);

    useEffect(() => {
        const unsubscribe = authService.subscribe((u) => setUser(u));
        return () => unsubscribe();
    }, []);
    const [isZoomOpen, setIsZoomOpen] = useState(false);
    const [isStudioHubOpen, setIsStudioHubOpen] = useState(false);
    const studioHubRef = useRef(null);
    const [internalViewMode, setInternalViewMode] = useState("simulation");
    const effectiveViewMode = viewMode || internalViewMode;
    const hasActiveStudioTool = Boolean(isLogicProbeOpen || isIotDashboardOpen || collabActive);

    // Close components palette if another drawer or sidebar opens
    useEffect(() => {
        const handleClose = (e) => {
            if (e.detail?.source !== "components-palette") {
                setIsComponentsOpen(false);
            }
        };
        window.addEventListener("twinlab:close_other_drawers", handleClose);
        return () => window.removeEventListener("twinlab:close_other_drawers", handleClose);
    }, []);

    const handleToggleViewMode = () => {
        const nextMode = effectiveViewMode === "simulation" ? "schematic" : "simulation";
        if (onChangeViewMode) {
            onChangeViewMode(nextMode);
        } else {
            setInternalViewMode(nextMode);
        }
    };
    
    // Editable Project Name state
    const [isEditingName, setIsEditingName] = useState(false);
    const [pinoutModalComp, setPinoutModalComp] = useState(null);
    const [nameInputValue, setNameInputValue] = useState(projectName || "Project - 1");
    const nameInputRef = useRef(null);

    useEffect(() => {
        setNameInputValue(projectName || "Project - 1");
    }, [projectName]);

    useEffect(() => {
        if (isEditingName && nameInputRef.current) {
            nameInputRef.current.focus();
        }
    }, [isEditingName]);

    const handleStartEditing = () => {
        setNameInputValue(projectName || "Project - 1");
        setIsEditingName(true);
    };

    const handleCommitName = () => {
        setIsEditingName(false);
        const trimmed = (nameInputValue || "").trim();
        if (trimmed && trimmed !== projectName) {
            onRenameProject && onRenameProject(trimmed);
        } else {
            setNameInputValue(projectName || "Project - 1");
        }
    };

    const barWrapperRef = useRef(null);
    const [editingCompName, setEditingCompName] = useState(null);
    const [isBarExpanded, setIsBarExpanded] = useState(false);
    const [isJoystickDragging, setIsJoystickDragging] = useState(false);

    const isMotorComponent = selectedComponent?.type === "motor-dc" || 
                             selectedComponent?.type === "motor-geared" || 
                             selectedComponent?.type === "motor-bo";
    const isTallComponent = isMotorComponent || selectedComponent?.type === "servo-sg90";

    useEffect(() => {
        setEditingCompName(null);
        setIsBarExpanded(!isTallComponent);
        setIsJoystickDragging(false);
    }, [selectedComponent?.id]);

    // Close overlays (Zoom popover, Components dropdown) when clicking outside on the screen
    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (barWrapperRef.current && !barWrapperRef.current.contains(e.target)) {
                setIsComponentsOpen(false);
                setIsZoomOpen(false);
                setIsStudioHubOpen(false);
            }
        };
        window.addEventListener("mousedown", handleOutsideClick);
        return () => window.removeEventListener("mousedown", handleOutsideClick);
    }, []);

    // Determine what Contextual Inspector bar should show (Mutually exclusive: component OR wire)
    const showInspector = Boolean(selectedComponent || isWireMode || selectedWire);

    return (
        <header className={`top-floating-bar-wrapper ${isHidden ? "hidden-by-modal" : ""}`} ref={barWrapperRef}>
            {/* ============================================================
                MAIN TOP BAR (DIVIDED INTO 3 DISTINCT FLOATING ISLANDS)
            ============================================================ */}
            <div className="top-floating-bar">
                
                {/* ------------------------------------------------------------
                    1. TOP LEFT BAR: Back Button, Editable Title, Components
                ------------------------------------------------------------ */}
                <div className="topbar-section left-section">
                    {/* Back Button with Smooth Hover Toast */}
                    {onBackToHome && (
                        <div className="back-btn-wrap">
                            <button 
                                className="top-icon-btn back-btn" 
                                onClick={onBackToHome} 
                                aria-label="Return to Dashboard"
                            >
                                <i className="ri-arrow-left-line"></i>
                            </button>
                            <span className="back-hover-toast">Dashboard</span>
                        </div>
                    )}

                    <div className="top-divider"></div>

                    {/* Minimalist Studio Project Name Pill (No border, subtle background only) */}
                    <div 
                        className={`project-name-pill ${isEditingName ? "is-editing" : ""}`}
                        onClick={() => {
                            if (!isEditingName) handleStartEditing();
                        }}
                    >
                        <span 
                            className="project-status-dot"
                            style={{
                                background: projectAccent || "#FF8A00",
                                color: projectAccent || "#FF8A00"
                            }}
                        />
                        {isEditingName ? (
                            <input
                                ref={nameInputRef}
                                type="text"
                                className="topbar-project-name-input"
                                value={nameInputValue}
                                onChange={(e) => setNameInputValue(e.target.value)}
                                onBlur={handleCommitName}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") handleCommitName();
                                    if (e.key === "Escape") {
                                        setNameInputValue(projectName || "Project - 1");
                                        setIsEditingName(false);
                                    }
                                }}
                                maxLength={30}
                                autoFocus
                                style={{ width: `${Math.max(65, Math.min(180, (nameInputValue || "").length * 8.5 + 4))}px` }}
                            />
                        ) : (
                            <div className="project-name-display-row">
                                <span 
                                    className="project-name-text"
                                    title={`${projectName || "Project - 1"}${isUnsaved ? " (Unsaved changes)" : ""} (Click to rename)`}
                                >
                                    {projectName || "Project - 1"}
                                </span>
                                {isUnsaved ? (
                                    <span
                                        className="topbar-unsaved-dot"
                                        title="Unsaved changes • Press Ctrl+S to save"
                                        aria-label="Unsaved changes"
                                    />
                                ) : (
                                    <span 
                                        className={`topbar-cloud-indicator ${isGuest ? "is-local" : "is-synced"}`} 
                                        title={isGuest ? "Local Project • Working in guest session (saved locally)" : (userEmail ? `Synced to Cloud Vault (${userEmail})` : "Synced with TwinLab Cloud Vault")}
                                    >
                                        <i className={isGuest ? "ri-hard-drive-2-line" : "ri-cloud-check-line"} />
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="top-divider"></div>

                    {/* Components Dropdown with Realistic Miniature Visuals */}
                    <div className="components-dropdown-wrap">
                        <button 
                            className={`top-tool-btn components-toggle-btn ${isComponentsOpen ? "active" : ""}`}
                            onClick={() => {
                                const next = !isComponentsOpen;
                                setIsComponentsOpen(next);
                                if (next) {
                                    window.dispatchEvent(new CustomEvent("twinlab:close_other_drawers", { detail: { source: "components-palette" } }));
                                    window.dispatchEvent(new CustomEvent("twinlab:close_inspector"));
                                    if (onCloseInspector) onCloseInspector();
                                }
                            }}
                            title="Open Components Palette"
                        >
                            <i className="ri-layout-grid-line"></i>
                            <span>Components</span>
                            <i className={`ri-arrow-${isComponentsOpen ? "up" : "down"}-s-line caret`}></i>
                        </button>

                        <AnimatePresence>
                            {isComponentsOpen && (
                                <motion.div 
                                    className="components-palette-drawer"
                                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                                    transition={{ duration: 0.16, ease: "easeOut" }}
                                >
                                    <div className="palette-header">
                                        <span>Components Palette</span>
                                        <small>Click to place on canvas</small>
                                    </div>

                                    <div className="palette-grid">
                                        {/* Wire item */}
                                        <button
                                            className={`palette-item ${isWireMode ? "wire-active" : ""}`}
                                            onClick={() => {
                                                onToggleWireMode();
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Toggle Connecting Wire tool"
                                        >
                                            <div className="palette-item-miniature wire-miniature">
                                                <svg width="34" height="20" viewBox="0 0 34 20">
                                                    <path d="M 4 10 Q 17 0 30 10" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
                                                    <circle cx="4" cy="10" r="2.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                                                    <circle cx="30" cy="10" r="2.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                                                </svg>
                                            </div>
                                            <span>Wire</span>
                                        </button>

                                        {/* Resistor item */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "resistor", name: "Resistor (220Ω)", resistance: 220 });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add 220Ω Resistor"
                                        >
                                            <div className="palette-item-miniature resistor-miniature">
                                                <div className="mini-resistor-lead"></div>
                                                <div className="mini-resistor-body">
                                                    <span className="b-red"></span>
                                                    <span className="b-red"></span>
                                                    <span className="b-brown"></span>
                                                    <span className="b-gold"></span>
                                                </div>
                                                <div className="mini-resistor-lead"></div>
                                            </div>
                                            <span>Resistor</span>
                                        </button>

                                        {/* LED item */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "led", name: "5mm LED (Red)", color: "#ef4444" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add 5mm Red LED"
                                        >
                                            <div className="palette-item-miniature led-miniature">
                                                <div className="mini-led-dome"></div>
                                                <div className="mini-led-leads">
                                                    <span></span><span></span>
                                                </div>
                                            </div>
                                            <span>LED</span>
                                        </button>

                                        {/* Battery item (default 9V) */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "battery-9v", name: "Battery", voltage: 9 });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Battery"
                                        >
                                            <div className="palette-item-miniature battery-miniature">
                                                <div className="mini-battery-snaps">
                                                    <span className="pos">+</span>
                                                    <span className="neg">-</span>
                                                </div>
                                                <div className="mini-battery-body"></div>
                                            </div>
                                            <span>Battery</span>
                                        </button>

                                        {/* Capacitor item */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "capacitor-ceramic", name: "Ceramic Capacitor (100nF)" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Ceramic Capacitor"
                                        >
                                            <div className="palette-item-miniature cap-miniature">
                                                <div className="mini-cap-disc">104</div>
                                                <div className="mini-cap-leads">
                                                    <span></span><span></span>
                                                </div>
                                            </div>
                                            <span>Capacitor</span>
                                        </button>

                                        {/* Pushbutton item */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "button", name: "Tactile Pushbutton" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Tactile Pushbutton"
                                        >
                                            <div className="palette-item-miniature button-miniature">
                                                <div className="mini-btn-case">
                                                    <div className="mini-btn-plunger"></div>
                                                </div>
                                            </div>
                                            <span>Button</span>
                                        </button>

                                        {/* Potentiometer item */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "potentiometer", name: "Potentiometer (10kΩ)" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Potentiometer"
                                        >
                                            <div className="palette-item-miniature pot-miniature">
                                                <div className="mini-pot-dial"></div>
                                            </div>
                                            <span>Potentiometer</span>
                                        </button>

                                        {/* Buzzer item */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "buzzer", name: "Piezo Buzzer" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Piezo Buzzer"
                                        >
                                            <div className="palette-item-miniature buzzer-miniature">
                                                <div className="mini-buzzer-cylinder">
                                                    <div className="mini-buzzer-hole"></div>
                                                </div>
                                            </div>
                                            <span>Buzzer</span>
                                        </button>

                                        {/* LCD 1602 Character Display */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "lcd-1602", name: "16x2 LCD Display" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add 16x2 Character LCD Display (I2C)"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(2, 132, 199, 0.2)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-tv-line" style={{ color: "#38bdf8", fontSize: 16 }}></i>
                                            </div>
                                            <span>LCD 16x2</span>
                                        </button>

                                        {/* OLED SSD1306 128x64 I2C Display */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "oled-ssd1306", name: "OLED 128x64 Display" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add 0.96&quot; OLED Display (SSD1306 128x64 I2C)"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(56, 189, 248, 0.2)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-smartphone-line" style={{ color: "#38bdf8", fontSize: 16 }}></i>
                                            </div>
                                            <span>OLED 128x64</span>
                                        </button>

                                        {/* AA Battery Case (2x AA = 3.0V) */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "battery-aa", name: "AA Battery Case", cells: 2, voltage: 3 });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add 2× AA Battery Pack (3.0V)"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(234, 179, 8, 0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-battery-2-charge-line" style={{ color: "#facc15", fontSize: 16 }}></i>
                                            </div>
                                            <span>AA Pack</span>
                                        </button>

                                        {/* AAA Battery Case */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "battery-aaa", name: "AAA Battery Case", cells: 2, voltage: 3 });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add 2× AAA Battery Pack (3.0V)"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(234, 179, 8, 0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-battery-line" style={{ color: "#facc15", fontSize: 16 }}></i>
                                            </div>
                                            <span>AAA Pack</span>
                                        </button>

                                        {/* Toggle Switch SPST */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "switch-spst", name: "Toggle Switch", isOn: false });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add SPST Toggle Switch"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(220, 38, 38, 0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-switch-line" style={{ color: "#ef4444", fontSize: 16 }}></i>
                                            </div>
                                            <span>Switch</span>
                                        </button>

                                        {/* Slide Switch */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "slide-switch", name: "Slide Switch" });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add SPDT Slide Switch"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(148, 163, 184, 0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-toggle-line" style={{ color: "#cbd5e1", fontSize: 16 }}></i>
                                            </div>
                                            <span>Slide Switch</span>
                                        </button>

                                        {/* TMP36 Temperature Sensor */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "sensor-temp", name: "TMP36 Temp Sensor", temperature: 25 });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Precision TMP36 Temperature Sensor"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(56, 189, 248, 0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-temp-hot-line" style={{ color: "#38bdf8", fontSize: 16 }}></i>
                                            </div>
                                            <span>Temp Sensor (TMP36)</span>
                                        </button>

                                        {/* Photoresistor (LDR) */}
                                        <button
                                            className="palette-item"
                                            onClick={() => {
                                                onAddComponent({ type: "photoresistor", name: "Photoresistor (LDR)", lux: 300 });
                                                setIsComponentsOpen(false);
                                            }}
                                            title="Add Photoresistor / Light Dependent Resistor (LDR)"
                                        >
                                            <div className="palette-item-miniature" style={{ background: "rgba(245, 158, 11, 0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                <i className="ri-sun-line" style={{ color: "#f59e0b", fontSize: 16 }}></i>
                                            </div>
                                            <span>Photoresistor (LDR)</span>
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="top-divider"></div>

                    {/* Search Components Action Button (Ctrl+F) - Located in Top-Left */}
                    <button 
                        type="button"
                        className="top-icon-btn search-btn" 
                        onClick={() => {
                            window.dispatchEvent(new CustomEvent("twinlab:close_inspector"));
                            if (onCloseInspector) onCloseInspector();
                            onOpenSearch && onOpenSearch();
                        }}
                        title="Search Components (Ctrl+F)"
                    >
                        <i className="ri-search-line"></i>
                    </button>

                    {/* Selected Item Quick Action (Component: Rotate + Copy + Delete, Wire: Only Delete, All: Delete All) */}
                    <AnimatePresence>
                        {(selectedComponent || selectedWire || selectedId === "all") && (
                            <motion.div 
                                className="selected-actions-group"
                                initial={{ opacity: 0, width: 0, scale: 0.85 }}
                                animate={{ opacity: 1, width: "auto", scale: 1 }}
                                exit={{ opacity: 0, width: 0, scale: 0.85 }}
                                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                            >
                                <div className="top-divider"></div>
                                {selectedId === "all" ? (
                                    <button 
                                        className="top-delete-all-btn" 
                                        onClick={() => {
                                            if (onDeleteAll) onDeleteAll();
                                            else if (onDelete) onDelete();
                                        }} 
                                        title="Delete All Components & Wires (Del)"
                                    >
                                        <i className="ri-delete-bin-line"></i>
                                        <span>Delete All</span>
                                    </button>
                                ) : (
                                    <>
                                        {selectedComponent && (
                                            <button className="top-icon-btn" onClick={onRotate} title="Rotate 90° (R)">
                                                <i className="ri-refresh-line"></i>
                                            </button>
                                        )}
                                        {selectedComponent && onCopy && (
                                            <button 
                                                className="top-icon-btn copy-btn" 
                                                onClick={() => onCopy(selectedComponent)} 
                                                title="Duplicate / Copy Component (Ctrl+D)"
                                            >
                                                <i className="ri-file-copy-line"></i>
                                            </button>
                                        )}
                                        <button 
                                            className="top-icon-btn delete-btn" 
                                            onClick={() => {
                                                if (selectedComponent) {
                                                    onDelete && onDelete();
                                                } else if (selectedWire) {
                                                    if (onDeleteWire) onDeleteWire(selectedWire.id);
                                                    else if (onDelete) onDelete();
                                                }
                                            }} 
                                            title={selectedComponent ? "Delete Component (Del)" : "Delete Wire (Del)"}
                                        >
                                            <i className="ri-delete-bin-line"></i>
                                        </button>
                                    </>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* ------------------------------------------------------------
                    2. CENTER TOP BAR: Simulation Controls, History & Zoom
                ------------------------------------------------------------ */}
                <div className={`topbar-section center-section ${isSimulating ? "is-simulating" : ""}`}>
                    <div className="sim-controls-pill">
                        {/* Undo & Redo History */}
                        <button 
                            type="button"
                            className="sim-btn undo-redo-btn"
                            onClick={onUndo}
                            disabled={!canUndo}
                            title="Undo (Ctrl+Z)"
                        >
                            <i className="ri-arrow-go-back-line"></i>
                        </button>
                        <button 
                            type="button"
                            className="sim-btn undo-redo-btn"
                            onClick={onRedo}
                            disabled={!canRedo}
                            title="Redo (Ctrl+Y)"
                        >
                            <i className="ri-arrow-go-forward-line"></i>
                        </button>

                        <div className="sim-divider"></div>

                        {/* 1. Run / Play */}
                        <button 
                            className={`sim-btn play ${isSimulating ? "running" : ""}`} 
                            onClick={onStartSimulation}
                            title={isSimulating ? "Simulation is running in real-time" : "Start Simulation"}
                        >
                            <i className="ri-play-fill"></i>
                            {isSimulating && <span className="sim-running-dot"></span>}
                        </button>

                        {/* 2. Stop */}
                        <button 
                            className={`sim-btn stop ${!isSimulating ? "inactive" : ""}`} 
                            onClick={onStopSimulation}
                            title={isSimulating ? "Stop Simulation" : "Simulation stopped"}
                        >
                            <i className="ri-stop-fill"></i>
                        </button>

                        <div className="sim-divider"></div>

                        {/* 3. Focus Mode */}
                        <button 
                            className={`sim-btn focus ${isFocusMode ? "active" : ""}`} 
                            onClick={onToggleFocusMode} 
                            title={isFocusMode ? "Exit Focus Mode" : "Focus Mode"}
                        >
                            <i className="ri-focus-3-line"></i>
                        </button>

                        {/* 4. Zoom Controls Popover Button */}
                        <div className="zoom-btn-container">
                            <button 
                                className={`sim-btn zoom-btn ${isZoomOpen ? "active" : ""}`} 
                                onClick={() => setIsZoomOpen(!isZoomOpen)}
                                title={`Zoom: ${Math.round(zoom * 100)}% (Click for controls)`}
                            >
                                <span className="zoom-quick-percent font-mono">{Math.round(zoom * 100)}%</span>
                            </button>

                            {/* Zoom Dropdown Controls */}
                            <AnimatePresence>
                                {isZoomOpen && (
                                    <motion.div 
                                        className="zoom-dropdown-popover"
                                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 6, scale: 0.96 }}
                                        transition={{ duration: 0.15 }}
                                    >
                                        <button 
                                            className="zoom-pop-btn" 
                                            onClick={() => { onZoomOut(); }}
                                            disabled={isZoomLocked}
                                            title="Zoom Out (-)"
                                        >
                                            <i className="ri-subtract-line"></i>
                                        </button>
                                        <button 
                                            className="zoom-pop-reset" 
                                            onClick={() => { onResetZoom(); }}
                                            title="Reset zoom to 100%"
                                        >
                                            {Math.round(zoom * 100)}%
                                        </button>
                                        <button 
                                            className="zoom-pop-btn" 
                                            onClick={() => { onZoomIn(); }}
                                            disabled={isZoomLocked}
                                            title="Zoom In (+)"
                                        >
                                            <i className="ri-add-line"></i>
                                        </button>
                                        <div className="zoom-pop-divider"></div>
                                        <button 
                                            className="zoom-pop-btn" 
                                            onClick={() => { onResetView(); }}
                                            title="Center Workspace"
                                        >
                                            <i className="ri-fullscreen-line"></i>
                                        </button>
                                        <button 
                                            className={`zoom-pop-btn ${isZoomLocked ? "locked" : ""}`} 
                                            onClick={() => { onToggleZoomLock(); }}
                                            title={isZoomLocked ? "Unlock Zoom" : "Lock Zoom"}
                                        >
                                            <i className={isZoomLocked ? "ri-lock-fill" : "ri-lock-unlock-line"}></i>
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>

                {/* ------------------------------------------------------------
                    3. TOP RIGHT BAR: Studio Hub, Share & Code
                ------------------------------------------------------------ */}
                <div className="topbar-section right-section">
                    {/* Studio Suite Hub Dropdown Capsule */}
                    <div className="studio-hub-container" ref={studioHubRef}>
                        <button 
                            type="button"
                            className={`studio-hub-trigger-btn ${isStudioHubOpen ? "active" : ""} ${hasActiveStudioTool ? "has-active" : ""}`}
                            onClick={() => setIsStudioHubOpen(!isStudioHubOpen)}
                            title="TwinLab Studio Hub: Instruments, IoT Cloud, Mystery Lab & Team Collab"
                        >
                            <div className="studio-trigger-icon-wrap">
                                <i className="ri-apps-2-line"></i>
                                {hasActiveStudioTool && <span className="studio-live-dot" />}
                            </div>
                            <span className="studio-hub-label">Studio</span>
                            {collabActive && (
                                <span className="studio-collab-active-tag" title="Teammates connected">
                                    <i className="ri-team-fill"></i>
                                </span>
                            )}
                            <i className={`ri-arrow-down-s-line studio-chevron ${isStudioHubOpen ? "rotated" : ""}`}></i>
                        </button>

                        <AnimatePresence>
                            {isStudioHubOpen && (
                                <motion.div 
                                    className="studio-hub-dropdown-menu"
                                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                                >
                                    <div className="studio-dropdown-header">
                                        <div className="studio-header-title">
                                            <i className="ri-tools-fill"></i>
                                            <span>STUDIO SUITE</span>
                                        </div>
                                        <span className="studio-header-badge">LAB HUB</span>
                                    </div>

                                    {/* Category 1: Diagnostics & Hardware Forensics */}
                                    <div className="studio-group">
                                        <span className="studio-group-title">Diagnostics & Forensics</span>
                                        <button 
                                            type="button"
                                            className={`studio-item-row ${isLogicProbeOpen ? "active" : ""}`}
                                            onClick={() => {
                                                setIsStudioHubOpen(false);
                                                onOpenLogicProbe && onOpenLogicProbe();
                                            }}
                                        >
                                            <div className="studio-row-icon green">
                                                <i className="ri-pulse-line"></i>
                                            </div>
                                            <div className="studio-row-content">
                                                <div className="studio-row-top">
                                                    <span className="studio-row-title">Logic Probe</span>
                                                    {isLogicProbeOpen && <span className="status-badge live">OPEN</span>}
                                                </div>
                                                <span className="studio-row-desc">Handheld digital logic & pulse detector</span>
                                            </div>
                                        </button>

                                        <button 
                                            type="button"
                                            className="studio-item-row"
                                            onClick={() => {
                                                setIsStudioHubOpen(false);
                                                onOpenTroubleshoot && onOpenTroubleshoot();
                                            }}
                                        >
                                            <div className="studio-row-icon amber">
                                                <i className="ri-bug-2-line"></i>
                                            </div>
                                            <div className="studio-row-content">
                                                <div className="studio-row-top">
                                                    <span className="studio-row-title">Mystery Lab</span>
                                                    <span className="status-badge xp">+XP</span>
                                                </div>
                                                <span className="studio-row-desc">Circuit troubleshooting & bug challenges</span>
                                            </div>
                                        </button>
                                    </div>

                                    {/* Category 2: IoT & Virtual Cloud */}
                                    <div className="studio-group">
                                        <span className="studio-group-title">Connected Cloud</span>
                                        <button 
                                            type="button"
                                            className={`studio-item-row ${isIotDashboardOpen ? "active" : ""}`}
                                            onClick={() => {
                                                setIsStudioHubOpen(false);
                                                onOpenIotDashboard && onOpenIotDashboard();
                                            }}
                                        >
                                            <div className="studio-row-icon cyan">
                                                <i className="ri-cloud-line"></i>
                                            </div>
                                            <div className="studio-row-content">
                                                <div className="studio-row-top">
                                                    <span className="studio-row-title">IoT Cloud Studio</span>
                                                    {isIotDashboardOpen && <span className="status-badge cyan">LIVE</span>}
                                                </div>
                                                <span className="studio-row-desc">ESP32 & Pico virtual Wi-Fi, WebServer & MQTT</span>
                                            </div>
                                        </button>

                                        <button 
                                            type="button"
                                            className={`studio-item-row ${isDroneLabOpen ? "active" : ""}`}
                                            onClick={() => {
                                                setIsStudioHubOpen(false);
                                                onOpenDroneLab && onOpenDroneLab();
                                            }}
                                        >
                                            <div className="studio-row-icon amber">
                                                <i className="ri-flight-takeoff-line"></i>
                                            </div>
                                            <div className="studio-row-content">
                                                <div className="studio-row-top">
                                                    <span className="studio-row-title">Drone Flight Lab</span>
                                                    {isDroneLabOpen && <span className="status-badge live">OPEN</span>}
                                                </div>
                                                <span className="studio-row-desc">BLDC ESC throttle, attitude horizon & quad mixer</span>
                                            </div>
                                        </button>
                                    </div>

                                    {/* Category 3: Teamwork & Bill of Materials */}
                                    <div className="studio-group">
                                        <span className="studio-group-title">Collaboration & Sourcing</span>
                                        <button 
                                            type="button"
                                            className={`studio-item-row ${collabActive ? "active" : ""}`}
                                            onClick={() => {
                                                setIsStudioHubOpen(false);
                                                onOpenCollab && onOpenCollab();
                                            }}
                                        >
                                            <div className="studio-row-icon purple">
                                                <i className="ri-team-line"></i>
                                            </div>
                                            <div className="studio-row-content">
                                                <div className="studio-row-top">
                                                    <span className="studio-row-title">Live Team Collab</span>
                                                    {collabActive ? (
                                                        <span className="status-badge green">CONNECTED</span>
                                                    ) : (
                                                        <span className="status-badge join">JOIN</span>
                                                    )}
                                                </div>
                                                <span className="studio-row-desc">Multi-cursor presence & simultaneous co-editing</span>
                                            </div>
                                        </button>

                                        <button 
                                            type="button"
                                            className="studio-item-row"
                                            onClick={() => {
                                                setIsStudioHubOpen(false);
                                                onOpenBom && onOpenBom();
                                            }}
                                        >
                                            <div className="studio-row-icon blue">
                                                <i className="ri-file-list-3-line"></i>
                                            </div>
                                            <div className="studio-row-content">
                                                <div className="studio-row-top">
                                                    <span className="studio-row-title">Bill of Materials (BOM)</span>
                                                </div>
                                                <span className="studio-row-desc">Automated hardware sourcing, parts list & export</span>
                                            </div>
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="top-divider"></div>

                    {/* Share Circuit Action (Icon Only - No Text) */}
                    <button 
                        type="button"
                        className="top-icon-btn share-btn"
                        onClick={onOpenShare}
                        title="Share Circuit & Generate Copy & Tinker Link"
                    >
                        <i className="ri-share-forward-line"></i>
                    </button>

                    {/* Fork / Copy & Tinker Button (when in shared view) */}
                    {isSharedView && (
                        <button 
                            type="button"
                            className="copy-tinker-top-btn"
                            onClick={onForkProject}
                            title="Copy and Tinker: Fork this circuit into your personal workspace"
                        >
                            <i className="ri-file-copy-2-line"></i>
                            <span>Copy and Tinker</span>
                        </button>
                    )}

                    {/* Active Classroom Assignment Turn-In Pill */}
                    {activeClassSession && (
                        <div className="class-session-top-pill">
                            <div className="class-session-meta">
                                <i className="ri-graduation-cap-fill"></i>
                                <span className="class-session-title">{activeClassSession.activityTitle}</span>
                            </div>
                            <button
                                type="button"
                                className="class-turn-in-btn"
                                onClick={onSubmitClassWork}
                                title="Submit circuit assignment to your educator"
                            >
                                <i className="ri-check-line"></i>
                                <span>Turn In</span>
                            </button>
                        </div>
                    )}

                    <div className="top-divider"></div>

                    {/* Code Bar */}
                    <button 
                        type="button"
                        className={`code-pill-btn ${isCodeOpen ? "active" : ""}`} 
                        onClick={onToggleCodeEditor}
                        title="Toggle Embedded Firmware Editor (Blocks + C++)"
                    >
                        <i className="ri-code-s-slash-line"></i>
                        <span>Code</span>
                        <span className="code-badge">C++</span>
                    </button>

                    {/* Virtual IoT & Network Studio Pill */}
                    <button 
                        type="button"
                        className={`code-pill-btn iot-pill-btn ${isIotDashboardOpen ? "active" : ""}`} 
                        onClick={onOpenIotDashboard}
                        title="Toggle Virtual IoT & Network Studio (WiFi, WebServer, MQTT Cloud)"
                    >
                        <i className="ri-wifi-line"></i>
                        <span>IoT</span>
                        <span className="code-badge cyan">NET</span>
                    </button>

                    {/* Mobile Wi-Fi Remote QR Button */}
                    <button
                        type="button"
                        className="top-icon-btn"
                        onClick={() => window.dispatchEvent(new CustomEvent("twinlab:open_wifi_remote"))}
                        title="Mobile Wi-Fi Remote (Control circuit from phone)"
                        style={{ color: "#34d399" }}
                    >
                        <i className="ri-smartphone-line"></i>
                    </button>

                    {/* Real-Time Bluetooth Terminal Button */}
                    <button
                        type="button"
                        className="top-icon-btn"
                        onClick={() => window.dispatchEvent(new CustomEvent("twinlab:open_bt_terminal"))}
                        title="Bluetooth Terminal (HC-05 / ESP32 BluetoothSerial & Web Bluetooth)"
                        style={{ color: "#38bdf8" }}
                    >
                        <i className="ri-bluetooth-line"></i>
                    </button>

                    <div className="top-divider"></div>

                    {/* Quick Theme Toggle (Icon Only) */}
                    <button 
                        type="button"
                        className="top-icon-btn theme-btn"
                        onClick={toggleTheme}
                        title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    >
                        <i className={isDark ? "ri-sun-line" : "ri-moon-line"}></i>
                    </button>
                </div>
            </div>

            {/* ============================================================
                DEDICATED TOP-RIGHT VIEW SWITCHER BAR (CIRCUIT VS SCHEMATIC)
                Ultra-compact, independent floating bar that does not affect workspace
            ============================================================ */}
            <div className={`dedicated-top-right-view-bar ${isHidden ? "hidden-by-modal" : ""}`}>
                <button 
                    type="button"
                    className={`view-segment-btn ${effectiveViewMode === "simulation" ? "active" : ""}`}
                    onClick={() => {
                        if (onChangeViewMode) onChangeViewMode("simulation");
                        else setInternalViewMode("simulation");
                    }}
                    title="Interactive Circuit Simulation Canvas"
                >
                    <i className="ri-cpu-line"></i>
                    <span>Circuit</span>
                </button>
                <button 
                    type="button"
                    className={`view-segment-btn ${effectiveViewMode === "schematic" ? "active" : ""}`}
                    onClick={() => {
                        if (onChangeViewMode) onChangeViewMode("schematic");
                        else setInternalViewMode("schematic");
                    }}
                    title="Standardized Schematic CAD Diagram"
                >
                    <i className="ri-git-branch-line"></i>
                    <span>Schematic</span>
                </button>
                <button 
                    type="button"
                    className={`view-segment-btn ${effectiveViewMode === "pcb" ? "active" : ""}`}
                    onClick={() => {
                        if (onChangeViewMode) onChangeViewMode("pcb");
                        else setInternalViewMode("pcb");
                    }}
                    title="2-Layer PCB Layout & Gerber Export"
                >
                    <i className="ri-artboard-2-line"></i>
                    <span>PCB</span>
                </button>
                <button 
                    type="button"
                    className={`view-segment-btn ${effectiveViewMode === "arena" ? "active" : ""}`}
                    onClick={() => {
                        if (onChangeViewMode) onChangeViewMode("arena");
                        else setInternalViewMode("arena");
                    }}
                    title="3D Digital Twin Physics Arena"
                >
                    <i className="ri-3d-cube-sphere-line"></i>
                    <span>3D Arena</span>
                </button>
            </div>

            {/* ============================================================
                DYNAMIC CONTEXTUAL PROPERTY INSPECTOR BAR
                (Displays directly below the left top bar whenever Wire, 
                 Resistor, Capacitor, LED, Battery, Potentiometer, Buzzer,
                 Buttons, Switches, Multimeter or MCU is active)
            ============================================================ */}
            <AnimatePresence mode="wait">
                {showInspector && (
                    <motion.div 
                        key={selectedComponent?.id ? `comp-${selectedComponent.id}` : (isWireMode ? "wire-mode" : "wire-sel")}
                        className={`context-property-bar compact-two-row-bar ${isJoystickDragging ? "joystick-focused-mode" : ""} ${isTallComponent && !isBarExpanded ? "is-collapsed" : ""}`}
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    >
                        {selectedComponent ? (
                            <div 
                                className={`inspector-two-rows ${isTallComponent && !isBarExpanded ? "is-clickable-expand" : ""}`}
                                onClick={() => {
                                    if (isTallComponent && !isBarExpanded) {
                                        setIsBarExpanded(true);
                                    }
                                }}
                            >
                                {/* ROW 1: Component Type Badge, Editable Name Box, Quick Actions, and Dropdown Toggle */}
                                <div className="inspector-row-top">
                                    <div className="inspector-type-badge">
                                        <i className={COMPONENT_META[selectedComponent.type]?.icon || "ri-cpu-line"}></i>
                                        <span>{COMPONENT_META[selectedComponent.type]?.label || "Component"}</span>
                                    </div>

                                    <div className="inspector-name-edit-wrap">
                                        <span className="name-prefix">Name</span>
                                        <input
                                            type="text"
                                            className="compact-name-input"
                                            value={editingCompName !== null ? editingCompName : (selectedComponent.designator || selectedComponent.name || "")}
                                            onFocus={() => setEditingCompName(selectedComponent.designator || selectedComponent.name || "")}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setEditingCompName(val);
                                                onUpdateComponent && onUpdateComponent(selectedComponent.id, {
                                                    designator: val,
                                                    name: val
                                                });
                                            }}
                                            onBlur={() => {
                                                setEditingCompName(null);
                                            }}
                                            onKeyDown={(e) => {
                                                e.stopPropagation();
                                                if (e.key === "Enter") {
                                                    e.target.blur();
                                                } else if (e.key === "Escape") {
                                                    setEditingCompName(null);
                                                }
                                            }}
                                            onMouseDown={(e) => e.stopPropagation()}
                                            onClick={(e) => e.stopPropagation()}
                                            placeholder="1"
                                            title="Click to rename component"
                                        />
                                    </div>

                                    <div className="inspector-quick-actions">
                                        <button
                                            type="button"
                                            className="inspector-action-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setPinoutModalComp(selectedComponent);
                                            }}
                                            title="Interactive Pinout & Datasheet"
                                            style={{ color: "#38bdf8" }}
                                        >
                                            <i className="ri-cpu-line"></i>
                                        </button>
                                        {onRotate && (
                                            <button
                                                type="button"
                                                className="inspector-action-btn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onRotate(selectedComponent.id);
                                                }}
                                                title="Rotate 90° (R)"
                                            >
                                                <i className="ri-anticlockwise-2-line"></i>
                                            </button>
                                        )}
                                        {onCopy && (
                                            <button
                                                type="button"
                                                className="inspector-action-btn copy-action"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onCopy(selectedComponent);
                                                }}
                                                title="Duplicate / Copy (Ctrl+D)"
                                            >
                                                <i className="ri-file-copy-line"></i>
                                            </button>
                                        )}
                                        {onDelete && (
                                            <button
                                                type="button"
                                                className="inspector-action-btn delete-action"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onDelete(selectedComponent.id);
                                                }}
                                                title="Delete (Del)"
                                            >
                                                <i className="ri-delete-bin-line"></i>
                                            </button>
                                        )}

                                        {/* Dropdown chevron toggle for motors & tall components */}
                                        {isTallComponent && (
                                            <button
                                                type="button"
                                                className={`inspector-expand-toggle-btn ${isBarExpanded ? "expanded" : ""}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setIsBarExpanded(prev => !prev);
                                                }}
                                                title={isBarExpanded ? "Collapse component controls" : "Expand component controls (Click or Dropdown)"}
                                            >
                                                <i className={isBarExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* ROW 2: Values & Properties with Smooth Collapse/Expand for Motors & Tall components */}
                                <AnimatePresence initial={false}>
                                    {(!isTallComponent || isBarExpanded) && (
                                        <motion.div 
                                            className="inspector-row-bottom"
                                            initial={isTallComponent ? { opacity: 0, height: 0, overflow: "hidden" } : false}
                                            animate={{ opacity: 1, height: "auto", overflow: "visible" }}
                                            exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                                            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                                        >
                                            {/* Resistor */}
                                            {selectedComponent.type === "resistor" && (
                                                <ResistorValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* Capacitor */}
                                            {selectedComponent.type === "capacitor-ceramic" && (
                                                <CapacitorValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* Electrolytic Capacitor */}
                                            {selectedComponent.type === "capacitor-electrolytic" && (
                                                <ElectrolyticCapValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* Transistors & MOSFETs */}
                                            {(selectedComponent.type === "transistor" || 
                                              selectedComponent.type === "transistor-npn" || 
                                              selectedComponent.type === "transistor-pnp" || 
                                              selectedComponent.type === "mosfet-n" || 
                                              selectedComponent.type === "mosfet-p" ||
                                              selectedComponent.type?.includes("transistor") ||
                                              selectedComponent.type?.includes("mosfet")) && (
                                                <TransistorValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* 9V Battery */}
                                            {selectedComponent.type === "battery-9v" && (
                                                <BatteryValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* AA & AAA Battery Pack */}
                                            {(selectedComponent.type === "battery-aa" || selectedComponent.type === "battery-aaa") && (
                                                <AaBatteryValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* Coin Cell (CR2032) */}
                                            {selectedComponent.type === "battery-coin" && (
                                                <div className="inspector-simple-badge-row">
                                                    <i className="ri-copper-coin-line"></i>
                                                    <span>3.0V Lithium Coin Cell (CR2032)</span>
                                                </div>
                                            )}

                                            {/* LCD Screen (16x2 and 20x4) */}
                                            {(selectedComponent.type === "lcd-1602" || selectedComponent.type === "lcd-2004" || selectedComponent.type?.startsWith("lcd")) && (
                                                <LcdValueControl 
                                                    component={selectedComponent} 
                                                    onUpdate={onUpdateComponent} 
                                                />
                                            )}

                                            {/* 0.96" OLED Display (SSD1306 128x64 I2C) */}
                                            {(selectedComponent.type === "oled-ssd1306" || selectedComponent.type?.startsWith("oled")) && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                    <div className="inspector-label-inline">Mode</div>
                                                    <button
                                                        type="button"
                                                        className={`motor-mode-btn ${selectedComponent.oledInverted ? "active" : ""}`}
                                                        onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { oledInverted: !selectedComponent.oledInverted })}
                                                        style={{ padding: "2px 8px", fontSize: 11 }}
                                                    >
                                                        {selectedComponent.oledInverted ? "Inverted" : "Normal"}
                                                    </button>
                                                    <span className="specs-subtext">I2C 0x3C • 128×64</span>
                                                </div>
                                            )}

                                            {/* Brushless Drone Motor (2205 2300KV BLDC) */}
                                            {selectedComponent.type === "motor-bldc" && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                                                    <div className="inspector-label-inline">KV</div>
                                                    <div className="motor-mode-toggle-group">
                                                        {["1000KV", "2300KV", "2600KV"].map(kv => (
                                                            <button
                                                                key={kv}
                                                                type="button"
                                                                className={`motor-mode-btn ${(selectedComponent.kv || "2300KV") === kv ? "active" : ""}`}
                                                                onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { kv })}
                                                                style={{ padding: "2px 6px", fontSize: 10 }}
                                                            >
                                                                {kv}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <div className="inspector-label-inline">Test RPM</div>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="22000"
                                                        step="500"
                                                        value={selectedComponent.rpm || 0}
                                                        onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { rpm: Number(e.target.value) })}
                                                        style={{ width: 90 }}
                                                    />
                                                    <div className="inspector-label-inline">Rotor</div>
                                                    <div className="motor-mode-toggle-group">
                                                        {[
                                                            { id: "propeller", label: "Propeller" },
                                                            { id: "normal", label: "Normal" },
                                                            { id: "helicopter", label: "Heli Wing" }
                                                        ].map(rt => (
                                                            <button
                                                                key={rt.id}
                                                                type="button"
                                                                className={`motor-mode-btn ${(selectedComponent.rotorType || "propeller") === rt.id ? "active" : ""}`}
                                                                onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { rotorType: rt.id })}
                                                                style={{ padding: "2px 6px", fontSize: 10 }}
                                                            >
                                                                {rt.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <span className="specs-subtext">{selectedComponent.rpm || 0} RPM ({Math.round(((selectedComponent.rpm || 0) / 22000) * 850)}g)</span>
                                                </div>
                                            )}

                                            {/* 30A BLDC ESC (Drone Speed Controller) */}
                                            {selectedComponent.type === "esc-30a" && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                    <div className="inspector-label-inline">Throttle</div>
                                                    <input
                                                        type="range"
                                                        min="1000"
                                                        max="2000"
                                                        step="25"
                                                        value={selectedComponent.throttleUs || 1000}
                                                        onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { throttleUs: Number(e.target.value) })}
                                                        style={{ width: 95 }}
                                                    />
                                                    <span className="specs-subtext">{selectedComponent.throttleUs || 1000}µs • 5V BEC</span>
                                                </div>
                                            )}

                                            {/* NEMA 17 Stepper Motor */}
                                            {selectedComponent.type === "motor-stepper" && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                    <div className="inspector-label-inline">Angle</div>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="360"
                                                        step="1.8"
                                                        value={selectedComponent.stepAngle || 0}
                                                        onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { stepAngle: Number(e.target.value) })}
                                                        style={{ width: 85 }}
                                                    />
                                                    <button
                                                        type="button"
                                                        className="motor-mode-btn"
                                                        onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { stepAngle: ((selectedComponent.stepAngle || 0) + 90) % 360 })}
                                                        style={{ padding: "2px 6px", fontSize: 10 }}
                                                    >
                                                        +90°
                                                    </button>
                                                    <span className="specs-subtext">{Math.round(selectedComponent.stepAngle || 0)}° • 1.8°/step</span>
                                                </div>
                                            )}

                                            {/* A4988 Stepper Motor Driver */}
                                            {selectedComponent.type === "driver-a4988" && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                    <div className="inspector-label-inline">Step</div>
                                                    <div className="motor-mode-toggle-group">
                                                        {["Full", "1/2", "1/4", "1/8", "1/16"].map(ms => (
                                                            <button
                                                                key={ms}
                                                                type="button"
                                                                className={`motor-mode-btn ${(selectedComponent.microstep || "1/16") === ms ? "active" : ""}`}
                                                                onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { microstep: ms })}
                                                                style={{ padding: "2px 5px", fontSize: 10 }}
                                                            >
                                                                {ms}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <span className="specs-subtext">2A Max</span>
                                                </div>
                                            )}

                                            {/* 3S 11.1V LiPo Battery Pack */}
                                            {selectedComponent.type === "battery-lipo" && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                    <div className="inspector-label-inline">Pack</div>
                                                    <div className="motor-mode-toggle-group">
                                                        {[
                                                            { label: "2S (7.4V)", v: 7.4 },
                                                            { label: "3S (11.1V)", v: 11.1 },
                                                            { label: "4S (14.8V)", v: 14.8 }
                                                        ].map(pack => (
                                                            <button
                                                                key={pack.label}
                                                                type="button"
                                                                className={`motor-mode-btn ${(selectedComponent.voltage || 11.1) === pack.v ? "active" : ""}`}
                                                                onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { voltage: pack.v })}
                                                                style={{ padding: "2px 6px", fontSize: 10 }}
                                                            >
                                                                {pack.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <span className="specs-subtext">2200mAh 45C</span>
                                                </div>
                                            )}

                                            {/* MPU-6050 6-Axis Gyro + Accelerometer */}
                                            {selectedComponent.type === "sensor-mpu6050" && (
                                                <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                                                    <div className="inspector-label-inline">Pitch</div>
                                                    <input
                                                        type="range"
                                                        min="-90"
                                                        max="90"
                                                        step="1"
                                                        value={selectedComponent.pitch || 0}
                                                        onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { pitch: Number(e.target.value) })}
                                                        style={{ width: 65 }}
                                                    />
                                                    <span className="specs-subtext">{selectedComponent.pitch || 0}°</span>
                                                    <div className="inspector-label-inline">Roll</div>
                                                    <input
                                                        type="range"
                                                        min="-90"
                                                        max="90"
                                                        step="1"
                                                        value={selectedComponent.roll || 0}
                                                        onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { roll: Number(e.target.value) })}
                                                        style={{ width: 65 }}
                                                    />
                                                    <span className="specs-subtext">{selectedComponent.roll || 0}°</span>
                                                    <button
                                                        type="button"
                                                        className="motor-mode-btn"
                                                        onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { pitch: 0, roll: 0 })}
                                                        style={{ padding: "2px 6px", fontSize: 10 }}
                                                    >
                                                        Level
                                                    </button>
                                                </div>
                                            )}

                                            {/* MCU Boards Info Badge */}
                                            {["arduino-uno", "arduino-mega", "arduino-nano", "esp32", "esp32-devkit", "esp32-s3", "esp8266-nodemcu", "rpi-pico", "stm32-nucleo", "stm32-blue-pill", "stm32-bluepill", "stm32-black-pill", "nxp-lpc1768", "ti-tiva-c", "ti-msp430", "pic18f4550", "nordic-nrf52840", "attiny85", "teensy-41"].includes(selectedComponent.type) && (
                                                <div className="inspector-simple-badge-row">
                                                    <i className="ri-cpu-line"></i>
                                                    <span>
                                                        {selectedComponent.type === "nxp-lpc1768" ? "ARM Cortex-M3 • 96MHz • 3.3V" :
                                                         selectedComponent.type === "ti-tiva-c" ? "ARM Cortex-M4F • 80MHz • 3.3V" :
                                                         selectedComponent.type === "ti-msp430" ? "16-Bit RISC • 16MHz • 3.3V" :
                                                         selectedComponent.type === "pic18f4550" ? "8-Bit PIC • 48MHz • 5.0V" :
                                                         selectedComponent.type === "nordic-nrf52840" ? "ARM Cortex-M4F • BLE 5.4 • 3.3V" :
                                                         selectedComponent.type === "teensy-41" ? "ARM Cortex-M7 • 600MHz • 3.3V" :
                                                         selectedComponent.type === "attiny85" ? "8-Bit AVR • 8MHz • 5.0V" :
                                                         selectedComponent.type?.includes("esp8266") ? "Tensilica L106 • WiFi • 3.3V" :
                                                         selectedComponent.type?.includes("esp32") ? "Dual-Core Xtensa • WiFi/BLE • 3.3V" :
                                                         selectedComponent.type?.includes("stm32") ? "ARM Cortex-M3/M4 • 72-180MHz • 3.3V" :
                                                         selectedComponent.type?.includes("pico") ? "RP2040 Dual M0+ • 133MHz • 3.3V" :
                                                         "AVR ATmega • 16MHz • 5.0V"}
                                                    </span>
                                                </div>
                                            )}

                                            {/* DC Motor & Yellow Geared Motor */}
                                            {(selectedComponent.type === "motor-dc" || selectedComponent.type === "motor-geared") && (
                                                <MotorValueControl 
                                                    component={selectedComponent}
                                                    onUpdate={onUpdateComponent}
                                                    onJoystickDragChange={setIsJoystickDragging}
                                                />
                                            )}

                                    {/* Micro Servo SG90 */}
                                    {selectedComponent.type === "servo-sg90" && (
                                        <ServoValueControl 
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* Ultrasonic Distance Sensor HC-SR04 */}
                                    {(selectedComponent.type === "sensor-ultrasonic" || selectedComponent.type?.includes("ultrasonic")) && (
                                        <UltrasonicValueControl 
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* PIR Motion Sensor */}
                                    {(selectedComponent.type === "sensor-pir" || selectedComponent.type?.includes("pir")) && (
                                        <PirValueControl 
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* Photoresistor / Light Sensor (LDR) */}
                                    {(selectedComponent.type === "photoresistor" || selectedComponent.type === "sensor-light") && (
                                        <PhotoresistorValueControl
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* TMP36 Temperature Sensor */}
                                    {(selectedComponent.type === "sensor-temp" || selectedComponent.type === "sensor-temperature" || selectedComponent.type === "sensor-tmp36") && (
                                        <TempSensorValueControl
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* Soil Moisture Sensor */}
                                    {(selectedComponent.type === "sensor-soil" || selectedComponent.type === "sensor-soil-moisture") && (
                                        <SoilValueControl
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* L298N Dual Motor Driver Module */}
                                    {selectedComponent.type === "module-l298n" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <div className="inspector-label-inline" style={{ fontSize: 11, color: "#94a3b8" }}>5V Jumper:</div>
                                            <button
                                                className={`motor-mode-btn ${selectedComponent.jumper5v !== false ? "active" : ""}`}
                                                onClick={() => onUpdateComponent(selectedComponent.id, { jumper5v: selectedComponent.jumper5v === false })}
                                                style={{ padding: "2px 8px", fontSize: 11 }}
                                            >
                                                {selectedComponent.jumper5v !== false ? "Enabled (+5V Out)" : "Disabled (External 5V)"}
                                            </button>
                                        </div>
                                    )}

                                    {/* L293D Arduino Motor Shield */}
                                    {selectedComponent.type === "shield-l293d" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <div className="inspector-label-inline" style={{ fontSize: 11, color: "#94a3b8" }}>Channels:</div>
                                            <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "monospace" }}>M1, M2, M3, M4 (4 DC / 2 Stepper + 2 Servos)</span>
                                        </div>
                                    )}

                                    {/* Logic Gates (DIP-14) */}
                                    {selectedComponent.type?.startsWith("ic-") && selectedComponent.type !== "ic-555" && selectedComponent.type !== "ic-lm358" && (
                                        <IcLogicGateControl
                                            component={selectedComponent}
                                            onUpdate={onUpdateComponent}
                                        />
                                    )}

                                    {/* NE555 Timer IC */}
                                    {selectedComponent.type === "ic-555" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Freq (Hz):</span>
                                            <input
                                                type="range"
                                                min="1"
                                                max="50"
                                                value={selectedComponent.frequencyHz ?? 2}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { frequencyHz: Number(e.target.value) })}
                                                style={{ width: 85 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "monospace" }}>{selectedComponent.frequencyHz ?? 2} Hz</span>
                                        </div>
                                    )}

                                    {/* LM358 Dual Op-Amp */}
                                    {selectedComponent.type === "ic-lm358" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-pulse-line"></i>
                                            <span>Dual Op-Amp • 3–32V • 8-Pin DIP</span>
                                        </div>
                                    )}

                                    {/* Variable Bench DC Power Supply — All Functions */}
                                    {selectedComponent.type === "dc-supply" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                                            <button
                                                type="button"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { isOn: selectedComponent.isOn === false })}
                                                style={{
                                                    padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                                                    border: "1px solid " + (selectedComponent.isOn !== false ? "#22c55e" : "#64748b"),
                                                    background: selectedComponent.isOn !== false ? "rgba(34,197,94,0.18)" : "rgba(100,116,139,0.2)",
                                                    color: selectedComponent.isOn !== false ? "#4ade80" : "#cbd5e1"
                                                }}
                                            >{selectedComponent.isOn !== false ? "ON" : "OFF"}</button>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>V:</span>
                                            <input
                                                type="range"
                                                min="0"
                                                max="30"
                                                step="0.5"
                                                value={selectedComponent.voltage ?? 12}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { voltage: Number(e.target.value) })}
                                                style={{ width: 78 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#22d3ee", fontFamily: "monospace" }}>{Number(selectedComponent.voltage ?? 12).toFixed(1)}V</span>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>I-Lim:</span>
                                            <input
                                                type="range"
                                                min="0.1"
                                                max="5"
                                                step="0.1"
                                                value={selectedComponent.currentLimit ?? 2}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { currentLimit: Number(e.target.value) })}
                                                style={{ width: 64 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#34d399", fontFamily: "monospace" }}>{Number(selectedComponent.currentLimit ?? 2).toFixed(1)}A</span>
                                        </div>
                                    )}

                                    {/* Function Generator — All Functions */}
                                    {selectedComponent.type === "function-generator" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                                            <button
                                                type="button"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { isOn: selectedComponent.isOn === false })}
                                                style={{
                                                    padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                                                    border: "1px solid " + (selectedComponent.isOn !== false ? "#22c55e" : "#64748b"),
                                                    background: selectedComponent.isOn !== false ? "rgba(34,197,94,0.18)" : "rgba(100,116,139,0.2)",
                                                    color: selectedComponent.isOn !== false ? "#4ade80" : "#cbd5e1"
                                                }}
                                            >{selectedComponent.isOn !== false ? "ON" : "OFF"}</button>
                                            {["square", "sine", "triangle"].map(wf => (
                                                <button
                                                    key={wf}
                                                    type="button"
                                                    onClick={() => onUpdateComponent(selectedComponent.id, { waveform: wf })}
                                                    style={{
                                                        padding: "3px 7px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, cursor: "pointer", textTransform: "capitalize",
                                                        border: "1px solid " + ((selectedComponent.waveform || "sine") === wf ? "#38bdf8" : "#475569"),
                                                        background: (selectedComponent.waveform || "sine") === wf ? "rgba(56,189,248,0.2)" : "transparent",
                                                        color: (selectedComponent.waveform || "sine") === wf ? "#38bdf8" : "#cbd5e1"
                                                    }}
                                                >{wf}</button>
                                            ))}
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Freq:</span>
                                            <input
                                                type="range"
                                                min="1"
                                                max="5000"
                                                step="10"
                                                value={selectedComponent.frequencyHz ?? 1000}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { frequencyHz: Number(e.target.value) })}
                                                style={{ width: 68 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#facc15", fontFamily: "monospace" }}>{selectedComponent.frequencyHz ?? 1000}Hz</span>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Vpp:</span>
                                            <input
                                                type="range"
                                                min="0.5"
                                                max="20"
                                                step="0.5"
                                                value={selectedComponent.amplitudeVpp ?? 5}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { amplitudeVpp: Number(e.target.value) })}
                                                style={{ width: 55 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#22d3ee", fontFamily: "monospace" }}>{Number(selectedComponent.amplitudeVpp ?? 5).toFixed(1)}V</span>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Off:</span>
                                            <input
                                                type="range"
                                                min="-10"
                                                max="10"
                                                step="0.5"
                                                value={selectedComponent.dcOffsetV ?? 2.5}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { dcOffsetV: Number(e.target.value) })}
                                                style={{ width: 55 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#34d399", fontFamily: "monospace" }}>{Number(selectedComponent.dcOffsetV ?? 2.5).toFixed(1)}V</span>
                                        </div>
                                    )}

                                    {/* Bench Oscilloscope — All Functions */}
                                    {selectedComponent.type === "oscilloscope-bench" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                                            <button
                                                type="button"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { isRunning: selectedComponent.isRunning === false })}
                                                style={{
                                                    padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                                                    border: "1px solid " + (selectedComponent.isRunning !== false ? "#22c55e" : "#f59e0b"),
                                                    background: selectedComponent.isRunning !== false ? "rgba(34,197,94,0.18)" : "rgba(245,158,11,0.18)",
                                                    color: selectedComponent.isRunning !== false ? "#4ade80" : "#fbbf24"
                                                }}
                                            >{selectedComponent.isRunning !== false ? "● RUN" : "❚❚ HOLD"}</button>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Time/Div:</span>
                                            <select
                                                value={selectedComponent.timeDivMs ?? 10}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { timeDivMs: Number(e.target.value) })}
                                                style={{ background: "#0f172a", color: "#e2e8f0", border: "1px solid #475569", borderRadius: 6, padding: "2px 6px", fontSize: 11 }}
                                            >
                                                {[0.1, 0.2, 0.5, 1, 2, 5, 10, 50, 100, 500].map(t => (
                                                    <option key={t} value={t}>{t < 1 ? `${Math.round(t * 1000)} µs` : `${t} ms`}</option>
                                                ))}
                                            </select>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>V/Div:</span>
                                            <select
                                                value={selectedComponent.voltsDiv ?? 2}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { voltsDiv: Number(e.target.value) })}
                                                style={{ background: "#0f172a", color: "#38bdf8", border: "1px solid #475569", borderRadius: 6, padding: "2px 6px", fontSize: 11 }}
                                            >
                                                {[0.5, 1, 2, 5, 10].map(v => <option key={v} value={v}>{v} V</option>)}
                                            </select>
                                            {["DC", "AC", "GND"].map(cpl => (
                                                <button
                                                    key={cpl}
                                                    type="button"
                                                    onClick={() => onUpdateComponent(selectedComponent.id, { coupling: cpl })}
                                                    style={{
                                                        padding: "3px 6px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, cursor: "pointer",
                                                        border: "1px solid " + ((selectedComponent.coupling || "DC") === cpl ? "#a78bfa" : "#475569"),
                                                        background: (selectedComponent.coupling || "DC") === cpl ? "rgba(167,139,250,0.2)" : "transparent",
                                                        color: (selectedComponent.coupling || "DC") === cpl ? "#c4b5fd" : "#cbd5e1"
                                                    }}
                                                >{cpl}</button>
                                            ))}
                                            <button
                                                type="button"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { triggerEdge: (selectedComponent.triggerEdge || "rising") === "rising" ? "falling" : "rising" })}
                                                style={{ padding: "3px 7px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, cursor: "pointer", border: "1px solid #facc15", background: "rgba(250,204,21,0.14)", color: "#facc15" }}
                                            >Trig {(selectedComponent.triggerEdge || "rising") === "rising" ? "↑" : "↓"}</button>
                                        </div>
                                    )}

                                    {/* DHT22 Temp & Humidity */}
                                    {selectedComponent.type === "sensor-dht22" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Temp:</span>
                                            <input
                                                type="range"
                                                min="-20"
                                                max="80"
                                                value={selectedComponent.temperature ?? 24}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { temperature: Number(e.target.value) })}
                                                style={{ width: 70 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#f59e0b", fontFamily: "monospace" }}>{selectedComponent.temperature ?? 24}°C</span>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Hum:</span>
                                            <input
                                                type="range"
                                                min="0"
                                                max="100"
                                                value={selectedComponent.humidity ?? 55}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { humidity: Number(e.target.value) })}
                                                style={{ width: 70 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "monospace" }}>{selectedComponent.humidity ?? 55}%</span>
                                        </div>
                                    )}

                                    {/* MQ-2 Gas & Smoke Sensor */}
                                    {selectedComponent.type === "sensor-mq2" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Gas PPM:</span>
                                            <input
                                                type="range"
                                                min="50"
                                                max="1000"
                                                step="10"
                                                value={selectedComponent.gasPpm ?? 180}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { gasPpm: Number(e.target.value) })}
                                                style={{ width: 95 }}
                                            />
                                            <span style={{ fontSize: 11, color: (selectedComponent.gasPpm ?? 180) > 400 ? "#ef4444" : "#22c55e", fontFamily: "monospace" }}>{selectedComponent.gasPpm ?? 180} PPM</span>
                                        </div>
                                    )}

                                    {/* KY-026 IR Flame Sensor */}
                                    {selectedComponent.type === "sensor-flame" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>IR Flame:</span>
                                            <input
                                                type="range"
                                                min="0"
                                                max="100"
                                                step="5"
                                                value={selectedComponent.flameLevel ?? 15}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { flameLevel: Number(e.target.value) })}
                                                style={{ width: 95 }}
                                            />
                                            <span style={{ fontSize: 11, color: (selectedComponent.flameLevel ?? 15) >= 50 ? "#f97316" : "#22c55e", fontFamily: "monospace" }}>
                                                {(selectedComponent.flameLevel ?? 15) >= 50 ? "FIRE!" : `${selectedComponent.flameLevel ?? 15}%`}
                                            </span>
                                        </div>
                                    )}

                                    {/* TCRT5000 IR Line Sensor */}
                                    {selectedComponent.type === "sensor-ir-line" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Surface:</span>
                                            <button
                                                type="button"
                                                className={`motor-mode-btn ${!selectedComponent.onBlackLine ? "active" : ""}`}
                                                onClick={() => onUpdateComponent(selectedComponent.id, { onBlackLine: false })}
                                                style={{ padding: "2px 8px", fontSize: 11 }}
                                            >
                                                White Track
                                            </button>
                                            <button
                                                type="button"
                                                className={`motor-mode-btn ${selectedComponent.onBlackLine ? "active" : ""}`}
                                                onClick={() => onUpdateComponent(selectedComponent.id, { onBlackLine: true })}
                                                style={{ padding: "2px 8px", fontSize: 11 }}
                                            >
                                                Black Line
                                            </button>
                                        </div>
                                    )}

                                    {/* RC522 RFID UID */}
                                    {selectedComponent.type === "rfid-rc522" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Card UID:</span>
                                            <input
                                                type="text"
                                                value={selectedComponent.rfidUid || "A1:B2:C3:D4"}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { rfidUid: e.target.value })}
                                                style={{ width: 92, padding: "2px 6px", fontSize: 11, fontFamily: "monospace", background: "#0f172a", color: "#38bdf8", border: "1px solid #334155", borderRadius: 5 }}
                                            />
                                            <button
                                                type="button"
                                                className="motor-mode-btn active"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { rfidTapAt: Date.now() })}
                                                style={{ padding: "2px 8px", fontSize: 11 }}
                                            >
                                                Tap Card
                                            </button>
                                        </div>
                                    )}

                                    {/* NEO-6M GPS Coordinates */}
                                    {selectedComponent.type === "gps-neo6m" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Lat:</span>
                                            <input
                                                type="number"
                                                step="0.001"
                                                value={selectedComponent.gpsLat ?? 17.385}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { gpsLat: Number(e.target.value) })}
                                                style={{ width: 66, padding: "2px 5px", fontSize: 11, fontFamily: "monospace", background: "#0f172a", color: "#38bdf8", border: "1px solid #334155", borderRadius: 5 }}
                                            />
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Lon:</span>
                                            <input
                                                type="number"
                                                step="0.001"
                                                value={selectedComponent.gpsLon ?? 78.4867}
                                                onChange={(e) => onUpdateComponent(selectedComponent.id, { gpsLon: Number(e.target.value) })}
                                                style={{ width: 66, padding: "2px 5px", fontSize: 11, fontFamily: "monospace", background: "#0f172a", color: "#38bdf8", border: "1px solid #334155", borderRadius: 5 }}
                                            />
                                        </div>
                                    )}

                                    {/* LED */}
                                    {(selectedComponent.type === "led" || selectedComponent.type === "led-red" || selectedComponent.type === "led-green") && (
                                        <div className="inspector-led-controls">
                                            <div className="inspector-label-inline">Color</div>
                                            <div className="wire-color-swatches compact-swatches">
                                                {[
                                                    { name: "Red", color: "#ef4444" },
                                                    { name: "Green", color: "#10b981" },
                                                    { name: "Blue", color: "#3b82f6" },
                                                    { name: "Yellow", color: "#eab308" },
                                                    { name: "Orange", color: "#f97316" },
                                                    { name: "White", color: "#ffffff" }
                                                ].map((c) => (
                                                    <button
                                                        key={c.name}
                                                        type="button"
                                                        className={`color-swatch-btn ${(selectedComponent.color === c.color) ? "active" : ""}`}
                                                        style={{ "--swatch-color": c.color }}
                                                        onClick={() => {
                                                            onUpdateComponent && onUpdateComponent(selectedComponent.id, {
                                                                color: c.color,
                                                                name: `5mm LED (${c.name})`
                                                            });
                                                        }}
                                                        title={c.name}
                                                    />
                                                ))}
                                            </div>
                                            <span className="specs-subtext">2.05V • 25mA</span>
                                        </div>
                                    )}

                                    {/* Slide Switch */}
                                    {(selectedComponent.type === "switch-spdt" || selectedComponent.type === "slide-switch") && (
                                        <div className="inspector-switch-controls">
                                            <div className="switch-toggle-pill">
                                                <button 
                                                    type="button"
                                                    className={`switch-side-btn ${selectedComponent.switchState !== "right" ? "active" : ""}`}
                                                    onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { switchState: "left" })}
                                                >
                                                    Left (1 - C)
                                                </button>
                                                <button 
                                                    type="button"
                                                    className={`switch-side-btn ${selectedComponent.switchState === "right" ? "active" : ""}`}
                                                    onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { switchState: "right" })}
                                                >
                                                    Right (2 - C)
                                                </button>
                                            </div>
                                            <span className="specs-subtext">SPDT</span>
                                        </div>
                                    )}

                                    {/* Potentiometer */}
                                    {selectedComponent.type === "potentiometer" && (
                                        <PotentiometerValueControl 
                                            component={selectedComponent} 
                                            onUpdate={onUpdateComponent} 
                                        />
                                    )}

                                    {/* Buzzer */}
                                    {selectedComponent.type === "buzzer" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-volume-up-line"></i>
                                            <span>3V-12V • 2.4kHz Active Audio</span>
                                        </div>
                                    )}

                                    {/* Pushbutton */}
                                    {(selectedComponent.type === "button" || selectedComponent.type === "pushbutton" || selectedComponent.type === "push-button") && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-radio-button-line"></i>
                                            <span>Tactile Momentary SPST</span>
                                        </div>
                                    )}

                                    {/* Solar Cell Panel */}
                                    {selectedComponent.type === "solar-panel" && (() => {
                                        const sun = selectedComponent.sunlight != null ? Number(selectedComponent.sunlight) : 80;
                                        const outV = ((sun / 100) * 6.0).toFixed(1);
                                        return (
                                            <div className="inspector-inline-control-group" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                <span style={{ fontSize: 11, color: "#facc15", fontWeight: 700, fontFamily: "monospace" }}>☀️ {sun}% ({outV}V)</span>
                                                <input
                                                    type="range" min="0" max="100" value={sun}
                                                    onChange={(e) => {
                                                        const pct = Number(e.target.value);
                                                        onUpdateComponent && onUpdateComponent(selectedComponent.id, { sunlight: pct, voltage: Number(((pct / 100) * 6.0).toFixed(2)) });
                                                    }}
                                                    style={{ width: 90, accentColor: "#facc15" }}
                                                />
                                            </div>
                                        );
                                    })()}

                                    {/* Incandescent Light Bulb */}
                                    {selectedComponent.type === "light-bulb" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-lightbulb-flash-line"></i>
                                            <span>6V–12V • 48Ω Filament</span>
                                        </div>
                                    )}

                                    {/* NeoPixel Ring 12-LED / Strip 8-LED */}
                                    {(selectedComponent.type === "neopixel-ring" || selectedComponent.type === "neopixel-strip") && (
                                        <div className="inspector-led-controls">
                                            <div className="inspector-label-inline">Preset</div>
                                            <div className="wire-color-swatches compact-swatches">
                                                {[
                                                    { name: "Red", color: "#ef4444" },
                                                    { name: "Green", color: "#22c55e" },
                                                    { name: "Blue", color: "#3b82f6" },
                                                    { name: "Cyan", color: "#06b6d4" },
                                                    { name: "Purple", color: "#a855f7" },
                                                    { name: "White", color: "#ffffff" }
                                                ].map((c) => (
                                                    <button
                                                        key={c.name}
                                                        type="button"
                                                        className="color-swatch-btn"
                                                        style={{ "--swatch-color": c.color }}
                                                        onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { neopixelColors: Array(selectedComponent.type === "neopixel-strip" ? 8 : 12).fill(c.color) })}
                                                        title={`Set All ${c.name}`}
                                                    />
                                                ))}
                                            </div>
                                            <span className="specs-subtext">{selectedComponent.type === "neopixel-strip" ? "8× WS2812B Strip" : "12× WS2812B"}</span>
                                        </div>
                                    )}

                                    {/* 4-Digit 7-Segment Display */}
                                    {selectedComponent.type === "seven-seg-4digit" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Text:</span>
                                            <input
                                                type="text"
                                                maxLength={5}
                                                className="inspector-name-input"
                                                style={{ width: 64, textAlign: "center", fontFamily: "monospace" }}
                                                value={selectedComponent.segText || ""}
                                                onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { segText: e.target.value })}
                                                placeholder="12:34"
                                            />
                                            <span className="specs-subtext">TM1637</span>
                                        </div>
                                    )}

                                    {/* IR Remote Control */}
                                    {selectedComponent.type === "ir-remote" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-remote-control-line"></i>
                                            <span>NEC 38kHz • Key: {selectedComponent.lastIrKey || "--"} {selectedComponent.lastIrCode ? `(${selectedComponent.lastIrCode})` : ""}</span>
                                        </div>
                                    )}

                                    {/* Keypad 4x4 */}
                                    {selectedComponent.type === "keypad-4x4" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-grid-line"></i>
                                            <span>4×4 Matrix • Last Key: {selectedComponent.lastKeypadKey || "--"}</span>
                                        </div>
                                    )}

                                    {/* Force Sensor FSR */}
                                    {selectedComponent.type === "sensor-force" && (() => {
                                        const f = selectedComponent.force != null ? Number(selectedComponent.force) : 2.5;
                                        return (
                                            <div className="inspector-inline-control-group" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "monospace", fontWeight: 700 }}>{f.toFixed(1)} N</span>
                                                <input
                                                    type="range" min="0" max="10" step="0.5" value={f}
                                                    onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { force: Number(e.target.value) })}
                                                    style={{ width: 84, accentColor: "#38bdf8" }}
                                                />
                                            </div>
                                        );
                                    })()}

                                    {/* Flex Sensor */}
                                    {selectedComponent.type === "sensor-flex" && (() => {
                                        const b = selectedComponent.bendAngle != null ? Number(selectedComponent.bendAngle) : 15;
                                        return (
                                            <div className="inspector-inline-control-group" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                <span style={{ fontSize: 11, color: "#fbbf24", fontFamily: "monospace", fontWeight: 700 }}>{b}° flex</span>
                                                <input
                                                    type="range" min="0" max="90" step="5" value={b}
                                                    onChange={(e) => onUpdateComponent && onUpdateComponent(selectedComponent.id, { bendAngle: Number(e.target.value) })}
                                                    style={{ width: 84, accentColor: "#f59e0b" }}
                                                />
                                            </div>
                                        );
                                    })()}

                                    {/* RGB LED */}
                                    {selectedComponent.type === "led-rgb" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-lightbulb-line"></i>
                                            <span>Common Cathode (R, GND, G, B)</span>
                                        </div>
                                    )}

                                    {/* Relay SPDT */}
                                    {selectedComponent.type === "relay-spdt" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-toggle-fill"></i>
                                            <span>5V DC Coil • 10A NC/COM/NO</span>
                                        </div>
                                    )}

                                    {/* DIP Switch 6-Pos */}
                                    {selectedComponent.type === "dip-switch-6" && (() => {
                                        const states = Array.isArray(selectedComponent.dipStates) ? selectedComponent.dipStates : [false, false, false, false, false, false];
                                        return (
                                            <div className="inspector-inline-control-group" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                                {states.map((isOn, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        onClick={() => {
                                                            const next = [...states];
                                                            next[idx] = !next[idx];
                                                            onUpdateComponent && onUpdateComponent(selectedComponent.id, { dipStates: next });
                                                        }}
                                                        style={{
                                                            padding: "2px 6px",
                                                            borderRadius: 4,
                                                            border: "1px solid rgba(255,255,255,0.18)",
                                                            background: isOn ? "#dc2626" : "#0f172a",
                                                            color: "#f8fafc",
                                                            fontSize: 10,
                                                            fontWeight: 700,
                                                            cursor: "pointer"
                                                        }}
                                                        title={`Toggle SW${idx + 1}`}
                                                    >
                                                        {idx + 1}
                                                    </button>
                                                ))}
                                            </div>
                                        );
                                    })()}

                                    {/* Vibration Motor */}
                                    {selectedComponent.type === "motor-vibration" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-pulse-line"></i>
                                            <span>3V–5V DC • 75mA ERM Haptic</span>
                                        </div>
                                    )}

                                    {/* Inductor */}
                                    {selectedComponent.type === "inductor" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                            {["100µH", "1mH", "10mH", "100mH"].map((val) => {
                                                const active = (selectedComponent.inductance || "1mH") === val;
                                                return (
                                                    <button
                                                        key={val}
                                                        type="button"
                                                        className={`motor-mode-btn ${active ? "active" : ""}`}
                                                        onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { inductance: val, name: `Inductor (${val})` })}
                                                        style={{ padding: "2px 6px", fontSize: 10 }}
                                                    >
                                                        {val}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* FPV / ESP32-CAM Camera */}
                                    {selectedComponent.type === "camera-fpv" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-camera-lens-line"></i>
                                            <span>OV2640 • 120° FPV • 30FPS</span>
                                        </div>
                                    )}

                                    {/* MicroSD Logger */}
                                    {selectedComponent.type === "module-microsd" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-sd-card-line"></i>
                                            <span>SPI SD • {Array.isArray(selectedComponent.sdLogs) ? selectedComponent.sdLogs.length : 0} logged lines</span>
                                        </div>
                                    )}

                                    {/* MAX7219 8x8 Matrix */}
                                    {selectedComponent.type === "led-matrix-max7219" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-grid-fill"></i>
                                            <span>SPI 8×8 Red LED • MAX7219</span>
                                        </div>
                                    )}

                                    {/* SPST Toggle Switch */}
                                    {selectedComponent.type === "switch-spst" && (
                                        <div className="inspector-switch-controls">
                                            <button
                                                type="button"
                                                className={`motor-mode-btn ${selectedComponent.isOn ? "active" : ""}`}
                                                onClick={() => onUpdateComponent && onUpdateComponent(selectedComponent.id, { isOn: !selectedComponent.isOn })}
                                                style={{ padding: "2px 10px", fontSize: 11 }}
                                            >
                                                {selectedComponent.isOn ? "ON (Closed)" : "OFF (Open)"}
                                            </button>
                                            <span className="specs-subtext">SPST Toggle</span>
                                        </div>
                                    )}

                                    {/* Diode */}
                                    {(selectedComponent.type === "diode" || selectedComponent.type === "diode-1n4007" || selectedComponent.type === "diode-1n4148") && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-arrow-right-s-line"></i>
                                            <span>
                                                {selectedComponent.type === "diode-1n4148"
                                                    ? "1N4148 Signal • 0.7V Vf • 200mA • 4ns"
                                                    : "1N4007 Rectifier • 0.7V Vf • 1A"}
                                            </span>
                                        </div>
                                    )}

                                    {/* Rotary Encoder (KY-040) */}
                                    {selectedComponent.type === "rotary-encoder" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Steps:</span>
                                            <button
                                                type="button"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { value: (selectedComponent.value ?? 0) - 1 })}
                                                style={{ padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #475569", background: "rgba(30,41,59,0.8)", color: "#e2e8f0", cursor: "pointer" }}
                                            >↺ -1</button>
                                            <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "monospace", minWidth: 28, textAlign: "center" }}>{selectedComponent.value ?? 0}</span>
                                            <button
                                                type="button"
                                                onClick={() => onUpdateComponent(selectedComponent.id, { value: (selectedComponent.value ?? 0) + 1 })}
                                                style={{ padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #475569", background: "rgba(30,41,59,0.8)", color: "#e2e8f0", cursor: "pointer" }}
                                            >+1 ↻</button>
                                            <span className="specs-subtext">20 PPR</span>
                                        </div>
                                    )}

                                    {/* Wireless & Bus Modules */}
                                    {selectedComponent.type === "module-lora" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-wireless-charging-line"></i>
                                            <span>SX1278 LoRa • 433/915 MHz • SPI • 3.3V</span>
                                        </div>
                                    )}
                                    {selectedComponent.type === "module-nrf24" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-base-station-line"></i>
                                            <span>nRF24L01+ • 2.4 GHz ISM • SPI • 3.3V</span>
                                        </div>
                                    )}
                                    {selectedComponent.type === "module-can" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-route-line"></i>
                                            <span>MCP2515 CAN Bus • 500 kbps • SPI</span>
                                        </div>
                                    )}
                                    {selectedComponent.type === "module-bluetooth" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-bluetooth-line"></i>
                                            <span>HC-05 Bluetooth • 9600 bps • UART</span>
                                        </div>
                                    )}

                                    {/* Relay */}
                                    {selectedComponent.type === "relay" && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-toggle-fill"></i>
                                            <span>5V Coil • SPDT 10A 250VAC</span>
                                        </div>
                                    )}

                                    {/* Transistors & MOSFETs */}
                                    {(selectedComponent.type === "transistor" || selectedComponent.type === "transistor-npn" || selectedComponent.type === "transistor-pnp" || selectedComponent.type === "mosfet-n") && (
                                        <div className="inspector-simple-badge-row">
                                            <i className="ri-git-commit-line"></i>
                                            <span>
                                                {selectedComponent.type === "mosfet-n" ? "IRF540N N-Channel MOSFET • 33A 100V" :
                                                 selectedComponent.type === "transistor-pnp" ? "2N3906 PNP BJT • E-B-C" :
                                                 "2N2222 NPN BJT • E-B-C"}
                                            </span>
                                        </div>
                                    )}

                                    {/* Breadboard Tint (Close to White Shades) */}
                                    {selectedComponent.type?.startsWith("breadboard") && (
                                        <div className="inspector-bb-controls">
                                            <div className="inspector-label-inline">
                                                <i className="ri-palette-line"></i>
                                                <span>Body Tint</span>
                                            </div>
                                            <div className="wire-color-swatches compact-swatches bb-color-swatches">
                                                {BREADBOARD_COLORS.map((c) => (
                                                    <button
                                                        key={c.name}
                                                        type="button"
                                                        className={`color-swatch-btn ${((selectedComponent.color || "#f1f3f6") === c.color) ? "active" : ""}`}
                                                        style={{ 
                                                            "--swatch-color": c.color,
                                                            border: `1.5px solid ${c.border}`
                                                        }}
                                                        onClick={() => {
                                                            onUpdateComponent && onUpdateComponent(selectedComponent.id, {
                                                                color: c.color
                                                            });
                                                        }}
                                                        title={`${c.name} (${c.color})`}
                                                    />
                                                ))}
                                            </div>
                                            <span className="specs-subtext">
                                                {selectedComponent.type === "breadboard-mini" ? "Mini 170" :
                                                 selectedComponent.type === "breadboard-full" ? "Full 830" :
                                                 "Half 400"}
                                            </span>
                                        </div>
                                    )}

                                    {/* Multimeter — All Functions */}
                                    {selectedComponent.type === "multimeter" && (
                                        <div className="inspector-inline-control-group" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                                            {[
                                                { id: "voltage", label: "V⎓ Volt" },
                                                { id: "current", label: "mA Curr" },
                                                { id: "resistance", label: "Ω Res" },
                                                { id: "continuity", label: "•))) Cont" }
                                            ].map(m => (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => onUpdateComponent(selectedComponent.id, { mode: m.id })}
                                                    style={{
                                                        padding: "3px 8px", borderRadius: 6, fontSize: 10.5, fontWeight: 700, cursor: "pointer",
                                                        border: "1px solid " + ((selectedComponent.mode || "voltage") === m.id ? "#facc15" : "#475569"),
                                                        background: (selectedComponent.mode || "voltage") === m.id ? "rgba(250,204,21,0.2)" : "transparent",
                                                        color: (selectedComponent.mode || "voltage") === m.id ? "#fde047" : "#cbd5e1"
                                                    }}
                                                >{m.label}</button>
                                            ))}
                                        </div>
                                    )}

                                    {/* MCU Edit Firmware Button (All 19 MCUs) */}
                                    {["arduino-uno", "arduino-mega", "arduino-nano", "esp32", "esp32-devkit", "esp32-s3", "esp8266-nodemcu", "rpi-pico", "stm32-nucleo", "stm32-blue-pill", "stm32-bluepill", "stm32-black-pill", "nxp-lpc1768", "ti-tiva-c", "ti-msp430", "pic18f4550", "nordic-nrf52840", "attiny85", "teensy-41"].includes(selectedComponent.type) && (
                                        <div className="inspector-mcu-row">
                                            <button
                                                type="button"
                                                className="edit-firmware-pill-btn"
                                                onClick={onToggleCodeEditor}
                                                title="Open Firmware Editor for this MCU"
                                            >
                                                <i className="ri-code-s-slash-line"></i>
                                                <span>Edit Code</span>
                                            </button>
                                        </div>
                                    )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        ) : (
                            /* WIRE PROPERTIES: 2 Rows */
                            <div className="inspector-two-rows wire-two-rows">
                                {/* Row 1: Wire Color & Delete Wire */}
                                <div className="inspector-row-top wire-color-row">
                                    <div className="inspector-label-inline">
                                        <i className="ri-palette-line"></i>
                                        <span>Color</span>
                                    </div>
                                    <div className="wire-color-swatches compact-swatches">
                                        {WIRE_COLORS.map((item) => (
                                            <button
                                                key={item.name}
                                                type="button"
                                                className={`color-swatch-btn ${((selectedWire?.color || wireColor) === item.color) ? "active" : ""}`}
                                                style={{ "--swatch-color": item.color }}
                                                onClick={() => {
                                                    onChangeWireColor && onChangeWireColor(item.color);
                                                    if (selectedWire && onUpdateWire) {
                                                        onUpdateWire(selectedWire.id, { color: item.color });
                                                    }
                                                }}
                                                title={`[Key ${item.key}] ${item.name}`}
                                            />
                                        ))}
                                    </div>
                                    {selectedWire && onDeleteWire && (
                                        <button
                                            type="button"
                                            className="inspector-action-btn delete-action"
                                            onClick={() => onDeleteWire(selectedWire.id)}
                                            title="Delete Wire (Del)"
                                        >
                                            <i className="ri-delete-bin-line"></i>
                                        </button>
                                    )}
                                </div>

                                {/* Row 2: Wire Routing & Hint */}
                                <div className="inspector-row-bottom wire-routing-row">
                                    <div className="routing-segmented-control compact-routing" role="group" aria-label="Wire Routing Mode">
                                        <button
                                            type="button"
                                            className={`routing-mode-btn ${(selectedWire?.routingMode || routingMode) === "curved" ? "active" : ""}`}
                                            onClick={() => {
                                                onChangeRoutingMode && onChangeRoutingMode("curved");
                                                if (selectedWire && onUpdateWire) {
                                                    onUpdateWire(selectedWire.id, { routingMode: "curved" });
                                                }
                                            }}
                                            title="Curve"
                                        >
                                            <svg className="routing-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor">
                                                <path d="M3 14 C 7 14, 9 6, 17 6" strokeWidth="2.2" strokeLinecap="round" />
                                                <circle cx="3" cy="14" r="2" fill="currentColor" />
                                                <circle cx="17" cy="6" r="2" fill="currentColor" />
                                            </svg>
                                            <span className="routing-hover-label">Curve</span>
                                        </button>

                                        <button
                                            type="button"
                                            className={`routing-mode-btn ${(selectedWire?.routingMode || routingMode) === "manhattan" ? "active" : ""}`}
                                            onClick={() => {
                                                onChangeRoutingMode && onChangeRoutingMode("manhattan");
                                                if (selectedWire && onUpdateWire) {
                                                    onUpdateWire(selectedWire.id, { routingMode: "manhattan" });
                                                }
                                            }}
                                            title="90° Manhattan"
                                        >
                                            <svg className="routing-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor">
                                                <path d="M3 14 H 10 V 6 H 17" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                                                <circle cx="3" cy="14" r="2" fill="currentColor" />
                                                <circle cx="17" cy="6" r="2" fill="currentColor" />
                                            </svg>
                                            <span className="routing-hover-label">90°</span>
                                        </button>

                                        <button
                                            type="button"
                                            className={`routing-mode-btn ${(selectedWire?.routingMode || routingMode) === "straight" ? "active" : ""}`}
                                            onClick={() => {
                                                onChangeRoutingMode && onChangeRoutingMode("straight");
                                                if (selectedWire && onUpdateWire) {
                                                    onUpdateWire(selectedWire.id, { routingMode: "straight" });
                                                }
                                            }}
                                            title="Straight"
                                        >
                                            <svg className="routing-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor">
                                                <path d="M3 14 L 17 6" strokeWidth="2.2" strokeLinecap="round" />
                                                <circle cx="3" cy="14" r="2" fill="currentColor" />
                                                <circle cx="17" cy="6" r="2" fill="currentColor" />
                                            </svg>
                                            <span className="routing-hover-label">Straight</span>
                                        </button>
                                    </div>

                                    <span className="compact-shortcut-hint">Keys 1-9 • Esc</span>
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {pinoutModalComp && (
                <PinoutInspectorModal
                    component={pinoutModalComp}
                    onClose={() => setPinoutModalComp(null)}
                />
            )}
        </header>
    );
}

export default TopFloatingBar;
