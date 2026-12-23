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

/**
 * Returns precise world-space coordinates for all terminals/pins of ANY component.
 * Compatible with both Canvas (placement/snapping/rotation) and Circuit Solver (physics/DSU).
 */
export function getComponentTerminalPoints(c) {
    if (!c) return [];
    const rotRad = ((c.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rotRad);
    const sin = Math.sin(rotRad);
    const toWorld = (lx, ly, term = "") => ({
        x: Math.round(c.x + lx * cos - ly * sin),
        y: Math.round(c.y + lx * sin + ly * cos),
        term,
        compId: c.id
    });

    const pts = [];

    // 1. Batteries (9V, AA packs, AAA packs, Coin Cells)
    if (c.type === "battery-9v" || c.type === "battery") {
        pts.push(toWorld(24, -14, "batNeg"), toWorld(72, -14, "batPos"));
    } else if (c.type === "battery-aa" || c.type === "battery-aaa") {
        const cellCount = c.cells || (c.voltage === 1.5 ? 1 : c.voltage === 6 ? 4 : c.voltage === 4.5 ? 3 : 2);
        const totalWidth = cellCount === 1 ? 64 : cellCount === 4 ? 176 : cellCount === 3 ? 140 : 96;
        const posLeadX = totalWidth - 20;
        pts.push(toWorld(20, -14, "batNeg"), toWorld(posLeadX, -14, "batPos"));
    } else if (c.type === "battery-coin") {
        pts.push(toWorld(16, 32, "batNeg"), toWorld(48, 32, "batPos"));
    }
    // 2. LED (Anode at (0, 0) and Cathode at (16, 0))
    else if (c.type === "led") {
        pts.push(toWorld(0, 0, "anode"), toWorld(16, 0, "cathode"));
    }
    // 3. Axial Resistor (0,0 and 64,0)
    else if (c.type === "resistor") {
        pts.push(toWorld(0, 0, "r1"), toWorld(64, 0, "r2"));
    }
    // 4. Ceramic Capacitor
    else if (c.type === "capacitor-ceramic" || c.type === "capacitor") {
        pts.push(toWorld(0, 0, "c1"), toWorld(16, 0, "c2"), toWorld(0, 16, "c1_alt"), toWorld(16, 16, "c2_alt"));
    }
    // 5. Electrolytic Capacitor (Anode 0,0 and Cathode 16,0)
    else if (c.type === "capacitor-electrolytic" || c.type === "capacitor-elec") {
        pts.push(toWorld(0, 0, "anode"), toWorld(16, 0, "cathode"));
    }
    // 6. Pushbutton (0,0, 32,0, 0,32, 32,32)
    else if (c.type === "button" || c.type === "pushbutton") {
        pts.push(toWorld(0, 0, "btn1"), toWorld(32, 0, "btn2"), toWorld(0, 32, "btn3"), toWorld(32, 32, "btn4"));
    }
    // 7. Potentiometer (0,48, 16,48, 32,48)
    else if (c.type === "potentiometer") {
        pts.push(toWorld(0, 48, "t1"), toWorld(16, 48, "wiper"), toWorld(32, 48, "t2"));
    }
    // 8. Slide Switch & SPDT Switch (0,16, 16,16, 32,16)
    else if (c.type === "slide-switch" || c.type === "switch-slide" || c.type === "switch-spdt") {
        pts.push(toWorld(0, 16, "sw1"), toWorld(16, 16, "com"), toWorld(32, 16, "sw2"));
    }
    // 9. SPST Toggle Switch (0,16 and 32,16)
    else if (c.type === "switch-spst") {
        pts.push(toWorld(0, 16, "sw1"), toWorld(32, 16, "sw2"));
    }
    // 10. Buzzer (0,32 and 16,32)
    else if (c.type === "buzzer") {
        pts.push(toWorld(0, 32, "pos"), toWorld(16, 32, "neg"));
    }
    // 11. Photoresistor / LDR (0,16 and 32,16)
    else if (c.type === "photoresistor" || c.type === "ldr") {
        pts.push(toWorld(0, 16, "ldr1"), toWorld(32, 16, "ldr2"));
    }
    // 12. NPN / PNP Transistors (0,0, 16,0, 32,0)
    else if (c.type === "transistor" || c.type === "transistor-npn" || c.type === "transistor-pnp") {
        pts.push(toWorld(0, 0, "trE"), toWorld(16, 0, "trB"), toWorld(32, 0, "trC"));
    }
    // 13. Power MOSFET TO-220 (0,0, 16,0, 32,0)
    else if (c.type === "mosfet-n" || c.type === "mosfet-p" || c.type === "mosfet") {
        pts.push(toWorld(0, 0, "mosG"), toWorld(16, 0, "mosD"), toWorld(32, 0, "mosS"));
    }
    // 14. TMP36 Precision Temperature Sensor (0,0, 16,0, 32,0)
    else if (c.type === "sensor-temp" || c.type === "sensor-temperature" || c.type === "sensor-tmp36") {
        pts.push(toWorld(0, 0, "tmpVcc"), toWorld(16, 0, "tmpVout"), toWorld(32, 0, "tmpGnd"));
    }
    // 15. Soil Moisture Sensor (VCC 0,0, GND 16,0, SIG 32,0)
    else if (c.type === "sensor-soil" || c.type === "sensor-soil-moisture") {
        pts.push(toWorld(0, 0, "soil_vcc"), toWorld(16, 0, "soil_gnd"), toWorld(32, 0, "soil_sig"));
    }
    // 16. DC Hobby Motor & Yellow Geared BO Motor (Pos: 0,0, Neg: 48,0, plus alternate pins 16,-6, 32,-6)
    else if (c.type === "motor-dc" || c.type === "motor-geared" || c.type === "motor-bo") {
        pts.push(
            toWorld(0, 0, "motPos"),
            toWorld(48, 0, "motNeg"),
            toWorld(16, -6, "motPosAlt"),
            toWorld(32, -6, "motNegAlt")
        );
    }
    // 17. Micro Servo SG90 (GND: 0,0, 5V: 16,0, PWM: 32,0)
    else if (c.type === "servo-sg90" || c.type === "servo") {
        pts.push(toWorld(0, 0, "srvGnd"), toWorld(16, 0, "srv5V"), toWorld(32, 0, "srvSig"));
    }
    // 18. HC-SR04 Ultrasonic Distance Sensor (VCC: 0,0, Trig: 16,0, Echo: 32,0, GND: 48,0)
    else if (c.type === "sensor-ultrasonic" || c.type === "ultrasonic" || c.type === "sonar") {
        pts.push(toWorld(0, 0, "snrVcc"), toWorld(16, 0, "snrTrig"), toWorld(32, 0, "snrEcho"), toWorld(48, 0, "snrGnd"));
    }
    // 19. PIR Motion Sensor (VCC: 0,0, OUT: 16,0, GND: 32,0)
    else if (c.type === "sensor-pir" || c.type === "pir") {
        pts.push(toWorld(0, 0, "pirVcc"), toWorld(16, 0, "pirOut"), toWorld(32, 0, "pirGnd"));
    }
    // 20. 16x2 / 20x4 Character LCD
    else if (c.type === "lcd-1602" || c.type === "lcd-2004" || c.type === "lcd-2004-16pin" || c.type === "lcd") {
        for (let i = 0; i < 16; i++) {
            pts.push(toWorld(24 + i * 16, 0, `lcd_pin_${i + 1}`));
        }
        pts.push(toWorld(16, -10, "lcd_1"), toWorld(32, -10, "lcd_2"), toWorld(48, -10, "lcd_3"), toWorld(64, -10, "lcd_4"));
    }
    // 20b. 0.96" OLED Display (SSD1306 128x64 I2C / SPI)
    else if (c.type === "oled-ssd1306" || c.type === "oled-128x64" || c.type === "oled") {
        pts.push(
            toWorld(64, 8, "oled_gnd"),
            toWorld(80, 8, "oled_vcc"),
            toWorld(96, 8, "oled_scl"),
            toWorld(112, 8, "oled_sda")
        );
    }
    else if (c.type === "oled-spi") {
        pts.push(
            toWorld(40, 8, "oled_gnd"),
            toWorld(56, 8, "oled_vcc"),
            toWorld(72, 8, "oled_sck"),
            toWorld(88, 8, "oled_mosi"),
            toWorld(104, 8, "oled_res"),
            toWorld(120, 8, "oled_dc"),
            toWorld(136, 8, "oled_cs")
        );
    }
    // 20d. Solar Panel (6V PV)
    else if (c.type === "solar-panel") {
        pts.push(toWorld(96, 0, "pos"), toWorld(128, 0, "neg"));
    }
    // 20e. Incandescent Light Bulb
    else if (c.type === "light-bulb") {
        pts.push(toWorld(24, 112, "term1"), toWorld(56, 112, "term2"));
    }
    // 20f. NeoPixel Ring 12-LED
    else if (c.type === "neopixel-ring") {
        pts.push(toWorld(48, 160, "gnd"), toWorld(80, 160, "vcc"), toWorld(112, 160, "din"));
    }
    // 20g. 4-Digit 7-Segment Display (TM1637)
    else if (c.type === "seven-seg-4digit") {
        pts.push(toWorld(48, 0, "clk"), toWorld(64, 0, "dio"), toWorld(80, 0, "vcc"), toWorld(96, 0, "gnd"));
    }
    // 20h. IR Remote Control
    else if (c.type === "ir-remote") {
        pts.push(toWorld(32, 240, "vcc"), toWorld(64, 240, "gnd"), toWorld(96, 240, "out"));
    }
    // 20i. Keypad 4x4 (8 header pins: R1-R4, C1-C4)
    else if (c.type === "keypad-4x4") {
        ["r1", "r2", "r3", "r4", "c1", "c2", "c3", "c4"].forEach((id, idx) => {
            pts.push(toWorld(40 + idx * 16, 256, id));
        });
    }
    // 20j. Force Sensor (FSR)
    else if (c.type === "sensor-force") {
        pts.push(toWorld(16, 176, "term1"), toWorld(32, 176, "term2"));
    }
    // 20k. Flex Sensor
    else if (c.type === "sensor-flex") {
        pts.push(toWorld(8, 192, "term1"), toWorld(24, 192, "term2"));
    }
    // 20l. RGB LED (Common Cathode: R, GND, G, B - compact 48x48)
    else if (c.type === "led-rgb") {
        pts.push(toWorld(0, 48, "r"), toWorld(16, 48, "gnd"), toWorld(32, 48, "g"), toWorld(48, 48, "b"));
    }
    // 20m. Relay SPDT (5V)
    else if (c.type === "relay-spdt") {
        pts.push(
            toWorld(16, 0, "coil1"),
            toWorld(64, 0, "coil2"),
            toWorld(16, 48, "nc"),
            toWorld(40, 48, "com"),
            toWorld(64, 48, "no")
        );
    }
    // 20n. DIP Switch 6-Pos
    else if (c.type === "dip-switch-6") {
        for (let i = 0; i < 6; i++) {
            pts.push(toWorld(8 + i * 16, 0, `in${i + 1}`));
            pts.push(toWorld(8 + i * 16, 64, `out${i + 1}`));
        }
    }
    // 20o. Vibration Motor (Coin)
    else if (c.type === "motor-vibration") {
        pts.push(toWorld(16, 96, "pos"), toWorld(32, 96, "neg"));
    }
    // 20p. Inductor
    else if (c.type === "inductor") {
        pts.push(toWorld(0, 12, "term1"), toWorld(64, 12, "term2"));
    }
    // 20q. FPV / ESP32-CAM Camera
    else if (c.type === "camera-fpv") {
        pts.push(toWorld(16, 96, "vcc"), toWorld(32, 96, "gnd"), toWorld(48, 96, "tx"), toWorld(64, 96, "rx"));
    }
    // 20r. MicroSD Card Logger (SPI)
    else if (c.type === "module-microsd") {
        ["cs", "sck", "mosi", "miso", "vcc", "gnd"].forEach((id, idx) => {
            pts.push(toWorld(8 + idx * 12, 96, id));
        });
    }
    // 20s. MAX7219 8x8 LED Matrix
    else if (c.type === "led-matrix-max7219") {
        ["vcc", "gnd", "din", "cs", "clk"].forEach((id, idx) => {
            pts.push(toWorld(32 + idx * 16, 128, id));
        });
    }
    // 20c. Brushless Drone Motor (2205 2300KV BLDC)
    else if (c.type === "motor-bldc") {
        pts.push(
            toWorld(16, 96, "phase_u"),
            toWorld(48, 96, "phase_v"),
            toWorld(80, 96, "phase_w")
        );
    }
    // 20d. 30A BLDC ESC (Drone Speed Controller)
    else if (c.type === "esc-30a") {
        pts.push(
            toWorld(0, 16, "bat_pos"),
            toWorld(0, 32, "bat_gnd"),
            toWorld(0, 48, "pwm_sig"),
            toWorld(128, 16, "out_u"),
            toWorld(128, 32, "out_v"),
            toWorld(128, 48, "out_w")
        );
    }
    // 20e. NEMA 17 Stepper Motor
    else if (c.type === "motor-stepper") {
        pts.push(
            toWorld(16, 96, "coil_1a"),
            toWorld(32, 96, "coil_1b"),
            toWorld(64, 96, "coil_2a"),
            toWorld(80, 96, "coil_2b")
        );
    }
    // 20f. A4988 Stepper Motor Driver
    else if (c.type === "driver-a4988") {
        pts.push(
            toWorld(8, 16, "dir"),
            toWorld(8, 32, "step"),
            toWorld(8, 48, "vdd"),
            toWorld(8, 64, "gnd"),
            toWorld(88, 16, "vmot"),
            toWorld(88, 32, "1a"),
            toWorld(88, 48, "1b"),
            toWorld(88, 64, "2a")
        );
    }
    // 20g. 3S 11.1V LiPo Battery Pack
    else if (c.type === "battery-lipo") {
        pts.push(
            toWorld(112, 16, "pos"),
            toWorld(112, 48, "neg")
        );
    }
    // 20h. MPU-6050 6-Axis Gyro + Accelerometer
    else if (c.type === "sensor-mpu6050") {
        pts.push(
            toWorld(16, 8, "vcc"),
            toWorld(32, 8, "gnd"),
            toWorld(48, 8, "scl"),
            toWorld(64, 8, "sda")
        );
    }
    // 21. DIP Logic ICs (Dual-in-line 14/16 pins: top row at Y=0, bot row at Y=32)
    else if (c.type?.startsWith("ic-")) {
        const is16 = c.type === "ic-l293d" || (c.modelNumber || "").includes("L293") || (c.name || "").includes("L293");
        const dipCols = is16 ? [0, 16, 32, 48, 64, 80, 96, 112] : [0, 16, 32, 48, 64, 80, 96];
        dipCols.forEach((px, idx) => {
            const topPin = is16 ? (16 - idx) : (14 - idx);
            const botPin = idx + 1;
            pts.push(toWorld(px, 0, `ic_${topPin}`));
            pts.push(toWorld(px, 32, `ic_${botPin}`));
        });
    }
    // 21B. L298N Dual H-Bridge Motor Driver Module (210x170 expanded layout, zero pin overlap)
    else if (c.type === "module-l298n" || c.type === "l298n") {
        pts.push(
            // Top Screw Terminal (Motor A: OUT1, OUT2)
            toWorld(136, 10, "out1"),
            toWorld(166, 10, "out2"),
            // Bottom Screw Terminal (Motor B: OUT3, OUT4)
            toWorld(136, 160, "out3"),
            toWorld(166, 160, "out4"),
            // Left 3-Way Screw Terminal (12V, GND, 5V)
            toWorld(10, 50, "12v"),
            toWorld(10, 82, "gnd"),
            toWorld(10, 114, "5v"),
            // Bottom-Left 6-Pin Logic Control Header (14px spacing, clear of OUT3)
            toWorld(16, 158, "ena"),
            toWorld(30, 158, "in1"),
            toWorld(44, 158, "in2"),
            toWorld(58, 158, "in3"),
            toWorld(72, 158, "in4"),
            toWorld(86, 158, "enb")
        );
    }
    // 21C. L293D Arduino Motor Shield (260x175 expanded layout, zero pin overlap)
    else if (c.type === "shield-l293d") {
        pts.push(
            // Left 5-Way Screw Terminal (M3 & M4)
            toWorld(10, 48, "m3_pos"),
            toWorld(10, 70, "m3_neg"),
            toWorld(10, 92, "gnd_m34"),
            toWorld(10, 114, "m4_neg"),
            toWorld(10, 136, "m4_pos"),
            // Right 5-Way Screw Terminal (M1 & M2)
            toWorld(250, 48, "m1_pos"),
            toWorld(250, 70, "m1_neg"),
            toWorld(250, 92, "gnd_m12"),
            toWorld(250, 114, "m2_neg"),
            toWorld(250, 136, "m2_pos"),
            // Top EXT_PWR 2-Way Screw Terminal
            toWorld(42, 10, "ext_pwr"),
            toWorld(66, 10, "ext_gnd"),
            // Top-Right SERVO 1 & SERVO 2 Headers (16px spacing, inside 260px board)
            toWorld(140, 10, "srv1_sig"),
            toWorld(156, 10, "srv1_5v"),
            toWorld(172, 10, "srv1_gnd"),
            toWorld(196, 10, "srv2_sig"),
            toWorld(212, 10, "srv2_5v"),
            toWorld(228, 10, "srv2_gnd"),
            // Bottom Logic & PWM Headers
            toWorld(44, 165, "sh_5v"),
            toWorld(62, 165, "sh_gnd"),
            toWorld(108, 165, "d3"),
            toWorld(128, 165, "d5"),
            toWorld(148, 165, "d6"),
            toWorld(168, 165, "d11")
        );
    }
    // 22. Arduino Uno R3 Header Pins
    else if (c.type === "arduino-uno") {
        const allArdPins = [
            ...(ARDUINO_PINS?.digitalHigh || []),
            ...(ARDUINO_PINS?.digitalLow || []),
            ...(ARDUINO_PINS?.power || []),
            ...(ARDUINO_PINS?.analog || [])
        ];
        allArdPins.forEach(p => pts.push(toWorld(p.x, p.y, `ard_${p.name}`)));
    }
    // 23. Arduino Mega 2560 Header Pins
    else if (c.type === "arduino-mega") {
        const allMegaPins = [
            ...(ARDUINO_MEGA_PINS?.digitalHigh || []),
            ...(ARDUINO_MEGA_PINS?.digitalLow || []),
            ...(ARDUINO_MEGA_PINS?.communication || []),
            ...(ARDUINO_MEGA_PINS?.power || []),
            ...(ARDUINO_MEGA_PINS?.analog || []),
            ...(ARDUINO_MEGA_PINS?.dualDigital || [])
        ];
        allMegaPins.forEach(p => pts.push(toWorld(p.x, p.y, `mega_${p.name}`)));
    }
    // 24. Arduino Nano Header Pins
    else if (c.type === "arduino-nano") {
        const allNanoPins = [
            ...(ARDUINO_NANO_PINS?.topRow || []),
            ...(ARDUINO_NANO_PINS?.botRow || [])
        ];
        allNanoPins.forEach(p => pts.push(toWorld(p.x, p.y, `nano_${p.name}`)));
    }
    // 25. ESP32 DevKit Header Pins
    else if (c.type === "esp32" || c.type === "esp32-devkit" || c.type === "esp32-s3") {
        const allEspPins = [
            ...(ESP32_PINS?.leftCol || []),
            ...(ESP32_PINS?.rightCol || [])
        ];
        allEspPins.forEach(p => pts.push(toWorld(p.x, p.y, `esp_${p.name}`)));
    }
    // 26. Raspberry Pi Pico Header Pins
    else if (c.type === "rpi-pico" || c.type === "raspberry-pi" || c.type === "rpi-pico-2") {
        const allPicoPins = [
            ...(RPI_PICO_PINS?.leftCol || []),
            ...(RPI_PICO_PINS?.rightCol || [])
        ];
        allPicoPins.forEach(p => pts.push(toWorld(p.x, p.y, `pico_${p.name}`)));
    }
    // 26b. ESP8266 NodeMCU Header Pins
    else if (c.type === "esp8266-nodemcu" || c.type === "esp8266") {
        const allNodemcuPins = [
            ...(ESP8266_NODEMCU_PINS?.topRow || []),
            ...(ESP8266_NODEMCU_PINS?.botRow || [])
        ];
        allNodemcuPins.forEach(p => pts.push(toWorld(p.x, p.y, `nodemcu_${p.name}`)));
    }
    // 26c. STM32 Nucleo-64 Header Pins
    else if (c.type === "stm32-nucleo" || c.type === "stm32-f401re") {
        const allNucleoPins = [
            ...(STM32_NUCLEO_PINS?.topDigital || []),
            ...(STM32_NUCLEO_PINS?.botAnalogPower || [])
        ];
        allNucleoPins.forEach(p => pts.push(toWorld(p.x, p.y, `nucleo_${p.name}`)));
    }
    // 26d. Teensy 4.1 Header Pins
    else if (c.type === "teensy-41" || c.type === "teensy41") {
        const allTeensyPins = [
            ...(TEENSY41_PINS?.topRow || []),
            ...(TEENSY41_PINS?.botRow || [])
        ];
        allTeensyPins.forEach(p => pts.push(toWorld(p.x, p.y, `teensy_${p.name}`)));
    }
    // 26e. Custom Dev Boards (NXP, TI, PIC, Nordic, STM32 Blue/Black Pill, ATtiny85)
    else if (c.type === "nxp-lpc1768") {
        [...(NXP_LPC1768_PINS?.topRow || []), ...(NXP_LPC1768_PINS?.botRow || [])].forEach(p => pts.push(toWorld(p.x, p.y, `nxp_${p.name}`)));
    } else if (c.type === "ti-tiva-c") {
        [...(TI_TIVA_C_PINS?.leftCol || []), ...(TI_TIVA_C_PINS?.rightCol || [])].forEach(p => pts.push(toWorld(p.x, p.y, `tiva_${p.name}`)));
    } else if (c.type === "ti-msp430") {
        [...(TI_MSP430_PINS?.topRow || []), ...(TI_MSP430_PINS?.botRow || [])].forEach(p => pts.push(toWorld(p.x, p.y, `msp430_${p.name}`)));
    } else if (c.type === "pic18f4550") {
        [...(PIC18F4550_PINS?.topRow || []), ...(PIC18F4550_PINS?.botRow || [])].forEach(p => pts.push(toWorld(p.x, p.y, `pic18_${p.name}`)));
    } else if (c.type === "nordic-nrf52840") {
        [...(NORDIC_NRF52840_PINS?.topRow || []), ...(NORDIC_NRF52840_PINS?.botRow || [])].forEach(p => pts.push(toWorld(p.x, p.y, `nrf52840_${p.name}`)));
    } else if (c.type === "stm32-blue-pill" || c.type === "stm32-bluepill" || c.type === "stm32-black-pill") {
        [...(STM32_BLUEPILL_PINS?.leftCol || []), ...(STM32_BLUEPILL_PINS?.rightCol || [])].forEach(p => pts.push(toWorld(p.x, p.y, `bp_${p.name}`)));
    } else if (c.type === "attiny85") {
        [...(ATTINY85_PINS?.leftCol || []), ...(ATTINY85_PINS?.rightCol || [])].forEach(p => pts.push(toWorld(p.x, p.y, `attiny_${p.name}`)));
    }
    // 26B. WS2812B NeoPixel Strip (8-LED)
    else if (c.type === "neopixel-strip") {
        pts.push(
            toWorld(8, 13, "gnd"),
            toWorld(8, 27, "vcc"),
            toWorld(8, 41, "din"),
            toWorld(184, 27, "dout")
        );
    }
    // 26C. LoRa SX1278 / RFM95 Transceiver
    else if (c.type === "module-lora") {
        ["vcc", "gnd", "nss", "sck", "mosi", "miso", "rst", "dio0"].forEach((pin, idx) => {
            pts.push(toWorld(12 + idx * 16, 88, pin));
        });
    }
    // 26D. nRF24L01+ 2.4GHz Transceiver
    else if (c.type === "module-nrf24") {
        ["vcc", "gnd", "ce", "csn", "sck", "mosi", "miso", "irq"].forEach((pin, idx) => {
            pts.push(toWorld(10 + idx * 15, 76, pin));
        });
    }
    // 26E. MCP2515 CAN Bus Transceiver
    else if (c.type === "module-can") {
        ["vcc", "gnd", "cs", "so", "si", "sck", "int"].forEach((pin, idx) => {
            pts.push(toWorld(14 + idx * 16, 80, pin));
        });
        pts.push(toWorld(134, 28, "canh"), toWorld(134, 56, "canl"));
    }
    // 26F. HC-05 Bluetooth Module (6-Pin Header: STATE, RXD, TXD, GND, VCC, EN)
    else if (c.type === "module-bluetooth") {
        ["state", "rxd", "txd", "gnd", "vcc", "en"].forEach((pin, idx) => {
            pts.push(toWorld(18 + idx * 18, 68, pin));
        });
    }
    // 26G. Rectifier & Signal Diodes (1N4007, 1N4148): Anode (8,16), Cathode (88,16)
    else if (c.type === "diode-1n4007" || c.type === "diode-1n4148") {
        pts.push(
            toWorld(8, 16, "anode"),
            toWorld(88, 16, "cathode")
        );
    }
    // 26H. 8-Pin DIP ICs (NE555 Timer, LM358 Dual Op-Amp)
    else if (c.type === "ic-555" || c.type === "ic-lm358") {
        const leftLabels = c.type === "ic-555"
            ? ["gnd", "trig", "out", "reset"]
            : ["out1", "in1_neg", "in1_pos", "gnd"];
        const rightLabels = c.type === "ic-555"
            ? ["vcc", "disch", "thres", "ctrl"]
            : ["vcc", "out2", "in2_neg", "in2_pos"];
        leftLabels.forEach((lbl, idx) => pts.push(toWorld(8, 22 + idx * 18, lbl)));
        rightLabels.forEach((lbl, idx) => pts.push(toWorld(76, 22 + idx * 18, lbl)));
    }
    // 26I. Variable Bench DC Power Supply
    else if (c.type === "dc-supply") {
        pts.push(
            toWorld(116, 98, "pos"),
            toWorld(132, 98, "neg")
        );
    }
    // 26I2. Function Generator
    else if (c.type === "function-generator") {
        pts.push(
            toWorld(104, 134, "pos"),
            toWorld(120, 134, "neg")
        );
    }
    // 26I3. Bench Oscilloscope
    else if (c.type === "oscilloscope-bench") {
        pts.push(
            toWorld(80, 158, "pos"),
            toWorld(96, 158, "neg")
        );
    }
    // 26J. DHT22 Temp & Humidity Sensor (VCC, DATA, GND)
    else if (c.type === "sensor-dht22") {
        pts.push(
            toWorld(16, 86, "vcc"),
            toWorld(36, 86, "data"),
            toWorld(56, 86, "gnd")
        );
    }
    // 26K. MQ-2 Gas & Smoke Sensor (VCC, GND, DOUT, AOUT)
    else if (c.type === "sensor-mq2") {
        ["vcc", "gnd", "dout", "aout"].forEach((pin, idx) => {
            pts.push(toWorld(16 + idx * 16, 94, pin));
        });
    }
    // 26L. KY-040 Rotary Encoder (CLK, DT, SW, VCC, GND)
    else if (c.type === "rotary-encoder") {
        ["clk", "dt", "sw", "vcc", "gnd"].forEach((pin, idx) => {
            pts.push(toWorld(12 + idx * 15, 86, pin));
        });
    }
    // 26M. RC522 RFID Reader (SDA, SCK, MOSI, MISO, IRQ, GND, RST, 3V3)
    else if (c.type === "rfid-rc522") {
        ["sda", "sck", "mosi", "miso", "irq", "gnd", "rst", "vcc"].forEach((pin, idx) => {
            pts.push(toWorld(12 + idx * 13.5, 126, pin));
        });
    }
    // 26N. NEO-6M GPS Module (VCC, RX, TX, GND)
    else if (c.type === "gps-neo6m") {
        ["vcc", "rx", "tx", "gnd"].forEach((pin, idx) => {
            pts.push(toWorld(24 + idx * 20, 82, pin));
        });
    }
    // 27. Multimeter Probes
    else if (c.type === "multimeter") {
        const pRed = c.probeRed || { x: c.x + 160, y: c.y + 48 };
        const pBlack = c.probeBlack || { x: c.x + 160, y: c.y + 112 };
        pts.push(
            { x: pRed.x, y: pRed.y, term: "dmmRed", compId: c.id },
            { x: pBlack.x, y: pBlack.y, term: "dmmBlack", compId: c.id }
        );
    }

    if (pts.length === 0) {
        pts.push({ x: c.x, y: c.y, term: "origin", compId: c.id });
    }

    return pts;
}

/**
 * Automatically migrates legacy wire endpoints that were anchored to old or boundary coordinates,
 * snapping them seamlessly to accurate physical metallic terminal contacts.
 */
export function migrateLegacyComponentWires(wires = [], components = []) {
    if (!Array.isArray(wires) || !wires.length || !Array.isArray(components) || !components.length) return Array.isArray(wires) ? wires : [];
    // Modern L298N uses exact terminal coordinates in getComponentTerminalPoints; skip legacy L298N coordinate remapping
    // to prevent shifting ENA/IN2/IN4/OUT3/OUT4 wires onto wrong pins on load.
    const l298Components = [];
    const l293Shields = components.filter(c => c && c.type === "shield-l293d");
    if (!l298Components.length && !l293Shields.length) return wires;

    let hasChanged = false;
    const migrated = wires.map(w => {
        if (!w || !Array.isArray(w.points) || !w.points.length) return w;
        let pointsChanged = false;
        const newPoints = w.points.map(pt => {
            // Check L298N modules
            for (const c of l298Components) {
                const cx = c.x || 0;
                const cy = c.y || 0;
                const rotRad = ((c.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                const getPt = (lx, ly) => ({
                    x: Math.round(cx + lx * cos - ly * sin),
                    y: Math.round(cy + lx * sin + ly * cos)
                });

                // Mapping: [oldLocalX, oldLocalY, newLocalX, newLocalY]
                const oldToNew = [
                    // Logic header pins (old coordinates at bottom right -> new pins at bottom left)
                    [96, 160, 14, 150],
                    [110, 160, 24, 150],
                    [124, 160, 34, 150],
                    [138, 160, 44, 150],
                    [152, 160, 54, 150],
                    [166, 160, 64, 150],
                    // Power terminals (old bottom left -> new left terminal screws)
                    [20, 160, 8, 50],
                    [44, 160, 8, 78],
                    [68, 160, 8, 106],
                    [0, 50, 8, 50],
                    [0, 78, 8, 78],
                    [0, 106, 8, 106],
                    // Motor outputs
                    [0, 48, 68, 8],
                    [0, 80, 96, 8],
                    [68, 0, 68, 8],
                    [96, 0, 96, 8],
                    [160, 48, 68, 152],
                    [160, 80, 96, 152],
                    [68, 160, 68, 152],
                    [96, 160, 96, 152]
                ];

                let bestMatch = null;
                let minDist = 12; // Must be within 12px and strictly closest pin
                for (const [ox, oy, nx, ny] of oldToNew) {
                    const oldWorld = getPt(ox, oy);
                    const d = Math.hypot(pt.x - oldWorld.x, pt.y - oldWorld.y);
                    if (d < minDist) {
                        minDist = d;
                        bestMatch = getPt(nx, ny);
                    }
                }
                if (bestMatch) {
                    pointsChanged = true;
                    hasChanged = true;
                    return { x: bestMatch.x, y: bestMatch.y };
                }
            }

            // Check L293D Shields
            for (const c of l293Shields) {
                const cx = c.x || 0;
                const cy = c.y || 0;
                const rotRad = ((c.rotation || 0) * Math.PI) / 180;
                const cos = Math.cos(rotRad);
                const sin = Math.sin(rotRad);
                const getPt = (lx, ly) => ({
                    x: Math.round(cx + lx * cos - ly * sin),
                    y: Math.round(cy + lx * sin + ly * cos)
                });

                const oldToNew = [
                    [0, 48, 8, 48],
                    [0, 68, 8, 68],
                    [0, 88, 8, 88],
                    [0, 108, 8, 108],
                    [0, 128, 8, 128],
                    [0, 40, 8, 48],
                    [208, 40, 212, 48],
                    [220, 48, 212, 48],
                    [220, 68, 212, 68],
                    [220, 88, 212, 88],
                    [220, 108, 212, 108],
                    [220, 128, 212, 128],
                    [36, 0, 36, 8],
                    [56, 0, 56, 8],
                    [48, 160, 48, 156],
                    [64, 160, 64, 156],
                    [96, 160, 96, 156],
                    [110, 160, 110, 156],
                    [124, 160, 124, 156],
                    [138, 160, 138, 156]
                ];

                let bestMatchShield = null;
                let minDistShield = 12;
                for (const [ox, oy, nx, ny] of oldToNew) {
                    const oldWorld = getPt(ox, oy);
                    const d = Math.hypot(pt.x - oldWorld.x, pt.y - oldWorld.y);
                    if (d < minDistShield) {
                        minDistShield = d;
                        bestMatchShield = getPt(nx, ny);
                    }
                }
                if (bestMatchShield) {
                    pointsChanged = true;
                    hasChanged = true;
                    return { x: bestMatchShield.x, y: bestMatchShield.y };
                }
            }

            return pt;
        });

        return pointsChanged ? { ...w, points: newPoints } : w;
    });

    return hasChanged ? migrated : wires;
}

