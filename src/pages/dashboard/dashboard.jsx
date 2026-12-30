import "./dashboard.css";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import NewProjectModal from "../../components/NewProjectModal/NewProjectModal";
import ProjectPreviewModal from "../../components/common/ProjectPreviewModal";
import ConfirmDeleteModal from "../../components/common/ConfirmDeleteModal";
import WorkspaceCircuitThumbnail from "../../components/common/WorkspaceCircuitThumbnail";
import { ComponentArt } from "../../components/common/ComponentArt";
import TwinFileIcon from "../../components/common/TwinFileIcon";
import cloudProjectService from "../../services/cloudProjectService";

const PROJECTS_STORAGE_KEY = "twinlab_user_projects";
const ACTIVE_STORAGE_KEY = "twinlab_active_project";
const DRAFT_STORAGE_KEY = "twinlab_workspace_draft";

export const STARTER_TEMPLATES = [
    {
        id: "arduino",
        boardType: "arduino-uno",
        name: "Arduino Uno R3",
        chip: "ATmega328P",
        badge: "Beginner Friendly",
        desc: "The world's favorite board for learning electronics. Build LED circuits, read pushbuttons, and test sensors.",
        specs: ["14 Digital Pins", "6 Analog Inputs", "Beginner Safe 5V"],
        icon: "ri-router-line",
        accent: "#3B9CFF"
    },
    {
        id: "esp32",
        boardType: "esp32-s3",
        name: "ESP32 IoT Node",
        chip: "ESP32-S3",
        badge: "Wi-Fi & Bluetooth",
        desc: "High-performance dual-core board with built-in Wi-Fi and Bluetooth. Great for smart home and IoT projects.",
        specs: ["Wi-Fi & Bluetooth", "Dual-Core 240MHz", "44 GPIO Pins"],
        icon: "ri-cpu-line",
        accent: "#FF8A00"
    },
    {
        id: "pi",
        boardType: "raspberry-pi-pico",
        name: "Raspberry Pi Pico",
        chip: "RP2040",
        badge: "MicroPython Ready",
        desc: "Fast, modern board designed by Raspberry Pi. Excellent for Python enthusiasts and compact embedded projects.",
        specs: ["Dual 133MHz Cores", "MicroPython & C++", "264KB Memory"],
        icon: "ri-computer-line",
        accent: "#A855F7"
    },
    {
        id: "blank",
        boardType: null,
        name: "Blank Canvas",
        chip: "Clean Workspace",
        badge: "Build From Scratch",
        desc: "Start with a 100% clean canvas. Freeform placement for your own microcontrollers, breadboards, and custom sensors.",
        specs: ["Zero Components", "Pure Blank Canvas", "Complete Freedom"],
        icon: "ri-layout-grid-line",
        accent: "#10B981"
    }
];

function buildStarterCircuit(templateId, now = Date.now()) {
    if (templateId === "esp32") {
        const espBlink = `// ESP32 DevKit V1 Blink (GPIO 2)
const int LED_PIN = 2;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
  Serial.println("ESP32 Blink Ready!");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("GPIO2: HIGH");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.println("GPIO2: LOW");
  delay(500);
}`;
        return {
            components: [
                { id: `esp32-${now}`, type: "esp32-devkit", name: "ESP32 DevKit V1", x: 160, y: 160, flashedCode: espBlink, codeDraft: espBlink, isFlashed: true },
                { id: `bb-${now + 1}`, type: "breadboard-half", name: "Breadboard (Half)", x: 480, y: 160 },
                { id: `res-${now + 2}`, type: "resistor", name: "Resistor (220Ω)", resistance: 220, x: 672, y: 272 },
                { id: `led-${now + 3}`, type: "led", name: "5mm LED (Blue)", color: "#3b82f6", x: 736, y: 288 }
            ],
            wires: [
                // D2 (160+192=352, 160+208=368) -> Resistor col (672, 240)
                { id: `wire-${now + 4}`, color: "#3b82f6", points: [{ x: 352, y: 368 }, { x: 672, y: 240 }] },
                // GND (160+16=176, 160+224=384) -> LED Cathode col (752, 240)
                { id: `wire-${now + 5}`, color: "#0f172a", points: [{ x: 176, y: 384 }, { x: 752, y: 240 }] }
            ]
        };
    }
    if (templateId === "arduino") {
        return {
            components: [
                { id: `ard-${now}`, type: "arduino-uno", name: "Arduino Uno R3", x: 144, y: 160 },
                { id: `bb-${now + 1}`, type: "breadboard-half", name: "Breadboard (Half)", x: 512, y: 160 },
                { id: `res-${now + 2}`, type: "resistor", name: "Resistor (220Ω)", resistance: 220, x: 704, y: 272 },
                { id: `led-${now + 3}`, type: "led", name: "5mm LED (Red)", color: "#ef4444", x: 768, y: 288 }
            ],
            wires: [
                // D13 (144+96=240, 160+16=176) -> Resistor col (704, 240)
                { id: `wire-${now + 4}`, color: "#ef4444", points: [{ x: 240, y: 176 }, { x: 704, y: 240 }] },
                // GND (144+80=224, 160+16=176) -> LED Cathode col (784, 240)
                { id: `wire-${now + 5}`, color: "#0f172a", points: [{ x: 224, y: 176 }, { x: 784, y: 240 }] }
            ]
        };
    }
    if (templateId === "pi") {
        const picoBlink = `# Raspberry Pi Pico MicroPython Blink (GP25 + GP15)
from machine import Pin
import utime

onboard_led = Pin(25, Pin.OUT)
ext_led = Pin(15, Pin.OUT)
print("Raspberry Pi Pico Ready!")

while True:
    onboard_led.toggle()
    ext_led.toggle()
    print("LED Toggled")
    utime.sleep(0.5)
`;
        return {
            components: [
                { id: `pico-${now}`, type: "raspberry-pi-pico", name: "Raspberry Pi Pico", x: 160, y: 160, flashedCode: picoBlink, codeDraft: picoBlink, isFlashed: true },
                { id: `bb-${now + 1}`, type: "breadboard-half", name: "Breadboard (Half)", x: 480, y: 160 },
                { id: `res-${now + 2}`, type: "resistor", name: "Resistor (220Ω)", resistance: 220, x: 672, y: 272 },
                { id: `led-${now + 3}`, type: "led", name: "5mm LED (Green)", color: "#10b981", x: 736, y: 288 }
            ],
            wires: [
                // GP15 (160+16=176, 160+336=496) -> Resistor col (672, 240)
                { id: `wire-${now + 4}`, color: "#10b981", points: [{ x: 176, y: 496 }, { x: 672, y: 240 }] },
                // GND (160+16=176, 160+304=464) -> LED Cathode col (752, 240)
                { id: `wire-${now + 5}`, color: "#0f172a", points: [{ x: 176, y: 464 }, { x: 752, y: 240 }] }
            ]
        };
    }
    const boardMap = {
        "arduino-mega": { type: "arduino-mega", name: "Arduino Mega 2560" },
        "arduino-nano": { type: "arduino-nano", name: "Arduino Nano" },
        "esp8266-nodemcu": { type: "esp8266-nodemcu", name: "ESP8266 NodeMCU" },
        "stm32-nucleo": { type: "stm32-nucleo", name: "STM32 Nucleo-64" },
        "stm32-blue-pill": { type: "stm32-blue-pill", name: "STM32 Blue Pill" },
        "teensy-41": { type: "teensy-41", name: "Teensy 4.1" },
        "nordic-nrf52840": { type: "nordic-nrf52840", name: "Nordic nRF52840" },
        attiny85: { type: "attiny85", name: "ATtiny85" }
    };
    const board = boardMap[templateId];
    if (board) {
        return {
            components: [
                { id: `${templateId}-${now}`, type: board.type, name: board.name, x: 160, y: 160 },
                { id: `bb-${now + 1}`, type: "breadboard-half", name: "Breadboard (Half)", x: 520, y: 160 }
            ],
            wires: []
        };
    }
    return { components: [], wires: [] };
}

const ARCHITECTURE_CORES = [
    {
        id: "arduino",
        name: "Arduino Uno (ATmega328P)",
        family: "Microchip 8-bit AVR",
        clock: "16 MHz (Beginner Friendly)",
        cores: "Single-Core 8-bit",
        sram: "2 KB RAM",
        flash: "32 KB Flash",
        gpio: "14 Digital + 6 Analog Pins",
        bestFor: "Beginners, School Labs & Easy Prototyping",
        protocols: ["Arduino C++", "Block Coding", "Serial USB"],
        accent: "#3B9CFF",
        desc: "The gold standard for learning electronics. Runs at 5V with forgiving wiring, simple C++ code, and thousands of online tutorials.",
        status: "BEGINNER FRIENDLY • 5V",
        pins: [
            { pin: "Pin 13", type: "Built-in LED", state: "Blinking (1 Hz)" },
            { pin: "Pin 11", type: "PWM / Analog Out", state: "Ready" },
            { pin: "Pin 10", type: "Digital Output", state: "HIGH (5V)" },
            { pin: "Pin A0", type: "Analog Sensor In", state: "2.54V (ADC)" },
            { pin: "5V Power", type: "Power Rail", state: "5.00V DC" },
            { pin: "GND", type: "Ground", state: "0.00V" }
        ]
    },
    {
        id: "esp32",
        name: "ESP32-S3 DevKit",
        family: "Espressif Systems",
        clock: "240 MHz (Fast & Powerful)",
        cores: "Dual-Core 32-bit",
        sram: "512 KB RAM",
        flash: "8 MB Flash",
        gpio: "44 Pins (3.3V Logic)",
        bestFor: "Smart Home, Wi-Fi & Internet of Things",
        protocols: ["Wi-Fi 4", "Bluetooth 5", "Web Servers", "I2C / SPI"],
        accent: "#FF8A00",
        desc: "Ultra-fast chip with built-in Wi-Fi and Bluetooth. Perfect for connecting your circuits to web apps, smartphones, and IoT dashboards.",
        status: "HIGH SPEED • WI-FI & BLE",
        pins: [
            { pin: "GPIO 2", type: "Built-in Blue LED", state: "Active" },
            { pin: "GPIO 4", type: "ADC / Analog Sensor", state: "Ready" },
            { pin: "GPIO 21", type: "I2C SDA (Data)", state: "Pull-up" },
            { pin: "GPIO 22", type: "I2C SCL (Clock)", state: "100 kHz" },
            { pin: "3.3V Power", type: "Power Rail", state: "3.30V DC" },
            { pin: "GND", type: "Ground", state: "0.00V" }
        ]
    },
    {
        id: "pi",
        name: "Raspberry Pi Pico",
        family: "Raspberry Pi RP2040",
        clock: "133 MHz (Dual ARM)",
        cores: "Dual Cortex-M0+",
        sram: "264 KB RAM",
        flash: "2 MB Flash",
        gpio: "30 Multi-Function Pins",
        bestFor: "MicroPython Lovers, Fast I/O & Robotics",
        protocols: ["MicroPython", "C/C++ SDK", "Dual UART", "SPI / I2C"],
        accent: "#A855F7",
        desc: "Modern silicon developed by Raspberry Pi with native MicroPython support. Extremely versatile, low-cost, and easy to program.",
        status: "DUAL ARM • MICROPYTHON",
        pins: [
            { pin: "GP25", type: "Onboard Green LED", state: "Pulsing" },
            { pin: "GP0", type: "Serial TX (Send)", state: "115200 Baud" },
            { pin: "GP1", type: "Serial RX (Receive)", state: "Listening" },
            { pin: "GP26 (A0)", type: "Analog Sensor In", state: "1.65V" },
            { pin: "3.3V Out", type: "Power Rail", state: "3.30V DC" },
            { pin: "GND", type: "Ground", state: "0.00V" }
        ]
    },
    {
        id: "logic",
        name: "Digital Logic Chips (74HC)",
        family: "Discrete CMOS Gates",
        clock: "Instant (Nanosecond)",
        cores: "Hardware Logic Gates",
        sram: "Flip-Flop Memory",
        flash: "Pure Hardware",
        gpio: "Standard 14-Pin Chips",
        bestFor: "Learning Computer Science & Boolean Logic",
        protocols: ["AND / OR / NOT", "NAND / NOR / XOR", "5V TTL Logic"],
        accent: "#10B981",
        desc: "Pure electronic logic gates without any code. Wire up AND, OR, and NOT gates to see how computer chips calculate and store bits.",
        status: "PURE HARDWARE • ZERO CODE",
        pins: [
            { pin: "Input A", type: "Logic Input 1", state: "HIGH (1)" },
            { pin: "Input B", type: "Logic Input 2", state: "HIGH (1)" },
            { pin: "Output Y", type: "AND Gate Result", state: "HIGH (1)" },
            { pin: "VCC", type: "Power Rail", state: "5.00V" },
            { pin: "GND", type: "Ground", state: "0.00V" },
            { pin: "Gate Speed", type: "Gate Delay", state: "< 10 ns (Instant)" }
        ]
    }
];

