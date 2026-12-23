/**
 * TwinLab EDA - Schematic Auto-Layout & Orthogonal Netlist Routing Engine
 * Standardized IEEE / IEC Electrical Schematic Geometry
 */

import { getComponentTerminalPoints } from "../../../utils/componentGeometry.js";

const CUSTOM_SCHEMATIC_TYPES = new Set([
    "resistor",
    "capacitor-ceramic", "capacitor",
    "capacitor-electrolytic", "capacitor-elec",
    "led", "led-rgb",
    "diode-1n4007", "diode-1n4148",
    "inductor", "light-bulb", "solar-panel",
    "battery-9v", "battery", "battery-coin", "battery-aa", "battery-aaa", "battery-lipo",
    "button", "pushbutton", "slide-switch", "switch-slide", "switch-spdt", "switch-spst",
    "potentiometer", "photoresistor", "ldr",
    "motor-dc", "motor-geared", "motor-bo", "motor-bldc", "motor-vibration",
    "buzzer",
    "transistor", "transistor-npn", "transistor-pnp",
    "mosfet-n", "mosfet-p", "mosfet",
    "sensor-temp", "sensor-temperature", "sensor-tmp36",
    "sensor-soil", "sensor-soil-moisture",
    "sensor-force", "sensor-flex",
    "sensor-pir", "pir",
    "sensor-ultrasonic", "ultrasonic", "sonar",
    "relay-spdt",
    "arduino-uno"
]);

const SINGLE_RAIL_SPECS = {
    "module-l298n": { title: "L298N H-BRIDGE", pins: [
        { label: "12V", key: "12v" }, { label: "GND", key: "gnd" }, { label: "5V", key: "5v" },
        { label: "ENA", key: "ena" }, { label: "IN1", key: "in1" }, { label: "IN2", key: "in2" },
        { label: "IN3", key: "in3" }, { label: "IN4", key: "in4" }, { label: "ENB", key: "enb" },
        { label: "OUT1", key: "out1" }, { label: "OUT2", key: "out2" }, { label: "OUT3", key: "out3" }, { label: "OUT4", key: "out4" }
    ]},
    "l298n": { alias: "module-l298n" },
    "servo-sg90": { title: "SG90 SERVO", pins: [{ label: "GND", key: "srvGnd" }, { label: "VCC", key: "srv5V" }, { label: "PWM", key: "srvSig" }] },
    "servo": { alias: "servo-sg90" },
    "oled-ssd1306": { title: "SSD1306 OLED", pins: [{ label: "GND", key: "oled_gnd" }, { label: "VCC", key: "oled_vcc" }, { label: "SCL", key: "oled_scl" }, { label: "SDA", key: "oled_sda" }] },
    "oled-128x64": { alias: "oled-ssd1306" },
    "oled": { alias: "oled-ssd1306" },
    "oled-i2c": { alias: "oled-ssd1306" },
    "oled-spi": { title: "SSD1306 SPI", pins: [
        { label: "GND", key: "oled_gnd" }, { label: "VCC", key: "oled_vcc" }, { label: "SCK", key: "oled_sck" },
        { label: "MOSI", key: "oled_mosi" }, { label: "RES", key: "oled_res" }, { label: "DC", key: "oled_dc" }, { label: "CS", key: "oled_cs" }
    ]},
    "lcd-1602": { title: "16x2 I2C LCD", pins: [{ label: "GND", key: "lcd_1" }, { label: "VCC", key: "lcd_2" }, { label: "SDA", key: "lcd_3" }, { label: "SCL", key: "lcd_4" }] },
    "lcd-2004": { title: "20x4 LCD", pins: [{ label: "GND", key: "lcd_1" }, { label: "VCC", key: "lcd_2" }, { label: "SDA", key: "lcd_3" }, { label: "SCL", key: "lcd_4" }] },
    "ic-555": { title: "NE555 TIMER", pins: [
        { label: "GND", key: "GND" }, { label: "TRIG", key: "TRIG" }, { label: "OUT", key: "OUT" }, { label: "RST", key: "RESET" },
        { label: "CTRL", key: "CTRL" }, { label: "THR", key: "THRES" }, { label: "DIS", key: "DISCH" }, { label: "VCC", key: "VCC" }
    ]},
    "ic-lm358": { title: "LM358 OP-AMP", pins: [
        { label: "OUT1", key: "OUT1" }, { label: "IN1-", key: "IN1-" }, { label: "IN1+", key: "IN1+" }, { label: "GND", key: "GND" },
        { label: "IN2+", key: "IN2+" }, { label: "IN2-", key: "IN2-" }, { label: "OUT2", key: "OUT2" }, { label: "VCC", key: "VCC" }
    ]},
    "dc-supply": { title: "DC PSU", pins: [{ label: "POS (+)", key: "pos" }, { label: "NEG (-)", key: "neg" }] },
    "sensor-dht22": { title: "DHT22", pins: [{ label: "VCC", key: "vcc" }, { label: "DATA", key: "data" }, { label: "GND", key: "gnd" }] },
    "sensor-mq2": { title: "MQ-2 GAS", pins: [{ label: "VCC", key: "vcc" }, { label: "GND", key: "gnd" }, { label: "DOUT", key: "dout" }, { label: "AOUT", key: "aout" }] },
    "rotary-encoder": { title: "KY-040 ENC", pins: [{ label: "CLK", key: "clk" }, { label: "DT", key: "dt" }, { label: "SW", key: "sw" }, { label: "VCC", key: "vcc" }, { label: "GND", key: "gnd" }] },
    "rfid-rc522": { title: "RC522 RFID", pins: [
        { label: "SDA", key: "sda" }, { label: "SCK", key: "sck" }, { label: "MOSI", key: "mosi" },
        { label: "MISO", key: "miso" }, { label: "IRQ", key: "irq" }, { label: "GND", key: "gnd" },
        { label: "RST", key: "rst" }, { label: "3V3", key: "3v3" }
    ]},
    "gps-neo6m": { title: "NEO-6M GPS", pins: [{ label: "VCC", key: "vcc" }, { label: "RX", key: "rx" }, { label: "TX", key: "tx" }, { label: "GND", key: "gnd" }] },
    "esc-30a": { title: "30A BLDC ESC", pins: [
        { label: "BAT+", key: "bat_pos" }, { label: "BAT-", key: "bat_gnd" }, { label: "PWM", key: "pwm_sig" },
        { label: "U", key: "out_u" }, { label: "V", key: "out_v" }, { label: "W", key: "out_w" }
    ]},
    "sensor-mpu6050": { title: "MPU-6050 IMU", pins: [
        { label: "VCC", key: "vcc" }, { label: "GND", key: "gnd" }, { label: "SCL", key: "scl" }, { label: "SDA", key: "sda" }
    ]}
};

