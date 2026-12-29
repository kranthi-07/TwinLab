import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { COMPONENTS_CATALOG } from "../../data/componentsCatalog";
import { getComponentRequirements } from "../../data/componentRequirements";
import { ComponentArt } from "../../components/common/ComponentArt";
import { PinoutInspectorModal } from "../../components/common/PinoutInspectorModal";
import { soundManager } from "../../utils/audioManager";
import "./ComponentsPage.css";

const CATEGORIES = [
    { id: "all", label: "All Hardware", icon: "ri-apps-2-line", desc: "Complete library" },
    { id: "mcu", label: "Microcontrollers", icon: "ri-cpu-line", desc: "Arduino, ESP32, Pico" },
    { id: "outputs", label: "Displays & Actuators", icon: "ri-tv-line", desc: "LEDs, Servos, Motors" },
    { id: "sensors", label: "Sensors & Input", icon: "ri-radar-line", desc: "Ultrasonic, PIR, Temp" },
    { id: "power", label: "Power & Supplies", icon: "ri-battery-charge-line", desc: "Batteries, Regulators" },
    { id: "passives", label: "Passives & ICs", icon: "ri-pulse-line", desc: "Resistors, Logic Gates" },
    { id: "boards", label: "Breadboards", icon: "ri-layout-grid-line", desc: "Prototyping surfaces" }
];

const VOLTAGE_FILTERS = [
    { id: "all", label: "All Voltages", icon: "ri-flashlight-line" },
    { id: "5v", label: "5V TTL", color: "#3b82f6" },
    { id: "3.3v", label: "3.3V CMOS", color: "#10b981" },
    { id: "passive", label: "Passive / DC", color: "#f59e0b" }
];

function getCategoryForComponent(comp) {
    const id = comp.id?.toLowerCase() || "";
    if (id.startsWith("breadboard")) return "boards";
    if (
        comp.category === "boards" ||
        id.startsWith("arduino") || id.startsWith("esp32") || id.startsWith("rpi") ||
        id.startsWith("stm32") || id.startsWith("attiny") || id.startsWith("teensy") ||
        id.startsWith("esp8266") || id.includes("lpc1768") || id.includes("tiva") ||
        id.includes("msp430") || id.includes("pic18") || id.includes("nrf52")
    ) return "mcu";
    if (
        id.includes("lcd") || id.startsWith("led") || id === "buzzer" ||
        id.includes("motor") || id.includes("servo") || id.includes("segment") ||
        id.includes("oled") || id.includes("neopixel") || id.includes("matrix") ||
        id.includes("ws2812") || id.includes("tft") || id.includes("epaper")
    ) return "outputs";
    if (id.startsWith("battery") || id.includes("voltage") || id.includes("power") || id.includes("supply")) return "power";
    if (id.includes("sensor") || id.includes("pir") || id.includes("ultrasonic") || id.includes("photo") || id.includes("switch") || id.includes("button") || id === "potentiometer" || id.includes("temp") || id.includes("soil") || id.includes("joystick") || id.includes("keypad") || id.includes("rfid") || id.includes("gps")) return "sensors";
    return "passives";
}

function getVoltageCategory(comp) {
    const id = comp.id?.toLowerCase() || "";
    if (
        id.includes("esp") || id.includes("pico") || id.includes("stm32") ||
        id.includes("teensy") || id.includes("lpc1768") || id.includes("tiva") ||
        id.includes("msp430") || id.includes("nrf52") || id.includes("oled") ||
        id.includes("lora") || id.includes("nrf24")
    ) return "3.3v";
    if (
        id.includes("arduino") || id.includes("5v") || id.includes("ttl") ||
        id.includes("ultrasonic") || id.includes("lcd") || id.includes("pic18") ||
        id.includes("attiny") || id.includes("servo") || id.includes("relay") ||
        id.includes("matrix") || id.includes("neopixel") || id.includes("ws2812") ||
        id.includes("hc-05") || id.includes("hc-06")
    ) return "5v";
    return "passive";
}

