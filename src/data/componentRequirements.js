/**
 * Complete ECE Electrical Specifications & Wiring Requirements for all TwinLab Components.
 * Covers Microcontrollers, Prototyping Boards, Passives, Power, Actuators, Sensors,
 * Displays, 74HC Logic ICs, Motor Drivers, RF/Comms Modules, and Starter Assemblies.
 */

export const COMPONENT_REQUIREMENTS = {
    // ============================================================
    // PROTOTYPING BOARDS
    // ============================================================
    "breadboard-half": {
        voltage: "0V – 12V DC Max",
        current: "1A Max per rail",
        interface: "400 Tie-Points (30 cols + 2 power rails)",
        requirements: [
            "Connect + and - power rails to your MCU 5V/3.3V and GND pins.",
            "Center trench isolates top (a–e) and bottom (f–j) 5-pin vertical columns."
        ],
        pins: [
            { name: "Top/Bottom + Rail", desc: "Horizontal VCC Power Bus" },
            { name: "Top/Bottom - Rail", desc: "Horizontal GND Reference Bus" },
            { name: "Rows a–e / f–j", desc: "5-Hole Vertically Shorted Terminal Strips" }
        ]
    },
    "breadboard-full": {
        voltage: "0V – 12V DC Max",
        current: "1A Max per rail",
        interface: "830 Tie-Points (60 cols + split power rails)",
        requirements: [
            "Note: Some full-size breadboards split power rails at column 30 — bridge if needed.",
            "Keep high-current motors (>500mA) powered externally rather than through breadboard rails."
        ],
        pins: [
            { name: "+ / - Rails", desc: "Dual Horizontal Power & Ground Buses" },
            { name: "Rows a–e / f–j", desc: "60 Columns × 5-Hole Vertical Strips" }
        ]
    },
    "breadboard-mini": {
        voltage: "0V – 12V DC Max",
        current: "500mA Max",
        interface: "170 Tie-Points (17 cols, no power rails)",
        requirements: [
            "No dedicated + / - power rails — distribute VCC and GND using jumper wires in columns.",
            "Ideal for compact DIP ICs, LEDs, and sensor breakouts."
        ],
        pins: [
            { name: "Columns 1–17", desc: "5-Hole Vertical Terminal Strips (a–e, f–j)" }
        ]
    },

    // ============================================================
    // MICROCONTROLLERS & DEV BOARDS
    // ============================================================
    "arduino-uno": {
        voltage: "5.0V Logic (7–12V Vin / 5V USB)",
        current: "20mA rec. (40mA abs. max) per GPIO; 500mA 5V rail",
        interface: "14 Digital (6 PWM), 6 Analog (10-bit), UART/I2C/SPI",
        requirements: [
            "Always use a 220Ω–1kΩ series resistor with LEDs on digital pins.",
            "Never drive DC motors or relays directly from GPIO pins — use a transistor/MOSFET or driver IC."
        ],
        pins: [
            { name: "5V / 3.3V / VIN", desc: "Regulated Power Outputs & 7–12V Input" },
            { name: "GND", desc: "Common Ground Reference" },
            { name: "D0–D13", desc: "5V Digital I/O (PWM on 3, 5, 6, 9, 10, 11)" },
            { name: "A0–A5", desc: "10-bit Analog Inputs (A4=SDA, A5=SCL)" }
        ]
    },
    "arduino-mega": {
        voltage: "5.0V Logic (7–12V Vin / 5V USB)",
        current: "20mA rec. per GPIO; 800mA 5V regulator",
        interface: "54 Digital (15 PWM), 16 Analog, 4 UARTs, I2C, SPI",
        requirements: [
            "Use 220Ω–1kΩ current-limiting resistors on LEDs.",
            "Use external 5V–12V supply for servos and motor shields."
        ],
        pins: [
            { name: "D0–D53", desc: "54 Digital I/O Pins (PWM 2–13, 44–46)" },
            { name: "A0–A15", desc: "16 Analog Inputs (0–5V)" },
            { name: "20 / 21", desc: "Hardware I2C (SDA / SCL)" }
        ]
    },
    "arduino-nano": {
        voltage: "5.0V Logic (7–12V VIN / 5V USB)",
        current: "20mA per GPIO; 500mA USB fuse",
        interface: "14 Digital (6 PWM), 8 Analog, UART/I2C/SPI",
        requirements: [
            "Mounts directly across breadboard center trench.",
            "3.3V pin is limited to 50mA (sourced from USB-UART chip)."
        ],
        pins: [
            { name: "D2–D13", desc: "5V Digital I/O & PWM" },
            { name: "A0–A7", desc: "8 Analog Inputs (A4=SDA, A5=SCL)" },
            { name: "VIN / 5V / GND", desc: "Power Rails" }
        ]
    },
    "esp32-devkit": {
        voltage: "3.3V CMOS Logic (5V USB / VIN)",
        current: "12mA rec. (40mA max) per GPIO; 500mA+ 3.3V peak for Wi-Fi",
        interface: "30 GPIOs, Wi-Fi, BLE, 12-bit ADC, DAC, I2C, SPI, PWM",
        requirements: [
            "3.3V-ONLY GPIOs — never apply 5V directly to GPIO pins without a level shifter or voltage divider.",
            "Pins 34–39 are Input-Only (no internal pull-up/down). Avoid strapping pins (GPIO0, 2, 12, 15) for heavy loads."
        ],
        pins: [
            { name: "3V3 / VIN / GND", desc: "3.3V Regulated Out, 5V In, Ground" },
            { name: "GPIO 21 / 22", desc: "Default I2C (SDA / SCL)" },
            { name: "GPIO 18/19/23/5", desc: "Default VSPI Bus" }
        ]
    },
    "esp8266-nodemcu": {
        voltage: "3.3V CMOS Logic (5V USB / VIN)",
        current: "12mA max per GPIO; 300mA+ Wi-Fi TX bursts",
        interface: "11 Digital (D0–D8, RX/TX), 1 Analog (A0 0–3.3V), Wi-Fi",
        requirements: [
            "3.3V-ONLY GPIOs — use 3.3V logic sensors or level shifters.",
            "D0 (GPIO16) does not support hardware PWM/interrupts; D3/D4/D8 are boot strapping pins."
        ],
        pins: [
            { name: "D1 / D2", desc: "GPIO5 (SCL) / GPIO4 (SDA) — Safe I2C & PWM" },
            { name: "D5–D7", desc: "GPIO14/12/13 (SPI & PWM)" },
            { name: "A0", desc: "Analog Input (0–3.3V on NodeMCU divider)" }
        ]
    },
    "rpi-pico": {
        voltage: "3.3V CMOS Logic (1.8–5.5V VSYS / 5V VBUS)",
        current: "12mA max per GPIO (50mA total GPIO bank)",
        interface: "26 GPIOs, 16 PWM, 3 ADC (12-bit), 2x I2C/SPI/UART, PIO",
        requirements: [
            "Strictly 3.3V I/O — 5V on any GP pin can damage the RP2040.",
            "GP25 is connected to the onboard green LED."
        ],
        pins: [
            { name: "GP0–GP28", desc: "3.3V Multi-Function GPIOs (GP26–28 = ADC0–2)" },
            { name: "VBUS / VSYS / 3V3", desc: "5V USB, 1.8–5.5V Sys In, 3.3V Out" }
        ]
    },
    "stm32-nucleo": {
        voltage: "3.3V Logic (Most pins 5V-tolerant; 5V/7–12V VIN)",
        current: "20mA max per GPIO",
        interface: "Arduino Uno V3 + ST Morpho headers, CAN, I2C, SPI, UART",
        requirements: [
            "Analog inputs (A0–A5) are strictly 3.3V max (not 5V tolerant in ADC mode).",
            "Connect common GND when interfacing external 5V power supplies."
        ],
        pins: [
            { name: "D0–D15 / A0–A5", desc: "Arduino-Compatible 3.3V Headers" },
            { name: "3V3 / 5V / GND", desc: "Onboard Regulated Rails" }
        ]
    },
    "stm32-bluepill": {
        voltage: "3.3V Logic (5V USB/5V pin)",
        current: "20mA max per GPIO",
        interface: "37 GPIOs, 12-bit ADC, I2C, SPI, USB, CAN",
        requirements: [
            "Analog pins (PA0–PB1) are 3.3V max; digital FT pins tolerate 5V.",
            "Use 3.3V pull-ups on I2C lines (PB6/PB7)."
        ],
        pins: [
            { name: "PA0–PA15 / PB0–PB15", desc: "3.3V GPIOs & Peripherals" },
            { name: "3.3V / 5V / GND", desc: "Power Pins" }
        ]
    },
    "stm32-black-pill": {
        voltage: "3.3V Logic (5V USB-C)",
        current: "20mA max per GPIO",
        interface: "STM32F411CEU6 100MHz, USB-C, 3x I2C, 5x SPI, 12-bit ADC",
        requirements: [
            "3.3V I/O standard; keep analog inputs ≤ 3.3V.",
            "Onboard LED is on PC13 (active LOW)."
        ],
        pins: [
            { name: "PA0–PA15 / PB0–PB15", desc: "3.3V GPIOs & FPU Peripherals" },
            { name: "3V3 / 5V / GND", desc: "Power Pins" }
        ]
    },
    "nxp-lpc1768": {
        voltage: "3.3V Logic (4.5–9V VIN / 5V USB)",
        current: "4mA–40mA per GPIO",
        interface: "Cortex-M3 96MHz, Ethernet, CAN, USB, SPI, I2C, ADC/DAC",
        requirements: [
            "3.3V I/O logic; use level shifting for 5V-only peripherals.",
            "Keep ADC inputs within 0–3.3V."
        ],
        pins: [
            { name: "p5–p30", desc: "3.3V Digital, PWM, Analog & Bus Pins" },
            { name: "VOUT (3.3V) / VU (5V)", desc: "Regulated Power Outputs" }
        ]
    },
    "ti-tiva-c": {
        voltage: "3.3V Logic (5V VBUS)",
        current: "8mA–12mA per GPIO",
        interface: "Cortex-M4F 80MHz, BoosterPack 40-pin, 12-bit ADC, CAN",
        requirements: [
            "3.3V I/O only — never exceed 3.6V on GPIO pins.",
            "PD0/PD1 and PB6/PB7 are linked by 0Ω resistors on LaunchPad."
        ],
        pins: [
            { name: "PA–PF", desc: "3.3V GPIO Ports, PWM & ADC" },
            { name: "3.3V / 5V / GND", desc: "Power Rails" }
        ]
    },
    "ti-msp430": {
        voltage: "3.3V Ultra-Low-Power Logic",
        current: "6mA rec. per GPIO",
        interface: "16-bit RISC 16MHz, 10-bit ADC, UART/SPI/I2C",
        requirements: [
            "Strictly 3.3V (1.8V–3.6V) — do not connect 5V signals.",
            "Ideal for battery/solar ultra-low-power sensor nodes."
        ],
        pins: [
            { name: "P1.0–P2.7", desc: "3.3V Digital & Analog Pins" },
            { name: "VCC (3.3V) / GND", desc: "Power Pins" }
        ]
    },
    "pic18f4550": {
        voltage: "5.0V Logic (4.2–5.5V VDD)",
        current: "25mA max per pin",
        interface: "40-Pin DIP, USB 2.0, 13-ch 10-bit ADC, CCP PWM, MSSP",
        requirements: [
            "Connect VDD (pins 11, 32) to +5V and VSS (pins 12, 31) to GND.",
            "Place a 100nF ceramic decoupling capacitor across VDD and VSS, and 10kΩ pull-up on MCLR."
        ],
        pins: [
            { name: "RA0–RE2", desc: "5V Digital & Analog Ports" },
            { name: "VDD / VSS", desc: "+5V Power & Ground" }
        ]
    },
    "nordic-nrf52840": {
        voltage: "3.3V Logic (1.7–5.5V VDD / USB)",
        current: "5mA–15mA per GPIO",
        interface: "Cortex-M4F, BLE 5.0, Thread/Zigbee, NFC, QSPI",
        requirements: [
            "Strictly 3.3V GPIO — never connect 5V logic directly.",
            "Keep high-speed RF area clear of noisy motor wires."
        ],
        pins: [
            { name: "P0.00–P1.15", desc: "3.3V Configurable GPIOs" },
            { name: "3V3 / 5V / GND", desc: "Power Rails" }
        ]
    },
    "attiny85": {
        voltage: "2.7V – 5.5V DC",
        current: "20mA rec. (40mA max) per pin",
        interface: "8-Pin DIP, 5 I/O (PB0–PB4), 2 PWM, 3 ADC",
        requirements: [
            "Requires 100nF decoupling capacitor between VCC (Pin 8) and GND (Pin 4).",
            "PB5 is RESET — keep pull-up or leave unconnected unless fuse-configured."
        ],
        pins: [
            { name: "VCC (8) / GND (4)", desc: "2.7–5.5V Power & Ground" },
            { name: "PB0–PB4", desc: "Digital I/O, PWM (PB0, PB1) & ADC (PB2–4)" }
        ]
    },
    "teensy-41": {
        voltage: "3.3V Logic (5V VIN / USB)",
        current: "10mA max per GPIO",
        interface: "Cortex-M7 600MHz, 55 I/O, Ethernet, CAN FD, SDIO",
        requirements: [
            "STRICTLY 3.3V ONLY — NOT 5V tolerant on any I/O pin!",
            "Use external 5V supply if powering high-current NeoPixels or servos."
        ],
        pins: [
            { name: "Pins 0–41", desc: "3.3V High-Speed Digital, PWM & ADC" },
            { name: "3.3V / VIN / GND", desc: "Power Pins" }
        ]
    },

    // ============================================================
    // PASSIVES, SWITCHES & POWER
    // ============================================================
    "wire": {
        voltage: "0V – 30V DC",
        current: "Up to 2A (22 AWG)",
        interface: "Direct Node-to-Node Electrical Connection",
        requirements: [
            "Click any pin/hole to start a wire, click waypoints to bend, and click target pin to connect.",
            "Use Red for VCC, Black/Dark for GND, and distinct colors for signals."
        ],
        pins: [
            { name: "End A", desc: "Source Terminal" },
            { name: "End B", desc: "Destination Terminal" }
        ]
    },
    "resistor": {
        voltage: "Up to 250V",
        current: "0.25W Max Power Dissipation",
        interface: "Passive Current-Limiting & Pull-Up/Down Element",
        requirements: [
            "Use 220Ω–330Ω in series with LEDs on 5V (100Ω–220Ω on 3.3V).",
            "Use 10kΩ for button pull-up/pull-down or LDR/thermistor voltage dividers."
        ],
        pins: [
            { name: "Terminal 1", desc: "Non-Polarized Lead A" },
            { name: "Terminal 2", desc: "Non-Polarized Lead B" }
        ]
    },
    "capacitor-ceramic": {
        voltage: "50V DC Rated",
        current: "100nF (0.1µF) Decoupling",
        interface: "Non-Polarized High-Frequency Bypass",
        requirements: [
            "Place across VCC and GND close to 74HC logic ICs and MCUs to filter switching noise.",
            "Non-polarized — orientation does not matter."
        ],
        pins: [
            { name: "Lead 1", desc: "Non-Polarized Terminal" },
            { name: "Lead 2", desc: "Non-Polarized Terminal" }
        ]
    },
    "capacitor-electrolytic": {
        voltage: "25V DC Rated (Polarized)",
        current: "10µF–1000µF Bulk Filtering",
        interface: "Polarized Power Rail Smoothing",
        requirements: [
            "POLARIZED: Connect + (long lead) to higher voltage and - (stripe) to GND.",
            "Reversing polarity or exceeding rated voltage causes failure."
        ],
        pins: [
            { name: "Anode (+)", desc: "Positive Supply Rail" },
            { name: "Cathode (-)", desc: "Negative / Ground Rail (Marked Stripe)" }
        ]
    },
    "inductor": {
        voltage: "Up to 50V DC",
        current: "1mH, 0.05Ω DC Resistance",
        interface: "Passive Magnetic Energy Storage / Choke",
        requirements: [
            "Opposes sudden changes in current (V = L·dI/dt).",
            "Pair with a flyback diode if switching inductive loads."
        ],
        pins: [
            { name: "Lead 1", desc: "Inductor Terminal A" },
            { name: "Lead 2", desc: "Inductor Terminal B" }
        ]
    },
    "led-red": {
        voltage: "1.8V – 2.2V Forward Drop (Vf)",
        current: "20mA Max Continuous (10–15mA ideal)",
        interface: "Polarized Optical Diode",
        requirements: [
            "MUST use a series resistor (220Ω–330Ω @ 5V, 100Ω–150Ω @ 3.3V) to prevent burnout.",
            "Anode (+) connects toward positive/GPIO; Cathode (-) connects toward GND."
        ],
        pins: [
            { name: "Anode (+)", desc: "Positive Long/Bent Lead" },
            { name: "Cathode (-)", desc: "Negative Flat-Edge Lead (GND)" }
        ]
    },
    "led-green": {
        voltage: "2.0V – 2.4V Forward Drop (Vf)",
        current: "20mA Max Continuous",
        interface: "Polarized Optical Diode",
        requirements: [
            "MUST use a 220Ω–330Ω series resistor on 5V or 3.3V rails.",
            "Observe polarity: Anode (+) to signal/VCC, Cathode (-) to GND."
        ],
        pins: [
            { name: "Anode (+)", desc: "Positive Lead" },
            { name: "Cathode (-)", desc: "Negative Lead (GND)" }
        ]
    },
    "led-rgb": {
        voltage: "R: 2.0V, G/B: 3.0–3.2V Forward Drop",
        current: "20mA Max per channel (60mA total)",
        interface: "Common-Cathode 4-Pin RGB LED (PWM Mixing)",
        requirements: [
            "Use three separate 220Ω series resistors (one on R, G, and B pins).",
            "Connect Common Cathode (-) to GND; drive R, G, B with PWM pins."
        ],
        pins: [
            { name: "RED", desc: "Red Anode (via 220Ω)" },
            { name: "GND", desc: "Common Cathode (-)" },
            { name: "GREEN", desc: "Green Anode (via 220Ω)" },
            { name: "BLUE", desc: "Blue Anode (via 220Ω)" }
        ]
    },
    "push-button": {
        voltage: "3.3V – 24V DC Signal",
        current: "50mA Max Contact Rating",
        interface: "4-Pin Momentary Tactile Switch (SPST-NO)",
        requirements: [
            "Use INPUT_PULLUP in MCU code (wire one side to GPIO, opposite side to GND) OR add an external 10kΩ pull-down resistor.",
            "Left-right pin pairs are internally bridged; top-bottom pairs close when pressed."
        ],
        pins: [
            { name: "1a / 1b", desc: "Normally Open Side A" },
            { name: "2a / 2b", desc: "Normally Open Side B" }
        ]
    },
    "potentiometer": {
        voltage: "0V – 5V / 3.3V Ratiometric",
        current: "< 1mA Divider Current (10kΩ total)",
        interface: "3-Terminal Analog Voltage Divider",
        requirements: [
            "Connect outer pins to VCC (3.3V or 5V) and GND; connect center Wiper to an Analog Input (A0).",
            "Match VCC to your MCU's ADC reference voltage (3.3V on ESP32/Pico, 5V on Uno)."
        ],
        pins: [
            { name: "Terminal 1", desc: "VCC or GND End" },
            { name: "Wiper", desc: "Variable Analog Output (0–VCC)" },
            { name: "Terminal 2", desc: "GND or VCC End" }
        ]
    },
    "slide-switch": {
        voltage: "0V – 24V DC",
        current: "300mA Max",
        interface: "3-Pin SPDT Slide Selector",
        requirements: [
            "Connect Common (center) to signal/power and outer pins to HIGH/LOW or two circuit branches."
        ],
        pins: [
            { name: "Terminal 1", desc: "Throw A" },
            { name: "Common", desc: "Center Wiper Pole" },
            { name: "Terminal 2", desc: "Throw B" }
        ]
    },
    "switch-spst": {
        voltage: "0V – 24V DC",
        current: "1A Max",
        interface: "2-Pin Maintained Toggle Switch",
        requirements: [
            "Wire in series with VCC/load for power switching, or to a GPIO with pull-up/down."
        ],
        pins: [
            { name: "Pin 1", desc: "Switch Pole" },
            { name: "Pin 2", desc: "Switch Throw" }
        ]
    },
    "dip-switch-6": {
        voltage: "3.3V – 5V Logic",
        current: "25mA per switch",
        interface: "6-Channel Independent SPST Array",
        requirements: [
            "Use pull-up/pull-down resistors (or MCU INPUT_PULLUP) on each active channel."
        ],
        pins: [
            { name: "1–6 Top", desc: "Switch Inputs" },
            { name: "1–6 Bottom", desc: "Switch Outputs" }
        ]
    },
    "battery-9v": {
        voltage: "9.0V DC Nominal",
        current: "500mA Max Continuous",
        interface: "Unregulated 9V DC Source",
        requirements: [
            "NEVER connect 9V directly to 3.3V/5V GPIO pins or 5V servos — connect to MCU VIN/barrel jack or through a regulator/resistor.",
            "Always connect (-) to common circuit GND."
        ],
        pins: [
            { name: "Positive (+)", desc: "+9V Supply Terminal" },
            { name: "Negative (-)", desc: "0V Ground Reference" }
        ]
    },
    "battery-coin": {
        voltage: "3.0V DC (CR2032)",
        current: "15mA Max Continuous",
        interface: "Compact 3V Lithium Cell",
        requirements: [
            "Suitable for low-power LEDs, ATtiny85, or RTC backup — not for motors or Wi-Fi."
        ],
        pins: [
            { name: "Positive (+)", desc: "+3.0V Terminal" },
            { name: "Negative (-)", desc: "GND Terminal" }
        ]
    },
    "battery-aa": {
        voltage: "1.5V × Cells (1.5V / 3V / 6V)",
        current: "1.5A–2A Max",
        interface: "Alkaline Cell Pack",
        requirements: [
            "4x AA (6V) is ideal for powering SG90 servos and DC motors with a common GND to the MCU."
        ],
        pins: [
            { name: "Positive (+)", desc: "Pack +V Output" },
            { name: "Negative (-)", desc: "Pack GND" }
        ]
    },
    "battery-aaa": {
        voltage: "1.5V × Cells (1.5V / 3V / 6V)",
        current: "800mA Max",
        interface: "Compact Alkaline Pack",
        requirements: [
            "Connect (-) to common circuit GND; match pack voltage to load rating."
        ],
        pins: [
            { name: "Positive (+)", desc: "Pack +V Output" },
            { name: "Negative (-)", desc: "Pack GND" }
        ]
    },
    "battery-lipo": {
        voltage: "11.1V Nominal (3S LiPo, 12.6V max)",
        current: "25A–45A High-Discharge",
        interface: "High-Power Drone / Robotics Battery",
        requirements: [
            "Connect ONLY to high-current ESCs, motor drivers (L298N/A4988 VMOT), or step-down BECs — NEVER directly to MCU 5V/3.3V pins!"
        ],
        pins: [
            { name: "XT60 (+)", desc: "+11.1V High-Current Positive" },
            { name: "XT60 (-)", desc: "High-Current Ground" }
        ]
    },
    "solar-panel": {
        voltage: "6.0V Open-Circuit (Irradiance Dependent)",
        current: "Up to 350mA",
        interface: "Photovoltaic DC Generator",
        requirements: [
            "Adjust simulated irradiance slider to test output voltage/power.",
            "Use a diode if charging a battery to prevent reverse discharge."
        ],
        pins: [
            { name: "PV (+)", desc: "Solar Positive Output" },
            { name: "PV (-)", desc: "Solar Ground" }
        ]
    },

    // ============================================================
    // ACTUATORS, MOTORS, DRIVERS & RELAYS
    // ============================================================
    "buzzer": {
        voltage: "3.3V – 12V DC",
        current: "15mA – 30mA",
        interface: "Digital / PWM tone() Audio Transducer",
        requirements: [
            "Connect (+) to a GPIO/PWM pin (or VCC) and (-) to GND.",
            "Safe to drive directly from Arduino/ESP32 digital pins."
        ],
        pins: [
            { name: "Positive (+)", desc: "Signal / Anode" },
            { name: "Negative (-)", desc: "Ground / Cathode" }
        ]
    },
    "motor-dc": {
        voltage: "3.0V – 9.0V DC",
        current: "150mA – 800mA (Stall > 1A)",
        interface: "2-Pin Brushed DC Motor",
        requirements: [
            "Do NOT power directly from an MCU GPIO pin (only 20mA) — use an NPN transistor, N-MOSFET, L293D, or L298N driver.",
            "Reverse polarity reverses spin direction."
        ],
        pins: [
            { name: "Terminal 1", desc: "Motor Lead A" },
            { name: "Terminal 2", desc: "Motor Lead B" }
        ]
    },
    "motor-geared": {
        voltage: "3.0V – 6.0V DC",
        current: "180mA – 650mA",
        interface: "High-Torque Yellow TT Geared Motor",
        requirements: [
            "Requires a motor driver (L298N / L293D) or MOSFET stage + external battery.",
            "Connect driver GND to MCU GND."
        ],
        pins: [
            { name: "Terminal 1", desc: "Gearbox Lead A" },
            { name: "Terminal 2", desc: "Gearbox Lead B" }
        ]
    },
    "motor-vibration": {
        voltage: "3.0V – 5.0V DC",
        current: "~75mA",
        interface: "Coin Haptic ERM Motor",
        requirements: [
            "Exceeds safe 20mA–40mA GPIO limit — drive via a 2N2222 NPN transistor + 1kΩ base resistor."
        ],
        pins: [
            { name: "Positive (+)", desc: "Red Lead (+3V–5V)" },
            { name: "Negative (-)", desc: "Blue/Black Lead (GND)" }
        ]
    },
    "servo-sg90": {
        voltage: "4.8V – 6.0V DC Regulated Rail",
        current: "100mA idle, 500–750mA stall",
        interface: "50Hz PWM Control (1ms–2ms pulse = 0°–180°)",
        requirements: [
            "Connect Red to 5V, Brown/Black to GND, and Orange/Yellow Signal to a PWM-capable GPIO.",
            "Always share common GND between external servo power and MCU."
        ],
        pins: [
            { name: "GND (Brown)", desc: "Common Ground" },
            { name: "VCC (Red)", desc: "+5V Power Supply" },
            { name: "SIG (Orange)", desc: "50Hz Servo PWM Signal" }
        ]
    },
    "motor-bldc": {
        voltage: "7.4V – 14.8V (2S–4S LiPo)",
        current: "15A – 30A Peak",
        interface: "3-Phase Brushless Motor (via ESC)",
        requirements: [
            "MUST be driven through a 30A BLDC ESC — never connect directly to DC battery or MCU."
        ],
        pins: [
            { name: "Phase A / B / C", desc: "3-Phase AC Outputs from ESC" }
        ]
    },
    "esc-30a": {
        voltage: "7.4V – 14.8V DC Input (5V BEC Out)",
        current: "30A Continuous Motor Output",
        interface: "50Hz–400Hz Servo PWM Throttle Signal",
        requirements: [
            "Connect LiPo battery to thick +/- leads, 3-phase wires to BLDC motor, and Signal+GND to MCU.",
            "Calibrate/arm throttle at minimum pulse (1000µs) before ramping up."
        ],
        pins: [
            { name: "BAT+ / BAT-", desc: "LiPo Power Input" },
            { name: "M1 / M2 / M3", desc: "3-Phase BLDC Outputs" },
            { name: "PWM / 5V / GND", desc: "Control Header" }
        ]
    },
    "motor-stepper": {
        voltage: "12V – 24V (via A4988 Driver)",
        current: "1.2A – 1.7A per Coil",
        interface: "4-Wire Bipolar Stepper (1.8°/step, 200 steps/rev)",
        requirements: [
            "MUST be wired through an A4988/DRV8825 stepper driver — cannot be driven directly by MCU GPIOs."
        ],
        pins: [
            { name: "1A / 1B", desc: "Coil A Pair" },
            { name: "2A / 2B", desc: "Coil B Pair" }
        ]
    },
    "driver-a4988": {
        voltage: "Logic: 3.3V–5V (VDD); Motor: 8V–35V (VMOT)",
        current: "Up to 2A per Coil (with heatsink)",
        interface: "STEP + DIR Digital Control",
        requirements: [
            "Connect BOTH logic VDD/GND (3.3V–5V) and motor VMOT/GND (8–35V).",
            "Tie SLEEP and RESET together (or pull HIGH) to enable the driver."
        ],
        pins: [
            { name: "STEP / DIR", desc: "MCU Step Pulse & Direction Inputs" },
            { name: "VMOT / GND", desc: "High-Voltage Motor Supply" },
            { name: "1A 1B 2A 2B", desc: "Stepper Coil Outputs" }
        ]
    },
    "ic-l293d": {
        voltage: "Logic VCC1: 5V; Motor VCC2: 4.5V–36V",
        current: "600mA per channel (1.2A peak)",
        interface: "16-Pin Quad Half-H-Bridge Driver",
        requirements: [
            "Connect Enable pins (EN1,2 / EN3,4) to 5V or PWM pins; all 4 GND pins to common Ground.",
            "Supports 2 bidirectional DC motors."
        ],
        pins: [
            { name: "EN1,2 / IN1 / IN2", desc: "Channel A Control" },
            { name: "OUT1 / OUT2", desc: "Motor A Outputs" },
            { name: "VCC1 / VCC2 / GND", desc: "5V Logic & Motor Power" }
        ]
    },
    "module-l298n": {
        voltage: "Motor: 5V–35V; Logic: 5V",
        current: "2A per Bridge",
        interface: "Dual H-Bridge Module (IN1–IN4, ENA/ENB)",
        requirements: [
            "Connect external battery to +12V/GND, and link module GND to MCU GND.",
            "Provide PWM on ENA/ENB for speed control, HIGH/LOW on IN1–IN4 for direction."
        ],
        pins: [
            { name: "ENA / IN1 / IN2", desc: "Motor A PWM & Direction" },
            { name: "ENB / IN3 / IN4", desc: "Motor B PWM & Direction" },
            { name: "OUT1–4", desc: "Dual Motor Terminals" }
        ]
    },
    "shield-l293d": {
        voltage: "5V Logic; 4.5V–25V EXT_PWR",
        current: "600mA per channel",
        interface: "4-Channel DC / 2x Stepper / 2x Servo Shield",
        requirements: [
            "Stacks onto Arduino Uno/Mega; remove PWR jumper if using separate external motor supply."
        ],
        pins: [
            { name: "M1–M4", desc: "4x DC Motor Screw Terminals" },
            { name: "SER1 / SER2", desc: "2x 5V Servo Headers" }
        ]
    },
    "relay-spdt": {
        voltage: "5.0V DC Coil; Contacts up to 250V AC / 30V DC",
        current: "Coil: ~70mA; Contacts: 10A Max",
        interface: "Electromechanical SPDT Isolation Switch",
        requirements: [
            "Coil draws ~70mA — drive via an NPN transistor (2N2222) + 1kΩ base resistor from MCU GPIO.",
            "Connect load across COM and NO (Normally Open) or NC (Normally Closed)."
        ],
        pins: [
            { name: "COIL+ / COIL-", desc: "5V Relay Coil Terminals" },
            { name: "COM / NO / NC", desc: "Isolated Switch Contacts" }
        ]
    },
    "light-bulb": {
        voltage: "6V – 12V DC",
        current: "125mA – 250mA (48Ω filament)",
        interface: "2-Pin Resistive Incandescent Lamp",
        requirements: [
            "Requires 6V–12V supply or relay/MOSFET switching — too dim/heavy for direct 3.3V GPIO."
        ],
        pins: [
            { name: "Terminal 1", desc: "Lamp Contact A" },
            { name: "Terminal 2", desc: "Lamp Contact B" }
        ]
    },

    // ============================================================
    // TRANSISTORS & MOSFETS
    // ============================================================
    "transistor-npn": {
        voltage: "Vce Max 40V; Vbe(on) ~0.7V",
        current: "600mA Collector Max (2N2222)",
        interface: "Low-Side BJT Current Amplifier / Switch",
        requirements: [
            "MUST use a 1kΩ–4.7kΩ Base resistor between MCU GPIO and Base (B) pin.",
            "Connect Emitter (E) to GND and load between +V and Collector (C)."
        ],
        pins: [
            { name: "E (Emitter)", desc: "Ground (Low-Side)" },
            { name: "B (Base)", desc: "Control Input (via 1kΩ)" },
            { name: "C (Collector)", desc: "Switched Load Return" }
        ]
    },
    "transistor-pnp": {
        voltage: "Vce Max -40V; Veb(on) ~0.7V",
        current: "200mA Collector Max (2N3906)",
        interface: "High-Side BJT Switch (Active LOW)",
        requirements: [
            "Use a 1kΩ–4.7kΩ Base resistor; Emitter (E) connects to +VCC (matching MCU logic level).",
            "Turns ON when Base is pulled LOW (~0.7V below Emitter)."
        ],
        pins: [
            { name: "E (Emitter)", desc: "Positive Supply (+VCC)" },
            { name: "B (Base)", desc: "Active-LOW Control (via 1kΩ)" },
            { name: "C (Collector)", desc: "Switched Load Output" }
        ]
    },
    "mosfet-n": {
        voltage: "Vds Max 100V; Vgs(th) ~2–4V",
        current: "33A Continuous (IRF540N)",
        interface: "High-Power N-Channel Low-Side Switch",
        requirements: [
            "Connect Source (S) to GND, Load between +V and Drain (D), and Gate (G) to PWM/GPIO.",
            "Add a 10kΩ pull-down resistor from Gate to GND to prevent floating turn-on."
        ],
        pins: [
            { name: "G (Gate)", desc: "Voltage Control Input" },
            { name: "D (Drain)", desc: "Load Negative Return" },
            { name: "S (Source)", desc: "Ground Reference" }
        ]
    },

    // ============================================================
    // SENSORS & INPUTS
    // ============================================================
    "sensor-ultrasonic": {
        voltage: "5.0V DC Regulated",
        current: "15mA Operating",
        interface: "Digital Trigger/Echo Pulse Timing (2cm – 400cm)",
        requirements: [
            "Power VCC with 5V and GND with 0V; connect TRIG and ECHO to digital GPIOs.",
            "On 3.3V MCUs (ESP32/Pico), use a voltage divider on ECHO in real hardware."
        ],
        pins: [
            { name: "VCC / GND", desc: "+5V Power & Ground" },
            { name: "TRIG", desc: "10µs Trigger Input" },
            { name: "ECHO", desc: "Distance Pulse Output" }
        ]
    },
    "sensor-pir": {
        voltage: "4.5V – 12V DC (3.3V Digital Output)",
        current: "< 50mA (65µA idle)",
        interface: "Digital Active-HIGH Motion Interrupt",
        requirements: [
            "Connect VCC to 5V, GND to 0V, and OUT to any digital input pin.",
            "Safe for both 3.3V and 5V MCUs (output is 3.3V logic)."
        ],
        pins: [
            { name: "VCC / GND", desc: "5V Supply & Ground" },
            { name: "OUT", desc: "HIGH (3.3V) on Motion Detected" }
        ]
    },
    "sensor-tmp36": {
        voltage: "2.7V – 5.5V DC",
        current: "< 50µA",
        interface: "Analog Linear Voltage (10mV/°C, 500mV @ 0°C)",
        requirements: [
            "Check pinout carefully (flat face toward you): Left=VCC, Center=VOUT (to Analog pin), Right=GND.",
            "Reversing VCC and GND overheats the sensor."
        ],
        pins: [
            { name: "+Vs", desc: "2.7V–5.5V Supply" },
            { name: "Vout", desc: "Analog Temp Output (to A0)" },
            { name: "GND", desc: "Ground" }
        ]
    },
    "sensor-soil": {
        voltage: "3.3V – 5.0V DC",
        current: "15mA – 35mA",
        interface: "Analog (AO) & Digital Threshold (DO)",
        requirements: [
            "Connect VCC (3.3V–5V) and GND; read AO on an Analog pin or DO on a Digital pin."
        ],
        pins: [
            { name: "VCC / GND", desc: "3.3V–5V Power & Ground" },
            { name: "AO / DO", desc: "Analog Moisture & Digital Alert" }
        ]
    },
    "photoresistor": {
        voltage: "0V – 5V (Passive Divider)",
        current: "< 1mA",
        interface: "Light-Dependent Variable Resistance (LDR)",
        requirements: [
            "MUST be wired in a voltage divider with a 10kΩ resistor (LDR to VCC, 10kΩ to GND, junction to Analog A0).",
            "Connecting directly between VCC and GND without a series resistor will not produce a varying voltage."
        ],
        pins: [
            { name: "Lead 1", desc: "Non-Polarized LDR Terminal A" },
            { name: "Lead 2", desc: "Non-Polarized LDR Terminal B" }
        ]
    },
    "sensor-force": {
        voltage: "0V – 5V (Passive Divider)",
        current: "< 1mA",
        interface: "Force-Sensitive Resistor (FSR)",
        requirements: [
            "Wire in series with a 10kΩ pull-down resistor to form an analog voltage divider into A0."
        ],
        pins: [
            { name: "Pin 1", desc: "To +VCC" },
            { name: "Pin 2", desc: "To Analog Pin & 10kΩ to GND" }
        ]
    },
    "sensor-flex": {
        voltage: "0V – 5V (Passive Divider)",
        current: "< 1mA",
        interface: "Bend-Variable Resistor (10kΩ–40kΩ)",
        requirements: [
            "Wire in a voltage divider with a 10kΩ–47kΩ fixed resistor connected to an Analog input."
        ],
        pins: [
            { name: "Pin 1", desc: "Divider Input" },
            { name: "Pin 2", desc: "Divider Output to Analog Pin" }
        ]
    },
    "sensor-mpu6050": {
        voltage: "3.3V – 5.0V (Onboard LDO, 3.3V I2C)",
        current: "3.9mA",
        interface: "I2C Bus (Addr 0x68: SDA, SCL)",
        requirements: [
            "Connect VCC to 3.3V/5V, GND to 0V, SDA & SCL to hardware I2C pins (Uno: A4/A5, ESP32: 21/22, NodeMCU: D2/D1)."
        ],
        pins: [
            { name: "VCC / GND", desc: "Power & Ground" },
            { name: "SCL / SDA", desc: "I2C Clock & Data" },
            { name: "INT", desc: "Optional Data-Ready Interrupt" }
        ]
    },
    "ir-remote": {
        voltage: "3.0V Coin Cell (Virtual IR Emitter)",
        current: "Pulse IR",
        interface: "38kHz NEC Protocol 21-Key Transmitter",
        requirements: [
            "No wiring needed for the handheld remote — click keys while simulation runs to send NEC IR codes."
        ],
        pins: [
            { name: "IR Emitter", desc: "Virtual 38kHz NEC Infrared Signal" }
        ]
    },
    "keypad-4x4": {
        voltage: "3.3V – 5.0V Logic",
        current: "< 5mA Matrix Scan",
        interface: "8-Pin Row/Column Matrix (R1–R4, C1–C4)",
        requirements: [
            "Connect R1–R4 and C1–C4 to 8 digital GPIOs (using Keypad library or row/column scan)."
        ],
        pins: [
            { name: "R1–R4", desc: "4 Row Scan Lines" },
            { name: "C1–C4", desc: "4 Column Sense Lines" }
        ]
    },

    // ============================================================
    // DISPLAYS & INSTRUMENTS
    // ============================================================
    "lcd-1602": {
        voltage: "5.0V DC",
        current: "2mA Logic + 20mA Backlight",
        interface: "I2C (PCF8574 Addr 0x27) or 4-bit Parallel",
        requirements: [
            "Power with 5V & GND; for I2C mode connect SDA & SCL to MCU I2C bus.",
            "In parallel mode, tie RW to GND and adjust V0 contrast."
        ],
        pins: [
            { name: "GND / VCC", desc: "0V & +5V Power" },
            { name: "SDA / SCL", desc: "I2C Data & Clock" }
        ]
    },
    "lcd-2004": {
        voltage: "5.0V DC",
        current: "2.5mA Logic + 30mA Backlight",
        interface: "20x4 I2C / Parallel Character Display",
        requirements: [
            "Connect VCC to 5V, GND to 0V, and SDA/SCL to MCU I2C pins (Addr 0x27)."
        ],
        pins: [
            { name: "GND / VCC", desc: "0V & +5V Power" },
            { name: "SDA / SCL", desc: "I2C Bus" }
        ]
    },
    "oled-ssd1306": {
        voltage: "3.3V – 5.0V DC",
        current: "15mA – 25mA",
        interface: "128×64 I2C OLED (Addr 0x3C)",
        requirements: [
            "Connect VCC (3.3V or 5V), GND, SCL, and SDA to your MCU hardware I2C pins."
        ],
        pins: [
            { name: "VCC / GND", desc: "3.3V–5V Power" },
            { name: "SCL / SDA", desc: "I2C Clock & Data" }
        ]
    },
    "oled-spi": {
        voltage: "3.3V – 5.0V DC",
        current: "20mA",
        interface: "128×64 High-Speed SPI OLED",
        requirements: [
            "Connect D0 (SCK), D1 (MOSI), RES, DC, and CS to MCU SPI/digital pins plus VCC & GND."
        ],
        pins: [
            { name: "VCC / GND", desc: "Power & Ground" },
            { name: "D0/D1/RES/DC/CS", desc: "SPI Clock, Data & Control Lines" }
        ]
    },
    "neopixel-ring": {
        voltage: "5.0V DC",
        current: "Up to 720mA (12 LEDs × 60mA full white)",
        interface: "Single-Wire WS2812B 800kHz Data (DIN)",
        requirements: [
            "Connect 5V and GND; connect DIN to a digital GPIO (use 330Ω series resistor in real circuits).",
            "Use an external 5V supply for >8 LEDs at full brightness."
        ],
        pins: [
            { name: "5V / GND", desc: "5V Power & Common Ground" },
            { name: "DIN / DOUT", desc: "WS2812B Serial Data In / Cascade Out" }
        ]
    },
    "neopixel-strip": {
        voltage: "5.0V DC",
        current: "Up to 480mA (8 LEDs × 60mA max)",
        interface: "Single-Wire WS2812B Addressable Strip",
        requirements: [
            "Connect 5V, GND (shared with MCU), and DIN to a digital output pin."
        ],
        pins: [
            { name: "+5V / GND", desc: "5V Supply & Ground" },
            { name: "DIN / DOUT", desc: "Addressable Data Line" }
        ]
    },
    "seven-seg-4digit": {
        voltage: "3.3V – 5.0V DC",
        current: "30mA – 80mA",
        interface: "TM1637 2-Wire Serial (CLK, DIO)",
        requirements: [
            "Connect VCC (3.3V–5V), GND, CLK, and DIO to any two digital GPIO pins."
        ],
        pins: [
            { name: "VCC / GND", desc: "Power & Ground" },
            { name: "CLK / DIO", desc: "TM1637 Clock & Data" }
        ]
    },
    "led-matrix-max7219": {
        voltage: "5.0V DC",
        current: "150mA – 320mA",
        interface: "SPI 3-Wire (DIN, CS, CLK)",
        requirements: [
            "Connect VCC to 5V, GND to 0V, and DIN/CS/CLK to MCU SPI or digital pins."
        ],
        pins: [
            { name: "VCC / GND", desc: "+5V Power & Ground" },
            { name: "DIN / CS / CLK", desc: "SPI Data, Chip Select & Clock" }
        ]
    },
    "multimeter": {
        voltage: "±600V DC Range",
        current: "10A Max Range",
        interface: "2-Probe Virtual DMM (V / mA / Ω / Continuity)",
        requirements: [
            "Connect Red (+) and Black (-) probes across two nodes for Voltage, or in series for Current."
        ],
        pins: [
            { name: "VΩmA (+)", desc: "Red Positive Probe" },
            { name: "COM (-)", desc: "Black Common Reference Probe" }
        ]
    },

    // ============================================================
    // 74HC LOGIC GATES (ALL SHARE 14-PIN DIP POWER REQUIREMENTS)
    // ============================================================
    "ic-74hc08": {
        voltage: "2.0V – 6.0V DC (5V Standard)",
        current: "20µA quiescent; ±25mA output",
        interface: "14-Pin DIP Quad 2-Input AND Gate",
        requirements: [
            "MUST connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground for any gate to work.",
            "Tie unused inputs to GND or VCC to prevent floating CMOS oscillation."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1A,1B→1Y .. 4A,4B→4Y", desc: "4 Independent AND Gates" }
        ]
    },
    "ic-74hc00": {
        voltage: "2.0V – 6.0V DC",
        current: "±25mA per output",
        interface: "14-Pin DIP Quad 2-Input NAND Gate",
        requirements: [
            "Connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground.",
            "Universal gate — tie inputs together to form an inverter."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1A,1B→1Y .. 4A,4B→4Y", desc: "4 Independent NAND Gates" }
        ]
    },
    "ic-74hc32": {
        voltage: "2.0V – 6.0V DC",
        current: "±25mA per output",
        interface: "14-Pin DIP Quad 2-Input OR Gate",
        requirements: [
            "Connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1A,1B→1Y .. 4A,4B→4Y", desc: "4 Independent OR Gates" }
        ]
    },
    "ic-74hc04": {
        voltage: "2.0V – 6.0V DC",
        current: "±25mA per output",
        interface: "14-Pin DIP Hex Inverter (6 NOT Gates)",
        requirements: [
            "Connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1A→1Y .. 6A→6Y", desc: "6 Independent NOT Inverters" }
        ]
    },
    "ic-74hc02": {
        voltage: "2.0V – 6.0V DC",
        current: "±25mA per output",
        interface: "14-Pin DIP Quad 2-Input NOR Gate",
        requirements: [
            "Connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground.",
            "Note: 74HC02 outputs are on Pins 1, 4, 10, 13 (reversed from 74HC00/08)."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1Y←1A,1B .. 4Y←4A,4B", desc: "4 Independent NOR Gates" }
        ]
    },
    "ic-74hc86": {
        voltage: "2.0V – 6.0V DC",
        current: "±25mA per output",
        interface: "14-Pin DIP Quad 2-Input XOR Gate",
        requirements: [
            "Connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1A,1B→1Y .. 4A,4B→4Y", desc: "4 Independent XOR Gates" }
        ]
    },
    "ic-74hc132": {
        voltage: "2.0V – 6.0V DC",
        current: "±25mA per output",
        interface: "14-Pin DIP Quad NAND Schmitt Trigger",
        requirements: [
            "Connect Pin 14 (VCC) to +5V/+3.3V and Pin 7 (GND) to Ground.",
            "Built-in hysteresis cleans noisy analog/button edges."
        ],
        pins: [
            { name: "VCC (14) / GND (7)", desc: "IC Power & Ground" },
            { name: "1A,1B→1Y .. 4A,4B→4Y", desc: "4 Schmitt NAND Gates" }
        ]
    },

    // ============================================================
    // COMMS, RF & STORAGE MODULES
    // ============================================================
    "camera-fpv": {
        voltage: "5.0V Input (3.3V Internal)",
        current: "180mA – 310mA during Wi-Fi stream",
        interface: "ESP32-CAM Wi-Fi Video Stream",
        requirements: [
            "Requires a stable 5V ≥ 500mA supply to avoid brownout resets during Wi-Fi/camera capture."
        ],
        pins: [
            { name: "5V / GND", desc: "Stable 5V Power Input" },
            { name: "U0R / U0T", desc: "UART Programming / Telemetry" }
        ]
    },
    "module-microsd": {
        voltage: "3.3V – 5.0V (Onboard 3.3V Regulator)",
        current: "40mA – 100mA Write Peak",
        interface: "SPI Storage (CS, SCK, MOSI, MISO)",
        requirements: [
            "Connect CS, SCK, MOSI, MISO to MCU SPI pins + 5V/3.3V VCC & GND."
        ],
        pins: [
            { name: "VCC / GND", desc: "Power & Ground" },
            { name: "CS / SCK / MOSI / MISO", desc: "SPI Bus" }
        ]
    },
    "module-lora": {
        voltage: "3.3V ONLY (Do NOT connect 5V)",
        current: "120mA TX Peak",
        interface: "SPI Long-Range RF (433/868/915MHz)",
        requirements: [
            "STRICTLY 3.3V power and 3.3V SPI logic — use a level shifter with 5V Arduinos.",
            "Always attach an antenna before transmitting."
        ],
        pins: [
            { name: "3.3V / GND", desc: "3.3V Regulated Power" },
            { name: "NSS/SCK/MOSI/MISO", desc: "3.3V SPI Bus" }
        ]
    },
    "module-nrf24": {
        voltage: "3.3V ONLY (1.9V–3.6V)",
        current: "12mA – 115mA TX Peak",
        interface: "2.4GHz SPI Transceiver (CE, CSN, SCK, MOSI, MISO)",
        requirements: [
            "MUST be powered by 3.3V (never 5V!). Place a 10µF capacitor across VCC and GND for stability."
        ],
        pins: [
            { name: "VCC (3.3V) / GND", desc: "3.3V Power" },
            { name: "CE / CSN / SCK / MOSI / MISO", desc: "SPI & Radio Control" }
        ]
    },
    "module-can": {
        voltage: "5.0V DC (MCP2515 + TJA1050)",
        current: "5mA – 50mA",
        interface: "SPI-to-CAN Bus (CANH, CANL)",
        requirements: [
            "Connect SPI (CS, SCK, SI, SO) to MCU, and enable 120Ω termination on bus ends."
        ],
        pins: [
            { name: "VCC / GND", desc: "+5V Power & Ground" },
            { name: "CANH / CANL", desc: "Differential CAN Bus" }
        ]
    },
    "module-bluetooth": {
        voltage: "VCC: 3.6V–6V; RX/TX Logic: 3.3V",
        current: "30mA – 40mA",
        interface: "UART Serial SPP (9600/38400 baud)",
        requirements: [
            "Cross-wire TX→RX and RX→TX with your MCU UART. Use a voltage divider on HC-05 RX when using a 5V Arduino."
        ],
        pins: [
            { name: "VCC / GND", desc: "5V Supply & Ground" },
            { name: "TXD / RXD", desc: "Cross-Connected UART Serial" }
        ]
    },

    // ============================================================
    // STARTER ASSEMBLIES
    // ============================================================
    "starter-led-resistor": {
        voltage: "3.3V – 5.0V DC",
        current: "~13mA (with 220Ω series resistor)",
        interface: "Pre-Wired Safe LED Indicator",
        requirements: [
            "Connect Anode (+) side to GPIO/VCC and Cathode (-) to GND."
        ],
        pins: [
            { name: "Input (+)", desc: "Signal / VCC (via 220Ω)" },
            { name: "GND (-)", desc: "Ground" }
        ]
    },
    "starter-battery-led": {
        voltage: "9.0V DC",
        current: "~15mA (470Ω protected)",
        interface: "Standalone 9V Test Lamp",
        requirements: [
            "Pre-protected with series resistor — ready to test immediately."
        ],
        pins: [
            { name: "9V + / -", desc: "Protected Battery Loop" }
        ]
    },
    "starter-pot-led": {
        voltage: "5.0V DC",
        current: "0–15mA Variable",
        interface: "Analog Dimmer Assembly",
        requirements: [
            "Rotate potentiometer knob to vary LED brightness."
        ],
        pins: [
            { name: "VCC / GND", desc: "5V Supply & Ground" }
        ]
    },
    "starter-button-buzzer": {
        voltage: "5.0V DC",
        current: "20mA",
        interface: "Tactile Doorbell Circuit",
        requirements: [
            "Press button to sound buzzer when powered from 5V & GND."
        ],
        pins: [
            { name: "VCC / GND", desc: "5V Supply & Ground" }
        ]
    },
    "diode-1n4007": {
        voltage: "1000V Max PIV (Vf ≈ 0.7V)",
        current: "1.0A Continuous (30A Surge)",
        interface: "2-Pin Silicon Rectifier Diode",
        requirements: [
            "Observe polarity: silver cathode band (K) points toward negative/load side.",
            "Used for AC rectification, reverse-polarity protection, and relay flyback clamping."
        ],
        pins: [
            { name: "A (Anode)", desc: "Positive input terminal" },
            { name: "K (Cathode)", desc: "Negative output terminal (silver band)" }
        ]
    },
    "diode-1n4148": {
        voltage: "100V Max PIV (Vf ≈ 0.7V)",
        current: "200mA Continuous",
        interface: "2-Pin High-Speed Signal Diode",
        requirements: [
            "Fast 4ns switching recovery for logic clamping, signal steering, and keypad matrices.",
            "Observe polarity: black cathode band (K) marks the negative terminal."
        ],
        pins: [
            { name: "A (Anode)", desc: "Positive signal terminal" },
            { name: "K (Cathode)", desc: "Negative terminal (marked band)" }
        ]
    },
    "ic-555": {
        voltage: "4.5V – 16V DC",
        current: "3mA – 15mA Quiescent (200mA Output Drive)",
        interface: "8-Pin DIP Precision Timer",
        requirements: [
            "Connect VCC (Pin 8) and RESET (Pin 4) to positive supply; GND (Pin 1) to ground.",
            "Wire RC timing network between VCC, DISCH (7), THRES (6), and TRIG (2) for astable oscillation."
        ],
        pins: [
            { name: "1 GND", desc: "Ground Reference" },
            { name: "2 TRIG", desc: "Trigger Input (< 1/3 VCC)" },
            { name: "3 OUT", desc: "Timer Output (Source/Sink 200mA)" },
            { name: "4 RESET", desc: "Active-Low Reset (tie to VCC)" },
            { name: "5 CTRL", desc: "Control Voltage (0.01µF to GND)" },
            { name: "6 THRES", desc: "Threshold Input (> 2/3 VCC)" },
            { name: "7 DISCH", desc: "Open-Collector Discharge" },
            { name: "8 VCC", desc: "Positive Supply (4.5V–16V)" }
        ]
    },
    "ic-lm358": {
        voltage: "3.0V – 32V Single Supply (±16V Dual)",
        current: "0.7mA Quiescent",
        interface: "8-Pin DIP Dual Operational Amplifier",
        requirements: [
            "Power via VCC (Pin 8) and GND (Pin 4).",
            "Supports ground-sensing inputs for comparators, amplifiers, and sensor buffering."
        ],
        pins: [
            { name: "1 OUT1", desc: "Op-Amp 1 Output" },
            { name: "2 IN1-", desc: "Op-Amp 1 Inverting Input" },
            { name: "3 IN1+", desc: "Op-Amp 1 Non-Inverting Input" },
            { name: "4 GND", desc: "Ground / V-" },
            { name: "5 IN2+", desc: "Op-Amp 2 Non-Inverting Input" },
            { name: "6 IN2-", desc: "Op-Amp 2 Inverting Input" },
            { name: "7 OUT2", desc: "Op-Amp 2 Output" },
            { name: "8 VCC", desc: "Positive Supply (3V–32V)" }
        ]
    },
    "dc-supply": {
        voltage: "0.0V – 30.0V Variable Regulated DC",
        current: "0.1A – 5.0A CC/CV Current Limit",
        interface: "Programmable Bench Power Supply",
        requirements: [
            "Connect Red (+) and Black (-) terminals to your circuit rails.",
            "Enforces Constant-Current (CC) limiting when load current exceeds the configured limit."
        ],
        pins: [
            { name: "+ (POS)", desc: "Regulated Positive DC Output" },
            { name: "- (NEG)", desc: "Ground / Return Terminal" }
        ]
    },
    "function-generator": {
        voltage: "0.5Vpp – 10.0Vpp (±5V Offset)",
        current: "50Ω Output Impedance",
        interface: "Sine / Square / Triangle Waveform Source",
        requirements: [
            "Connect SIG (+) and GND (-) to an Oscilloscope or circuit input.",
            "Supports 1 Hz – 10 kHz live waveform synthesis."
        ],
        pins: [
            { name: "SIG (+)", desc: "Waveform Signal Output" },
            { name: "GND (-)", desc: "Reference Ground" }
        ]
    },
    "oscilloscope-bench": {
        voltage: "±50V Max Input (10mV – 10V/div)",
        current: "1MΩ || 15pF High-Z Probe",
        interface: "Dual-Mode Digital Storage Oscilloscope",
        requirements: [
            "Connect Probe (+) to the signal node and GND (-) to circuit ground.",
            "Switch between DC, AC (blocks DC offset), and GND (0V baseline) coupling."
        ],
        pins: [
            { name: "CH1 (+)", desc: "Signal Probe Input" },
            { name: "GND (-)", desc: "Reference Ground Clip" }
        ]
    },
    "sensor-dht22": {
        voltage: "3.3V – 5.5V DC",
        current: "1.5mA Measuring (40µA Standby)",
        interface: "Single-Wire Digital Bus",
        requirements: [
            "Connect VCC to 3.3V–5V, GND to Ground, and DATA to a digital GPIO.",
            "Requires a 4.7kΩ–10kΩ pull-up resistor on DATA in physical circuits."
        ],
        pins: [
            { name: "VCC", desc: "Power Supply (3.3V–5.5V)" },
            { name: "DATA", desc: "Single-Wire Serial Data" },
            { name: "NC", desc: "Not Connected" },
            { name: "GND", desc: "Ground" }
        ]
    },
    "sensor-mq2": {
        voltage: "5.0V DC (Heater Coil)",
        current: "150mA",
        interface: "Analog (AOUT) + Digital Threshold (DOUT)",
        requirements: [
            "Requires 5V supply for internal SnO2 heating element.",
            "Read AOUT on an MCU Analog pin (ADC) or DOUT for threshold alerts."
        ],
        pins: [
            { name: "VCC", desc: "5V Supply" },
            { name: "GND", desc: "Ground" },
            { name: "DOUT", desc: "Digital Comparator Output" },
            { name: "AOUT", desc: "Analog Gas Concentration Voltage" }
        ]
    },
    "sensor-flame": {
        voltage: "3.3V – 5.0V DC",
        current: "15mA",
        interface: "760–1100nm IR Photodiode (DO / AO)",
        requirements: [
            "Detects infrared emission from open flames or IR emitters.",
            "DO goes LOW when flame intensity exceeds potentiometer threshold."
        ],
        pins: [
            { name: "AO", desc: "Analog IR Intensity Output" },
            { name: "GND", desc: "Ground" },
            { name: "VCC", desc: "3.3V–5V Power" },
            { name: "DO", desc: "Digital Trigger Output" }
        ]
    },
    "sensor-ir-line": {
        voltage: "3.3V – 5.0V DC",
        current: "20mA",
        interface: "TCRT5000 Reflective IR Optical Sensor",
        requirements: [
            "Detects dark vs reflective surfaces for line-following robots.",
            "Connect DO to a digital input pin; adjust surface reflectance in simulator."
        ],
        pins: [
            { name: "VCC", desc: "3.3V–5V Power" },
            { name: "GND", desc: "Ground" },
            { name: "DO", desc: "Digital Line Detect Output" },
            { name: "AO", desc: "Analog Reflectance Output" }
        ]
    },
    "rotary-encoder": {
        voltage: "3.3V – 5.0V DC",
        current: "10mA",
        interface: "Quadrature Incremental Encoder (20 PPR) + Push Switch",
        requirements: [
            "Connect CLK and DT to interrupt-capable GPIO pins to decode rotation direction.",
            "SW is an active-low momentary push button on the shaft."
        ],
        pins: [
            { name: "CLK", desc: "Quadrature Phase A" },
            { name: "DT", desc: "Quadrature Phase B" },
            { name: "SW", desc: "Shaft Push Switch (Active Low)" },
            { name: "+", desc: "3.3V–5V Pull-up Supply" },
            { name: "GND", desc: "Ground" }
        ]
    },
    "rfid-rc522": {
        voltage: "3.3V DC ONLY (5V will damage!)",
        current: "13–26mA Active (80µA Standby)",
        interface: "SPI (13.56 MHz MIFARE)",
        requirements: [
            "Strictly 3.3V VCC — do NOT connect VCC to 5V.",
            "Wire SDA(SS), SCK, MOSI, MISO, and RST to your MCU SPI bus."
        ],
        pins: [
            { name: "SDA", desc: "SPI Chip Select (SS)" },
            { name: "SCK", desc: "SPI Clock" },
            { name: "MOSI", desc: "SPI Master Out Slave In" },
            { name: "MISO", desc: "SPI Master In Slave Out" },
            { name: "IRQ", desc: "Interrupt Request" },
            { name: "GND", desc: "Ground" },
            { name: "RST", desc: "Reset (3.3V)" },
            { name: "3.3V", desc: "3.3V Power Input" }
        ]
    },
    "gps-neo6m": {
        voltage: "3.3V – 5.0V DC (3.3V UART Logic)",
        current: "45mA Tracking (67mA Acquisition)",
        interface: "UART NMEA-0183 (9600 bps default)",
        requirements: [
            "Cross-wire GPS TX to MCU RX, and GPS RX to MCU TX.",
            "Outputs live NMEA $GPGGA / $GPRMC coordinates at 9600 baud."
        ],
        pins: [
            { name: "VCC", desc: "3.3V–5V Supply" },
            { name: "RX", desc: "UART Receive (3.3V logic)" },
            { name: "TX", desc: "UART Transmit (9600 bps NMEA)" },
            { name: "GND", desc: "Ground" }
        ]
    }
};