const DUAL_RAIL_TITLES = {
    "esp32": "ESP32 DEVKIT V1",
    "esp32-devkit": "ESP32 DEVKIT V1",
    "esp32-s3": "ESP32-S3 DEVKIT",
    "rpi-pico": "RASPBERRY PI PICO",
    "raspberry-pi": "RASPBERRY PI PICO",
    "rpi-pico-2": "RASPBERRY PI PICO 2",
    "esp8266-nodemcu": "ESP8266 NODEMCU",
    "esp8266": "ESP8266 NODEMCU",
    "arduino-mega": "ARDUINO MEGA 2560",
    "arduino-nano": "ARDUINO NANO",
    "stm32-nucleo": "STM32 NUCLEO-64",
    "stm32-blue-pill": "STM32 BLUE PILL",
    "stm32-black-pill": "STM32 BLACK PILL",
    "nxp-lpc1768": "NXP LPC1768 mbed",
    "ti-tiva-c": "TI TIVA C LAUNCHPAD",
    "ti-msp430": "TI MSP430G2553",
    "pic18f4550": "MICROCHIP PIC18F4550",
    "nordic-nrf52840": "NORDIC nRF52840",
    "attiny85": "ATMEL ATTINY85",
    "teensy-41": "TEENSY 4.1",
    "shield-l293d": "L293D MOTOR SHIELD",
    "driver-a4988": "A4988 STEPPER DRV",
    "motor-stepper": "BIPOLAR STEPPER",
    "module-lora": "SX1278 LoRa",
    "module-nrf24": "nRF24L01+ RADIO",
    "module-can": "MCP2515 CAN BUS",
    "module-bluetooth": "HC-05 BLUETOOTH",
    "module-microsd": "MICROSD SPI",
    "led-matrix-max7219": "MAX7219 8x8 MATRIX",
    "neopixel-ring": "NEOPIXEL RING",
    "neopixel-strip": "NEOPIXEL STRIP",
    "seven-seg-4digit": "TM1637 4-DIGIT 7SEG",
    "ir-remote": "IR RECEIVER",
    "keypad-4x4": "4x4 MATRIX KEYPAD",
    "dip-switch-6": "6-CH DIP SWITCH",
    "camera-fpv": "FPV CAMERA",
    "multimeter": "DIGITAL MULTIMETER"
};

