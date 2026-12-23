/**
 * Real-Time Physics-Accurate SPICE/EDA Circuit Solver
 * Evaluates breadboard tracks, jumper wires, 9V batteries, resistors, and LEDs in real time.
 */
import { solveMnaDc } from "./mnaSolver.js";
import { 
    ARDUINO_PINS, 
    ARDUINO_MEGA_PINS, 
    ARDUINO_NANO_PINS, 
    ESP32_PINS, 
    RPI_PICO_PINS,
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
} from "../components/workspace/components/mcuPins.js";
import { getComponentTerminalPoints } from "../utils/componentGeometry.js";

// Breadboard geometry constants (matching Breadboard.jsx 1:1)
const X_START = 48;
const GRID_STEP = 16;
const Y_RAIL_TOP_PLUS = 16;
const Y_RAIL_TOP_MINUS = 32;
const Y_UPPER_ROWS = [64, 80, 96, 112, 128];
const Y_LOWER_ROWS = [160, 176, 192, 208, 224];
const Y_RAIL_BOT_MINUS = 256;
const Y_RAIL_BOT_PLUS = 272;

class DisjointSet {
    constructor() {
        this.parent = {};
    }

    find(i) {
        if (this.parent[i] === undefined) {
            this.parent[i] = i;
            return i;
        }
        if (this.parent[i] === i) return i;
        this.parent[i] = this.find(this.parent[i]);
        return this.parent[i];
    }

    union(i, j) {
        const rootI = this.find(i);
        const rootJ = this.find(j);
        if (rootI !== rootJ) {
            this.parent[rootI] = rootJ;
        }
    }
}

/**
 * Returns the breadboard tie-strip key for a world coordinate (wx, wy), or null if off-board
 */
function getBreadboardNodeAt(breadboard, wx, wy) {
    const isMini = breadboard.type === "breadboard-mini";
    const isFull = breadboard.type === "breadboard-full";
    const cols = isMini ? 17 : isFull ? 60 : 30;
    const boardW = isMini ? 352 : isFull ? 1040 : 560;
    const boardH = isMini ? 208 : 288;
    const hasRails = !isMini;

    const localX = wx - breadboard.x;
    const localY = wy - breadboard.y;

    if (localX < 0 || localX > boardW || localY < 0 || localY > boardH) return null;

    const bbId = breadboard.id;
    const tol = 8; // Optimal 8px tolerance (exact half of 16px grid) ensuring 100% coverage with zero dead gaps between holes

    // 1. Top Power Rails (Full & Half boards only)
    if (hasRails) {
        if (Math.abs(localY - Y_RAIL_TOP_PLUS) <= tol && localX >= X_START - tol && localX <= X_START + (cols - 1) * GRID_STEP + tol) {
            return `bb_${bbId}_rail_top_plus`;
        }
        if (Math.abs(localY - Y_RAIL_TOP_MINUS) <= tol && localX >= X_START - tol && localX <= X_START + (cols - 1) * GRID_STEP + tol) {
            return `bb_${bbId}_rail_top_minus`;
        }

        // 2. Bottom Power Rails
        if (Math.abs(localY - Y_RAIL_BOT_MINUS) <= tol && localX >= X_START - tol && localX <= X_START + (cols - 1) * GRID_STEP + tol) {
            return `bb_${bbId}_rail_bot_minus`;
        }
        if (Math.abs(localY - Y_RAIL_BOT_PLUS) <= tol && localX >= X_START - tol && localX <= X_START + (cols - 1) * GRID_STEP + tol) {
            return `bb_${bbId}_rail_bot_plus`;
        }
    }

    // 3. Terminal Strips: 5-hole vertical columns
    const colIdx = Math.round((localX - X_START) / GRID_STEP);
    if (colIdx >= 0 && colIdx < cols && Math.abs(localX - (X_START + colIdx * GRID_STEP)) <= tol) {
        const upperRows = isMini ? [16, 32, 48, 64, 80] : Y_UPPER_ROWS;
        const lowerRows = isMini ? [112, 128, 144, 160, 176] : Y_LOWER_ROWS;
        // Upper bank: rows a, b, c, d, e
        for (const ry of upperRows) {
            if (Math.abs(localY - ry) <= tol) {
                return `bb_${bbId}_upper_col_${colIdx}`;
            }
        }
        // Lower bank: rows f, g, h, i, j
        for (const ry of lowerRows) {
            if (Math.abs(localY - ry) <= tol) {
                return `bb_${bbId}_lower_col_${colIdx}`;
            }
        }
    }

    return null;
}

/**
 * Solves circuit connectivity and component operating points
 */