function sortProjectsByRecent(list) {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
        const tA = a?.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tB = b?.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return tB - tA;
    });
}

function getInitialProjects() {
    try {
        const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
        if (saved !== null) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                const unique = [];
                const seenIds = new Set();
                for (const item of sortProjectsByRecent(parsed)) {
                    if (!item || (item.id && seenIds.has(item.id))) continue;
                    if (item.id) seenIds.add(item.id);
                    unique.push(item);
                }
                return unique;
            }
        }
    } catch (e) {
        console.error("Storage error:", e);
    }

    return [];
}

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.08 }
    }
};

const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" } }
};

// ============================================================
// DYNAMIC REAL PROJECT LIVE CIRCUIT MINI PREVIEW
// 90%-100% Close-to-Real Hardware Renderers with Symmetrical Centering
// ============================================================
function renderMiniComponent(c, id) {
    const cx = c.x || 0;
    const cy = c.y || 0;
    const rot = c.rotation || 0;

    // 1. Breadboards (Exact 1:1 Standard 560x288, Mini 352x224, Full 1040x288)
    if (c.type?.startsWith("breadboard")) {
        const isMini = c.type === "breadboard-mini";
        const isFull = c.type === "breadboard-full";
        const bbW = isMini ? 352 : isFull ? 1040 : 560;
        const bbH = isMini ? 224 : 288;
        const cols = isMini ? 17 : isFull ? 60 : 30;

        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                {/* Real Cream/White Solderless Breadboard Body */}
                <rect width={bbW} height={bbH} rx="8" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
                <rect x="4" y="4" width={bbW - 8} height={bbH - 8} rx="6" fill="none" stroke="#e2e8f0" strokeWidth="1.2" />

                {/* Top Power Bus Rails (+ Red / - Blue) */}
                <line x1="36" y1="16" x2={bbW - 36} y2="16" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                <line x1="36" y1="48" x2={bbW - 36} y2="48" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />

                {/* Center IC DIP Valley Trough */}
                <rect x="16" y={isMini ? 92 : 140} width={bbW - 32} height={isMini ? 10 : 8} rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />

                {/* Bottom Power Bus Rails (- Blue / + Red) */}
                {!isMini && (
                    <>
                        <line x1="36" y1="248" x2={bbW - 36} y2="248" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
                        <line x1="36" y1="280" x2={bbW - 36} y2="280" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                    </>
                )}

                {/* Column Tie-Point Matrix on 16px Grid */}
                {[...Array(cols)].map((_, i) => {
                    const colX = 48 + i * 16;
                    return (
                        <g key={i}>
                            {/* Power rail tie points */}
                            <circle cx={colX} cy="16" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="48" r="2.2" fill="#0f172a" />
                            {/* Upper rows: a, b, c, d, e */}
                            <circle cx={colX} cy="80" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="96" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="112" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="128" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="144" r="2.2" fill="#0f172a" />
                            {/* Lower rows: f, g, h, i, j */}
                            <circle cx={colX} cy="176" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="192" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="208" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="224" r="2.2" fill="#0f172a" />
                            <circle cx={colX} cy="240" r="2.2" fill="#0f172a" />
                            {/* Bottom rails */}
                            {!isMini && (
                                <>
                                    <circle cx={colX} cy="248" r="2.2" fill="#0f172a" />
                                    <circle cx={colX} cy="280" r="2.2" fill="#0f172a" />
                                </>
                            )}
                        </g>
                    );
                })}
                <text x={bbW / 2} y={isMini ? 99 : 146} fill="#94a3b8" fontSize="8" fontWeight="bold" textAnchor="middle" letterSpacing="0.12em">
                    TWINLAB SOLDERLESS BREADBOARD
                </text>
            </g>
        );
    }

    // 2. Arduino Uno / Mega (Exact 1:1 Scale: 320 x 224)
    if (c.type?.includes("arduino")) {
        const isNano = c.type === "arduino-nano";
        if (isNano) {
            return (
                <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                    <rect width="160" height="96" rx="6" fill="#008784" stroke="#004d40" strokeWidth="1.8" />
                    <rect x="0" y="24" width="28" height="48" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                    <rect x="68" y="28" width="32" height="32" rx="4" fill="#09090b" transform="rotate(45 84 44)" />
                    <rect x="8" y="4" width="144" height="8" fill="#0f172a" />
                    <rect x="8" y="84" width="144" height="8" fill="#0f172a" />
                    <circle cx="44" cy="44" r="4" fill="#ef4444" />
                    <text x="110" y="52" fill="#ffffff" fontSize="10" fontWeight="900">NANO</text>
                </g>
            );
        }
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                {/* Official Teal Arduino PCB (320 x 224) */}
                <rect width="320" height="224" rx="12" fill="#008784" stroke="#004d40" strokeWidth="2" />
                {/* Silver USB-B Port */}
                <rect x="0" y="20" width="44" height="38" rx="4" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                <rect x="8" y="26" width="30" height="26" rx="2" fill="#ffffff" stroke="#94a3b8" strokeWidth="1" />
                {/* Black DC Barrel Jack */}
                <rect x="0" y="130" width="48" height="42" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                <circle cx="24" cy="151" r="8" fill="#64748b" />
                <circle cx="24" cy="151" r="3" fill="#000000" />
                {/* ATmega328P DIP-28 Main Microcontroller IC */}
                <rect x="110" y="96" width="130" height="36" rx="4" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <circle cx="118" cy="114" r="3" fill="#3f3f46" />
                <text x="175" y="119" fill="#ffffff" fontSize="10" fontWeight="bold" textAnchor="middle">ATmega328P-PU</text>
                {/* 16.000 MHz Crystal */}
                <ellipse cx="88" cy="62" rx="14" ry="8" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.2" />
                <text x="88" y="65" fill="#475569" fontSize="6.5" fontWeight="bold" textAnchor="middle">16.000</text>
                {/* Top Digital Pin Header at Y: 16 (Exact 16px pitch) */}
                <rect x="28" y="8" width="284" height="18" rx="2" fill="#18181b" stroke="#27272a" strokeWidth="1" />
                {[32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 192, 208, 224, 240, 256, 272, 288, 304].map(px => (
                    <circle key={px} cx={px} cy="16" r="2.6" fill="#e2e8f0" stroke="#000000" strokeWidth="0.8" />
                ))}
                {/* Bottom Power & Analog Pin Header at Y: 208 (Exact 16px pitch) */}
                <rect x="56" y="198" width="240" height="18" rx="2" fill="#18181b" stroke="#27272a" strokeWidth="1" />
                {[64, 80, 96, 112, 128, 144, 160, 176, 208, 224, 240, 256, 272, 288].map(px => (
                    <circle key={px} cx={px} cy="208" r="2.6" fill="#e2e8f0" stroke="#000000" strokeWidth="0.8" />
                ))}
                {/* Reset Pushbutton */}
                <circle cx="62" cy="78" r="8" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
                {/* Status LEDs */}
                <circle cx="260" cy="46" r="4" fill="#10b981" filter="drop-shadow(0 0 5px #10b981)" />
                <circle cx="260" cy="68" r="4" fill="#f59e0b" filter="drop-shadow(0 0 5px #f59e0b)" />
                <text x="175" y="160" fill="#ffffff" fontSize="15" fontWeight="900" textAnchor="middle" letterSpacing="0.08em">ARDUINO UNO</text>
            </g>
        );
    }

    // 3. ESP32 DevKit (Exact 1:1 Scale: 128 x 368)
    if (c.type?.includes("esp32")) {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                {/* Matte Black PCB (128 x 368) */}
                <rect width="128" height="368" rx="8" fill="#18181b" stroke="#27272a" strokeWidth="2" />
                {/* Gold PCB Antenna at top */}
                <path d="M 36 12 L 36 28 L 50 28 L 50 12 L 64 12 L 64 28 L 78 28 L 78 12 L 92 12" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
                {/* Silver RF Metal Shield Can */}
                <rect x="22" y="44" width="84" height="110" rx="6" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.5" />
                <text x="64" y="90" fill="#334155" fontSize="11" fontWeight="900" textAnchor="middle">ESPRESSIF</text>
                <text x="64" y="112" fill="#475569" fontSize="10" fontWeight="bold" textAnchor="middle">ESP32-S3</text>
                {/* USB-C Receptacle at bottom */}
                <rect x="44" y="340" width="40" height="24" rx="4" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
                {/* EN & BOOT buttons */}
                <circle cx="28" cy="334" r="6" fill="#d97706" />
                <circle cx="100" cy="334" r="6" fill="#d97706" />
                {/* Left Header Pins at X: 16 (19 pins on 16px pitch from Y: 48 to 336) */}
                <rect x="8" y="40" width="16" height="304" rx="2" fill="#09090b" />
                {[...Array(19)].map((_, i) => (
                    <circle key={`l-${i}`} cx="16" cy={48 + i * 16} r="2.6" fill="#e2e8f0" stroke="#000000" strokeWidth="0.8" />
                ))}
                {/* Right Header Pins at X: 112 (19 pins on 16px pitch from Y: 48 to 336) */}
                <rect x="104" y="40" width="16" height="304" rx="2" fill="#09090b" />
                {[...Array(19)].map((_, i) => (
                    <circle key={`r-${i}`} cx="112" cy={48 + i * 16} r="2.6" fill="#e2e8f0" stroke="#000000" strokeWidth="0.8" />
                ))}
                {/* Power LEDs */}
                <circle cx="36" cy="180" r="4" fill="#ef4444" filter="drop-shadow(0 0 5px #ef4444)" />
                <circle cx="92" cy="180" r="4" fill="#3b82f6" filter="drop-shadow(0 0 5px #3b82f6)" />
            </g>
        );
    }

    // 3b. ESP8266 NodeMCU V2/V3 (Exact 1:1 Scale: 304 x 144)
    if (c.type === "esp8266-nodemcu" || c.type === "esp8266") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="304" height="144" rx="8" fill="#18181b" stroke="#27272a" strokeWidth="2" />
                {/* Gold PCB Meandered WiFi Antenna */}
                <path
                    d="M 12 24 L 38 24 L 38 38 L 16 38 L 16 52 L 38 52 L 38 66 L 16 66 L 16 80 L 38 80 L 38 94 L 16 94 L 16 108 L 38 108 L 38 120 L 12 120"
                    fill="none"
                    stroke="#eab308"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                {/* ESP-12E Silver RF Shielding Can */}
                <rect x="52" y="32" width="110" height="80" rx="4" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.5" />
                <text x="107" y="62" fill="#334155" fontSize="12" fontWeight="900" textAnchor="middle">Wi-Fi</text>
                <text x="107" y="80" fill="#475569" fontSize="10" fontWeight="bold" textAnchor="middle">ESP8266MOD</text>
                <text x="107" y="96" fill="#64748b" fontSize="7" fontWeight="bold" textAnchor="middle">ISM 2.4GHz • PA +25dBm</text>
                {/* Micro-USB Port on Right */}
                <rect x="276" y="52" width="28" height="40" rx="3" fill="#94a3b8" stroke="#64748b" strokeWidth="1.5" />
                {/* RST and FLASH Pushbuttons */}
                <circle cx="282" cy="30" r="7" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                <text x="282" y="20" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">RST</text>
                <circle cx="282" cy="114" r="7" fill="#ca8a04" stroke="#78350f" strokeWidth="1" />
                <text x="282" y="130" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">FLASH</text>
                {/* Top and Bottom Pin Header Rows */}
                {[...Array(15)].map((_, i) => (
                    <g key={`nodemcu-pin-${i}`}>
                        <circle cx={48 + i * 16} cy="16" r="3" fill="#e2e8f0" stroke="#ca8a04" strokeWidth="1" />
                        <circle cx={48 + i * 16} cy="128" r="3" fill="#e2e8f0" stroke="#ca8a04" strokeWidth="1" />
                    </g>
                ))}
                {/* Status LEDs */}
                <circle cx="150" cy="42" r="3.5" fill="#0284c7" filter="drop-shadow(0 0 4px #0284c7)" />
                <circle cx="210" cy="100" r="3.5" fill="#ef4444" filter="drop-shadow(0 0 4px #ef4444)" />
                <text x="200" y="56" fill="#ffffff" fontSize="8" fontWeight="bold">NodeMCU</text>
            </g>
        );
    }

    // 3c. STM32 Nucleo-64 (Exact 1:1 Scale: 384 x 240)
    if (c.type === "stm32-nucleo" || c.type === "stm32-f401re") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="384" height="240" rx="12" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
                {/* ST Blue Brand Logo */}
                <path d="M 28 40 L 44 18 L 56 18 L 40 40 Z" fill="#0284c7" />
                <path d="M 48 40 L 60 22 L 70 22 L 58 40 Z" fill="#0284c7" />
                {/* ST-LINK Micro-USB Port on Left */}
                <rect x="0" y="68" width="30" height="40" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
                {/* Center STM32F401RET6 MCU */}
                <rect x="156" y="96" width="64" height="64" rx="4" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <text x="188" y="122" fill="#cbd5e1" fontSize="9" fontWeight="900" textAnchor="middle">ST</text>
                <text x="188" y="136" fill="#cbd5e1" fontSize="7.5" fontWeight="bold" textAnchor="middle">STM32F401RE</text>
                <text x="188" y="148" fill="#94a3b8" fontSize="6" textAnchor="middle">ARM CORTEX-M4</text>
                {/* 8.000 MHz Crystal */}
                <rect x="168" y="66" width="40" height="18" rx="9" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
                <text x="188" y="78" fill="#334155" fontSize="7" fontWeight="bold" textAnchor="middle">8.000</text>
                {/* Blue USER Button (PC13) and Black RESET Button */}
                <circle cx="260" cy="80" r="11" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                <text x="260" y="64" fill="#0284c7" fontSize="7" fontWeight="900" textAnchor="middle">USER</text>
                <circle cx="40" cy="180" r="11" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                <text x="40" y="200" fill="#0284c7" fontSize="7" fontWeight="900" textAnchor="middle">RESET</text>
                {/* Morpho Header Black Rails */}
                <rect x="72" y="10" width="290" height="18" rx="2" fill="#0f172a" />
                <rect x="56" y="212" width="250" height="18" rx="2" fill="#0f172a" />
                {/* Top Digital Pins */}
                {[80, 96, 112, 128, 144, 160, 176, 192, 208, 224, 240, 256, 272, 288, 304, 320, 336, 352].map(px => (
                    <circle key={`nucleo-top-${px}`} cx={px} cy="19" r="2.8" fill="#e2e8f0" stroke="#ca8a04" strokeWidth="0.8" />
                ))}
                {/* Bottom Analog/Power Pins */}
                {[64, 80, 96, 112, 128, 144, 160, 208, 224, 240, 256, 272, 288].map(px => (
                    <circle key={`nucleo-bot-${px}`} cx={px} cy="221" r="2.8" fill="#e2e8f0" stroke="#ca8a04" strokeWidth="0.8" />
                ))}
                {/* Status LEDs (LD2 Green on PA5/D13, LD3 Red PWR) */}
                <circle cx="228" cy="80" r="3.5" fill="#22c55e" filter="drop-shadow(0 0 5px #22c55e)" />
                <circle cx="260" cy="140" r="3.5" fill="#ef4444" filter="drop-shadow(0 0 5px #ef4444)" />
                {/* Large Nucleo Silkscreen Text */}
                <text x="320" y="146" fill="#0284c7" fontSize="16" fontWeight="900" textAnchor="middle">NUCLEO</text>
                <text x="320" y="164" fill="#0369a1" fontSize="12" fontWeight="bold" textAnchor="middle">F401RE</text>
            </g>
        );
    }

    // 3d. Teensy 4.1 (Exact 1:1 Scale: 416 x 112)
    if (c.type === "teensy-41" || c.type === "teensy41") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="416" height="112" rx="8" fill="#15803d" stroke="#166534" strokeWidth="2" />
                {/* Micro-USB Receptacle on Left */}
                <rect x="0" y="38" width="28" height="36" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
                {/* NXP i.MX RT1062 ARM Cortex-M7 @ 600 MHz Processor */}
                <rect x="160" y="26" width="60" height="60" rx="3" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <text x="190" y="52" fill="#ffffff" fontSize="9" fontWeight="900" textAnchor="middle">NXP</text>
                <text x="190" y="66" fill="#cbd5e1" fontSize="6.5" fontWeight="bold" textAnchor="middle">MIMXRT1062</text>
                <text x="190" y="76" fill="#94a3b8" fontSize="5.5" textAnchor="middle">600 MHz M7</text>
                {/* Winbond QSPI Flash Memory */}
                <rect x="272" y="66" width="24" height="20" rx="2" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                {/* Gold Program Pushbutton */}
                <circle cx="284" cy="50" r="10" fill="#ca8a04" stroke="#a16207" strokeWidth="1.5" />
                <circle cx="284" cy="50" r="6" fill="#eab308" />
                {/* Micro-SD Push-Push Card Slot on Right */}
                <rect x="340" y="18" width="76" height="76" rx="4" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
                <rect x="350" y="28" width="56" height="56" rx="2" fill="#0f172a" />
                {/* 24 Top & 24 Bottom Header Pins */}
                {[...Array(24)].map((_, i) => (
                    <g key={`teensy-pin-${i}`}>
                        <circle cx={16 + i * 16} cy="16" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                        <circle cx={16 + i * 16} cy="16" r="1.6" fill="#0f172a" />
                        <circle cx={16 + i * 16} cy="96" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                        <circle cx={16 + i * 16} cy="96" r="1.6" fill="#0f172a" />
                    </g>
                ))}
                {/* Orange User LED on Pin 13 */}
                <circle cx="228" cy="38" r="3" fill="#f97316" filter="drop-shadow(0 0 5px #f97316)" />
                <text x="110" y="58" fill="#ffffff" fontSize="11" fontWeight="900" letterSpacing="0.05em">Teensy 4.1</text>
            </g>
        );
    }

    // 4. PIR Motion Sensor (HC-SR501)
    if (c.type === "sensor-pir") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="105" height="75" rx="5" fill="#15803d" stroke="#166534" strokeWidth="1.5" />
                <circle cx="8" cy="8" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <circle cx="97" cy="8" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <circle cx="8" cy="67" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <circle cx="97" cy="67" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                {/* Concentric Faceted Fresnel Dome Lens */}
                <circle cx="52.5" cy="36" r="28" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="52.5" cy="36" r="21" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                <circle cx="52.5" cy="36" r="14" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                <circle cx="52.5" cy="36" r="7" fill="none" stroke="#cbd5e1" strokeWidth="1" />
                <line x1="24.5" y1="36" x2="80.5" y2="36" stroke="#e2e8f0" strokeWidth="0.8" />
                <line x1="52.5" y1="8" x2="52.5" y2="64" stroke="#e2e8f0" strokeWidth="0.8" />
                {/* Dual Orange Sensitivity & Time Trimmers */}
                <rect x="12" y="28" width="10" height="16" rx="2" fill="#ea580c" />
                <circle cx="17" cy="36" r="3" fill="#fb923c" />
                <rect x="83" y="28" width="10" height="16" rx="2" fill="#ea580c" />
                <circle cx="88" cy="36" r="3" fill="#fb923c" />
                {/* 3 Header Pins at bottom */}
                <rect x="44" y="68" width="17" height="7" rx="1" fill="#0f172a" />
                <circle cx="47" cy="72" r="1.5" fill="#ca8a04" />
                <circle cx="52.5" cy="72" r="1.5" fill="#ca8a04" />
                <circle cx="58" cy="72" r="1.5" fill="#ca8a04" />
                <text x="52.5" y="14" fill="#ffffff" fontSize="4.5" fontWeight="900" textAnchor="middle" letterSpacing="0.06em">PIR MOTION SENSOR</text>
            </g>
        );
    }

    // 5. Ultrasonic Sensor (HC-SR04)
    if (c.type === "sensor-ultrasonic") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="84" height="48" rx="4" fill="#0284c7" stroke="#0369a1" strokeWidth="1.2" />
                {/* Dual Aluminum Transducer Cylinders (T and R) */}
                <circle cx="22" cy="22" r="16" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="22" cy="22" r="12" fill="#0f172a" />
                <circle cx="62" cy="22" r="16" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="62" cy="22" r="12" fill="#0f172a" />
                <text x="22" y="26" fill="#ffffff" fontSize="9" fontWeight="900" textAnchor="middle">T</text>
                <text x="62" y="26" fill="#ffffff" fontSize="9" fontWeight="900" textAnchor="middle">R</text>
                {/* Crystal Oscillator */}
                <rect x="38" y="18" width="8" height="14" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                {/* 4 Header Pins at bottom */}
                <rect x="32" y="42" width="20" height="6" rx="1" fill="#0f172a" />
                <circle cx="35" cy="45" r="1.2" fill="#ca8a04" />
                <circle cx="39" cy="45" r="1.2" fill="#ca8a04" />
                <circle cx="43" cy="45" r="1.2" fill="#ca8a04" />
                <circle cx="47" cy="45" r="1.2" fill="#ca8a04" />
                <text x="42" y="10" fill="#ffffff" fontSize="4" fontWeight="bold" textAnchor="middle">HC-SR04</text>
            </g>
        );
    }

    // 6. Mabuchi 130 DC Motor (Matching Image 1: Bare Axle or Propeller)
    if (c.type === "motor-dc") {
        const isAxle = c.accessory === "axle";
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                {/* Brushed Steel Can (Diameter 80px centered at 24, -58) */}
                <circle cx="24" cy="-58" r="40" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
                <circle cx="24" cy="-58" r="36" fill="#cbd5e1" />
                <circle cx="24" cy="-58" r="32" fill="#64748b" opacity="0.15" />
                {/* Stamped Ventilation Louvers */}
                <path d="M -8 -66 C -12 -62, -12 -54, -8 -50" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                <path d="M 56 -66 C 60 -62, 60 -54, 56 -50" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                {/* Two Threaded M2 Screw Mounting Holes */}
                <circle cx="8" cy="-58" r="2.8" fill="#1e293b" stroke="#475569" strokeWidth="0.8" />
                <circle cx="40" cy="-58" r="2.8" fill="#1e293b" stroke="#475569" strokeWidth="0.8" />
                {/* Center Raised Zinc Collar Boss */}
                <circle cx="24" cy="-58" r="14" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
                {/* Sintered Bronze Bushing */}
                <circle cx="24" cy="-58" r="7" fill="#d97706" stroke="#92400e" strokeWidth="1" />
                {/* Hardened Steel Axle Shaft */}
                <circle cx="24" cy="-58" r="3.2" fill="#334155" />
                {/* 3-Blade Aviation Propeller (if not bare axle) */}
                {!isAxle && (
                    <g transform="translate(24, -58)">
                        <path d="M 0 0 C -5 -16, -10 -28, 0 -34 C 10 -28, 5 -16, 0 0" fill="#0ea5e9" stroke="#0284c7" strokeWidth="1" />
                        <path d="M 0 0 C -5 -16, -10 -28, 0 -34 C 10 -28, 5 -16, 0 0" fill="#0ea5e9" stroke="#0284c7" strokeWidth="1" transform="rotate(120)" />
                        <path d="M 0 0 C -5 -16, -10 -28, 0 -34 C 10 -28, 5 -16, 0 0" fill="#0ea5e9" stroke="#0284c7" strokeWidth="1" transform="rotate(240)" />
                        <circle cx="0" cy="0" r="6" fill="#0284c7" stroke="#ffffff" strokeWidth="1" />
                    </g>
                )}
                {/* Flexible Hookup Leads to (0, 0) and (48, 0) */}
                <path d="M 10 -35 C 6 -15, 2 -8, 0 0" stroke="#ef4444" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <path d="M 38 -35 C 42 -15, 46 -8, 48 0" stroke="#18181b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <circle cx="0" cy="0" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <circle cx="48" cy="0" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <text x="24" y="-84" fill="#ffffff" fontSize="4.5" fontWeight="900" textAnchor="middle">130 DC MOTOR</text>
            </g>
        );
    }

    // 6b. TT Geared DC Motor (Yellow BO Motor - Image 2)
    if (c.type === "motor-geared" || c.type === "motor-bo") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                {/* Yellow ABS Gearbox Body */}
                <rect x="-6" y="-98" width="60" height="52" rx="5" fill="#facc15" stroke="#ca8a04" strokeWidth="1.8" />
                {/* Assembly Screws on Gearbox */}
                <circle cx="0" cy="-92" r="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                <circle cx="48" cy="-92" r="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                <circle cx="48" cy="-52" r="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
                {/* White Nylon D-Shaft */}
                <circle cx="24" cy="-72" r="10" fill="#eab308" stroke="#ca8a04" strokeWidth="1" />
                <circle cx="24" cy="-72" r="6.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
                <rect x="22" y="-78.5" width="4" height="13" fill="#e2e8f0" />
                <circle cx="24" cy="-72" r="1.5" fill="#64748b" />
                {/* Rear 130 DC Motor Casing */}
                <rect x="6" y="-46" width="36" height="24" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
                {/* Clear Plastic Retention Strap (Translucent Clip) */}
                <rect x="3" y="-39" width="42" height="9" rx="2" fill="rgba(241,245,249,0.55)" stroke="#94a3b8" strokeWidth="0.8" />
                {/* Endbell Solder Terminals */}
                <rect x="12" y="-22" width="24" height="5" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                {/* Flexible Hookup Leads */}
                <path d="M 15 -18 C 10 -10, 4 -5, 0 0" stroke="#ef4444" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <path d="M 33 -18 C 38 -10, 44 -5, 48 0" stroke="#18181b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <circle cx="0" cy="0" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <circle cx="48" cy="0" r="3" fill="#ca8a04" stroke="#78350f" strokeWidth="0.8" />
                <text x="24" y="-103" fill="#ffffff" fontSize="4.5" fontWeight="900" textAnchor="middle">TT BO MOTOR</text>
            </g>
        );
    }

    // 7. Micro Servo SG90
    if (c.type === "servo-sg90") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="64" height="38" rx="3" fill="#0284c7" stroke="#0369a1" strokeWidth="1.2" />
                <circle cx="20" cy="19" r="12" fill="#0369a1" />
                <rect x="18" y="5" width="4" height="28" rx="2" fill="#ffffff" transform="rotate(35 20 19)" />
                <circle cx="20" cy="19" r="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                <rect x="-6" y="15" width="6" height="8" rx="1" fill="#0284c7" />
                <circle cx="-3" cy="19" r="1.5" fill="#ca8a04" />
                <rect x="64" y="15" width="6" height="8" rx="1" fill="#0284c7" />
                <circle cx="67" cy="19" r="1.5" fill="#ca8a04" />
                <text x="44" y="23" fill="#ffffff" fontSize="5.5" fontWeight="900" textAnchor="middle">SG90 9g</text>
            </g>
        );
    }

    // 8. 9V Battery
    if (c.type === "battery-9v") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="48" height="68" rx="4" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
                <rect x="0" y="0" width="48" height="12" rx="2" fill="#d97706" />
                <rect x="10" y="-8" width="9" height="9" rx="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
                <circle cx="34" cy="-4" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
                <rect x="8" y="24" width="32" height="16" rx="2" fill="#0284c7" opacity="0.85" />
                <text x="24" y="35" fill="#ffffff" fontSize="6.5" fontWeight="900" textAnchor="middle">9.0V</text>
                <text x="24" y="56" fill="#94a3b8" fontSize="4.5" fontWeight="bold" textAnchor="middle">TWINLAB</text>
            </g>
        );
    }

    // 9. AA / AAA Battery Pack
    if (c.type?.startsWith("battery-aa")) {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="76" height="52" rx="4" fill="#18181b" stroke="#27272a" strokeWidth="1.5" />
                <rect x="6" y="8" width="28" height="36" rx="2" fill="#334155" />
                <rect x="42" y="8" width="28" height="36" rx="2" fill="#334155" />
                <rect x="18" y="5" width="4" height="4" fill="#d97706" />
                <rect x="54" y="5" width="4" height="4" fill="#d97706" />
                <text x="20" y="28" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">AA</text>
                <text x="56" y="28" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">AA</text>
            </g>
        );
    }

    // 10. Coin Cell CR2032 3V
    if (c.type === "battery-coin") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <circle cx="18" cy="18" r="17" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.5" />
                <circle cx="18" cy="18" r="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                <text x="18" y="13" fill="#ef4444" fontSize="7" fontWeight="bold" textAnchor="middle">+</text>
                <text x="18" y="20" fill="#334155" fontSize="5" fontWeight="900" textAnchor="middle">CR2032</text>
                <text x="18" y="26" fill="#64748b" fontSize="4" fontWeight="bold" textAnchor="middle">3V</text>
            </g>
        );
    }

    // 11. Electrolytic Capacitor
    if (c.type === "capacitor-electrolytic") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="24" height="36" rx="4" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.2" />
                <rect x="2" y="0" width="20" height="5" rx="1" fill="#cbd5e1" />
                <rect x="17" y="0" width="5" height="36" fill="#ffffff" />
                <text x="19.5" y="14" fill="#1e3a8a" fontSize="6" fontWeight="bold" textAnchor="middle">−</text>
                <text x="19.5" y="26" fill="#1e3a8a" fontSize="6" fontWeight="bold" textAnchor="middle">−</text>
                <line x1="6" y1="36" x2="6" y2="48" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="18" y1="36" x2="18" y2="48" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="6" cy="48" r="2" fill="#ca8a04" />
                <circle cx="18" cy="48" r="2" fill="#ca8a04" />
                <text x="10" y="22" fill="#ffffff" fontSize="4" fontWeight="bold" textAnchor="middle">100µF</text>
            </g>
        );
    }

    // 12. Ceramic Capacitor
    if (c.type === "capacitor-ceramic") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <circle cx="12" cy="12" r="11" fill="#d97706" stroke="#b45309" strokeWidth="1" />
                <text x="12" y="14" fill="#ffffff" fontSize="5.5" fontWeight="bold" textAnchor="middle">104</text>
                <path d="M 7 22 L 7 28 L 5 32 L 5 38" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                <path d="M 17 22 L 17 28 L 19 32 L 19 38" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
                <circle cx="5" cy="38" r="1.8" fill="#ca8a04" />
                <circle cx="19" cy="38" r="1.8" fill="#ca8a04" />
            </g>
        );
    }

    // 13. Potentiometer
    if (c.type === "potentiometer") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <circle cx="18" cy="18" r="17" fill="#0284c7" stroke="#0369a1" strokeWidth="1.2" />
                <circle cx="18" cy="18" r="11" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
                <line x1="18" y1="18" x2="26" y2="10" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="6" y1="35" x2="6" y2="44" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="18" y1="35" x2="18" y2="44" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="30" y1="35" x2="30" y2="44" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="6" cy="44" r="2" fill="#ca8a04" />
                <circle cx="18" cy="44" r="2" fill="#ca8a04" />
                <circle cx="30" cy="44" r="2" fill="#ca8a04" />
                <text x="18" y="30" fill="#ffffff" fontSize="4.5" fontWeight="bold" textAnchor="middle">10kΩ</text>
            </g>
        );
    }

    // 14. Transistor (TO-92 NPN / PNP)
    if (c.type?.includes("transistor")) {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <path d="M 2 4 C 2 -4, 22 -4, 22 4 L 22 18 C 22 22, 2 22, 2 18 Z" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                <text x="12" y="11" fill="#cbd5e1" fontSize="4.5" fontWeight="bold" textAnchor="middle">2N2222</text>
                <line x1="5" y1="21" x2="2" y2="34" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="12" y1="21" x2="12" y2="34" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="19" y1="21" x2="22" y2="34" stroke="#cbd5e1" strokeWidth="1.2" />
                <circle cx="2" cy="34" r="1.8" fill="#ca8a04" />
                <circle cx="12" cy="34" r="1.8" fill="#ca8a04" />
                <circle cx="22" cy="34" r="1.8" fill="#ca8a04" />
            </g>
        );
    }

    // 15. N-MOSFET (TO-220 IRF540N)
    if (c.type?.includes("mosfet")) {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect x="4" y="0" width="28" height="14" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <circle cx="18" cy="7" r="3" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
                <rect x="0" y="14" width="36" height="26" rx="2" fill="#18181b" stroke="#27272a" strokeWidth="1" />
                <text x="18" y="30" fill="#ffffff" fontSize="5.5" fontWeight="bold" textAnchor="middle">IRF540N</text>
                <line x1="6" y1="40" x2="6" y2="54" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="18" y1="40" x2="18" y2="54" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="30" y1="40" x2="30" y2="54" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="6" cy="54" r="2" fill="#ca8a04" />
                <circle cx="18" cy="54" r="2" fill="#ca8a04" />
                <circle cx="30" cy="54" r="2" fill="#ca8a04" />
            </g>
        );
    }

    // 16. Piezo Buzzer
    if (c.type === "buzzer") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <circle cx="18" cy="18" r="17" fill="#0f172a" stroke="#334155" strokeWidth="1.2" />
                <circle cx="18" cy="18" r="7" fill="#000000" />
                <circle cx="18" cy="18" r="13" fill="none" stroke="#334155" strokeWidth="0.8" strokeDasharray="3 3" />
                <text x="28" y="14" fill="#ef4444" fontSize="6" fontWeight="bold">+</text>
                <text x="18" y="30" fill="#94a3b8" fontSize="4.5" textAnchor="middle">BUZZER</text>
            </g>
        );
    }

    // 17. Pushbutton
    if (c.type === "pushbutton" || c.type === "button") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="28" height="28" rx="3" fill="#18181b" stroke="#334155" strokeWidth="1" />
                <rect x="3" y="3" width="22" height="22" rx="2" fill="#94a3b8" />
                <circle cx="14" cy="14" r="7" fill="#ef4444" stroke="#b91c1c" strokeWidth="1" />
                <circle cx="5" cy="5" r="1" fill="#475569" />
                <circle cx="23" cy="5" r="1" fill="#475569" />
                <circle cx="5" cy="23" r="1" fill="#475569" />
                <circle cx="23" cy="23" r="1" fill="#475569" />
            </g>
        );
    }

    // 18. Slide / Toggle Switch
    if (c.type?.includes("switch")) {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="32" height="16" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <rect x="4" y="3" width="10" height="10" rx="1.5" fill="#0f172a" />
                <line x1="6" y1="16" x2="6" y2="24" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="16" y1="16" x2="16" y2="24" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="26" y1="16" x2="26" y2="24" stroke="#cbd5e1" strokeWidth="1.5" />
            </g>
        );
    }

    // 19. DIP IC Logic Gates & Motor Drivers (74HC08, 74HC00, L293D)
    if (c.type?.startsWith("ic-")) {
        const is16 = c.type === "ic-l293d" || (c.name || "").includes("L293");
        const pinIndices = is16 ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6];
        const bodyW = is16 ? 76 : 68;
        const textMidX = is16 ? 40 : 36;
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width={bodyW} height="26" rx="2" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                <path d="M 0 9 A 4 4 0 0 1 0 17" fill="none" stroke="#27272a" strokeWidth="1" />
                <circle cx="6" cy="6" r="1.5" fill="#3f3f46" />
                {pinIndices.map(i => (
                    <g key={i}>
                        <rect x={10 + i * 8} y="-4" width="3.5" height="4" fill="#cbd5e1" />
                        <rect x={10 + i * 8} y="26" width="3.5" height="4" fill="#cbd5e1" />
                    </g>
                ))}
                <text x={textMidX} y="16" fill="#ffffff" fontSize="5.5" fontWeight="bold" textAnchor="middle" letterSpacing="0.05em">
                    {(c.modelNumber || c.icCode || c.name?.match(/74HC\d+|L293D|555/i)?.[0] || (is16 ? "L293D" : "74HC08")).toUpperCase()}
                </text>
            </g>
        );
    }

    // 20. 16x2 Character LCD Module
    if (c.type?.startsWith("lcd")) {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="140" height="54" rx="4" fill="#15803d" stroke="#166534" strokeWidth="1.2" />
                <rect x="12" y="8" width="116" height="38" rx="2" fill="#09090b" stroke="#334155" strokeWidth="1" />
                <rect x="18" y="13" width="104" height="28" rx="2" fill="#0284c7" />
                <text x="24" y="24" fill="#ffffff" fontSize="6" fontFamily="monospace" fontWeight="bold">TWINLAB X LIVE</text>
                <text x="24" y="34" fill="#ffffff" fontSize="5" fontFamily="monospace">120 FPS NATIVE</text>
                <rect x="14" y="2" width="48" height="4" fill="#ca8a04" />
            </g>
        );
    }

    // 21. 5mm LED
    if (c.type === "led") {
        const ledCol = c.color || "#ef4444";
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <circle cx="12" cy="12" r="10" fill={ledCol} opacity="0.9" filter="drop-shadow(0 0 6px currentColor)" />
                <circle cx="10" cy="9" r="4" fill="#ffffff" opacity="0.6" />
                <line x1="7" y1="22" x2="7" y2="34" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="17" y1="22" x2="17" y2="34" stroke="#cbd5e1" strokeWidth="1.2" />
                <circle cx="7" cy="34" r="1.8" fill="#ca8a04" />
                <circle cx="17" cy="34" r="1.8" fill="#ca8a04" />
            </g>
        );
    }

    // 22. Resistor
    if (c.type === "resistor") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <line x1="0" y1="10" x2="48" y2="10" stroke="#cbd5e1" strokeWidth="1.5" />
                <rect x="10" y="4" width="28" height="12" rx="3" fill="#e2d9c8" stroke="#a89f91" strokeWidth="0.8" />
                <rect x="14" y="4" width="3" height="12" fill="#78350f" />
                <rect x="20" y="4" width="3" height="12" fill="#09090b" />
                <rect x="26" y="4" width="3" height="12" fill="#dc2626" />
                <rect x="33" y="4" width="2.5" height="12" fill="#ca8a04" />
            </g>
        );
    }

    // 23. Photoresistor LDR
    if (c.type === "photoresistor") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <circle cx="14" cy="14" r="13" fill="#fef3c7" stroke="#d97706" strokeWidth="1" />
                <path d="M 5 14 Q 9 8 14 14 T 23 14" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
                <line x1="7" y1="27" x2="7" y2="38" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="21" y1="27" x2="21" y2="38" stroke="#cbd5e1" strokeWidth="1.2" />
            </g>
        );
    }

    // 24. Multimeter
    if (c.type === "multimeter") {
        return (
            <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                <rect width="80" height="110" rx="8" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
                <rect x="8" y="8" width="64" height="32" rx="3" fill="#09090b" />
                <text x="40" y="28" fill="#38bdf8" fontSize="12" fontFamily="monospace" fontWeight="bold" textAnchor="middle">5.00 V</text>
                <circle cx="40" cy="68" r="18" fill="#18181b" stroke="#334155" strokeWidth="1.2" />
                <circle cx="40" cy="68" r="6" fill="#ca8a04" />
                <line x1="40" y1="68" x2="40" y2="52" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                <circle cx="28" cy="98" r="4" fill="#ef4444" />
                <circle cx="52" cy="98" r="4" fill="#09090b" />
            </g>
        );
    }

    // Default High-Fidelity Silicon Block Fallback
    return (
        <g key={c.id || id} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
            <rect width="36" height="24" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            <circle cx="4" cy="4" r="1.5" fill="#ca8a04" />
            <text x="18" y="15" fill="#94a3b8" fontSize="5" fontWeight="bold" textAnchor="middle">{c.name?.slice(0, 6) || "MODULE"}</text>
        </g>
    );
}

