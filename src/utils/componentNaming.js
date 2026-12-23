// Comprehensive Component Reference Designator & Naming Engine
// Supports IEEE 315 / IPC standard reference designators (R1, LED1, C1, BAT1, etc.)
// and custom user-defined naming.

export const DESIGNATOR_PREFIXES = {
    "resistor": "R",
    "photoresistor": "LDR",
    "led": "LED",
    "capacitor-ceramic": "C",
    "capacitor-electrolytic": "C",
    "capacitor": "C",
    "battery-9v": "BAT",
    "battery-aa": "BAT",
    "battery-aaa": "BAT",
    "battery-coin": "BAT",
    "battery": "BAT",
    "button": "SW",
    "pushbutton": "SW",
    "slide-switch": "SW",
    "switch-spdt": "SW",
    "switch-spst": "SW",
    "transistor": "Q",
    "transistor-npn": "Q",
    "transistor-pnp": "Q",
    "mosfet-n": "Q",
    "lcd-1602": "LCD",
    "lcd-2004": "LCD",
    "servo-sg90": "SRV",
    "motor-dc": "M",
    "motor-geared": "M",
    "motor-bo": "M",
    "sensor-ultrasonic": "US",
    "sensor-pir": "PIR",
    "sensor-tmp36": "U",
    "sensor-soil": "SOIL",
    "potentiometer": "POT",
    "buzzer": "BZ",
    "breadboard-half": "BB",
    "breadboard-full": "BB",
    "breadboard-mini": "BB",
    "breadboard": "BB",
    "multimeter": "DMM",
    "arduino-uno": "ARD",
    "arduino-mega": "MEGA",
    "arduino-nano": "NANO",
    "esp32": "ESP",
    "esp32-devkit": "ESP",
    "esp32-s3": "ESP",
    "esp8266-nodemcu": "MCU",
    "esp8266": "MCU",
    "rpi-pico": "PICO",
    "raspberry-pi": "PICO",
    "stm32-nucleo": "NUCLEO",
    "stm32-blue-pill": "STM32",
    "stm32-bluepill": "STM32",
    "stm32-black-pill": "STM32",
    "teensy-41": "TEENSY",
    "teensy41": "TEENSY",
    "attiny85": "ATTINY",
    "ic-74hc08": "U",
    "ic-74hc00": "U",
    "ic-74hc32": "U",
    "ic-74hc04": "U",
    "ic-74hc02": "U",
    "ic-74hc86": "U",
    "ic-74hc132": "U",
    "ic-l293d": "U",
    "ic-555": "U",
    "ic-lm358": "U",
    "diode-1n4007": "D",
    "diode-1n4148": "D",
    "dc-supply": "PSU",
    "function-generator": "FG",
    "oscilloscope-bench": "OSC",
    "sensor-dht22": "DHT",
    "sensor-mq2": "MQ",
    "rotary-encoder": "ENC",
    "rfid-rc522": "RFID",
    "gps-neo6m": "GPS",
    "module-l298n": "MD",
    "shield-l293d": "SH"
};

/**
 * Returns the next available designator for a component type, e.g. R1, R2, LED1, C1...
 */
export function getNextComponentDesignator(type, existingComponents = []) {
    const prefix = DESIGNATOR_PREFIXES[type] || "U";
    const regex = new RegExp(`^${prefix}(\\d+)`, "i");
    const usedNums = new Set();

    existingComponents.forEach(c => {
        // Check designator field
        if (c.designator) {
            const m = String(c.designator).trim().match(regex);
            if (m) usedNums.add(parseInt(m[1], 10));
        }
        // Check name field (e.g. "R1", "R1 (220Ω)", etc.)
        if (c.name) {
            const m = String(c.name).trim().match(regex);
            if (m) usedNums.add(parseInt(m[1], 10));
        }
    });

    let nextNum = 1;
    while (usedNums.has(nextNum)) {
        nextNum++;
    }

    return `${prefix}${nextNum}`;
}

/**
 * Generates formatted component display name with designator and parameters
 */
