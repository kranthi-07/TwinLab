import { getComponentRequirements } from "./componentRequirements";

export const PIN_ROLE_META = {
    power: { label: "Power", color: "#ef4444", bg: "rgba(239,68,68,0.16)" },
    gnd: { label: "GND", color: "#94a3b8", bg: "rgba(148,163,184,0.16)" },
    analog: { label: "Analog", color: "#f59e0b", bg: "rgba(245,158,11,0.16)" },
    pwm: { label: "PWM", color: "#a855f7", bg: "rgba(168,85,247,0.16)" },
    comms: { label: "I2C/SPI/UART", color: "#06b6d4", bg: "rgba(6,182,212,0.16)" },
    digital: { label: "Digital I/O", color: "#3b82f6", bg: "rgba(59,130,246,0.16)" }
};

const DATASHEETS = {
    "arduino-uno": {
        mcu: "ATmega328P (8-bit AVR @ 16 MHz)",
        operatingVoltage: "5.0V (VIN 7–12V)",
        logicLevel: "5V TTL",
        maxCurrent: "40mA per I/O pin (200mA total)",
        comms: "1x UART (D0/D1), 1x SPI (D10–D13), 1x I2C (A4/A5)",
        pins: [
            { pin: "5V", name: "Regulated 5V Rail", role: "power", voltage: "5.0V (800mA max)", functions: ["5V Power Output"], tip: "Power 5V sensors (HC-SR04, MQ-2, relays). Never short to GND." },
            { pin: "3.3V", name: "Regulated 3.3V Rail", role: "power", voltage: "3.3V (50mA max)", functions: ["3.3V Power Output"], tip: "For low-current 3.3V modules only (e.g., OLED/RFID). Max 50mA." },
            { pin: "GND", name: "System Ground", role: "gnd", voltage: "0V Reference", functions: ["Common Ground"], tip: "Always share GND between Arduino and external motor batteries." },
            { pin: "D0 / RX", name: "UART Receive", role: "comms", voltage: "5V TTL", functions: ["GPIO 0", "UART RX", "PCINT16"], tip: "Shared with USB Serial. Disconnect Bluetooth/GPS while uploading." },
            { pin: "D1 / TX", name: "UART Transmit", role: "comms", voltage: "5V TTL", functions: ["GPIO 1", "UART TX", "PCINT17"], tip: "Shared with USB Serial Monitor TX." },
            { pin: "D2", name: "External Interrupt 0", role: "digital", voltage: "5V TTL (40mA)", functions: ["GPIO 2", "INT0", "attachInterrupt"], tip: "Ideal for PIR, flame DOUT, or rotary encoder CLK." },
            { pin: "D3", name: "PWM & Interrupt 1", role: "pwm", voltage: "5V TTL (40mA)", functions: ["GPIO 3", "PWM ~490Hz", "INT1"], tip: "Great for servo/motor PWM or hardware interrupt triggers." },
            { pin: "D5", name: "PWM Timer0", role: "pwm", voltage: "5V TTL (40mA)", functions: ["GPIO 5", "PWM ~980Hz"], tip: "Fast 980Hz PWM for LED dimming or L298N ENA/ENB speed." },
            { pin: "D6", name: "PWM Timer0", role: "pwm", voltage: "5V TTL (40mA)", functions: ["GPIO 6", "PWM ~980Hz"], tip: "Fast 980Hz PWM output." },
            { pin: "D9", name: "PWM Timer1", role: "pwm", voltage: "5V TTL (40mA)", functions: ["GPIO 9", "PWM ~490Hz", "Servo"], tip: "Standard Servo library & ultrasonic TRIG/ECHO pin." },
            { pin: "D10", name: "SPI SS / PWM", role: "comms", voltage: "5V TTL (40mA)", functions: ["GPIO 10", "SPI SS", "PWM ~490Hz"], tip: "Default SPI Chip Select (CS/SDA) for RC522 or SD card." },
            { pin: "D11", name: "SPI MOSI / PWM", role: "comms", voltage: "5V TTL (40mA)", functions: ["GPIO 11", "SPI MOSI", "PWM ~490Hz"], tip: "Master Out Slave In for SPI displays & RFID." },
            { pin: "D12", name: "SPI MISO", role: "comms", voltage: "5V TTL (40mA)", functions: ["GPIO 12", "SPI MISO"], tip: "Master In Slave Out for SPI peripherals." },
            { pin: "D13", name: "SPI SCK / Built-in LED", role: "comms", voltage: "5V TTL (40mA)", functions: ["GPIO 13", "SPI SCK", "LED_BUILTIN"], tip: "Drives onboard amber LED; also SPI clock." },
            { pin: "A0", name: "Analog Input 0", role: "analog", voltage: "0–5V (10-bit ADC)", functions: ["ADC0 (0–1023)", "GPIO 14"], tip: "Connect TMP36, potentiometer, or LDR divider." },
            { pin: "A3", name: "Analog Input 3", role: "analog", voltage: "0–5V (10-bit ADC)", functions: ["ADC3 (0–1023)", "GPIO 17"], tip: "Recommended for MQ-2 gas AOUT or soil moisture." },
            { pin: "A4", name: "I2C SDA / Analog 4", role: "comms", voltage: "5V TTL", functions: ["I2C SDA", "ADC4 (0–1023)"], tip: "Connect to OLED SSD1306, LCD I2C, or MPU6050 SDA." },
            { pin: "A5", name: "I2C SCL / Analog 5", role: "comms", voltage: "5V TTL", functions: ["I2C SCL", "ADC5 (0–1023)"], tip: "Connect to OLED SSD1306, LCD I2C, or MPU6050 SCL." }
        ]
    },
    "esp32-devkit": {
        mcu: "Xtensa Dual-Core LX6 @ 240 MHz + Wi-Fi/BLE",
        operatingVoltage: "3.3V (VIN 5V via USB/AMS1117)",
        logicLevel: "3.3V CMOS (NOT 5V tolerant!)",
        maxCurrent: "12mA recommended (40mA abs max)",
        comms: "3x UART, 2x I2C (21/22), 2x SPI, 18x 12-bit ADC",
        pins: [
            { pin: "3V3", name: "3.3V Regulated Power", role: "power", voltage: "3.3V (600mA max)", functions: ["3.3V Supply Out"], tip: "Use 3.3V for OLED, MPU6050, and RC522 RFID." },
            { pin: "VIN", name: "5V USB / External Input", role: "power", voltage: "5.0V", functions: ["5V Power"], tip: "Supplies 5V when powered via USB; feeds onboard 3.3V regulator." },
            { pin: "GND", name: "Ground Reference", role: "gnd", voltage: "0V", functions: ["Common Ground"], tip: "Tie all ground rails together." },
            { pin: "GPIO2", name: "Onboard LED / Strapping", role: "pwm", voltage: "3.3V CMOS", functions: ["GPIO2", "ADC2_CH2", "LED_BUILTIN", "PWM"], tip: "Controls built-in blue LED; avoid pulling HIGH during boot." },
            { pin: "GPIO4", name: "General I/O & Touch", role: "pwm", voltage: "3.3V CMOS", functions: ["GPIO4", "ADC2_CH0", "Touch0", "PWM"], tip: "Safe general-purpose PWM/digital pin." },
            { pin: "GPIO13", name: "General I/O & PWM", role: "pwm", voltage: "3.3V CMOS", functions: ["GPIO13", "HSPI MOSI", "PWM"], tip: "Good for motors, servos, or buzzer." },
            { pin: "GPIO18", name: "VSPI SCK", role: "comms", voltage: "3.3V CMOS", functions: ["GPIO18", "VSPI SCK", "PWM"], tip: "Hardware SPI clock for displays & RFID." },
            { pin: "GPIO21", name: "I2C SDA (Default)", role: "comms", voltage: "3.3V CMOS", functions: ["GPIO21", "I2C SDA", "PWM"], tip: "Default Wire.begin() SDA pin for OLED/MPU6050." },
            { pin: "GPIO22", name: "I2C SCL (Default)", role: "comms", voltage: "3.3V CMOS", functions: ["GPIO22", "I2C SCL", "PWM"], tip: "Default Wire.begin() SCL pin." },
            { pin: "GPIO34", name: "Input-Only ADC1", role: "analog", voltage: "0–3.3V (12-bit 0–4095)", functions: ["ADC1_CH6", "Input Only"], tip: "Input-only (no internal pull-up, cannot digitalWrite). Great for MQ-2/Flame AOUT." },
            { pin: "GPIO35", name: "Input-Only ADC1", role: "analog", voltage: "0–3.3V (12-bit 0–4095)", functions: ["ADC1_CH7", "Input Only"], tip: "Input-only analog sensor pin." }
        ]
    },
    "sensor-ultrasonic": {
        mcu: "HC-SR04 Ultrasonic Transducer (40 kHz)",
        operatingVoltage: "5.0V DC",
        logicLevel: "5V TTL",
        maxCurrent: "15mA active",
        comms: "Time-of-Flight Trigger/Echo Pulse",
        pins: [
            { pin: "VCC", name: "5V Power Supply", role: "power", voltage: "5.0V DC", functions: ["Supply Input"], tip: "Requires 5V for reliable 40kHz acoustic ping." },
            { pin: "TRIG", name: "Trigger Pulse Input", role: "digital", voltage: "5V TTL", functions: ["10µs HIGH Pulse"], tip: "Send 10µs HIGH pulse from MCU digital output." },
            { pin: "ECHO", name: "Echo Return Output", role: "digital", voltage: "5V TTL", functions: ["pulseIn() Output"], tip: "Returns HIGH pulse proportional to distance (distCm = us / 58.2). Use voltage divider on 3.3V ESP32." },
            { pin: "GND", name: "Ground", role: "gnd", voltage: "0V", functions: ["Ground"], tip: "Connect to MCU GND." }
        ]
    },
    "sensor-flame": {
        mcu: "KY-026 + LM393 IR Flame Comparator (760–1100nm)",
        operatingVoltage: "3.3V – 5.0V DC",
        logicLevel: "Matches VCC (3.3V / 5V)",
        maxCurrent: "15mA",
        comms: "Digital Threshold (DOUT) + Analog IR (AOUT)",
        pins: [
            { pin: "VCC", name: "Power Supply", role: "power", voltage: "3.3V – 5.0V", functions: ["Supply Input"], tip: "Connect to 5V (Arduino) or 3.3V (ESP32)." },
            { pin: "GND", name: "Ground", role: "gnd", voltage: "0V", functions: ["Ground"], tip: "Common ground with MCU." },
            { pin: "DOUT", name: "Digital Fire Alarm", role: "digital", voltage: "0V / VCC", functions: ["digitalRead()", "Comparator Out"], tip: "Goes HIGH when IR flame intensity exceeds threshold (50%+)." },
            { pin: "AOUT", name: "Analog IR Intensity", role: "analog", voltage: "0 – VCC", functions: ["analogRead()"], tip: "Connect to A0/A4 for continuous flame proximity measurement." }
        ]
    },
    "sensor-ir-line": {
        mcu: "TCRT5000 Reflective IR Optical Sensor + LM393",
        operatingVoltage: "3.3V – 5.0V DC",
        logicLevel: "Matches VCC (3.3V / 5V)",
        maxCurrent: "20mA (IR Emitter + Comparator)",
        comms: "Digital Line Detect (DOUT) + Analog Reflectance (AOUT)",
        pins: [
            { pin: "VCC", name: "Power Supply", role: "power", voltage: "3.3V – 5.0V", functions: ["Supply Input"], tip: "Connect to 5V or 3.3V rail." },
            { pin: "GND", name: "Ground", role: "gnd", voltage: "0V", functions: ["Ground"], tip: "Common ground with MCU." },
            { pin: "DOUT", name: "Line Detection Digital", role: "digital", voltage: "0V / VCC", functions: ["digitalRead()", "Line Detect"], tip: "HIGH when black line absorbs IR; LOW on white reflective track." },
            { pin: "AOUT", name: "Analog Reflectance", role: "analog", voltage: "0 – VCC", functions: ["analogRead()"], tip: "Higher voltage on dark/black surface, lower on bright white." }
        ]
    },
    "sensor-mq2": {
        mcu: "MQ-2 SnO2 Gas & Smoke Sensor + LM393",
        operatingVoltage: "5.0V DC (Heater Coil)",
        logicLevel: "5V TTL",
        maxCurrent: "150mA (Heater)",
        comms: "Analog PPM (AOUT) + Threshold (DOUT)",
        pins: [
            { pin: "VCC", name: "5V Heater & Logic", role: "power", voltage: "5.0V DC", functions: ["Supply Input"], tip: "Requires 5V rail due to internal SnO2 heating element." },
            { pin: "GND", name: "Ground", role: "gnd", voltage: "0V", functions: ["Ground"], tip: "Common ground." },
            { pin: "DOUT", name: "Gas Alarm Digital", role: "digital", voltage: "0V / 5V", functions: ["digitalRead()"], tip: "Triggers HIGH when gas concentration exceeds 400 PPM." },
            { pin: "AOUT", name: "Analog Gas Level", role: "analog", voltage: "0–5V", functions: ["analogRead(A3)"], tip: "Proportional to LPG/smoke PPM." }
        ]
    },
    "module-l298n": {
        mcu: "L298N Dual H-Bridge Motor Driver (2A/ch)",
        operatingVoltage: "5V–35V Motor (VMS) / 5V Logic",
        logicLevel: "5V TTL (3.3V compatible)",
        maxCurrent: "2A continuous per channel (3A peak)",
        comms: "4x Direction (IN1–IN4) + 2x PWM Enable (ENA/ENB)",
        pins: [
            { pin: "VMS / 12V", name: "Motor Power Input", role: "power", voltage: "6V – 35V DC", functions: ["Battery +"], tip: "Connect external 7.4V LiPo or 9V–12V battery; never power motors from Arduino 5V pin." },
            { pin: "GND", name: "Common Ground", role: "gnd", voltage: "0V", functions: ["Shared Ground"], tip: "MUST connect to both battery negative AND Arduino GND." },
            { pin: "5V", name: "5V Regulator Output", role: "power", voltage: "5.0V", functions: ["Logic Supply"], tip: "Outputs 5V when onboard 5V regulator jumper is installed." },
            { pin: "IN1 / IN2", name: "Motor A Direction", role: "digital", voltage: "3.3V / 5V", functions: ["H-Bridge A Ctrl"], tip: "HIGH/LOW = Forward, LOW/HIGH = Reverse, LOW/LOW = Coast." },
            { pin: "IN3 / IN4", name: "Motor B Direction", role: "digital", voltage: "3.3V / 5V", functions: ["H-Bridge B Ctrl"], tip: "Controls Right/Motor B direction." },
            { pin: "ENA / ENB", name: "PWM Speed Control", role: "pwm", voltage: "3.3V / 5V PWM", functions: ["analogWrite(0–255)"], tip: "Remove jumper and wire to MCU PWM pin for variable speed." }
        ]
    },
    "servo-sg90": {
        mcu: "SG90 9g Micro Servo (50 Hz PWM)",
        operatingVoltage: "4.8V – 6.0V DC",
        logicLevel: "3.3V / 5V PWM",
        maxCurrent: "250mA typical (650mA stall)",
        comms: "50 Hz PWM (500–2500 µs pulse width)",
        pins: [
            { pin: "SIG (Orange)", name: "PWM Position Signal", role: "pwm", voltage: "3.3V / 5V PWM", functions: ["Servo.attach()", "50Hz PWM"], tip: "1000µs = 0°, 1500µs = 90°, 2000µs = 180°." },
            { pin: "VCC (Red)", name: "5V Power", role: "power", voltage: "4.8V – 6V", functions: ["Power Supply"], tip: "Use external 5V supply if driving 2+ servos simultaneously." },
            { pin: "GND (Brown)", name: "Ground", role: "gnd", voltage: "0V", functions: ["Common Ground"], tip: "Tie servo GND to MCU GND." }
        ]
    }
};