function getWireSvgPath(points, mode = "curved") {
    if (!points || points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

    if (mode === "straight") {
        return points.reduce((acc, pt, idx) => (idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`), "");
    }

    if (mode === "manhattan") {
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 1; i < points.length; i++) {
            const p0 = points[i - 1];
            const p1 = points[i];
            d += ` L ${p1.x} ${p0.y} L ${p1.x} ${p1.y}`;
        }
        return d;
    }

    // Default: "curved" (Realistic natural saggy jumper wire bezier matching WireLayer.jsx)
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1];
        const p1 = points[i];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const dist = Math.hypot(dx, dy);
        const sag = Math.min(36, Math.max(10, dist * 0.12));
        const cx1 = p0.x + dx * 0.25;
        const cy1 = p0.y + dy * 0.25 + sag;
        const cx2 = p0.x + dx * 0.75;
        const cy2 = p0.y + dy * 0.75 + sag;
        d += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p1.x} ${p1.y}`;
    }
    return d;
}

function ProjectCircuitMiniPreview({ project, onOpen, onDelete }) {
    const comps = project.components || [];
    const wires = project.wires || [];
    const hasComps = comps.length > 0;

    // Component dimension lookup for precise bounding box
    const getCompBounds = (c) => {
        const x = c.x || 0;
        const y = c.y || 0;
        let minX = x, maxX = x + 48, minY = y, maxY = y + 48;

        if (c.type?.startsWith("breadboard")) {
            const w = c.type === "breadboard-full" ? 1040 : c.type === "breadboard-mini" ? 352 : 560;
            const h = c.type === "breadboard-mini" ? 224 : 288;
            maxX = x + w;
            maxY = y + h;
        } else if (c.type?.includes("arduino")) {
            const w = c.type === "arduino-nano" ? 160 : 320;
            const h = c.type === "arduino-nano" ? 96 : 224;
            maxX = x + w;
            maxY = y + h;
        } else if (c.type?.includes("esp32") || c.type === "rpi-pico" || c.type === "raspberry-pi") {
            maxX = x + 128;
            maxY = y + 368;
        } else if (c.type === "resistor") {
            minX = x; maxX = x + 64;
            minY = y - 12; maxY = y + 12;
        } else if (c.type === "led") {
            minX = x - 6; maxX = x + 22;
            minY = y - 38; maxY = y + 6;
        } else if (c.type === "potentiometer") {
            minX = x - 8; maxX = x + 40;
            minY = y - 44; maxY = y + 6;
        } else if (c.type === "pushbutton" || c.type === "button") {
            minX = x; maxX = x + 48;
            minY = y; maxY = y + 32;
        } else if (c.type?.includes("switch")) {
            minX = x - 6; maxX = x + 38;
            minY = y - 24; maxY = y + 6;
        } else if (c.type === "battery-9v") {
            minX = x; maxX = x + 64;
            minY = y; maxY = y + 140;
        } else if (c.type === "buzzer") {
            minX = x - 20; maxX = x + 36;
            minY = y - 48; maxY = y + 6;
        } else if (c.type?.startsWith("lcd")) {
            minX = x; maxX = x + 280;
            minY = y; maxY = y + 120;
        } else if (c.type === "sensor-ultrasonic") {
            minX = x - 10; maxX = x + 58;
            minY = y - 58; maxY = y + 6;
        } else if (c.type === "sensor-pir") {
            minX = x - 12; maxX = x + 44;
            minY = y - 66; maxY = y + 6;
        } else if (c.type?.startsWith("motor")) {
            minX = x - 14; maxX = x + 62;
            minY = y - 82; maxY = y + 8;
        } else if (c.type?.startsWith("ic-")) {
            const is16 = c.type === "ic-l293d" || (c.name || "").includes("L293");
            maxX = x + (is16 ? 128 : 112);
            maxY = y + 48;
        }
        return { minX, maxX, minY, maxY };
    };

    // Calculate symmetrical bounding box centered around circuit coordinates
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    if (hasComps) {
        comps.forEach(c => {
            const b = getCompBounds(c);
            minX = Math.min(minX, b.minX);
            maxX = Math.max(maxX, b.maxX);
            minY = Math.min(minY, b.minY);
            maxY = Math.max(maxY, b.maxY);
        });
        if (wires.length > 0) {
            wires.forEach(w => {
                (w.points || []).forEach(pt => {
                    minX = Math.min(minX, pt.x);
                    maxX = Math.max(maxX, pt.x);
                    minY = Math.min(minY, pt.y);
                    maxY = Math.max(maxY, pt.y);
                });
            });
        }
    } else {
        minX = 0; maxX = 560; minY = 0; maxY = 288;
    }

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const rawW = Math.max(280, maxX - minX);
    const rawH = Math.max(140, maxY - minY);

    // Maintain a comfortable 2.05:1 aspect ratio centered symmetrically with balanced margins!
    const padding = 50;
    const targetAspect = 2.05;
    let finalW = rawW + padding * 2;
    let finalH = rawH + padding * 2;
    if (finalW / finalH < targetAspect) {
        finalW = finalH * targetAspect;
    } else {
        finalH = finalW / targetAspect;
    }

    const viewBoxX = Math.round(centerX - finalW / 2);
    const viewBoxY = Math.round(centerY - finalH / 2);
    const viewBox = `${viewBoxX} ${viewBoxY} ${Math.round(finalW)} ${Math.round(finalH)}`;

    return (
        <motion.div 
            className="hero-real-twin-preview"
            whileHover={{ y: -3, borderColor: project.accent || "#ff8a00" }}
            onClick={() => onOpen(project)}
            title="Click to open this simulated digital twin in workspace"
        >
            {/* Corner Decorators */}
            <div className="tech-corner-decor tl"></div>
            <div className="tech-corner-decor tr"></div>
            <div className="tech-corner-decor bl"></div>
            <div className="tech-corner-decor br"></div>

            {/* Top Status */}
            <div className="mini-preview-top">
                <div className="mini-badge-wrap">
                    <span className="live-pill">
                        <span className="live-dot pulse" />
                        ACTIVE CIRCUIT PREVIEW
                    </span>
                    <span className="live-fps-tag font-mono">READY TO RUN</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="mini-chip-tag font-mono">{project.chip || "Modular"}</span>
                    {onDelete && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(e);
                            }}
                            title={`Delete ${project.name}`}
                            style={{
                                width: 26,
                                height: 26,
                                borderRadius: 7,
                                border: "1px solid rgba(239, 68, 68, 0.35)",
                                background: "rgba(239, 68, 68, 0.14)",
                                color: "#f87171",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                fontSize: 13,
                                transition: "all 0.15s ease"
                            }}
                        >
                            <i className="ri-delete-bin-line" />
                        </button>
                    )}
                </div>
            </div>

            {/* Dynamic 1:1 Workspace Circuit Preview (Matches Popup 100%) */}
            <div className="mini-circuit-canvas">
                {hasComps || wires.length > 0 ? (
                    <WorkspaceCircuitThumbnail components={comps} wires={wires} routingMode={project?.routingMode} maxScale={0.92} padding={24} />
                ) : (
                    <div className="tc-thumb-empty">
                        <i className={project?.icon || "ri-cpu-line"} style={{ color: project?.accent || "#ff8a00" }} />
                        <span>Empty Canvas</span>
                    </div>
                )}
            </div>

            {/* Bottom Meta Bar */}
            <div className="mini-preview-meta">
                <div className="mini-project-ident">
                    <i className={project.icon || "ri-cpu-line"} style={{ color: project.accent || "#ff8a00" }} />
                    <div className="mini-project-names">
                        <h4>{project.name}</h4>
                        <span>{comps.length} Elements • {wires.length} Wires • {project.lastEdited || "Active"}</span>
                    </div>
                </div>

                <div className="mini-preview-action font-mono">
                    <span>Open in Workspace</span>
                    <i className="ri-arrow-right-line" />
                </div>
            </div>
        </motion.div>
    );
}