export function solveCircuit({ components = [], wires = [], isSimulating = false, mcuStates = {} }) {
    const simLogs = [];
    const dsu = new DisjointSet();
    const pointToNode = (pt) => {
        const key = `pt_${Math.round(pt.x / 4) * 4}_${Math.round(pt.y / 4) * 4}`;
        return dsu.find(key);
    };

    const breadboards = components.filter(c => c.type?.startsWith("breadboard"));
    const isBattery = (c) => ["battery-9v", "battery-aa", "battery-aaa", "battery-coin", "battery-lipo", "solar-panel", "dc-supply"].includes(c.type);
    const batteries = components.filter(isBattery);
    const arduinoBoards = components.filter(c => ["arduino-uno", "arduino-mega", "arduino-nano"].includes(c.type));
    const esp32Boards = components.filter(c => c.type === "esp32-devkit" || c.type === "esp32" || c.type === "esp32-s3");
    const rpiPicoBoards = components.filter(c => c.type === "rpi-pico" || c.type === "raspberry-pi" || c.type === "rpi-pico-2" || c.type?.includes("pico"));
    const esp8266Boards = components.filter(c => c.type === "esp8266-nodemcu" || c.type === "esp8266");
    const stm32Boards = components.filter(c => c.type === "stm32-nucleo" || c.type === "stm32-f401re" || c.type?.includes("nucleo"));
    const teensyBoards = components.filter(c => c.type === "teensy-41" || c.type === "teensy41" || c.type?.includes("teensy"));
    const CUSTOM_BOARD_PIN_MAP = {
        "nxp-lpc1768": [...NXP_LPC1768_PINS.topRow, ...NXP_LPC1768_PINS.botRow],
        "ti-tiva-c": [...TI_TIVA_C_PINS.leftCol, ...TI_TIVA_C_PINS.rightCol],
        "ti-msp430": [...TI_MSP430_PINS.topRow, ...TI_MSP430_PINS.botRow],
        "pic18f4550": [...PIC18F4550_PINS.topRow, ...PIC18F4550_PINS.botRow],
        "nordic-nrf52840": [...NORDIC_NRF52840_PINS.topRow, ...NORDIC_NRF52840_PINS.botRow],
        "stm32-blue-pill": [...STM32_BLUEPILL_PINS.leftCol, ...STM32_BLUEPILL_PINS.rightCol],
        "stm32-bluepill": [...STM32_BLUEPILL_PINS.leftCol, ...STM32_BLUEPILL_PINS.rightCol],
        "stm32-black-pill": [...STM32_BLUEPILL_PINS.leftCol, ...STM32_BLUEPILL_PINS.rightCol],
        "attiny85": [...ATTINY85_PINS.leftCol, ...ATTINY85_PINS.rightCol]
    };
    const customMcuBoards = components.filter(c => Boolean(CUSTOM_BOARD_PIN_MAP[c.type]));

    // Function to get the electrical node for a physical point
    const getElectricalNode = (x, y) => {
        // 1. Check if touches a breadboard tie-strip
        for (const bb of breadboards) {
            const bbNode = getBreadboardNodeAt(bb, x, y);
            if (bbNode) {
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, bbNode);
                return dsu.find(bbNode);
            }
        }

        // 2. Check if touches battery snap terminals (taking rotation and cell count into account)
        for (const b of batteries) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            let posLocalX = 72, posLocalY = -14;
            let negLocalX = 24, negLocalY = -14;

            if (b.type === "battery-aa" || b.type === "battery-aaa") {
                const cellCount = b.cells || (b.voltage === 1.5 ? 1 : b.voltage === 6 ? 4 : 2);
                const totalWidth = cellCount === 1 ? 64 : cellCount === 4 ? 176 : cellCount === 3 ? 140 : 96;
                posLocalX = totalWidth - 20;
                posLocalY = -14;
                negLocalX = 20;
                negLocalY = -14;
            } else if (b.type === "battery-coin") {
                posLocalX = 48;
                posLocalY = 32;
                negLocalX = 16;
                negLocalY = 32;
            } else if (b.type === "solar-panel") {
                posLocalX = 96;
                posLocalY = 0;
                negLocalX = 128;
                negLocalY = 0;
            }

            const posWx = b.x + posLocalX * cos - posLocalY * sin;
            const posWy = b.y + posLocalX * sin + posLocalY * cos;
            const negWx = b.x + negLocalX * cos - negLocalY * sin;
            const negWy = b.y + negLocalX * sin + negLocalY * cos;

            const dPos = Math.hypot(x - posWx, y - posWy);
            const dNeg = Math.hypot(x - negWx, y - negWy);
            if (dPos <= 18 && dPos < dNeg) {
                const posNodeId = `POWER_SOURCE_POS_${b.id}`;
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, posNodeId);
                return dsu.find(posNodeId);
            }
            if (dNeg <= 18 && dNeg < dPos) {
                const gndNodeId = `POWER_SOURCE_GND_${b.id}`;
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, gndNodeId);
                return dsu.find(gndNodeId);
            }
        }

        // 3. Check if touches Arduino Uno pins (Digital High, Digital Low, Power, Analog)
        for (const b of arduinoBoards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            const allArdPins = b.type === "arduino-mega" ? [
                ...ARDUINO_MEGA_PINS.digitalHigh,
                ...ARDUINO_MEGA_PINS.digitalLow,
                ...ARDUINO_MEGA_PINS.communication,
                ...ARDUINO_MEGA_PINS.power,
                ...ARDUINO_MEGA_PINS.analog,
                ...ARDUINO_MEGA_PINS.dualDigital
            ] : b.type === "arduino-nano" ? [
                ...ARDUINO_NANO_PINS.topRow,
                ...ARDUINO_NANO_PINS.botRow
            ] : [
                ...ARDUINO_PINS.digitalHigh,
                ...ARDUINO_PINS.digitalLow,
                ...ARDUINO_PINS.power,
                ...ARDUINO_PINS.analog
            ];

            let closestPin = null;
            let minDist = 11; // Must be strictly < 16px to prevent adjacent pin bridging
            for (const pin of allArdPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd) {
                    pinId = `POWER_SOURCE_GND_ard_${b.id}`;
                } else if (pin.is5V || pin.name === "5V" || pin.name === "IOREF" || pin.name === "VIN") {
                    pinId = `POWER_SOURCE_POS_ard5V_${b.id}`;
                } else if (pin.is3V3 || pin.name === "3.3V") {
                    pinId = `POWER_SOURCE_POS_ard3V3_${b.id}`;
                } else if (pin.isD13 || pin.pinNum === 13) {
                    const isD13High = mcuStates?.[b.id]?.d13High ?? true;
                    pinId = isD13High ? `POWER_SOURCE_POS_ardD13_${b.id}` : `POWER_SOURCE_GND_ard_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinVal = mcuStates?.[b.id]?.pins?.[pinNum];
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    if (!isInput && pinVal === 1) {
                        pinId = `POWER_SOURCE_POS_ard_${b.id}_${pinNum}`;
                    } else if (!isInput && pinVal === 0) {
                        pinId = `POWER_SOURCE_GND_ard_${b.id}`;
                    } else {
                        pinId = `ARD_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `ARD_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        // 4. Check if touches ESP32 DevKit pins (Left & Right 15-pin columns)
        for (const b of esp32Boards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            const allEspPins = [
                ...ESP32_PINS.leftCol,
                ...ESP32_PINS.rightCol
            ];

            let closestPin = null;
            let minDist = 11;
            for (const pin of allEspPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd) {
                    pinId = `POWER_SOURCE_GND_esp_${b.id}`;
                } else if (pin.name === "VIN" || pin.is5V) {
                    pinId = `POWER_SOURCE_POS_esp5V_${b.id}`;
                } else if (pin.name === "3V3" || pin.is3V3) {
                    pinId = `POWER_SOURCE_POS_esp3V3_${b.id}`;
                } else if (pin.isD2 || pin.pinNum === 2) {
                    const isD2High = mcuStates?.[b.id]?.d2High ?? true;
                    pinId = isD2High ? `POWER_SOURCE_POS_espD2_${b.id}` : `POWER_SOURCE_GND_esp_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinVal = mcuStates?.[b.id]?.pins?.[pinNum];
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    if (!isInput && pinVal > 0) {
                        pinId = `POWER_SOURCE_POS_esp_${b.id}_${pinNum}`;
                    } else if (!isInput && pinVal === 0) {
                        pinId = `POWER_SOURCE_GND_esp_${b.id}`;
                    } else {
                        pinId = `ESP_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `ESP_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        // 5. Check if touches Raspberry Pi Pico pins (40 pins on Left & Right)
        for (const b of rpiPicoBoards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            const allPicoPins = [
                ...RPI_PICO_PINS.leftCol,
                ...RPI_PICO_PINS.rightCol
            ];

            let closestPin = null;
            let minDist = 11;
            for (const pin of allPicoPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd) {
                    pinId = `POWER_SOURCE_GND_pico_${b.id}`;
                } else if (pin.name === "VBUS" || pin.name === "VSYS") {
                    pinId = `POWER_SOURCE_POS_pico5V_${b.id}`;
                } else if (pin.name === "3V3" || pin.is3V3) {
                    pinId = `POWER_SOURCE_POS_pico3V3_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    const isPinHigh = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 1 || (pinNum === "25" && mcuStates?.[b.id]?.gp25High));
                    const isPinLow = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 0);
                    if (isPinHigh) {
                        pinId = `POWER_SOURCE_POS_pico_${b.id}_${pinNum}`;
                    } else if (isPinLow) {
                        pinId = `POWER_SOURCE_GND_pico_${b.id}`;
                    } else {
                        pinId = `PICO_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `PICO_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        // 6. Check if touches ESP8266 NodeMCU pins (Top & Bottom 15-pin rows)
        for (const b of esp8266Boards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            const allNodemcuPins = [
                ...ESP8266_NODEMCU_PINS.topRow,
                ...ESP8266_NODEMCU_PINS.botRow
            ];

            let closestPin = null;
            let minDist = 11;
            for (const pin of allNodemcuPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd || pin.name === "G") {
                    pinId = `POWER_SOURCE_GND_esp8266_${b.id}`;
                } else if (pin.is5V || pin.name === "VU" || pin.name === "VIN") {
                    pinId = `POWER_SOURCE_POS_esp8266_5V_${b.id}`;
                } else if (pin.is3V3 || pin.name === "3V" || pin.name === "3V3") {
                    pinId = `POWER_SOURCE_POS_esp8266_3V3_${b.id}`;
                } else if (pin.isD4 || pin.pinNum === 2) {
                    const drivenVal = mcuStates?.[b.id]?.pins?.["2"] ?? mcuStates?.[b.id]?.pins?.["D4"];
                    const isDrivenHigh = drivenVal === 1;
                    const isD4High = isDrivenHigh || (mcuStates?.[b.id]?.d4High ?? true);
                    pinId = isD4High ? `POWER_SOURCE_POS_esp8266_D4_${b.id}` : `POWER_SOURCE_GND_esp8266_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinName = pin.name ? String(pin.name) : pinNum;
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum] || mcuStates?.[b.id]?.modes?.[pinName];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    const isPinHigh = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 1 || mcuStates?.[b.id]?.pins?.[pinName] === 1);
                    const isPinLow = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 0 || mcuStates?.[b.id]?.pins?.[pinName] === 0);
                    if (isPinHigh) {
                        pinId = `POWER_SOURCE_POS_esp8266_${b.id}_${pinNum}`;
                    } else if (isPinLow) {
                        pinId = `POWER_SOURCE_GND_esp8266_${b.id}`;
                    } else {
                        pinId = `ESP8266_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `ESP8266_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        // 7. Check if touches STM32 Nucleo-64 pins
        for (const b of stm32Boards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            const allNucleoPins = [
                ...STM32_NUCLEO_PINS.topDigital,
                ...STM32_NUCLEO_PINS.botAnalogPower
            ];

            let closestPin = null;
            let minDist = 11;
            for (const pin of allNucleoPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd) {
                    pinId = `POWER_SOURCE_GND_stm32_${b.id}`;
                } else if (pin.is5V || pin.name === "5V" || pin.name === "VIN") {
                    pinId = `POWER_SOURCE_POS_stm32_5V_${b.id}`;
                } else if (pin.is3V3 || pin.name === "3V3" || pin.name === "IOREF" || pin.name === "AVDD") {
                    pinId = `POWER_SOURCE_POS_stm32_3V3_${b.id}`;
                } else if (pin.isD13 || pin.pinNum === 13) {
                    const isD13High = mcuStates?.[b.id]?.d13High ?? true;
                    pinId = isD13High ? `POWER_SOURCE_POS_stm32_D13_${b.id}` : `POWER_SOURCE_GND_stm32_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    const isPinHigh = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 1);
                    const isPinLow = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 0);
                    if (isPinHigh) {
                        pinId = `POWER_SOURCE_POS_stm32_${b.id}_${pinNum}`;
                    } else if (isPinLow) {
                        pinId = `POWER_SOURCE_GND_stm32_${b.id}`;
                    } else {
                        pinId = `STM32_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `STM32_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        // 8. Check if touches Teensy 4.1 pins (Top & Bottom 24-pin rows)
        for (const b of teensyBoards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            const allTeensyPins = [
                ...TEENSY41_PINS.topRow,
                ...TEENSY41_PINS.botRow
            ];

            let closestPin = null;
            let minDist = 11;
            for (const pin of allTeensyPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd) {
                    pinId = `POWER_SOURCE_GND_teensy_${b.id}`;
                } else if (pin.is5V || pin.name === "5V" || pin.name === "VIN") {
                    pinId = `POWER_SOURCE_POS_teensy_5V_${b.id}`;
                } else if (pin.is3V3 || pin.name === "3V3" || pin.name === "3V") {
                    pinId = `POWER_SOURCE_POS_teensy_3V3_${b.id}`;
                } else if (pin.isD13 || pin.pinNum === 13) {
                    const isD13High = mcuStates?.[b.id]?.d13High ?? true;
                    pinId = isD13High ? `POWER_SOURCE_POS_teensy_D13_${b.id}` : `POWER_SOURCE_GND_teensy_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    const isPinHigh = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 1);
                    const isPinLow = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 0);
                    if (isPinHigh) {
                        pinId = `POWER_SOURCE_POS_teensy_${b.id}_${pinNum}`;
                    } else if (isPinLow) {
                        pinId = `POWER_SOURCE_GND_teensy_${b.id}`;
                    } else {
                        pinId = `TEENSY_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `TEENSY_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        // 9. Check Custom Dev Boards (NXP LPC1768, TI Tiva C, TI MSP430, PIC18F4550, Nordic nRF52840, STM32 Blue/Black Pill, ATtiny85)
        for (const b of customMcuBoards) {
            const rot = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);
            const allPins = CUSTOM_BOARD_PIN_MAP[b.type] || [];

            let closestPin = null;
            let minDist = 11;
            for (const pin of allPins) {
                const wx = b.x + pin.x * cos - pin.y * sin;
                const wy = b.y + pin.x * sin + pin.y * cos;
                const d = Math.hypot(x - wx, y - wy);
                if (d <= minDist) {
                    minDist = d;
                    closestPin = pin;
                }
            }
            if (closestPin) {
                const pin = closestPin;
                let pinId;
                if (pin.isGnd) {
                    pinId = `POWER_SOURCE_GND_custom_${b.id}`;
                } else if (pin.is5V || pin.name === "5V" || pin.name === "VIN" || pin.name === "VDD") {
                    pinId = `POWER_SOURCE_POS_custom_5V_${b.id}`;
                } else if (pin.is3V3 || pin.name === "3V3" || pin.name === "3V" || pin.name === "VOUT") {
                    pinId = `POWER_SOURCE_POS_custom_3V3_${b.id}`;
                } else if (pin.isGpio) {
                    const pinNum = String(pin.pinNum);
                    const pinName = String(pin.name);
                    const pinMode = mcuStates?.[b.id]?.modes?.[pinNum] || mcuStates?.[b.id]?.modes?.[pinName];
                    const isInput = pinMode === "INPUT" || pinMode === "INPUT_PULLUP";
                    const isPinHigh = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 1 || mcuStates?.[b.id]?.pins?.[pinName] === 1);
                    const isPinLow = !isInput && (mcuStates?.[b.id]?.pins?.[pinNum] === 0 || mcuStates?.[b.id]?.pins?.[pinName] === 0);
                    if (isPinHigh) {
                        pinId = `POWER_SOURCE_POS_custom_${b.id}_${pinNum}`;
                    } else if (isPinLow) {
                        pinId = `POWER_SOURCE_GND_custom_${b.id}`;
                    } else {
                        pinId = `CUSTOM_PIN_${b.id}_${pinNum}`;
                    }
                } else {
                    pinId = `CUSTOM_PIN_${b.id}_${pin.name}`;
                }
                const ptKey = `pt_${Math.round(x / 4) * 4}_${Math.round(y / 4) * 4}`;
                dsu.union(ptKey, pinId);
                return dsu.find(pinId);
            }
        }

        return pointToNode({ x, y });
    };

    // 1. Connect Wire Endpoints, Waypoints & Multi-Wire Node Junctions
    wires.forEach((w) => {
        if (!w.points || w.points.length < 2) return;
        const pStart = w.points[0];
        const baseNode = getElectricalNode(pStart.x, pStart.y);

        // Union ALL points and intermediate waypoints on this wire so branch wires connect anywhere along the wire
        w.points.forEach(pt => {
            const ptNode = getElectricalNode(pt.x, pt.y);
            dsu.union(baseNode, ptNode);
        });

        dsu.union(`WIRE_${w.id}_START`, baseNode);
        dsu.union(`WIRE_${w.id}_END`, baseNode);
    });

    // Multi-Wire Node Junction Snapping: Any wire endpoints or waypoints meeting at a junction node (<= 6px) connect!
    for (let i = 0; i < wires.length; i++) {
        const w1 = wires[i];
        if (!w1.points) continue;
        for (let j = i + 1; j < wires.length; j++) {
            const w2 = wires[j];
            if (!w2.points) continue;
            for (const p1 of w1.points) {
                for (const p2 of w2.points) {
                    if (Math.hypot(p1.x - p2.x, p1.y - p2.y) <= 6) {
                        dsu.union(getElectricalNode(p1.x, p1.y), getElectricalNode(p2.x, p2.y));
                    }
                }
            }
        }
    }

    // 1b. Direct Component-to-Component & Component-to-Board Pin Contact (No wires needed!)
    // When any component terminal touches another component terminal or MCU header pin, union their electrical nodes!
    const allTerminalContacts = [];

    // Collect all physical terminal contacts from every component (Batteries, Passives, Sensors, Displays, ICs, MCUs)
    components.forEach(c => {
        if (!c.type?.startsWith("breadboard")) {
            const terms = getComponentTerminalPoints(c);
            terms.forEach(t => allTerminalContacts.push(t));
        }
    });

    // Helper to get active electrical node for a terminal contact
    const getContactElectricalNode = (t) => {
        if (t.term === "batPos") {
            const posNode = dsu.find(`POWER_SOURCE_POS_${t.compId}`);
            const ptKey = `pt_${Math.round(t.x / 4) * 4}_${Math.round(t.y / 4) * 4}`;
            dsu.union(ptKey, posNode);
            return posNode;
        }
        if (t.term === "batNeg") {
            const gndNode = dsu.find(`POWER_SOURCE_GND_${t.compId}`);
            const ptKey = `pt_${Math.round(t.x / 4) * 4}_${Math.round(t.y / 4) * 4}`;
            dsu.union(ptKey, gndNode);
            return gndNode;
        }
        return getElectricalNode(t.x, t.y);
    };

    // Union overlapping or touching component terminals (<= 10px snap, strictly less than 16px pin pitch to prevent adjacent pin bridging)
    for (let i = 0; i < allTerminalContacts.length; i++) {
        const t1 = allTerminalContacts[i];
        const n1 = getContactElectricalNode(t1);
        for (let j = i + 1; j < allTerminalContacts.length; j++) {
            const t2 = allTerminalContacts[j];
            if (t1.compId === t2.compId) continue; // Don't short internal terminals of same component
            if (Math.hypot(t1.x - t2.x, t1.y - t2.y) <= 10) {
                const n2 = getContactElectricalNode(t2);
                dsu.union(n1, n2);
            }
        }
    }

    // 2. Identify Power Sources (Batteries, Arduino Uno, ESP32 DevKit)
    let posNodes = [];
    let gndNodes = [];
    const powerSources = [];

    batteries.forEach((c) => {
        const rot = ((c.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);

        let posLocalX = 72, posLocalY = -14;
        let negLocalX = 24, negLocalY = -14;

        if (c.type === "battery-aa" || c.type === "battery-aaa") {
            const cellCount = c.cells || (c.voltage === 1.5 ? 1 : c.voltage === 6 ? 4 : c.voltage === 4.5 ? 3 : 2);
            const totalWidth = cellCount === 1 ? 64 : cellCount === 4 ? 176 : cellCount === 3 ? 140 : 96;
            posLocalX = totalWidth - 20;
            posLocalY = -14;
            negLocalX = 20;
            negLocalY = -14;
        } else if (c.type === "battery-coin") {
            posLocalX = 48;
            posLocalY = 32;
            negLocalX = 16;
            negLocalY = 32;
        } else if (c.type === "battery-lipo") {
            posLocalX = 112;
            posLocalY = 16;
            negLocalX = 112;
            negLocalY = 48;
        } else if (c.type === "solar-panel") {
            posLocalX = 96;
            posLocalY = 0;
            negLocalX = 128;
            negLocalY = 0;
        } else if (c.type === "dc-supply") {
            posLocalX = 116;
            posLocalY = 98;
            negLocalX = 132;
            negLocalY = 98;
        }

        const posWorldX = c.x + posLocalX * cos - posLocalY * sin;
        const posWorldY = c.y + posLocalX * sin + posLocalY * cos;
        const negWorldX = c.x + negLocalX * cos - negLocalY * sin;
        const negWorldY = c.y + negLocalX * sin + negLocalY * cos;

        dsu.union(getElectricalNode(Math.round(posWorldX), Math.round(posWorldY)), dsu.find(`POWER_SOURCE_POS_${c.id}`));
        dsu.union(getElectricalNode(Math.round(negWorldX), Math.round(negWorldY)), dsu.find(`POWER_SOURCE_GND_${c.id}`));

        // Auto-link wire endpoints directly on terminals (snap strictly to closer terminal so 16px-spaced jacks never cross-short)
        wires.forEach(w => {
            if (!w.points || w.points.length < 2) return;
            [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                const dPos = Math.hypot(p.x - posWorldX, p.y - posWorldY);
                const dNeg = Math.hypot(p.x - negWorldX, p.y - negWorldY);
                if (dPos <= 18 && dPos < dNeg) {
                    dsu.union(getElectricalNode(p.x, p.y), dsu.find(`POWER_SOURCE_POS_${c.id}`));
                } else if (dNeg <= 18 && dNeg < dPos) {
                    dsu.union(getElectricalNode(p.x, p.y), dsu.find(`POWER_SOURCE_GND_${c.id}`));
                }
            });
        });

        const posNode = dsu.find(`POWER_SOURCE_POS_${c.id}`);
        const gndNode = dsu.find(`POWER_SOURCE_GND_${c.id}`);
        posNodes.push(posNode);
        gndNodes.push(gndNode);

        let v = 9.0;
        if (c.type === "battery-coin") {
            v = 3.0;
        } else if (c.type === "battery-lipo") {
            v = 11.1;
        } else if (c.type === "dc-supply") {
            v = c.voltage != null ? Number(c.voltage) : 12.0;
        } else if (c.type === "battery-aa" || c.type === "battery-aaa") {
            const cellCount = c.cells || (c.voltage === 1.5 ? 1 : c.voltage === 6 ? 4 : c.voltage === 4.5 ? 3 : 2);
            v = cellCount * 1.5;
        } else if (c.type === "solar-panel") {
            const sun = c.sunlight != null ? Number(c.sunlight) : 80;
            v = Number(((sun / 100) * 6.0).toFixed(2));
        } else if (c.voltage != null) {
            v = Number(c.voltage);
        }

        // Optional User Switch: If switch is configured on the holder and switched OFF, supply 0V
        let isSwitchOn = true;
        if (c.hasSwitch) {
            isSwitchOn = c.switchState !== false && c.isOn !== false;
        } else if (c.type === "dc-supply" && c.isOn === false) {
            isSwitchOn = false;
        }
        if (!isSwitchOn) {
            v = 0;
        }

        powerSources.push({
            id: `battery_${c.id}`,
            sourceType: "battery",
            sourceId: c.id,
            name: c.name || "Battery",
            posNode,
            gndNode,
            voltage: v,
            isSwitchOn
        });
    });

    // 2b. Map Function Generators as signal & voltage sources
    components.filter(c => c.type === "function-generator").forEach((c) => {
        const rotRad = ((c.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);
        const posWorldX = c.x + 104 * cos - 134 * sin;
        const posWorldY = c.y + 104 * sin + 134 * cos;
        const negWorldX = c.x + 120 * cos - 134 * sin;
        const negWorldY = c.y + 120 * sin + 134 * cos;

        dsu.union(getElectricalNode(Math.round(posWorldX), Math.round(posWorldY)), dsu.find(`FGEN_POS_${c.id}`));
        dsu.union(getElectricalNode(Math.round(negWorldX), Math.round(negWorldY)), dsu.find(`FGEN_GND_${c.id}`));

        wires.forEach(w => {
            if (!w.points || w.points.length < 2) return;
            [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                const dPos = Math.hypot(p.x - posWorldX, p.y - posWorldY);
                const dNeg = Math.hypot(p.x - negWorldX, p.y - negWorldY);
                if (dPos <= 18 && dPos < dNeg) dsu.union(getElectricalNode(p.x, p.y), dsu.find(`FGEN_POS_${c.id}`));
                else if (dNeg <= 18 && dNeg < dPos) dsu.union(getElectricalNode(p.x, p.y), dsu.find(`FGEN_GND_${c.id}`));
            });
        });

        const posNode = dsu.find(`FGEN_POS_${c.id}`);
        const gndNode = dsu.find(`FGEN_GND_${c.id}`);
        posNodes.push(posNode);
        gndNodes.push(gndNode);

        const isOn = c.isOn !== false;
        const amplitudeVpp = Number(c.amplitudeVpp ?? 5);
        const dcOffsetV = Number(c.dcOffsetV ?? 2.5);
        const frequencyHz = Number(c.frequencyHz ?? 1000);
        const waveform = c.waveform || "sine";
        const peakV = isOn ? Math.max(0, dcOffsetV + amplitudeVpp / 2) : 0;

        powerSources.push({
            id: `fgen_${c.id}`,
            sourceType: "function-generator",
            sourceId: c.id,
            name: c.name || "Function Generator",
            posNode,
            gndNode,
            voltage: peakV,
            amplitudeVpp: isOn ? amplitudeVpp : 0,
            dcOffsetV: isOn ? dcOffsetV : 0,
            frequencyHz,
            waveform,
            isSwitchOn: isOn
        });
    });

    // 2b. Add MCU Board Power Rails (Arduino Uno & ESP32 DevKit)
    arduinoBoards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_ard_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_ard5V_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_ard3V3_${b.id}`);
        const posD13 = dsu.find(`POWER_SOURCE_POS_ardD13_${b.id}`);

        posNodes.push(pos5V, pos3V3, posD13);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `ard_5v_${b.id}`,
            sourceType: "arduino",
            sourceId: b.id,
            name: "Arduino 5V",
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        powerSources.push({
            id: `ard_3v3_${b.id}`,
            sourceType: "arduino",
            sourceId: b.id,
            name: "Arduino 3.3V",
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });
        if (mcuStates?.[b.id]?.d13High ?? true) {
            powerSources.push({
                id: `ard_d13_${b.id}`,
                sourceType: "arduino",
                sourceId: b.id,
                name: "Arduino Pin 13",
                posNode: posD13,
                gndNode,
                voltage: 5.0
            });
        }
        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] === 1 && String(pinNum) !== "13") {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_ard_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `ard_pin_${pinNum}_${b.id}`,
                        sourceType: "arduino",
                        sourceId: b.id,
                        name: `Arduino Pin ${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: 5.0
                    });
                }
            }
        }
    });

    esp32Boards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_esp_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_esp3V3_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_esp5V_${b.id}`);
        const posD2 = dsu.find(`POWER_SOURCE_POS_espD2_${b.id}`);

        posNodes.push(pos3V3, pos5V, posD2);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `esp_3v3_${b.id}`,
            sourceType: "esp32",
            sourceId: b.id,
            name: "ESP32 3.3V",
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });
        powerSources.push({
            id: `esp_5v_${b.id}`,
            sourceType: "esp32",
            sourceId: b.id,
            name: "ESP32 VIN (5V)",
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        if (mcuStates?.[b.id]?.d2High ?? true) {
            powerSources.push({
                id: `esp_d2_${b.id}`,
                sourceType: "esp32",
                sourceId: b.id,
                name: "ESP32 Pin D2",
                posNode: posD2,
                gndNode,
                voltage: 3.3
            });
        }
        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] > 0 && String(pinNum) !== "2" && String(pinNum) !== "D2") {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_esp_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `esp_pin_${pinNum}_${b.id}`,
                        sourceType: "esp32",
                        sourceId: b.id,
                        name: `ESP32 Pin D${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: 3.3
                    });
                }
            }
        }
    });

    rpiPicoBoards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_pico_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_pico5V_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_pico3V3_${b.id}`);

        posNodes.push(pos5V, pos3V3);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `pico_vbus_${b.id}`,
            sourceType: "rpi-pico",
            sourceId: b.id,
            name: "Raspberry Pi Pico VBUS (5V)",
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        powerSources.push({
            id: `pico_3v3_${b.id}`,
            sourceType: "rpi-pico",
            sourceId: b.id,
            name: "Raspberry Pi Pico 3V3",
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });
        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] === 1) {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_pico_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `pico_pin_${pinNum}_${b.id}`,
                        sourceType: "rpi-pico",
                        sourceId: b.id,
                        name: `Raspberry Pi Pico GP${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: 3.3
                    });
                }
            }
        }
    });

    // 2c. Add ESP8266 NodeMCU Power Rails
    esp8266Boards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_esp8266_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_esp8266_5V_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_esp8266_3V3_${b.id}`);
        const posD4 = dsu.find(`POWER_SOURCE_POS_esp8266_D4_${b.id}`);

        posNodes.push(pos5V, pos3V3, posD4);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `esp8266_5v_${b.id}`,
            sourceType: "esp8266",
            sourceId: b.id,
            name: "ESP8266 NodeMCU VIN/VU (5V)",
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        powerSources.push({
            id: `esp8266_3v3_${b.id}`,
            sourceType: "esp8266",
            sourceId: b.id,
            name: "ESP8266 NodeMCU 3.3V",
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });
        if (mcuStates?.[b.id]?.d4High ?? true) {
            powerSources.push({
                id: `esp8266_d4_${b.id}`,
                sourceType: "esp8266",
                sourceId: b.id,
                name: "ESP8266 NodeMCU D4 (LED)",
                posNode: posD4,
                gndNode,
                voltage: 3.3
            });
        }
        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] === 1 && String(pinNum) !== "2") {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_esp8266_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `esp8266_pin_${pinNum}_${b.id}`,
                        sourceType: "esp8266",
                        sourceId: b.id,
                        name: `ESP8266 Pin ${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: 3.3
                    });
                }
            }
        }
    });

    // 2d. Add STM32 Nucleo-64 Power Rails
    stm32Boards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_stm32_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_stm32_5V_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_stm32_3V3_${b.id}`);
        const posD13 = dsu.find(`POWER_SOURCE_POS_stm32_D13_${b.id}`);

        posNodes.push(pos5V, pos3V3, posD13);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `stm32_5v_${b.id}`,
            sourceType: "stm32",
            sourceId: b.id,
            name: "STM32 Nucleo 5V",
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        powerSources.push({
            id: `stm32_3v3_${b.id}`,
            sourceType: "stm32",
            sourceId: b.id,
            name: "STM32 Nucleo 3.3V",
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });
        if (mcuStates?.[b.id]?.d13High ?? true) {
            powerSources.push({
                id: `stm32_d13_${b.id}`,
                sourceType: "stm32",
                sourceId: b.id,
                name: "STM32 Nucleo LD2 (D13)",
                posNode: posD13,
                gndNode,
                voltage: 3.3
            });
        }
        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] === 1 && String(pinNum) !== "13") {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_stm32_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `stm32_pin_${pinNum}_${b.id}`,
                        sourceType: "stm32",
                        sourceId: b.id,
                        name: `STM32 Pin ${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: 3.3
                    });
                }
            }
        }
    });

    // 2e. Add Teensy 4.1 Power Rails
    teensyBoards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_teensy_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_teensy_5V_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_teensy_3V3_${b.id}`);
        const posD13 = dsu.find(`POWER_SOURCE_POS_teensy_D13_${b.id}`);

        posNodes.push(pos5V, pos3V3, posD13);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `teensy_5v_${b.id}`,
            sourceType: "teensy",
            sourceId: b.id,
            name: "Teensy 4.1 5V (VUSB)",
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        powerSources.push({
            id: `teensy_3v3_${b.id}`,
            sourceType: "teensy",
            sourceId: b.id,
            name: "Teensy 4.1 3.3V",
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });
        if (mcuStates?.[b.id]?.d13High ?? true) {
            powerSources.push({
                id: `teensy_d13_${b.id}`,
                sourceType: "teensy",
                sourceId: b.id,
                name: "Teensy 4.1 Pin 13 LED",
                posNode: posD13,
                gndNode,
                voltage: 3.3
            });
        }
        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] === 1 && String(pinNum) !== "13") {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_teensy_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `teensy_pin_${pinNum}_${b.id}`,
                        sourceType: "teensy",
                        sourceId: b.id,
                        name: `Teensy Pin ${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: 3.3
                    });
                }
            }
        }
    });

    // 2f. Add Custom Dev Boards (NXP, TI, PIC, Nordic, Blue/Black Pill, ATtiny85) Power Rails
    customMcuBoards.forEach((b) => {
        const gndNode = dsu.find(`POWER_SOURCE_GND_custom_${b.id}`);
        const pos5V = dsu.find(`POWER_SOURCE_POS_custom_5V_${b.id}`);
        const pos3V3 = dsu.find(`POWER_SOURCE_POS_custom_3V3_${b.id}`);
        const is5VBoard = b.type === "pic18f4550" || b.type === "attiny85";

        posNodes.push(pos5V, pos3V3);
        gndNodes.push(gndNode);

        powerSources.push({
            id: `custom_5v_${b.id}`,
            sourceType: b.type,
            sourceId: b.id,
            name: `${b.name || b.type} 5V`,
            posNode: pos5V,
            gndNode,
            voltage: 5.0
        });
        powerSources.push({
            id: `custom_3v3_${b.id}`,
            sourceType: b.type,
            sourceId: b.id,
            name: `${b.name || b.type} 3.3V`,
            posNode: pos3V3,
            gndNode,
            voltage: 3.3
        });

        if (mcuStates?.[b.id]?.pins) {
            for (const pinNum in mcuStates[b.id].pins) {
                const mode = mcuStates[b.id]?.modes?.[pinNum];
                if (mode !== "INPUT" && mode !== "INPUT_PULLUP" && mcuStates[b.id].pins[pinNum] === 1) {
                    const pinPos = dsu.find(`POWER_SOURCE_POS_custom_${b.id}_${pinNum}`);
                    posNodes.push(pinPos);
                    powerSources.push({
                        id: `custom_pin_${pinNum}_${b.id}`,
                        sourceType: b.type,
                        sourceId: b.id,
                        name: `${b.type} Pin ${pinNum}`,
                        posNode: pinPos,
                        gndNode,
                        voltage: is5VBoard ? 5.0 : 3.3
                    });
                }
            }
        }
    });

    // 3. Map Resistors
    const resistors = [];
    components.forEach((c) => {
        if (c.type === "resistor") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const dx = Math.round(Math.cos(rotRad) * 64);
            const dy = Math.round(Math.sin(rotRad) * 64);

            const n1 = getElectricalNode(c.x, c.y);
            const n2 = getElectricalNode(c.x + dx, c.y + dy);

            // Connect nearby wire endpoints (up to 12px snap directly on terminal leads, strictly < 16px to avoid bridging adjacent pins)
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const d1 = Math.hypot(p.x - c.x, p.y - c.y);
                    const d2 = Math.hypot(p.x - (c.x + dx), p.y - (c.y + dy));
                    if (d1 <= 12 && d1 < d2) dsu.union(getElectricalNode(p.x, p.y), n1);
                    if (d2 <= 12 && d2 < d1) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });

            resistors.push({
                id: c.id,
                node1: n1,
                node2: n2,
                resistance: c.resistance || 220
            });
        }

        if (c.type === "photoresistor") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const p1 = { x: Math.round(c.x - 16 * sin), y: Math.round(c.y + 16 * cos) };
            const p2 = { x: Math.round(c.x + 32 * cos - 16 * sin), y: Math.round(c.y + 32 * sin + 16 * cos) };
            const n1 = getElectricalNode(p1.x, p1.y);
            const n2 = getElectricalNode(p2.x, p2.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - p1.x, p.y - p1.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n1);
                    if (Math.hypot(p.x - p2.x, p.y - p2.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });

            const lux = c.lux != null ? c.lux : 50;
            const r = c.resistance || Math.round(1000000 * Math.pow(10, -(lux / 25)));
            resistors.push({
                id: c.id,
                node1: n1,
                node2: n2,
                resistance: Math.max(50, r)
            });
        }

        if (c.type === "switch-spst") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const p1 = { x: Math.round(c.x - 16 * sin), y: Math.round(c.y + 16 * cos) };
            const p2 = { x: Math.round(c.x + 32 * cos - 16 * sin), y: Math.round(c.y + 32 * sin + 16 * cos) };
            const n1 = getElectricalNode(p1.x, p1.y);
            const n2 = getElectricalNode(p2.x, p2.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - p1.x, p.y - p1.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n1);
                    if (Math.hypot(p.x - p2.x, p.y - p2.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });

            const isClosed = Boolean(c.isOn != null ? c.isOn : c.switchState === "closed");
            resistors.push({
                id: c.id,
                node1: n1,
                node2: n2,
                resistance: isClosed ? 0.05 : 10000000
            });
        }

        if (c.type === "dip-switch-6") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const states = Array.isArray(c.dipStates) ? c.dipStates : [false, false, false, false, false, false];
            for (let i = 0; i < 6; i++) {
                const lx = 8 + i * 16;
                const p1 = { x: Math.round(c.x + lx * cos), y: Math.round(c.y + lx * sin) };
                const p2 = { x: Math.round(c.x + lx * cos - 64 * sin), y: Math.round(c.y + lx * sin + 64 * cos) };
                const n1 = getElectricalNode(p1.x, p1.y);
                const n2 = getElectricalNode(p2.x, p2.y);
                wires.forEach(w => {
                    if (!w.points || w.points.length < 2) return;
                    [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                        if (Math.hypot(p.x - p1.x, p.y - p1.y) <= 10) dsu.union(getElectricalNode(p.x, p.y), n1);
                        if (Math.hypot(p.x - p2.x, p.y - p2.y) <= 10) dsu.union(getElectricalNode(p.x, p.y), n2);
                    });
                });
                if (states[i]) {
                    resistors.push({ id: `${c.id}_dip_${i}`, node1: n1, node2: n2, resistance: 0.05 });
                }
            }
        }

        if (c.type === "inductor") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const p1 = { x: Math.round(c.x - 12 * sin), y: Math.round(c.y + 12 * cos) };
            const p2 = { x: Math.round(c.x + 64 * cos - 12 * sin), y: Math.round(c.y + 64 * sin + 12 * cos) };
            const n1 = getElectricalNode(p1.x, p1.y);
            const n2 = getElectricalNode(p2.x, p2.y);
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - p1.x, p.y - p1.y) <= 12) dsu.union(getElectricalNode(p.x, p.y), n1);
                    if (Math.hypot(p.x - p2.x, p.y - p2.y) <= 12) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });
            resistors.push({ id: c.id, node1: n1, node2: n2, resistance: 0.05 });
        }

        if (c.type === "diode-1n4007" || c.type === "diode-1n4148") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const pAnode = { x: Math.round(c.x + 8 * cos - 16 * sin), y: Math.round(c.y + 8 * sin + 16 * cos) };
            const pCathode = { x: Math.round(c.x + 88 * cos - 16 * sin), y: Math.round(c.y + 88 * sin + 16 * cos) };
            const nAnode = getElectricalNode(pAnode.x, pAnode.y);
            const nCathode = getElectricalNode(pCathode.x, pCathode.y);
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - pAnode.x, p.y - pAnode.y) <= 14) dsu.union(getElectricalNode(p.x, p.y), nAnode);
                    if (Math.hypot(p.x - pCathode.x, p.y - pCathode.y) <= 14) dsu.union(getElectricalNode(p.x, p.y), nCathode);
                });
            });
            resistors.push({ id: c.id, node1: nAnode, node2: nCathode, resistance: 0.7 });
        }
    });

    // 3b. Map Pushbuttons (Tactile Switch: 4 pins)
    components.forEach((c) => {
        if (c.type === "button" || c.type === "pushbutton") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);

            // Pin 1a (0, 0), Pin 1b (32, 0), Pin 2a (0, 32), Pin 2b (32, 32)
            const p1a = { x: Math.round(c.x), y: Math.round(c.y) };
            const p1b = { x: Math.round(c.x + 32 * cos), y: Math.round(c.y + 32 * sin) };
            const p2a = { x: Math.round(c.x - 32 * sin), y: Math.round(c.y + 32 * cos) };
            const p2b = { x: Math.round(c.x + 32 * cos - 32 * sin), y: Math.round(c.y + 32 * sin + 32 * cos) };

            const n1a = getElectricalNode(p1a.x, p1a.y);
            const n1b = getElectricalNode(p1b.x, p1b.y);
            const n2a = getElectricalNode(p2a.x, p2a.y);
            const n2b = getElectricalNode(p2b.x, p2b.y);

            // Connect nearby wire endpoints (precision snap 20px)
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - p1a.x, p.y - p1a.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n1a);
                    if (Math.hypot(p.x - p1b.x, p.y - p1b.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n1b);
                    if (Math.hypot(p.x - p2a.x, p.y - p2a.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n2a);
                    if (Math.hypot(p.x - p2b.x, p.y - p2b.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n2b);
                });
            });

            // Internal bus: 1a is permanently connected to 1b, 2a is permanently connected to 2b
            dsu.union(n1a, n1b);
            dsu.union(n2a, n2b);

            // When pressed, bridge side 1 and side 2!
            if (c.isPressed) {
                dsu.union(n1a, n2a);
            }
        }
    });

    // 3c. Map Slide Switches (SPDT: 3 pins)
    components.forEach((c) => {
        if (c.type === "slide-switch") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);

            // Pin 1 (0, 16), Common (16, 16), Pin 2 (32, 16)
            const p1 = { x: Math.round(c.x - 16 * sin), y: Math.round(c.y + 16 * cos) };
            const pCom = { x: Math.round(c.x + 16 * cos - 16 * sin), y: Math.round(c.y + 16 * sin + 16 * cos) };
            const p2 = { x: Math.round(c.x + 32 * cos - 16 * sin), y: Math.round(c.y + 32 * sin + 16 * cos) };

            const n1 = getElectricalNode(p1.x, p1.y);
            const nCom = getElectricalNode(pCom.x, pCom.y);
            const n2 = getElectricalNode(p2.x, p2.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - p1.x, p.y - p1.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n1);
                    if (Math.hypot(p.x - pCom.x, p.y - pCom.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), nCom);
                    if (Math.hypot(p.x - p2.x, p.y - p2.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });

            const switchPos = c.switchState || "left";
            if (switchPos === "left") {
                dsu.union(nCom, n1);
            } else {
                dsu.union(nCom, n2);
            }
        }
    });

    // 3d. Map Potentiometers (3 terminals: 0, 16, 32 at Y=48)
    components.forEach((c) => {
        if (c.type === "potentiometer") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);

            const p1 = { x: Math.round(c.x - 48 * sin), y: Math.round(c.y + 48 * cos) };
            const pW = { x: Math.round(c.x + 16 * cos - 48 * sin), y: Math.round(c.y + 16 * sin + 48 * cos) };
            const p2 = { x: Math.round(c.x + 32 * cos - 48 * sin), y: Math.round(c.y + 32 * sin + 48 * cos) };

            const n1 = getElectricalNode(p1.x, p1.y);
            const nW = getElectricalNode(pW.x, pW.y);
            const n2 = getElectricalNode(p2.x, p2.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - p1.x, p.y - p1.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n1);
                    if (Math.hypot(p.x - pW.x, p.y - pW.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), nW);
                    if (Math.hypot(p.x - p2.x, p.y - p2.y) <= 20) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });

            const wiper = c.wiperValue != null ? c.wiperValue : 0.5;
            const totalR = c.resistance || 10000;
            const r1 = Math.max(2, Math.round(wiper * totalR));
            const r2 = Math.max(2, Math.round((1 - wiper) * totalR));

            resistors.push({
                id: `${c.id}_r1`,
                node1: n1,
                node2: nW,
                resistance: r1
            });
            resistors.push({
                id: `${c.id}_r2`,
                node1: nW,
                node2: n2,
                resistance: r2
            });
        }
    });

    // Helper to find electrical paths through the resistor network
    function findPathToNode(startNode, targetNode) {
        const s = dsu.find(startNode);
        const t = dsu.find(targetNode);
        if (s === t) return { connected: true, totalR: 0 };

        // BFS through resistor network
        const queue = [{ node: s, r: 0 }];
        const visited = new Set([s]);

        while (queue.length > 0) {
            const curr = queue.shift();
            if (curr.node === t) {
                return { connected: true, totalR: curr.r };
            }

            for (const res of resistors) {
                const rN1 = dsu.find(res.node1);
                const rN2 = dsu.find(res.node2);

                if (rN1 === curr.node && !visited.has(rN2)) {
                    visited.add(rN2);
                    queue.push({ node: rN2, r: curr.r + res.resistance });
                } else if (rN2 === curr.node && !visited.has(rN1)) {
                    visited.add(rN1);
                    queue.push({ node: rN1, r: curr.r + res.resistance });
                }
            }
        }

        return { connected: false, totalR: 0 };
    }

    // Resolves both direct and series-connected power sources (e.g. 1.5V battery in series with 9V battery -> 10.5V composite source)
    function getAllActivePowerSources() {
        const resolved = [...powerSources];
        let changed = true;
        let iter = 0;
        while (changed && iter < 6) {
            changed = false;
            iter++;
            const currentCount = resolved.length;
            for (let i = 0; i < currentCount; i++) {
                const s1 = resolved[i];
                if (!s1.voltage || s1.voltage <= 0) continue;
                const s1Pos = dsu.find(s1.posNode);
                const s1Gnd = dsu.find(s1.gndNode);
                if (s1Pos === s1Gnd) continue;

                for (let j = 0; j < currentCount; j++) {
                    if (i === j) continue;
                    const s2 = resolved[j];
                    if (!s2.voltage || s2.voltage <= 0) continue;

                    const s1Ids = s1.sourceIds || [s1.id];
                    const s2Ids = s2.sourceIds || [s2.id];
                    // Avoid self-cycles or reusing same physical component in chain
                    if (s1Ids.some(id => s2Ids.includes(id))) continue;

                    const s2Pos = dsu.find(s2.posNode);
                    const s2Gnd = dsu.find(s2.gndNode);
                    if (s2Pos === s2Gnd) continue;

                    // Series connection: s1(+) is connected to s2(-)
                    if (s1Pos === s2Gnd) {
                        const compositeId = `series_${s1Ids.join("_")}_${s2Ids.join("_")}`;
                        if (!resolved.some(r => r.id === compositeId)) {
                            resolved.push({
                                id: compositeId,
                                sourceType: "series",
                                sourceIds: [...s1Ids, ...s2Ids],
                                name: `${s1.name} + ${s2.name}`,
                                posNode: s2Pos,
                                gndNode: s1Gnd,
                                voltage: s1.voltage + s2.voltage
                            });
                            changed = true;
                        }
                    }
                }
            }
        }
        return resolved;
    }

    const shortWarnedSources = new Set();

    // Helper to find any active power source forming a closed circuit across nodeA and nodeB
    function findActivePowerSourceForLoad(nodeA, nodeB) {
        const rootA = dsu.find(nodeA);
        const rootB = dsu.find(nodeB);
        if (rootA === rootB) return null;

        const allSources = getAllActivePowerSources();
        let bestConn = null;

        for (const ps of allSources) {
            if (!ps.voltage || ps.voltage <= 0) continue;
            const pPos = dsu.find(ps.posNode);
            const pGnd = dsu.find(ps.gndNode);
            if (pPos === pGnd) {
                if (!shortWarnedSources.has(ps.id)) {
                    shortWarnedSources.add(ps.id);
                    simLogs.push({
                        type: "warning",
                        text: `⚠️ [SHORT CIRCUIT] ${ps.name || "Power Rail"} (${ps.voltage}V) is directly shorted to GND! Disconnect the short immediately.`
                    });
                }
                continue; // dead shorted source
            }

            // Forward polarity: (+) connected to nodeA, (-) connected to nodeB
            const pathFwdPos = findPathToNode(pPos, rootA);
            const pathFwdGnd = findPathToNode(rootB, pGnd);
            if (pathFwdPos.connected && pathFwdGnd.connected) {
                const conn = {
                    powerSource: ps,
                    polarity: "forward",
                    voltage: ps.voltage,
                    seriesR: pathFwdPos.totalR + pathFwdGnd.totalR
                };
                if (!bestConn || conn.voltage > bestConn.voltage) {
                    bestConn = conn;
                }
            }

            // Reverse polarity: (+) connected to nodeB, (-) connected to nodeA
            const pathRevPos = findPathToNode(pPos, rootB);
            const pathRevGnd = findPathToNode(rootA, pGnd);
            if (pathRevPos.connected && pathRevGnd.connected) {
                const conn = {
                    powerSource: ps,
                    polarity: "reverse",
                    voltage: ps.voltage,
                    seriesR: pathRevPos.totalR + pathRevGnd.totalR
                };
                if (!bestConn || conn.voltage > bestConn.voltage) {
                    bestConn = conn;
                }
            }
        }
        return bestConn;
    }

    // 3e. Add Powered PIR Sensors with Active Motion as 3.3V Logic Output Sources
    components.forEach((c) => {
        if (c.type === "sensor-pir") {
            let isPirActive;
            if (c.pirBallX != null && c.pirBallY != null) {
                const rM = c.rangeM != null ? c.rangeM : 5;
                const pirRangeR = 60 + rM * 35;
                const pirAngleRad = (32 * Math.PI) / 180;
                const dx = c.pirBallX - 16;
                const dy = -70 - c.pirBallY;
                const distPx = Math.hypot(dx, dy);
                const phi = Math.atan2(dx, dy);
                isPirActive = dy > 0 && Math.abs(phi) <= pirAngleRad && distPx <= pirRangeR;
            } else {
                isPirActive = Boolean(c.motionActive || c.isMotion);
            }
            if (!isPirActive) return;
            const rot = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);
            const pVcc = { x: c.x, y: c.y };
            const pGnd = { x: Math.round(c.x + 32 * cos), y: Math.round(c.y + 32 * sin) };
            const pOut = { x: Math.round(c.x + 16 * cos), y: Math.round(c.y + 16 * sin) };

            const vccNode = getElectricalNode(pVcc.x, pVcc.y);
            const gndNode = getElectricalNode(pGnd.x, pGnd.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dV <= 20 && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 20 && dG < dV) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            const vccRoot = dsu.find(vccNode);
            const gndRoot = dsu.find(gndNode);

            if (vccRoot !== gndRoot) {
                const powerConn = findActivePowerSourceForLoad(vccRoot, gndRoot);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                    const outNode = dsu.find(getElectricalNode(pOut.x, pOut.y));
                    posNodes.push(outNode);
                    powerSources.push({
                        id: `pir_out_${c.id}`,
                        sourceType: "sensor-pir",
                        sourceId: c.id,
                        name: `${c.name || "PIR Sensor"} OUT (3.3V)`,
                        posNode: outNode,
                        gndNode: gndRoot,
                        voltage: 3.3
                    });
                }
            }
        }

        // 3f. Add Powered KY-026 Flame & TCRT5000 IR Line Sensors as 5V/3.3V Digital DOUT Sources
        if (c.type === "sensor-flame" || c.type === "sensor-ir-line") {
            const isActive = c.type === "sensor-flame"
                ? Number(c.flameLevel ?? 15) >= 50
                : Boolean(c.onBlackLine);
            if (!isActive) return;

            const rot = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);
            const pVcc = { x: Math.round(c.x + 14 * cos - 90 * sin), y: Math.round(c.y + 14 * sin + 90 * cos) };
            const pGnd = { x: Math.round(c.x + 30 * cos - 90 * sin), y: Math.round(c.y + 30 * sin + 90 * cos) };
            const pDout = { x: Math.round(c.x + 46 * cos - 90 * sin), y: Math.round(c.y + 46 * sin + 90 * cos) };

            const vccNode = getElectricalNode(pVcc.x, pVcc.y);
            const gndNode = getElectricalNode(pGnd.x, pGnd.y);
            const vccRoot = dsu.find(vccNode);
            const gndRoot = dsu.find(gndNode);

            if (vccRoot !== gndRoot) {
                const powerConn = findActivePowerSourceForLoad(vccRoot, gndRoot);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                    const outNode = dsu.find(getElectricalNode(pDout.x, pDout.y));
                    posNodes.push(outNode);
                    powerSources.push({
                        id: `${c.type}_dout_${c.id}`,
                        sourceType: c.type,
                        sourceId: c.id,
                        name: `${c.name || c.type} DOUT (HIGH)`,
                        posNode: outNode,
                        gndNode: gndRoot,
                        voltage: Math.min(5.0, powerConn.voltage)
                    });
                }
            }
        }
    });

    // 3f. Solve DIP Logic ICs (74HC08, 74HC00, 74HC32, 74HC04, 74HC02, 74HC86, 74HC132, L293D, 555)
    // Runs before LEDs and passive loads so that gate logic and H-Bridge outputs act as active power sources
    const icStates = {};
    const dipIcs = components.filter(c => c.type?.startsWith("ic-"));

    const pinOffsets14 = {
        1: { lx: 0, ly: 32 },
        2: { lx: 16, ly: 32 },
        3: { lx: 32, ly: 32 },
        4: { lx: 48, ly: 32 },
        5: { lx: 64, ly: 32 },
        6: { lx: 80, ly: 32 },
        7: { lx: 96, ly: 32 }, // GND
        8: { lx: 96, ly: 0 },
        9: { lx: 80, ly: 0 },
        10: { lx: 64, ly: 0 },
        11: { lx: 48, ly: 0 },
        12: { lx: 32, ly: 0 },
        13: { lx: 16, ly: 0 },
        14: { lx: 0, ly: 0 }    // VCC
    };

    // Standard L293D DIP-16 Pin Layout (Exact breadboard pitch across center trough)
    const pinOffsets16 = {
        1: { lx: 0, ly: 32 },   // 1,2EN (Enable 1,2)
        2: { lx: 16, ly: 32 },  // 1A (Input 1)
        3: { lx: 32, ly: 32 },  // 1Y (Output 1)
        4: { lx: 48, ly: 32 },  // GND (Ground)
        5: { lx: 64, ly: 32 },  // GND (Ground)
        6: { lx: 80, ly: 32 },  // 2Y (Output 2)
        7: { lx: 96, ly: 32 },  // 2A (Input 2)
        8: { lx: 112, ly: 32 }, // VCC2 (Motor Power Vs, 4.5V - 36V)
        9: { lx: 112, ly: 0 },  // 3,4EN (Enable 3,4)
        10: { lx: 96, ly: 0 },  // 3A (Input 3)
        11: { lx: 80, ly: 0 },  // 3Y (Output 3)
        12: { lx: 64, ly: 0 },  // GND (Ground)
        13: { lx: 48, ly: 0 },  // GND (Ground)
        14: { lx: 32, ly: 0 },  // 4Y (Output 4)
        15: { lx: 16, ly: 0 },  // 4A (Input 4)
        16: { lx: 0, ly: 0 }    // VCC1 (Logic Power Vss, +5V)
    };

    // First map all physical pin electrical nodes for every IC and union with breadboard & wires
    const icPinNodesMap = {};
    dipIcs.forEach(c => {
        const rot = ((c.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        const pNodes = {};

        const is16 = c.type === "ic-l293d" || (c.modelNumber || c.icCode || "").toUpperCase().includes("L293");
        const pinCount = is16 ? 16 : 14;
        const offsets = is16 ? pinOffsets16 : pinOffsets14;

        const pinData = {};
        for (let pinNum = 1; pinNum <= pinCount; pinNum++) {
            const off = offsets[pinNum];
            if (!off) continue;
            const wx = Math.round(c.x + off.lx * cos - off.ly * sin);
            const wy = Math.round(c.y + off.lx * sin + off.ly * cos);
            const pNode = getElectricalNode(wx, wy);
            pinData[pinNum] = { node: pNode, wx, wy };
            pNodes[pinNum] = pNode;
        }

        // Connect nearby wire endpoints directly to the single closest IC pin (minDist <= 10px, strictly < 16px to prevent adjacent pin bridging)
        wires.forEach(w => {
            if (!w.points || w.points.length < 2) return;
            [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                let closestPin = null;
                let minDist = 10;
                for (let pinNum = 1; pinNum <= pinCount; pinNum++) {
                    const pd = pinData[pinNum];
                    if (!pd) continue;
                    const d = Math.hypot(p.x - pd.wx, p.y - pd.wy);
                    if (d <= minDist) {
                        minDist = d;
                        closestPin = pd;
                    }
                }
                if (closestPin) {
                    dsu.union(getElectricalNode(p.x, p.y), closestPin.node);
                }
            });
        });

        // Internally connect all 4 common Ground pins (Pins 4, 5, 12, 13) for L293D
        if (is16) {
            dsu.union(pNodes[4], pNodes[5]);
            dsu.union(pNodes[4], pNodes[12]);
            dsu.union(pNodes[4], pNodes[13]);
        }

        icPinNodesMap[c.id] = pNodes;
    });

    // Run 2 passes of logic gate evaluation (to resolve cascaded IC logic gates)
    for (let pass = 0; pass < 2; pass++) {
        dipIcs.forEach(c => {
            const pNodes = icPinNodesMap[c.id];
            if (!pNodes) return;

            const icType = (c.type?.replace("ic-", "") || "").toLowerCase();
            const icCode = (c.modelNumber || c.icCode || icType).toUpperCase();
            const is16 = c.type === "ic-l293d" || icCode.includes("L293") || icType.includes("l293");

            if (is16) {
                // ============================================================
                // L293D DUAL H-BRIDGE MOTOR DRIVER (DIP-16 SPECIFICATION)
                // ============================================================
                const vcc1Node = dsu.find(pNodes[16]); // Pin 16: Vcc 1 (Logic +5V)
                const gndNode = dsu.find(pNodes[4]);   // Pins 4, 5, 12, 13: GND
                const vcc2Node = dsu.find(pNodes[8]);  // Pin 8: Vcc 2 (Motor Supply, up to 36V)

                if (vcc1Node === gndNode) {
                    icStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0, outputs: {} };
                    return;
                }

                // Logic Power check on Pin 16
                const logicPower = findActivePowerSourceForLoad(vcc1Node, gndNode);
                const isLogicPowered = logicPower && logicPower.polarity === "forward" && logicPower.voltage >= 2.0;

                if (!isLogicPowered) {
                    icStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0, outputs: {} };
                    return;
                }

                // Motor Power check on Pin 8 (Vs)
                const motorPower = findActivePowerSourceForLoad(vcc2Node, gndNode);
                const vMotor = (motorPower && motorPower.polarity === "forward")
                    ? motorPower.voltage
                    : (vcc2Node === vcc1Node ? logicPower.voltage : logicPower.voltage);

                const isPinHigh = (pinNum) => {
                    const node = dsu.find(pNodes[pinNum]);
                    if (node === vcc1Node || node === vcc2Node) return true;
                    if (node === gndNode) return false;
                    if (posNodes.some(pn => dsu.find(pn) === node)) return true;
                    const pSrc = findActivePowerSourceForLoad(node, gndNode);
                    return Boolean(pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 2.0);
                };

                // Enable 1,2 (Pin 1): Active HIGH. If pulled high or unconnected, defaults enabled
                const en12Node = dsu.find(pNodes[1]);
                const en12 = (en12Node === gndNode) ? false : (isPinHigh(1) || en12Node === pNodes[1]);

                // Enable 3,4 (Pin 9): Active HIGH
                const en34Node = dsu.find(pNodes[9]);
                const en34 = (en34Node === gndNode) ? false : (isPinHigh(9) || en34Node === pNodes[9]);

                const gateOutputs = {};

                // Channel 1: In 1 (Pin 2) -> Out 1 (Pin 3)
                const in1 = isPinHigh(2);
                const out1 = en12 && in1;
                gateOutputs[3] = out1 ? 1 : 0;
                const outNode1 = dsu.find(pNodes[3]);
                const srcId1 = `l293d_${c.id}_out1`;
                if (out1) {
                    if (!posNodes.some(pn => dsu.find(pn) === outNode1)) posNodes.push(outNode1);
                    const existingIdx = powerSources.findIndex(ps => ps.id === srcId1);
                    const newPs = {
                        id: srcId1,
                        sourceType: "ic-l293d",
                        sourceId: c.id,
                        name: `L293D Output 1 (${vMotor.toFixed(1)}V)`,
                        posNode: outNode1,
                        gndNode,
                        voltage: vMotor
                    };
                    if (existingIdx >= 0) powerSources[existingIdx] = newPs;
                    else powerSources.push(newPs);
                } else {
                    const psIdx = powerSources.findIndex(ps => ps.id === srcId1);
                    if (psIdx >= 0) powerSources.splice(psIdx, 1);
                    const pnIdx = posNodes.findIndex(pn => dsu.find(pn) === outNode1);
                    if (pnIdx >= 0) posNodes.splice(pnIdx, 1);
                    if (en12) {
                        dsu.union(outNode1, gndNode);
                    }
                }

                // Channel 2: In 2 (Pin 7) -> Out 2 (Pin 6)
                const in2 = isPinHigh(7);
                const out2 = en12 && in2;
                gateOutputs[6] = out2 ? 1 : 0;
                const outNode2 = dsu.find(pNodes[6]);
                const srcId2 = `l293d_${c.id}_out2`;
                if (out2) {
                    if (!posNodes.some(pn => dsu.find(pn) === outNode2)) posNodes.push(outNode2);
                    const existingIdx = powerSources.findIndex(ps => ps.id === srcId2);
                    const newPs = {
                        id: srcId2,
                        sourceType: "ic-l293d",
                        sourceId: c.id,
                        name: `L293D Output 2 (${vMotor.toFixed(1)}V)`,
                        posNode: outNode2,
                        gndNode,
                        voltage: vMotor
                    };
                    if (existingIdx >= 0) powerSources[existingIdx] = newPs;
                    else powerSources.push(newPs);
                } else {
                    const psIdx = powerSources.findIndex(ps => ps.id === srcId2);
                    if (psIdx >= 0) powerSources.splice(psIdx, 1);
                    const pnIdx = posNodes.findIndex(pn => dsu.find(pn) === outNode2);
                    if (pnIdx >= 0) posNodes.splice(pnIdx, 1);
                    if (en12) {
                        dsu.union(outNode2, gndNode);
                    }
                }

                // Channel 3: In 3 (Pin 10) -> Out 3 (Pin 11)
                const in3 = isPinHigh(10);
                const out3 = en34 && in3;
                gateOutputs[11] = out3 ? 1 : 0;
                const outNode3 = dsu.find(pNodes[11]);
                const srcId3 = `l293d_${c.id}_out3`;
                if (out3) {
                    if (!posNodes.some(pn => dsu.find(pn) === outNode3)) posNodes.push(outNode3);
                    const existingIdx = powerSources.findIndex(ps => ps.id === srcId3);
                    const newPs = {
                        id: srcId3,
                        sourceType: "ic-l293d",
                        sourceId: c.id,
                        name: `L293D Output 3 (${vMotor.toFixed(1)}V)`,
                        posNode: outNode3,
                        gndNode,
                        voltage: vMotor
                    };
                    if (existingIdx >= 0) powerSources[existingIdx] = newPs;
                    else powerSources.push(newPs);
                } else {
                    const psIdx = powerSources.findIndex(ps => ps.id === srcId3);
                    if (psIdx >= 0) powerSources.splice(psIdx, 1);
                    const pnIdx = posNodes.findIndex(pn => dsu.find(pn) === outNode3);
                    if (pnIdx >= 0) posNodes.splice(pnIdx, 1);
                    if (en34) {
                        dsu.union(outNode3, gndNode);
                    }
                }

                // Channel 4: In 4 (Pin 15) -> Out 4 (Pin 14)
                const in4 = isPinHigh(15);
                const out4 = en34 && in4;
                gateOutputs[14] = out4 ? 1 : 0;
                const outNode4 = dsu.find(pNodes[14]);
                const srcId4 = `l293d_${c.id}_out4`;
                if (out4) {
                    if (!posNodes.some(pn => dsu.find(pn) === outNode4)) posNodes.push(outNode4);
                    const existingIdx = powerSources.findIndex(ps => ps.id === srcId4);
                    const newPs = {
                        id: srcId4,
                        sourceType: "ic-l293d",
                        sourceId: c.id,
                        name: `L293D Output 4 (${vMotor.toFixed(1)}V)`,
                        posNode: outNode4,
                        gndNode,
                        voltage: vMotor
                    };
                    if (existingIdx >= 0) powerSources[existingIdx] = newPs;
                    else powerSources.push(newPs);
                } else {
                    const psIdx = powerSources.findIndex(ps => ps.id === srcId4);
                    if (psIdx >= 0) powerSources.splice(psIdx, 1);
                    const pnIdx = posNodes.findIndex(pn => dsu.find(pn) === outNode4);
                    if (pnIdx >= 0) posNodes.splice(pnIdx, 1);
                    if (en34) {
                        dsu.union(outNode4, gndNode);
                    }
                }

                icStates[c.id] = {
                    isPowered: true,
                    voltage: logicPower.voltage,
                    vMotor,
                    currentMa: 15,
                    outputs: gateOutputs
                };
                return;
            }

            // 8-Pin DIP Analog / Timer ICs (NE555 & LM358)
            if (icType === "ic-555" || icType === "ic-lm358") {
                const rotRad = ((c.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                const toWorldNode = (lx, ly) => getElectricalNode(Math.round(c.x + lx * cos - ly * sin), Math.round(c.y + lx * sin + ly * cos));
                const pinNodes8 = {
                    1: toWorldNode(8, 22), 2: toWorldNode(8, 40), 3: toWorldNode(8, 58), 4: toWorldNode(8, 76),
                    8: toWorldNode(76, 22), 7: toWorldNode(76, 40), 6: toWorldNode(76, 58), 5: toWorldNode(76, 76)
                };
                const vcc8 = dsu.find(pinNodes8[8]);
                const gnd8 = dsu.find(icType === "ic-555" ? pinNodes8[1] : pinNodes8[4]);
                const pwr = vcc8 !== gnd8 ? findActivePowerSourceForLoad(vcc8, gnd8) : null;
                if (!pwr || pwr.polarity !== "forward" || pwr.voltage < 3.0) {
                    icStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0, outputs: {} };
                    return;
                }
                const outputs = {};
                if (icType === "ic-555") {
                    const outNode = dsu.find(pinNodes8[3]);
                    const rstNode = dsu.find(pinNodes8[4]);
                    const rstLow = rstNode === dsu.find(gnd8) || gndNodes.some(gn => dsu.find(gn) === rstNode);
                    const freqHz = Math.max(0.5, Number(c.frequencyHz ?? 2));
                    const phaseHigh = !isSimulating || Math.floor((Date.now() / 1000) * freqHz * 2) % 2 === 0;
                    if (!rstLow && phaseHigh) {
                        outputs[3] = 1;
                        powerSources.push({ id: `ic555_out_${c.id}`, sourceType: "ic-output", sourceId: c.id, name: `${c.name || "NE555"} OUT`, posNode: outNode, gndNode: dsu.find(gnd8), voltage: Math.max(3.3, pwr.voltage - 1.2) });
                        posNodes.push(outNode);
                    } else {
                        outputs[3] = 0;
                    }
                } else {
                    const in1P = dsu.find(pinNodes8[3]);
                    const in1N = dsu.find(pinNodes8[2]);
                    const cmp1 = posNodes.some(pn => dsu.find(pn) === in1P) && !posNodes.some(pn => dsu.find(pn) === in1N);
                    outputs[1] = cmp1 ? 1 : 0;
                    if (cmp1) {
                        const out1 = dsu.find(pinNodes8[1]);
                        powerSources.push({ id: `lm358_o1_${c.id}`, sourceType: "ic-output", sourceId: c.id, name: `${c.name || "LM358"} OUT1`, posNode: out1, gndNode: dsu.find(gnd8), voltage: Math.max(3.3, pwr.voltage - 1.5) });
                        posNodes.push(out1);
                    }
                }
                icStates[c.id] = { isPowered: true, voltage: pwr.voltage, currentMa: 6, outputs };
                return;
            }

            // DIP-14 Logic Gates Evaluation
            const vccNode = dsu.find(pNodes[14]);
            const gndNode = dsu.find(pNodes[7]);

            if (vccNode === gndNode) {
                icStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0, outputs: {} };
                return;
            }

            const powerConn = findActivePowerSourceForLoad(vccNode, gndNode);
            if (!powerConn || powerConn.polarity !== "forward" || powerConn.voltage < 2.0) {
                icStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0, outputs: {} };
                return;
            }

            const vSupply = powerConn.voltage;
            const vccRoot = dsu.find(vccNode);
            const gndRoot = dsu.find(gndNode);

            let gates;
            if (icCode.includes("74HC08") || icType.includes("74hc08")) {
                // Quad 2-Input AND Gate
                gates = [
                    { in: [1, 2], out: 3, fn: ([a, b]) => a && b },
                    { in: [4, 5], out: 6, fn: ([a, b]) => a && b },
                    { in: [9, 10], out: 8, fn: ([a, b]) => a && b },
                    { in: [12, 13], out: 11, fn: ([a, b]) => a && b }
                ];
            } else if (icCode.includes("74HC00") || icType.includes("74hc00") || icCode.includes("74HC132") || icType.includes("74hc132")) {
                // Quad 2-Input NAND Gate & Quad NAND Schmitt Trigger
                gates = [
                    { in: [1, 2], out: 3, fn: ([a, b]) => !(a && b) },
                    { in: [4, 5], out: 6, fn: ([a, b]) => !(a && b) },
                    { in: [9, 10], out: 8, fn: ([a, b]) => !(a && b) },
                    { in: [12, 13], out: 11, fn: ([a, b]) => !(a && b) }
                ];
            } else if (icCode.includes("74HC32") || icType.includes("74hc32")) {
                // Quad 2-Input OR Gate
                gates = [
                    { in: [1, 2], out: 3, fn: ([a, b]) => a || b },
                    { in: [4, 5], out: 6, fn: ([a, b]) => a || b },
                    { in: [9, 10], out: 8, fn: ([a, b]) => a || b },
                    { in: [12, 13], out: 11, fn: ([a, b]) => a || b }
                ];
            } else if (icCode.includes("74HC86") || icType.includes("74hc86")) {
                // Quad 2-Input XOR Gate
                gates = [
                    { in: [1, 2], out: 3, fn: ([a, b]) => Boolean(a) !== Boolean(b) },
                    { in: [4, 5], out: 6, fn: ([a, b]) => Boolean(a) !== Boolean(b) },
                    { in: [9, 10], out: 8, fn: ([a, b]) => Boolean(a) !== Boolean(b) },
                    { in: [12, 13], out: 11, fn: ([a, b]) => Boolean(a) !== Boolean(b) }
                ];
            } else if (icCode.includes("74HC02") || icType.includes("74hc02")) {
                // Quad 2-Input NOR Gate (outputs on 1, 4, 10, 13)
                gates = [
                    { in: [2, 3], out: 1, fn: ([a, b]) => !(a || b) },
                    { in: [5, 6], out: 4, fn: ([a, b]) => !(a || b) },
                    { in: [8, 9], out: 10, fn: ([a, b]) => !(a || b) },
                    { in: [11, 12], out: 13, fn: ([a, b]) => !(a || b) }
                ];
            } else if (icCode.includes("74HC04") || icType.includes("74hc04")) {
                // Hex Inverter (NOT Gate)
                gates = [
                    { in: [1], out: 2, fn: ([a]) => !a },
                    { in: [3], out: 4, fn: ([a]) => !a },
                    { in: [5], out: 6, fn: ([a]) => !a },
                    { in: [9], out: 8, fn: ([a]) => !a },
                    { in: [11], out: 10, fn: ([a]) => !a },
                    { in: [13], out: 12, fn: ([a]) => !a }
                ];
            } else if (icCode.includes("555") || icType.includes("555")) {
                // 555 Precision Timer: Pin 3 OUT generates HIGH logic when powered
                gates = [
                    { in: [], out: 3, fn: () => true }
                ];
            } else {
                // Generic / default: assume Quad NAND (74HC00/132)
                gates = [
                    { in: [1, 2], out: 3, fn: ([a, b]) => !(a && b) },
                    { in: [4, 5], out: 6, fn: ([a, b]) => !(a && b) },
                    { in: [9, 10], out: 8, fn: ([a, b]) => !(a && b) },
                    { in: [12, 13], out: 11, fn: ([a, b]) => !(a && b) }
                ];
            }

            const gateOutputs = {};
            const gateInputs = {};
            gates.forEach(g => {
                const inValues = (g.in || []).map(pinIn => {
                    const inNode = dsu.find(pNodes[pinIn]);
                    if (inNode === gndRoot || gndNodes.some(gn => dsu.find(gn) === inNode)) {
                        gateInputs[pinIn] = 0;
                        return false;
                    }
                    if (inNode === vccRoot || posNodes.some(pn => dsu.find(pn) === inNode)) {
                        gateInputs[pinIn] = 1;
                        return true;
                    }
                    const pSrc = findActivePowerSourceForLoad(inNode, gndRoot);
                    if (pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 2.0) {
                        gateInputs[pinIn] = 1;
                        return true;
                    }
                    gateInputs[pinIn] = 0;
                    return false;
                });

                const outLogic = Boolean(g.fn(inValues));
                gateOutputs[g.out] = outLogic ? 1 : 0;

                const outNode = dsu.find(pNodes[g.out]);
                const srcId = `ic_gate_${c.id}_pin${g.out}`;
                if (outLogic) {
                    if (!posNodes.some(pn => dsu.find(pn) === outNode)) {
                        posNodes.push(outNode);
                    }
                    const existingIdx = powerSources.findIndex(ps => ps.id === srcId);
                    const newPs = {
                        id: srcId,
                        sourceType: c.type,
                        sourceId: c.id,
                        name: `${icCode} Output Pin ${g.out} (${vSupply.toFixed(1)}V)`,
                        posNode: outNode,
                        gndNode: gndRoot,
                        voltage: vSupply
                    };
                    if (existingIdx >= 0) powerSources[existingIdx] = newPs;
                    else powerSources.push(newPs);
                } else {
                    const psIdx = powerSources.findIndex(ps => ps.id === srcId);
                    if (psIdx >= 0) powerSources.splice(psIdx, 1);
                    const pnIdx = posNodes.findIndex(pn => dsu.find(pn) === outNode);
                    if (pnIdx >= 0) posNodes.splice(pnIdx, 1);
                    gndNodes.push(outNode);
                }
            });

            icStates[c.id] = {
                isPowered: true,
                voltage: vSupply,
                currentMa: 5,
                powerSourceId: powerConn.powerSource.id,
                outputs: gateOutputs,
                inputs: gateInputs
            };
        });
    }

    // 3b. Solve Motor Driver Modules (L298N Dual H-Bridge & L293D Motor Shield)
    const motorDriverModules = components.filter(c => c.type === "module-l298n" || c.type === "shield-l293d");
    motorDriverModules.forEach(c => {
        const rotRad = ((c.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);

        if (c.type === "module-l298n") {
            const getPt = (lx, ly) => ({
                x: Math.round(c.x + lx * cos - ly * sin),
                y: Math.round(c.y + lx * sin + ly * cos)
            });

            const pOut1 = getPt(136, 10);
            const pOut2 = getPt(166, 10);
            const pOut3 = getPt(136, 160);
            const pOut4 = getPt(166, 160);
            const p12v = getPt(10, 50);
            const pGnd = getPt(10, 82);
            const p5v = getPt(10, 114);
            const pEna = getPt(16, 158);
            const pIn1 = getPt(30, 158);
            const pIn2 = getPt(44, 158);
            const pIn3 = getPt(58, 158);
            const pIn4 = getPt(72, 158);
            const pEnb = getPt(86, 158);

            const nodeOut1 = getElectricalNode(pOut1.x, pOut1.y);
            const nodeOut2 = getElectricalNode(pOut2.x, pOut2.y);
            const nodeOut3 = getElectricalNode(pOut3.x, pOut3.y);
            const nodeOut4 = getElectricalNode(pOut4.x, pOut4.y);
            const node12v = getElectricalNode(p12v.x, p12v.y);
            const nodeGnd = getElectricalNode(pGnd.x, pGnd.y);
            const node5v = getElectricalNode(p5v.x, p5v.y);
            const nodeEna = getElectricalNode(pEna.x, pEna.y);
            const nodeIn1 = getElectricalNode(pIn1.x, pIn1.y);
            const nodeIn2 = getElectricalNode(pIn2.x, pIn2.y);
            const nodeIn3 = getElectricalNode(pIn3.x, pIn3.y);
            const nodeIn4 = getElectricalNode(pIn4.x, pIn4.y);
            const nodeEnb = getElectricalNode(pEnb.x, pEnb.y);

            const allTerminals = [
                { pt: pOut1, node: nodeOut1 },
                { pt: pOut2, node: nodeOut2 },
                { pt: pOut3, node: nodeOut3 },
                { pt: pOut4, node: nodeOut4 },
                { pt: p12v, node: node12v },
                { pt: pGnd, node: nodeGnd },
                { pt: p5v, node: node5v },
                { pt: pEna, node: nodeEna },
                { pt: pIn1, node: nodeIn1 },
                { pt: pIn2, node: nodeIn2 },
                { pt: pIn3, node: nodeIn3 },
                { pt: pIn4, node: nodeIn4 },
                { pt: pEnb, node: nodeEnb }
            ];

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    let best = null;
                    let minD = 12;
                    allTerminals.forEach(t => {
                        const d = Math.hypot(p.x - t.pt.x, p.y - t.pt.y);
                        if (d <= minD) {
                            minD = d;
                            best = t;
                        }
                    });
                    if (best) {
                        dsu.union(getElectricalNode(p.x, p.y), best.node);
                    }
                });
            });

            const rGnd = dsu.find(nodeGnd);
            const r12v = dsu.find(node12v);
            const r5v = dsu.find(node5v);

            let vMotor = 0;
            let isPowered = false;
            let powerSource = null;

            if (r12v !== rGnd) {
                const pwr = findActivePowerSourceForLoad(r12v, rGnd);
                if (pwr && pwr.polarity === "forward" && pwr.voltage >= 4.0) {
                    vMotor = pwr.voltage;
                    isPowered = true;
                    powerSource = pwr.powerSource;
                }
            }
            if (!isPowered && r5v !== rGnd) {
                const pwr5 = findActivePowerSourceForLoad(r5v, rGnd);
                if (pwr5 && pwr5.polarity === "forward" && pwr5.voltage >= 4.0) {
                    vMotor = pwr5.voltage;
                    isPowered = true;
                    powerSource = pwr5.powerSource;
                }
            }

            if (!isPowered) {
                icStates[c.id] = { isPowered: false, vMotor: 0, outA: 0, outB: 0, directionA: "stop", directionB: "stop" };
                return;
            }

            const jumper5v = c.jumper5v !== false;
            if (jumper5v && vMotor >= 5.0) {
                const src5vId = `l298n_${c.id}_reg5v`;
                const existingIdx = powerSources.findIndex(ps => ps.id === src5vId);
                const regPs = {
                    id: src5vId,
                    sourceType: "module-l298n",
                    sourceId: c.id,
                    name: "L298N 5V Regulator Output",
                    posNode: r5v,
                    gndNode: rGnd,
                    voltage: 5.0
                };
                if (existingIdx >= 0) powerSources[existingIdx] = regPs;
                else powerSources.push(regPs);
                if (!posNodes.some(pn => dsu.find(pn) === r5v)) posNodes.push(r5v);
            }

            const isPinHigh = (node) => {
                const r = dsu.find(node);
                if (r === r12v || r === r5v) return true;
                if (r === rGnd) return false;
                if (posNodes.some(pn => dsu.find(pn) === r)) return true;
                const pSrc = findActivePowerSourceForLoad(r, rGnd);
                return Boolean(pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 2.0);
            };

            const vEff = Math.max(3.0, vMotor - 1.4);

            const jumperEna = c.jumperEna !== false;
            const enA = jumperEna || isPinHigh(nodeEna) || (dsu.find(nodeEna) === nodeEna && jumperEna);
            const in1 = isPinHigh(nodeIn1);
            const in2 = isPinHigh(nodeIn2);

            const rOut1 = dsu.find(nodeOut1);
            const rOut2 = dsu.find(nodeOut2);
            const srcAId = `l298n_${c.id}_outA`;
            const psAIdx = powerSources.findIndex(ps => ps.id === srcAId);

            let dirA = "stop";
            if (enA && in1 && !in2) {
                dirA = "fwd";
                const newPs = {
                    id: srcAId,
                    sourceType: "module-l298n",
                    sourceId: c.id,
                    name: `L298N Motor A (${vEff.toFixed(1)}V)`,
                    posNode: rOut1,
                    gndNode: rOut2,
                    voltage: vEff
                };
                if (psAIdx >= 0) powerSources[psAIdx] = newPs;
                else powerSources.push(newPs);
                dsu.union(rOut2, rGnd);
            } else if (enA && !in1 && in2) {
                dirA = "rev";
                const newPs = {
                    id: srcAId,
                    sourceType: "module-l298n",
                    sourceId: c.id,
                    name: `L298N Motor A (${vEff.toFixed(1)}V)`,
                    posNode: rOut2,
                    gndNode: rOut1,
                    voltage: vEff
                };
                if (psAIdx >= 0) powerSources[psAIdx] = newPs;
                else powerSources.push(newPs);
                dsu.union(rOut1, rGnd);
            } else {
                if (psAIdx >= 0) powerSources.splice(psAIdx, 1);
                if (enA && in1 && in2) {
                    dsu.union(rOut1, rGnd);
                    dsu.union(rOut2, rGnd);
                    dirA = "brake";
                }
            }

            const jumperEnb = c.jumperEnb !== false;
            const enB = jumperEnb || isPinHigh(nodeEnb) || (dsu.find(nodeEnb) === nodeEnb && jumperEnb);
            const in3 = isPinHigh(nodeIn3);
            const in4 = isPinHigh(nodeIn4);

            const rOut3 = dsu.find(nodeOut3);
            const rOut4 = dsu.find(nodeOut4);
            const srcBId = `l298n_${c.id}_outB`;
            const psBIdx = powerSources.findIndex(ps => ps.id === srcBId);

            let dirB = "stop";
            if (enB && in3 && !in4) {
                dirB = "fwd";
                const newPs = {
                    id: srcBId,
                    sourceType: "module-l298n",
                    sourceId: c.id,
                    name: `L298N Motor B (${vEff.toFixed(1)}V)`,
                    posNode: rOut3,
                    gndNode: rOut4,
                    voltage: vEff
                };
                if (psBIdx >= 0) powerSources[psBIdx] = newPs;
                else powerSources.push(newPs);
                dsu.union(rOut4, rGnd);
            } else if (enB && !in3 && in4) {
                dirB = "rev";
                const newPs = {
                    id: srcBId,
                    sourceType: "module-l298n",
                    sourceId: c.id,
                    name: `L298N Motor B (${vEff.toFixed(1)}V)`,
                    posNode: rOut4,
                    gndNode: rOut3,
                    voltage: vEff
                };
                if (psBIdx >= 0) powerSources[psBIdx] = newPs;
                else powerSources.push(newPs);
                dsu.union(rOut3, rGnd);
            } else {
                if (psBIdx >= 0) powerSources.splice(psBIdx, 1);
                if (enB && in3 && in4) {
                    dsu.union(rOut3, rGnd);
                    dsu.union(rOut4, rGnd);
                    dirB = "brake";
                }
            }

            icStates[c.id] = {
                isPowered: true,
                vMotor,
                vEff,
                directionA: dirA,
                directionB: dirB,
                enA,
                enB,
                in1,
                in2,
                in3,
                in4,
                jumper5v
            };
        } else if (c.type === "shield-l293d") {
            const getPt = (lx, ly) => ({
                x: Math.round(c.x + lx * cos - ly * sin),
                y: Math.round(c.y + lx * sin + ly * cos)
            });

            const pM1A = getPt(212, 48);
            const pM1B = getPt(212, 68);
            const pGnd12 = getPt(212, 88);
            const pM2A = getPt(212, 108);
            const pM2B = getPt(212, 128);

            const pM3A = getPt(8, 48);
            const pM3B = getPt(8, 68);
            const pGnd34 = getPt(8, 88);
            const pM4A = getPt(8, 108);
            const pM4B = getPt(8, 128);

            const pExtPwr = getPt(36, 8);
            const pExtGnd = getPt(56, 8);

            const pD3 = getPt(96, 156);
            const pD5 = getPt(110, 156);
            const pD6 = getPt(124, 156);
            const pD11 = getPt(138, 156);
            const p5v = getPt(48, 156);
            const pGnd = getPt(64, 156);

            const nodeM1A = getElectricalNode(pM1A.x, pM1A.y);
            const nodeM1B = getElectricalNode(pM1B.x, pM1B.y);
            const nodeM2A = getElectricalNode(pM2A.x, pM2A.y);
            const nodeM2B = getElectricalNode(pM2B.x, pM2B.y);
            const nodeM3A = getElectricalNode(pM3A.x, pM3A.y);
            const nodeM3B = getElectricalNode(pM3B.x, pM3B.y);
            const nodeM4A = getElectricalNode(pM4A.x, pM4A.y);
            const nodeM4B = getElectricalNode(pM4B.x, pM4B.y);

            const nodeExtPwr = getElectricalNode(pExtPwr.x, pExtPwr.y);
            const nodeExtGnd = getElectricalNode(pExtGnd.x, pExtGnd.y);

            const nodeD3 = getElectricalNode(pD3.x, pD3.y);
            const nodeD5 = getElectricalNode(pD5.x, pD5.y);
            const nodeD6 = getElectricalNode(pD6.x, pD6.y);
            const nodeD11 = getElectricalNode(pD11.x, pD11.y);
            const node5v = getElectricalNode(p5v.x, p5v.y);
            const nodeGnd = getElectricalNode(pGnd.x, pGnd.y);

            const allTerms = [
                { pt: pM1A, node: nodeM1A }, { pt: pM1B, node: nodeM1B },
                { pt: pM2A, node: nodeM2A }, { pt: pM2B, node: nodeM2B },
                { pt: pM3A, node: nodeM3A }, { pt: pM3B, node: nodeM3B },
                { pt: pM4A, node: nodeM4A }, { pt: pM4B, node: nodeM4B },
                { pt: pExtPwr, node: nodeExtPwr }, { pt: pExtGnd, node: nodeExtGnd },
                { pt: pD3, node: nodeD3 }, { pt: pD5, node: nodeD5 },
                { pt: pD6, node: nodeD6 }, { pt: pD11, node: nodeD11 },
                { pt: p5v, node: node5v }, { pt: pGnd, node: nodeGnd },
                // Aliases for alternate layouts
                { pt: getPt(208, 40), node: nodeM1A },
                { pt: getPt(208, 56), node: nodeM1B },
                { pt: getPt(0, 40), node: nodeM3A },
                { pt: getPt(0, 56), node: nodeM3B },
                { pt: getPt(32, 12), node: nodeExtPwr },
                { pt: getPt(48, 12), node: nodeExtGnd }
            ];

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    let best = null;
                    let minD = 20;
                    allTerms.forEach(t => {
                        const d = Math.hypot(p.x - t.pt.x, p.y - t.pt.y);
                        if (d <= minD) { minD = d; best = t; }
                    });
                    if (best) dsu.union(getElectricalNode(p.x, p.y), best.node);
                });
            });

            dsu.union(nodeExtGnd, nodeGnd);
            dsu.union(getElectricalNode(pGnd12.x, pGnd12.y), nodeGnd);
            dsu.union(getElectricalNode(pGnd34.x, pGnd34.y), nodeGnd);

            const rGnd = dsu.find(nodeGnd);
            const rExtPwr = dsu.find(nodeExtPwr);
            const r5v = dsu.find(node5v);

            let vMotor = 0;
            let isPowered = false;
            if (rExtPwr !== rGnd) {
                const pwr = findActivePowerSourceForLoad(rExtPwr, rGnd);
                if (pwr && pwr.polarity === "forward" && pwr.voltage >= 4.0) {
                    vMotor = pwr.voltage;
                    isPowered = true;
                }
            }
            if (!isPowered && r5v !== rGnd) {
                const pwr5 = findActivePowerSourceForLoad(r5v, rGnd);
                if (pwr5 && pwr5.polarity === "forward" && pwr5.voltage >= 4.0) {
                    vMotor = pwr5.voltage;
                    isPowered = true;
                }
            }

            if (!isPowered) {
                icStates[c.id] = { isPowered: false, vMotor: 0 };
                return;
            }

            const isPinHigh = (node) => {
                const r = dsu.find(node);
                if (r === rExtPwr || r === r5v) return true;
                if (r === rGnd) return false;
                if (posNodes.some(pn => dsu.find(pn) === r)) return true;
                const pSrc = findActivePowerSourceForLoad(r, rGnd);
                return Boolean(pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 2.0);
            };

            const vEff = Math.max(3.0, vMotor - 1.2);

            const d11High = isPinHigh(nodeD11);
            const srcM1 = `shield_${c.id}_m1`;
            const rM1A = dsu.find(nodeM1A);
            const rM1B = dsu.find(nodeM1B);
            if (d11High) {
                powerSources.push({ id: srcM1, sourceType: "shield-l293d", sourceId: c.id, name: `L293D M1 (${vEff.toFixed(1)}V)`, posNode: rM1A, gndNode: rM1B, voltage: vEff });
                dsu.union(rM1B, rGnd);
            }

            const d3High = isPinHigh(nodeD3);
            const srcM2 = `shield_${c.id}_m2`;
            const rM2A = dsu.find(nodeM2A);
            const rM2B = dsu.find(nodeM2B);
            if (d3High) {
                powerSources.push({ id: srcM2, sourceType: "shield-l293d", sourceId: c.id, name: `L293D M2 (${vEff.toFixed(1)}V)`, posNode: rM2A, gndNode: rM2B, voltage: vEff });
                dsu.union(rM2B, rGnd);
            }

            const d6High = isPinHigh(nodeD6);
            const srcM3 = `shield_${c.id}_m3`;
            const rM3A = dsu.find(nodeM3A);
            const rM3B = dsu.find(nodeM3B);
            if (d6High) {
                powerSources.push({ id: srcM3, sourceType: "shield-l293d", sourceId: c.id, name: `L293D M3 (${vEff.toFixed(1)}V)`, posNode: rM3A, gndNode: rM3B, voltage: vEff });
                dsu.union(rM3B, rGnd);
            }

            const d5High = isPinHigh(nodeD5);
            const srcM4 = `shield_${c.id}_m4`;
            const rM4A = dsu.find(nodeM4A);
            const rM4B = dsu.find(nodeM4B);
            if (d5High) {
                powerSources.push({ id: srcM4, sourceType: "shield-l293d", sourceId: c.id, name: `L293D M4 (${vEff.toFixed(1)}V)`, posNode: rM4A, gndNode: rM4B, voltage: vEff });
                dsu.union(rM4B, rGnd);
            }

            icStates[c.id] = {
                isPowered: true,
                vMotor,
                vEff,
                m1: d11High,
                m2: d3High,
                m3: d6High,
                m4: d5High
            };
        }
    });

    // 4. Solve LEDs
    const leds = [];
    const ledStates = {};

    simLogs.push({ time: "0.01s", type: "info", text: "Simulation running: Real-time SPICE engine active." });

    components.forEach((c) => {
        if (c.type === "led") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const dx = Math.round(Math.cos(rotRad) * 16);
            const dy = Math.round(Math.sin(rotRad) * 16);

            let anodeNode = getElectricalNode(c.x, c.y);
            let cathodeNode = getElectricalNode(c.x + dx, c.y + dy);

            // Connect nearby wire endpoints (up to 12px snap directly on terminal leads, strictly < 16px to avoid bridging adjacent pins)
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dAnode = Math.hypot(p.x - c.x, p.y - c.y);
                    const dCathode = Math.hypot(p.x - (c.x + dx), p.y - (c.y + dy));
                    if (dAnode <= 12 && dAnode < dCathode) {
                        dsu.union(getElectricalNode(p.x, p.y), anodeNode);
                    } else if (dCathode <= 12 && dCathode < dAnode) {
                        dsu.union(getElectricalNode(p.x, p.y), cathodeNode);
                    }
                });
            });

            anodeNode = dsu.find(anodeNode);
            cathodeNode = dsu.find(cathodeNode);
            leds.push({ id: c.id, nodeAnode: anodeNode, nodeCathode: cathodeNode });

            // A. Check if both terminals are shorted together (same node)
            if (anodeNode === cathodeNode) {
                ledStates[c.id] = {
                    isOn: false,
                    isDim: false,
                    isOverloaded: false,
                    voltage: 0,
                    currentMa: 0,
                    brightness: 0,
                    status: "shorted_pins"
                };
                return;
            }

            const powerConn = findActivePowerSourceForLoad(anodeNode, cathodeNode);
            if (!powerConn) {
                ledStates[c.id] = {
                    isOn: false,
                    isDim: false,
                    isOverloaded: false,
                    voltage: 0,
                    currentMa: 0,
                    brightness: 0,
                    status: "unpowered"
                };
                return;
            }

            if (powerConn.polarity === "forward") {
                const vSupply = powerConn.voltage;
                const ledColor = (c.color || "red").toLowerCase();
                const vForward = (ledColor.includes("blue") || ledColor.includes("white")) ? 2.9 :
                                 (ledColor.includes("green")) ? 2.1 :
                                 (ledColor.includes("yellow") || ledColor.includes("orange")) ? 2.0 : 1.8;

                const totalSeriesR = powerConn.seriesR;
                const rInternal = 2.0;
                const rTotal = totalSeriesR + rInternal;

                if (vSupply < 1.4) {
                    ledStates[c.id] = {
                        isOn: false,
                        isDim: false,
                        isOverloaded: false,
                        voltage: vSupply,
                        currentMa: 0,
                        brightness: 0,
                        status: "low_voltage",
                        powerSourceId: powerConn.powerSource.id
                    };
                } else if (totalSeriesR < 25 && vSupply >= 2.8) {
                    const currentAmps = (vSupply - vForward) / rTotal;
                    const currentMa = currentAmps * 1000;
                    ledStates[c.id] = {
                        isOn: false,
                        isDim: false,
                        isOverloaded: true,
                        voltage: vSupply,
                        currentMa: Math.round(currentMa),
                        brightness: 0,
                        status: "burned",
                        powerSourceId: powerConn.powerSource.id
                    };
                    simLogs.push({
                        time: "0.02s",
                        type: "warn",
                        text: `💥 [OVERLOAD BURNOUT] LED destroyed: ${vSupply.toFixed(1)}V applied directly without current-limiting resistor! Current reached ${Math.round(currentMa)}mA.`
                    });
                } else {
                    let currentMa;
                    let isDim = false;
                    let isOverloaded = false;
                    let brightness;

                    if (vSupply <= vForward + 0.1 && totalSeriesR < 40) {
                        currentMa = (vSupply >= 1.5) ? Math.max(0.8, (vSupply - 1.3) * 6.0) : 0.4;
                        isDim = true;
                        brightness = Math.min(0.42, 0.22 + (currentMa / 6.0) * 0.20);
                    } else {
                        const effectiveDrop = Math.min(vForward, vSupply - 0.2);
                        const currentAmps = Math.max(0, (vSupply - effectiveDrop) / rTotal);
                        currentMa = currentAmps * 1000;

                        if (currentMa > 80 && totalSeriesR < 35) {
                            ledStates[c.id] = {
                                isOn: false,
                                isDim: false,
                                isOverloaded: true,
                                voltage: vSupply,
                                currentMa: Math.round(currentMa),
                                brightness: 0,
                                status: "burned",
                                powerSourceId: powerConn.powerSource.id
                            };
                            simLogs.push({
                                time: "0.02s",
                                type: "warn",
                                text: `💥 [OVERLOAD BURNOUT] LED destroyed by excessive current (${Math.round(currentMa)}mA at ${vSupply.toFixed(1)}V)! Add a current-limiting resistor (e.g. 220Ω).`
                            });
                            return;
                        } else if (currentMa > 25) {
                            // High current with resistor (e.g. 9V with 220 ohm resistor -> ~32.4mA): bright glowing!
                            isOverloaded = false;
                            brightness = 1.0;
                        } else if (currentMa < 5.0 && currentMa >= 0.4) {
                            isDim = true;
                            brightness = Math.min(0.45, 0.20 + (currentMa / 5.0) * 0.22);
                        } else if (currentMa >= 5.0) {
                            isDim = false;
                            brightness = Math.min(1.0, 0.65 + ((currentMa - 5.0) / 20.0) * 0.35);
                        } else {
                            isDim = false;
                            brightness = 0;
                        }
                    }

                    if (brightness > 0) {
                        ledStates[c.id] = {
                            isOn: true,
                            isDim,
                            isOverloaded,
                            voltage: vSupply <= vForward ? vSupply : vForward,
                            currentMa: Math.round(currentMa * 10) / 10,
                            brightness: Math.round(brightness * 100) / 100,
                            status: isOverloaded ? "overloaded_high" : (isDim ? "dim" : "bright"),
                            powerSourceId: powerConn.powerSource.id
                        };
                    } else {
                        ledStates[c.id] = {
                            isOn: false,
                            isDim: false,
                            isOverloaded: false,
                            voltage: vSupply,
                            currentMa: Math.round(currentMa * 10) / 10,
                            brightness: 0,
                            status: "insufficient_current",
                            powerSourceId: powerConn.powerSource.id
                        };
                    }
                }
            } else {
                // Reverse biased
                ledStates[c.id] = {
                    isOn: false,
                    isDim: false,
                    isOverloaded: false,
                    voltage: powerConn.voltage,
                    currentMa: 0,
                    brightness: 0,
                    status: "reverse_biased",
                    powerSourceId: powerConn.powerSource.id
                };
                simLogs.push({
                    time: "0.01s",
                    type: "warn",
                    text: `⚠️ [REVERSE POLARITY] LED (${c.designator || "LED"}) is reverse-biased! Battery Negative (−) is connected to Anode (+) and Positive (+) to Cathode (−). Swap the wires to light up the LED.`
                });
            }
        } else if (c.type === "light-bulb") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const p1 = { x: Math.round(c.x + 24 * cos - 112 * sin), y: Math.round(c.y + 24 * sin + 112 * cos) };
            const p2 = { x: Math.round(c.x + 56 * cos - 112 * sin), y: Math.round(c.y + 56 * sin + 112 * cos) };

            let n1 = getElectricalNode(p1.x, p1.y);
            let n2 = getElectricalNode(p2.x, p2.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const d1 = Math.hypot(p.x - p1.x, p.y - p1.y);
                    const d2 = Math.hypot(p.x - p2.x, p.y - p2.y);
                    if (d1 <= 12 && d1 < d2) dsu.union(getElectricalNode(p.x, p.y), n1);
                    else if (d2 <= 12 && d2 < d1) dsu.union(getElectricalNode(p.x, p.y), n2);
                });
            });

            n1 = dsu.find(n1);
            n2 = dsu.find(n2);
            leds.push({ id: c.id, nodeAnode: n1, nodeCathode: n2 });
            if (n1 === n2) {
                ledStates[c.id] = { isOn: false, isLit: false, isPowered: false, voltage: 0, currentMa: 0, status: "shorted_pins" };
                return;
            }
            const powerConn = findActivePowerSourceForLoad(n1, n2);
            if (powerConn && powerConn.voltage >= 1.5) {
                const vSupply = powerConn.voltage;
                const isOverloaded = vSupply > 12.0;
                const currentMa = Number(((vSupply / 48) * 1000).toFixed(1));
                ledStates[c.id] = {
                    isOn: !isOverloaded,
                    isLit: !isOverloaded,
                    isOverloaded,
                    isPowered: true,
                    voltage: vSupply,
                    currentMa,
                    brightness: isOverloaded ? 0 : Math.min(1, vSupply / 9),
                    powerSourceId: powerConn.powerSource.id,
                    status: isOverloaded ? "overloaded" : "lit"
                };
            } else {
                ledStates[c.id] = { isOn: false, isLit: false, isOverloaded: false, isPowered: false, voltage: 0, currentMa: 0, status: "unpowered" };
            }
        } else if (c.type === "led-rgb") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const pt = (lx, ly) => ({ x: Math.round(c.x + lx * cos - ly * sin), y: Math.round(c.y + lx * sin + ly * cos) });
            const pR = pt(0, 48), pGnd = pt(16, 48), pG = pt(32, 48), pB = pt(48, 48);
            let nR = getElectricalNode(pR.x, pR.y);
            let nGnd = getElectricalNode(pGnd.x, pGnd.y);
            let nG = getElectricalNode(pG.x, pG.y);
            let nB = getElectricalNode(pB.x, pB.y);
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    if (Math.hypot(p.x - pR.x, p.y - pR.y) <= 10) dsu.union(getElectricalNode(p.x, p.y), nR);
                    else if (Math.hypot(p.x - pGnd.x, p.y - pGnd.y) <= 10) dsu.union(getElectricalNode(p.x, p.y), nGnd);
                    else if (Math.hypot(p.x - pG.x, p.y - pG.y) <= 10) dsu.union(getElectricalNode(p.x, p.y), nG);
                    else if (Math.hypot(p.x - pB.x, p.y - pB.y) <= 10) dsu.union(getElectricalNode(p.x, p.y), nB);
                });
            });
            nR = dsu.find(nR); nGnd = dsu.find(nGnd); nG = dsu.find(nG); nB = dsu.find(nB);
            const cR = nR !== nGnd ? findActivePowerSourceForLoad(nR, nGnd) : null;
            const cG = nG !== nGnd ? findActivePowerSourceForLoad(nG, nGnd) : null;
            const cB = nB !== nGnd ? findActivePowerSourceForLoad(nB, nGnd) : null;
            const rOn = Boolean(cR && cR.polarity === "forward" && cR.voltage >= 1.6);
            const gOn = Boolean(cG && cG.polarity === "forward" && cG.voltage >= 2.0);
            const bOn = Boolean(cB && cB.polarity === "forward" && cB.voltage >= 2.0);
            const chLevel = (conn, vf) => {
                if (!conn || conn.polarity !== "forward" || conn.voltage < vf) return 0;
                const norm = (conn.voltage - vf) / (5.0 - vf);
                return Math.max(0.15, Math.min(1, norm));
            };
            const rLvl = chLevel(cR, 1.6);
            const gLvl = chLevel(cG, 2.0);
            const bLvl = chLevel(cB, 2.0);
            const maxV = Math.max(rOn ? cR.voltage : 0, gOn ? cG.voltage : 0, bOn ? cB.voltage : 0);
            const isOverloaded = (rOn && cR.voltage > 3.6 && !cR.seriesResistance) ||
                (gOn && cG.voltage > 3.8 && !cG.seriesResistance) ||
                (bOn && cB.voltage > 3.8 && !cB.seriesResistance) ||
                maxV > 5.5;
            if (rOn || gOn || bOn) {
                const rgbColor = `rgb(${Math.round(rLvl * 255)}, ${Math.round(gLvl * 255)}, ${Math.round(bLvl * 255)})`;
                const intensity = Math.max(rLvl, gLvl, bLvl);
                ledStates[c.id] = {
                    isOn: !isOverloaded,
                    isLit: !isOverloaded,
                    isOverloaded,
                    rgbColor,
                    color: rgbColor,
                    intensity,
                    voltage: maxV,
                    currentMa: Number(((rLvl * 18) + (gLvl * 18) + (bLvl * 18)).toFixed(1)),
                    powerSourceId: (cR || cG || cB)?.powerSource?.id,
                    status: isOverloaded ? "overloaded" : "lit"
                };
            } else {
                ledStates[c.id] = { isOn: false, isLit: false, isOverloaded: false, intensity: 0, voltage: 0, currentMa: 0 };
            }
        }
    });

    // 4b. Solve Piezo Buzzers
    const buzzers = [];
    const buzzerStates = {};
    components.forEach((c) => {
        if (c.type === "buzzer") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);

            // Positive Pin (0, 32), Negative Pin (16, 32)
            const pPos = { x: Math.round(c.x - 32 * sin), y: Math.round(c.y + 32 * cos) };
            const pNeg = { x: Math.round(c.x + 16 * cos - 32 * sin), y: Math.round(c.y + 16 * sin + 32 * cos) };

            let posNode = getElectricalNode(pPos.x, pPos.y);
            let negNode = getElectricalNode(pNeg.x, pNeg.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dPos = Math.hypot(p.x - pPos.x, p.y - pPos.y);
                    const dNeg = Math.hypot(p.x - pNeg.x, p.y - pNeg.y);
                    if (dPos <= 12 && dPos < dNeg) dsu.union(getElectricalNode(p.x, p.y), posNode);
                    else if (dNeg <= 12 && dNeg < dPos) dsu.union(getElectricalNode(p.x, p.y), negNode);
                });
            });

            posNode = dsu.find(posNode);
            negNode = dsu.find(negNode);
            buzzers.push({ id: c.id, nodePos: posNode, nodeNeg: negNode });

            if (posNode === negNode) {
                buzzerStates[c.id] = { isBeeping: false, voltage: 0, currentMa: 0 };
                return;
            }

            const powerConn = findActivePowerSourceForLoad(posNode, negNode);

            if (powerConn && powerConn.polarity === "forward") {
                const vSupply = powerConn.voltage;
                if (vSupply >= 2.5) {
                    const currentMa = Math.round((vSupply / (120 + powerConn.seriesR)) * 1000);
                    buzzerStates[c.id] = {
                        isBeeping: true,
                        voltage: vSupply,
                        currentMa,
                        powerSourceId: powerConn.powerSource.id
                    };
                    simLogs.push({
                        time: "0.02s",
                        type: "info",
                        text: `🔊 [BUZZER ACTIVE] Piezo buzzer sounding at 880Hz (${vSupply.toFixed(1)}V, ${currentMa}mA).`
                    });
                } else {
                    buzzerStates[c.id] = { isBeeping: false, voltage: vSupply, currentMa: 0 };
                }
            } else {
                buzzerStates[c.id] = { isBeeping: false, voltage: 0, currentMa: 0 };
            }
        }
    });

    // 4c. Solve DC Motors (130 DC Motor & TT BO Geared Motor)
    const motorStates = {};
    components.forEach((c) => {
        if (c.type === "motor-vibration") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const pPos = { x: Math.round(c.x + 16 * cos - 96 * sin), y: Math.round(c.y + 16 * sin + 96 * cos) };
            const pNeg = { x: Math.round(c.x + 32 * cos - 96 * sin), y: Math.round(c.y + 32 * sin + 96 * cos) };
            let nPos = getElectricalNode(pPos.x, pPos.y);
            let nNeg = getElectricalNode(pNeg.x, pNeg.y);
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const d1 = Math.hypot(p.x - pPos.x, p.y - pPos.y);
                    const d2 = Math.hypot(p.x - pNeg.x, p.y - pNeg.y);
                    if (d1 <= 10 && d1 < d2) dsu.union(getElectricalNode(p.x, p.y), nPos);
                    else if (d2 <= 10 && d2 < d1) dsu.union(getElectricalNode(p.x, p.y), nNeg);
                });
            });
            nPos = dsu.find(nPos);
            nNeg = dsu.find(nNeg);
            const powerConn = nPos !== nNeg ? findActivePowerSourceForLoad(nPos, nNeg) : null;
            if (powerConn && powerConn.voltage >= 1.5) {
                motorStates[c.id] = {
                    isSpinning: true,
                    isPowered: true,
                    voltage: powerConn.voltage,
                    currentMa: 75,
                    powerSourceId: powerConn.powerSource.id
                };
            } else {
                motorStates[c.id] = { isSpinning: false, isPowered: false, voltage: 0, currentMa: 0 };
            }
        }

        if (c.type === "motor-dc" || c.type === "motor-geared" || c.type === "motor-bo") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);

            // Terminal 1 (Pos, Red lead): local (0, 0) -> world (c.x, c.y)
            // Terminal 2 (Neg, Black lead): local (48, 0) -> world (c.x + 48*cos, c.y + 48*sin)
            const pPos = { x: c.x, y: c.y };
            const pNeg = { x: Math.round(c.x + 48 * cos), y: Math.round(c.y + 48 * sin) };

            let posNode = getElectricalNode(pPos.x, pPos.y);
            let negNode = getElectricalNode(pNeg.x, pNeg.y);

            // Connect nearby wire endpoints (up to 20px snap directly on solder eyelets)
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dPos = Math.hypot(p.x - pPos.x, p.y - pPos.y);
                    const dNeg = Math.hypot(p.x - pNeg.x, p.y - pNeg.y);
                    if (dPos <= 20 && dPos < dNeg) {
                        dsu.union(getElectricalNode(p.x, p.y), posNode);
                    } else if (dNeg <= 20 && dNeg < dPos) {
                        dsu.union(getElectricalNode(p.x, p.y), negNode);
                    }
                });
            });

            posNode = dsu.find(posNode);
            negNode = dsu.find(negNode);

            if (posNode === negNode) {
                motorStates[c.id] = { isSpinning: false, rpm: 0, voltage: 0, currentMa: 0, direction: "cw" };
                return;
            }

            const powerConn = findActivePowerSourceForLoad(posNode, negNode);

            if (!powerConn) {
                motorStates[c.id] = { isSpinning: false, rpm: 0, voltage: 0, currentMa: 0, direction: "cw" };
                return;
            }

            const isFwd = powerConn.polarity === "forward";
            const vRaw = powerConn.voltage;
            const seriesR = powerConn.seriesR;
            const isGeared = c.type === "motor-geared" || c.type === "motor-bo";
            const motorInternalR = isGeared ? 18.0 : 12.0;
            const totalR = motorInternalR + seriesR;

            const effectiveVoltage = Math.max(0, vRaw * (motorInternalR / totalR));
            const currentMa = Math.round((vRaw / totalR) * 1000);

            if (effectiveVoltage >= 1.0) {
                const ratio = c.gearRatio || "1:48";
                const baseRpm = ratio === "1:220" ? 45 : ratio === "1:120" ? 90 : 220;

                let calculatedRpm;
                if (isGeared) {
                    calculatedRpm = Math.round((effectiveVoltage / 6.0) * baseRpm);
                } else {
                    calculatedRpm = Math.round((effectiveVoltage / 6.0) * 12500);
                }

                calculatedRpm = Math.max(10, Math.min(30000, calculatedRpm));
                const rotDir = isFwd ? "cw" : "ccw";

                motorStates[c.id] = {
                    isSpinning: true,
                    rpm: calculatedRpm,
                    voltage: Math.round(effectiveVoltage * 10) / 10,
                    currentMa,
                    direction: rotDir,
                    powerSourceId: powerConn.powerSource.id
                };

                simLogs.push({
                    time: "0.02s",
                    type: "info",
                    text: `⚡ [MOTOR RUNNING] ${isGeared ? `TT BO Geared Motor (${ratio})` : "130 DC Motor"} rotating ${rotDir.toUpperCase()} at ${calculatedRpm.toLocaleString()} RPM (${effectiveVoltage.toFixed(1)}V, ${currentMa}mA drawn from ${powerConn.powerSource.name}).`
                });
            } else {
                motorStates[c.id] = { isSpinning: false, rpm: 0, voltage: effectiveVoltage, currentMa: 0, direction: "cw" };
            }
        }
    });

    // 4d. Solve Active Sensors, Modules, LCDs & Servos
    const sensorStates = {};
    const lcdStates = {};
    const servoStates = {};

    components.forEach((c) => {
        const rotRad = ((c.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);

        // PIR Motion Sensor (HC-SR501): VCC (0,0), OUT (16,0), GND (32,0)
        if (c.type === "sensor-pir") {
            const pVcc = { x: c.x, y: c.y };
            const pGnd = { x: Math.round(c.x + 32 * cos), y: Math.round(c.y + 32 * sin) };
            const pOut = { x: Math.round(c.x + 16 * cos), y: Math.round(c.y + 16 * sin) };
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);
            let outNode = getElectricalNode(pOut.x, pOut.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    const dO = Math.hypot(p.x - pOut.x, p.y - pOut.y);
                    if (dV <= 20 && dV < dG && dV < dO) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 20 && dG < dV && dG < dO) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                    else if (dO <= 20 && dO < dV && dO < dG) dsu.union(getElectricalNode(p.x, p.y), outNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);

            if (vccNode !== gndNode) {
                const powerConn = findActivePowerSourceForLoad(vccNode, gndNode);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                    let isMotion;
                    if (c.pirBallX != null && c.pirBallY != null) {
                        const rM = c.rangeM != null ? c.rangeM : 5;
                        const pirRangeR = 60 + rM * 35;
                        const pirAngleRad = (32 * Math.PI) / 180;
                        const dx = c.pirBallX - 16;
                        const dy = -70 - c.pirBallY;
                        const distPx = Math.hypot(dx, dy);
                        const phi = Math.atan2(dx, dy);
                        isMotion = dy > 0 && Math.abs(phi) <= pirAngleRad && distPx <= pirRangeR;
                    } else {
                        isMotion = Boolean(c.motionActive || c.isMotion);
                    }
                    sensorStates[c.id] = {
                        isPowered: true,
                        isScanning: true,
                        isMotion: isMotion,
                        outVoltage: isMotion ? 3.3 : 0,
                        voltage: powerConn.voltage,
                        currentMa: isMotion ? 25 : 15,
                        powerSourceId: powerConn.powerSource.id
                    };
                    simLogs.push({
                        time: "0.02s",
                        type: "info",
                        text: isMotion
                            ? `🚨 [PIR DETECTED] Motion Active! OUT pin high (+3.3V) on ${c.name || "HC-SR501"}.`
                            : `📡 [PIR ARMED] HC-SR501 Motion Sensor powered (${powerConn.voltage.toFixed(1)}V) from ${powerConn.powerSource.name}. Radar sweep active.`
                    });
                } else {
                    sensorStates[c.id] = { isPowered: false, isScanning: false, isMotion: false, outVoltage: 0, voltage: 0, currentMa: 0 };
                }
            } else {
                sensorStates[c.id] = { isPowered: false, isScanning: false, isMotion: false, outVoltage: 0, voltage: 0, currentMa: 0 };
            }
        }

        // Ultrasonic Distance Sensor (HC-SR04): VCC (0,0), TRIG (16,0), ECHO (32,0), GND (48,0)
        if (c.type === "sensor-ultrasonic") {
            const pVcc = { x: c.x, y: c.y };
            const pTrig = { x: Math.round(c.x + 16 * cos), y: Math.round(c.y + 16 * sin) };
            const pEcho = { x: Math.round(c.x + 32 * cos), y: Math.round(c.y + 32 * sin) };
            const pGnd = { x: Math.round(c.x + 48 * cos), y: Math.round(c.y + 48 * sin) };
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);
            let trigNode = getElectricalNode(pTrig.x, pTrig.y);
            let echoNode = getElectricalNode(pEcho.x, pEcho.y);
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dT = Math.hypot(p.x - pTrig.x, p.y - pTrig.y);
                    const dE = Math.hypot(p.x - pEcho.x, p.y - pEcho.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    const minD = Math.min(dV, dT, dE, dG);
                    if (minD <= 20) {
                        if (minD === dV) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                        else if (minD === dT) dsu.union(getElectricalNode(p.x, p.y), trigNode);
                        else if (minD === dE) dsu.union(getElectricalNode(p.x, p.y), echoNode);
                        else if (minD === dG) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                    }
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);

            if (vccNode !== gndNode) {
                const powerConn = findActivePowerSourceForLoad(vccNode, gndNode);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                    const liveDist = typeof window !== "undefined" && window.__twinlab_sensor_live?.[c.id]?.measuredDistanceCm;
                    const dist = liveDist != null
                        ? liveDist
                        : (c.measuredDistanceCm != null
                            ? c.measuredDistanceCm
                            : (c.distanceCm || c.rangeCm || 200));
                    sensorStates[c.id] = {
                        isPowered: true,
                        isPinging: true,
                        distanceCm: dist,
                        voltage: powerConn.voltage,
                        currentMa: 15,
                        powerSourceId: powerConn.powerSource.id
                    };
                    simLogs.push({
                        time: "0.02s",
                        type: "info",
                        text: `🔊 [ULTRASONIC ACTIVE] HC-SR04 Sonar Transducer powered (${powerConn.voltage.toFixed(1)}V). Distance: ${dist}cm.`
                    });
                } else {
                    sensorStates[c.id] = { isPowered: false, isPinging: false, distanceCm: null, voltage: 0, currentMa: 0 };
                }
            } else {
                sensorStates[c.id] = { isPowered: false, isPinging: false, distanceCm: null, voltage: 0, currentMa: 0 };
            }
        }

        // Precision Temperature Sensor (TMP36): Pin 1 VCC (0,0), Pin 2 VOUT (16,0), Pin 3 GND (32,0)
        if (c.type === "sensor-temp" || c.type === "sensor-tmp36" || c.type === "sensor-temperature") {
            const pVcc = { x: c.x, y: c.y };
            const pVout = { x: Math.round(c.x + 16 * cos), y: Math.round(c.y + 16 * sin) };
            const pGnd = { x: Math.round(c.x + 32 * cos), y: Math.round(c.y + 32 * sin) };
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);
            let voutNode = getElectricalNode(pVout.x, pVout.y);
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dVo = Math.hypot(p.x - pVout.x, p.y - pVout.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dV <= 10 && dV < dVo && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dVo <= 10 && dVo < dV && dVo < dG) dsu.union(getElectricalNode(p.x, p.y), voutNode);
                    else if (dG <= 10 && dG < dV && dG < dVo) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            voutNode = dsu.find(voutNode);

            if (vccNode !== gndNode) {
                const powerConn = findActivePowerSourceForLoad(vccNode, gndNode);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 2.7) {
                    const tempC = c.temperature != null ? Number(c.temperature) : 25;
                    const voutVal = Math.min(powerConn.voltage, Math.max(0.1, 0.5 + (tempC * 0.01)));
                    sensorStates[c.id] = {
                        isPowered: true,
                        temperature: tempC,
                        voltageOut: voutVal,
                        supplyVoltage: powerConn.voltage,
                        currentMa: 0.05,
                        powerSourceId: powerConn.powerSource.id
                    };
                    posNodes.push(voutNode);
                    powerSources.push({
                        id: `temp_vout_${c.id}`,
                        sourceType: "sensor-temp",
                        sourceId: c.id,
                        name: `${c.name || "TMP36"} VOUT`,
                        posNode: voutNode,
                        gndNode,
                        voltage: voutVal
                    });
                    simLogs.push({
                        time: "0.02s",
                        type: "info",
                        text: `🌡️ [TMP36 ACTIVE] Precision Temperature Sensor (${tempC}°C) powered (${powerConn.voltage.toFixed(1)}V). VOUT = ${(voutVal * 1000).toFixed(0)}mV.`
                    });
                } else {
                    sensorStates[c.id] = { isPowered: false, temperature: c.temperature || 25, voltageOut: 0, currentMa: 0 };
                }
            } else {
                sensorStates[c.id] = { isPowered: false, temperature: c.temperature || 25, voltageOut: 0, currentMa: 0 };
            }
        }

        // Soil Moisture Sensor: Pin 1 VCC (0, 0), Pin 2 GND (16, 0), Pin 3 SIG (32, 0)
        if (c.type === "sensor-soil" || c.type === "sensor-soil-moisture") {
            const pVcc = { x: c.x, y: c.y };
            const pGnd = { x: Math.round(c.x + 16 * cos), y: Math.round(c.y + 16 * sin) };
            const pSig = { x: Math.round(c.x + 32 * cos), y: Math.round(c.y + 32 * sin) };
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);
            let sigNode = getElectricalNode(pSig.x, pSig.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    const dS = Math.hypot(p.x - pSig.x, p.y - pSig.y);
                    if (dV <= 12 && dV < dG && dV < dS) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 12 && dG < dV && dG < dS) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                    else if (dS <= 12 && dS < dV && dS < dG) dsu.union(getElectricalNode(p.x, p.y), sigNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            sigNode = dsu.find(sigNode);

            if (vccNode !== gndNode) {
                const powerConn = findActivePowerSourceForLoad(vccNode, gndNode);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 2.5) {
                    const moisture = c.moisture != null ? Number(c.moisture) : 45;
                    const voutVal = Math.min(powerConn.voltage, (moisture / 100) * powerConn.voltage);
                    sensorStates[c.id] = {
                        isPowered: true,
                        moisture,
                        voltageOut: voutVal,
                        supplyVoltage: powerConn.voltage,
                        currentMa: 8,
                        powerSourceId: powerConn.powerSource.id
                    };
                    posNodes.push(sigNode);
                    powerSources.push({
                        id: `soil_sig_${c.id}`,
                        sourceType: "sensor-soil",
                        sourceId: c.id,
                        name: `${c.name || "Soil Moisture Sensor"} SIG`,
                        posNode: sigNode,
                        gndNode,
                        voltage: voutVal
                    });
                    simLogs.push({
                        time: "0.02s",
                        type: "info",
                        text: `🌱 [SOIL MOISTURE ACTIVE] Sensor immersed at ${moisture}%. Analog VOUT = ${(voutVal * 1000).toFixed(0)}mV.`
                    });
                } else {
                    sensorStates[c.id] = { isPowered: false, moisture: c.moisture || 45, voltageOut: 0, currentMa: 0 };
                }
            } else {
                sensorStates[c.id] = { isPowered: false, moisture: c.moisture || 45, voltageOut: 0, currentMa: 0 };
            }
        }

        // Character LCD Modules (1602 / 2004):
        // 4-Pin I2C: GND (24, 0), VCC (40, 0), SDA (56, 0), SCL (72, 0)
        // 16-Pin Parallel: GND (24, 0), VCC (40, 0), ... LED+ (248, 0), LED- (264, 0)
        // Also supports legacy I2C header pins (16,-10 and 32,-10).
        if (c.type?.startsWith("lcd")) {
            // New 16-pin locations:
            const pGnd16 = { x: Math.round(c.x + 24 * cos), y: Math.round(c.y + 24 * sin) };
            const pVcc16 = { x: Math.round(c.x + 40 * cos), y: Math.round(c.y + 40 * sin) };
            const pLedA16 = { x: Math.round(c.x + 248 * cos), y: Math.round(c.y + 248 * sin) };
            const pLedK16 = { x: Math.round(c.x + 264 * cos), y: Math.round(c.y + 264 * sin) };

            // 4-Pin I2C data lines:
            const pSda4 = { x: Math.round(c.x + 56 * cos), y: Math.round(c.y + 56 * sin) };
            const pScl4 = { x: Math.round(c.x + 72 * cos), y: Math.round(c.y + 72 * sin) };

            // Legacy locations:
            const pGndLeg = { x: Math.round(c.x + 16 * cos - (-10) * sin), y: Math.round(c.y + 16 * sin + (-10) * cos) };
            const pVccLeg = { x: Math.round(c.x + 32 * cos - (-10) * sin), y: Math.round(c.y + 32 * sin + (-10) * cos) };
            const pSda = { x: Math.round(c.x + 48 * cos - (-10) * sin), y: Math.round(c.y + 48 * sin + (-10) * cos) };
            const pScl = { x: Math.round(c.x + 64 * cos - (-10) * sin), y: Math.round(c.y + 64 * sin + (-10) * cos) };

            let gndNode = getElectricalNode(pGnd16.x, pGnd16.y);
            let vccNode = getElectricalNode(pVcc16.x, pVcc16.y);
            let ledANode = getElectricalNode(pLedA16.x, pLedA16.y);
            let ledKNode = getElectricalNode(pLedK16.x, pLedK16.y);
            let sdaNode = getElectricalNode(pSda4.x, pSda4.y);
            let sclNode = getElectricalNode(pScl4.x, pScl4.y);

            // Connect legacy nodes to main nodes
            dsu.union(getElectricalNode(pGndLeg.x, pGndLeg.y), gndNode);
            dsu.union(getElectricalNode(pVccLeg.x, pVccLeg.y), vccNode);
            dsu.union(getElectricalNode(pSda.x, pSda.y), sdaNode);
            dsu.union(getElectricalNode(pScl.x, pScl.y), sclNode);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.min(Math.hypot(p.x - pVcc16.x, p.y - pVcc16.y), Math.hypot(p.x - pVccLeg.x, p.y - pVccLeg.y));
                    const dG = Math.min(Math.hypot(p.x - pGnd16.x, p.y - pGnd16.y), Math.hypot(p.x - pGndLeg.x, p.y - pGndLeg.y));
                    const dLedA = Math.hypot(p.x - pLedA16.x, p.y - pLedA16.y);
                    const dLedK = Math.hypot(p.x - pLedK16.x, p.y - pLedK16.y);
                    const dSda = Math.min(Math.hypot(p.x - pSda4.x, p.y - pSda4.y), Math.hypot(p.x - pSda.x, p.y - pSda.y));
                    const dScl = Math.min(Math.hypot(p.x - pScl4.x, p.y - pScl4.y), Math.hypot(p.x - pScl.x, p.y - pScl.y));

                    if (dV <= 10 && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 10 && dG < dV) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                    else if (dLedA <= 10 && dLedA < dLedK) dsu.union(getElectricalNode(p.x, p.y), ledANode);
                    else if (dLedK <= 10 && dLedK < dLedA) dsu.union(getElectricalNode(p.x, p.y), ledKNode);
                    else if (dSda <= 10) dsu.union(getElectricalNode(p.x, p.y), sdaNode);
                    else if (dScl <= 10) dsu.union(getElectricalNode(p.x, p.y), sclNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            ledANode = dsu.find(ledANode);
            ledKNode = dsu.find(ledKNode);

            let powerConn = null;
            if (vccNode !== gndNode) {
                powerConn = findActivePowerSourceForLoad(vccNode, gndNode);
            }
            if (!powerConn && ledANode !== ledKNode) {
                powerConn = findActivePowerSourceForLoad(ledANode, ledKNode);
            }

            if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                const isBacklightOn = c.backlightOn !== false;
                lcdStates[c.id] = {
                    isPowered: true,
                    voltage: powerConn.voltage,
                    currentMa: isBacklightOn ? 25 : 4,
                    powerSourceId: powerConn.powerSource.id,
                    i2cAddress: c.i2cAddress || "0x27"
                };
            } else {
                // If wires connect LCD to a powered Arduino or MCU sketch is active
                const isMcuConnected = wires.some(w => {
                    if (!w.points || w.points.length < 2) return false;
                    const p1 = w.points[0];
                    const p2 = w.points[w.points.length - 1];
                    return (Math.abs(p1.y - c.y) <= 20 && p1.x >= c.x + 10 && p1.x <= c.x + 280) ||
                           (Math.abs(p2.y - c.y) <= 20 && p2.x >= c.x + 10 && p2.x <= c.x + 280);
                });
                const isLcdDriven = Boolean(c.textLines?.some(l => l && l.trim().length > 0) || c.displayOn);

                if (isMcuConnected && isLcdDriven) {
                    lcdStates[c.id] = {
                        isPowered: true,
                        voltage: 5.0,
                        currentMa: 20,
                        powerSourceId: "mcu_auto",
                        i2cAddress: c.i2cAddress || "0x27"
                    };
                } else {
                    lcdStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0 };
                }
            }
        }

        // 0.96" OLED Display (SSD1306 128x64 I2C or 7-Pin SPI)
        if (c.type?.startsWith("oled")) {
            const isSpiOled = c.type === "oled-spi";
            const gndX = isSpiOled ? 40 : 64;
            const vccX = isSpiOled ? 56 : 80;
            const pGnd = { x: Math.round(c.x + gndX * cos - 8 * sin), y: Math.round(c.y + gndX * sin + 8 * cos) };
            const pVcc = { x: Math.round(c.x + vccX * cos - 8 * sin), y: Math.round(c.y + vccX * sin + 8 * cos) };
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dV <= 10 && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 10 && dG < dV) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            let powerConn = vccNode !== gndNode ? findActivePowerSourceForLoad(vccNode, gndNode) : null;

            if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 2.8) {
                lcdStates[c.id] = {
                    isPowered: true,
                    voltage: powerConn.voltage,
                    currentMa: 15,
                    powerSourceId: powerConn.powerSource.id,
                    i2cAddress: c.i2cAddress || "0x3C"
                };
            } else {
                const isOledDriven = Boolean(Array.isArray(c.oledDrawCmds) && c.oledDrawCmds.length > 0);
                lcdStates[c.id] = isOledDriven
                    ? { isPowered: true, voltage: 3.3, currentMa: 15, powerSourceId: "mcu_auto", i2cAddress: "0x3C" }
                    : { isPowered: false, voltage: 0, currentMa: 0 };
            }
        }

        // NeoPixel Ring (12-LED WS2812B): GND (48,160), VCC (80,160), DIN (112,160)
        if (c.type === "neopixel-ring") {
            const pGnd = { x: Math.round(c.x + 48 * cos - 160 * sin), y: Math.round(c.y + 48 * sin + 160 * cos) };
            const pVcc = { x: Math.round(c.x + 80 * cos - 160 * sin), y: Math.round(c.y + 80 * sin + 160 * cos) };
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dV <= 12 && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 12 && dG < dV) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            const powerConn = vccNode !== gndNode ? findActivePowerSourceForLoad(vccNode, gndNode) : null;
            if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                lcdStates[c.id] = { isPowered: true, voltage: powerConn.voltage, currentMa: 120, powerSourceId: powerConn.powerSource.id };
            } else {
                const isDriven = Boolean(Array.isArray(c.neopixelColors) && c.neopixelColors.some(Boolean));
                lcdStates[c.id] = isDriven
                    ? { isPowered: true, voltage: 5.0, currentMa: 120, powerSourceId: "mcu_auto" }
                    : { isPowered: false, voltage: 0, currentMa: 0 };
            }
        }

        // MAX7219 8x8 LED Matrix: VCC (32,128), GND (48,128)
        if (c.type === "led-matrix-max7219") {
            const pVcc = { x: Math.round(c.x + 32 * cos - 128 * sin), y: Math.round(c.y + 32 * sin + 128 * cos) };
            const pGnd = { x: Math.round(c.x + 48 * cos - 128 * sin), y: Math.round(c.y + 48 * sin + 128 * cos) };
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dV <= 12 && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 12 && dG < dV) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            const powerConn = vccNode !== gndNode ? findActivePowerSourceForLoad(vccNode, gndNode) : null;
            if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                lcdStates[c.id] = { isPowered: true, voltage: powerConn.voltage, currentMa: 45, powerSourceId: powerConn.powerSource.id };
            } else {
                const isDriven = Boolean(Array.isArray(c.matrixRows));
                lcdStates[c.id] = isDriven
                    ? { isPowered: true, voltage: 5.0, currentMa: 45, powerSourceId: "mcu_auto" }
                    : { isPowered: false, voltage: 0, currentMa: 0 };
            }
        }

        // 4-Digit 7-Segment Display (TM1637): CLK (48,0), DIO (64,0), VCC (80,0), GND (96,0)
        if (c.type === "seven-seg-4digit") {
            const pVcc = { x: Math.round(c.x + 80 * cos), y: Math.round(c.y + 80 * sin) };
            const pGnd = { x: Math.round(c.x + 96 * cos), y: Math.round(c.y + 96 * sin) };
            let vccNode = getElectricalNode(pVcc.x, pVcc.y);
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dV = Math.hypot(p.x - pVcc.x, p.y - pVcc.y);
                    const dG = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dV <= 10 && dV < dG) dsu.union(getElectricalNode(p.x, p.y), vccNode);
                    else if (dG <= 10 && dG < dV) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            vccNode = dsu.find(vccNode);
            gndNode = dsu.find(gndNode);
            const powerConn = vccNode !== gndNode ? findActivePowerSourceForLoad(vccNode, gndNode) : null;
            if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                lcdStates[c.id] = { isPowered: true, voltage: powerConn.voltage, currentMa: 30, powerSourceId: powerConn.powerSource.id };
            } else {
                const isDriven = Boolean(c.segText);
                lcdStates[c.id] = isDriven
                    ? { isPowered: true, voltage: 5.0, currentMa: 30, powerSourceId: "mcu_auto" }
                    : { isPowered: false, voltage: 0, currentMa: 0 };
            }
        }

        // SG90 Micro Servo: GND (0, 0), 5V (16, 0), PWM (32, 0)
        if (c.type === "servo-sg90") {
            const pGnd = { x: c.x, y: c.y };
            const pPos = { x: Math.round(c.x + 16 * cos), y: Math.round(c.y + 16 * sin) };
            let gndNode = getElectricalNode(pGnd.x, pGnd.y);
            let posNode = getElectricalNode(pPos.x, pPos.y);

            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dPos = Math.hypot(p.x - pPos.x, p.y - pPos.y);
                    const dGnd = Math.hypot(p.x - pGnd.x, p.y - pGnd.y);
                    if (dPos <= 24 && dPos < dGnd) dsu.union(getElectricalNode(p.x, p.y), posNode);
                    else if (dGnd <= 24 && dGnd < dPos) dsu.union(getElectricalNode(p.x, p.y), gndNode);
                });
            });

            posNode = dsu.find(posNode);
            gndNode = dsu.find(gndNode);

            if (posNode !== gndNode) {
                const powerConn = findActivePowerSourceForLoad(posNode, gndNode);
                if (powerConn && powerConn.polarity === "forward" && powerConn.voltage >= 3.0) {
                    servoStates[c.id] = {
                        isPowered: true,
                        voltage: powerConn.voltage,
                        currentMa: 60,
                        powerSourceId: powerConn.powerSource.id
                    };
                } else {
                    servoStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0 };
                }
            } else {
                servoStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0 };
            }
        }
    });

    // 5. Calculate Battery Operating Points & Discharging States
    const batteryStates = {};
    batteries.forEach((b) => {
        const bPosNode = dsu.find(`POWER_SOURCE_POS_${b.id}`);
        const bGndNode = dsu.find(`POWER_SOURCE_GND_${b.id}`);
        const isDeadShort = bPosNode === bGndNode;

        let totalDrawnCurrentMa = 0;

        if (isDeadShort) {
            totalDrawnCurrentMa = 4500;
            simLogs.push({
                time: "0.01s",
                type: "warn",
                text: `⚠️ [SHORT CIRCUIT] Battery ${b.voltage != null ? b.voltage : 9}V terminals are directly shorted! High discharge current (> 4.5A). Disconnect immediate short.`
            });
        } else {
            // Helper to check if a load's power source matches this battery
            const isThisBatterySource = (srcId) => {
                if (batteries.length === 1) return true;
                if (!srcId) return false;
                return srcId === b.id || srcId === `battery_${b.id}` || srcId === `battery_${b.id}_pos` || String(srcId).includes(b.id);
            };

            // Sum current drawn by any conducting loads connected to this specific battery
            components.forEach((c) => {
                if (c.type === "led") {
                    const st = ledStates[c.id];
                    if (st && (st.isOn || st.isOverloaded) && st.currentMa > 0 && isThisBatterySource(st.powerSourceId)) {
                        totalDrawnCurrentMa += st.currentMa;
                    }
                }
                if (c.type === "buzzer") {
                    const bz = buzzerStates[c.id];
                    if (bz && bz.isBeeping && bz.currentMa > 0 && isThisBatterySource(bz.powerSourceId)) {
                        totalDrawnCurrentMa += bz.currentMa;
                    }
                }
                if (c.type === "motor-vibration") {
            const rotRad = ((c.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const pPos = { x: Math.round(c.x + 16 * cos - 96 * sin), y: Math.round(c.y + 16 * sin + 96 * cos) };
            const pNeg = { x: Math.round(c.x + 32 * cos - 96 * sin), y: Math.round(c.y + 32 * sin + 96 * cos) };
            let nPos = getElectricalNode(pPos.x, pPos.y);
            let nNeg = getElectricalNode(pNeg.x, pNeg.y);
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const d1 = Math.hypot(p.x - pPos.x, p.y - pPos.y);
                    const d2 = Math.hypot(p.x - pNeg.x, p.y - pNeg.y);
                    if (d1 <= 10 && d1 < d2) dsu.union(getElectricalNode(p.x, p.y), nPos);
                    else if (d2 <= 10 && d2 < d1) dsu.union(getElectricalNode(p.x, p.y), nNeg);
                });
            });
            nPos = dsu.find(nPos);
            nNeg = dsu.find(nNeg);
            const powerConn = nPos !== nNeg ? findActivePowerSourceForLoad(nPos, nNeg) : null;
            if (powerConn && powerConn.voltage >= 1.5) {
                motorStates[c.id] = {
                    isSpinning: true,
                    isPowered: true,
                    voltage: powerConn.voltage,
                    currentMa: 75,
                    powerSourceId: powerConn.powerSource.id
                };
            } else {
                motorStates[c.id] = { isSpinning: false, isPowered: false, voltage: 0, currentMa: 0 };
            }
        }

        if (c.type === "motor-dc" || c.type === "motor-geared" || c.type === "motor-bo") {
                    const mot = motorStates[c.id];
                    if (mot && mot.isSpinning && mot.currentMa > 0 && isThisBatterySource(mot.powerSourceId)) {
                        totalDrawnCurrentMa += mot.currentMa;
                    }
                }
                if (c.type === "sensor-pir" || c.type === "sensor-ultrasonic" || c.type === "sensor-temp") {
                    const sen = sensorStates[c.id];
                    if (sen && sen.isPowered && isThisBatterySource(sen.powerSourceId)) {
                        totalDrawnCurrentMa += sen.currentMa || 15;
                    }
                }
                if (c.type?.startsWith("ic-")) {
                    const ic = icStates[c.id];
                    if (ic && ic.isPowered && isThisBatterySource(ic.powerSourceId)) {
                        totalDrawnCurrentMa += ic.currentMa || 5;
                    }
                }
                if (c.type?.startsWith("lcd")) {
                    const lcd = lcdStates[c.id];
                    if (lcd && lcd.isPowered && isThisBatterySource(lcd.powerSourceId)) {
                        totalDrawnCurrentMa += lcd.currentMa || 25;
                    }
                }
                if (c.type === "servo-sg90") {
                    const srv = servoStates[c.id];
                    if (srv && srv.isPowered && isThisBatterySource(srv.powerSourceId)) {
                        totalDrawnCurrentMa += srv.currentMa || 60;
                    }
                }
            });

            // Check if any resistors are directly connected across this battery
            resistors.forEach((res) => {
                const rN1 = dsu.find(res.node1);
                const rN2 = dsu.find(res.node2);
                if ((rN1 === bPosNode && rN2 === bGndNode) || (rN2 === bPosNode && rN1 === bGndNode)) {
                    const vSupply = b.voltage != null ? Number(b.voltage) : 9.0;
                    const iResMa = (vSupply / Math.max(res.resistance, 1)) * 1000;
                    totalDrawnCurrentMa += iResMa;
                }
            });
        }

        batteryStates[b.id] = {
            isDischarging: totalDrawnCurrentMa > 0.2,
            currentMa: Math.round(totalDrawnCurrentMa * 10) / 10,
            isShortCircuit: isDeadShort,
            voltage: b.voltage != null ? Number(b.voltage) : 9.0
        };
    });

    // 6. Solve Digital Multimeters (DMM)
    const dmmStates = {};
    components.forEach((c) => {
        if (c.type === "multimeter") {
            const probeRed = c.probeRed || { x: c.x + 160, y: c.y + 48 };
            const probeBlack = c.probeBlack || { x: c.x + 160, y: c.y + 112 };

            let nodeRed = getElectricalNode(probeRed.x, probeRed.y);
            let nodeBlack = getElectricalNode(probeBlack.x, probeBlack.y);

            // Connect each probe strictly to its single closest wire endpoint (<= 20px) and closest terminal (<= 24px)
            let bestWireRed = { d: 20.001, pt: null };
            let bestWireBlack = { d: 20.001, pt: null };
            wires.forEach(w => {
                if (!w.points || w.points.length < 2) return;
                [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                    const dr = Math.hypot(p.x - probeRed.x, p.y - probeRed.y);
                    const db = Math.hypot(p.x - probeBlack.x, p.y - probeBlack.y);
                    if (dr < bestWireRed.d) bestWireRed = { d: dr, pt: p };
                    if (db < bestWireBlack.d) bestWireBlack = { d: db, pt: p };
                });
            });
            if (bestWireRed.pt) dsu.union(getElectricalNode(bestWireRed.pt.x, bestWireRed.pt.y), nodeRed);
            if (bestWireBlack.pt) dsu.union(getElectricalNode(bestWireBlack.pt.x, bestWireBlack.pt.y), nodeBlack);

            let bestTermRed = { d: 24.001, pt: null };
            let bestTermBlack = { d: 24.001, pt: null };
            components.forEach(comp => {
                const terminals = getComponentTerminalPoints(comp);
                terminals.forEach(term => {
                    const dr = Math.hypot(term.x - probeRed.x, term.y - probeRed.y);
                    const db = Math.hypot(term.x - probeBlack.x, term.y - probeBlack.y);
                    if (dr < bestTermRed.d) bestTermRed = { d: dr, pt: term };
                    if (db < bestTermBlack.d) bestTermBlack = { d: db, pt: term };
                });
            });
            if (bestTermRed.pt) dsu.union(getElectricalNode(bestTermRed.pt.x, bestTermRed.pt.y), nodeRed);
            if (bestTermBlack.pt) dsu.union(getElectricalNode(bestTermBlack.pt.x, bestTermBlack.pt.y), nodeBlack);

            nodeRed = dsu.find(nodeRed);
            nodeBlack = dsu.find(nodeBlack);

            const mode = c.mode || "voltage";

            if (mode === "voltage") {
                if (nodeRed === nodeBlack) {
                    dmmStates[c.id] = { readout: "0.00", unit: "V", isContinuityBeep: false };
                    return;
                }

                if (!isSimulating) {
                    dmmStates[c.id] = { readout: "0.00", unit: "V", isContinuityBeep: false };
                    return;
                }

                // Check direct connection to any active power source
                let measuredV = null;
                for (const ps of powerSources) {
                    if (!ps.voltage || ps.voltage <= 0) continue;
                    const pPos = dsu.find(ps.posNode);
                    const pGnd = dsu.find(ps.gndNode);
                    if (nodeRed === pPos && nodeBlack === pGnd) {
                        dmmStates[c.id] = { readout: ps.voltage.toFixed(2), unit: "V", isContinuityBeep: false };
                        measuredV = ps.voltage;
                        break;
                    } else if (nodeBlack === pPos && nodeRed === pGnd) {
                        dmmStates[c.id] = { readout: `-${ps.voltage.toFixed(2)}`, unit: "V", isContinuityBeep: false };
                        measuredV = -ps.voltage;
                        break;
                    }
                }

                if (measuredV != null) return;

                // 3. Measuring across an LED
                for (const led of leds) {
                    const anRoot = dsu.find(led.nodeAnode);
                    const caRoot = dsu.find(led.nodeCathode);
                    if ((nodeRed === anRoot && nodeBlack === caRoot) || (nodeRed === caRoot && nodeBlack === anRoot)) {
                        const sign = (nodeRed === anRoot) ? 1 : -1;
                        const st = ledStates[led.id];
                        const vf = (st && st.isOn) ? (st.isOverloaded ? 9.0 : 2.05) : 0;
                        measuredV = sign * vf;
                        break;
                    }
                }

                // Check Resistor drops
                if (measuredV == null) {
                    for (const res of resistors) {
                        const rN1 = dsu.find(res.node1);
                        const rN2 = dsu.find(res.node2);
                        if ((nodeRed === rN1 && nodeBlack === rN2) || (nodeRed === rN2 && nodeBlack === rN1)) {
                            const sign = (nodeRed === rN1) ? 1 : -1;
                            let vDrop = 0;
                            // Check if in active conducting circuit with LED
                            for (const lId in ledStates) {
                                const st = ledStates[lId];
                                if (st && st.isOn && st.currentMa > 0) {
                                    vDrop = (st.currentMa / 1000) * res.resistance;
                                    break;
                                }
                            }
                            // If direct connection across power source (no LED)
                            if (vDrop === 0) {
                                const pSrc = findActivePowerSourceForLoad(rN1, rN2);
                                if (pSrc && pSrc.polarity === "forward") {
                                    vDrop = pSrc.voltage;
                                }
                            }
                            measuredV = sign * vDrop;
                            break;
                        }
                    }
                }

                // Check Buzzer drops
                if (measuredV == null) {
                    for (const buz of buzzers) {
                        const bPos = dsu.find(buz.nodePos);
                        const bNeg = dsu.find(buz.nodeNeg);
                        if ((nodeRed === bPos && nodeBlack === bNeg) || (nodeRed === bNeg && nodeBlack === bPos)) {
                            const sign = (nodeRed === bPos) ? 1 : -1;
                            const st = buzzerStates[buz.id];
                            measuredV = sign * ((st && st.isBeeping) ? (st.voltage || 5.0) : 0);
                            break;
                        }
                    }
                }

                // Relative to Ground or Supply fallback using nodal circuit potentials
                if (measuredV == null) {
                    let vRed = 0;
                    let vBlack = 0;
                    let hasRedV = false;
                    let hasBlackV = false;

                    for (const ps of powerSources) {
                        if (!ps.voltage || ps.voltage <= 0) continue;
                        const pPos = dsu.find(ps.posNode);
                        const pGnd = dsu.find(ps.gndNode);
                        if (nodeRed === pPos) { vRed = ps.voltage; hasRedV = true; }
                        if (nodeRed === pGnd) { vRed = 0.0; hasRedV = true; }
                        if (nodeBlack === pPos) { vBlack = ps.voltage; hasBlackV = true; }
                        if (nodeBlack === pGnd) { vBlack = 0.0; hasBlackV = true; }
                    }

                    // Check potentiometer wiper
                    components.filter(cp => cp.type === "potentiometer").forEach(pot => {
                        const rotRad = ((pot.rotation || 0) * Math.PI) / 180;
                        const cos = Math.cos(rotRad);
                        const sin = Math.sin(rotRad);
                        const wiperPt = {
                            x: Math.round(pot.x + 16 * cos - 48 * sin),
                            y: Math.round(pot.y + 16 * sin + 48 * cos)
                        };
                        const wiperNode = dsu.find(getElectricalNode(wiperPt.x, wiperPt.y));
                        const ratio = Math.max(0, Math.min(1, (pot.value ?? 50) / 100));
                        const potV = ratio * 5.0;
                        if (nodeRed === wiperNode) { vRed = potV; hasRedV = true; }
                        if (nodeBlack === wiperNode) { vBlack = potV; hasBlackV = true; }
                    });

                    // Check MCU pins from mcuStates
                    for (const mId in mcuStates) {
                        const mcu = mcuStates[mId];
                        if (mcu && mcu.pinStates) {
                            const comp = components.find(cp => cp.id === mId);
                            if (comp) {
                                const isMcu3V3 = comp.type.startsWith("esp") || comp.type.startsWith("rpi") || comp.type.startsWith("stm32") || comp.type.startsWith("teensy");
                                const logicHighV = isMcu3V3 ? 3.30 : 5.00;
                                const pDef = getComponentTerminalPoints(comp);
                                pDef.forEach(p => {
                                    const pNode = dsu.find(getElectricalNode(p.x, p.y));
                                    const pinVal = mcu.pinStates[p.term];
                                    let pinV = null;
                                    if (p.term === "5V") pinV = 5.0;
                                    else if (p.term === "3V3" || p.term === "3.3V") pinV = 3.3;
                                    else if (p.term && (p.term.includes("GND") || p.term === "G")) pinV = 0.0;
                                    else if (pinVal === "HIGH" || pinVal === 1 || pinVal === true) pinV = logicHighV;
                                    else if (pinVal === "LOW" || pinVal === 0 || pinVal === false) pinV = 0.0;
                                    else if (typeof pinVal === "number") pinV = (pinVal / 255) * logicHighV;

                                    if (pinV != null) {
                                        if (nodeRed === pNode) { vRed = pinV; hasRedV = true; }
                                        if (nodeBlack === pNode) { vBlack = pinV; hasBlackV = true; }
                                    }
                                });
                            }
                        }
                    }

                    if (hasRedV || hasBlackV) {
                        measuredV = vRed - vBlack;
                    } else {
                        measuredV = 0.00;
                    }
                }

                dmmStates[c.id] = { readout: measuredV.toFixed(2), unit: "V", isContinuityBeep: false };
            } else if (mode === "resistance" || mode === "continuity") {
                if (nodeRed === nodeBlack && nodeRed != null) {
                    dmmStates[c.id] = { readout: "0.2", unit: "Ω", isContinuityBeep: mode === "continuity" };
                } else {
                    // 1. Direct Resistor check (works even when unpowered / simulator paused!)
                    let directR = null;
                    for (const r of resistors) {
                        const r1 = dsu.find(r.node1);
                        const r2 = dsu.find(r.node2);
                        if ((nodeRed === r1 && nodeBlack === r2) || (nodeRed === r2 && nodeBlack === r1)) {
                            directR = r.resistance;
                            break;
                        }
                    }

                    // Direct Potentiometer check
                    if (directR == null) {
                        components.filter(cp => cp.type === "potentiometer").forEach(pot => {
                            const rotRad = ((pot.rotation || 0) * Math.PI) / 180;
                            const cos = Math.cos(rotRad);
                            const sin = Math.sin(rotRad);
                            const toWorld = (lx, ly) => ({
                                x: Math.round(pot.x + lx * cos - ly * sin),
                                y: Math.round(pot.y + lx * sin + ly * cos)
                            });
                            const p1 = dsu.find(getElectricalNode(toWorld(0, 48).x, toWorld(0, 48).y));
                            const pW = dsu.find(getElectricalNode(toWorld(16, 48).x, toWorld(16, 48).y));
                            const p2 = dsu.find(getElectricalNode(toWorld(32, 48).x, toWorld(32, 48).y));
                            const totalR = pot.resistance || 10000;
                            const ratio = Math.max(0, Math.min(1, (pot.value ?? 50) / 100));

                            if ((nodeRed === p1 && nodeBlack === p2) || (nodeRed === p2 && nodeBlack === p1)) {
                                directR = totalR;
                            } else if ((nodeRed === p1 && nodeBlack === pW) || (nodeRed === pW && nodeBlack === p1)) {
                                directR = Math.max(0.2, Math.round(totalR * ratio));
                            } else if ((nodeRed === p2 && nodeBlack === pW) || (nodeRed === pW && nodeBlack === p2)) {
                                directR = Math.max(0.2, Math.round(totalR * (1 - ratio)));
                            }
                        });
                    }

                    // Direct Photoresistor (LDR) check
                    if (directR == null) {
                        components.filter(cp => cp.type === "sensor-light" || cp.type === "photoresistor").forEach(ldr => {
                            const pts = getComponentTerminalPoints(ldr);
                            if (pts.length >= 2) {
                                const n1 = dsu.find(getElectricalNode(pts[0].x, pts[0].y));
                                const n2 = dsu.find(getElectricalNode(pts[1].x, pts[1].y));
                                if ((nodeRed === n1 && nodeBlack === n2) || (nodeRed === n2 && nodeBlack === n1)) {
                                    const lux = ldr.lux || 500;
                                    directR = Math.round(500000 / (lux + 5));
                                }
                            }
                        });
                    }

                    // Direct proximity fallback across resistor terminals
                    if (directR == null) {
                        for (const comp of components) {
                            if (comp.type === "resistor") {
                                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                                const cos = Math.cos(rotRad);
                                const sin = Math.sin(rotRad);
                                const p1 = { x: Math.round(comp.x), y: Math.round(comp.y) };
                                const p2 = { x: Math.round(comp.x + 64 * cos), y: Math.round(comp.y + 64 * sin) };

                                const dRed1 = Math.hypot(p1.x - probeRed.x, p1.y - probeRed.y);
                                const dBlack2 = Math.hypot(p2.x - probeBlack.x, p2.y - probeBlack.y);
                                const dRed2 = Math.hypot(p2.x - probeRed.x, p2.y - probeRed.y);
                                const dBlack1 = Math.hypot(p1.x - probeBlack.x, p1.y - probeBlack.y);

                                if ((dRed1 <= 24 && dBlack2 <= 24) || (dRed2 <= 24 && dBlack1 <= 24)) {
                                    directR = comp.resistance || 220;
                                    break;
                                }
                            }
                        }
                    }

                    // Helper to check resistor path between nodes
                    const findDmmPath = (startNode, targetNode) => {
                        const s = dsu.find(startNode);
                        const t = dsu.find(targetNode);
                        if (!s || !t) return { connected: false, totalR: 0 };
                        if (s === t) return { connected: true, totalR: 0.2 };

                        const queue = [{ node: s, r: 0 }];
                        const visited = new Set([s]);

                        while (queue.length > 0) {
                            const curr = queue.shift();
                            if (curr.node === t) {
                                return { connected: true, totalR: curr.r };
                            }

                            for (const res of resistors) {
                                const rN1 = dsu.find(res.node1);
                                const rN2 = dsu.find(res.node2);

                                if (rN1 === curr.node && !visited.has(rN2)) {
                                    visited.add(rN2);
                                    queue.push({ node: rN2, r: curr.r + res.resistance });
                                } else if (rN2 === curr.node && !visited.has(rN1)) {
                                    visited.add(rN1);
                                    queue.push({ node: rN1, r: curr.r + res.resistance });
                                }
                            }
                        }
                        return { connected: false, totalR: 0 };
                    };

                    const path = directR == null ? findDmmPath(nodeRed, nodeBlack) : { connected: true, totalR: directR };
                    const measuredR = directR != null ? directR : (path.connected && path.totalR > 0 ? path.totalR : null);

                    if (measuredR != null) {
                        const isBeep = mode === "continuity" && measuredR <= 30;
                        if (measuredR >= 1000000) {
                            dmmStates[c.id] = { readout: (measuredR / 1000000).toFixed(2), unit: "MΩ", isContinuityBeep: false };
                        } else if (measuredR >= 1000) {
                            dmmStates[c.id] = { readout: (measuredR / 1000).toFixed(2), unit: "kΩ", isContinuityBeep: isBeep };
                        } else {
                            dmmStates[c.id] = { readout: measuredR.toFixed(1), unit: "Ω", isContinuityBeep: isBeep };
                        }
                    } else {
                        dmmStates[c.id] = { readout: "0.L", unit: "Ω", isContinuityBeep: false };
                    }
                }
            } else if (mode === "current") {
                if (!isSimulating) {
                    dmmStates[c.id] = { readout: "0.00", unit: "mA", isContinuityBeep: false };
                } else {
                    let totalI = 0;
                    for (const lId in ledStates) {
                        if (ledStates[lId]?.isOn) totalI += ledStates[lId].currentMa;
                    }
                    for (const bId in buzzerStates) {
                        if (buzzerStates[bId]?.isBeeping) totalI += buzzerStates[bId].currentMa;
                    }
                    dmmStates[c.id] = { readout: totalI > 0 ? totalI.toFixed(1) : "0.00", unit: "mA", isContinuityBeep: false };
                }
            }
        }
    });

    // When simulator is not running (!isSimulating), ALL components MUST be OFF and in STANDBY
    if (!isSimulating) {
        const standbyLedStates = {};
        components.filter(c => c.type === "led").forEach(c => {
            standbyLedStates[c.id] = { isOn: false, isDim: false, isOverloaded: false, voltage: 0, currentMa: 0, brightness: 0, status: "off" };
        });

        const standbyBuzzerStates = {};
        components.filter(c => c.type === "buzzer").forEach(c => {
            standbyBuzzerStates[c.id] = { isBeeping: false, voltage: 0, currentMa: 0 };
        });

        const standbyMotorStates = {};
        components.filter(c => c.type === "motor-dc" || c.type === "motor-geared" || c.type === "motor-bo").forEach(c => {
            standbyMotorStates[c.id] = { isSpinning: false, rpm: 0, voltage: 0, currentMa: 0, direction: "cw" };
        });

        const standbyBatteryStates = {};
        batteries.forEach(b => {
            standbyBatteryStates[b.id] = { isDischarging: false, currentMa: 0, isShortCircuit: false, voltage: b.voltage != null ? Number(b.voltage) : 9.0 };
        });

        const standbySensorStates = {};
        components.filter(c => c.type === "sensor-pir" || c.type === "sensor-ultrasonic").forEach(c => {
            standbySensorStates[c.id] = { isPowered: false, isScanning: false, isMotion: false, outVoltage: 0, isPinging: false, distanceCm: null, voltage: 0, currentMa: 0 };
        });

        const standbyIcStates = {};
        components.filter(c => c.type?.startsWith("ic-")).forEach(c => {
            standbyIcStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0, outputs: {} };
        });

        const standbyLcdStates = {};
        components.filter(c => c.type?.startsWith("lcd")).forEach(c => {
            standbyLcdStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0 };
        });

        const standbyServoStates = {};
        components.filter(c => c.type === "servo-sg90").forEach(c => {
            standbyServoStates[c.id] = { isPowered: false, voltage: 0, currentMa: 0 };
        });

        const standbyMcuStates = {};
        arduinoBoards.forEach(b => { standbyMcuStates[b.id] = { isPowered: false, d13High: false, pins: {} }; });
        esp32Boards.forEach(b => { standbyMcuStates[b.id] = { isPowered: false, d2High: false, pins: {} }; });
        rpiPicoBoards.forEach(b => { standbyMcuStates[b.id] = { isPowered: false, gp25High: false, pins: {} }; });

        const standbyWireStates = {};
        wires.forEach(w => {
            standbyWireStates[w.id] = { hasCurrent: false };
        });

        const standbyResistorStates = {};
        components.filter(c => c.type === "resistor").forEach(c => {
            standbyResistorStates[c.id] = { isPowered: false, isConducting: false, current: 0, voltage: 0 };
        });

        const standbyCapacitorStates = {};
        components.filter(c => c.type === "capacitor-ceramic" || c.type === "capacitor-electrolytic").forEach(c => {
            standbyCapacitorStates[c.id] = { isPowered: false, isDischarging: false, voltage: 0 };
        });

        return {
            isSimulating: false,
            supplyVoltage: batteries[0]?.voltage || 0,
            ledStates: standbyLedStates,
            resistorStates: standbyResistorStates,
            capacitorStates: standbyCapacitorStates,
            batteryStates: standbyBatteryStates,
            buzzerStates: standbyBuzzerStates,
            motorStates: standbyMotorStates,
            sensorStates: standbySensorStates,
            icStates: standbyIcStates,
            lcdStates: standbyLcdStates,
            servoStates: standbyServoStates,
            dmmStates,
            wireStates: standbyWireStates,
            mcuStates: standbyMcuStates,
            logs: [{ time: "0.00s", type: "info", text: "Simulation standby. Press Play to start simulation." }]
        };
    }

    // 7. Solve MCU Boards (Arduino Uno & ESP32 DevKit & Raspberry Pi Pico)
    const resolvedMcuStates = {};
    arduinoBoards.forEach((b) => {
        const pinInputs = {};
        const gndNode = dsu.find(`POWER_SOURCE_GND_ard_${b.id}`);
        const allArdPins = b.type === "arduino-mega" ? [
            ...(ARDUINO_MEGA_PINS.digitalHigh || []),
            ...(ARDUINO_MEGA_PINS.digitalLow || []),
            ...(ARDUINO_MEGA_PINS.communication || []),
            ...(ARDUINO_MEGA_PINS.power || []),
            ...(ARDUINO_MEGA_PINS.analog || []),
            ...(ARDUINO_MEGA_PINS.dualDigital || [])
        ] : b.type === "arduino-nano" ? [
            ...(ARDUINO_NANO_PINS.topRow || []),
            ...(ARDUINO_NANO_PINS.botRow || [])
        ] : [
            ...(ARDUINO_PINS.digitalHigh || []),
            ...(ARDUINO_PINS.digitalLow || []),
            ...(ARDUINO_PINS.power || []),
            ...(ARDUINO_PINS.analog || [])
        ];

        allArdPins.forEach(pin => {
            if (!pin.isGpio && !pin.isAnalog) return;
            const pinNum = String(pin.pinNum);
            const mode = mcuStates?.[b.id]?.modes?.[pinNum];
            if (mode === "OUTPUT") {
                const drivenVal = mcuStates?.[b.id]?.pins?.[pinNum];
                const val = drivenVal != null ? (drivenVal ? 1 : 0) : 0;
                pinInputs[pinNum] = val;
                if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = val;
                return;
            }

            const pNode = dsu.find(`ARD_PIN_${b.id}_${pinNum}`);
            const isPos = posNodes.some(pn => dsu.find(pn) === pNode);
            const pSrc = !isPos ? findActivePowerSourceForLoad(pNode, gndNode) : null;
            const hasForwardVoltage = isPos || (pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 2.0);
            const isGnd = gndNodes.some(gn => dsu.find(gn) === pNode) || pNode === gndNode;

            let level;
            if (hasForwardVoltage) {
                level = 1;
            } else if (isGnd) {
                level = 0;
            } else if (mode === "INPUT_PULLUP") {
                level = 1;
            } else {
                level = 0;
            }
            pinInputs[pinNum] = level;
            if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = level;
        });

        resolvedMcuStates[b.id] = {
            isPowered: true,
            d13High: mcuStates?.[b.id]?.d13High ?? true,
            pins: mcuStates?.[b.id]?.pins || { 13: 1 },
            pinInputs,
            modes: mcuStates?.[b.id]?.modes || {},
            txrxActive: Boolean(mcuStates?.[b.id]?.txrxActive || mcuStates?.[b.id]?.serialActive)
        };
    });
    esp32Boards.forEach((b) => {
        const pinInputs = {};
        const gndNode = dsu.find(`POWER_SOURCE_GND_esp_${b.id}`);
        const allEspPins = [
            ...(ESP32_PINS.leftCol || []),
            ...(ESP32_PINS.rightCol || [])
        ];

        allEspPins.forEach(pin => {
            if (!pin.isGpio && !pin.isAnalog) return;
            const pinNum = String(pin.pinNum);
            const mode = mcuStates?.[b.id]?.modes?.[pinNum];
            if (mode === "OUTPUT") {
                const drivenVal = mcuStates?.[b.id]?.pins?.[pinNum];
                const val = drivenVal != null ? (drivenVal ? 1 : 0) : 0;
                pinInputs[pinNum] = val;
                if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = val;
                return;
            }

            const pNode = dsu.find(`ESP_PIN_${b.id}_${pinNum}`);
            const isPos = posNodes.some(pn => dsu.find(pn) === pNode);
            const pSrc = !isPos ? findActivePowerSourceForLoad(pNode, gndNode) : null;
            const hasForwardVoltage = isPos || (pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 1.8);
            const isGnd = gndNodes.some(gn => dsu.find(gn) === pNode) || pNode === gndNode;

            let level;
            if (hasForwardVoltage) {
                level = 1;
            } else if (isGnd) {
                level = 0;
            } else if (mode === "INPUT_PULLUP") {
                level = 1;
            } else {
                level = 0;
            }
            pinInputs[pinNum] = level;
            if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = level;
        });

        resolvedMcuStates[b.id] = {
            isPowered: true,
            d2High: mcuStates?.[b.id]?.d2High ?? true,
            pins: mcuStates?.[b.id]?.pins || { 2: 1 },
            pinInputs,
            modes: mcuStates?.[b.id]?.modes || {},
            txrxActive: Boolean(mcuStates?.[b.id]?.txrxActive || mcuStates?.[b.id]?.serialActive)
        };
    });
    rpiPicoBoards.forEach((b) => {
        const pinInputs = {};
        const gndNode = dsu.find(`POWER_SOURCE_GND_pico_${b.id}`);
        const allPicoPins = [
            ...(RPI_PICO_PINS.leftCol || []),
            ...(RPI_PICO_PINS.rightCol || [])
        ];

        allPicoPins.forEach(pin => {
            if (!pin.isGpio && !pin.isAnalog) return;
            const pinNum = String(pin.pinNum);
            const mode = mcuStates?.[b.id]?.modes?.[pinNum];
            if (mode === "OUTPUT") {
                const drivenVal = mcuStates?.[b.id]?.pins?.[pinNum];
                const val = drivenVal != null ? (drivenVal ? 1 : 0) : 0;
                pinInputs[pinNum] = val;
                if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = val;
                return;
            }

            const pNode = dsu.find(`PICO_PIN_${b.id}_${pinNum}`);
            const isPos = posNodes.some(pn => dsu.find(pn) === pNode);
            const pSrc = !isPos ? findActivePowerSourceForLoad(pNode, gndNode) : null;
            const hasForwardVoltage = isPos || (pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 1.8);
            const isGnd = gndNodes.some(gn => dsu.find(gn) === pNode) || pNode === gndNode;

            let level;
            if (hasForwardVoltage) {
                level = 1;
            } else if (isGnd) {
                level = 0;
            } else if (mode === "INPUT_PULLUP") {
                level = 1;
            } else {
                level = 0;
            }
            pinInputs[pinNum] = level;
            if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = level;
        });

        const raw = mcuStates?.[b.id] || {};
        const gp25 = raw.pins?.["25"] === 1 || raw.gp25High;
        resolvedMcuStates[b.id] = {
            isPowered: true,
            gp25High: gp25 ?? true,
            pins: raw.pins || { 25: 1 },
            pinInputs,
            modes: mcuStates?.[b.id]?.modes || {},
            txrxActive: Boolean(raw.txrxActive || raw.serialActive)
        };
    });

    // 7d. Solve ESP8266 NodeMCU Boards
    esp8266Boards.forEach((b) => {
        const pinInputs = {};
        const gndNode = dsu.find(`POWER_SOURCE_GND_esp8266_${b.id}`);
        const allEsp8266Pins = [
            ...(ESP8266_NODEMCU_PINS.topRow || []),
            ...(ESP8266_NODEMCU_PINS.botRow || [])
        ];

        allEsp8266Pins.forEach(pin => {
            if (!pin.isGpio && !pin.isAnalog && !pin.isD4 && !pin.pinNum) return;
            const pinNum = String(pin.pinNum || pin.name);
            const mode = mcuStates?.[b.id]?.modes?.[pinNum];
            if (mode === "OUTPUT") {
                const drivenVal = mcuStates?.[b.id]?.pins?.[pinNum];
                const val = drivenVal != null ? (drivenVal ? 1 : 0) : 0;
                pinInputs[pinNum] = val;
                if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = val;
                return;
            }

            const pNode = dsu.find(`ESP8266_PIN_${b.id}_${pinNum}`);
            const isPos = posNodes.some(pn => dsu.find(pn) === pNode);
            const pSrc = !isPos ? findActivePowerSourceForLoad(pNode, gndNode) : null;
            const hasForwardVoltage = isPos || (pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 1.8);
            const isGnd = gndNodes.some(gn => dsu.find(gn) === pNode) || pNode === gndNode;

            let level;
            if (hasForwardVoltage) {
                level = 1;
            } else if (isGnd) {
                level = 0;
            } else if (mode === "INPUT_PULLUP") {
                level = 1;
            } else {
                level = 0;
            }
            pinInputs[pinNum] = level;
            if (pin.name && pin.name !== pinNum) pinInputs[pin.name] = level;
        });

        const raw = mcuStates?.[b.id] || {};
        const isD4High = raw.pins?.["2"] === 1 || raw.pins?.["D4"] === 1 || raw.pins?.["16"] === 1 || raw.pins?.["D0"] === 1 || raw.d4High || raw.d2High;
        resolvedMcuStates[b.id] = {
            isPowered: true,
            d4High: Boolean(isD4High),
            d2High: Boolean(isD4High),
            pins: raw.pins || {},
            pinInputs,
            modes: mcuStates?.[b.id]?.modes || {},
            txrxActive: Boolean(raw.txrxActive || raw.serialActive)
        };
    });

    customMcuBoards.forEach((b) => {
        const pinInputs = {};
        const gndNode = dsu.find(`POWER_SOURCE_GND_custom_${b.id}`);
        const allPins = CUSTOM_BOARD_PIN_MAP[b.type] || [];

        allPins.forEach(pin => {
            if (!pin.isGpio && !pin.isAnalog && !pin.pinNum) return;
            const pinNum = String(pin.pinNum || pin.name);
            const pinName = pin.name ? String(pin.name) : pinNum;
            const mode = mcuStates?.[b.id]?.modes?.[pinNum] || mcuStates?.[b.id]?.modes?.[pinName];
            if (mode === "OUTPUT") {
                const drivenVal = mcuStates?.[b.id]?.pins?.[pinNum] ?? mcuStates?.[b.id]?.pins?.[pinName];
                const val = drivenVal != null ? (drivenVal ? 1 : 0) : 0;
                pinInputs[pinNum] = val;
                if (pinName !== pinNum) pinInputs[pinName] = val;
                return;
            }

            const pNode = dsu.find(`CUSTOM_PIN_${b.id}_${pinNum}`);
            const isPos = posNodes.some(pn => dsu.find(pn) === pNode);
            const pSrc = !isPos ? findActivePowerSourceForLoad(pNode, gndNode) : null;
            const hasForwardVoltage = isPos || (pSrc && pSrc.polarity === "forward" && pSrc.voltage >= 1.8);
            const isGnd = gndNodes.some(gn => dsu.find(gn) === pNode) || pNode === gndNode;

            let level;
            if (hasForwardVoltage) {
                level = 1;
            } else if (isGnd) {
                level = 0;
            } else if (mode === "INPUT_PULLUP") {
                level = 1;
            } else {
                level = 0;
            }
            pinInputs[pinNum] = level;
            if (pinName !== pinNum) pinInputs[pinName] = level;
        });

        const raw = mcuStates?.[b.id] || {};
        const isD13High = raw.pins?.["13"] === 1 || raw.d13High;
        resolvedMcuStates[b.id] = {
            isPowered: true,
            d13High: Boolean(isD13High),
            d2High: raw.pins?.["2"] === 1 || raw.d2High,
            pins: raw.pins || {},
            pinInputs,
            modes: mcuStates?.[b.id]?.modes || {},
            txrxActive: Boolean(raw.txrxActive || raw.serialActive)
        };
    });

    // 8. Calculate Real Wire Currents (Only animate when real current is flowing!)
    const conductingNodes = new Set();

    // A. Active Batteries (discharging through load, short-circuited, or connected to active components)
    batteries.forEach(b => {
        const state = batteryStates[b.id];
        const isThisBatterySource = (srcId) => {
            if (batteries.length === 1) return true;
            if (!srcId) return false;
            return srcId === b.id || srcId === `battery_${b.id}` || srcId === `battery_${b.id}_pos` || String(srcId).includes(b.id);
        };
        const hasActiveLoad = Object.values(ledStates).some(l => (l.isOn || l.isOverloaded) && isThisBatterySource(l.powerSourceId)) ||
                              Object.values(motorStates).some(m => m.isSpinning && isThisBatterySource(m.powerSourceId)) ||
                              Object.values(buzzerStates).some(bz => bz.isBeeping && isThisBatterySource(bz.powerSourceId)) ||
                              Object.values(sensorStates).some(s => s.isPowered && isThisBatterySource(s.powerSourceId)) ||
                              Object.values(icStates).some(ic => ic.isPowered && isThisBatterySource(ic.powerSourceId)) ||
                              Object.values(lcdStates).some(lcd => lcd.isPowered && isThisBatterySource(lcd.powerSourceId)) ||
                              Object.values(servoStates).some(sv => sv.isPowered && isThisBatterySource(sv.powerSourceId));

        if (state && (state.isDischarging || state.isShortCircuit || (state.currentMa > 0.05) || hasActiveLoad)) {
            const posRoot = dsu.find(`POWER_SOURCE_POS_${b.id}`);
            const gndRoot = dsu.find(`POWER_SOURCE_GND_${b.id}`);
            conductingNodes.add(posRoot);
            conductingNodes.add(gndRoot);

            const rotRad = ((b.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            let p1, p2;
            if (b.type === "battery-9v") {
                p1 = { x: Math.round(b.x + 24 * cos - (-14) * sin), y: Math.round(b.y + 24 * sin + (-14) * cos) };
                p2 = { x: Math.round(b.x + 72 * cos - (-14) * sin), y: Math.round(b.y + 72 * sin + (-14) * cos) };
            } else if (b.type === "battery-aa" || b.type === "battery-aaa") {
                const count = b.cells || (b.voltage === 1.5 ? 1 : b.voltage === 6 ? 4 : b.voltage === 4.5 ? 3 : 2);
                const caseW = count === 1 ? 64 : count === 4 ? 176 : count === 3 ? 140 : 96;
                p1 = { x: Math.round(b.x + (caseW - 20) * cos - (-14) * sin), y: Math.round(b.y + (caseW - 20) * sin + (-14) * cos) };
                p2 = { x: Math.round(b.x + 20 * cos - (-14) * sin), y: Math.round(b.y + 20 * sin + (-14) * cos) };
            } else if (b.type === "solar-panel") {
                p1 = { x: Math.round(b.x + 96 * cos), y: Math.round(b.y + 96 * sin) };
                p2 = { x: Math.round(b.x + 128 * cos), y: Math.round(b.y + 128 * sin) };
            } else {
                p1 = { x: Math.round(b.x + 16 * cos - 32 * sin), y: Math.round(b.y + 16 * sin + 32 * cos) };
                p2 = { x: Math.round(b.x + 48 * cos - 32 * sin), y: Math.round(b.y + 48 * sin + 32 * cos) };
            }
            conductingNodes.add(dsu.find(getElectricalNode(p1.x, p1.y)));
            conductingNodes.add(dsu.find(getElectricalNode(p2.x, p2.y)));
        }
    });

    // B. Active MCU Power Rails & Output GPIOs
    arduinoBoards.forEach(b => {
        conductingNodes.add(dsu.find(`POWER_SOURCE_GND_ard_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_ard5V_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_ard3V3_${b.id}`));
        if (resolvedMcuStates[b.id]?.d13High) {
            conductingNodes.add(dsu.find(`POWER_SOURCE_POS_ardD13_${b.id}`));
        }
        if (resolvedMcuStates[b.id]?.pins) {
            for (const pinNum in resolvedMcuStates[b.id].pins) {
                if (resolvedMcuStates[b.id].pins[pinNum] === 1) {
                    conductingNodes.add(dsu.find(`POWER_SOURCE_POS_ard_${b.id}_${pinNum}`));
                }
            }
        }
    });

    esp32Boards.forEach(b => {
        conductingNodes.add(dsu.find(`POWER_SOURCE_GND_esp_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp3V3_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp5V_${b.id}`));
        if (resolvedMcuStates[b.id]?.d2High) {
            conductingNodes.add(dsu.find(`POWER_SOURCE_POS_espD2_${b.id}`));
        }
        if (resolvedMcuStates[b.id]?.pins) {
            for (const pinNum in resolvedMcuStates[b.id].pins) {
                if (resolvedMcuStates[b.id].pins[pinNum] === 1) {
                    conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp_${b.id}_${pinNum}`));
                }
            }
        }
    });

    rpiPicoBoards.forEach(b => {
        conductingNodes.add(dsu.find(`POWER_SOURCE_GND_pico_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_pico3V3_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_pico5V_${b.id}`));
        if (resolvedMcuStates[b.id]?.gp25High) {
            conductingNodes.add(dsu.find(`POWER_SOURCE_POS_pico_${b.id}_25`));
        }
        if (resolvedMcuStates[b.id]?.pins) {
            for (const pinNum in resolvedMcuStates[b.id].pins) {
                if (resolvedMcuStates[b.id].pins[pinNum] === 1) {
                    conductingNodes.add(dsu.find(`POWER_SOURCE_POS_pico_${b.id}_${pinNum}`));
                }
            }
        }
    });

    esp8266Boards.forEach(b => {
        conductingNodes.add(dsu.find(`POWER_SOURCE_GND_esp8266_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp8266_3V3_${b.id}`));
        conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp8266_5V_${b.id}`));
        if (resolvedMcuStates[b.id]?.d4High) {
            conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp8266_D4_${b.id}`));
        }
        if (resolvedMcuStates[b.id]?.pins) {
            for (const pinNum in resolvedMcuStates[b.id].pins) {
                if (resolvedMcuStates[b.id].pins[pinNum] === 1) {
                    conductingNodes.add(dsu.find(`POWER_SOURCE_POS_esp8266_${b.id}_${pinNum}`));
                }
            }
        }
    });

    // C. Active LEDs
    Object.entries(ledStates).forEach(([ledId, state]) => {
        if (state.isOn || state.isOverloaded || (state.currentMa > 0)) {
            const comp = components.find(c => c.id === ledId);
            if (comp) {
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                const anodeRoot = dsu.find(getElectricalNode(comp.x, comp.y));
                const cathX = Math.round(comp.x + 16 * cos);
                const cathY = Math.round(comp.y + 16 * sin);
                const cathodeRoot = dsu.find(getElectricalNode(cathX, cathY));
                conductingNodes.add(anodeRoot);
                conductingNodes.add(cathodeRoot);
            }
        }
    });

    // D. Active Buzzers
    Object.entries(buzzerStates).forEach(([buzId, state]) => {
        if (state.isBeeping || (state.currentMa > 0)) {
            const comp = components.find(c => c.id === buzId);
            if (comp) {
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                const pPos = { x: Math.round(comp.x - 32 * sin), y: Math.round(comp.y + 32 * cos) };
                const pNeg = { x: Math.round(comp.x + 16 * cos - 32 * sin), y: Math.round(comp.y + 16 * sin + 32 * cos) };
                conductingNodes.add(dsu.find(getElectricalNode(pPos.x, pPos.y)));
                conductingNodes.add(dsu.find(getElectricalNode(pNeg.x, pNeg.y)));
            }
        }
    });

    // D2. Active Motors
    Object.entries(motorStates).forEach(([motId, state]) => {
        if (state.isSpinning || (state.currentMa > 0)) {
            const mComp = components.find(c => c.id === motId);
            if (mComp) {
                conductingNodes.add(dsu.find(getElectricalNode(mComp.x, mComp.y)));
                const rotRad = ((mComp.rotation || 0) * Math.PI) / 180;
                const pNegX = Math.round(mComp.x + 48 * Math.cos(rotRad));
                const pNegY = Math.round(mComp.y + 48 * Math.sin(rotRad));
                conductingNodes.add(dsu.find(getElectricalNode(pNegX, pNegY)));
            }
        }
    });

    // D3. Active Sensors & Modules
    Object.entries(sensorStates).forEach(([sId, state]) => {
        if (state.isPowered) {
            const comp = components.find(c => c.id === sId);
            if (comp) {
                conductingNodes.add(dsu.find(getElectricalNode(comp.x, comp.y)));
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                const gndDist = comp.type === "sensor-pir" ? 32 : (comp.type === "sensor-temp" ? 32 : 48);
                const gndX = Math.round(comp.x + gndDist * Math.cos(rotRad));
                const gndY = Math.round(comp.y + gndDist * Math.sin(rotRad));
                conductingNodes.add(dsu.find(getElectricalNode(gndX, gndY)));
                if (comp.type === "sensor-pir" && state.isMotion) {
                    const outX = Math.round(comp.x + 16 * Math.cos(rotRad));
                    const outY = Math.round(comp.y + 16 * Math.sin(rotRad));
                    conductingNodes.add(dsu.find(getElectricalNode(outX, outY)));
                }
            }
        }
    });

    // D4. Active DIP Logic ICs & Motor Drivers
    Object.entries(icStates).forEach(([icId, state]) => {
        if (state.isPowered) {
            const comp = components.find(c => c.id === icId);
            if (comp) {
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                if (comp.type === "module-l298n") {
                    conductingNodes.add(dsu.find(getElectricalNode(comp.x + 10 * cos - 82 * sin, comp.y + 10 * sin + 82 * cos)));
                    conductingNodes.add(dsu.find(getElectricalNode(comp.x + 10 * cos - 50 * sin, comp.y + 10 * sin + 50 * cos)));
                    conductingNodes.add(dsu.find(getElectricalNode(comp.x + 10 * cos - 114 * sin, comp.y + 10 * sin + 114 * cos)));
                    return;
                }
                if (comp.type === "shield-l293d") {
                    conductingNodes.add(dsu.find(getElectricalNode(comp.x + 48 * cos - 12 * sin, comp.y + 48 * sin + 12 * cos)));
                    conductingNodes.add(dsu.find(getElectricalNode(comp.x + 32 * cos - 12 * sin, comp.y + 32 * sin + 12 * cos)));
                    return;
                }

                const is16 = comp.type === "ic-l293d" || (comp.modelNumber || "").includes("L293") || (comp.name || "").includes("L293");

                // Logic VCC pin is at Pin 14 (lx=0, ly=0) for DIP-14 or Pin 16 (lx=0, ly=0) for DIP-16
                conductingNodes.add(dsu.find(getElectricalNode(comp.x, comp.y)));

                // GND pins
                if (is16) {
                    // Pins 4, 5 at Y=32; Pins 12, 13 at Y=0
                    const gndPins = [{ lx: 48, ly: 32 }, { lx: 64, ly: 32 }, { lx: 64, ly: 0 }, { lx: 48, ly: 0 }];
                    gndPins.forEach(gp => {
                        const gx = Math.round(comp.x + gp.lx * cos - gp.ly * sin);
                        const gy = Math.round(comp.y + gp.lx * sin + gp.ly * cos);
                        conductingNodes.add(dsu.find(getElectricalNode(gx, gy)));
                    });
                    // Motor VCC2 at Pin 8 (112, 32)
                    const vcc2X = Math.round(comp.x + 112 * cos - 32 * sin);
                    const vcc2Y = Math.round(comp.y + 112 * sin + 32 * cos);
                    conductingNodes.add(dsu.find(getElectricalNode(vcc2X, vcc2Y)));
                } else {
                    const gndX = Math.round(comp.x + 96 * cos - 32 * sin);
                    const gndY = Math.round(comp.y + 96 * sin + 32 * cos);
                    conductingNodes.add(dsu.find(getElectricalNode(gndX, gndY)));
                }

                if (state.outputs) {
                    const pinOffsetsMap = is16 ? {
                        1: { lx: 0, ly: 32 }, 2: { lx: 16, ly: 32 }, 3: { lx: 32, ly: 32 }, 4: { lx: 48, ly: 32 },
                        5: { lx: 64, ly: 32 }, 6: { lx: 80, ly: 32 }, 7: { lx: 96, ly: 32 }, 8: { lx: 112, ly: 32 },
                        9: { lx: 112, ly: 0 }, 10: { lx: 96, ly: 0 }, 11: { lx: 80, ly: 0 }, 12: { lx: 64, ly: 0 },
                        13: { lx: 48, ly: 0 }, 14: { lx: 32, ly: 0 }, 15: { lx: 16, ly: 0 }, 16: { lx: 0, ly: 0 }
                    } : {
                        1: { lx: 0, ly: 32 }, 2: { lx: 16, ly: 32 }, 3: { lx: 32, ly: 32 },
                        4: { lx: 48, ly: 32 }, 5: { lx: 64, ly: 32 }, 6: { lx: 80, ly: 32 },
                        7: { lx: 96, ly: 32 }, 8: { lx: 96, ly: 0 }, 9: { lx: 80, ly: 0 },
                        10: { lx: 64, ly: 0 }, 11: { lx: 48, ly: 0 }, 12: { lx: 32, ly: 0 },
                        13: { lx: 16, ly: 0 }, 14: { lx: 0, ly: 0 }
                    };
                    Object.entries(state.outputs).forEach(([pNum, val]) => {
                        if (val) {
                            const off = pinOffsetsMap[Number(pNum)];
                            if (off) {
                                const px = Math.round(comp.x + off.lx * cos - off.ly * sin);
                                const py = Math.round(comp.y + off.lx * sin + off.ly * cos);
                                conductingNodes.add(dsu.find(getElectricalNode(px, py)));
                            }
                        }
                    });
                }
            }
        }
    });

    // D5. Active LCDs
    Object.entries(lcdStates).forEach(([lcdId, state]) => {
        if (state.isPowered) {
            const comp = components.find(c => c.id === lcdId);
            if (comp) {
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                const gndX = Math.round(comp.x + 16 * Math.cos(rotRad) - (-10) * Math.sin(rotRad));
                const gndY = Math.round(comp.y + 16 * Math.sin(rotRad) + (-10) * Math.cos(rotRad));
                const vccX = Math.round(comp.x + 32 * Math.cos(rotRad) - (-10) * Math.sin(rotRad));
                const vccY = Math.round(comp.y + 32 * Math.sin(rotRad) + (-10) * Math.cos(rotRad));
                conductingNodes.add(dsu.find(getElectricalNode(gndX, gndY)));
                conductingNodes.add(dsu.find(getElectricalNode(vccX, vccY)));
            }
        }
    });

    // D6. Active Servos
    Object.entries(servoStates).forEach(([srvId, state]) => {
        if (state.isPowered) {
            const comp = components.find(c => c.id === srvId);
            if (comp) {
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                conductingNodes.add(dsu.find(getElectricalNode(comp.x, comp.y)));
                const pos5X = Math.round(comp.x + 16 * Math.cos(rotRad));
                const pos5Y = Math.round(comp.y + 16 * Math.sin(rotRad));
                conductingNodes.add(dsu.find(getElectricalNode(pos5X, pos5Y)));
            }
        }
    });

    // E. Transitive Conduction Propagation through Resistors, Potentiometers & Switches
    for (let pass = 0; pass < 6; pass++) {
        let changed = false;
        resistors.forEach(r => {
            const r1 = dsu.find(r.node1);
            const r2 = dsu.find(r.node2);
            if (conductingNodes.has(r1) && !conductingNodes.has(r2)) {
                conductingNodes.add(r2);
                changed = true;
            } else if (conductingNodes.has(r2) && !conductingNodes.has(r1)) {
                conductingNodes.add(r1);
                changed = true;
            }
        });
        components.filter(c => c.type === "potentiometer").forEach(p => {
            const rotRad = ((p.rotation || 0) * Math.PI) / 180;
            const cos = Math.cos(rotRad);
            const sin = Math.sin(rotRad);
            const n1 = dsu.find(getElectricalNode(Math.round(p.x - 48 * sin), Math.round(p.y + 48 * cos)));
            const nW = dsu.find(getElectricalNode(Math.round(p.x + 16 * cos - 48 * sin), Math.round(p.y + 16 * sin + 48 * cos)));
            const n2 = dsu.find(getElectricalNode(Math.round(p.x + 32 * cos - 48 * sin), Math.round(p.y + 32 * sin + 48 * cos)));
            if (conductingNodes.has(n1) || conductingNodes.has(nW) || conductingNodes.has(n2)) {
                if (!conductingNodes.has(n1)) { conductingNodes.add(n1); changed = true; }
                if (!conductingNodes.has(nW)) { conductingNodes.add(nW); changed = true; }
                if (!conductingNodes.has(n2)) { conductingNodes.add(n2); changed = true; }
            }
        });
        if (!changed) break;
    }

    // Calculate electron flow direction (strictly from Negative / 0V GND to Positive / VCC / GPIO HIGH)
    const gndPoints = [];
    const posPoints = [];

    // 1. Batteries
    batteries.forEach(b => {
        const rot = ((b.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        let posLocalX = 72, posLocalY = -14;
        let negLocalX = 24, negLocalY = -14;
        if (b.type === "battery-aa" || b.type === "battery-aaa") {
            const cellCount = b.cells || (b.voltage === 1.5 ? 1 : b.voltage === 6 ? 4 : b.voltage === 4.5 ? 3 : 2);
            const totalWidth = cellCount === 1 ? 64 : cellCount === 4 ? 176 : cellCount === 3 ? 140 : 96;
            posLocalX = totalWidth - 20;
            negLocalX = 20;
        } else if (b.type === "battery-coin") {
            posLocalX = 48; posLocalY = 32;
            negLocalX = 16; negLocalY = 32;
        } else if (b.type === "dc-supply") {
            posLocalX = 116; posLocalY = 98;
            negLocalX = 132; negLocalY = 98;
        }
        posPoints.push({ x: b.x + posLocalX * cos - posLocalY * sin, y: b.y + posLocalX * sin + posLocalY * cos });
        gndPoints.push({ x: b.x + negLocalX * cos - negLocalY * sin, y: b.y + negLocalX * sin + negLocalY * cos });
    });

    // 2. Arduino Boards
    arduinoBoards.forEach(b => {
        const rot = ((b.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        const allArdPins = b.type === "arduino-mega" ? [
            ...ARDUINO_MEGA_PINS.digitalHigh, ...ARDUINO_MEGA_PINS.digitalLow, ...ARDUINO_MEGA_PINS.power
        ] : b.type === "arduino-nano" ? [
            ...ARDUINO_NANO_PINS.topRow, ...ARDUINO_NANO_PINS.botRow
        ] : [
            ...ARDUINO_PINS.digitalHigh, ...ARDUINO_PINS.digitalLow, ...ARDUINO_PINS.power
        ];
        allArdPins.forEach(pin => {
            const pt = { x: b.x + pin.x * cos - pin.y * sin, y: b.y + pin.x * sin + pin.y * cos };
            if (pin.isGnd) gndPoints.push(pt);
            else if (pin.is5V || pin.is3V3 || pin.name === "5V" || pin.name === "3.3V") posPoints.push(pt);
            else if (pin.isD13 && resolvedMcuStates[b.id]?.d13High) posPoints.push(pt);
            else if (pin.isGpio && resolvedMcuStates[b.id]?.pins?.[String(pin.pinNum)] === 1) posPoints.push(pt);
        });
    });

    // 3. ESP32 Boards
    esp32Boards.forEach(b => {
        const rot = ((b.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        [...ESP32_PINS.leftCol, ...ESP32_PINS.rightCol].forEach(pin => {
            const pt = { x: b.x + pin.x * cos - pin.y * sin, y: b.y + pin.x * sin + pin.y * cos };
            if (pin.isGnd) gndPoints.push(pt);
            else if (pin.is5V || pin.is3V3 || pin.name === "VIN" || pin.name === "3V3") posPoints.push(pt);
            else if (pin.isD2 && resolvedMcuStates[b.id]?.d2High) posPoints.push(pt);
            else if (pin.isGpio && resolvedMcuStates[b.id]?.pins?.[String(pin.pinNum)] === 1) posPoints.push(pt);
        });
    });

    // 4. RPi Pico Boards
    rpiPicoBoards.forEach(b => {
        const rot = ((b.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        [...RPI_PICO_PINS.leftCol, ...RPI_PICO_PINS.rightCol].forEach(pin => {
            const pt = { x: b.x + pin.x * cos - pin.y * sin, y: b.y + pin.x * sin + pin.y * cos };
            if (pin.isGnd) gndPoints.push(pt);
            else if (pin.name === "VBUS" || pin.name === "VSYS" || pin.is3V3 || pin.name === "3V3") posPoints.push(pt);
            else if (pin.isGpio && mcuStates?.[b.id]?.pins?.[String(pin.pinNum)] === 1) posPoints.push(pt);
        });
    });

    // 4b. ESP8266 NodeMCU Boards
    esp8266Boards.forEach(b => {
        const rot = ((b.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        [...ESP8266_NODEMCU_PINS.topRow, ...ESP8266_NODEMCU_PINS.botRow].forEach(pin => {
            const pt = { x: b.x + pin.x * cos - pin.y * sin, y: b.y + pin.x * sin + pin.y * cos };
            if (pin.isGnd) gndPoints.push(pt);
            else if (pin.is5V || pin.is3V3 || pin.name === "VIN" || pin.name === "3V3" || pin.name === "VU") posPoints.push(pt);
            else if (pin.isD4 && resolvedMcuStates[b.id]?.d4High) posPoints.push(pt);
            else if (pin.isGpio && resolvedMcuStates[b.id]?.pins?.[String(pin.pinNum)] === 1) posPoints.push(pt);
        });
    });

    // 5. Active DIP Logic ICs & Motor Drivers (Outputs & GND points for electron direction)
    Object.entries(icStates).forEach(([icId, state]) => {
        if (state.isPowered) {
            const comp = components.find(c => c.id === icId);
            if (comp) {
                const rotRad = ((comp.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                if (comp.type === "module-l298n") {
                    gndPoints.push({ x: Math.round(comp.x + 10 * cos - 82 * sin), y: Math.round(comp.y + 10 * sin + 82 * cos) });
                    if (state.directionA === "fwd") {
                        posPoints.push({ x: Math.round(comp.x + 136 * cos - 10 * sin), y: Math.round(comp.y + 136 * sin + 10 * cos) });
                    } else if (state.directionA === "rev") {
                        posPoints.push({ x: Math.round(comp.x + 166 * cos - 10 * sin), y: Math.round(comp.y + 166 * sin + 10 * cos) });
                    }
                    if (state.directionB === "fwd") {
                        posPoints.push({ x: Math.round(comp.x + 136 * cos - 160 * sin), y: Math.round(comp.y + 136 * sin + 160 * cos) });
                    } else if (state.directionB === "rev") {
                        posPoints.push({ x: Math.round(comp.x + 166 * cos - 160 * sin), y: Math.round(comp.y + 166 * sin + 160 * cos) });
                    }
                    return;
                }
                if (comp.type === "shield-l293d") {
                    gndPoints.push({ x: Math.round(comp.x + 48 * cos - 12 * sin), y: Math.round(comp.y + 48 * sin + 12 * cos) });
                    return;
                }

                const is16 = comp.type === "ic-l293d" || (comp.modelNumber || "").includes("L293") || (comp.name || "").includes("L293");
                const pinOffsetsMap = is16 ? pinOffsets16 : pinOffsets14;

                // GND point
                if (is16) {
                    const gndPins = [{ lx: 48, ly: 32 }, { lx: 64, ly: 32 }, { lx: 64, ly: 0 }, { lx: 48, ly: 0 }];
                    gndPins.forEach(gp => {
                        gndPoints.push({ x: Math.round(comp.x + gp.lx * cos - gp.ly * sin), y: Math.round(comp.y + gp.lx * sin + gp.ly * cos) });
                    });
                } else {
                    gndPoints.push({ x: Math.round(comp.x + 96 * cos - 32 * sin), y: Math.round(comp.y + 96 * sin + 32 * cos) });
                }

                // Output points: if HIGH, flow originates toward load; if LOW, acts as ground sink
                if (state.outputs) {
                    Object.entries(state.outputs).forEach(([pNum, val]) => {
                        const off = pinOffsetsMap[Number(pNum)];
                        if (off) {
                            const pt = { x: Math.round(comp.x + off.lx * cos - off.ly * sin), y: Math.round(comp.y + off.lx * sin + off.ly * cos) };
                            if (val) {
                                posPoints.push(pt);
                            } else {
                                gndPoints.push(pt);
                            }
                        }
                    });
                }
            }
        }
    });

    const wireStates = {};
    wires.forEach(w => {
        if (!w.points || w.points.length < 2) return;
        const pStart = w.points[0];
        const pEnd = w.points[w.points.length - 1];
        const startRoot = dsu.find(`WIRE_${w.id}_START`);
        const endRoot = dsu.find(`WIRE_${w.id}_END`);
        const pStartRoot = dsu.find(getElectricalNode(pStart.x, pStart.y));
        const pEndRoot = dsu.find(getElectricalNode(pEnd.x, pEnd.y));

        const isConducting = isSimulating && conductingNodes.size > 0 && 
            (conductingNodes.has(startRoot) || conductingNodes.has(endRoot) ||
             conductingNodes.has(pStartRoot) || conductingNodes.has(pEndRoot));

        // Determine electron flow direction: negative to positive
        // Negative charge flows from Negative Power Source -> into Circuit -> back into Positive Power Source
        const isStartGnd = gndPoints.some(gp => Math.hypot(pStart.x - gp.x, pStart.y - gp.y) <= 22);
        const isEndGnd = gndPoints.some(gp => Math.hypot(pEnd.x - gp.x, pEnd.y - gp.y) <= 22);
        const isStartPos = posPoints.some(pp => Math.hypot(pStart.x - pp.x, pStart.y - pp.y) <= 22);
        const isEndPos = posPoints.some(pp => Math.hypot(pEnd.x - pp.x, pEnd.y - pp.y) <= 22);

        let direction = "forward";
        if (isStartGnd) {
            direction = "forward"; // flows away from GND start into load
        } else if (isEndGnd) {
            direction = "reverse"; // flows away from GND end into load
        } else if (isStartPos) {
            direction = "reverse"; // flows back into positive start
        } else if (isEndPos) {
            direction = "forward"; // flows back into positive end
        }

        wireStates[w.id] = {
            hasCurrent: Boolean(isConducting),
            direction
        };
    });

    // F0. Modified Nodal Analysis (MNA) Node Voltages & Branch Currents (used by resistors & diagnostics)
    let mnaSolution = { nodeVoltages: {}, sourceCurrents: {} };
    try {
        if (powerSources.length > 0 && (resistors.length > 0 || components.some(c => c.type?.startsWith("diode-")))) {
            const mnaGnd = dsu.find(powerSources[0].gndNode || gndNodes[0] || "0");
            const mnaRes = resistors
                .filter(r => r && r.node1 && r.node2)
                .map(r => ({ node1: dsu.find(r.node1), node2: dsu.find(r.node2), resistance: r.resistance || 220 }));
            const mnaSources = powerSources
                .filter(ps => ps && ps.posNode && ps.gndNode && dsu.find(ps.posNode) !== dsu.find(ps.gndNode))
                .map(ps => ({ id: ps.id, posNode: dsu.find(ps.posNode), gndNode: dsu.find(ps.gndNode), voltage: ps.voltage || 0 }));
            if (mnaSources.length > 0) {
                mnaSolution = solveMnaDc({ groundNode: mnaGnd, resistors: mnaRes, voltageSources: mnaSources });
            }
        }
    } catch (_) {}

    // F. Solve Resistor Operating States (Thermal Glow & Current Sensing)
    const resistorStates = {};
    components.filter(c => c.type === "resistor").forEach(c => {
        const resEntry = resistors.find(r => r.id === c.id);
        if (!resEntry) {
            resistorStates[c.id] = { isPowered: false, isConducting: false, current: 0, voltage: 0 };
            return;
        }
        const rN1 = dsu.find(resEntry.node1);
        const rN2 = dsu.find(resEntry.node2);

        let currentMa = 0;
        let isConducting = false;

        // 1. Prefer exact MNA branch voltage drop when available (handles series, parallel, dividers, MCUs, PSU, FGen)
        const v1 = mnaSolution?.nodeVoltages?.[rN1];
        const v2 = mnaSolution?.nodeVoltages?.[rN2];
        if (v1 != null && v2 != null && rN1 !== rN2) {
            const vDrop = Math.abs(v1 - v2);
            if (vDrop > 0.01) {
                currentMa = (vDrop / Math.max(resEntry.resistance, 1)) * 1000;
                isConducting = currentMa > 0.05;
            }
        }

        // 2. Fallback to direct power-source path check
        if (!isConducting) {
            const powerConn = findActivePowerSourceForLoad(rN1, rN2);
            if (powerConn && powerConn.voltage > 0 && rN1 !== rN2) {
                const totalR = Math.max(resEntry.resistance, 1) + (powerConn.seriesR || 0);
                currentMa = (powerConn.voltage / totalR) * 1000;
                isConducting = currentMa > 0.05;
            }
        }

        if (!isConducting) {
            for (const lId in ledStates) {
                if (ledStates[lId]?.isOn || ledStates[lId]?.isOverloaded) {
                    const ledComp = components.find(comp => comp.id === lId);
                    if (ledComp) {
                        const ledAnode = dsu.find(getElectricalNode(ledComp.x, ledComp.y));
                        const rot = ((ledComp.rotation || 0) * Math.PI) / 180;
                        const ledCathode = dsu.find(getElectricalNode(ledComp.x + Math.round(16 * Math.cos(rot)), ledComp.y + Math.round(16 * Math.sin(rot))));
                        if (rN1 === ledAnode || rN2 === ledAnode || rN1 === ledCathode || rN2 === ledCathode) {
                            currentMa = ledStates[lId].currentMa || 15;
                            isConducting = true;
                            break;
                        }
                    }
                }
            }
        }

        if (!isConducting && conductingNodes.has(rN1) && conductingNodes.has(rN2) && rN1 !== rN2) {
            isConducting = true;
            currentMa = 10;
        }

        const currentA = isConducting ? currentMa / 1000 : 0;
        const voltageDrop = isConducting ? currentA * resEntry.resistance : 0;
        const powerW = isConducting ? currentA * currentA * Math.max(resEntry.resistance, 1) : 0;
        const ratedWatts = Number(c.wattage ?? 0.25);
        const overloadRatio = ratedWatts > 0 ? powerW / ratedWatts : 0;
        const isOverheated = isConducting && overloadRatio > 1.05;
        const isBurning = isConducting && overloadRatio > 1.15;

        if (isSimulating && isBurning) {
            simLogs.push({
                id: `res_burn_${c.id}_${Date.now()}`,
                type: "error",
                text: `🔥 [THERMAL OVERLOAD] ${c.name || "Resistor"} (${resEntry.resistance}Ω) dissipating ${powerW.toFixed(2)}W (> ${ratedWatts}W rating) — overheating & burning!`
            });
        }

        resistorStates[c.id] = {
            isPowered: isConducting,
            isConducting: isConducting,
            current: isConducting ? currentMa : 0,
            voltage: voltageDrop,
            powerW: Math.round(powerW * 1000) / 1000,
            ratedWatts,
            overloadRatio: Math.round(overloadRatio * 100) / 100,
            isOverheated,
            isBurning
        };
    });

    // G. Solve Capacitor Operating States
    const capacitorStates = {};
    components.filter(c => c.type === "capacitor-ceramic" || c.type === "capacitor-electrolytic").forEach(c => {
        const rotRad = ((c.rotation || 0) * Math.PI) / 180;
        const dx = Math.round(Math.cos(rotRad) * 16);
        const dy = Math.round(Math.sin(rotRad) * 16);

        let n1 = getElectricalNode(c.x, c.y);
        let n2 = getElectricalNode(c.x + dx, c.y + dy);

        wires.forEach(w => {
            if (!w.points || w.points.length < 2) return;
            [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                const d1 = Math.hypot(p.x - c.x, p.y - c.y);
                const d2 = Math.hypot(p.x - (c.x + dx), p.y - (c.y + dy));
                if (d1 <= 20 && d1 < d2) dsu.union(getElectricalNode(p.x, p.y), n1);
                else if (d2 <= 20 && d2 < d1) dsu.union(getElectricalNode(p.x, p.y), n2);
            });
        });

        n1 = dsu.find(n1);
        n2 = dsu.find(n2);

        if (n1 !== n2) {
            const powerConn = findActivePowerSourceForLoad(n1, n2);
            if (powerConn && powerConn.voltage > 0) {
                const ratedVoltage = Number(c.voltageRating || 50);
                const isReversed = c.type === "capacitor-electrolytic" && powerConn.polarity === "reverse";
                const isOvervoltage = powerConn.voltage > ratedVoltage;
                const isOverloaded = isReversed || isOvervoltage;

                if (isSimulating && isOverloaded) {
                    simLogs.push({
                        id: `cap_burn_${c.id}_${Date.now()}`,
                        type: "error",
                        text: isReversed
                            ? `💥 [CAPACITOR RUPTURE] ${c.name || "Electrolytic Cap"} wired in REVERSE polarity (${powerConn.voltage.toFixed(1)}V)!`
                            : `💥 [CAPACITOR OVERVOLTAGE] ${c.name || "Capacitor"} (${ratedVoltage}V max) exposed to ${powerConn.voltage.toFixed(1)}V!`
                    });
                }

                capacitorStates[c.id] = {
                    isPowered: true,
                    isDischarging: false,
                    voltage: powerConn.voltage,
                    ratedVoltage,
                    isReversed,
                    isOverloaded
                };
            } else {
                capacitorStates[c.id] = { isPowered: false, voltage: 0, isOverloaded: false };
            }
        } else {
            capacitorStates[c.id] = { isPowered: false, voltage: 0, isOverloaded: false };
        }
    });

    const activeSupplyVoltage = powerSources.length > 0 
        ? powerSources[0].voltage 
        : (batteries.length > 0 && batteries[0].voltage != null ? Number(batteries[0].voltage) : 5.0);

    // H. Solve Bench Oscilloscope States
    const oscilloscopeStates = {};
    components.filter(c => c.type === "oscilloscope-bench").forEach(c => {
        const rotRad = ((c.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);
        const posWorldX = c.x + 80 * cos - 158 * sin;
        const posWorldY = c.y + 80 * sin + 158 * cos;
        const negWorldX = c.x + 96 * cos - 158 * sin;
        const negWorldY = c.y + 96 * sin + 158 * cos;
        let posNode = getElectricalNode(Math.round(posWorldX), Math.round(posWorldY));
        let negNode = getElectricalNode(Math.round(negWorldX), Math.round(negWorldY));

        wires.forEach(w => {
            if (!w.points || w.points.length < 2) return;
            [w.points[0], w.points[w.points.length - 1]].forEach(p => {
                const dPos = Math.hypot(p.x - posWorldX, p.y - posWorldY);
                const dNeg = Math.hypot(p.x - negWorldX, p.y - negWorldY);
                if (dPos <= 18 && dPos < dNeg) dsu.union(getElectricalNode(p.x, p.y), posNode);
                else if (dNeg <= 18 && dNeg < dPos) dsu.union(getElectricalNode(p.x, p.y), negNode);
            });
        });

        posNode = dsu.find(posNode);
        negNode = dsu.find(negNode);

        const conn = (posNode !== negNode) ? findActivePowerSourceForLoad(posNode, negNode) : null;
        if (!conn) {
            oscilloscopeStates[c.id] = { isConnected: false, voltage: 0, vpp: 0, frequencyHz: 0, waveform: "flat", dcOffsetV: 0 };
            return;
        }
        const matchedSource = conn.powerSource;
        if (matchedSource?.sourceType === "function-generator") {
            oscilloscopeStates[c.id] = {
                isConnected: true,
                voltage: matchedSource.voltage,
                vpp: matchedSource.amplitudeVpp ?? 5,
                dcOffsetV: matchedSource.dcOffsetV ?? 2.5,
                frequencyHz: matchedSource.frequencyHz ?? 1000,
                waveform: matchedSource.waveform || "sine"
            };
            return;
        }
        // Check if connected to NE555 output
        const ic555 = components.find(ic => ic.type === "ic-555" && matchedSource?.id === `ic555_out_${ic.id}`);
        if (ic555) {
            oscilloscopeStates[c.id] = {
                isConnected: true,
                voltage: conn.voltage,
                vpp: conn.voltage,
                dcOffsetV: conn.voltage / 2,
                frequencyHz: Number(ic555.frequencyHz ?? 2),
                waveform: "square"
            };
            return;
        }
        oscilloscopeStates[c.id] = {
            isConnected: true,
            voltage: conn.polarity === "reverse" ? -conn.voltage : conn.voltage,
            vpp: 0,
            dcOffsetV: conn.polarity === "reverse" ? -conn.voltage : conn.voltage,
            frequencyHz: 0,
            waveform: "dc"
        };
    });

    return {
        isSimulating: true,
        supplyVoltage: activeSupplyVoltage,
        ledStates,
        resistorStates,
        capacitorStates,
        batteryStates,
        buzzerStates,
        motorStates,
        sensorStates,
        icStates,
        lcdStates,
        servoStates,
        dmmStates,
        oscilloscopeStates,
        wireStates,
        mcuStates: resolvedMcuStates,
        mnaSolution,
        logs: simLogs
    };
}
