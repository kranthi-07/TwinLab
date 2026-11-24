export const COMPONENTS_CATALOG = [
    // ==========================================
    // BOARDS & PROTOTYPING
    // ==========================================
    {
        id: "breadboard-half",
        name: "Breadboard (Half-Size)",
        type: "breadboard-half",
        category: "boards",
        icon: "ri-layout-grid-line",
        width: 560,
        height: 288,
        desc: "Standard 30-column solderless breadboard with dual power rails (400 tie-points)",
        tag: "Core"
    },
    {
        id: "breadboard-full",
        name: "Breadboard (Full-Size)",
        type: "breadboard-full",
        category: "boards",
        icon: "ri-layout-grid-fill",
        width: 1040,
        height: 288,
        desc: "Full 60-column solderless breadboard with extended dual power rails (830 tie-points)",
        tag: "Core"
    },
    {
        id: "breadboard-mini",
        name: "Breadboard (Mini 170-Point)",
        type: "breadboard-mini",
        category: "boards",
        icon: "ri-grid-line",
        width: 352,
        height: 208,
        desc: "Compact 17-column mini breadboard without power rails for small circuits",
        tag: "Core"
    },
    {
        id: "arduino-uno",
        name: "Arduino Uno R3",
        type: "arduino-uno",
        category: "boards",
        icon: "ri-router-line",
        width: 320,
        height: 224,
        desc: "ATmega328P microcontroller with 14 digital I/O pins, 6 analog inputs, 16MHz clock",
        tag: "MCU"
    },
    {
        id: "arduino-mega",
        name: "Arduino Mega 2560",
        type: "arduino-mega",
        category: "boards",
        icon: "ri-server-line",
        width: 480,
        height: 224,
        desc: "ATmega2560 with 54 digital I/O pins, 16 analog inputs, 4 UARTs for massive projects",
        tag: "MCU"
    },
    {
        id: "arduino-nano",
        name: "Arduino Nano",
        type: "arduino-nano",
        category: "boards",
        icon: "ri-cpu-line",
        width: 256,
        height: 96,
        desc: "Breadboard-friendly 30-pin mini Arduino powered by ATmega328P",
        tag: "MCU"
    },
    {
        id: "esp32-devkit",
        name: "ESP32 DevKit V1",
        type: "esp32-devkit",
        category: "boards",
        icon: "ri-wifi-line",
        width: 240,
        height: 144,
        desc: "Xtensa dual-core 32-bit MCU with integrated 2.4GHz Wi-Fi, Bluetooth 4.2 BLE, 30 GPIOs",
        tag: "IoT"
    },
    {
        id: "esp32-s3",
        name: "ESP32-S3 WROOM",
        type: "esp32-s3",
        category: "boards",
        icon: "ri-bluetooth-line",
        width: 256,
        height: 144,
        desc: "Dual-core LX7 processor with vector instructions for AI acceleration and USB-OTG",
        tag: "IoT"
    },
    {
        id: "esp8266-nodemcu",
        name: "ESP8266 NodeMCU",
        type: "esp8266-nodemcu",
        category: "boards",
        icon: "ri-wifi-line",
        width: 304,
        height: 144,
        desc: "32-bit Tensilica L106 RISC core with integrated 2.4 GHz Wi-Fi for IoT and remote monitoring",
        tag: "IoT"
    },
    {
        id: "rpi-pico",
        name: "Raspberry Pi Pico",
        type: "rpi-pico",
        category: "boards",
        icon: "ri-computer-line",
        width: 176,
        height: 80,
        desc: "RP2040 dual-core Arm Cortex-M0+ running up to 133MHz with 26 multi-function GPIOs and PIO",
        tag: "MCU"
    },
    {
        id: "stm32-nucleo",
        name: "STM32 Nucleo",
        type: "stm32-nucleo",
        category: "boards",
        icon: "ri-microchip-line",
        width: 384,
        height: 240,
        desc: "STM32F446RE 32-bit Arm Cortex-M4F with DSP, FPU, advanced timers, and Arduino headers",
        tag: "ARM"
    },
    {
        id: "stm32-bluepill",
        name: "STM32 Blue Pill",
        type: "stm32-blue-pill",
        category: "boards",
        icon: "ri-microchip-line",
        width: 176,
        height: 80,
        desc: "STM32F103C8T6 32-bit Arm Cortex-M3 72MHz microcontroller with 64KB Flash and 12-bit ADC",
        tag: "ARM"
    },
    {
        id: "stm32-black-pill",
        name: "STM32 Black Pill",
        type: "stm32-black-pill",
        category: "boards",
        icon: "ri-microchip-line",
        width: 176,
        height: 80,
        desc: "STM32F401/F411 32-bit Arm Cortex-M4 with DSP & FPU for high-performance signal processing",
        tag: "ARM"
    },
    {
        id: "nxp-lpc1768",
        name: "NXP LPC1768",
        type: "nxp-lpc1768",
        category: "boards",
        icon: "ri-cpu-line",
        width: 176,
        height: 80,
        desc: "32-bit Arm Cortex-M3 up to 100MHz with Ethernet MAC, CAN, USB, PWM, ADC, and timers",
        tag: "ARM"
    },
    {
        id: "ti-tiva-c",
        name: "TI Tiva C LaunchPad",
        type: "ti-tiva-c",
        category: "boards",
        icon: "ri-microchip-line",
        width: 220,
        height: 140,
        desc: "TM4C123GH6PM 32-bit Arm Cortex-M4F with floating-point, PWM, ADC, and USB device support",
        tag: "ARM"
    },
    {
        id: "ti-msp430",
        name: "TI MSP430 LaunchPad",
        type: "ti-msp430",
        category: "boards",
        icon: "ri-cpu-line",
        width: 180,
        height: 120,
        desc: "MSP430 family 16-bit low-power RISC architecture for long-life battery sensing & monitoring",
        tag: "RISC"
    },
    {
        id: "pic18f4550",
        name: "PIC18F4550",
        type: "pic18f4550",
        category: "boards",
        icon: "ri-cpu-line",
        width: 160,
        height: 100,
        desc: "8-bit Harvard-architecture MCU with 32KB Flash, 2KB RAM, 10-bit ADC, and USB 2.0 Full-Speed",
        tag: "PIC"
    },
    {
        id: "nordic-nrf52840",
        name: "Nordic nRF52840",
        type: "nordic-nrf52840",
        category: "boards",
        icon: "ri-bluetooth-line",
        width: 180,
        height: 90,
        desc: "32-bit Arm Cortex-M4F wireless MCU with 1MB Flash, Bluetooth Low Energy, and 2.4GHz radio",
        tag: "BLE"
    },
    {
        id: "attiny85",
        name: "ATtiny85",
        type: "attiny85",
        category: "boards",
        icon: "ri-cpu-fill",
        width: 64,
        height: 64,
        desc: "Compact 8-bit AVR RISC microcontroller with 8KB Flash, 512 bytes SRAM, timers, and PWM",
        tag: "AVR"
    },
    {
        id: "teensy-41",
        name: "Teensy 4.1",
        type: "teensy-41",
        category: "boards",
        icon: "ri-speed-up-line",
        width: 416,
        height: 112,
        desc: "NXP i.MX RT1062 32-bit Arm Cortex-M7 running up to 600MHz with DSP/FPU and extensive I/O",
        tag: "Cortex-M7"
    },

    // ==========================================
    // PASSIVES & SMALL COMPONENTS
    // ==========================================
    {
        id: "wire",
        name: "Connecting Wire",
        type: "wire-tool",
        category: "devices",
        icon: "ri-route-line",
        width: 64,
        height: 64,
        desc: "Point-to-point breadboard jumper wire that snaps to grid points",
        tag: "Wiring"
    },
    {
        id: "resistor",
        name: "Resistor (220Ω)",
        type: "resistor",
        category: "devices",
        icon: "ri-pulse-line",
        width: 80,
        height: 16,
        desc: "Through-hole carbon film axial resistor (customizable resistance)",
        tag: "Passive"
    },
    {
        id: "capacitor-ceramic",
        name: "Ceramic Capacitor (100nF)",
        type: "capacitor-ceramic",
        category: "devices",
        icon: "ri-contrast-2-line",
        width: 32,
        height: 32,
        desc: "Non-polarized high-frequency noise decoupling disc capacitor",
        tag: "Passive"
    },
    {
        id: "capacitor-electrolytic",
        name: "Electrolytic Capacitor (10µF)",
        type: "capacitor-electrolytic",
        category: "devices",
        icon: "ri-battery-2-line",
        width: 32,
        height: 48,
        desc: "Polarized radial capacitor with anode (+) and cathode (-) stripes",
        tag: "Passive"
    },
    {
        id: "led-red",
        name: "LED (Red 5mm)",
        type: "led",
        color: "#ef4444",
        category: "devices",
        icon: "ri-lightbulb-line",
        width: 32,
        height: 32,
        desc: "Standard 5mm diffused LED with long anode (+) and flat cathode (-)",
        tag: "Output"
    },
    {
        id: "led-green",
        name: "LED (Green 5mm)",
        type: "led",
        color: "#10b981",
        category: "devices",
        icon: "ri-lightbulb-fill",
        width: 32,
        height: 32,
        desc: "5mm high-efficiency green diffused emitting diode",
        tag: "Output"
    },
    {
        id: "push-button",
        name: "Push Button (Tactile)",
        type: "button",
        category: "devices",
        icon: "ri-radio-button-line",
        width: 48,
        height: 48,
        desc: "4-pin 6mm momentary tactile push-button switch",
        tag: "Input"
    },
    {
        id: "potentiometer",
        name: "Potentiometer (10kΩ)",
        type: "potentiometer",
        category: "devices",
        icon: "ri-equalizer-line",
        width: 48,
        height: 48,
        desc: "Rotary variable resistor with Terminal 1, Wiper, and Terminal 2",
        tag: "Input"
    },
    {
        id: "slide-switch",
        name: "Slide Switch (SPDT)",
        type: "slide-switch",
        category: "devices",
        icon: "ri-toggle-line",
        width: 48,
        height: 32,
        desc: "Single Pole Double Throw slide switch with Common pin",
        tag: "Input"
    },
    {
        id: "battery-9v",
        name: "Battery",
        type: "battery-9v",
        category: "devices",
        icon: "ri-battery-charge-line",
        width: 96,
        height: 144,
        desc: "Standard 9-volt DC power source with positive & negative snap terminals",
        tag: "Power"
    },
    {
        id: "battery-coin",
        name: "Coin Cell (CR2032 3V)",
        type: "battery-coin",
        category: "devices",
        icon: "ri-coin-line",
        width: 64,
        height: 64,
        desc: "3-Volt lithium coin battery for low-power microcontroller twins",
        tag: "Power"
    },
    {
        id: "battery-aa",
        name: "AA Battery Pack",
        type: "battery-aa",
        category: "devices",
        icon: "ri-battery-2-charge-line",
        width: 96,
        height: 64,
        desc: "AA cell battery enclosure with coiled spring and snap leads (1, 2, or 4 cells: 1.5V, 3V, 6V)",
        tag: "Power"
    },
    {
        id: "battery-aaa",
        name: "AAA Battery Pack",
        type: "battery-aaa",
        category: "devices",
        icon: "ri-battery-charge-line",
        width: 88,
        height: 56,
        desc: "AAA cell battery enclosure with coiled spring and snap leads (1, 2, or 4 cells: 1.5V, 3V, 6V)",
        tag: "Power"
    },
    {
        id: "switch-spst",
        name: "SPST Toggle Switch",
        type: "switch-spst",
        category: "devices",
        icon: "ri-toggle-line",
        width: 48,
        height: 32,
        desc: "Single-Pole Single-Throw electronic toggle switch with ON/OFF contact lever",
        tag: "Input"
    },
    {
        id: "lcd-1602",
        name: "16x2 Character LCD (I2C)",
        type: "lcd-1602",
        category: "devices",
        icon: "ri-tv-line",
        width: 192,
        height: 96,
        desc: "HD44780 dot-matrix 16x2 alphanumeric display with integrated PCF8574 I2C backpack",
        tag: "Output"
    },
    {
        id: "buzzer",
        name: "Piezo Buzzer",
        type: "buzzer",
        category: "devices",
        icon: "ri-volume-up-line",
        width: 48,
        height: 48,
        desc: "Audio transducer for tones, frequency generation, and alarm pulses",
        tag: "Output"
    },
    {
        id: "multimeter",
        name: "Digital Multimeter (DMM)",
        type: "multimeter",
        category: "devices",
        icon: "ri-speed-up-line",
        width: 120,
        height: 184,
        desc: "Benchtop Digital Multimeter with movable Red (+) and Black (-) test probes for V, mA, Ω",
        tag: "Meter"
    },
    {
        id: "transistor-npn",
        name: "NPN Transistor (2N2222)",
        type: "transistor",
        category: "devices",
        icon: "ri-git-commit-line",
        width: 48,
        height: 32,
        desc: "TO-92 bipolar junction transistor with Collector, Base, and Emitter",
        tag: "Discrete"
    },
    {
        id: "photoresistor",
        name: "Photoresistor (LDR)",
        type: "photoresistor",
        category: "devices",
        icon: "ri-sun-line",
        width: 32,
        height: 32,
        desc: "Light-dependent cadmium-sulfide resistor for ambient lux detection",
        tag: "Sensor"
    },
    {
        id: "transistor-pnp",
        name: "PNP Transistor (2N3906)",
        type: "transistor-pnp",
        category: "devices",
        icon: "ri-git-commit-line",
        width: 48,
        height: 32,
        desc: "TO-92 bipolar junction PNP transistor with Emitter, Base, and Collector",
        tag: "Discrete"
    },
    {
        id: "mosfet-n",
        name: "N-MOSFET (IRF540N)",
        type: "mosfet-n",
        category: "devices",
        icon: "ri-flashlight-line",
        width: 48,
        height: 48,
        desc: "TO-220 100V 33A N-Channel power MOSFET for switching high-current loads",
        tag: "Discrete"
    },
    {
        id: "motor-dc",
        name: "DC Hobby Motor",
        type: "motor-dc",
        category: "devices",
        icon: "ri-refresh-line",
        width: 64,
        height: 64,
        desc: "Standard 3V-12V hobby DC electric motor with 3-blade aerodynamic fan propeller",
        tag: "Motor"
    },
    {
        id: "motor-geared",
        name: "TT Geared DC Motor (Yellow BO)",
        type: "motor-geared",
        category: "devices",
        icon: "ri-steering-2-line",
        width: 80,
        height: 160,
        desc: "High-torque yellow TT gearbox motor (1:48 reduction) with D-shaft for robotics and smart cars",
        tag: "Motor"
    },
    {
        id: "servo-sg90",
        name: "Micro Servo (SG90)",
        type: "servo-sg90",
        category: "devices",
        icon: "ri-settings-4-line",
        width: 64,
        height: 64,
        desc: "9g micro positional servo motor with rotating horn (0° to 180° PWM control)",
        tag: "Motor"
    },
    {
        id: "sensor-ultrasonic",
        name: "Ultrasonic Sensor (HC-SR04)",
        type: "sensor-ultrasonic",
        category: "devices",
        icon: "ri-radar-line",
        width: 80,
        height: 56,
        rangeCm: 200,
        maxRangeCm: 200,
        distanceCm: 200,
        desc: "4-pin 40kHz sonar distance sensor with transmitter, receiver, and cm range",
        tag: "Sensor"
    },
    {
        id: "sensor-pir",
        name: "PIR Motion Sensor",
        type: "sensor-pir",
        category: "devices",
        icon: "ri-user-voice-line",
        width: 64,
        height: 56,
        desc: "Passive infrared motion detector with hemispherical faceted Fresnel dome",
        tag: "Sensor"
    },
    {
        id: "sensor-tmp36",
        name: "Temperature Sensor (TMP36)",
        type: "sensor-tmp36",
        category: "devices",
        icon: "ri-temp-hot-line",
        width: 32,
        height: 32,
        desc: "Precision analog temperature sensor outputting 10mV/°C from -40°C to +125°C",
        tag: "Sensor"
    },
    {
        id: "sensor-soil",
        name: "Soil Moisture Sensor",
        type: "sensor-soil",
        category: "devices",
        icon: "ri-drop-line",
        width: 48,
        height: 96,
        desc: "Immersion probe sensor measuring volumetric water content with analog 0-5V signal",
        tag: "Sensor"
    },
    {
        id: "lcd-2004",
        name: "20x4 Character LCD (I2C)",
        type: "lcd-2004",
        category: "devices",
        icon: "ri-tv-line",
        width: 240,
        height: 114,
        desc: "Large 20-column by 4-row alphanumeric matrix display with I2C backpack",
        tag: "Output"
    },
    {
        id: "ic-74hc08",
        name: "Quad AND Gate (74HC08)",
        type: "ic-74hc08",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit containing four independent 2-input positive AND gates",
        tag: "Logic"
    },
    {
        id: "ic-74hc00",
        name: "Quad NAND Gate (74HC00)",
        type: "ic-74hc00",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit containing four independent 2-input positive NAND gates",
        tag: "Logic"
    },
    {
        id: "ic-74hc32",
        name: "Quad OR Gate (74HC32)",
        type: "ic-74hc32",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit containing four independent 2-input positive OR gates",
        tag: "Logic"
    },
    {
        id: "ic-74hc04",
        name: "Hex Inverter (74HC04)",
        type: "ic-74hc04",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit containing six independent inverting NOT gates",
        tag: "Logic"
    },
    {
        id: "ic-74hc02",
        name: "Quad NOR Gate (74HC02)",
        type: "ic-74hc02",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit containing four independent 2-input positive NOR gates",
        tag: "Logic"
    },
    {
        id: "ic-74hc86",
        name: "Quad XOR Gate (74HC86)",
        type: "ic-74hc86",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit containing four independent 2-input exclusive-OR gates",
        tag: "Logic"
    },
    {
        id: "ic-74hc132",
        name: "Quad NAND Schmitt (74HC132)",
        type: "ic-74hc132",
        category: "devices",
        icon: "ri-mind-map",
        width: 120,
        height: 48,
        desc: "DIP-14 integrated circuit with Schmitt-trigger inputs for noisy signal cleanup",
        tag: "Logic"
    },
    {
        id: "ic-l293d",
        name: "Motor Driver (L293D)",
        type: "ic-l293d",
        category: "devices",
        icon: "ri-cpu-line",
        width: 136,
        height: 52,
        desc: "DIP-16 dual H-bridge motor driver IC capable of driving two DC motors or one stepper",
        tag: "Driver"
    },
    {
        id: "module-l298n",
        name: "L298N Dual Motor Driver",
        type: "module-l298n",
        category: "devices",
        icon: "ri-cpu-line",
        width: 140,
        height: 140,
        desc: "Dual H-bridge driver module with heavy heatsink, drives 2 DC motors (up to 2A, 5V-35V) with speed PWM and directional control",
        tag: "Driver"
    },
    {
        id: "shield-l293d",
        name: "L293D Motor Shield (V1)",
        type: "shield-l293d",
        category: "devices",
        icon: "ri-dashboard-3-line",
        width: 210,
        height: 150,
        desc: "Arduino Uno motor driver shield with dual L293D H-bridges, 74HC595 shift register, controls 4 bi-directional DC motors or 2 steppers, plus 2 servos",
        tag: "Driver"
    },

    // ==========================================
    // STARTERS (TINKERCAD GRADE PRE-BUILT CIRCUITS)
    // ==========================================
    {
        id: "starter-led-resistor",
        name: "LED + Resistor",
        type: "starter-led-resistor",
        category: "starters",
        isStarter: true,
        icon: "ri-lightbulb-flash-line",
        desc: "Pre-configured 5mm LED with a 220 Ohm current-limiting resistor pair",
        tag: "Starter"
    },
    {
        id: "starter-battery-led",
        name: "9V Battery & LED",
        type: "starter-battery-led",
        category: "starters",
        isStarter: true,
        icon: "ri-battery-charge-fill",
        desc: "Complete DC starter circuit: 9V Battery, 1k Ohm Resistor, and LED",
        tag: "Starter"
    },
    {
        id: "starter-pot-led",
        name: "Variable Dimmer",
        type: "starter-pot-led",
        category: "starters",
        isStarter: true,
        icon: "ri-dashboard-2-line",
        desc: "Variable brightness circuit using 10k potentiometer and LED",
        tag: "Starter"
    },
    {
        id: "starter-button-buzzer",
        name: "Doorbell Buzzer",
        type: "starter-button-buzzer",
        category: "starters",
        isStarter: true,
        icon: "ri-notification-3-line",
        desc: "Tactile pushbutton buzzer alarm circuit with battery power",
        tag: "Starter"
    }
];

