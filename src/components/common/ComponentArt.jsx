import "./ComponentArt.css";

export function ComponentArt({ type, color = "#ef4444", className = "", size: _size = "normal" }) {
    const t = (type || "").toLowerCase();

    // 1. ARDUINO UNO R3
    if (t.startsWith("arduino-uno")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* PCB Surface */}
                <rect x="8" y="8" width="84" height="52" rx="4" fill="#008184" stroke="#004d40" strokeWidth="1.5" />
                {/* Silver USB-B Jack */}
                <rect x="5" y="16" width="12" height="14" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <rect x="7" y="19" width="4" height="8" rx="0.5" fill="#1e293b" />
                {/* Black DC Barrel Jack */}
                <rect x="5" y="38" width="14" height="16" rx="2" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                <circle cx="12" cy="46" r="3" fill="#18181b" stroke="#71717a" strokeWidth="1" />
                {/* Red Reset Button */}
                <rect x="18" y="14" width="7" height="7" rx="1.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                <circle cx="21.5" cy="17.5" r="2.2" fill="#ef4444" />
                {/* 16MHz Crystal */}
                <rect x="22" y="27" width="12" height="5" rx="2.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.6" />
                {/* ATmega328P DIP IC */}
                <rect x="38" y="36" width="36" height="12" rx="1.5" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                <circle cx="41" cy="42" r="1.5" fill="#3f3f46" />
                <text x="56" y="44.5" fill="#a1a1aa" fontSize="4.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">ATMEGA328P</text>
                {/* Top Headers */}
                <rect x="26" y="9.5" width="62" height="5" rx="1" fill="#0f172a" />
                {[...Array(10)].map((_, i) => (
                    <circle key={`ut-${i}`} cx={29 + i * 5.8} cy={12} r="1" fill="#fbbf24" />
                ))}
                {/* Bottom Headers */}
                <rect x="32" y="53.5" width="56" height="5" rx="1" fill="#0f172a" />
                {[...Array(8)].map((_, i) => (
                    <circle key={`ub-${i}`} cx={35 + i * 6.8} cy={56} r="1" fill="#fbbf24" />
                ))}
                <text x="58" y="24" fill="#ffffff" fontSize="6.5" fontWeight="900" textAnchor="middle" letterSpacing="0.05em">ARDUINO</text>
            </svg>
        );
    }

    // 2. ARDUINO MEGA 2560
    if (t.startsWith("arduino-mega")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="4" y="8" width="92" height="52" rx="4" fill="#005c5e" stroke="#00383a" strokeWidth="1.5" />
                {/* USB & DC */}
                <rect x="2" y="14" width="10" height="14" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <rect x="2" y="38" width="12" height="16" rx="2" fill="#09090b" />
                {/* ATmega2560 QFP Rotated */}
                <rect x="43" y="23" width="16" height="16" rx="1" fill="#09090b" stroke="#27272a" strokeWidth="0.8" transform="rotate(45 51 31)" />
                <text x="51" y="32" fill="#a1a1aa" fontSize="3.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MEGA 2560</text>
                {/* Extended Right Dual Row Header */}
                <rect x="88" y="12" width="5.5" height="44" rx="1" fill="#0f172a" />
                {[...Array(7)].map((_, i) => (
                    <circle key={`mr-${i}`} cx={90.7} cy={15 + i * 6} r="0.9" fill="#fbbf24" />
                ))}
                {/* Top Headers */}
                <rect x="14" y="9.5" width="70" height="4.5" rx="1" fill="#0f172a" />
                {/* Bottom Headers */}
                <rect x="18" y="54" width="66" height="4.5" rx="1" fill="#0f172a" />
            </svg>
        );
    }

    // 3. ARDUINO NANO
    if (t.startsWith("arduino-nano")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="12" y="16" width="76" height="36" rx="3.5" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                <rect x="8" y="26" width="8" height="16" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="30" y="26" width="12" height="12" rx="1" fill="#09090b" transform="rotate(45 36 32)" />
                <rect x="52" y="30" width="7" height="7" rx="1.5" fill="#334155" />
                <circle cx="55.5" cy="33.5" r="1.8" fill="#ef4444" />
                {/* Top/Bot Headers */}
                <rect x="20" y="17.5" width="62" height="4" rx="0.8" fill="#0f172a" />
                <rect x="20" y="46.5" width="62" height="4" rx="0.8" fill="#0f172a" />
                <text x="68" y="28" fill="#ffffff" fontSize="5.5" fontWeight="900">NANO</text>
            </svg>
        );
    }

    // 4. ESP32 DEVKIT & S3
    if (t.startsWith("esp32")) {
        const isS3 = t.includes("s3");
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="20" y="6" width="60" height="56" rx="4" fill="#18181b" stroke="#27272a" strokeWidth="1.5" />
                {/* Gold PCB Antenna */}
                <path d="M 34 10 L 38 10 L 38 14 L 42 14 L 42 10 L 46 10 L 46 14 L 50 14 L 50 10 L 54 10 L 54 14 L 58 14 L 58 10 L 62 10 L 62 14 L 66 14 L 66 10" fill="none" stroke="#eab308" strokeWidth="1.5" />
                {/* Metal RF Can */}
                <rect x="28" y="16" width="44" height="26" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <text x="50" y="28" fill="#334155" fontSize="5" fontWeight="900" textAnchor="middle">ESPRESSIF</text>
                <text x="50" y="35" fill="#475569" fontSize={isS3 ? "3.8" : "4.2"} fontFamily="monospace" textAnchor="middle">{isS3 ? "ESP32-S3-WROOM" : "ESP-WROOM-32"}</text>
                {/* CP2102 Bridge */}
                <rect x="44" y="44" width="12" height="10" rx="1" fill="#09090b" stroke="#27272a" strokeWidth="0.6" />
                {/* Type-C Hub at Bottom */}
                <rect x="42" y="58" width="16" height="5" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="46" y="59.5" width="8" height="2" rx="0.5" fill="#09090b" />
                {/* Pin Headers */}
                <rect x="21" y="10" width="5" height="48" rx="1" fill="#0f172a" />
                <rect x="74" y="10" width="5" height="48" rx="1" fill="#0f172a" />
            </svg>
        );
    }

    // 5. RASPBERRY PI PICO & PICO 2
    if (t.startsWith("rpi") || t === "pi" || t.includes("pico") || t.includes("raspberry")) {
        const isPico2 = t.includes("2");
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Raspberry Pi Signature Emerald Green PCB */}
                <rect x="16" y="10" width="68" height="48" rx="4" fill="#15803d" stroke="#14532d" strokeWidth="1.5" />
                {/* Micro-USB port on left */}
                <rect x="12" y="26" width="8" height="16" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="12" y="29" width="4" height="10" rx="0.5" fill="#0f172a" />
                {/* RP2040 / RP2350 SoC chip */}
                <rect x="38" y="25" width="20" height="18" rx="1.5" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                <text x="48" y="35" fill="#f8fafc" fontSize="4.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{isPico2 ? "RP2350" : "RP2040"}</text>
                <text x="48" y="40" fill="#94a3b8" fontSize="2.8" fontFamily="monospace" textAnchor="middle">ARM DUAL-CORE</text>
                {/* Winbond Flash Memory */}
                <rect x="62" y="26" width="10" height="7" rx="0.8" fill="#18181b" stroke="#27272a" strokeWidth="0.5" />
                {/* BOOTSEL Button */}
                <rect x="64" y="36" width="8" height="7" rx="1.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.6" />
                <circle cx="68" cy="39.5" r="1.8" fill="#3b82f6" />
                {/* User LED GP25 */}
                <circle cx="30" cy="20" r="1.8" fill="#22c55e" stroke="#16a34a" strokeWidth="0.5" />
                <text x="30" y="17" fill="#86efac" fontSize="3" fontWeight="bold" textAnchor="middle">LED</text>
                {/* Castellated Gold Edge Pads */}
                <rect x="16" y="11" width="68" height="3" rx="0.5" fill="#eab308" />
                <rect x="16" y="54" width="68" height="3" rx="0.5" fill="#eab308" />
                {[...Array(12)].map((_, i) => (
                    <circle key={`pt-${i}`} cx={20 + i * 5} cy={12.5} r="1" fill="#713f12" />
                ))}
                {[...Array(12)].map((_, i) => (
                    <circle key={`pb-${i}`} cx={20 + i * 5} cy={55.5} r="1" fill="#713f12" />
                ))}
                {/* Silkscreen text */}
                <text x="50" y="21" fill="#ffffff" fontSize="4.8" fontWeight="900" textAnchor="middle" letterSpacing="0.04em">{isPico2 ? "Raspberry Pi Pico 2" : "Raspberry Pi Pico"}</text>
            </svg>
        );
    }

    // 5b. ESP8266 NODEMCU
    if (t.includes("esp8266") || t.includes("nodemcu")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="16" y="10" width="68" height="48" rx="4" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
                {/* Metal RF Shield */}
                <rect x="28" y="18" width="38" height="26" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <text x="47" y="30" fill="#0f172a" fontSize="5" fontWeight="900" textAnchor="middle">ESP8266</text>
                <text x="47" y="37" fill="#475569" fontSize="3.5" fontFamily="monospace" textAnchor="middle">MOD-12E</text>
                {/* Gold PCB Meander Antenna */}
                <path d="M 18 20 L 23 20 L 23 24 L 18 24 L 18 28 L 23 28 L 23 32 L 18 32 L 18 36 L 23 36" fill="none" stroke="#eab308" strokeWidth="1.2" />
                {/* Micro-USB */}
                <rect x="80" y="27" width="6" height="14" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                {/* Dual row pins */}
                <rect x="20" y="11" width="60" height="3" fill="#ca8a04" />
                <rect x="20" y="54" width="60" height="3" fill="#ca8a04" />
                <text x="50" y="50" fill="#94a3b8" fontSize="4" fontWeight="bold" textAnchor="middle">NodeMCU</text>
            </svg>
        );
    }

    // 6. STM32 NUCLEO & BLUE/BLACK PILL
    if (t.startsWith("stm32")) {
        const isNucleo = t.includes("nucleo");
        const isBlackPill = t.includes("black");
        const pcbFill = isNucleo ? "#ffffff" : isBlackPill ? "#18181b" : "#1d4ed8";
        const pcbStroke = isNucleo ? "#94a3b8" : isBlackPill ? "#3f3f46" : "#1e40af";
        const textFill = isNucleo ? "#0284c7" : isBlackPill ? "#f8fafc" : "#ffffff";
        const headerPinFill = isBlackPill ? "#eab308" : "#cbd5e1";
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="14" y="10" width="72" height="48" rx="3.5" fill={pcbFill} stroke={pcbStroke} strokeWidth="1.5" />
                {/* USB Port (USB-C on Black Pill, Micro-USB on Blue Pill/Nucleo) */}
                <rect x="10" y="27" width="8" height="14" rx={isBlackPill ? "2.5" : "1.5"} fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                {/* Rotated STM32 QFP-48 MCU */}
                <rect x="42" y="26" width="16" height="16" rx="1" fill="#09090b" stroke={isBlackPill ? "#52525b" : "none"} strokeWidth="0.7" transform="rotate(45 50 34)" />
                {/* Top & Bottom Pin Headers */}
                <rect x="20" y="11.5" width="60" height="3.5" rx="0.8" fill="#0f172a" />
                <rect x="20" y="53" width="60" height="3.5" rx="0.8" fill="#0f172a" />
                {[...Array(11)].map((_, i) => (
                    <g key={`stm-pin-${i}`}>
                        <circle cx={24 + i * 5.2} cy="13.2" r="0.85" fill={headerPinFill} />
                        <circle cx={24 + i * 5.2} cy="54.7" r="0.85" fill={headerPinFill} />
                    </g>
                ))}
                {/* Reset / Boot Buttons on Black Pill */}
                {isBlackPill && (
                    <>
                        <rect x="24" y="29" width="5" height="5" rx="1" fill="#e2e8f0" />
                        <rect x="24" y="36" width="5" height="5" rx="1" fill="#e2e8f0" />
                        <circle cx="72" cy="34" r="1.8" fill="#38bdf8" />
                    </>
                )}
                <text x="50" y="22" fill={textFill} fontSize="4.6" fontWeight="bold" textAnchor="middle">
                    {isNucleo ? "NUCLEO-F446RE" : isBlackPill ? "STM32 BLACK PILL" : "STM32 BLUE PILL"}
                </text>
            </svg>
        );
    }

    // 6b. TEENSY 4.1
    if (t.includes("teensy")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="12" y="16" width="76" height="36" rx="3" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <rect x="8" y="27" width="7" height="14" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="36" y="26" width="16" height="16" rx="1" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
                <text x="44" y="35" fill="#e2e8f0" fontSize="3.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">i.MX RT1062</text>
                <text x="44" y="40" fill="#a1a1aa" fontSize="3" fontFamily="monospace" textAnchor="middle">600 MHz</text>
                <rect x="18" y="17.5" width="64" height="3.5" rx="0.5" fill="#ca8a04" />
                <rect x="18" y="47" width="64" height="3.5" rx="0.5" fill="#ca8a04" />
                <text x="68" y="28" fill="#38bdf8" fontSize="4.5" fontWeight="900">TEENSY 4.1</text>
            </svg>
        );
    }

    // 6c. NXP LPC1768 (mbed Cortex-M3)
    if (t.includes("lpc")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Cobalt Blue mbed PCB */}
                <rect x="8" y="14" width="84" height="40" rx="3.5" fill="#1e40af" stroke="#1e3a8a" strokeWidth="1.5" />
                {/* Mini-USB Jack on Left */}
                <rect x="4" y="26" width="9" height="16" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="5" y="29" width="4" height="10" rx="0.5" fill="#1e293b" />
                {/* Top & Bottom Gold 20-Pin Headers */}
                <rect x="16" y="15.5" width="72" height="3.5" rx="0.5" fill="#0f172a" />
                <rect x="16" y="49" width="72" height="3.5" rx="0.5" fill="#0f172a" />
                {[...Array(14)].map((_, i) => (
                    <g key={`nxp-${i}`}>
                        <circle cx={19 + i * 5} cy={17.2} r="0.9" fill="#fbbf24" />
                        <circle cx={19 + i * 5} cy={50.7} r="0.9" fill="#fbbf24" />
                    </g>
                ))}
                {/* NXP LPC1768 LQFP-100 Chip */}
                <rect x="38" y="25" width="18" height="18" rx="1" fill="#09090b" stroke="#334155" strokeWidth="0.8" />
                <text x="47" y="33.5" fill="#e2e8f0" fontSize="3.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">NXP</text>
                <text x="47" y="38.5" fill="#94a3b8" fontSize="3.1" fontFamily="monospace" textAnchor="middle">LPC1768</text>
                {/* Reset Button */}
                <rect x="21" y="30" width="7" height="7" rx="1.2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.6" />
                <circle cx="24.5" cy="33.5" r="1.8" fill="#38bdf8" />
                {/* 4 Status Blue LEDs on Right */}
                {[0, 1, 2, 3].map((i) => (
                    <rect key={`led-${i}`} x={66 + i * 5} y="32" width="3" height="4" rx="0.6" fill={i === 0 ? "#38bdf8" : "#1e293b"} stroke="#0284c7" strokeWidth="0.4" />
                ))}
                <text x="74" y="27" fill="#ffffff" fontSize="4.2" fontWeight="900" textAnchor="middle">mbed</text>
            </svg>
        );
    }

    // 6d. TI TIVA C LAUNCHPAD (EK-TM4C123GXL)
    if (t.includes("tiva")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* TI Crimson Red PCB */}
                <rect x="12" y="8" width="76" height="52" rx="4" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.5" />
                {/* Dual Micro-USB (Debug Top, Device Left) */}
                <rect x="42" y="5" width="14" height="7" rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.7" />
                <rect x="9" y="27" width="7" height="14" rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.7" />
                {/* White ICDI Divider Line */}
                <line x1="14" y1="22" x2="86" y2="22" stroke="#fca5a5" strokeWidth="0.7" strokeDasharray="2 1.5" />
                {/* BoosterPack Headers */}
                <rect x="18" y="25" width="5" height="30" rx="0.8" fill="#0f172a" />
                <rect x="77" y="25" width="5" height="30" rx="0.8" fill="#0f172a" />
                {[...Array(7)].map((_, i) => (
                    <g key={`tv-${i}`}>
                        <circle cx="20.5" cy={27 + i * 4.2} r="0.9" fill="#fbbf24" />
                        <circle cx="79.5" cy={27 + i * 4.2} r="0.9" fill="#fbbf24" />
                    </g>
                ))}
                {/* TM4C123G QFP-64 Chip */}
                <rect x="41" y="30" width="18" height="18" rx="1" fill="#09090b" stroke="#27272a" strokeWidth="0.8" transform="rotate(45 50 39)" />
                <text x="50" y="39.5" fill="#e2e8f0" fontSize="3.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">TM4C123</text>
                {/* RGB User LED */}
                <circle cx="50" cy="53" r="2.2" fill="#38bdf8" stroke="#ffffff" strokeWidth="0.5" />
                {/* SW1 & SW2 Tactile Buttons */}
                <rect x="28" y="49" width="6" height="6" rx="1" fill="#e2e8f0" />
                <rect x="66" y="49" width="6" height="6" rx="1" fill="#e2e8f0" />
                <text x="50" y="17.5" fill="#ffffff" fontSize="4.2" fontWeight="900" textAnchor="middle">TI TIVA C</text>
            </svg>
        );
    }

    // 6e. TI MSP430 LAUNCHPAD (MSP-EXP430G2)
    if (t.includes("msp430")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* TI Crimson Red PCB */}
                <rect x="14" y="10" width="72" height="48" rx="3.5" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.5" />
                {/* Mini-USB on Left */}
                <rect x="10" y="26" width="8" height="16" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                {/* White Emulator Dashed Divider */}
                <line x1="34" y1="12" x2="34" y2="56" stroke="#fca5a5" strokeWidth="0.8" strokeDasharray="2 1.5" />
                {/* 20-Pin DIP Socket + MSP430G2553 IC */}
                <rect x="45" y="23" width="28" height="22" rx="1.5" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
                <rect x="48" y="26" width="22" height="16" rx="1" fill="#09090b" />
                <text x="59" y="35.5" fill="#cbd5e1" fontSize="3.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MSP430G2</text>
                {/* Top & Bottom BoosterPack Headers */}
                <rect x="40" y="11.5" width="38" height="3.5" rx="0.6" fill="#0f172a" />
                <rect x="40" y="53" width="38" height="3.5" rx="0.6" fill="#0f172a" />
                {/* Red & Green LEDs */}
                <circle cx="80" cy="24" r="1.8" fill="#ef4444" />
                <circle cx="80" cy="31" r="1.8" fill="#22c55e" />
                {/* P1.3 & RESET Buttons */}
                <rect x="77" y="42" width="5.5" height="5.5" rx="1" fill="#e2e8f0" />
                <text x="24" y="18" fill="#ffffff" fontSize="3.6" fontWeight="900" textAnchor="middle">MSP430</text>
            </svg>
        );
    }

    // 6f. MICROCHIP PIC18F4550 (PDIP-40)
    if (t.includes("pic18")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 20 Top & 20 Bottom Silver DIP Pins */}
                {[...Array(16)].map((_, i) => (
                    <g key={`pic-${i}`}>
                        <rect x={14 + i * 4.6} y="16" width="2.2" height="6" rx="0.5" fill="#cbd5e1" />
                        <rect x={14 + i * 4.6} y="46" width="2.2" height="6" rx="0.5" fill="#cbd5e1" />
                    </g>
                ))}
                {/* Matte Black Epoxy PDIP-40 Body */}
                <rect x="10" y="21" width="80" height="26" rx="2.5" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                {/* Left U-Notch & Pin 1 Dot */}
                <circle cx="10" cy="34" r="3.5" fill="#1e293b" stroke="#3f3f46" strokeWidth="0.8" />
                <circle cx="17" cy="41" r="1.8" fill="#52525b" />
                <text x="52" y="32" fill="#e2e8f0" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MICROCHIP</text>
                <text x="52" y="39" fill="#94a3b8" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">PIC18F4550-I/P</text>
            </svg>
        );
    }

    // 6g. NORDIC NRF52840 (BLE 5.4 / 2.4GHz)
    if (t.includes("nrf52840") || t.includes("nordic")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Nordic Teal-Blue PCB */}
                <rect x="12" y="14" width="76" height="40" rx="3.5" fill="#0369a1" stroke="#0284c7" strokeWidth="1.5" />
                {/* Micro-USB on Left */}
                <rect x="8" y="27" width="8" height="14" rx="1.5" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                {/* Gold PCB Meander BLE Antenna on Right */}
                <path d="M 76 23 L 82 23 L 82 27 L 76 27 L 76 31 L 82 31 L 82 35 L 76 35 L 76 39 L 82 39 L 82 43 L 76 43" fill="none" stroke="#eab308" strokeWidth="1.3" />
                {/* nRF52840 QFN-73 SoC */}
                <rect x="38" y="26" width="16" height="16" rx="1" fill="#09090b" stroke="#334155" strokeWidth="0.8" />
                <text x="46" y="34" fill="#38bdf8" fontSize="3.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">nRF</text>
                <text x="46" y="39" fill="#e2e8f0" fontSize="3.1" fontFamily="monospace" textAnchor="middle">52840</text>
                {/* User LED & Reset */}
                <circle cx="28" cy="30" r="1.8" fill="#22c55e" />
                <rect x="24" y="36" width="6" height="6" rx="1" fill="#e2e8f0" />
                {/* Top & Bottom Gold Headers */}
                <rect x="18" y="15.5" width="54" height="3.5" rx="0.5" fill="#0f172a" />
                <rect x="18" y="49" width="54" height="3.5" rx="0.5" fill="#0f172a" />
                <text x="64" y="26" fill="#ffffff" fontSize="3.8" fontWeight="900" textAnchor="middle">BLE 5.4</text>
            </svg>
        );
    }

    // 7. ATTINY85 DIP-8
    if (t.startsWith("attiny")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Silver IC Pins */}
                <line x1="26" y1="22" x2="32" y2="22" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="26" y1="30" x2="32" y2="30" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="26" y1="38" x2="32" y2="38" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="26" y1="46" x2="32" y2="46" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="68" y1="22" x2="74" y2="22" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="68" y1="30" x2="74" y2="30" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="68" y1="38" x2="74" y2="38" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="68" y1="46" x2="74" y2="46" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                {/* Black Epoxy Body */}
                <rect x="32" y="16" width="36" height="36" rx="3" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                {/* Notch */}
                <circle cx="50" cy="16" r="3" fill="#27272a" />
                <circle cx="38" cy="22" r="1.5" fill="#52525b" />
                <text x="50" y="35" fill="#a1a1aa" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">ATTINY</text>
                <text x="50" y="42" fill="#71717a" fontSize="4.2" fontFamily="monospace" textAnchor="middle">85-20PU</text>
            </svg>
        );
    }

    // 8. BREADBOARDS
    if (t.startsWith("breadboard")) {
        const isFull = t === "breadboard-full";
        const isMini = t === "breadboard-mini";
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x={isFull ? 4 : 8} y="14" width={isFull ? 92 : 84} height="40" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                {!isMini && (
                    <>
                        <line x1="12" y1="19" x2="88" y2="19" stroke="#ef4444" strokeWidth="1.2" />
                        <line x1="12" y1="23" x2="88" y2="23" stroke="#3b82f6" strokeWidth="1.2" />
                        <line x1="12" y1="45" x2="88" y2="45" stroke="#ef4444" strokeWidth="1.2" />
                        <line x1="12" y1="49" x2="88" y2="49" stroke="#3b82f6" strokeWidth="1.2" />
                    </>
                )}
                <line x1="12" y1="34" x2="88" y2="34" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 2" />
                <text x="50" y="32" fill="#64748b" fontSize="5" fontWeight="bold" textAnchor="middle">
                    {isFull ? "BREADBOARD 830-PT" : isMini ? "MINI 170-PT" : "BREADBOARD 400-PT"}
                </text>
            </svg>
        );
    }

    // 9. RESISTOR
    if (t === "resistor") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="8" y1="34" x2="30" y2="34" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="70" y1="34" x2="92" y2="34" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <rect x="28" y="24" width="44" height="20" rx="5" fill="#d97706" stroke="#b45309" strokeWidth="1.2" />
                <rect x="36" y="24" width="4" height="20" fill="#dc2626" />
                <rect x="45" y="24" width="4" height="20" fill="#dc2626" />
                <rect x="54" y="24" width="4" height="20" fill="#78350f" />
                <rect x="64" y="24" width="4" height="20" fill="#fbbf24" />
            </svg>
        );
    }

    // 10. LED (ALL COLORS)
    if (t.startsWith("led") && t !== "led-rgb" && t !== "led-matrix-max7219") {
        const ledColor = t.includes("green") ? "#10b981" : 
                         t.includes("blue") ? "#3b9cff" : 
                         t.includes("yellow") ? "#eab308" : 
                         t.includes("rgb") ? "#a855f7" : (color || "#ef4444");
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Silver Anode & Cathode Leads */}
                <line x1="44" y1="42" x2="44" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="56" y1="42" x2="56" y2="62" stroke="#cbd5e1" strokeWidth="2.5" />
                {/* LED Brim */}
                <rect x="37" y="40" width="26" height="5" rx="1.5" fill={ledColor} stroke="#000" strokeOpacity="0.25" />
                {/* Diffused Bulb Dome */}
                <path d="M 39 40 C 39 16, 61 16, 61 40 Z" fill={ledColor} />
                {/* Glow & Specular Highlight */}
                <circle cx="46" cy="27" r="4" fill="#ffffff" fillOpacity="0.5" />
                <circle cx="50" cy="28" r="14" fill={ledColor} fillOpacity="0.25" />
            </svg>
        );
    }

    // 11. PUSH BUTTON (TACTILE)
    if (t.startsWith("push") || t === "button") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 4 Silver Bent Leads */}
                <line x1="24" y1="24" x2="32" y2="24" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="24" y1="44" x2="32" y2="44" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="68" y1="24" x2="76" y2="24" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <line x1="68" y1="44" x2="76" y2="44" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                {/* Square Body */}
                <rect x="32" y="18" width="36" height="32" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                <circle cx="36" cy="22" r="1.5" fill="#64748b" />
                <circle cx="64" cy="22" r="1.5" fill="#64748b" />
                <circle cx="36" cy="46" r="1.5" fill="#64748b" />
                <circle cx="64" cy="46" r="1.5" fill="#64748b" />
                {/* Round Actuator Plunger */}
                <circle cx="50" cy="34" r="11" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                <circle cx="50" cy="34" r="8.5" fill="#3b82f6" />
                <circle cx="48" cy="32" r="2.5" fill="#93c5fd" fillOpacity="0.6" />
            </svg>
        );
    }

    // 12. POTENTIOMETER
    if (t === "potentiometer") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="38" y1="48" x2="38" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="50" y1="48" x2="50" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="62" y1="48" x2="62" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <circle cx="50" cy="30" r="20" fill="#1e293b" stroke="#334155" strokeWidth="2" />
                <circle cx="50" cy="30" r="14" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                <line x1="50" y1="30" x2="50" y2="18" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
        );
    }

    // 13. SLIDE SWITCH (SPDT)
    if (t === "slide-switch" || t === "switch-spdt") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="38" y1="44" x2="38" y2="58" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="50" y1="44" x2="50" y2="58" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="62" y1="44" x2="62" y2="58" stroke="#cbd5e1" strokeWidth="2.5" />
                <rect x="28" y="20" width="44" height="24" rx="3" fill="#475569" stroke="#334155" strokeWidth="1.5" />
                <rect x="34" y="30" width="32" height="4" rx="1" fill="#0f172a" />
                <rect x="44" y="14" width="12" height="18" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
            </svg>
        );
    }

    // 14. TOGGLE SWITCH (SPST)
    if (t === "switch-spst") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="24" y="18" width="52" height="32" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                <circle cx="50" cy="34" r="10" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                <line x1="50" y1="34" x2="62" y2="20" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
                <circle cx="62" cy="20" r="3" fill="#94a3b8" />
                <rect x="16" y="32" width="8" height="4" rx="1" fill="#94a3b8" />
                <rect x="76" y="32" width="8" height="4" rx="1" fill="#94a3b8" />
            </svg>
        );
    }

    // 15. BATTERY 9V
    if (t === "battery-9v") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="32" y="14" width="36" height="48" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="32" y="14" width="36" height="13" rx="1" fill="#f97316" />
                <rect x="38" y="8" width="7" height="6" rx="1" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <circle cx="60" cy="11" r="3.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <text x="50" y="44" fill="#e2e8f0" fontSize="10" fontWeight="bold" textAnchor="middle">9V</text>
            </svg>
        );
    }

    // 16. BATTERY COIN (CR2032 3V)
    if (t === "battery-coin") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <circle cx="50" cy="34" r="22" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="50" cy="34" r="18" fill="#f1f5f9" />
                <text x="50" y="31" fill="#334155" fontSize="11" fontWeight="bold" textAnchor="middle">+</text>
                <text x="50" y="42" fill="#64748b" fontSize="6" fontWeight="bold" textAnchor="middle">CR2032 3V</text>
            </svg>
        );
    }

    // 17. BATTERY AA / AAA CASE
    if (t.startsWith("battery-aa") || t.startsWith("battery-aaa")) {
        const isAA = t.startsWith("battery-aa");
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="18" y="12" width="64" height="44" rx="4" fill="#18181b" stroke="#27272a" strokeWidth="1.5" />
                <rect x="24" y="17" width="52" height="15" rx="2" fill="#0284c7" stroke="#0369a1" strokeWidth="1" />
                <rect x="72" y="20" width="3" height="9" rx="0.5" fill="#cbd5e1" />
                <rect x="24" y="36" width="52" height="15" rx="2" fill="#0284c7" stroke="#0369a1" strokeWidth="1" />
                <rect x="21" y="39" width="3" height="9" rx="0.5" fill="#cbd5e1" />
                <path d="M 82 22 Q 92 18 92 28" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                <path d="M 82 46 Q 92 50 92 40" fill="none" stroke="#09090b" strokeWidth="2" strokeLinecap="round" />
                <text x="50" y="27" fill="#ffffff" fontSize="5.5" fontWeight="bold" textAnchor="middle">{isAA ? "AA 3.0V" : "AAA 3.0V"}</text>
            </svg>
        );
    }

    // 18. BUZZER (PIEZO)
    if (t === "buzzer") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="42" y1="48" x2="42" y2="60" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="58" y1="48" x2="58" y2="60" stroke="#0f172a" strokeWidth="2.5" />
                <circle cx="50" cy="32" r="20" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                <circle cx="50" cy="32" r="7" fill="#1e293b" />
                <path d="M 74 24 A 10 10 0 0 1 74 40" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
                <text x="42" y="24" fill="#ef4444" fontSize="7" fontWeight="bold">+</text>
            </svg>
        );
    }

    // 19. LCD 1602 SCREEN
    if (t === "lcd-1602") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="10" y="12" width="80" height="44" rx="3.5" fill="#006644" stroke="#004d33" strokeWidth="1.5" />
                <rect x="16" y="18" width="68" height="32" rx="2" fill="#0f172a" />
                <rect x="20" y="22" width="60" height="24" rx="1" fill="#0284c7" fillOpacity="0.3" />
                <text x="24" y="33" fill="#38bdf8" fontSize="6" fontFamily="monospace" fontWeight="bold">TwinLab X 1602</text>
                <text x="24" y="42" fill="#38bdf8" fontSize="5.5" fontFamily="monospace">Ready: I2C 0x27</text>
                <circle cx="8" cy="24" r="1.5" fill="#ca8a04" />
                <circle cx="8" cy="30" r="1.5" fill="#ca8a04" />
                <circle cx="8" cy="36" r="1.5" fill="#ca8a04" />
                <circle cx="8" cy="42" r="1.5" fill="#ca8a04" />
            </svg>
        );
    }

    // 19b. 0.96" OLED DISPLAY (SSD1306 128x64 I2C / SPI)
    if (t.includes("oled") || t.includes("ssd1306")) {
        const isSpi = t.includes("spi");
        const pinXs = isSpi ? [32, 38, 44, 50, 56, 62, 68] : [38, 46, 54, 62];
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Deep Blue PCB */}
                <rect x="20" y="6" width="60" height="56" rx="3.5" fill="#0f2952" stroke="#1e3a8a" strokeWidth="1.5" />
                {/* Top I2C / SPI Pins */}
                {pinXs.map((cx, idx) => (
                    <circle key={`op-${idx}`} cx={cx} cy="11" r="1.6" fill="#ca8a04" stroke="#713f12" strokeWidth="0.6" />
                ))}
                {/* 4 Corner Mounting Holes */}
                <circle cx="25" cy="11" r="2" fill="#0f172a" stroke="#ca8a04" strokeWidth="0.8" />
                <circle cx="75" cy="11" r="2" fill="#0f172a" stroke="#ca8a04" strokeWidth="0.8" />
                <circle cx="25" cy="57" r="2" fill="#0f172a" stroke="#ca8a04" strokeWidth="0.8" />
                <circle cx="75" cy="57" r="2" fill="#0f172a" stroke="#ca8a04" strokeWidth="0.8" />
                {/* Black Glass OLED Panel */}
                <rect x="24" y="18" width="52" height="36" rx="2" fill="#09090b" stroke="#27272a" strokeWidth="1" />
                {/* Yellow Top Band + Cyan Main Graphic */}
                <text x="50" y="27" fill="#facc15" fontSize="4.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{isSpi ? "SSD1306 SPI" : "SSD1306 I2C"}</text>
                <rect x="28" y="31" width="44" height="1" fill="#38bdf8" opacity="0.4" />
                <text x="50" y="40" fill="#38bdf8" fontSize="5.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">128 x 64</text>
                <circle cx="34" cy="47" r="3" fill="none" stroke="#38bdf8" strokeWidth="1" />
                <line x1="42" y1="49" x2="68" y2="45" stroke="#38bdf8" strokeWidth="1.2" />
            </svg>
        );
    }

    // 19c. BRUSHLESS DRONE MOTOR (2205 2300KV BLDC)
    if (t === "motor-bldc" || t.includes("bldc")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 3 Phase Leads */}
                <line x1="20" y1="54" x2="36" y2="44" stroke="#ef4444" strokeWidth="2.5" />
                <line x1="28" y1="58" x2="40" y2="46" stroke="#eab308" strokeWidth="2.5" />
                <line x1="36" y1="62" x2="44" y2="48" stroke="#3b82f6" strokeWidth="2.5" />
                {/* Outrunner Motor Bell */}
                <circle cx="54" cy="34" r="20" fill="#18181b" stroke="#ca8a04" strokeWidth="2" />
                <circle cx="54" cy="34" r="14" fill="#27272a" stroke="#eab308" strokeWidth="1" strokeDasharray="3 2" />
                {/* Propeller Blades */}
                <ellipse cx="32" cy="26" rx="18" ry="4" transform="rotate(-25 32 26)" fill="#38bdf8" opacity="0.85" />
                <ellipse cx="76" cy="42" rx="18" ry="4" transform="rotate(-25 76 42)" fill="#38bdf8" opacity="0.85" />
                <circle cx="54" cy="34" r="5" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <text x="54" y="62" fill="#facc15" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">2300KV BLDC</text>
            </svg>
        );
    }

    // 19d. 30A BLDC ESC (DRONE SPEED CONTROLLER)
    if (t === "esc-30a" || t.includes("esc")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Heat-Shrink Body */}
                <rect x="22" y="18" width="56" height="32" rx="3" fill="#09090b" stroke="#ef4444" strokeWidth="1.5" />
                <rect x="26" y="22" width="48" height="24" rx="2" fill="#18181b" />
                <text x="50" y="34" fill="#f8fafc" fontSize="6.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">30A ESC</text>
                <text x="50" y="42" fill="#facc15" fontSize="4.2" fontFamily="monospace" textAnchor="middle">BLHeli_S 5V BEC</text>
                {/* Left Battery + Signal Leads */}
                <line x1="8" y1="24" x2="22" y2="24" stroke="#ef4444" strokeWidth="3" />
                <line x1="8" y1="32" x2="22" y2="32" stroke="#475569" strokeWidth="3" />
                <line x1="8" y1="42" x2="22" y2="42" stroke="#f97316" strokeWidth="2" />
                {/* Right 3-Phase Motor Leads */}
                <line x1="78" y1="24" x2="92" y2="24" stroke="#eab308" strokeWidth="2.5" />
                <line x1="78" y1="34" x2="92" y2="34" stroke="#3b82f6" strokeWidth="2.5" />
                <line x1="78" y1="44" x2="92" y2="44" stroke="#ef4444" strokeWidth="2.5" />
            </svg>
        );
    }

    // 19e. NEMA 17 STEPPER MOTOR
    if (t === "motor-stepper" || t.includes("stepper")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="28" y="10" width="44" height="44" rx="4" fill="#18181b" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="34" cy="16" r="2" fill="#94a3b8" />
                <circle cx="66" cy="16" r="2" fill="#94a3b8" />
                <circle cx="34" cy="48" r="2" fill="#94a3b8" />
                <circle cx="66" cy="48" r="2" fill="#94a3b8" />
                <circle cx="50" cy="32" r="14" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
                <circle cx="50" cy="32" r="5" fill="#0f172a" />
                <text x="50" y="63" fill="#94a3b8" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">NEMA 17 (1.8°)</text>
            </svg>
        );
    }

    // 19f. A4988 STEPPER DRIVER
    if (t === "driver-a4988" || t.includes("a4988")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="24" y="12" width="52" height="44" rx="3" fill="#b91c1c" stroke="#991b1b" strokeWidth="1.5" />
                {/* Silver Heatsink */}
                <rect x="38" y="22" width="24" height="24" rx="1.5" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <line x1="42" y1="22" x2="42" y2="46" stroke="#64748b" strokeWidth="1" />
                <line x1="48" y1="22" x2="48" y2="46" stroke="#64748b" strokeWidth="1" />
                <line x1="54" y1="22" x2="54" y2="46" stroke="#64748b" strokeWidth="1" />
                {/* Pin Headers */}
                <rect x="26" y="16" width="4" height="36" fill="#0f172a" />
                <rect x="70" y="16" width="4" height="36" fill="#0f172a" />
                <text x="50" y="64" fill="#fca5a5" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">A4988 DRIVER</text>
            </svg>
        );
    }

    // 19g. 3S 11.1V LIPO BATTERY PACK
    if (t === "battery-lipo" || t.includes("lipo")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="16" y="16" width="68" height="36" rx="4" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
                <rect x="22" y="21" width="56" height="26" rx="2" fill="#09090b" />
                <text x="50" y="33" fill="#facc15" fontSize="6.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">3S 11.1V LiPo</text>
                <text x="50" y="42" fill="#94a3b8" fontSize="4.5" fontFamily="monospace" textAnchor="middle">2200mAh 45C XT60</text>
                <line x1="84" y1="26" x2="94" y2="26" stroke="#ef4444" strokeWidth="3.5" />
                <line x1="84" y1="42" x2="94" y2="42" stroke="#475569" strokeWidth="3.5" />
            </svg>
        );
    }

    // 19h. MPU-6050 6-AXIS GYRO + ACCEL
    if (t === "sensor-mpu6050" || t.includes("mpu6050")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="18" y="14" width="64" height="40" rx="3" fill="#1d4ed8" stroke="#1e40af" strokeWidth="1.5" />
                <rect x="42" y="26" width="16" height="16" rx="1" fill="#09090b" stroke="#475569" strokeWidth="0.8" />
                <text x="50" y="22" fill="#ffffff" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">GY-521 MPU6050</text>
                <text x="50" y="49" fill="#93c5fd" fontSize="4.2" fontFamily="monospace" textAnchor="middle">6-AXIS IMU (I2C)</text>
                {[30, 38, 46, 54, 62, 70].map((cx, i) => (
                    <circle key={`mp-${i}`} cx={cx} cy="16" r="1.4" fill="#fbbf24" />
                ))}
            </svg>
        );
    }

    // 20. MULTIMETER
    if (t === "multimeter") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="32" y="8" width="36" height="52" rx="4" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
                <rect x="36" y="12" width="28" height="13" rx="1.5" fill="#14532d" />
                <text x="50" y="21.5" fill="#4ade80" fontSize="7.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">5.00 V</text>
                <circle cx="50" cy="36" r="8" fill="#0f172a" />
                <line x1="50" y1="36" x2="50" y2="30" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
                <circle cx="42" cy="52" r="2.5" fill="#0f172a" />
                <circle cx="58" cy="52" r="2.5" fill="#dc2626" />
            </svg>
        );
    }

    // 21. OSCILLOSCOPE
    if (t === "oscilloscope") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="14" y="10" width="72" height="48" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                <rect x="18" y="14" width="46" height="34" rx="2" fill="#09090b" stroke="#1e293b" strokeWidth="1" />
                {/* Waveform */}
                <path d="M 20 31 Q 26 21 32 31 T 44 31 T 56 31 T 62 31" fill="none" stroke="#22c55e" strokeWidth="1.5" />
                {/* Dials on right */}
                <circle cx="74" cy="22" r="4" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
                <circle cx="74" cy="34" r="4" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
                <circle cx="74" cy="46" r="3" fill="#ca8a04" />
            </svg>
        );
    }

    // 22. PHOTORESISTOR (LDR)
    if (t === "photoresistor") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="44" y1="46" x2="44" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="56" y1="46" x2="56" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <circle cx="50" cy="30" r="16" fill="#fed7aa" stroke="#fb923c" strokeWidth="1.5" />
                <path d="M 40 24 C 45 24, 45 28, 50 28 C 55 28, 55 32, 60 32 C 60 36, 40 36, 40 40" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
            </svg>
        );
    }

    // 23. CERAMIC CAPACITOR (100nF)
    if (t === "capacitor-ceramic") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="45" y1="42" x2="45" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="55" y1="42" x2="55" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <circle cx="50" cy="28" r="15" fill="#ea580c" stroke="#c2410c" strokeWidth="1" />
                <text x="50" y="32" fill="#ffffff" fontSize="7" fontWeight="bold" textAnchor="middle">104</text>
            </svg>
        );
    }

    // 24. ELECTROLYTIC CAPACITOR (10uF)
    if (t === "capacitor-electrolytic") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="45" y1="46" x2="45" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="55" y1="46" x2="55" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <rect x="38" y="14" width="24" height="34" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.2" />
                <rect x="52" y="14" width="6" height="34" fill="#e2e8f0" />
                <text x="55" y="30" fill="#0f172a" fontSize="7" fontWeight="bold" textAnchor="middle">-</text>
            </svg>
        );
    }

    // 25. JUMPER WIRE TOOL
    if (t.startsWith("wire")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <path d="M 20 48 C 24 16, 76 16, 80 48" fill="none" stroke="#22c55e" strokeWidth="5" strokeLinecap="round" />
                <rect x="16" y="44" width="8" height="8" rx="1.5" fill="#0f172a" />
                <rect x="76" y="44" width="8" height="8" rx="1.5" fill="#0f172a" />
                <line x1="20" y1="52" x2="20" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="80" y1="52" x2="80" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
            </svg>
        );
    }

    // 26. STARTER: LED + RESISTOR & 9V POWER AND LED (Realistic Workspace View)
    if (t === "starter-led-resistor" || t === "starter-battery-led") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="0" y="0" width="100" height="68" rx="6" fill="#0b101b" />
                {[...Array(6)].map((_, r) =>
                    [...Array(9)].map((_, c) => (
                        <circle key={`dot-${r}-${c}`} cx={6 + c * 11} cy={6 + r * 11} r="0.5" fill="#334155" opacity="0.4" />
                    ))
                )}
                {/* Solderless Half-Size Breadboard in Workspace */}
                <rect x="28" y="7" width="68" height="45" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                <line x1="32" y1="10" x2="92" y2="10" stroke="#ef4444" strokeWidth="0.8" />
                <line x1="32" y1="13" x2="92" y2="13" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="30" y1="29.5" x2="94" y2="29.5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 1" />
                <line x1="32" y1="46" x2="92" y2="46" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="32" y1="49" x2="92" y2="49" stroke="#ef4444" strokeWidth="0.8" />
                {[...Array(9)].map((_, c) => (
                    <g key={`bb-pts-${c}`} fill="#475569" opacity="0.75">
                        <rect x={34 + c * 6.5} y="17" width="1.2" height="1.2" rx="0.2" />
                        <rect x={34 + c * 6.5} y="21" width="1.2" height="1.2" rx="0.2" />
                        <rect x={34 + c * 6.5} y="25" width="1.2" height="1.2" rx="0.2" />
                        <rect x={34 + c * 6.5} y="33" width="1.2" height="1.2" rx="0.2" />
                        <rect x={34 + c * 6.5} y="37" width="1.2" height="1.2" rx="0.2" />
                        <rect x={34 + c * 6.5} y="41" width="1.2" height="1.2" rx="0.2" />
                    </g>
                ))}
                {/* 5mm Red LED */}
                <g transform="translate(68, 2)">
                    <path d="M 2 7 C 2 1.5, 10 1.5, 10 7 Z" fill="#ef4444" stroke="#dc2626" strokeWidth="0.5" />
                    <circle cx="5" cy="4" r="1.1" fill="#ffffff" opacity="0.8" />
                    <rect x="1.5" y="6.8" width="9" height="1.5" rx="0.3" fill="#991b1b" />
                    <line x1="4" y1="8.3" x2="4" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                    <line x1="8" y1="8.3" x2="8" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                </g>
                {/* Axial Resistor with Color Bands */}
                <line x1="44" y1="21" x2="48" y2="21" stroke="#94a3b8" strokeWidth="0.8" />
                <line x1="60" y1="21" x2="64" y2="21" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="48" y="19" width="12" height="4.2" rx="1.4" fill="#d97706" stroke="#b45309" strokeWidth="0.4" />
                <rect x="50.2" y="19" width="1.2" height="4.2" fill="#dc2626" />
                <rect x="52.6" y="19" width="1.2" height="4.2" fill="#dc2626" />
                <rect x="55" y="19" width="1.2" height="4.2" fill="#78350f" />
                <rect x="57.4" y="19" width="1" height="4.2" fill="#fbbf24" />
                {/* 9V Battery */}
                <g transform="translate(4, 20)">
                    <rect x="3.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="13.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="0" y="0" width="21" height="7.5" rx="1.5" fill="#c2410c" />
                    <circle cx="5.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="5.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">−</text>
                    <circle cx="15.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="15.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">+</text>
                    <rect x="0" y="7.5" width="21" height="32" rx="1.5" fill="#09090b" stroke="#18181b" strokeWidth="0.5" />
                    <rect x="3" y="11" width="15" height="10" rx="1.2" fill="#042f2e" stroke="#115e59" strokeWidth="0.5" />
                    <text x="10.5" y="18" fill="#34d399" fontSize="5.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">9V</text>
                    <text x="10.5" y="27" fill="#71717a" fontSize="2.2" fontFamily="sans-serif" textAnchor="middle">DC VOLTAGE</text>
                </g>
                {/* Curved Jumper Wires */}
                <path d="M 19.5 17 C 22 10, 32 10, 38 10" fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M 40 10 C 41 15, 41 18, 44 21" fill="none" stroke="#10b981" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 64 21 C 67 17, 69 17, 72 19" fill="none" stroke="#10b981" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 76 19 C 85 36, 32 50, 9.5 17" fill="none" stroke="#09090b" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 76 19 C 85 36, 32 50, 9.5 17" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    // 27. STARTER: VARIABLE POT + LED (Dimmer on Breadboard)
    if (t === "starter-pot-led") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="0" y="0" width="100" height="68" rx="6" fill="#0b101b" />
                {[...Array(6)].map((_, r) =>
                    [...Array(9)].map((_, c) => (
                        <circle key={`dot-p-${r}-${c}`} cx={6 + c * 11} cy={6 + r * 11} r="0.5" fill="#334155" opacity="0.4" />
                    ))
                )}
                <rect x="28" y="7" width="68" height="45" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                <line x1="32" y1="10" x2="92" y2="10" stroke="#ef4444" strokeWidth="0.8" />
                <line x1="32" y1="13" x2="92" y2="13" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="30" y1="29.5" x2="94" y2="29.5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 1" />
                <line x1="32" y1="46" x2="92" y2="46" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="32" y1="49" x2="92" y2="49" stroke="#ef4444" strokeWidth="0.8" />
                {/* Potentiometer */}
                <g transform="translate(46, 17)">
                    <rect x="0" y="0" width="14" height="14" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="0.6" />
                    <circle cx="7" cy="7" r="5.2" fill="#0284c7" stroke="#0369a1" strokeWidth="0.5" />
                    <line x1="7" y1="7" x2="4" y2="4" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
                    <line x1="2" y1="14" x2="2" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                    <line x1="7" y1="14" x2="7" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                    <line x1="12" y1="14" x2="12" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                </g>
                {/* Resistor */}
                <line x1="64" y1="24" x2="67" y2="24" stroke="#94a3b8" strokeWidth="0.8" />
                <line x1="76" y1="24" x2="79" y2="24" stroke="#94a3b8" strokeWidth="0.8" />
                <rect x="67" y="22" width="9" height="4" rx="1.2" fill="#d97706" />
                {/* 5mm Green LED */}
                <g transform="translate(78, 2)">
                    <path d="M 2 7 C 2 1.5, 10 1.5, 10 7 Z" fill="#10b981" stroke="#059669" strokeWidth="0.5" />
                    <circle cx="5" cy="4" r="1.1" fill="#ffffff" opacity="0.8" />
                    <rect x="1.5" y="6.8" width="9" height="1.5" rx="0.3" fill="#047857" />
                    <line x1="4" y1="8.3" x2="4" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                    <line x1="8" y1="8.3" x2="8" y2="17" stroke="#94a3b8" strokeWidth="0.8" />
                </g>
                {/* 9V Battery */}
                <g transform="translate(4, 20)">
                    <rect x="3.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="13.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="0" y="0" width="21" height="7.5" rx="1.5" fill="#c2410c" />
                    <circle cx="5.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="5.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">−</text>
                    <circle cx="15.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="15.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">+</text>
                    <rect x="0" y="7.5" width="21" height="32" rx="1.5" fill="#09090b" stroke="#18181b" strokeWidth="0.5" />
                    <rect x="3" y="11" width="15" height="10" rx="1.2" fill="#042f2e" stroke="#115e59" strokeWidth="0.5" />
                    <text x="10.5" y="18" fill="#34d399" fontSize="5.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">9V</text>
                    <text x="10.5" y="27" fill="#71717a" fontSize="2.2" fontFamily="sans-serif" textAnchor="middle">DC VOLTAGE</text>
                </g>
                {/* Wires */}
                <path d="M 19.5 17 C 24 10, 36 10, 48 31" fill="none" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M 53 31 C 58 26, 61 24, 64 24" fill="none" stroke="#f59e0b" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 79 24 C 80 20, 81 19, 82 19" fill="none" stroke="#10b981" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 86 19 C 94 36, 32 50, 9.5 17" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 86 19 C 94 36, 32 50, 9.5 17" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    // 28. STARTER: BUTTON + BUZZER (Doorbell on Breadboard)
    if (t === "starter-button-buzzer") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="0" y="0" width="100" height="68" rx="6" fill="#0b101b" />
                {[...Array(6)].map((_, r) =>
                    [...Array(9)].map((_, c) => (
                        <circle key={`dot-b-${r}-${c}`} cx={6 + c * 11} cy={6 + r * 11} r="0.5" fill="#334155" opacity="0.4" />
                    ))
                )}
                <rect x="28" y="7" width="68" height="45" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                <line x1="32" y1="10" x2="92" y2="10" stroke="#ef4444" strokeWidth="0.8" />
                <line x1="32" y1="13" x2="92" y2="13" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="30" y1="29.5" x2="94" y2="29.5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 1" />
                <line x1="32" y1="46" x2="92" y2="46" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="32" y1="49" x2="92" y2="49" stroke="#ef4444" strokeWidth="0.8" />
                {/* Tactile Push Button */}
                <g transform="translate(42, 23)">
                    <rect x="0" y="0" width="13" height="13" rx="1.5" fill="#1e293b" stroke="#334155" strokeWidth="0.6" />
                    <circle cx="1.5" cy="2" r="0.8" fill="#94a3b8" />
                    <circle cx="11.5" cy="2" r="0.8" fill="#94a3b8" />
                    <circle cx="1.5" cy="11" r="0.8" fill="#94a3b8" />
                    <circle cx="11.5" cy="11" r="0.8" fill="#94a3b8" />
                    <circle cx="6.5" cy="6.5" r="4.2" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.6" />
                    <circle cx="5.5" cy="5.5" r="1.3" fill="#60a5fa" opacity="0.75" />
                </g>
                {/* Piezo Buzzer */}
                <g transform="translate(74, 25)">
                    <circle cx="0" cy="0" r="9.5" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />
                    <circle cx="0" cy="0" r="5.5" fill="#18181b" stroke="#27272a" strokeWidth="0.5" />
                    <circle cx="0" cy="0" r="2" fill="#09090b" />
                    <path d="M 10 -4 A 6 6 0 0 1 10 4" fill="none" stroke="#38bdf8" strokeWidth="1" strokeLinecap="round" />
                    <path d="M 12 -6 A 9 9 0 0 1 12 6" fill="none" stroke="#38bdf8" strokeWidth="0.8" opacity="0.7" strokeLinecap="round" />
                </g>
                {/* 9V Battery */}
                <g transform="translate(4, 20)">
                    <rect x="3.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="13.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="0" y="0" width="21" height="7.5" rx="1.5" fill="#c2410c" />
                    <circle cx="5.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="5.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">−</text>
                    <circle cx="15.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="15.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">+</text>
                    <rect x="0" y="7.5" width="21" height="32" rx="1.5" fill="#09090b" stroke="#18181b" strokeWidth="0.5" />
                    <rect x="3" y="11" width="15" height="10" rx="1.2" fill="#042f2e" stroke="#115e59" strokeWidth="0.5" />
                    <text x="10.5" y="18" fill="#34d399" fontSize="5.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">9V</text>
                    <text x="10.5" y="27" fill="#71717a" fontSize="2.2" fontFamily="sans-serif" textAnchor="middle">DC VOLTAGE</text>
                </g>
                {/* Curved Wires */}
                <path d="M 19.5 17 C 25 10, 36 14, 43 25" fill="none" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M 55 25 C 60 21, 65 21, 71 23" fill="none" stroke="#eab308" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 77 27 C 84 40, 32 50, 9.5 17" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 77 27 C 84 40, 32 50, 9.5 17" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    // 30. TRANSISTORS (NPN 2N2222 & PNP 2N3906)
    if (t.includes("transistor") || t === "bjt" || t === "npn" || t === "pnp") {
        const isPNP = t.includes("pnp");
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 3 Leads */}
                <line x1="38" y1="44" x2="38" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="50" y1="44" x2="50" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="62" y1="44" x2="62" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                {/* TO-92 Semi-Cylindrical Body */}
                <path d="M 32 44 L 68 44 C 68 20, 32 20, 32 44 Z" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <rect x="34" y="41" width="32" height="3" fill="#18181b" />
                <text x="50" y="34" fill="#e2e8f0" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">{isPNP ? "2N3906" : "2N2222"}</text>
                <text x="50" y="41" fill="#FF8A00" fontSize="4.5" fontWeight="900" textAnchor="middle">{isPNP ? "PNP" : "NPN"}</text>
            </svg>
        );
    }

    // 31. N-CHANNEL MOSFET (IRF540N TO-220)
    if (t.includes("mosfet")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 3 Leads */}
                <line x1="40" y1="48" x2="40" y2="62" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="50" y1="48" x2="50" y2="62" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="60" y1="48" x2="60" y2="62" stroke="#cbd5e1" strokeWidth="2.5" />
                {/* Silver Heat Tab at Top */}
                <rect x="35" y="10" width="30" height="16" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <circle cx="50" cy="18" r="3.5" fill="#64748b" />
                {/* Black Epoxy Body */}
                <rect x="32" y="24" width="36" height="24" rx="2" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <text x="50" y="35" fill="#f8fafc" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">IRF540N</text>
                <text x="50" y="43" fill="#10b981" fontSize="4.5" fontWeight="900" textAnchor="middle">N-MOSFET</text>
            </svg>
        );
    }

    // 31b. TMP36 PRECISION TEMPERATURE SENSOR (TO-92 PACKAGE)
    if (t.includes("temp") || t.includes("tmp36")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 3 Straight Leads (VCC, VOUT, GND) */}
                <line x1="38" y1="44" x2="38" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="50" y1="44" x2="50" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                <line x1="62" y1="44" x2="62" y2="60" stroke="#cbd5e1" strokeWidth="2.5" />
                {/* TO-92 Semi-Cylindrical Body */}
                <path d="M 30 44 L 70 44 C 70 18, 30 18, 30 44 Z" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                <rect x="32" y="41" width="36" height="3" fill="#18181b" />
                <text x="50" y="32" fill="#38bdf8" fontSize="6" fontFamily="monospace" fontWeight="900" textAnchor="middle">TMP36</text>
                <text x="50" y="39" fill="#94a3b8" fontSize="4" fontFamily="monospace" fontWeight="700" textAnchor="middle">-40°C~125°C</text>
            </svg>
        );
    }

    // 31c. SOIL MOISTURE SENSOR PROBE
    if (t.includes("soil")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 3 Header Pins at top (VCC, GND, SIG) */}
                <line x1="42" y1="12" x2="42" y2="4" stroke="#ca8a04" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="50" y1="12" x2="50" y2="4" stroke="#ca8a04" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="58" y1="12" x2="58" y2="4" stroke="#ca8a04" strokeWidth="2.2" strokeLinecap="round" />
                {/* Red Controller PCB */}
                <rect x="30" y="12" width="40" height="22" rx="3" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" />
                {/* Status LEDs & Trimmer */}
                <circle cx="36" cy="18" r="1.8" fill="#22c55e" />
                <circle cx="64" cy="18" r="1.8" fill="#eab308" />
                <rect x="46" y="16" width="8" height="8" rx="1.5" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="0.8" />
                <circle cx="50" cy="20" r="2" fill="#ca8a04" />
                <text x="50" y="30" fill="#ffffff" fontSize="4.5" fontFamily="monospace" fontWeight="900" textAnchor="middle">SOIL</text>
                {/* Left & Right Long Immersion Probe Prongs */}
                <rect x="36" y="34" width="9" height="30" rx="3" fill="#b91c1c" stroke="#991b1b" strokeWidth="1" />
                <rect x="55" y="34" width="9" height="30" rx="3" fill="#b91c1c" stroke="#991b1b" strokeWidth="1" />
                {/* Gold Interdigitated Sensing Traces */}
                <line x1="40.5" y1="40" x2="40.5" y2="60" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="59.5" y1="40" x2="59.5" y2="60" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
        );
    }

    // 32. DC MOTOR WITH PROPELLER
    if (t.includes("motor-dc") || t === "dc-motor") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Leads */}
                <line x1="32" y1="48" x2="32" y2="60" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="68" y1="48" x2="68" y2="60" stroke="#09090b" strokeWidth="2.5" />
                {/* Metal Can */}
                <circle cx="50" cy="30" r="22" fill="#475569" stroke="#64748b" strokeWidth="2" />
                <circle cx="50" cy="30" r="18" fill="#1e293b" />
                {/* Propeller Blades */}
                <path d="M 50 12 C 54 20, 54 26, 50 30 C 46 26, 46 20, 50 12 Z" fill="#0284c7" />
                <path d="M 66 38 C 58 36, 54 34, 50 30 C 54 26, 60 28, 66 38 Z" fill="#0284c7" />
                <path d="M 34 38 C 42 36, 46 34, 50 30 C 46 26, 40 28, 34 38 Z" fill="#0284c7" />
                <circle cx="50" cy="30" r="4" fill="#cbd5e1" />
            </svg>
        );
    }

    // 32B. TT GEARED DC MOTOR (YELLOW BO MOTOR)
    if (t.includes("motor-geared") || t.includes("geared-motor") || t === "motor-bo") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Red (+) & Black (-) Terminal Leads */}
                <line x1="72" y1="28" x2="90" y2="24" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="72" y1="40" x2="90" y2="44" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                {/* Yellow ABS Gearbox Body (Elongated) */}
                <rect x="12" y="19" width="48" height="30" rx="4" fill="#facc15" stroke="#ca8a04" strokeWidth="1.5" />
                {/* White D-Shaft protruding on the left */}
                <rect x="6" y="29" width="8" height="10" rx="1.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                <circle cx="8" cy="34" r="1.5" fill="#94a3b8" />
                {/* Clear strap clasp */}
                <rect x="56" y="20" width="6" height="28" rx="1.5" fill="rgba(255,255,255,0.75)" stroke="#94a3b8" strokeWidth="0.8" />
                {/* Silver Metal Can at rear */}
                <rect x="58" y="22" width="22" height="24" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
                <rect x="76" y="25" width="6" height="18" rx="1.5" fill="#18181b" />
                {/* Screws and details */}
                <circle cx="22" cy="25" r="1.8" fill="#e2e8f0" stroke="#475569" strokeWidth="0.6" />
                <circle cx="22" cy="43" r="1.8" fill="#e2e8f0" stroke="#475569" strokeWidth="0.6" />
                <circle cx="48" cy="34" r="2.2" fill="#ca8a04" />
                <text x="36" y="36.5" fill="#78350f" fontSize="5" fontWeight="900" textAnchor="middle">TT BO</text>
            </svg>
        );
    }

    // 33. SG90 MICRO SERVO
    if (t.includes("servo")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* 3 Color Wires */}
                <line x1="42" y1="48" x2="42" y2="60" stroke="#78350f" strokeWidth="2" />
                <line x1="50" y1="48" x2="50" y2="60" stroke="#dc2626" strokeWidth="2" />
                <line x1="58" y1="48" x2="58" y2="60" stroke="#f97316" strokeWidth="2" />
                {/* Translucent Blue Box */}
                <rect x="30" y="18" width="40" height="30" rx="3" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                <rect x="24" y="24" width="6" height="12" rx="1" fill="#0284c7" />
                <rect x="70" y="24" width="6" height="12" rx="1" fill="#0284c7" />
                {/* Splined Gear & White Horn */}
                <circle cx="44" cy="18" r="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                <rect x="36" y="15" width="28" height="6" rx="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" />
                <circle cx="44" cy="18" r="2" fill="#0f172a" />
                <text x="50" y="40" fill="#ffffff" fontSize="5" fontWeight="bold" textAnchor="middle">SG90 9g</text>
            </svg>
        );
    }

    // 34. HC-SR04 ULTRASONIC SENSOR
    if (t.includes("ultrasonic") || t.includes("sonar")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Blue PCB */}
                <rect x="18" y="16" width="64" height="36" rx="3" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                {/* Dual Silver Transducers */}
                <circle cx="34" cy="34" r="12" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
                <circle cx="34" cy="34" r="8" fill="#94a3b8" />
                <text x="34" y="37" fill="#0f172a" fontSize="8" fontWeight="900" textAnchor="middle">T</text>
                <circle cx="66" cy="34" r="12" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
                <circle cx="66" cy="34" r="8" fill="#94a3b8" />
                <text x="66" y="37" fill="#0f172a" fontSize="8" fontWeight="900" textAnchor="middle">R</text>
                {/* 4 Pins */}
                <line x1="38" y1="52" x2="38" y2="60" stroke="#ca8a04" strokeWidth="2" />
                <line x1="46" y1="52" x2="46" y2="60" stroke="#ca8a04" strokeWidth="2" />
                <line x1="54" y1="52" x2="54" y2="60" stroke="#ca8a04" strokeWidth="2" />
                <line x1="62" y1="52" x2="62" y2="60" stroke="#ca8a04" strokeWidth="2" />
                <text x="50" y="24" fill="#ffffff" fontSize="4.5" fontWeight="bold" textAnchor="middle">HC-SR04</text>
            </svg>
        );
    }

    // 35. PIR MOTION SENSOR
    if (t.includes("pir")) {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="22" y="14" width="56" height="40" rx="3" fill="#15803d" stroke="#166534" strokeWidth="1.5" />
                {/* White Hemispherical Fresnel Dome */}
                <circle cx="50" cy="34" r="15" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                <path d="M 38 34 Q 50 26 62 34" fill="none" stroke="#94a3b8" strokeWidth="1" />
                <path d="M 38 34 Q 50 42 62 34" fill="none" stroke="#94a3b8" strokeWidth="1" />
                <text x="50" y="23" fill="#bbf7d0" fontSize="4.5" fontWeight="bold" textAnchor="middle">PIR MOTION</text>
            </svg>
        );
    }

    // 35B. L298N DUAL H-BRIDGE MOTOR DRIVER MODULE (Exact match to HW-095 reference image)
    if (t === "module-l298n" || t.includes("l298")) {
        return (
            <svg viewBox="0 0 100 70" className={`comp-art-svg ${className}`}>
                {/* Red PCB Body */}
                <rect x="16" y="5" width="68" height="60" rx="3.5" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" />
                {/* 4 Corner Silver-Padded Mounting Holes */}
                <circle cx="21" cy="10" r="2.8" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="0.8" />
                <circle cx="21" cy="10" r="1.5" fill="#09090b" />
                <circle cx="79" cy="10" r="2.8" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="0.8" />
                <circle cx="79" cy="10" r="1.5" fill="#09090b" />
                <circle cx="21" cy="60" r="2.8" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="0.8" />
                <circle cx="21" cy="60" r="1.5" fill="#09090b" />
                <circle cx="79" cy="60" r="2.8" fill="#7f1d1d" stroke="#e2e8f0" strokeWidth="0.8" />
                <circle cx="79" cy="60" r="1.5" fill="#09090b" />

                {/* Top Blue Screw Terminal (Motor A: OUT1, OUT2) */}
                <rect x="42" y="3" width="16" height="9" rx="1" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.8" />
                <circle cx="46" cy="7.5" r="1.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="44.8" y1="7.5" x2="47.2" y2="7.5" stroke="#1e293b" strokeWidth="0.6" />
                <circle cx="54" cy="7.5" r="1.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="52.8" y1="7.5" x2="55.2" y2="7.5" stroke="#1e293b" strokeWidth="0.6" />

                {/* Bottom Blue Screw Terminal (Motor B: OUT3, OUT4) */}
                <rect x="42" y="58" width="16" height="9" rx="1" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.8" />
                <circle cx="46" cy="62.5" r="1.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="44.8" y1="62.5" x2="47.2" y2="62.5" stroke="#1e293b" strokeWidth="0.6" />
                <circle cx="54" cy="62.5" r="1.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="52.8" y1="62.5" x2="55.2" y2="62.5" stroke="#1e293b" strokeWidth="0.6" />

                {/* Left 3-Way Blue Screw Terminal (12V, GND, 5V) */}
                <rect x="14" y="21" width="8" height="24" rx="1" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.8" />
                <circle cx="18" cy="25" r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="16.8" y1="25" x2="19.2" y2="25" stroke="#1e293b" strokeWidth="0.6" />
                <circle cx="18" cy="33" r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="16.8" y1="33" x2="19.2" y2="33" stroke="#1e293b" strokeWidth="0.6" />
                <circle cx="18" cy="41" r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="16.8" y1="41" x2="19.2" y2="41" stroke="#1e293b" strokeWidth="0.6" />

                {/* 5V Enable Jumper behind Left Terminal */}
                <rect x="24" y="30" width="3" height="6" rx="0.6" fill="#09090b" stroke="#27272a" strokeWidth="0.5" />
                <circle cx="25.5" cy="33" r="0.6" fill="#fbbf24" />

                {/* Right Side: Massive Black Heatsink with Fins */}
                <rect x="62" y="16" width="16" height="38" rx="2" fill="#18181b" stroke="#09090b" strokeWidth="1" />
                {[...Array(6)].map((_, i) => (
                    <line key={i} x1="78" y1={19 + i * 5.8} x2="72" y2={19 + i * 5.8} stroke="#3f3f46" strokeWidth="1.6" strokeLinecap="round" />
                ))}
                {/* L298N IC Metal Clamping Bracket & Screw */}
                <rect x="65" y="27" width="6" height="16" rx="1" fill="#3f3f46" stroke="#27272a" strokeWidth="0.6" />
                <circle cx="68" cy="35" r="2.2" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.6" />
                <line x1="66.5" y1="35" x2="69.5" y2="35" stroke="#334155" strokeWidth="0.8" />
                {/* Silver Staggered IC Leads */}
                {[...Array(7)].map((_, i) => (
                    <line key={i} x1={63} y1={23 + i * 3.8} x2={60} y2={23 + i * 3.8} stroke="#e2e8f0" strokeWidth="0.9" />
                ))}

                {/* Center: Dual 220uF 35V Electrolytic Capacitors (Silver Disc with score lines) */}
                <g>
                    <circle cx="36" cy="24" r="5.5" fill="#09090b" stroke="#71717a" strokeWidth="0.8" />
                    <circle cx="36" cy="24" r="4.2" fill="#e2e8f0" />
                    <line x1="33" y1="24" x2="39" y2="24" stroke="#475569" strokeWidth="0.5" />
                    <line x1="36" y1="21" x2="36" y2="27" stroke="#475569" strokeWidth="0.5" />
                    <text x="36" y="23.5" fill="#1e293b" fontSize="1.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">220</text>
                    <text x="36" y="26" fill="#1e293b" fontSize="1.5" fontFamily="monospace" textAnchor="middle">35V</text>

                    <circle cx="36" cy="46" r="5.5" fill="#09090b" stroke="#71717a" strokeWidth="0.8" />
                    <circle cx="36" cy="46" r="4.2" fill="#e2e8f0" />
                    <line x1="33" y1="46" x2="39" y2="46" stroke="#475569" strokeWidth="0.5" />
                    <line x1="36" y1="43" x2="36" y2="49" stroke="#475569" strokeWidth="0.5" />
                    <text x="36" y="45.5" fill="#1e293b" fontSize="1.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">220</text>
                    <text x="36" y="48" fill="#1e293b" fontSize="1.5" fontFamily="monospace" textAnchor="middle">35V</text>
                </g>

                {/* 78M05 SMD Regulator with Tab */}
                <rect x="47" y="32" width="7" height="8" rx="0.8" fill="#18181b" stroke="#27272a" strokeWidth="0.5" />
                <rect x="48" y="31" width="5" height="1.8" rx="0.4" fill="#94a3b8" />

                {/* 8 SMD Diodes (4 on top, 4 on bottom) */}
                <rect x="62" y="8" width="5" height="3" rx="0.5" fill="#18181b" />
                <line x1="63" y1="8" x2="63" y2="11" stroke="#ffffff" strokeWidth="0.8" />
                <rect x="69" y="8" width="5" height="3" rx="0.5" fill="#18181b" />
                <line x1="70" y1="8" x2="70" y2="11" stroke="#ffffff" strokeWidth="0.8" />
                <rect x="62" y="59" width="5" height="3" rx="0.5" fill="#18181b" />
                <line x1="63" y1="59" x2="63" y2="62" stroke="#ffffff" strokeWidth="0.8" />
                <rect x="69" y="59" width="5" height="3" rx="0.5" fill="#18181b" />
                <line x1="70" y1="59" x2="70" y2="62" stroke="#ffffff" strokeWidth="0.8" />

                {/* Bottom-Left 6-Pin Male Header with ENA/ENB Jumpers */}
                <rect x="24" y="52" width="16" height="4.5" rx="0.8" fill="#09090b" />
                {[...Array(6)].map((_, i) => (
                    <circle key={i} cx={25.5 + i * 2.5} cy="54.2" r="0.6" fill="#fbbf24" />
                ))}
                {/* Jumper Caps on ENA (first) & ENB (last) */}
                <rect x="24.5" y="51.5" width="2" height="5.5" rx="0.6" fill="#09090b" stroke="#3f3f46" strokeWidth="0.4" />
                <rect x="37" y="51.5" width="2" height="5.5" rx="0.6" fill="#09090b" stroke="#3f3f46" strokeWidth="0.4" />

                {/* Silkscreen text */}
                <text x="32" y="60" fill="#fecaca" fontSize="2.8" fontFamily="monospace" fontWeight="bold">HW-095</text>
                <text x="50" y="24" fill="#ffffff" fontSize="2.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">L298N</text>
            </svg>
        );
    }

    // 35C. L293D ARDUINO MOTOR DRIVER SHIELD (Exact match to DK Electronics reference image)
    if (t === "shield-l293d" || (t.includes("l293") && t.includes("shield"))) {
        return (
            <svg viewBox="0 0 100 70" className={`comp-art-svg ${className}`}>
                {/* Deep Royal Blue Arduino Uno Shield PCB Profile */}
                <path
                    d="M 8 7 L 88 7 Q 92 7 92 11 L 92 59 Q 92 63 88 63 L 8 63 Q 4 63 4 59 L 4 11 Q 4 7 8 7 Z"
                    fill="#1565c0"
                    stroke="#0d47a1"
                    strokeWidth="1.2"
                />
                {/* Corner Mounting Holes with Solder Rings */}
                <circle cx="10" cy="12" r="2.4" fill="#0d47a1" stroke="#cbd5e1" strokeWidth="0.7" />
                <circle cx="10" cy="12" r="1.3" fill="#09090b" />
                <circle cx="86" cy="12" r="2.4" fill="#0d47a1" stroke="#cbd5e1" strokeWidth="0.7" />
                <circle cx="86" cy="12" r="1.3" fill="#09090b" />

                {/* Left 5-Way Blue Screw Terminal (M3, GND, M4) */}
                <rect x="2" y="16" width="7" height="38" rx="1" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.8" />
                {[...Array(5)].map((_, i) => (
                    <g key={i}>
                        <circle cx="5.5" cy={20 + i * 7.5} r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                        <line x1="4.3" y1={20 + i * 7.5} x2="6.7" y2={20 + i * 7.5} stroke="#1e293b" strokeWidth="0.6" />
                    </g>
                ))}

                {/* Right 5-Way Blue Screw Terminal (M1, GND, M2) */}
                <rect x="87" y="16" width="7" height="38" rx="1" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.8" />
                {[...Array(5)].map((_, i) => (
                    <g key={i}>
                        <circle cx="90.5" cy={20 + i * 7.5} r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                        <line x1="89.3" y1={20 + i * 7.5} x2="91.7" y2={20 + i * 7.5} stroke="#1e293b" strokeWidth="0.6" />
                    </g>
                ))}

                {/* Top 2-Way EXT_PWR Blue Screw Terminal */}
                <rect x="20" y="5" width="14" height="8" rx="1" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.8" />
                <circle cx="24" cy="9" r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="22.8" y1="9" x2="25.2" y2="9" stroke="#1e293b" strokeWidth="0.6" />
                <circle cx="30" cy="9" r="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
                <line x1="28.8" y1="9" x2="31.2" y2="9" stroke="#1e293b" strokeWidth="0.6" />

                {/* PROMINENT BRIGHT YELLOW PWR JUMPER (Signature feature from photo) */}
                <rect x="36" y="7" width="5.5" height="7" rx="1" fill="#facc15" stroke="#eab308" strokeWidth="0.6" />
                <line x1="36.5" y1="10.5" x2="41" y2="10.5" stroke="#ca8a04" strokeWidth="0.6" />
                <text x="39" y="18" fill="#fef08a" fontSize="2.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle">PWR</text>

                {/* 3x Vertical DIP-16 ICs in Sockets (L293D, 74HC595, L293D) */}
                {/* Left IC: L293D */}
                <rect x="18" y="24" width="13" height="30" rx="1.5" fill="#09090b" stroke="#334155" strokeWidth="0.8" />
                <circle cx="24.5" cy="25" r="1.2" fill="#1e293b" />
                <text x="24.5" y="40" fill="#e2e8f0" fontSize="2.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle" transform="rotate(-90 24.5 40)">L293D</text>

                {/* Center IC: 74HC595 */}
                <rect x="42" y="24" width="13" height="30" rx="1.5" fill="#09090b" stroke="#334155" strokeWidth="0.8" />
                <circle cx="48.5" cy="25" r="1.2" fill="#1e293b" />
                <text x="48.5" y="40" fill="#94a3b8" fontSize="2.4" fontFamily="monospace" fontWeight="bold" textAnchor="middle" transform="rotate(-90 48.5 40)">74HC595</text>

                {/* Right IC: L293D */}
                <rect x="66" y="24" width="13" height="30" rx="1.5" fill="#09090b" stroke="#334155" strokeWidth="0.8" />
                <circle cx="72.5" cy="25" r="1.2" fill="#1e293b" />
                <text x="72.5" y="40" fill="#e2e8f0" fontSize="2.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle" transform="rotate(-90 72.5 40)">L293D</text>

                {/* Green 3mm Power LED next to Center IC */}
                <circle cx="36" cy="36" r="2.2" fill="#22c55e" stroke="#86efac" strokeWidth="0.6" />
                <line x1="36" y1="38" x2="36" y2="41" stroke="#cbd5e1" strokeWidth="0.6" />

                {/* Two Cylindrical Capacitors with silver scored tops */}
                <circle cx="58" cy="18" r="3.6" fill="#09090b" stroke="#64748b" strokeWidth="0.6" />
                <circle cx="58" cy="18" r="2.5" fill="#cbd5e1" />
                <line x1="56" y1="18" x2="60" y2="18" stroke="#475569" strokeWidth="0.4" />
                <line x1="58" y1="16" x2="58" y2="20" stroke="#475569" strokeWidth="0.4" />

                <circle cx="60" cy="50" r="3.2" fill="#09090b" stroke="#64748b" strokeWidth="0.6" />
                <circle cx="60" cy="50" r="2.2" fill="#cbd5e1" />

                {/* Tactile Reset Button at top */}
                <rect x="52" y="7" width="5" height="5" rx="1" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.5" />
                <circle cx="54.5" cy="9.5" r="1.5" fill="#09090b" />

                {/* 2x 3-Pin Servo Headers (Top Right) */}
                <rect x="68" y="7" width="16" height="5" rx="0.8" fill="#09090b" />
                {[...Array(6)].map((_, i) => (
                    <circle key={i} cx={70.5 + i * 2.2} cy="9.5" r="0.7" fill="#fbbf24" />
                ))}
                <text x="76" y="15" fill="#fef08a" fontSize="2" fontFamily="monospace">SERVO</text>

                {/* Silkscreen text matching photo */}
                <text x="48" y="58" fill="#ffffff" fontSize="3.6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">DK Electronics</text>
                <text x="48" y="61.5" fill="#bfdbfe" fontSize="2.2" fontFamily="monospace" textAnchor="middle">Motor Control Shield v1.0</text>
            </svg>
        );
    }

    // 36. LOGIC GATES & MOTOR DRIVER (DIP-14 & DIP-16: 74HC08, 74HC00, 74HC32, 74HC04, L293D)
    if (t.startsWith("ic-") || t.includes("74hc") || t.includes("l293d") || t.includes("logic")) {
        const is16 = t.includes("l293");
        const icName = t.includes("74hc08") ? "74HC08 AND" :
                       t.includes("74hc00") ? "74HC00 NAND" :
                       t.includes("74hc32") ? "74HC32 OR" :
                       t.includes("74hc04") ? "74HC04 NOT" :
                       t.includes("74hc02") ? "74HC02 NOR" :
                       t.includes("74hc86") ? "74HC86 XOR" :
                       t.includes("74hc132") ? "74HC132 SCHMITT" :
                       t.includes("l293") ? "L293D MOTOR" : "74HC LOGIC";
        const pinCount = is16 ? 8 : 7;
        const bodyX = is16 ? 9 : 12;
        const bodyWidth = is16 ? 82 : 76;
        const pinSpacing = is16 ? 10.2 : 11;
        const pinStartX = is16 ? 14 : 16;
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                {/* Pins: 14 Pins for standard 74HC or 16 Pins for L293D */}
                {[...Array(pinCount)].map((_, i) => (
                    <g key={i}>
                        <line x1={pinStartX + i * pinSpacing} y1="12" x2={pinStartX + i * pinSpacing} y2="18" stroke="#cbd5e1" strokeWidth="2.4" />
                        <line x1={pinStartX + i * pinSpacing} y1="50" x2={pinStartX + i * pinSpacing} y2="56" stroke="#cbd5e1" strokeWidth="2.4" />
                    </g>
                ))}
                {/* Black Epoxy Body */}
                <rect x={bodyX} y="18" width={bodyWidth} height="32" rx="3" fill="#09090b" stroke="#27272a" strokeWidth="1.5" />
                {/* Notch */}
                <circle cx={bodyX} cy="34" r="3.5" fill="#27272a" />
                <circle cx={bodyX + 7} cy="44" r="1.5" fill="#52525b" />
                <text x="50" y="32" fill="#e2e8f0" fontSize={is16 ? "5.0" : "5.5"} fontFamily="monospace" fontWeight="bold" textAnchor="middle">{icName}</text>
                <text x="50" y="42" fill="#71717a" fontSize="4.2" fontFamily="monospace" textAnchor="middle">{is16 ? "16-PIN DIP" : "TWINLAB X"}</text>
            </svg>
        );
    }

    // 37. LARGE 20x4 LCD DISPLAY (I2C 4-PIN & PARALLEL 16-PIN)
    if (t === "lcd-2004" || t === "lcd-2004-16pin") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="6" y="8" width="88" height="52" rx="4" fill="#006644" stroke="#004d33" strokeWidth="1.5" />
                <rect x="12" y="13" width="76" height="42" rx="2" fill="#0f172a" />
                <rect x="15" y="16" width="70" height="36" rx="1" fill="#0284c7" fillOpacity="0.35" />
                <text x="18" y="25" fill="#38bdf8" fontSize="4.8" fontFamily="monospace" fontWeight="bold">TwinLab X 2004</text>
                <text x="18" y="33" fill="#38bdf8" fontSize="4.8" fontFamily="monospace">Real-Time Simulation</text>
                <text x="18" y="41" fill="#38bdf8" fontSize="4.8" fontFamily="monospace">I2C Address: 0x27</text>
                <text x="18" y="49" fill="#38bdf8" fontSize="4.8" fontFamily="monospace">Status: Online</text>
            </svg>
        );
    }

    // 38. SOLAR CELL PANEL (6V PV)
    if (t === "solar-panel") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="44" y1="2" x2="44" y2="10" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="56" y1="2" x2="56" y2="10" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="20" y="9" width="60" height="52" rx="3" fill="#09090b" stroke="#334155" strokeWidth="1.5" />
                <rect x="24" y="13" width="52" height="20" rx="1" fill="#1e3a8a" />
                <rect x="24" y="37" width="52" height="20" rx="1" fill="#1e3a8a" />
                {[32, 41, 50, 59, 68].map(gx => (
                    <g key={gx}>
                        <line x1={gx} y1="13" x2={gx} y2="33" stroke="#60a5fa" strokeWidth="0.7" opacity="0.6" />
                        <line x1={gx} y1="37" x2={gx} y2="57" stroke="#60a5fa" strokeWidth="0.7" opacity="0.6" />
                    </g>
                ))}
            </svg>
        );
    }

    // 39. INCANDESCENT LIGHT BULB
    if (t === "light-bulb") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <circle cx="50" cy="24" r="15" fill="rgba(250,204,21,0.12)" stroke="#cbd5e1" strokeWidth="1.5" />
                <path d="M 43 36 L 45 48 L 55 48 L 57 36" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
                <path d="M 46 32 L 46 24 Q 50 18 54 24 L 54 32" fill="none" stroke="#facc15" strokeWidth="1.4" />
                <rect x="46" y="48" width="8" height="7" rx="1" fill="#94a3b8" />
                <line x1="47" y1="55" x2="43" y2="62" stroke="#cbd5e1" strokeWidth="2" />
                <line x1="53" y1="55" x2="57" y2="62" stroke="#cbd5e1" strokeWidth="2" />
            </svg>
        );
    }

    // 40. NEOPIXEL RING (12-LED WS2812B)
    if (t === "neopixel-ring") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <circle cx="50" cy="34" r="22" fill="none" stroke="#18181b" strokeWidth="9" />
                <circle cx="50" cy="34" r="26.5" fill="none" stroke="#334155" strokeWidth="1" />
                <circle cx="50" cy="34" r="17.5" fill="none" stroke="#334155" strokeWidth="1" />
                {[...Array(12)].map((_, i) => {
                    const ang = (i * 30 * Math.PI) / 180;
                    const cx = 50 + Math.cos(ang) * 22;
                    const cy = 34 + Math.sin(ang) * 22;
                    const cols = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6"];
                    return <rect key={i} x={cx - 2.2} y={cy - 2.2} width="4.4" height="4.4" rx="0.8" fill={cols[i % cols.length]} />;
                })}
            </svg>
        );
    }

    // 41. 4-DIGIT 7-SEGMENT DISPLAY (TM1637)
    if (t === "seven-seg-4digit") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="10" y="16" width="80" height="36" rx="3" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                <rect x="16" y="22" width="68" height="24" rx="2" fill="#09090b" />
                <text x="50" y="39" fill="#ef4444" fontSize="15" fontFamily="monospace" fontWeight="900" textAnchor="middle" letterSpacing="2">88:88</text>
            </svg>
        );
    }

    // 42. IR REMOTE CONTROL (21-KEY)
    if (t === "ir-remote") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="33" y="4" width="34" height="60" rx="5" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
                <circle cx="42" cy="14" r="3.5" fill="#dc2626" />
                <circle cx="58" cy="14" r="3.5" fill="#475569" />
                {[0, 1, 2].map(r => [0, 1, 2].map(c => (
                    <circle key={`${r}-${c}`} cx={41 + c * 9} cy={26 + r * 9} r="2.8" fill="#334155" />
                )))}
            </svg>
        );
    }

    // 43. KEYPAD 4x4
    if (t === "keypad-4x4") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="26" y="4" width="48" height="52" rx="4" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
                {[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => (
                    <rect key={`${r}-${c}`} x={31 + c * 10} y={9 + r * 10} width="7.5" height="7.5" rx="1" fill={c === 3 || (r === 3 && (c === 0 || c === 2)) ? "#f87171" : "#60a5fa"} />
                )))}
                <rect x="34" y="56" width="32" height="8" rx="1" fill="#0f172a" />
            </svg>
        );
    }

    // 44. FORCE SENSOR (FSR)
    if (t === "sensor-force") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <circle cx="50" cy="20" r="14" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="50" cy="20" r="10" fill="none" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="1.5 1.5" />
                <rect x="45" y="34" width="10" height="24" fill="#99f6e4" opacity="0.65" />
                <line x1="47" y1="58" x2="47" y2="65" stroke="#cbd5e1" strokeWidth="1.8" />
                <line x1="53" y1="58" x2="53" y2="65" stroke="#cbd5e1" strokeWidth="1.8" />
            </svg>
        );
    }

    // 45. FLEX SENSOR
    if (t === "sensor-flex") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="44" y="6" width="12" height="52" rx="2" fill="#d97706" stroke="#92400e" strokeWidth="1" />
                {[10, 16, 22, 28, 34, 40, 46].map(y => (
                    <rect key={y} x="46" y={y} width="8" height="3" fill="#09090b" />
                ))}
                <line x1="47" y1="58" x2="47" y2="65" stroke="#cbd5e1" strokeWidth="1.8" />
                <line x1="53" y1="58" x2="53" y2="65" stroke="#cbd5e1" strokeWidth="1.8" />
            </svg>
        );
    }

    // 46. RGB LED (Exact Parabolic Bullet-Dome Workspace Model + 4 Bent Metallic Leads & Colored Nodes, compactly scaled)
    if (t === "led-rgb") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <defs>
                    <linearGradient id="rgbArtLead" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#94a3b8" />
                        <stop offset="40%" stopColor="#f8fafc" />
                        <stop offset="100%" stopColor="#64748b" />
                    </linearGradient>
                    <radialGradient id="rgbArtDome" cx="38%" cy="28%" r="68%">
                        <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.82" />
                        <stop offset="45%" stopColor="#e2e8f0" stopOpacity="0.38" />
                        <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.88" />
                    </radialGradient>
                </defs>
                <g transform="translate(31, 13) scale(0.8)">
                    <path d="M 15 30 L 15 37 L 3 41 L 3 47" fill="none" stroke="url(#rgbArtLead)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M 21 30 L 21 38 L 17 41 L 17 47" fill="none" stroke="url(#rgbArtLead)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M 27 30 L 27 38 L 31 41 L 31 47" fill="none" stroke="url(#rgbArtLead)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M 33 30 L 33 37 L 45 41 L 45 47" fill="none" stroke="url(#rgbArtLead)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M 15 28 L 17 17 M 21 28 L 21 15 L 27 15 L 27 28 M 33 28 L 31 17" stroke="url(#rgbArtLead)" strokeWidth="1.2" fill="none" opacity="0.7" />
                    <rect x="19" y="13.5" width="2" height="2" rx="0.3" fill="#ef4444" />
                    <rect x="23" y="13.5" width="2" height="2" rx="0.3" fill="#22c55e" />
                    <rect x="27" y="13.5" width="2" height="2" rx="0.3" fill="#3b82f6" />
                    <path d="M 10 30 L 38 30 L 40 28 L 40 26 L 10 26 Z" fill="url(#rgbArtDome)" stroke="#94a3b8" strokeWidth="0.7" />
                    <path d="M 11 26 L 11 14 C 11 2 24 0 24 0 C 24 0 37 2 37 14 L 37 26 Z" fill="url(#rgbArtDome)" stroke="#94a3b8" strokeWidth="0.8" />
                    <path d="M 14 23 L 14 14 C 14 7 19 3 23 2" stroke="rgba(255, 255, 255, 0.78)" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                    <circle cx="3" cy="47" r="2.8" fill="#ef4444" stroke="#ffffff" strokeWidth="0.7" />
                    <circle cx="17" cy="47" r="2.8" fill="#1e293b" stroke="#ffffff" strokeWidth="0.7" />
                    <circle cx="31" cy="47" r="2.8" fill="#22c55e" stroke="#ffffff" strokeWidth="0.7" />
                    <circle cx="45" cy="47" r="2.8" fill="#3b82f6" stroke="#ffffff" strokeWidth="0.7" />
                </g>
            </svg>
        );
    }

    // 47. RELAY SPDT
    if (t === "relay-spdt") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="22" y="16" width="56" height="36" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
                <text x="50" y="32" fill="#e2e8f0" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">LU-5-R</text>
                <text x="50" y="42" fill="#94a3b8" fontSize="6" fontFamily="monospace" textAnchor="middle">5V SPDT</text>
            </svg>
        );
    }

    // 48. DIP SWITCH 6-POS
    if (t === "dip-switch-6") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="18" y="18" width="64" height="32" rx="2.5" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" />
                {[0, 1, 2, 3, 4, 5].map(i => (
                    <g key={i}>
                        <rect x={24 + i * 9.5} y="25" width="6" height="18" rx="1" fill="#7f1d1d" />
                        <rect x={24 + i * 9.5} y="26" width="6" height="7" rx="0.8" fill="#f8fafc" />
                    </g>
                ))}
            </svg>
        );
    }

    // 49. VIBRATION MOTOR
    if (t === "motor-vibration") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <circle cx="50" cy="26" r="16" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="50" cy="26" r="10" fill="#94a3b8" />
                <path d="M 46 42 L 44 62" stroke="#ef4444" strokeWidth="2.2" />
                <path d="M 54 42 L 56 62" stroke="#1e293b" strokeWidth="2.2" />
            </svg>
        );
    }

    // 50. INDUCTOR
    if (t === "inductor") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="14" y1="34" x2="86" y2="34" stroke="#cbd5e1" strokeWidth="2.5" />
                <rect x="28" y="25" width="44" height="18" rx="4" fill="#78350f" stroke="#b45309" strokeWidth="1" />
                {[32, 38, 44, 50, 56, 62].map(x => (
                    <line key={x} x1={x} y1="25" x2={x + 3} y2="43" stroke="#f59e0b" strokeWidth="2" />
                ))}
            </svg>
        );
    }

    // 51. FPV / ESP32-CAM CAMERA
    if (t === "camera-fpv") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="30" y="10" width="40" height="48" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                <circle cx="50" cy="30" r="12" fill="#18181b" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="50" cy="30" r="7" fill="#0284c7" opacity="0.8" />
                <circle cx="48" cy="28" r="2" fill="#ffffff" opacity="0.7" />
                <circle cx="63" cy="17" r="2" fill="#ef4444" />
            </svg>
        );
    }

    // 52. MICROSD CARD LOGGER
    if (t === "module-microsd") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="28" y="10" width="44" height="48" rx="3" fill="#1d4ed8" stroke="#1e40af" strokeWidth="1.5" />
                <rect x="34" y="14" width="32" height="24" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <text x="50" y="49" fill="#ffffff" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">SD SPI</text>
            </svg>
        );
    }

    // 53. MAX7219 8x8 LED MATRIX
    if (t === "led-matrix-max7219") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="26" y="10" width="48" height="48" rx="3" fill="#09090b" stroke="#334155" strokeWidth="1.5" />
                {[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => (
                    <circle key={`${r}-${c}`} cx={35 + c * 10} cy={19 + r * 10} r="3" fill={(r === c || r + c === 3) ? "#ef4444" : "#3f1d1d"} />
                )))}
            </svg>
        );
    }

    if (t === "neopixel-strip") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="8" y="22" width="84" height="24" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                {["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#a855f7"].map((c, i) => (
                    <g key={i}>
                        <rect x={14 + i * 10.5} y="27" width="8" height="14" rx="1.5" fill="#f8fafc" />
                        <circle cx={18 + i * 10.5} cy="34" r="3" fill={c} />
                    </g>
                ))}
            </svg>
        );
    }

    if (t === "module-bluetooth") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="16" y="14" width="68" height="42" rx="4" fill="#15803d" stroke="#166534" strokeWidth="1.5" />
                <rect x="24" y="18" width="52" height="24" rx="2" fill="#1d4ed8" stroke="#1e40af" strokeWidth="1" />
                <path d="M 30 24 L 30 20 L 36 20 L 36 26 L 42 26 L 42 20 L 48 20 L 48 24" fill="none" stroke="#fbbf24" strokeWidth="1.6" />
                <text x="58" y="34" fill="#ffffff" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">HC-05</text>
                {[24, 34, 44, 54, 64, 74].map((x, i) => (
                    <circle key={i} cx={x} cy="51" r="2" fill="#fbbf24" />
                ))}
            </svg>
        );
    }

    if (t === "module-lora" || t === "module-nrf24" || t === "module-can") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="18" y="14" width="64" height="42" rx="4" fill={t === "module-lora" ? "#312e81" : t === "module-can" ? "#1e3a8a" : "#0f172a"} stroke="#475569" strokeWidth="1.5" />
                <rect x="30" y="22" width="40" height="22" rx="2" fill={t === "module-lora" ? "#cbd5e1" : "#18181b"} />
                <text x="50" y="36" fill={t === "module-lora" ? "#1e293b" : "#e2e8f0"} fontSize="7" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {t === "module-lora" ? "LoRa" : t === "module-can" ? "CAN" : "nRF24"}
                </text>
            </svg>
        );
    }

    if (t === "diode-1n4007" || t === "diode-1n4148") {
        const isGlass = t === "diode-1n4148";
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <line x1="10" y1="34" x2="32" y2="34" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="68" y1="34" x2="90" y2="34" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="30" y="24" width="40" height="20" rx="3" fill={isGlass ? "#ea580c" : "#18181b"} stroke={isGlass ? "#fb923c" : "#475569"} strokeWidth="1.2" />
                <rect x="60" y="24" width="6" height="20" fill={isGlass ? "#18181b" : "#cbd5e1"} />
                <text x="45" y="37" fill="#f8fafc" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {isGlass ? "1N4148" : "1N4007"}
                </text>
            </svg>
        );
    }

    if (t === "ic-555" || t === "ic-lm358") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="28" y="12" width="44" height="44" rx="4" fill="#18181b" stroke="#475569" strokeWidth="1.5" />
                <circle cx="35" cy="19" r="2.2" fill="#64748b" />
                <text x="50" y="38" fill="#e2e8f0" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {t === "ic-555" ? "NE555" : "LM358"}
                </text>
                {[0, 1, 2, 3].map((i) => (
                    <g key={i}>
                        <line x1="18" y1={19 + i * 10} x2="28" y2={19 + i * 10} stroke="#cbd5e1" strokeWidth="2.2" />
                        <line x1="72" y1={19 + i * 10} x2="82" y2={19 + i * 10} stroke="#cbd5e1" strokeWidth="2.2" />
                    </g>
                ))}
            </svg>
        );
    }

    if (t === "dc-supply") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="10" y="8" width="80" height="52" rx="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                <rect x="16" y="14" width="40" height="16" rx="2" fill="#b8c7b8" stroke="#475569" strokeWidth="1" />
                <text x="36" y="25" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">12.0 V</text>
                <rect x="16" y="34" width="40" height="15" rx="2" fill="#b8c7b8" stroke="#475569" strokeWidth="1" />
                <text x="36" y="44" fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">2.0 A</text>
                <circle cx="72" cy="22" r="6" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                <circle cx="72" cy="40" r="6" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                <circle cx="68" cy="54" r="3.5" fill="#dc2626" />
                <circle cx="79" cy="54" r="3.5" fill="#18181b" />
            </svg>
        );
    }

    if (t === "function-generator") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="6" y="8" width="88" height="52" rx="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                <rect x="12" y="13" width="32" height="11" rx="1.5" fill="#b8c7b8" stroke="#475569" strokeWidth="0.8" />
                <rect x="12" y="27" width="32" height="11" rx="1.5" fill="#b8c7b8" stroke="#475569" strokeWidth="0.8" />
                <rect x="12" y="41" width="32" height="11" rx="1.5" fill="#b8c7b8" stroke="#475569" strokeWidth="0.8" />
                <circle cx="54" cy="18.5" r="4.5" fill="#475569" />
                <circle cx="54" cy="32.5" r="4.5" fill="#475569" />
                <circle cx="54" cy="46.5" r="4.5" fill="#475569" />
                <path d="M 65 34 Q 72 20 79 34 T 90 34" fill="none" stroke="#0f172a" strokeWidth="1.8" />
                <circle cx="69" cy="54" r="3.2" fill="#dc2626" />
                <circle cx="79" cy="54" r="3.2" fill="#18181b" />
            </svg>
        );
    }

    if (t === "oscilloscope-bench") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="8" y="6" width="60" height="54" rx="5" fill="#eab308" stroke="#a16207" strokeWidth="1.5" />
                <rect x="14" y="12" width="46" height="40" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
                <path d="M 16 32 Q 26 16 36 32 T 58 32" fill="none" stroke="#0284c7" strokeWidth="2" />
                <rect x="68" y="8" width="24" height="50" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1.2" />
                <rect x="72" y="14" width="16" height="6" rx="1.5" fill="#22c55e" />
                <rect x="72" y="24" width="16" height="5" rx="1.5" fill="#38bdf8" />
                <rect x="72" y="33" width="16" height="5" rx="1.5" fill="#a78bfa" />
                <rect x="72" y="42" width="16" height="5" rx="1.5" fill="#facc15" />
            </svg>
        );
    }

    if (t === "sensor-dht22") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="30" y="10" width="40" height="40" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                <rect x="36" y="16" width="28" height="24" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.8" />
                <text x="50" y="31" fill="#0f172a" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">DHT22</text>
                {[38, 50, 62].map((x, i) => (
                    <line key={i} x1={x} y1="50" x2={x} y2="60" stroke="#cbd5e1" strokeWidth="2.2" />
                ))}
            </svg>
        );
    }

    if (t === "sensor-mq2") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="24" y="10" width="52" height="44" rx="4" fill="#1d4ed8" stroke="#1e40af" strokeWidth="1.5" />
                <circle cx="50" cy="28" r="13" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="50" cy="28" r="8" fill="#475569" />
                <text x="50" y="30" fill="#f8fafc" fontSize="5.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">MQ-2</text>
                {[35, 45, 55, 65].map((x, i) => (
                    <line key={i} x1={x} y1="54" x2={x} y2="62" stroke="#fbbf24" strokeWidth="2" />
                ))}
            </svg>
        );
    }

    if (t === "sensor-flame") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="25" y="14" width="50" height="40" rx="4" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.5" />
                {/* IR Receiver Dome */}
                <circle cx="50" cy="14" r="7" fill="#09090b" stroke="#475569" strokeWidth="1.2" />
                <circle cx="48" cy="12" r="2" fill="#334155" opacity="0.7" />
                {/* LM393 Comparator + Trimpot */}
                <rect x="33" y="26" width="14" height="12" rx="1.5" fill="#0f172a" />
                <rect x="53" y="26" width="12" height="12" rx="1.5" fill="#2563eb" stroke="#60a5fa" strokeWidth="0.8" />
                <circle cx="59" cy="32" r="3" fill="#cbd5e1" />
                <circle cx="33" cy="46" r="2.2" fill="#f97316" />
                <text x="54" y="48" fill="#bfdbfe" fontSize="5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">KY-026</text>
                {[35, 45, 55, 65].map((x, i) => (
                    <line key={i} x1={x} y1="54" x2={x} y2="62" stroke="#fbbf24" strokeWidth="2" />
                ))}
            </svg>
        );
    }

    if (t === "sensor-ir-line") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="24" y="15" width="52" height="39" rx="4" fill="#0369a1" stroke="#0284c7" strokeWidth="1.5" />
                {/* TCRT5000 Dual Emitter/Detector Head */}
                <rect x="36" y="7" width="28" height="12" rx="2.5" fill="#09090b" stroke="#334155" strokeWidth="1" />
                <circle cx="44" cy="13" r="3.5" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="0.8" />
                <circle cx="56" cy="13" r="3.5" fill="#020617" stroke="#475569" strokeWidth="0.8" />
                {/* Comparator & Pot */}
                <rect x="33" y="26" width="14" height="11" rx="1.5" fill="#0f172a" />
                <rect x="53" y="26" width="12" height="11" rx="1.5" fill="#2563eb" stroke="#60a5fa" strokeWidth="0.8" />
                <circle cx="59" cy="31.5" r="2.8" fill="#cbd5e1" />
                <text x="50" y="47" fill="#e0f2fe" fontSize="4.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">TCRT5000</text>
                {[35, 45, 55, 65].map((x, i) => (
                    <line key={i} x1={x} y1="54" x2={x} y2="62" stroke="#fbbf24" strokeWidth="2" />
                ))}
            </svg>
        );
    }

    if (t === "rotary-encoder") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="26" y="10" width="48" height="44" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                <circle cx="50" cy="29" r="13" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
                <circle cx="50" cy="29" r="7" fill="#1e293b" />
                <line x1="50" y1="29" x2="56" y2="23" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
                {[32, 41, 50, 59, 68].map((x, i) => (
                    <line key={i} x1={x} y1="54" x2={x} y2="62" stroke="#cbd5e1" strokeWidth="2" />
                ))}
            </svg>
        );
    }

    if (t === "rfid-rc522") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="22" y="8" width="56" height="50" rx="4" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                <rect x="30" y="14" width="40" height="26" rx="2" fill="none" stroke="#bae6fd" strokeWidth="1.4" strokeDasharray="3 1" />
                <text x="50" y="30" fill="#ffffff" fontSize="6.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">RC522</text>
                {[28, 34, 40, 46, 52, 58, 64, 70].map((x, i) => (
                    <circle key={i} cx={x} cy="53" r="1.6" fill="#fbbf24" />
                ))}
            </svg>
        );
    }

    if (t === "gps-neo6m") {
        return (
            <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
                <rect x="18" y="12" width="64" height="44" rx="4" fill="#1e3a8a" stroke="#1d4ed8" strokeWidth="1.5" />
                <rect x="26" y="18" width="28" height="28" rx="3" fill="#d97706" stroke="#fbbf24" strokeWidth="1" />
                <circle cx="40" cy="32" r="3" fill="#cbd5e1" />
                <text x="67" y="34" fill="#e2e8f0" fontSize="6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">NEO-6M</text>
                {[32, 44, 56, 68].map((x, i) => (
                    <circle key={i} cx={x} cy="51" r="2" fill="#fbbf24" />
                ))}
            </svg>
        );
    }

    // Default High-Tech Dual-Inline Microchip
    return (
        <svg viewBox="0 0 100 68" className={`comp-art-svg ${className}`}>
            <rect x="28" y="14" width="44" height="40" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
            <circle cx="36" cy="22" r="2.5" fill="#475569" />
            <text x="50" y="38" fill="#94a3b8" fontSize="8" fontWeight="bold" textAnchor="middle">IC</text>
            {[...Array(4)].map((_, i) => (
                <g key={i}>
                    <line x1="20" y1="22 + i * 9" x2="28" y2="22 + i * 9" stroke="#cbd5e1" strokeWidth="2" />
                    <line x1="72" y1="22 + i * 9" x2="80" y2="22 + i * 9" stroke="#cbd5e1" strokeWidth="2" />
                </g>
            ))}
        </svg>
    );
}

export default ComponentArt;