function getComponentSpecs(comp) {
    const id = comp.id?.toLowerCase() || "";
    if (id.includes("arduino-uno")) {
        return {
            mcu: "ATmega328P (8-bit AVR RISC)",
            voltage: "5.0V TTL Logic (7-12V Vin input)",
            clock: "16.0 MHz Quartz Crystal",
            memory: "32 KB Flash, 2 KB SRAM, 1 KB EEPROM",
            io: "14 Digital (6 PWM), 6 Analog (10-bit ADC)",
            pins: [
                { name: "D0 / RX", desc: "Digital I/O & UART Serial Receive" },
                { name: "D1 / TX", desc: "Digital I/O & UART Serial Transmit" },
                { name: "D2", desc: "Digital I/O & External Interrupt 0" },
                { name: "D3 ~", desc: "Digital I/O & 8-bit PWM Output (Timer 2)" },
                { name: "D4", desc: "Digital I/O" },
                { name: "D5 ~", desc: "Digital I/O & 8-bit PWM Output (Timer 0)" },
                { name: "D6 ~", desc: "Digital I/O & 8-bit PWM Output (Timer 0)" },
                { name: "D7", desc: "Digital I/O" },
                { name: "D8", desc: "Digital I/O" },
                { name: "D9 ~", desc: "Digital I/O & 16-bit PWM Output (Timer 1)" },
                { name: "D10 ~", desc: "Digital I/O & PWM / SPI SS" },
                { name: "D11 ~", desc: "Digital I/O & PWM / SPI MOSI" },
                { name: "D12", desc: "Digital I/O & SPI MISO" },
                { name: "D13 (LED)", desc: "Digital I/O & Built-in Amber LED / SPI SCK" },
                { name: "A0", desc: "Analog Input 0 (0-5V, 10-bit ADC)" },
                { name: "A1", desc: "Analog Input 1" },
                { name: "A2", desc: "Analog Input 2" },
                { name: "A3", desc: "Analog Input 3" },
                { name: "A4 (SDA)", desc: "Analog Input 4 & I2C Data Line" },
                { name: "A5 (SCL)", desc: "Analog Input 5 & I2C Clock Line" },
                { name: "5V", desc: "Regulated 5.0V DC Power Rail" },
                { name: "3.3V", desc: "Regulated 3.3V DC (50mA max)" },
                { name: "GND", desc: "Ground Reference (0V)" },
                { name: "VIN", desc: "Raw Unregulated External Power (7-12V)" }
            ]
        };
    }
    if (id.includes("arduino-mega")) {
        return {
            mcu: "ATmega2560 (8-bit High-Pin-Count AVR)",
            voltage: "5.0V TTL Logic (7-12V Vin input)",
            clock: "16.0 MHz Crystal Oscillator",
            memory: "256 KB Flash, 8 KB SRAM, 4 KB EEPROM",
            io: "54 Digital Pins (15 PWM), 16 Analog Inputs, 4 Hardware UARTs",
            pins: [
                { name: "D0-D1 (UART0)", desc: "Primary USB Serial RX/TX" },
                { name: "D2-D13 (PWM)", desc: "12 Channels of Hardware PWM Timers" },
                { name: "D14-D19", desc: "UART1, UART2, UART3 Auxiliary Serial Buses" },
                { name: "D20-D21 (I2C)", desc: "SDA & SCL Dedicated 2-Wire Interface" },
                { name: "D50-D53 (SPI)", desc: "MISO, MOSI, SCK, SS Dedicated Hardware SPI" },
                { name: "A0-A15", desc: "16 Multi-Channel 10-bit ADC Analog Inputs" }
            ]
        };
    }
    if (id.includes("esp32")) {
        return {
            mcu: "ESP32-S3 Dual-Core Xtensa 32-bit LX7",
            voltage: "3.3V CMOS Logic (5V tolerant Vin via USB)",
            clock: "240.0 MHz High-Speed Core",
            memory: "512 KB SRAM, 384 KB ROM, 8 MB Quad-SPI Flash",
            io: "36 Programmable GPIOs, Wi-Fi 4 (802.11 b/g/n) + BLE 5.0",
            pins: [
                { name: "GPIO 0 (BOOT)", desc: "Strap Pin / Bootloader Selection" },
                { name: "GPIO 1 (TX0)", desc: "UART 0 Transmit" },
                { name: "GPIO 2 (LED)", desc: "Built-in Blue Status LED" },
                { name: "GPIO 3 (RX0)", desc: "UART 0 Receive" },
                { name: "GPIO 4", desc: "Capacitive Touch / ADC2_CH0" },
                { name: "GPIO 18 (SCK)", desc: "VSPI Clock Line" },
                { name: "GPIO 19 (MISO)", desc: "VSPI Master-In Slave-Out" },
                { name: "GPIO 21 (SDA)", desc: "I2C Wire Data Bus" },
                { name: "GPIO 22 (SCL)", desc: "I2C Wire Clock Bus" },
                { name: "GPIO 23 (MOSI)", desc: "VSPI Master-Out Slave-In" },
                { name: "3.3V", desc: "3.3V Low-Dropout Output Rail" },
                { name: "5V / VIN", desc: "USB 5V Supply Input" },
                { name: "GND", desc: "Digital Ground" }
            ]
        };
    }
    if (id.includes("rpi-pico") || id.includes("pico")) {
        return {
            mcu: "Raspberry Pi RP2040 Dual ARM Cortex-M0+",
            voltage: "3.3V CMOS Logic",
            clock: "133.0 MHz Flexible System Clock",
            memory: "264 KB On-chip SRAM, 2 MB QSPI Flash",
            io: "26 Multi-function GPIOs, 8 Programmable I/O (PIO) State Machines",
            pins: [
                { name: "GP0-GP1", desc: "UART0 TX/RX or I2C0 SDA/SCL" },
                { name: "GP25 (LED)", desc: "Built-in Green Status LED" },
                { name: "GP26-GP28", desc: "12-bit 500ksps ADC Inputs (ADC0-ADC2)" },
                { name: "3V3(OUT)", desc: "On-board SMPS 3.3V Power Output" },
                { name: "VSYS", desc: "Main System Input Supply (1.8V - 5.5V)" }
            ]
        };
    }
    if (id.includes("servo")) {
        return {
            mcu: "Micro Precision Servo SG90 (9g)",
            voltage: "4.8V - 6.0V DC Operating Rail",
            torque: "1.8 kgf·cm @ 4.8V (2.5 kgf·cm @ 6.0V)",
            speed: "0.10 s / 60° Rotation Speed",
            protocol: "Standard 50 Hz PWM Pulse (500µs - 2500µs)",
            pins: [
                { name: "GND (Brown/Black)", desc: "Power Ground (0V)" },
                { name: "VCC (Red)", desc: "Positive DC Motor Supply (+5V)" },
                { name: "PWM Signal (Orange)", desc: "50Hz Pulse-Width Position Command" }
            ]
        };
    }
    if (id.includes("ultrasonic")) {
        return {
            mcu: "HC-SR04 Ultrasonic Range Finder",
            voltage: "5.0V DC Regulated",
            range: "2cm to 400cm Non-Contact Distance",
            accuracy: "±3mm Practical Precision",
            trigger: "10µs TTL Logic Pulse on TRIG Pin",
            echo: "Proportional TTL High Pulse (Flight time / 58 = cm)",
            pins: [
                { name: "VCC", desc: "5V Power Supply Input" },
                { name: "TRIG", desc: "10µs Ultrasonic Burst Trigger Input" },
                { name: "ECHO", desc: "Time-of-Flight Return Echo Output" },
                { name: "GND", desc: "System Ground" }
            ]
        };
    }
    if (id.includes("potentiometer")) {
        return {
            mcu: "10kΩ Linear Rotary Potentiometer (B10K)",
            voltage: "0V - 5V / 3.3V Ratiometric",
            resistance: "10 kΩ ±10% End-to-End",
            rotation: "300° Mechanical Angle Range",
            taper: "Linear (Type B)",
            pins: [
                { name: "Terminal 1", desc: "Fixed Resistance Reference (VCC or GND)" },
                { name: "Wiper (Center)", desc: "Variable Voltage Output (0V to Vin)" },
                { name: "Terminal 2", desc: "Fixed Resistance Reference (GND or VCC)" }
            ]
        };
    }
    if (id.includes("buzzer")) {
        return {
            mcu: "Electromagnetic Piezo Audio Transducer",
            voltage: "3.3V - 12V DC Operating Range",
            frequency: "Resonant Peak at 2,048 Hz - 4,000 Hz",
            spl: ">85 dB @ 10cm Sound Pressure Level",
            pins: [
                { name: "Positive (+)", desc: "Anode / Signal Input" },
                { name: "Negative (-)", desc: "Cathode / Ground" }
            ]
        };
    }
    if (id.includes("lcd")) {
        return {
            mcu: "HD44780 Alphanumeric 16x2 Character LCD",
            voltage: "5.0V Logic & LED Backlight",
            display: "16 Characters × 2 Lines (5x8 Dot Matrix with Cursor)",
            interface: "4-bit or 8-bit Parallel Interface",
            pins: [
                { name: "VSS / GND", desc: "Ground (0V)" },
                { name: "VDD / 5V", desc: "+5V Logic Power" },
                { name: "V0 / CONTRAST", desc: "Contrast Bias Voltage" },
                { name: "RS", desc: "Register Select (0=Command, 1=Data)" },
                { name: "RW", desc: "Read / Write Select" },
                { name: "E", desc: "Enable Strobe Clock Pulse" },
                { name: "D4 - D7", desc: "High-Nibble 4-bit Data Bus" },
                { name: "A / K", desc: "LED Backlight Anode (+) & Cathode (-)" }
            ]
        };
    }
    const reqSpec = getComponentRequirements(comp);
    if (reqSpec) {
        return {
            mcu: comp.name || "Electronic Component",
            voltage: reqSpec.voltage,
            current: reqSpec.current,
            interface: reqSpec.interface,
            requirements: reqSpec.requirements,
            pins: reqSpec.pins
        };
    }

    return {
        mcu: comp.name || "Discrete Electronic Component",
        voltage: id.includes("esp") || id.includes("pico") ? "3.3V CMOS" : "5.0V TTL / DC",
        package: id.startsWith("breadboard") ? "Solderless Prototyping Platform" : "Through-Hole DIP / Axial",
        pins: [
            { name: "Pin 1", desc: "Active Node / Terminal A" },
            { name: "Pin 2", desc: "Reference Node / Terminal B" }
        ]
    };
}