export const SMALL_COMPONENTS_PALETTE = [
    { id: "wire", name: "Wire", type: "wire-tool", icon: "ri-route-line", color: "#FF8A00" },
    { id: "resistor", name: "Resistor", type: "resistor", icon: "ri-pulse-line", color: "#3B9CFF" },
    { id: "capacitor-ceramic", name: "Capacitor", type: "capacitor-ceramic", icon: "ri-contrast-2-line", color: "#10B981" },
    { id: "led-red", name: "LED", type: "led", icon: "ri-lightbulb-line", color: "#EF4444" },
    { id: "push-button", name: "Button", type: "button", icon: "ri-radio-button-line", color: "#A855F7" },
    { id: "switch-spst", name: "Toggle", type: "switch-spst", icon: "ri-toggle-line", color: "#6366F1" },
    { id: "slide-switch", name: "Slide SW", type: "slide-switch", icon: "ri-git-commit-line", color: "#818CF8" },
    { id: "potentiometer", name: "Potentiometer", type: "potentiometer", icon: "ri-equalizer-line", color: "#F59E0B" },
    { id: "battery-aa", name: "AA Pack", type: "battery-aa", icon: "ri-battery-2-charge-line", color: "#EC4899" },
    { id: "battery-aaa", name: "AAA Pack", type: "battery-aaa", icon: "ri-battery-charge-line", color: "#F43F5E" },
    { id: "battery-9v", name: "9V Battery", type: "battery-9v", icon: "ri-battery-line", color: "#D946EF" },
    { id: "lcd-1602", name: "16x2 LCD", type: "lcd-1602", icon: "ri-tv-line", color: "#14B8A6" },
    { id: "buzzer", name: "Buzzer", type: "buzzer", icon: "ri-volume-up-line", color: "#06B6D4" }
];