export function formatComponentName(type, designator, extra = {}) {
    const des = designator || getNextComponentDesignator(type);
    
    if (type === "resistor") {
        const r = extra.resistance != null ? extra.resistance : 220;
        const rStr = r >= 1000000 ? `${+(r / 1000000).toFixed(2)}MΩ` : r >= 1000 ? `${+(r / 1000).toFixed(2)}kΩ` : `${r}Ω`;
        return `${des} (${rStr})`;
    }
    if (type === "photoresistor") {
        return `${des} (LDR)`;
    }
    if (type === "transistor" || type === "transistor-npn") {
        return `${des} (2N2222)`;
    }
    if (type === "transistor-pnp") {
        return `${des} (2N3906)`;
    }
    if (type === "mosfet-n") {
        return `${des} (IRF540N)`;
    }
    if (type === "lcd-1602") {
        return `${des} (16x2 LCD)`;
    }
    if (type === "lcd-2004") {
        return `${des} (20x4 LCD)`;
    }
    if (type === "servo-sg90") {
        return `${des} (SG90 Servo)`;
    }
    if (type === "motor-dc") {
        return `${des} (DC Motor)`;
    }
    if (type === "motor-geared" || type === "motor-bo") {
        return `${des} (TT Geared Motor)`;
    }
    if (type === "sensor-ultrasonic") {
        return `${des} (HC-SR04)`;
    }
    if (type === "sensor-pir") {
        return `${des} (PIR Motion)`;
    }
    if (type === "sensor-tmp36") {
        return `${des} (TMP36)`;
    }
    if (type?.startsWith("ic-74hc")) {
        const num = type.replace("ic-", "").toUpperCase();
        return `${des} (${num})`;
    }
    if (type === "ic-l293d") {
        return `${des} (L293D)`;
    }
    if (type === "module-l298n") {
        return `${des} (L298N Module)`;
    }
    if (type === "shield-l293d") {
        return `${des} (L293D Shield)`;
    }
    if (type === "ic-555") {
        return `${des} (NE555)`;
    }
    if (type === "switch-spst") {
        return `${des} (SPST)`;
    }
    if (type === "battery-aa" || type === "battery-aaa") {
        const cellCount = extra.cells || 2;
        return `${des} (${cellCount}x ${type === "battery-aaa" ? "AAA" : "AA"})`;
    }
    if (type === "battery-coin") {
        return `${des} (CR2032 3V)`;
    }
    if (type === "led") {
        const colorName = extra.colorName || (extra.color === "#10b981" ? "Green" : extra.color === "#3b82f6" ? "Blue" : extra.color === "#eab308" ? "Yellow" : extra.color === "#f97316" ? "Orange" : extra.color === "#ffffff" ? "White" : "Red");
        return `${des} (${colorName})`;
    }
    if (type === "battery-9v" || type === "battery") {
        const v = extra.voltage != null ? extra.voltage : 9;
        return `${des} (${v}V)`;
    }
    if (type === "capacitor-ceramic" || type === "capacitor") {
        const cap = extra.capacitance || "100nF";
        return `${des} (${cap})`;
    }
    if (type === "potentiometer") {
        return `${des} (10kΩ)`;
    }
    if (type === "buzzer") {
        return `${des} (Buzzer)`;
    }
    if (type === "button" || type === "pushbutton") {
        return `${des} (Pushbutton)`;
    }
    if (type === "slide-switch" || type === "switch-spdt") {
        return `${des} (Switch)`;
    }
    if (type === "multimeter") {
        return `${des} (DMM)`;
    }
    if (type === "arduino-uno") {
        return `${des} (Uno R3)`;
    }
    if (type === "esp32" || type === "esp32-devkit") {
        return `${des} (NodeMCU)`;
    }
    if (type?.startsWith("breadboard")) {
        return `${des} (Breadboard)`;
    }
    return `${des}`;
}

/**
 * Checks whether a component type corresponds to a programmable microcontroller / SoC board.
 */
export function isMcuType(type) {
    if (!type || typeof type !== "string") return false;
    if (type.startsWith("breadboard")) return false;
    return (
        type.includes("arduino") ||
        type.includes("esp32") ||
        type.includes("esp8266") ||
        type.includes("nodemcu") ||
        type.includes("pico") ||
        type.includes("raspberry") ||
        type.includes("stm32") ||
        type.includes("nucleo") ||
        type.includes("bluepill") ||
        type.includes("blue-pill") ||
        type.includes("black-pill") ||
        type.includes("teensy") ||
        type.includes("attiny") ||
        type.includes("microbit") ||
        type === "nxp-lpc1768" ||
        type === "ti-tiva-c"
    );
}

/**
 * Resolves comprehensive display details (name, port, chip, designator) for any microcontroller board.
 */
export function getMcuBoardDetails(board) {
    if (!board) return { id: "mcu-none", name: "Arduino Uno R3", type: "arduino-uno", port: "COM3", designator: "ARD1" };
    const type = board.type || "";
    let name = board.name;
    if (!name || name === "Microcontroller" || name === "Component") {
        if (type === "esp8266-nodemcu" || type === "esp8266") name = "ESP8266 NodeMCU";
        else if (type === "esp32-devkit" || type === "esp32") name = "ESP32 DevKit V1";
        else if (type === "esp32-s3") name = "ESP32-S3 WROOM";
        else if (type === "arduino-mega") name = "Arduino Mega 2560";
        else if (type === "arduino-nano") name = "Arduino Nano";
        else if (type.includes("pico")) name = "Raspberry Pi Pico";
        else if (type.includes("nucleo")) name = "STM32 Nucleo";
        else if (type.includes("bluepill") || type.includes("blue-pill")) name = "STM32 Blue Pill";
        else if (type.includes("teensy")) name = "Teensy 4.1";
        else if (type.includes("attiny")) name = "ATtiny85";
        else name = "Arduino Uno R3";
    }

    const port = board.port || (
        type.includes("esp8266") ? "COM5" :
        type.includes("esp32") ? "COM7" :
        type.includes("pico") ? "COM4" :
        type.includes("stm32") ? "COM6" :
        type.includes("mega") ? "COM8" :
        "COM3"
    );

    return {
        id: board.id,
        name,
        type,
        port,
        designator: board.designator || ""
    };
}