export function getComponentRequirements(compOrType) {
    if (!compOrType) return null;
    const rawType = typeof compOrType === "string" ? compOrType : compOrType.type;
    const rawId = typeof compOrType === "string" ? compOrType : compOrType.id;
    const key = rawType || rawId;
    if (!key) return null;

    if (COMPONENT_REQUIREMENTS[key]) return COMPONENT_REQUIREMENTS[key];
    if (rawId && COMPONENT_REQUIREMENTS[rawId]) return COMPONENT_REQUIREMENTS[rawId];

    // Normalized fallbacks for variant IDs/types
    const lower = String(key).toLowerCase();
    if (lower === "led" || (lower.startsWith("led-") && lower !== "led-rgb" && !lower.includes("matrix"))) {
        return COMPONENT_REQUIREMENTS["led-red"];
    }
    if (lower === "wire-tool") return COMPONENT_REQUIREMENTS["wire"];
    if (lower === "transistor") return COMPONENT_REQUIREMENTS["transistor-npn"];
    if (lower === "diode") return COMPONENT_REQUIREMENTS["diode-1n4007"];
    if (lower === "stm32-blue-pill") return COMPONENT_REQUIREMENTS["stm32-bluepill"];
    if (lower === "button" || lower.startsWith("pushbutton") || lower.startsWith("push-button") || lower.startsWith("tactile")) {
        return COMPONENT_REQUIREMENTS["push-button"];
    }
    if (lower.startsWith("resistor")) return COMPONENT_REQUIREMENTS["resistor"];
    if (lower.startsWith("capacitor-ceramic")) return COMPONENT_REQUIREMENTS["capacitor-ceramic"];
    if (lower.startsWith("capacitor-electrolytic")) return COMPONENT_REQUIREMENTS["capacitor-electrolytic"];
    if (lower.startsWith("potentiometer")) return COMPONENT_REQUIREMENTS["potentiometer"];
    if (lower.startsWith("breadboard-full")) return COMPONENT_REQUIREMENTS["breadboard-full"];
    if (lower.startsWith("breadboard-mini")) return COMPONENT_REQUIREMENTS["breadboard-mini"];
    if (lower.startsWith("breadboard")) return COMPONENT_REQUIREMENTS["breadboard-half"];

    return null;
}