function ProjectCardCircuitThumb({ project }) {
    const comps = project?.components || [];
    const wires = project?.wires || [];

    if (comps.length === 0 && wires.length === 0) {
        return (
            <div className="tc-thumb-empty">
                <i className={project?.icon || "ri-cpu-line"} style={{ color: project?.accent || "#ff8a00" }} />
                <span>Empty Canvas</span>
            </div>
        );
    }

    return <WorkspaceCircuitThumbnail components={comps} wires={wires} routingMode={project?.routingMode} maxScale={0.85} padding={24} />;
}

function HeroEmptyShowcase({ onCreate }) {
    return (
        <motion.div 
            className="hero-empty-showcase hero-plus-showcase"
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={onCreate}
            style={{ cursor: "pointer" }}
            title="Create New Twin"
            aria-label="New Twin"
        >
            {/* Floating PCB Silicon Visual (No Background Box) */}
            <div className="showcase-visual-canvas hero-plus-canvas hero-plus-canvas-only">
                <svg className="hero-plus-pcb-art" viewBox="0 0 480 260" fill="none" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                        <linearGradient id="pcbTraceAmber" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="rgba(255,138,0,0.08)" />
                            <stop offset="50%" stopColor="rgba(255,138,0,0.55)" />
                            <stop offset="100%" stopColor="rgba(255,138,0,0.12)" />
                        </linearGradient>
                        <linearGradient id="pcbTraceCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="rgba(56,189,248,0.08)" />
                            <stop offset="50%" stopColor="rgba(56,189,248,0.55)" />
                            <stop offset="100%" stopColor="rgba(56,189,248,0.12)" />
                        </linearGradient>
                    </defs>

                    {/* Left PCB Traces converging to center QFP socket */}
                    <path className="pcb-trace" d="M 0 54 L 88 54 L 128 96 L 194 96" stroke="url(#pcbTraceAmber)" strokeWidth="2" />
                    <path className="pcb-trace" d="M 0 130 L 184 130" stroke="url(#pcbTraceCyan)" strokeWidth="2.2" />
                    <path className="pcb-trace" d="M 0 206 L 96 206 L 136 164 L 194 164" stroke="rgba(16,185,129,0.34)" strokeWidth="2" />
                    <path className="pcb-trace" d="M 46 0 L 46 34 L 78 54" stroke="rgba(56,189,248,0.24)" strokeWidth="1.6" />
                    <path className="pcb-trace" d="M 64 260 L 64 226 L 96 206" stroke="rgba(255,138,0,0.24)" strokeWidth="1.6" />

                    {/* Animated Signal Pulses (brighten & flow on hover) */}
                    <path className="pcb-signal-pulse" d="M 0 54 L 88 54 L 128 96 L 194 96" stroke="#FF8A00" strokeWidth="2.2" strokeLinecap="round" />
                    <path className="pcb-signal-pulse delay-1" d="M 0 130 L 184 130" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />

                    {/* Right PCB Traces radiating out */}
                    <path className="pcb-trace" d="M 286 96 L 352 96 L 392 54 L 480 54" stroke="url(#pcbTraceCyan)" strokeWidth="2" />
                    <path className="pcb-trace" d="M 296 130 L 480 130" stroke="url(#pcbTraceAmber)" strokeWidth="2.2" />
                    <path className="pcb-trace" d="M 286 164 L 344 164 L 384 206 L 480 206" stroke="rgba(16,185,129,0.34)" strokeWidth="2" />
                    <path className="pcb-trace" d="M 416 0 L 416 34 L 392 54" stroke="rgba(255,138,0,0.24)" strokeWidth="1.6" />
                    <path className="pcb-trace" d="M 402 260 L 402 226 L 384 206" stroke="rgba(56,189,248,0.24)" strokeWidth="1.6" />

                    <path className="pcb-signal-pulse delay-2" d="M 296 130 L 480 130" stroke="#FF8A00" strokeWidth="2.4" strokeLinecap="round" />
                    <path className="pcb-signal-pulse delay-1" d="M 286 96 L 352 96 L 392 54 L 480 54" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />

                    {/* Solder Vias & Gold Pads */}
                    <circle cx="88" cy="54" r="3.5" fill="#FF8A00" opacity="0.8" />
                    <circle cx="128" cy="96" r="3" fill="#fbbf24" opacity="0.85" />
                    <circle cx="96" cy="206" r="3.5" fill="#10b981" opacity="0.75" />
                    <circle cx="352" cy="96" r="3" fill="#38bdf8" opacity="0.85" />
                    <circle cx="392" cy="54" r="3.5" fill="#38bdf8" opacity="0.8" />
                    <circle cx="384" cy="206" r="3.5" fill="#10b981" opacity="0.75" />
                </svg>

                <div className="hero-plus-container">
                    <div className="hero-plus-orb-halo" aria-hidden="true"></div>
                    <div className="hero-plus-icon-orb hero-plus-icon-orb-lg">
                        <span className="orb-pin-row top" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                        <span className="orb-pin-row bottom" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                        <span className="orb-pin-col left" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                        <span className="orb-pin-col right" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                        <i className="ri-add-line hero-big-plus-icon"></i>
                    </div>
                    <span className="new-twin-badge">New Twin</span>
                </div>
            </div>
        </motion.div>
    );
}