function cleanPinLabel(term) {
    return String(term || "")
        .replace(/^(esp_|pico_|nodemcu_|mega_|nano_|nucleo_|teensy_|nxp_|tiva_|msp430_|pic18_|nrf52840_|bp_|attiny_|ic_|ard_)/, "")
        .toUpperCase();
}

const _dynamicSpecCache = new Map();

/**
 * Returns { mode: "single"|"dual", title, width, height, leftPins, rightPins }
 * derived directly from componentGeometry.js so schematic symbols and wire
 * netlist routing share 100% identical pin coordinates.
 */
export function getDynamicSchematicSpec(compType) {
    if (!compType || CUSTOM_SCHEMATIC_TYPES.has(compType)) return null;
    if (_dynamicSpecCache.has(compType)) return _dynamicSpecCache.get(compType);

    let single = SINGLE_RAIL_SPECS[compType];
    if (single?.alias) single = SINGLE_RAIL_SPECS[single.alias];

    if (single) {
        const w = 124;
        const h = Math.max(54, single.pins.length * 16 + 28);
        const leftPins = single.pins.map((p, idx) => ({
            label: p.label,
            key: p.key,
            x: -10,
            y: 30 + idx * 16
        }));
        const spec = { mode: "single", title: single.title, width: w, height: h, leftPins, rightPins: [] };
        _dynamicSpecCache.set(compType, spec);
        return spec;
    }

    // Derive from componentGeometry.js terminals
    const rawPts = getComponentTerminalPoints({ id: "_sch", type: compType, x: 0, y: 0, rotation: 0 });
    const seen = new Set();
    const pts = rawPts.filter(p => {
        if (!p.term || seen.has(p.term)) return false;
        seen.add(p.term);
        return true;
    });

    const half = Math.ceil(pts.length / 2);
    const leftRaw = pts.slice(0, half);
    const rightRaw = pts.slice(half);
    const rowStep = pts.length > 24 ? 14 : 18;
    const w = pts.length > 24 ? 196 : 176;
    const rows = Math.max(1, leftRaw.length, rightRaw.length);
    const h = rows * rowStep + 42;

    const leftPins = leftRaw.map((p, idx) => ({
        label: cleanPinLabel(p.term),
        key: p.term,
        x: -12,
        y: 34 + idx * rowStep
    }));
    const rightPins = rightRaw.map((p, idx) => ({
        label: cleanPinLabel(p.term),
        key: p.term,
        x: w + 12,
        y: 34 + idx * rowStep
    }));

    const title = DUAL_RAIL_TITLES[compType] || compType.replace(/-/g, " ").toUpperCase();
    const spec = { mode: "dual", title, width: w, height: h, leftPins, rightPins, rowStep };
    _dynamicSpecCache.set(compType, spec);
    return spec;
}

/**
 * Returns the exact terminal pin offset in local symbol coordinates for any component.
 */