export default function ComponentsPage({ onOpenWorkspace }) {
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [voltageFilter, setVoltageFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [viewMode, setViewMode] = useState("grid"); // "grid", "studio", "table"
    const [navLayout, setNavLayout] = useState("topbar"); // "topbar" (default full-width) or "sidebar"
    
    // Inspected Component Modal / Drawer state
    const [inspectedComp, setInspectedComp] = useState(null);
    const [pinoutComp, setPinoutComp] = useState(null);
    const [activeWorkbenchComp, setActiveWorkbenchComp] = useState(() => {
        return COMPONENTS_CATALOG.find(c => c.id === "arduino-uno") || COMPONENTS_CATALOG[0];
    });

    // Real-time Interactive Testbench Simulation States
    const [previewLedColor, setPreviewLedColor] = useState("#ef4444");
    const [previewLedForwardBias, setPreviewLedForwardBias] = useState(true);
    const [previewServoAngle, setPreviewServoAngle] = useState(90);
    const [previewSonarDist, setPreviewSonarDist] = useState(24);
    const [previewResistance, setPreviewResistance] = useState(220);
    const [previewPotWiper, setPreviewPotWiper] = useState(50);
    const [previewMotorSpeed, setPreviewMotorSpeed] = useState(65);
    const [previewMotorDir, setPreviewMotorDir] = useState("cw");
    const [previewBuzzerPlaying, setPreviewBuzzerPlaying] = useState(false);
    const [previewLcdText, setPreviewLcdText] = useState("Hello, TwinLab!");
    const [previewTempC, setPreviewTempC] = useState(25);
    const [previewLux, setPreviewLux] = useState(350);

    // Filter components
    const filteredComponents = useMemo(() => {
        return COMPONENTS_CATALOG.filter((comp) => {
            if (comp.id?.startsWith("starter")) return false;

            if (selectedCategory !== "all") {
                const compCat = getCategoryForComponent(comp);
                if (compCat !== selectedCategory) return false;
            }

            if (voltageFilter !== "all") {
                const compVolt = getVoltageCategory(comp);
                if (compVolt !== voltageFilter) return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const nameMatch = comp.name?.toLowerCase().includes(q);
                const descMatch = comp.desc?.toLowerCase().includes(q);
                const idMatch = comp.id?.toLowerCase().includes(q);
                const tagMatch = comp.tags?.some(t => t.toLowerCase().includes(q));
                return nameMatch || descMatch || idMatch || tagMatch;
            }

            return true;
        });
    }, [selectedCategory, voltageFilter, searchQuery]);

    const activeSpecs = useMemo(() => {
        if (!activeWorkbenchComp) return null;
        return getComponentSpecs(activeWorkbenchComp);
    }, [activeWorkbenchComp]);

    const handleSelectComponent = (comp) => {
        setActiveWorkbenchComp(comp);
        soundManager?.play?.("snap");
    };

    const handleLaunchInWorkspace = (comp) => {
        soundManager?.play?.("snap");
        try {
            const rawDraft = localStorage.getItem("twinlab_workspace_draft");
            let draft = null;
            if (rawDraft) {
                draft = JSON.parse(rawDraft);
            }
            if (!draft || !draft.components) {
                draft = { components: [], wires: [], pan: { x: 0, y: 0 }, zoom: 1 };
            }
            const newComp = {
                id: `${comp.id}_${Date.now()}`,
                type: comp.type || comp.id,
                name: comp.name,
                x: 350 + Math.floor(Math.random() * 80),
                y: 200 + Math.floor(Math.random() * 80),
                rotation: 0,
                color: comp.color || "#ef4444"
            };
            draft.components.push(newComp);
            localStorage.setItem("twinlab_workspace_draft", JSON.stringify(draft));
        } catch (_) {}
        if (onOpenWorkspace) {
            onOpenWorkspace();
        } else {
            window.location.hash = "#workspace";
        }
    };

    const playBuzzerTone = (freq = 880) => {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            gain.gain.setValueAtTime(0.04, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.35);
            setPreviewBuzzerPlaying(true);
            setTimeout(() => setPreviewBuzzerPlaying(false), 350);
        } catch (_) {}
    };

    // Render interactive controls inside the Studio workbench or modal
    const renderInteractiveControls = (comp) => {
        const id = comp.id?.toLowerCase() || "";
        return (
            <div className="wb-controls-card">
                <div className="wb-card-title">
                    <i className="ri-tools-line"></i>
                    <span>Interactive Parameter Controls</span>
                </div>

                {/* 1. LED CONTROLS */}
                {id.startsWith("led") && (
                    <div className="wb-control-group">
                        <div className="wb-ctrl-sub">
                            <span>Forward Bias State</span>
                            <button
                                type="button"
                                className={`wb-pill-btn ${previewLedForwardBias ? "active" : ""}`}
                                onClick={() => setPreviewLedForwardBias(!previewLedForwardBias)}
                            >
                                {previewLedForwardBias ? "Forward Biased (ON)" : "Reverse Biased (OFF)"}
                            </button>
                        </div>
                        <div className="wb-ctrl-sub">
                            <span>Diode Emitting Color</span>
                            <div className="wb-colors-wrap">
                                {[
                                    { hex: "#ef4444", name: "Red", vf: "1.8V" },
                                    { hex: "#22c55e", name: "Green", vf: "2.1V" },
                                    { hex: "#3b82f6", name: "Blue", vf: "3.2V" },
                                    { hex: "#eab308", name: "Yellow", vf: "2.0V" },
                                    { hex: "#f97316", name: "Amber", vf: "2.0V" },
                                    { hex: "#f8fafc", name: "White", vf: "3.3V" }
                                ].map((c) => (
                                    <button
                                        key={c.hex}
                                        type="button"
                                        title={`${c.name} (Vf ~ ${c.vf})`}
                                        className={`wb-swatch ${previewLedColor === c.hex ? "selected" : ""}`}
                                        style={{ backgroundColor: c.hex }}
                                        onClick={() => setPreviewLedColor(c.hex)}
                                    />
                                ))}
                            </div>
                        </div>
                        <div className="wb-stat-pill font-mono">
                            Vf Drop: {previewLedColor === "#ef4444" ? "1.8V" : previewLedColor === "#3b82f6" ? "3.2V" : "2.1V"} • Current: {previewLedForwardBias ? "18.5 mA" : "0.0 µA (Reverse Breakdown: 5V)"}
                        </div>
                    </div>
                )}

                {/* 2. SERVO MOTOR SG90 */}
                {id.includes("servo") && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Horn Angle</span>
                            <span className="wb-val font-mono">{previewServoAngle}°</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="180"
                            value={previewServoAngle}
                            onChange={(e) => setPreviewServoAngle(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-presets-list">
                            {[0, 45, 90, 135, 180].map((deg) => (
                                <button
                                    key={deg}
                                    type="button"
                                    className={`wb-preset-chip ${previewServoAngle === deg ? "active" : ""}`}
                                    onClick={() => setPreviewServoAngle(deg)}
                                >
                                    {deg}°
                                </button>
                            ))}
                        </div>
                        <div className="wb-stat-pill font-mono">
                            PWM Pulse: {Math.round(500 + (previewServoAngle / 180) * 2000)} µs @ 50 Hz frame
                        </div>
                    </div>
                )}

                {/* 3. ULTRASONIC RANGE FINDER */}
                {id.includes("ultrasonic") && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Obstacle Distance</span>
                            <span className="wb-val font-mono">{previewSonarDist} cm</span>
                        </div>
                        <input
                            type="range"
                            min="2"
                            max="400"
                            value={previewSonarDist}
                            onChange={(e) => setPreviewSonarDist(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-presets-list">
                            {[5, 15, 50, 150, 300].map((dist) => (
                                <button
                                    key={dist}
                                    type="button"
                                    className={`wb-preset-chip ${previewSonarDist === dist ? "active" : ""}`}
                                    onClick={() => setPreviewSonarDist(dist)}
                                >
                                    {dist}cm
                                </button>
                            ))}
                        </div>
                        <div className="wb-stat-pill font-mono">
                            Echo Return Time: {(previewSonarDist * 58.2).toFixed(0)} µs (Speed of sound: 343 m/s)
                        </div>
                    </div>
                )}

                {/* 4. POTENTIOMETER */}
                {id.includes("potentiometer") && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Rotary Wiper</span>
                            <span className="wb-val font-mono">{previewPotWiper}%</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={previewPotWiper}
                            onChange={(e) => setPreviewPotWiper(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-stat-pill font-mono">
                            Analog Vout: {((previewPotWiper / 100) * 5.0).toFixed(2)} V @ 5V Rail • Res: {(previewPotWiper * 100)} Ω / {(10000 - previewPotWiper * 100)} Ω
                        </div>
                    </div>
                )}

                {/* 5. RESISTOR */}
                {id === "resistor" && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Resistance Value</span>
                            <span className="wb-val font-mono">{previewResistance >= 1000 ? `${(previewResistance / 1000).toFixed(1)}kΩ` : `${previewResistance}Ω`}</span>
                        </div>
                        <input
                            type="range"
                            min="10"
                            max="100000"
                            step="10"
                            value={previewResistance}
                            onChange={(e) => setPreviewResistance(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-presets-list">
                            {[100, 220, 330, 1000, 4700, 10000].map((val) => (
                                <button
                                    key={val}
                                    type="button"
                                    className={`wb-preset-chip ${previewResistance === val ? "active" : ""}`}
                                    onClick={() => setPreviewResistance(val)}
                                >
                                    {val >= 1000 ? `${val / 1000}k` : `${val}Ω`}
                                </button>
                            ))}
                        </div>
                        <div className="wb-stat-pill font-mono">
                            Current @ 5V: {((5 / previewResistance) * 1000).toFixed(1)} mA • Power: {((25 / previewResistance) * 1000).toFixed(1)} mW
                        </div>
                    </div>
                )}

                {/* 6. PIEZO BUZZER */}
                {id.includes("buzzer") && (
                    <div className="wb-control-group">
                        <div className="wb-ctrl-sub">
                            <span>Acoustic Frequency Test</span>
                            <span className="wb-val font-mono">{previewBuzzerPlaying ? "TRANSMITTING" : "IDLE"}</span>
                        </div>
                        <div className="wb-presets-list">
                            {[440, 880, 1200, 2048, 3000].map((hz) => (
                                <button
                                    key={hz}
                                    type="button"
                                    className="wb-preset-chip"
                                    onClick={() => playBuzzerTone(hz)}
                                >
                                    ▶ {hz} Hz
                                </button>
                            ))}
                        </div>
                        <div className="wb-stat-pill font-mono">
                            Sound Level: ~85 dBA @ 10cm • Resonant Peak: 2.048 kHz
                        </div>
                    </div>
                )}

                {/* 7. DC MOTOR */}
                {id.includes("motor") && !id.includes("servo") && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Motor Throttle</span>
                            <span className="wb-val font-mono">{previewMotorSpeed}%</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={previewMotorSpeed}
                            onChange={(e) => setPreviewMotorSpeed(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-presets-list">
                            <button
                                type="button"
                                className="wb-preset-chip"
                                onClick={() => setPreviewMotorDir(prev => prev === "cw" ? "ccw" : "cw")}
                            >
                                Direction: {previewMotorDir.toUpperCase()} {previewMotorDir === "cw" ? "↻" : "↺"}
                            </button>
                        </div>
                        <div className="wb-stat-pill font-mono">
                            Speed: ~{Math.round((previewMotorSpeed / 100) * (id.includes("geared") ? 220 : 12500))} RPM
                        </div>
                    </div>
                )}

                {/* 8. 16x2 LCD DISPLAY */}
                {id.includes("lcd") && (
                    <div className="wb-control-group">
                        <div className="wb-ctrl-sub">
                            <span>Character Buffer String</span>
                        </div>
                        <input
                            type="text"
                            value={previewLcdText}
                            maxLength={16}
                            onChange={(e) => setPreviewLcdText(e.target.value)}
                            placeholder="Type test text..."
                            className="wb-input-text font-mono"
                        />
                        <div className="wb-stat-pill font-mono">
                            Controller: HD44780 • Interface: 4-bit Parallel Bus
                        </div>
                    </div>
                )}

                {/* 9. TEMPERATURE TMP36 */}
                {id.includes("temp") && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Ambient Temp</span>
                            <span className="wb-val font-mono">{previewTempC}°C</span>
                        </div>
                        <input
                            type="range"
                            min="-40"
                            max="125"
                            value={previewTempC}
                            onChange={(e) => setPreviewTempC(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-stat-pill font-mono">
                            Vout: {((0.5 + previewTempC * 0.01) * 1000).toFixed(0)} mV (Scale: 10 mV/°C)
                        </div>
                    </div>
                )}

                {/* 10. PHOTORESISTOR LDR */}
                {(id.includes("photo") || id.includes("ldr")) && (
                    <div className="wb-control-group">
                        <div className="wb-slider-header">
                            <span className="wb-label">Lux Illuminance</span>
                            <span className="wb-val font-mono">{previewLux} Lux</span>
                        </div>
                        <input
                            type="range"
                            min="10"
                            max="1000"
                            value={previewLux}
                            onChange={(e) => setPreviewLux(Number(e.target.value))}
                            className="wb-slider-input"
                        />
                        <div className="wb-stat-pill font-mono">
                            Cadmium-Sulfide Resistance: ~{Math.round(500000 / (previewLux + 5))} Ω
                        </div>
                    </div>
                )}

                {/* DEFAULT SPECS PREVIEW FOR BOARDS AND OTHER CHIPS */}
                {!id.includes("led") && !id.includes("servo") && !id.includes("ultrasonic") && !id.includes("resistor") && !id.includes("potentiometer") && !id.includes("buzzer") && !id.includes("motor") && !id.includes("lcd") && !id.includes("temp") && !id.includes("photo") && !id.includes("ldr") && (
                    <div className="wb-control-group">
                        <div className="wb-stat-pill font-mono">
                            SPICE Logic Model: Cycle-Accurate Emulation Ready
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="components-page-root">
            {/* Top Navigation & Action Header */}
            <header className="components-global-header">
                <div className="header-brand-block">
                    <div className="header-title-row">
                        <h1>Component Ecosystem</h1>
                        <div className="header-pill-badge">
                            <i className="ri-cpu-line"></i>
                            <span>V4.0</span>
                        </div>
                    </div>
                    <p>Microcontrollers, silicon, sensors, and actuators with cycle-accurate SPICE physics.</p>
                </div>

                <div className="header-actions-bar">
                    {/* Search Field */}
                    <div className="components-search-box">
                        <i className="ri-search-line"></i>
                        <input
                            type="text"
                            className="search-field-input"
                            placeholder="Search part name, pinout, protocol..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button type="button" className="search-clear-cross" onClick={() => setSearchQuery("")}>
                                <i className="ri-close-line"></i>
                            </button>
                        )}
                    </div>

                    {/* View Mode Toggle */}
                    <div className="view-mode-button-group">
                        {[
                            { id: "grid", icon: "ri-layout-grid-line", label: "Grid", title: "Gallery Grid View" },
                            { id: "studio", icon: "ri-flask-line", label: "Studio", title: "Interactive Studio Workbench" },
                            { id: "table", icon: "ri-list-check", label: "Table", title: "Datasheet Table View" }
                        ].map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                className={`mode-btn ${viewMode === m.id ? "active" : ""}`}
                                onClick={() => setViewMode(m.id)}
                                title={m.title}
                            >
                                {viewMode === m.id && (
                                    <motion.span
                                        layoutId="compViewModePill"
                                        className="segmented-active-pill"
                                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                    />
                                )}
                                <i className={m.icon}></i>
                                <span>{m.label}</span>
                            </button>
                        ))}
                    </div>

                    {/* Navigation Layout Switcher (Sidebar vs Topbar) */}
                    <div className="layout-toggle-button-group">
                        {[
                            { id: "sidebar", icon: "ri-layout-left-line", label: "Sidebar", title: "Display categories as a dedicated Left Sidebar" },
                            { id: "topbar", icon: "ri-layout-top-line", label: "Topbar", title: "Display categories as a Top Ribbon" }
                        ].map((l) => (
                            <button
                                key={l.id}
                                type="button"
                                className={`layout-btn ${navLayout === l.id ? "active" : ""}`}
                                onClick={() => setNavLayout(l.id)}
                                title={l.title}
                            >
                                {navLayout === l.id && (
                                    <motion.span
                                        layoutId="compNavLayoutPill"
                                        className="segmented-active-pill"
                                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                                    />
                                )}
                                <i className={l.icon}></i>
                                <span>{l.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            {/* TOPBAR CATEGORY GRID (When user chooses Topbar layout) */}
            <AnimatePresence initial={false}>
                {navLayout === "topbar" && (
                    <motion.div
                        key="topbar-nav-ribbon"
                        className="topbar-category-grid"
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    >
                    <div className="topbar-cards-container">
                        {CATEGORIES.map((cat) => {
                            const count = cat.id === "all"
                                ? COMPONENTS_CATALOG.filter(c => !c.id?.startsWith("starter")).length
                                : COMPONENTS_CATALOG.filter(c => !c.id?.startsWith("starter") && getCategoryForComponent(c) === cat.id).length;
                            const isActive = selectedCategory === cat.id;

                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    className={`topbar-cat-card ${isActive ? "active" : ""}`}
                                    onClick={() => setSelectedCategory(cat.id)}
                                >
                                    <div className="topbar-cat-icon">
                                        <i className={cat.icon}></i>
                                    </div>
                                    <div className="topbar-cat-content">
                                        <span className="topbar-cat-name">{cat.label}</span>
                                        <span className="topbar-cat-count font-mono">{count} items</span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Logic Voltage Filters inline in Topbar */}
                    <div className="topbar-voltage-row">
                        <span className="voltage-row-title">LOGIC LEVEL:</span>
                        {VOLTAGE_FILTERS.map((vf) => (
                            <button
                                key={vf.id}
                                type="button"
                                className={`voltage-filter-pill ${voltageFilter === vf.id ? "active" : ""}`}
                                onClick={() => setVoltageFilter(vf.id)}
                            >
                                {vf.label}
                            </button>
                        ))}
                    </div>
                </motion.div>
                )}
            </AnimatePresence>

            {/* MAIN TWO-COLUMN BODY LAYOUT */}
            <div className={`components-body-layout ${navLayout === "sidebar" ? "with-sidebar" : "full-width"}`}>
                
                {/* 1. LEFT CATEGORY SIDEBAR (Visible when navLayout === 'sidebar') */}
                <AnimatePresence initial={false}>
                    {navLayout === "sidebar" && (
                        <motion.aside
                            key="sidebar-nav-panel"
                            className="components-category-sidebar"
                            initial={{ opacity: 0, x: -16 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -14 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        >
                        <div className="sidebar-section-header">
                            <span className="sidebar-heading-text">CATEGORIES</span>
                            <span className="sidebar-badge-count font-mono">{CATEGORIES.length}</span>
                        </div>

                        {/* Vertical Category Navigation List (Zero Horizontal Scroll!) */}
                        <div className="sidebar-categories-list">
                            {CATEGORIES.map((cat) => {
                                const count = cat.id === "all"
                                    ? COMPONENTS_CATALOG.filter(c => !c.id?.startsWith("starter")).length
                                    : COMPONENTS_CATALOG.filter(c => !c.id?.startsWith("starter") && getCategoryForComponent(c) === cat.id).length;
                                const isActive = selectedCategory === cat.id;

                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        className={`sidebar-nav-item ${isActive ? "active" : ""}`}
                                        onClick={() => setSelectedCategory(cat.id)}
                                    >
                                        <div className="nav-icon-wrap">
                                            <i className={cat.icon}></i>
                                        </div>
                                        <div className="nav-label-wrap">
                                            <span className="nav-label-main">{cat.label}</span>
                                            <span className="nav-label-sub">{cat.desc}</span>
                                        </div>
                                        <span className="nav-count-badge font-mono">{count}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Logic Voltage Filter Group */}
                        <div className="sidebar-voltage-group">
                            <div className="sidebar-section-header">
                                <span className="sidebar-heading-text">LOGIC VOLTAGE</span>
                            </div>
                            <div className="voltage-pills-vertical">
                                {VOLTAGE_FILTERS.map((vf) => (
                                    <button
                                        key={vf.id}
                                        type="button"
                                        className={`sidebar-voltage-item ${voltageFilter === vf.id ? "active" : ""}`}
                                        onClick={() => setVoltageFilter(vf.id)}
                                    >
                                        <span className="voltage-item-label">{vf.label}</span>
                                        {voltageFilter === vf.id && <i className="ri-check-line"></i>}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Sidebar Info Banner */}
                        <div className="sidebar-info-banner">
                            <i className="ri-flask-line"></i>
                            <div>
                                <span className="banner-title">SPICE Physics Engine</span>
                                <span className="banner-desc">Real-time ratiometric voltage and frequency simulation.</span>
                            </div>
                        </div>
                    </motion.aside>
                    )}
                </AnimatePresence>

                {/* 2. CATALOG CONTENT AREA */}
                <main className="components-catalog-content">
                    {/* Active Filter Summary Bar */}
                    <div className="catalog-status-bar">
                        <div className="status-meta-group">
                            <span className="status-count-lead">
                                Showing <strong>{filteredComponents.length}</strong> component{filteredComponents.length !== 1 ? "s" : ""}
                            </span>
                            {selectedCategory !== "all" && (
                                <span className="active-tag-chip">
                                    {CATEGORIES.find(c => c.id === selectedCategory)?.label}
                                    <button type="button" onClick={() => setSelectedCategory("all")}>×</button>
                                </span>
                            )}
                            {voltageFilter !== "all" && (
                                <span className="active-tag-chip">
                                    {VOLTAGE_FILTERS.find(v => v.id === voltageFilter)?.label}
                                    <button type="button" onClick={() => setVoltageFilter("all")}>×</button>
                                </span>
                            )}
                            {searchQuery && (
                                <span className="active-tag-chip">
                                    "{searchQuery}"
                                    <button type="button" onClick={() => setSearchQuery("")}>×</button>
                                </span>
                            )}
                        </div>

                        <div className="status-right-tools">
                            <span className="status-guide-text font-mono">Click card to test or inspect</span>
                        </div>
                    </div>

                    {/* VIEW MODE: 1. GALLERY GRID OR 2. STUDIO SPLIT OR 3. TABLE */}
                    <AnimatePresence mode="wait" initial={false}>
                    {viewMode === "table" ? (
                        /* TABLE MODE */
                        <motion.div
                            key="table-view"
                            className="datasheet-table-shell"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <table className="datasheet-table-main">
                                <thead>
                                    <tr>
                                        <th>Part Name & ID</th>
                                        <th>Category</th>
                                        <th>Logic Voltage</th>
                                        <th>Package</th>
                                        <th>Description</th>
                                        <th style={{ textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredComponents.map((comp) => {
                                        const specs = getComponentSpecs(comp);
                                        const isSelected = activeWorkbenchComp?.id === comp.id;

                                        return (
                                            <tr 
                                                key={comp.id}
                                                className={`datasheet-table-row ${isSelected ? "selected" : ""}`}
                                                onClick={() => {
                                                    handleSelectComponent(comp);
                                                    setInspectedComp(comp);
                                                }}
                                            >
                                                <td>
                                                    <div className="table-part-cell">
                                                        <div className="table-thumb-box">
                                                            <ComponentArt type={comp.type || comp.id} color="#ef4444" />
                                                        </div>
                                                        <div>
                                                            <div className="table-part-name">{comp.name}</div>
                                                            <div className="table-part-id font-mono">{comp.id}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className="table-cat-badge">{getCategoryForComponent(comp).toUpperCase()}</span>
                                                </td>
                                                <td className="font-mono text-cyan">
                                                    {specs.voltage?.split(" ")[0] || "5V / 3.3V"}
                                                </td>
                                                <td className="text-muted">
                                                    {specs.package || "Through-Hole"}
                                                </td>
                                                <td className="table-desc-cell">
                                                    {comp.desc}
                                                </td>
                                                <td style={{ textAlign: "right" }}>
                                                    <div className="table-btn-group">
                                                        <button
                                                            type="button"
                                                            className="table-act-btn"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setInspectedComp(comp);
                                                            }}
                                                            title="Inspect Full Datasheet"
                                                        >
                                                            <i className="ri-file-text-line"></i>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="table-act-btn primary"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleLaunchInWorkspace(comp);
                                                            }}
                                                            title="Insert into Workspace"
                                                        >
                                                            <i className="ri-add-line"></i>
                                                            <span>Use</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </motion.div>
                    ) : (
                        /* GRID OR STUDIO SPLIT VIEW */
                        <motion.div
                            key="grid-studio-view"
                            className={`catalog-view-grid-wrap ${viewMode === "studio" ? "split-studio" : "full-grid"}`}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        >
                            {/* Cards Column */}
                            <div className="component-cards-container">
                                {filteredComponents.length === 0 ? (
                                    <div className="empty-catalog-message">
                                        <i className="ri-search-line"></i>
                                        <h3>No hardware components matched</h3>
                                        <p>Try clearing your search query or switching category filters.</p>
                                        <button
                                            type="button"
                                            className="empty-reset-btn"
                                            onClick={() => {
                                                setSelectedCategory("all");
                                                setVoltageFilter("all");
                                                setSearchQuery("");
                                            }}
                                        >
                                            Reset All Filters
                                        </button>
                                    </div>
                                ) : (
                                    filteredComponents.map((comp) => {
                                        const isSelected = activeWorkbenchComp?.id === comp.id;
                                        const voltCat = getVoltageCategory(comp);

                                        return (
                                            <div
                                                key={comp.id}
                                                className={`component-library-card ${isSelected && viewMode === "studio" ? "is-selected-workbench" : ""}`}
                                                onClick={() => {
                                                    handleSelectComponent(comp);
                                                    if (viewMode !== "studio") {
                                                        setInspectedComp(comp);
                                                    }
                                                }}
                                            >
                                                {/* Art Stage with Floating Spec Badges */}
                                                <div className="card-artwork-frame">
                                                    <div className="card-top-tag-row">
                                                        <span className={`card-tag-pill ${voltCat === "3.3v" ? "volt-3v3" : voltCat === "5v" ? "volt-5v" : "volt-passive"}`}>
                                                            {voltCat === "3.3v" ? "3.3V CMOS" : voltCat === "5v" ? "5V TTL" : "Passive"}
                                                        </span>
                                                        <span className="card-cat-label">
                                                            {getCategoryForComponent(comp).toUpperCase()}
                                                        </span>
                                                    </div>
                                                    <div className="card-art-box">
                                                        <ComponentArt
                                                            type={comp.type || comp.id}
                                                            color={comp.id === "led" ? previewLedColor : comp.color || "#ef4444"}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Details */}
                                                <div className="card-info-body">
                                                    <h3 className="card-part-title">{comp.name}</h3>
                                                    <p className="card-part-desc">{comp.desc}</p>
                                                </div>

                                                {/* Card Footer Actions */}
                                                <div className="card-action-bar">
                                                    <button
                                                        type="button"
                                                        className="card-btn-test"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleSelectComponent(comp);
                                                            if (viewMode !== "studio") {
                                                                setInspectedComp(comp);
                                                            }
                                                        }}
                                                    >
                                                        <i className="ri-flask-line"></i>
                                                        <span>Test</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="card-btn-use"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleLaunchInWorkspace(comp);
                                                        }}
                                                    >
                                                        <i className="ri-add-line"></i>
                                                        <span>Use</span>
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* STUDIO MODE DOCKED TESTBENCH PANEL */}
                            <AnimatePresence initial={false}>
                                {viewMode === "studio" && activeWorkbenchComp && (
                                    <motion.aside
                                        key="studio-testbench-panel"
                                        className="studio-docked-testbench"
                                        initial={{ opacity: 0, x: 24, scale: 0.98 }}
                                        animate={{ opacity: 1, x: 0, scale: 1 }}
                                        exit={{ opacity: 0, x: 20, scale: 0.98 }}
                                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    >
                                    <div className="testbench-inner-card">
                                        {/* Header */}
                                        <div className="testbench-header-bar">
                                            <div className="tb-title-box">
                                                <span className="tb-lead-tag font-mono">
                                                    <i className="ri-flask-line"></i>
                                                    LIVE TESTBENCH
                                                </span>
                                                <h3 className="tb-part-name">{activeWorkbenchComp.name}</h3>
                                                <span className="tb-part-id font-mono">{activeWorkbenchComp.id}</span>
                                            </div>
                                            <button
                                                type="button"
                                                className="tb-modal-trigger"
                                                onClick={() => setInspectedComp(activeWorkbenchComp)}
                                                title="Full Datasheet Modal"
                                            >
                                                <i className="ri-fullscreen-line"></i>
                                            </button>
                                        </div>

                                        {/* Visual Preview Stage (Fixed Proportions) */}
                                        <div className="testbench-visual-stage">
                                            <div className="tb-stage-canvas">
                                                <ComponentArt
                                                    type={activeWorkbenchComp.type || activeWorkbenchComp.id}
                                                    color={activeWorkbenchComp.id?.includes("led") ? previewLedColor : activeWorkbenchComp.color}
                                                />
                                            </div>
                                        </div>

                                        {/* Controls */}
                                        <div className="testbench-controls-scroll">
                                            {renderInteractiveControls(activeWorkbenchComp)}

                                            {/* Pinout Breakout */}
                                            {activeSpecs?.pins && (
                                                <div className="wb-pinout-section">
                                                    <div className="wb-card-title">
                                                        <i className="ri-links-line"></i>
                                                        <span>Terminal Pinout ({activeSpecs.pins.length} Pins)</span>
                                                    </div>
                                                    <div className="wb-pins-wrap">
                                                        {activeSpecs.pins.map((pin, i) => {
                                                            const pName = typeof pin === "string" ? pin : pin.name;
                                                            return (
                                                                <span key={i} className="wb-pin-badge font-mono">
                                                                    <span className="pin-num">{i + 1}</span>
                                                                    <span className="pin-name">{pName}</span>
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Bottom Action */}
                                        <div className="testbench-footer-actions">
                                            <button
                                                type="button"
                                                className="tb-btn-insert"
                                                onClick={() => handleLaunchInWorkspace(activeWorkbenchComp)}
                                            >
                                                <i className="ri-add-line"></i>
                                                <span>Insert into Active Circuit</span>
                                            </button>
                                        </div>
                                    </div>
                                </motion.aside>
                                )}
                            </AnimatePresence>
                        </motion.div>
                    )}
                    </AnimatePresence>
                </main>
            </div>

            {/* FULL INSPECTOR MODAL (When clicking inspect or test in Grid view — Portal above Topbar) */}
            {typeof document !== "undefined" && createPortal(
                <AnimatePresence>
                    {inspectedComp && (
                        <motion.div
                            className="inspector-modal-backdrop"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            onClick={() => setInspectedComp(null)}
                        >
                            <motion.div
                                className="inspector-modal-window"
                                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                                transition={{ duration: 0.2 }}
                                onClick={(e) => e.stopPropagation()}
                            >
                            {/* Modal Header */}
                            <div className="modal-top-bar">
                                <div className="modal-title-wrap">
                                    <span className="modal-badge font-mono">HARDWARE INSPECTOR</span>
                                    <h2>{inspectedComp.name}</h2>
                                    <span className="modal-id font-mono">ID: {inspectedComp.id}</span>
                                </div>
                                <button type="button" className="modal-close-cross" onClick={() => setInspectedComp(null)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="modal-content-grid">
                                <div className="modal-left-column">
                                    <div className="modal-art-box">
                                        <ComponentArt
                                            type={inspectedComp.type || inspectedComp.id}
                                            color={inspectedComp.id?.includes("led") ? previewLedColor : inspectedComp.color}
                                        />
                                    </div>
                                    {renderInteractiveControls(inspectedComp)}
                                </div>

                                <div className="modal-right-column">
                                    <div className="modal-spec-block">
                                        <h3>Specifications</h3>
                                        <p>{inspectedComp.desc}</p>
                                    </div>

                                    {(() => {
                                        const req = getComponentRequirements(inspectedComp);
                                        if (!req) return null;
                                        return (
                                            <div className="modal-spec-block">
                                                <h3>Electrical &amp; Wiring Requirements</h3>
                                                <p style={{ marginBottom: 6 }}>
                                                    <strong>Voltage:</strong> {req.voltage} · <strong>Current:</strong> {req.current}
                                                </p>
                                                {req.requirements?.length > 0 && (
                                                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.5, color: "#94a3b8" }}>
                                                        {req.requirements.map((r, idx) => (
                                                            <li key={idx}>{r}</li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {getComponentSpecs(inspectedComp)?.pins && (
                                        <div className="modal-spec-block">
                                            <h3>Pinout Breakout</h3>
                                            <div className="modal-pins-list">
                                                {getComponentSpecs(inspectedComp).pins.map((pin, i) => (
                                                    <div key={i} className="modal-pin-row">
                                                        <span className="modal-pin-n font-mono">{i + 1}</span>
                                                        <span className="modal-pin-title font-mono">{pin.name || pin}</span>
                                                        <span className="modal-pin-desc">{pin.desc || "Digital terminal node"}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="modal-bottom-actions">
                                <button type="button" className="btn-modal-close" onClick={() => setInspectedComp(null)}>
                                    Close
                                </button>
                                <button
                                    type="button"
                                    className="btn-modal-close"
                                    style={{ borderColor: "rgba(56,189,248,0.4)", color: "#7dd3fc" }}
                                    onClick={() => setPinoutComp(inspectedComp)}
                                >
                                    <i className="ri-cpu-line"></i>
                                    <span> Pinout &amp; Datasheet</span>
                                </button>
                                <button
                                    type="button"
                                    className="btn-modal-use"
                                    onClick={() => {
                                        setInspectedComp(null);
                                        handleLaunchInWorkspace(inspectedComp);
                                    }}
                                >
                                    <i className="ri-add-line"></i>
                                    <span>Insert into Workspace</span>
                                </button>
                            </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {pinoutComp && (
                <PinoutInspectorModal
                    component={pinoutComp}
                    onClose={() => setPinoutComp(null)}
                />
            )}
        </div>
    );
}