function Dashboard({ onOpenWorkspace }) {
    const [projects, setProjects] = useState(getInitialProjects);
    const [openModal, setOpenModal] = useState(false);
    const [selectedTemplateForModal, setSelectedTemplateForModal] = useState("esp32");
    const [previewProject, setPreviewProject] = useState(null);
    const [activeCoreTab, setActiveCoreTab] = useState("esp32");
    const [projectFilter, setProjectFilter] = useState("all");

    // Sync with localStorage
    useEffect(() => {
        const handleSync = () => {
            try {
                const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed)) {
                        setProjects(sortProjectsByRecent(parsed));
                    }
                } else {
                    setProjects([]);
                }
            } catch (e) {}
        };
        handleSync();
        window.addEventListener("storage", handleSync);
        window.addEventListener("focus", handleSync);
        window.addEventListener("twinlab:project_saved", handleSync);
        return () => {
            window.removeEventListener("storage", handleSync);
            window.removeEventListener("focus", handleSync);
            window.removeEventListener("twinlab:project_saved", handleSync);
        };
    }, []);

    const [showQuickStartBanner, setShowQuickStartBanner] = useState(() => {
        try {
            return localStorage.getItem("twinlab_quickstart_dismissed_v1") !== "1";
        } catch {
            return true;
        }
    });

    const toggleQuickStartBanner = (show) => {
        setShowQuickStartBanner(show);
        try {
            if (show) localStorage.removeItem("twinlab_quickstart_dismissed_v1");
            else localStorage.setItem("twinlab_quickstart_dismissed_v1", "1");
        } catch {}
    };

    const getNextProjectName = () => {
        let maxNum = 0;
        projects.forEach(p => {
            const match = p.name && p.name.match(/^Project\s*-\s*(\d+)$/i);
            if (match) {
                const num = parseInt(match[1], 10);
                if (num > maxNum) maxNum = num;
            }
        });
        return `Project - ${maxNum + 1}`;
    };

    const suggestedName = getNextProjectName();

    const activeProject = (() => {
        if (!projects || projects.length === 0) return null;
        try {
            const activeRaw = localStorage.getItem(ACTIVE_STORAGE_KEY);
            if (activeRaw) {
                const parsed = JSON.parse(activeRaw);
                if (parsed && parsed.id) {
                    // Always reconcile the name from the saved projects list (most up-to-date)
                    const saved = projects.find(p => p.id === parsed.id);
                    if (saved) return saved;
                    if ((parsed.components && parsed.components.length > 0) || (parsed.wires && parsed.wires.length > 0) || parsed.name) {
                        return parsed;
                    }
                }
            }
            const draftRaw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
            if (draftRaw) {
                const draft = JSON.parse(draftRaw);
                if (draft && ((draft.components && draft.components.length > 0) || (draft.wires && draft.wires.length > 0))) {
                    const savedDraft = draft.id ? projects.find(p => p.id === draft.id) : null;
                    const draftComps = draft.components || [];
                    const mcu = draftComps.find(c => /(arduino|esp|pico|stm32|teensy|attiny)/i.test(c?.type || ""));
                    const inferredChip = mcu
                        ? (mcu.type.includes("arduino") ? "ATmega328P" : mcu.type.includes("pico") ? "RP2040" : mcu.type.includes("stm32") ? "STM32" : mcu.type.toUpperCase())
                        : "Clean Workspace";
                    return savedDraft || {
                        id: draft.id || "draft-proj",
                        name: draft.name || (projects[0]?.name) || "Recent Circuit",
                        chip: draft.chip || inferredChip,
                        accent: draft.accent || (projects[0]?.accent) || "#FF8A00",
                        icon: "ri-cpu-line",
                        lastEdited: "Just now",
                        components: draft.components || [],
                        wires: draft.wires || []
                    };
                }
            }
        } catch (e) {}
        return projects[0] || null;
    })();

    const handleCreateProject = ({ name, template, color }) => {
        const templateObj = STARTER_TEMPLATES.find(t => t.id === template) || STARTER_TEMPLATES[0];
        const finalName = name?.trim() || suggestedName;
        const now = Date.now();

        const { components: initialComponents, wires: initialWires } = buildStarterCircuit(template, now);

        const newProject = {
            id: `proj-${now}`,
            name: finalName,
            template: templateObj.id,
            chip: templateObj.chip,
            accent: color || templateObj.accent,
            icon: templateObj.icon,
            status: "Active",
            lastEdited: "Just now",
            updatedAt: new Date().toISOString(),
            components: initialComponents,
            wires: initialWires
        };

        const updated = [newProject, ...projects];
        setProjects(updated);
        try {
            localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(updated));
            localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(newProject));
            localStorage.removeItem("twinlab_active_code");
            localStorage.removeItem("twinlab_user_code");
            localStorage.removeItem("twinlab_active_language");
            localStorage.removeItem("twinlab_active_filename");
            sessionStorage.removeItem(DRAFT_STORAGE_KEY);
            window.dispatchEvent(new CustomEvent("twinlab:project_saved", { detail: newProject }));
        } catch (e) {}

        setOpenModal(false);
        if (onOpenWorkspace) {
            onOpenWorkspace();
        } else {
            window.location.hash = "workspace";
        }
    };

    const handleOpenProject = (project) => {
        const openedProject = {
            ...project,
            lastEdited: "Just now",
            updatedAt: new Date().toISOString()
        };
        try {
            const updatedList = sortProjectsByRecent([
                openedProject,
                ...projects.filter(p => p.id !== openedProject.id)
            ]);
            setProjects(updatedList);
            localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(updatedList));
            localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(openedProject));
            sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        } catch (e) {}
        if (onOpenWorkspace) {
            onOpenWorkspace();
        } else {
            window.location.hash = "workspace";
        }
    };

    const [pendingDeleteProject, setPendingDeleteProject] = useState(null);

    const handleDeleteProject = (e, id) => {
        e?.stopPropagation?.();
        const target = projects.find(p => p.id === id);
        if (target) setPendingDeleteProject(target);
    };

    const confirmDeleteProject = () => {
        if (!pendingDeleteProject) return;
        const id = pendingDeleteProject.id;
        const updated = projects.filter(p => p.id !== id);
        setProjects(updated);
        try {
            localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(updated));
            if (updated.length > 0) {
                localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(updated[0]));
            } else {
                localStorage.removeItem(ACTIVE_STORAGE_KEY);
                sessionStorage.removeItem(DRAFT_STORAGE_KEY);
            }
        } catch (e) {}
        setPendingDeleteProject(null);
    };

    const handleQuickStart = (templateId) => {
        const meta = {
            arduino: { name: "Arduino Uno Blink", color: "#00979C" },
            esp32: { name: "ESP32 IoT Node", color: "#FF8A00" },
            pi: { name: "Raspberry Pi Pico Lab", color: "#10b981" }
        }[templateId] || { name: "New Circuit Project", color: "#38bdf8" };
        handleCreateProject({
            name: meta.name,
            template: templateId,
            color: meta.color
        });
    };

    const handleImportTwinFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const text = await file.text();
            const res = cloudProjectService.parseImportedProjectText(text);
            if (!res.success) {
                alert(res.error || "Invalid .twin project file.");
                return;
            }
            setPreviewProject({ ...res.project, isImportPreview: true });
        } catch {
            alert("Could not read the selected project file.");
        }
    };

    const handleTemplateClick = (tmpl) => {
        const now = Date.now();
        const { components, wires } = buildStarterCircuit(tmpl.id, now);
        setPreviewProject({
            ...tmpl,
            template: tmpl.id,
            isTemplatePreview: true,
            lastEdited: "Starter Template",
            components,
            wires
        });
    };

    const currentCore = ARCHITECTURE_CORES.find(c => c.id === activeCoreTab) || ARCHITECTURE_CORES[0];

    const filteredProjects = projects.filter(p => {
        // The most-recent project is already shown in the Hero — exclude it from the grid
        if (activeProject && p.id === activeProject.id) return false;
        if (projectFilter === "all") return true;
        if (projectFilter === "esp32") return p.chip?.includes("ESP32") || p.template === "esp32";
        if (projectFilter === "arduino") return p.chip?.includes("ATmega") || p.template === "arduino";
        if (projectFilter === "pi") return p.chip?.includes("RP2040") || p.template === "pi";
        return true;
    });

    return (
        <>
            <motion.div 
                className="dashboard advanced-tech-dashboard"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >
                {/* ================= HERO SECTION ================= */}
                <motion.section className="hero hero-cockpit-grid compact-hero" variants={itemVariants}>
                    {/* Left: ECE Circuit Board Lead Card */}
                    <div className="hero-content cockpit-lead-card ece-hero-card">
                        {/* Top-Right Cropped ECE Circuit & MCU Visual */}
                        <svg className="ece-hero-circuit-art" viewBox="0 0 420 260" fill="none" aria-hidden="true">
                            {/* Copper PCB Traces flowing from top-right board across card */}
                            <path d="M 270 34 L 180 34 L 140 74 L 40 74" stroke="rgba(255,138,0,0.28)" strokeWidth="2" />
                            <path d="M 270 52 L 195 52 L 155 92 L 70 92" stroke="rgba(56,189,248,0.25)" strokeWidth="2" />
                            <path d="M 270 70 L 210 70 L 175 105 L 120 105" stroke="rgba(16,185,129,0.25)" strokeWidth="1.8" />
                            <path d="M 320 140 L 320 195 L 250 245 L 140 245" stroke="rgba(56,189,248,0.22)" strokeWidth="2" />
                            <path d="M 350 140 L 350 210 L 280 252" stroke="rgba(255,138,0,0.24)" strokeWidth="1.8" />
                            <circle cx="40" cy="74" r="3.5" fill="#FF8A00" opacity="0.55" />
                            <circle cx="70" cy="92" r="3.5" fill="#38bdf8" opacity="0.55" />
                            <circle cx="120" cy="105" r="3" fill="#10b981" opacity="0.55" />
                            <circle cx="140" cy="245" r="3.5" fill="#38bdf8" opacity="0.45" />

                            {/* Cropped Top-Right Microcontroller PCB */}
                            <g transform="translate(268, -18)">
                                <rect x="0" y="0" width="168" height="156" rx="12" fill="rgba(15, 23, 42, 0.92)" stroke="rgba(56, 189, 248, 0.45)" strokeWidth="1.6" />
                                <rect x="14" y="20" width="84" height="84" rx="6" fill="#090d16" stroke="rgba(148,163,184,0.35)" strokeWidth="1.2" />
                                <rect x="34" y="40" width="44" height="44" rx="4" fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth="1.2" />
                                <circle cx="56" cy="62" r="7" fill="rgba(255,138,0,0.25)" stroke="#FF8A00" strokeWidth="1.4" />
                                {/* Gold Header Pins */}
                                {[28, 44, 60, 76, 92, 108, 124].map((py, i) => (
                                    <g key={i}>
                                        <rect x="-5" y={py} width="8" height="6" rx="1.2" fill="#fbbf24" />
                                        <circle cx="122" cy={py + 3} r="3" fill="#fbbf24" opacity="0.85" />
                                    </g>
                                ))}
                                {/* Status LEDs */}
                                <circle cx="24" cy="126" r="4" fill="#10b981" />
                                <circle cx="40" cy="126" r="4" fill="#FF8A00" />
                            </g>
                        </svg>

                        {/* Bottom-Left ECE PCB Circuit Traces */}
                        <svg className="ece-hero-circuit-art-bl" viewBox="0 0 320 140" fill="none" aria-hidden="true">
                            <path d="M -10 110 L 65 110 L 95 80 L 170 80" stroke="rgba(56,189,248,0.24)" strokeWidth="2" />
                            <path d="M -10 126 L 80 126 L 112 94 L 210 94" stroke="rgba(255,138,0,0.22)" strokeWidth="1.8" />
                            <path d="M 35 145 L 35 96 L 60 72" stroke="rgba(16,185,129,0.22)" strokeWidth="1.6" />
                            <circle cx="170" cy="80" r="3" fill="#38bdf8" opacity="0.5" />
                            <circle cx="210" cy="94" r="3" fill="#FF8A00" opacity="0.45" />
                            <circle cx="60" cy="72" r="2.8" fill="#10b981" opacity="0.5" />
                        </svg>

                        <div className="ece-hero-top">
                            <div className="hero-header-row" style={{ position: "relative", zIndex: 2 }}>
                                <span className="hero-pill tech-pill">
                                    <span className="dot pulse"></span>
                                    ECE DIGITAL TWIN
                                </span>
                            </div>

                            <h1 className="tech-hero-title" style={{ position: "relative", zIndex: 2 }}>
                                Hardware &amp; Firmware. <br />
                                <span className="hero-accent">TwinLab ECE.</span>
                            </h1>

                            <p className="hero-subtext" style={{ position: "relative", zIndex: 2 }}>
                                Visual circuit physics + live embedded code in one real-time studio.
                            </p>
                        </div>

                        <div className="hero-buttons ece-hero-buttons" style={{ position: "relative", zIndex: 2 }}>
                            <motion.button 
                                className="ece-btn-primary"
                                onClick={() => {
                                    setSelectedTemplateForModal("arduino");
                                    setOpenModal(true);
                                }}
                                whileHover={{ scale: 1.02, y: -1 }}
                                whileTap={{ scale: 0.98 }}
                            >
                                <i className="ri-add-line"></i>
                                <span>New Circuit</span>
                            </motion.button>

                            <motion.button 
                                className="ece-btn-secondary"
                                onClick={() => {
                                    if (activeProject) {
                                        handleOpenProject(activeProject);
                                    } else {
                                        setSelectedTemplateForModal("arduino");
                                        setOpenModal(true);
                                    }
                                }}
                                whileHover={{ scale: 1.02, y: -1 }}
                                whileTap={{ scale: 0.98 }}
                            >
                                <i className="ri-cpu-line"></i>
                                <span>Launch Studio</span>
                                <i className="ri-arrow-right-up-line"></i>
                            </motion.button>

                            <motion.label
                                className="ece-btn-secondary"
                                style={{ cursor: "pointer" }}
                                title="Open a shared .twin or .json project file from another laptop"
                                whileHover={{ scale: 1.02, y: -1 }}
                                whileTap={{ scale: 0.98 }}
                            >
                                <TwinFileIcon size={18} />
                                <span>Import .twin</span>
                                <input
                                    type="file"
                                    accept=".twin,.json"
                                    onChange={handleImportTwinFile}
                                    style={{ display: "none" }}
                                />
                            </motion.label>
                        </div>
                    </div>

                    {/* Right: User's Actual Recent Project Live Simulation Preview OR Hero Empty Showcase */}
                    {activeProject && projects.length > 0 ? (
                        <ProjectCircuitMiniPreview 
                            project={activeProject} 
                            onOpen={(proj) => setPreviewProject(proj)} 
                            onDelete={(e) => handleDeleteProject(e, activeProject.id)}
                        />
                    ) : (
                        <HeroEmptyShowcase 
                            onCreate={() => {
                                setSelectedTemplateForModal("arduino");
                                setOpenModal(true);
                            }}
                            onQuickStart={handleQuickStart}
                        />
                    )}
                </motion.section>

                {/* ================= FIRST CIRCUIT IN 30 SECONDS QUICK-START ================= */}
                <AnimatePresence initial={false}>
                    {showQuickStartBanner && (
                        <motion.section
                            key="quickstart-banner"
                            className="quickstart-guide-banner"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0, overflow: "hidden" }}
                            transition={{ duration: 0.22 }}
                        >
                            <div className="qs-banner-top">
                                <div className="qs-banner-title-wrap">
                                    <span className="qs-badge font-mono">
                                        <i className="ri-flashlight-line" />
                                        <span>FIRST CIRCUIT IN 30 SECONDS</span>
                                    </span>
                                    <h3>New to TwinLab X? Launch a pre-wired digital twin in 1 click</h3>
                                </div>
                                <button
                                    type="button"
                                    className="qs-dismiss-btn"
                                    onClick={() => toggleQuickStartBanner(false)}
                                    title="Hide quick-start guide"
                                >
                                    <i className="ri-close-line" />
                                    <span>Hide</span>
                                </button>
                            </div>

                            <div className="qs-steps-row">
                                <div className="qs-step-pill">
                                    <span className="qs-step-num font-mono">1</span>
                                    <div>
                                        <strong>Pick a Starter</strong>
                                        <span>Pre-wired board, breadboard &amp; LED</span>
                                    </div>
                                </div>
                                <div className="qs-step-pill">
                                    <span className="qs-step-num font-mono">2</span>
                                    <div>
                                        <strong>Inspect &amp; Code</strong>
                                        <span>Edit C++ or Python in Code Studio</span>
                                    </div>
                                </div>
                                <div className="qs-step-pill">
                                    <span className="qs-step-num font-mono">3</span>
                                    <div>
                                        <strong>Run Live Twin</strong>
                                        <span>Press ▶ Run for SPICE, 3D &amp; Serial</span>
                                    </div>
                                </div>
                            </div>

                            <div className="qs-launch-row">
                                <span className="qs-launch-label">1-Click Starters:</span>
                                <button type="button" className="qs-starter-btn arduino" onClick={() => handleQuickStart("arduino")}>
                                    <i className="ri-router-line" />
                                    <span>Arduino Uno Blink</span>
                                </button>
                                <button type="button" className="qs-starter-btn esp32" onClick={() => handleQuickStart("esp32")}>
                                    <i className="ri-cpu-line" />
                                    <span>ESP32 IoT Node</span>
                                </button>
                                <button type="button" className="qs-starter-btn pi" onClick={() => handleQuickStart("pi")}>
                                    <i className="ri-terminal-box-line" />
                                    <span>Raspberry Pi Pico</span>
                                </button>
                            </div>
                        </motion.section>
                    )}
                </AnimatePresence>

                {/* ================= MY CIRCUITS SECTION ================= */}
                <motion.section className="section recent-projects-section" variants={itemVariants}>
                    <div className="section-head">
                        <div>
                            <span className="tech-section-kicker">PROJECTS</span>
                            <h2>My Circuits &amp; Projects</h2>
                            <span className="section-meta">
                                Pick up where you left off or start a new circuit
                                {!showQuickStartBanner && (
                                    <>
                                        {" · "}
                                        <button
                                            type="button"
                                            className="qs-reopen-link"
                                            onClick={() => toggleQuickStartBanner(true)}
                                        >
                                            Show 30s Quick-Start Guide
                                        </button>
                                    </>
                                )}
                            </span>
                        </div>

                        {/* Filter Tabs */}
                        <div className="vault-filter-tabs">
                            <button 
                                type="button" 
                                className={`filter-tab ${projectFilter === "all" ? "active" : ""}`}
                                onClick={() => setProjectFilter("all")}
                            >
                                All Circuits ({projects.length > 1 && activeProject ? projects.length - 1 : projects.length})
                            </button>
                            <button 
                                type="button" 
                                className={`filter-tab ${projectFilter === "arduino" ? "active" : ""}`}
                                onClick={() => setProjectFilter("arduino")}
                            >
                                Arduino
                            </button>
                            <button 
                                type="button" 
                                className={`filter-tab ${projectFilter === "esp32" ? "active" : ""}`}
                                onClick={() => setProjectFilter("esp32")}
                            >
                                ESP32
                            </button>
                            <button 
                                type="button" 
                                className={`filter-tab ${projectFilter === "pi" ? "active" : ""}`}
                                onClick={() => setProjectFilter("pi")}
                            >
                                Raspberry Pi
                            </button>
                        </div>
                    </div>

                    <div className="projects-grid tinkercad-projects-grid">
                        {filteredProjects.map((p) => (
                            <motion.div
                                key={p.id}
                                className="project-card tc-project-card"
                                whileHover={{ y: -4 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => setPreviewProject(p)}
                            >
                                <div className="tc-card-preview">
                                    <ProjectCardCircuitThumb project={p} />
                                    <button
                                        type="button"
                                        className="tc-open-pill"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenProject(p);
                                        }}
                                    >
                                        Twin this
                                    </button>
                                    <button
                                        type="button"
                                        className="tc-delete-btn"
                                        onClick={(e) => handleDeleteProject(e, p.id)}
                                        title={`Delete ${p.name}`}
                                    >
                                        <i className="ri-delete-bin-line"></i>
                                    </button>
                                </div>

                                <div className="tc-card-footer">
                                    <h3>{p.name}</h3>
                                    <div className="tc-card-meta">
                                        <span>{p.lastEdited || "Recently"}</span>
                                        <span>{p.components?.length || 0} parts</span>
                                    </div>
                                </div>
                            </motion.div>
                        ))}

                        {filteredProjects.length === 0 && projects.length === 0 && (
                            <div className="vault-empty-hero-notice">
                                <div className="vault-empty-icon-wrap">
                                    <i className="ri-lightbulb-line"></i>
                                </div>
                                <div className="vault-empty-text">
                                    <h4>Ready For Your First Circuit</h4>
                                    <p>No saved circuits yet. Pick a starter template below or click "Create New Circuit" to start building from scratch.</p>
                                </div>
                            </div>
                        )}

                        {/* Minimalist Create Project Slot */}
                        <motion.div 
                            className="new-card-slot tech-new-slot"
                            whileHover={{ y: -4 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => {
                                setSelectedTemplateForModal("arduino");
                                setOpenModal(true);
                            }}
                        >
                            <div className="tech-corner-decor tl"></div>
                            <div className="tech-corner-decor tr"></div>
                            <div className="tech-corner-decor bl"></div>
                            <div className="tech-corner-decor br"></div>

                            <div className="new-slot-icon">
                                <i className="ri-add-line"></i>
                            </div>
                            <span className="new-slot-title">Create New Circuit</span>
                            <span className="new-slot-sub font-mono">{suggestedName}</span>
                        </motion.div>
                    </div>
                </motion.section>

                {/* ================= CHOOSE A STARTER CIRCUIT ================= */}
                <motion.section className="section" variants={itemVariants}>
                    <div className="section-head">
                        <div>
                            <span className="tech-section-kicker">READY-TO-USE PRESETS</span>
                            <h2>Choose a Starter Circuit</h2>
                            <span className="section-meta">Click any template below to launch a pre-built circuit with sample code</span>
                        </div>
                    </div>

                    <div className="templates-grid">
                        {STARTER_TEMPLATES.map((t) => (
                            <motion.div
                                key={t.id}
                                className="template-card tech-template-card"
                                style={{ "--card-accent": t.accent }}
                                whileHover={{ y: -5 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => handleTemplateClick(t)}
                            >
                                <div className="tech-corner-decor tl"></div>
                                <div className="tech-corner-decor tr"></div>
                                <div className="tech-corner-decor bl"></div>
                                <div className="tech-corner-decor br"></div>

                                <div className="template-card-glow"></div>
                                <div className="template-top-row">
                                    <div className="template-icon" style={{ color: t.accent }}>
                                        <i className={t.icon}></i>
                                    </div>
                                    <span className="template-arch-badge font-mono">{t.badge}</span>
                                </div>

                                <div className={`template-board-preview ${!t.boardType ? "is-blank" : ""}`}>
                                    {t.boardType ? (
                                        <div className="template-board-art">
                                            <ComponentArt type={t.boardType} />
                                        </div>
                                    ) : (
                                        <div className="template-blank-grid">
                                            <i className="ri-add-circle-line" style={{ color: t.accent }}></i>
                                            <span>Empty Grid</span>
                                        </div>
                                    )}
                                </div>

                                <div className="template-content">
                                    <div className="template-title-wrap">
                                        <h3>{t.name}</h3>
                                        <span className="template-chip-pill font-mono" style={{ borderColor: `${t.accent}40`, color: t.accent }}>
                                            {t.chip}
                                        </span>
                                    </div>
                                    <p>{t.desc}</p>
                                </div>

                                <div className="template-specs">
                                    {t.specs.map(spec => (
                                        <span key={spec} className="spec-tag">
                                            <i className="ri-check-line"></i>
                                            {spec}
                                        </span>
                                    ))}
                                </div>

                                <div className="template-action">
                                    <span>Start with {t.name}</span>
                                    <div className="action-circle">
                                        <i className="ri-arrow-right-line"></i>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </motion.section>
            </motion.div>

            <NewProjectModal
                open={openModal}
                suggestedName={suggestedName}
                initialTemplate={selectedTemplateForModal}
                onClose={() => setOpenModal(false)}
                onCreateProject={handleCreateProject}
            />

            <ProjectPreviewModal
                project={previewProject}
                onCancel={() => setPreviewProject(null)}
                onImportOnly={(proj) => {
                    const saved = cloudProjectService.saveImportedProject(proj);
                    setProjects((prev) => [saved, ...prev]);
                    setPreviewProject(null);
                }}
                onTwinThis={(proj) => {
                    setPreviewProject(null);
                    if (proj?.isImportPreview) {
                        const saved = cloudProjectService.saveImportedProject(proj);
                        setProjects((prev) => [saved, ...prev]);
                        handleOpenProject(saved);
                    } else if (proj?.isTemplatePreview) {
                        handleCreateProject({
                            name: proj.name,
                            template: proj.template,
                            color: proj.accent
                        });
                    } else if (proj) {
                        handleOpenProject(proj);
                    }
                }}
            />

            <ConfirmDeleteModal
                isOpen={Boolean(pendingDeleteProject)}
                title="Delete Project?"
                message={`Are you sure you want to delete "${pendingDeleteProject?.name || "this project"}"? This action cannot be undone.`}
                confirmLabel="Delete Project"
                onConfirm={confirmDeleteProject}
                onCancel={() => setPendingDeleteProject(null)}
            />
        </>
    );
}

export default Dashboard;