export function getSchematicTerminalOffset(compType, termKey) {
    // 1. Resistor (Span 64px: Terminal 1 at 0,0, Terminal 2 at 64,0)
    if (compType === "resistor") {
        if (termKey === "r2" || termKey === "term2" || termKey === "2") return { x: 64, y: 0 };
        return { x: 0, y: 0 };
    }

    // 2. Capacitors
    if (compType === "capacitor-ceramic" || compType === "capacitor") {
        if (termKey === "c2" || termKey === "c2_alt" || termKey === "2") return { x: 16, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "capacitor-electrolytic" || compType === "capacitor-elec") {
        if (termKey === "cathode" || termKey === "neg" || termKey === "-") return { x: 16, y: 0 };
        return { x: 0, y: 0 };
    }

    // 3. LED & Diodes & Inductor & Light Bulb & Solar Panel
    if (compType === "led") {
        if (termKey === "cathode" || termKey === "neg" || termKey === "k") return { x: 16, y: 0 };
        return { x: 0, y: 0 };
    }
    if (compType === "led-rgb") {
        if (termKey === "gnd") return { x: 16, y: 48 };
        if (termKey === "g") return { x: 32, y: 48 };
        if (termKey === "b") return { x: 48, y: 48 };
        return { x: 0, y: 48 }; // r
    }
    if (compType === "diode-1n4007" || compType === "diode-1n4148") {
        if (termKey === "cathode" || termKey === "neg" || termKey === "k") return { x: 80, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "inductor") {
        if (termKey === "term2" || termKey === "2") return { x: 64, y: 12 };
        return { x: 0, y: 12 };
    }
    if (compType === "light-bulb") {
        if (termKey === "term2" || termKey === "2") return { x: 48, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "solar-panel") {
        if (termKey === "neg" || termKey === "-") return { x: 48, y: 32 };
        return { x: 16, y: 32 };
    }

    // 4. Power Batteries
    if (compType === "battery-9v" || compType === "battery") {
        if (termKey === "batPos" || termKey === "pos" || termKey === "+") return { x: 72, y: -14 };
        return { x: 24, y: -14 };
    }
    if (compType === "battery-coin") {
        if (termKey === "batPos" || termKey === "pos" || termKey === "+") return { x: 48, y: 32 };
        return { x: 16, y: 32 };
    }
    if (compType === "battery-aa" || compType === "battery-aaa") {
        if (termKey === "batPos" || termKey === "pos" || termKey === "+") return { x: 76, y: -14 };
        return { x: 20, y: -14 };
    }
    if (compType === "battery-lipo") {
        if (termKey === "neg" || termKey === "-") return { x: 64, y: 16 };
        return { x: 0, y: 16 }; // pos
    }

    // 5. Switches & Pushbuttons & Relay
    if (compType === "button" || compType === "pushbutton") {
        if (termKey === "btn2") return { x: 32, y: 0 };
        if (termKey === "btn3") return { x: 0, y: 32 };
        if (termKey === "btn4") return { x: 32, y: 32 };
        return { x: 0, y: 0 };
    }
    if (compType === "slide-switch" || compType === "switch-slide" || compType === "switch-spdt") {
        if (termKey === "com" || termKey === "center") return { x: 16, y: 16 };
        if (termKey === "sw2" || termKey === "right") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "switch-spst") {
        if (termKey === "sw2") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "relay-spdt") {
        if (termKey === "coil1") return { x: 0, y: 0 };
        if (termKey === "coil2") return { x: 0, y: 32 };
        if (termKey === "com") return { x: 48, y: 16 };
        if (termKey === "no") return { x: 64, y: 0 };
        if (termKey === "nc") return { x: 64, y: 32 };
        return { x: 0, y: 0 };
    }

    // 6. Potentiometer
    if (compType === "potentiometer") {
        if (termKey === "wiper" || termKey === "center" || termKey === "sig") return { x: 16, y: 48 };
        if (termKey === "t2" || termKey === "right") return { x: 32, y: 48 };
        return { x: 0, y: 48 };
    }

    // 7. Motors (DC, TT Geared BO, BLDC, Vibration)
    if (compType === "motor-dc" || compType === "motor-geared" || compType === "motor-bo") {
        if (termKey === "motNeg" || termKey === "motNegAlt" || termKey === "gbNeg" || termKey === "neg" || termKey === "-") return { x: 48, y: 0 };
        return { x: 0, y: 0 };
    }
    if (compType === "motor-bldc") {
        if (termKey === "phase_v") return { x: 0, y: 18 };
        if (termKey === "phase_w") return { x: 0, y: 28 };
        return { x: 0, y: 8 }; // phase_u
    }
    if (compType === "motor-vibration") {
        if (termKey === "neg" || termKey === "-") return { x: 48, y: 0 };
        return { x: 0, y: 0 };
    }

    // 8. Piezo Buzzer
    if (compType === "buzzer") {
        if (termKey === "neg" || termKey === "-") return { x: 16, y: 32 };
        return { x: 0, y: 32 };
    }

    // 9. Photoresistor (LDR)
    if (compType === "photoresistor" || compType === "ldr" || compType === "sensor-light") {
        if (termKey === "ldr2" || termKey === "2") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }

    // 10. Transistors (NPN & PNP)
    if (compType === "transistor" || compType === "transistor-npn" || compType === "transistor-pnp") {
        if (termKey === "trB" || termKey === "base") return { x: 16, y: 16 };
        if (termKey === "trC" || termKey === "collector") return { x: 32, y: 16 };
        return { x: 0, y: 16 }; // Emitter
    }

    // 11. MOSFET (IRF540N)
    if (compType === "mosfet-n" || compType === "mosfet-p" || compType === "mosfet") {
        if (termKey === "mosD" || termKey === "drain") return { x: 32, y: 0 };
        if (termKey === "mosS" || termKey === "source") return { x: 32, y: 32 };
        return { x: 0, y: 16 }; // Gate
    }

    // 12. Sensors (TMP36, Soil, Force, Flex, PIR, Ultrasonic)
    if (compType === "sensor-temp" || compType === "sensor-tmp36" || compType === "sensor-temperature") {
        if (termKey === "tmpVout" || termKey === "vout") return { x: 16, y: 0 };
        if (termKey === "tmpGnd" || termKey === "gnd") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // tmpVcc
    }
    if (compType === "sensor-soil" || compType === "sensor-soil-moisture") {
        if (termKey === "soil_gnd" || termKey === "gnd") return { x: 16, y: 0 };
        if (termKey === "soil_sig" || termKey === "sig") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // soil_vcc
    }
    if (compType === "sensor-force" || compType === "sensor-flex") {
        if (termKey === "term2" || termKey === "2") return { x: 32, y: 16 };
        return { x: 0, y: 16 };
    }
    if (compType === "sensor-pir" || compType === "pir") {
        if (termKey === "pirOut" || termKey === "out") return { x: 16, y: 0 };
        if (termKey === "pirGnd" || termKey === "gnd") return { x: 32, y: 0 };
        return { x: 0, y: 0 }; // pirVcc
    }
    if (compType === "sensor-ultrasonic" || compType === "ultrasonic" || compType === "sonar") {
        if (termKey === "snrTrig" || termKey === "trig") return { x: 16, y: 0 };
        if (termKey === "snrEcho" || termKey === "echo") return { x: 32, y: 0 };
        if (termKey === "snrGnd" || termKey === "gnd") return { x: 48, y: 0 };
        return { x: 0, y: 0 }; // snrVcc
    }

    // 13. Arduino Uno MCU
    if (compType === "arduino-uno") {
        let k = String(termKey || "").replace(/^ard_/, "").trim();
        if (/^~?D\d+$/i.test(k)) k = k.replace(/^~?D/i, "");
        if (/^GND/i.test(k)) k = k.toUpperCase().includes("DIGITAL") ? "GND_DIGITAL" : "GND";
        if (/^3V3$/i.test(k)) k = "3.3V";
        const leftPins = {
            "VIN": { x: -14, y: 44 },
            "5V": { x: -14, y: 68 },
            "3.3V": { x: -14, y: 92 },
            "RESET": { x: -14, y: 116 },
            "GND": { x: -14, y: 140 },
            "GND_POWER": { x: -14, y: 140 },
            "A0": { x: -14, y: 180 },
            "A1": { x: -14, y: 204 },
            "A2": { x: -14, y: 228 },
            "A3": { x: -14, y: 252 },
            "A4": { x: -14, y: 276 },
            "A5": { x: -14, y: 300 }
        };
        const rightPins = {
            "AREF": { x: 214, y: 36 },
            "GND_DIGITAL": { x: 214, y: 56 },
            "13": { x: 214, y: 76 },
            "12": { x: 214, y: 96 },
            "11": { x: 214, y: 116 },
            "~11": { x: 214, y: 116 },
            "10": { x: 214, y: 136 },
            "~10": { x: 214, y: 136 },
            "9": { x: 214, y: 156 },
            "~9": { x: 214, y: 156 },
            "8": { x: 214, y: 176 },
            "7": { x: 214, y: 196 },
            "6": { x: 214, y: 216 },
            "~6": { x: 214, y: 216 },
            "5": { x: 214, y: 236 },
            "~5": { x: 214, y: 236 },
            "4": { x: 214, y: 256 },
            "3": { x: 214, y: 276 },
            "~3": { x: 214, y: 276 },
            "2": { x: 214, y: 296 },
            "1": { x: 214, y: 316 },
            "TX>1": { x: 214, y: 316 },
            "0": { x: 214, y: 336 },
            "RX<0": { x: 214, y: 336 }
        };
        if (leftPins[k]) return leftPins[k];
        if (rightPins[k]) return rightPins[k];
        return { x: -14, y: 140 };
    }

    // 14. Dynamic / Single-Rail & Dual-Rail ICs, MCUs, and Modules
    const spec = getDynamicSchematicSpec(compType);
    if (spec) {
        const norm = String(termKey || "").toLowerCase();
        const all = [...spec.leftPins, ...spec.rightPins];
        const exact = all.find(p => p.key === termKey || p.key.toLowerCase() === norm || p.label.toLowerCase() === norm);
        if (exact) return { x: exact.x, y: exact.y };
        if (all.length > 0) return { x: all[0].x, y: all[0].y };
    }

    return { x: 0, y: 0 };
}

/**
 * Computes world space terminal coordinates for a component in Schematic View.
 */
export function getSchematicTerminalWorldPos(comp, termKey, schematicPos, schematicRot = 0) {
    const pos = schematicPos || { x: comp.x || 0, y: comp.y || 0 };
    const rot = (schematicRot || comp.rotation || 0) % 360;
    const offset = getSchematicTerminalOffset(comp.type, termKey);

    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
        x: Math.round(pos.x + offset.x * cos - offset.y * sin),
        y: Math.round(pos.y + offset.x * sin + offset.y * cos)
    };
}

/**
 * Routes a clean orthogonal Manhattan path (horizontal and vertical lines with 90° bends).
 */
export function routeManhattanPath(x1, y1, x2, y2, preferVertical = false) {
    if (Math.abs(x1 - x2) < 2) {
        return `M ${x1} ${y1} L ${x2} ${y2}`;
    }
    if (Math.abs(y1 - y2) < 2) {
        return `M ${x1} ${y1} L ${x2} ${y2}`;
    }

    if (preferVertical) {
        const midY = Math.round((y1 + (y2 - y1) * 0.5) / 20) * 20;
        return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
    } else {
        const midX = Math.round((x1 + (x2 - x1) * 0.5) / 20) * 20;
        return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    }
}

function getSchematicEstimatedHeight(compType) {
    if (compType === "arduino-uno") return 400;
    const spec = getDynamicSchematicSpec(compType);
    if (spec) return spec.height + 50;
    return 115;
}

/**
 * Auto-Arrange Algorithm: Organizes circuit components into clean, textbook-grade electrical engineering schematic columns.
 */
export function calculateSchematicLayout(components) {
    const activeComps = (components || []).filter(c => !c.type?.startsWith("breadboard"));
    if (activeComps.length === 0) return {};

    const powerComps = [];
    const inputComps = [];
    const mcuComps = [];
    const passiveComps = [];
    const outputComps = [];

    activeComps.forEach(c => {
        const type = c.type || "";
        if (type.startsWith("battery") || type === "dc-supply" || type === "solar-panel") {
            powerComps.push(c);
        } else if (
            type.includes("arduino") || type.includes("esp") || type.includes("pico") ||
            type.includes("raspberry") || type.includes("stm32") || type.includes("teensy") ||
            type.includes("nxp") || type.includes("ti-") || type.includes("pic18") ||
            type.includes("nordic") || type.includes("attiny") || type.startsWith("ic-")
        ) {
            mcuComps.push(c);
        } else if (
            type.includes("sensor") || type.includes("button") || type.includes("switch") ||
            type === "potentiometer" || type === "photoresistor" || type === "ldr" ||
            type === "rotary-encoder" || type === "rfid-rc522" || type === "gps-neo6m" ||
            type === "keypad-4x4" || type === "ir-remote" || type === "dip-switch-6"
        ) {
            inputComps.push(c);
        } else if (
            type.startsWith("led") || type === "buzzer" || type.includes("motor") ||
            type.includes("servo") || type.startsWith("lcd") || type.startsWith("oled") ||
            type === "esc-30a" || type === "module-l298n" || type === "shield-l293d" ||
            type === "driver-a4988" || type === "relay-spdt" || type === "light-bulb" ||
            type.startsWith("neopixel") || type === "seven-seg-4digit" || type === "camera-fpv" ||
            type.startsWith("module-")
        ) {
            outputComps.push(c);
        } else {
            passiveComps.push(c);
        }
    });

    const positions = {};
    const startX = 120;
    const startY = 120;
    const colWidth = 280;

    let col = 0;

    const placeGroup = (group) => {
        if (!group || group.length === 0) return;
        let currentY = startY;

        group.forEach((c) => {
            const x = Math.round((startX + col * colWidth) / 20) * 20;
            const y = Math.round(currentY / 20) * 20;
            positions[c.id] = { x, y };
            currentY += getSchematicEstimatedHeight(c.type);
        });

        col++;
    };

    if (powerComps.length > 0) placeGroup(powerComps);
    if (inputComps.length > 0) placeGroup(inputComps);
    if (mcuComps.length > 0) placeGroup(mcuComps);
    if (passiveComps.length > 0) placeGroup(passiveComps);
    if (outputComps.length > 0) placeGroup(outputComps);

    return positions;
}

/**
 * Maps realistic wires to schematic netlines connecting schematic component terminals.
 */
export function mapWiresToSchematicNets(components, wires, schematicPositions, schematicRotations) {
    if (!wires || wires.length === 0) return [];

    const realisticTerminals = [];
    (components || []).forEach(c => {
        if (c.type?.startsWith("breadboard")) return;
        const pts = getComponentTerminalPoints(c);
        pts.forEach(p => {
            realisticTerminals.push({
                compId: c.id,
                compType: c.type,
                termKey: p.term,
                x: p.x,
                y: p.y
            });
        });
    });

    const findClosestTerminal = (wx, wy) => {
        let best = null;
        let minDist = 18;
        for (const t of realisticTerminals) {
            const dist = Math.hypot(wx - t.x, wy - t.y);
            if (dist < minDist) {
                minDist = dist;
                best = t;
            }
        }
        if (!best) {
            let fallbackDist = 40;
            for (const t of realisticTerminals) {
                const dist = Math.hypot(wx - t.x, wy - t.y);
                if (dist < fallbackDist) {
                    fallbackDist = dist;
                    best = t;
                }
            }
        }
        return best;
    };

    return wires.map(w => {
        if (!w.points || w.points.length < 2) return null;
        const pStart = w.points[0];
        const pEnd = w.points[w.points.length - 1];

        const matchStart = findClosestTerminal(pStart.x, pStart.y);
        const matchEnd = findClosestTerminal(pEnd.x, pEnd.y);

        let schStart = null;
        let schEnd = null;

        if (matchStart) {
            const comp = components.find(c => c.id === matchStart.compId);
            if (comp) {
                schStart = getSchematicTerminalWorldPos(
                    comp,
                    matchStart.termKey,
                    schematicPositions[comp.id],
                    schematicRotations[comp.id]
                );
            }
        }
        if (!schStart) schStart = { x: pStart.x, y: pStart.y };

        if (matchEnd) {
            const comp = components.find(c => c.id === matchEnd.compId);
            if (comp) {
                schEnd = getSchematicTerminalWorldPos(
                    comp,
                    matchEnd.termKey,
                    schematicPositions[comp.id],
                    schematicRotations[comp.id]
                );
            }
        }
        if (!schEnd) schEnd = { x: pEnd.x, y: pEnd.y };

        const pathD = routeManhattanPath(schStart.x, schStart.y, schEnd.x, schEnd.y);

        return {
            id: w.id,
            color: w.color || "#38bdf8",
            start: schStart,
            end: schEnd,
            pathD
        };
    }).filter(Boolean);
}