export function getPinoutDatasheet(comp) {
    if (!comp) return null;
    const rawId = (comp.type || comp.id || "").toLowerCase();
    const key =
        DATASHEETS[rawId] ? rawId :
        rawId.includes("arduino-uno") ? "arduino-uno" :
        rawId.includes("esp32") ? "esp32-devkit" :
        rawId.includes("ultrasonic") ? "sensor-ultrasonic" :
        rawId.includes("flame") ? "sensor-flame" :
        rawId.includes("ir-line") ? "sensor-ir-line" :
        rawId.includes("mq2") ? "sensor-mq2" :
        rawId.includes("l298n") ? "module-l298n" :
        rawId.includes("servo") ? "servo-sg90" :
        null;

    if (key) return DATASHEETS[key];

    const req = getComponentRequirements(comp);
    const inferredPins = (req?.pins && req.pins.length > 0)
        ? req.pins.map((p) => {
            const label = typeof p === "string" ? p : (p.name || p.id || "PIN");
            const up = label.toUpperCase();
            const role =
                up.includes("VCC") || up.includes("5V") || up.includes("3V") || up.includes("+") ? "power" :
                up.includes("GND") || up.includes("-") ? "gnd" :
                up.includes("SDA") || up.includes("SCL") || up.includes("TX") || up.includes("RX") || up.includes("MOSI") || up.includes("MISO") || up.includes("SCK") ? "comms" :
                up.includes("AOUT") || up.includes("ADC") || up.startsWith("A") ? "analog" :
                up.includes("PWM") || up.includes("SIG") || up.includes("EN") ? "pwm" :
                "digital";
            return {
                pin: label,
                name: `${label} Terminal`,
                role,
                voltage: req?.voltage || "3.3V / 5V",
                functions: [role.toUpperCase()],
                tip: req?.requirements?.[0] || "Verify polarity and voltage rating before connecting."
            };
        })
        : [
            { pin: "VCC / +", name: "Positive / Signal", role: "power", voltage: req?.voltage || "5V", functions: ["Power / Input"], tip: req?.requirements?.[0] || "Check datasheet polarity." },
            { pin: "GND / -", name: "Ground / Return", role: "gnd", voltage: "0V", functions: ["Ground"], tip: "Connect to common circuit ground." }
        ];

    return {
        mcu: comp.name || rawId,
        operatingVoltage: req?.voltage || "3.3V – 5.0V",
        logicLevel: req?.voltage?.includes("3.3") ? "3.3V CMOS" : "5V TTL / Passive",
        maxCurrent: req?.current || "20mA typical",
        comms: comp.tag || "Standard GPIO / Analog",
        pins: inferredPins
    };
}
