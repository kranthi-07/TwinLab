import "./LeftSidebar.css";
import { useState, useRef, useEffect } from "react";
import { COMPONENTS_CATALOG } from "../../../data/componentsCatalog";
import { ComponentArt } from "../../common/ComponentArt";

function ComponentCatalogThumbnail({ component }) {
    const type = component.type || component.id;
    const color = component.color || "#ef4444";

    // 1. STARTER: LED + RESISTOR & 9V POWER AND LED (Realistic Workspace View)
    if (type === "starter-led-resistor" || type === "starter-battery-led") {
        return (
            <svg viewBox="0 0 100 68" className="catalog-svg-art">
                {/* Dark Dot-Matrix Workspace Canvas Backdrop */}
                <rect x="0" y="0" width="100" height="68" rx="6" fill="#0b101b" />
                {[...Array(6)].map((_, r) =>
                    [...Array(9)].map((_, c) => (
                        <circle key={`dot-${r}-${c}`} cx={6 + c * 11} cy={6 + r * 11} r="0.5" fill="#334155" opacity="0.4" />
                    ))
                )}

                {/* Solderless Half-Size Breadboard in Workspace */}
                <rect x="28" y="7" width="68" height="45" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                {/* Red (+) & Blue (-) Top Power Rails */}
                <line x1="32" y1="10" x2="92" y2="10" stroke="#ef4444" strokeWidth="0.8" />
                <line x1="32" y1="13" x2="92" y2="13" stroke="#3b82f6" strokeWidth="0.8" />
                {/* Center Trench Divider */}
                <line x1="30" y1="29.5" x2="94" y2="29.5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 1" />
                {/* Blue (-) & Red (+) Bottom Power Rails */}
                <line x1="32" y1="46" x2="92" y2="46" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="32" y1="49" x2="92" y2="49" stroke="#ef4444" strokeWidth="0.8" />
                {/* Sample Grid Tie Points */}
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

                {/* 5mm Red Diffused LED Mounted on Breadboard */}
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

                {/* 9V Battery (Identical to Workspace Battery) */}
                <g transform="translate(4, 20)">
                    {/* Terminal Snap Posts */}
                    <rect x="3.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    <rect x="13.5" y="-3.5" width="4" height="3.5" rx="0.6" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.4" />
                    {/* Copper/Orange Band with Circular Polarity Badges */}
                    <rect x="0" y="0" width="21" height="7.5" rx="1.5" fill="#c2410c" />
                    <circle cx="5.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="5.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">−</text>
                    <circle cx="15.5" cy="3.8" r="1.8" fill="#7c2d12" />
                    <text x="15.5" y="4.9" fill="#ffffff" fontSize="2.8" fontWeight="bold" textAnchor="middle">+</text>
                    {/* Black Enclosure */}
                    <rect x="0" y="7.5" width="21" height="32" rx="1.5" fill="#09090b" stroke="#18181b" strokeWidth="0.5" />
                    {/* Digital LCD Screen */}
                    <rect x="3" y="11" width="15" height="10" rx="1.2" fill="#042f2e" stroke="#115e59" strokeWidth="0.5" />
                    <text x="10.5" y="18" fill="#34d399" fontSize="5.2" fontFamily="monospace" fontWeight="bold" textAnchor="middle">9V</text>
                    <text x="10.5" y="27" fill="#71717a" fontSize="2.2" fontFamily="sans-serif" textAnchor="middle">DC VOLTAGE</text>
                </g>

                {/* Curved Jumper Wires Connecting Battery, Breadboard & LED */}
                {/* Red Lead (+) */}
                <path d="M 19.5 17 C 22 10, 32 10, 38 10" fill="none" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" />
                {/* Green Jumper Wire from Rail to Resistor */}
                <path d="M 40 10 C 41 15, 41 18, 44 21" fill="none" stroke="#10b981" strokeWidth="1.3" strokeLinecap="round" />
                {/* Green Jumper Wire from Resistor to LED Anode */}
                <path d="M 64 21 C 67 17, 69 17, 72 19" fill="none" stroke="#10b981" strokeWidth="1.3" strokeLinecap="round" />
                {/* Ground Wire from LED Cathode to Battery Negative Snap */}
                <path d="M 76 19 C 85 36, 32 50, 9.5 17" fill="none" stroke="#09090b" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 76 19 C 85 36, 32 50, 9.5 17" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    // 2. STARTER: VARIABLE POT + LED (Dimmer on Breadboard)
    if (type === "starter-pot-led") {
        return (
            <svg viewBox="0 0 100 68" className="catalog-svg-art">
                <rect x="0" y="0" width="100" height="68" rx="6" fill="#0b101b" />
                {[...Array(6)].map((_, r) =>
                    [...Array(9)].map((_, c) => (
                        <circle key={`dot-p-${r}-${c}`} cx={6 + c * 11} cy={6 + r * 11} r="0.5" fill="#334155" opacity="0.4" />
                    ))
                )}

                {/* Solderless Breadboard */}
                <rect x="28" y="7" width="68" height="45" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                <line x1="32" y1="10" x2="92" y2="10" stroke="#ef4444" strokeWidth="0.8" />
                <line x1="32" y1="13" x2="92" y2="13" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="30" y1="29.5" x2="94" y2="29.5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 1" />
                <line x1="32" y1="46" x2="92" y2="46" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="32" y1="49" x2="92" y2="49" stroke="#ef4444" strokeWidth="0.8" />

                {/* Potentiometer Mounted on Breadboard */}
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

                {/* Connecting Curved Wires */}
                <path d="M 19.5 17 C 24 10, 36 10, 48 31" fill="none" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M 53 31 C 58 26, 61 24, 64 24" fill="none" stroke="#f59e0b" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 79 24 C 80 20, 81 19, 82 19" fill="none" stroke="#10b981" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 86 19 C 94 36, 32 50, 9.5 17" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 86 19 C 94 36, 32 50, 9.5 17" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    // 3. STARTER: BUTTON + BUZZER (Tactile Push Button + Piezo on Breadboard)
    if (type === "starter-button-buzzer") {
        return (
            <svg viewBox="0 0 100 68" className="catalog-svg-art">
                <rect x="0" y="0" width="100" height="68" rx="6" fill="#0b101b" />
                {[...Array(6)].map((_, r) =>
                    [...Array(9)].map((_, c) => (
                        <circle key={`dot-b-${r}-${c}`} cx={6 + c * 11} cy={6 + r * 11} r="0.5" fill="#334155" opacity="0.4" />
                    ))
                )}

                {/* Solderless Breadboard */}
                <rect x="28" y="7" width="68" height="45" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
                <line x1="32" y1="10" x2="92" y2="10" stroke="#ef4444" strokeWidth="0.8" />
                <line x1="32" y1="13" x2="92" y2="13" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="30" y1="29.5" x2="94" y2="29.5" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="2 1" />
                <line x1="32" y1="46" x2="92" y2="46" stroke="#3b82f6" strokeWidth="0.8" />
                <line x1="32" y1="49" x2="92" y2="49" stroke="#ef4444" strokeWidth="0.8" />

                {/* Tactile Push Button Mounted Across Trench */}
                <g transform="translate(42, 23)">
                    <rect x="0" y="0" width="13" height="13" rx="1.5" fill="#1e293b" stroke="#334155" strokeWidth="0.6" />
                    <circle cx="1.5" cy="2" r="0.8" fill="#94a3b8" />
                    <circle cx="11.5" cy="2" r="0.8" fill="#94a3b8" />
                    <circle cx="1.5" cy="11" r="0.8" fill="#94a3b8" />
                    <circle cx="11.5" cy="11" r="0.8" fill="#94a3b8" />
                    <circle cx="6.5" cy="6.5" r="4.2" fill="#2563eb" stroke="#1d4ed8" strokeWidth="0.6" />
                    <circle cx="5.5" cy="5.5" r="1.3" fill="#60a5fa" opacity="0.75" />
                </g>

                {/* Piezo Buzzer Mounted on Breadboard */}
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

                {/* Curved Jumper Wires */}
                <path d="M 19.5 17 C 25 10, 36 14, 43 25" fill="none" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M 55 25 C 60 21, 65 21, 71 23" fill="none" stroke="#eab308" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 77 27 C 84 40, 32 50, 9.5 17" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M 77 27 C 84 40, 32 50, 9.5 17" fill="none" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    return <ComponentArt type={type} color={color} className="catalog-svg-art" />;
}

function OldComponentCatalogThumbnail({ component }) {
    const type = component.type || component.id;
    const color = component.color || "#ef4444";

    if (type === "arduino-uno") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="8" y="4" width="64" height="48" rx="4" fill="#008184" stroke="#005c5e" strokeWidth="1.5" />
                <rect x="4" y="8" width="12" height="14" rx="1.5" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
                <rect x="4" y="32" width="14" height="16" rx="2" fill="#0f172a" />
                <rect x="28" y="24" width="28" height="10" rx="1" fill="#1e293b" />
                <circle cx="30" cy="29" r="1.5" fill="#475569" />
                <rect x="22" y="6" width="46" height="5" rx="1" fill="#0f172a" />
                <rect x="22" y="45" width="46" height="5" rx="1" fill="#0f172a" />
                {[...Array(8)].map((_, i) => (
                    <circle key={`t-${i}`} cx={25 + i * 5.5} cy={8.5} r="1" fill="#fbbf24" />
                ))}
                {[...Array(8)].map((_, i) => (
                    <circle key={`b-${i}`} cx={25 + i * 5.5} cy={47.5} r="1" fill="#fbbf24" />
                ))}
                <circle cx="16" cy="24" r="2.5" fill="#ef4444" />
            </svg>
        );
    }

    if (type === "arduino-mega") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="2" y="6" width="76" height="44" rx="3.5" fill="#005c5e" stroke="#00383a" strokeWidth="1.5" />
                {/* USB-B & DC Jack */}
                <rect x="1" y="10" width="10" height="13" rx="1.5" fill="#94a3b8" />
                <rect x="1" y="31" width="12" height="15" rx="1.5" fill="#0f172a" />
                {/* ATmega2560 Quad Flat Pack rotated */}
                <rect x="34" y="20" width="14" height="14" rx="1" fill="#09090b" stroke="#27272a" strokeWidth="0.8" transform="rotate(45 41 27)" />
                {/* Extended Dual-Row Right Header */}
                <rect x="71" y="10" width="5" height="36" rx="1" fill="#0f172a" />
                {[...Array(6)].map((_, i) => (
                    <circle key={`rh-${i}`} cx={73.5} cy={13 + i * 6} r="0.8" fill="#fbbf24" />
                ))}
                {/* Top Headers */}
                <rect x="14" y="8" width="54" height="4.5" rx="1" fill="#0f172a" />
                {/* Bottom Headers */}
                <rect x="14" y="43.5" width="54" height="4.5" rx="1" fill="#0f172a" />
                <text x="40" y="41" fill="#a1a1aa" fontSize="4.5" fontWeight="bold" textAnchor="middle">MEGA 2560</text>
            </svg>
        );
    }

    if (type === "arduino-nano") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                {/* Horizontal DIP-30 Board */}
                <rect x="8" y="14" width="64" height="28" rx="3" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
                {/* Mini-USB on left */}
                <rect x="6" y="22" width="7" height="12" rx="1" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.8" />
                {/* Reset button center */}
                <rect x="37" y="25" width="6" height="6" rx="1" fill="#334155" />
                <circle cx="40" cy="28" r="1.5" fill="#ef4444" />
                {/* ATmega328P QFP */}
                <rect x="22" y="23" width="9" height="9" rx="0.8" fill="#09090b" transform="rotate(45 26.5 27.5)" />
                {/* Top 15-pin Header */}
                <rect x="15" y="15.5" width="53" height="3.5" rx="0.8" fill="#0f172a" />
                {[...Array(9)].map((_, i) => (
                    <circle key={`nt-${i}`} cx={18 + i * 5.8} cy={17.2} r="0.8" fill="#fbbf24" />
                ))}
                {/* Bottom 15-pin Header */}
                <rect x="15" y="37" width="53" height="3.5" rx="0.8" fill="#0f172a" />
                {[...Array(9)].map((_, i) => (
                    <circle key={`nb-${i}`} cx={18 + i * 5.8} cy={38.8} r="0.8" fill="#fbbf24" />
                ))}
                <text x="56" y="29.5" fill="#ffffff" fontSize="4.8" fontWeight="bold">NANO</text>
            </svg>
        );
    }

    if (type === "esp32" || type === "esp32-devkit" || type === "esp32-s3") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="16" y="4" width="48" height="48" rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="24" y="16" width="32" height="24" rx="2" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <text x="40" y="30" fill="#475569" fontSize="5.5" fontWeight="bold" textAnchor="middle">ESP32</text>
                <path d="M 28 8 L 32 8 L 32 12 L 36 12 L 36 8 L 40 8 L 40 12 L 44 12 L 44 8 L 48 8 L 48 12 L 52 12 L 52 8" fill="none" stroke="#eab308" strokeWidth="1.5" />
                <rect x="34" y="48" width="12" height="5" rx="1" fill="#94a3b8" />
                <rect x="17" y="8" width="4.5" height="40" rx="1" fill="#0f172a" />
                <rect x="58.5" y="8" width="4.5" height="40" rx="1" fill="#0f172a" />
            </svg>
        );
    }

    // Full-Size Breadboard (830 Tie Points) - Wide layout
    if (type === "breadboard-full") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="3" y="10" width="74" height="36" rx="3.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                {/* Extended Dual Rails */}
                <line x1="8" y1="14" x2="72" y2="14" stroke="#ef4444" strokeWidth="1" />
                <line x1="8" y1="17.5" x2="72" y2="17.5" stroke="#3b82f6" strokeWidth="1" />
                <line x1="8" y1="38.5" x2="72" y2="38.5" stroke="#3b82f6" strokeWidth="1" />
                <line x1="8" y1="42" x2="72" y2="42" stroke="#ef4444" strokeWidth="1" />
                {/* Center Trench */}
                <line x1="6" y1="28" x2="74" y2="28" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 2" />
                {/* Dense columns */}
                {[...Array(4)].map((_, r) => (
                    <g key={r}>
                        {[...Array(12)].map((_, c) => (
                            <rect key={c} x={10 + c * 5} y={20 + (r < 2 ? r * 3 : 8 + (r - 2) * 3)} width="1.6" height="1.6" rx="0.3" fill="#64748b" />
                        ))}
                    </g>
                ))}
            </svg>
        );
    }

    // Mini Breadboard (170 Tie Points) - Compact layout with NO power rails
    if (type === "breadboard-mini") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="18" y="11" width="44" height="34" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                {/* No Power Rails! Only Center Divider Trench */}
                <line x1="20" y1="28" x2="60" y2="28" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="2 2" />
                {[...Array(4)].map((_, r) => (
                    <g key={r}>
                        {[...Array(6)].map((_, c) => (
                            <rect key={c} x={24 + c * 5.8} y={16 + (r < 2 ? r * 4.5 : 9 + (r - 2) * 4.5)} width="2" height="2" rx="0.4" fill="#64748b" />
                        ))}
                    </g>
                ))}
            </svg>
        );
    }

    // Standard Half Breadboard (400 Tie Points)
    if (type?.startsWith("breadboard")) {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="8" y="8" width="64" height="40" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                <line x1="14" y1="13" x2="66" y2="13" stroke="#ef4444" strokeWidth="1" />
                <line x1="14" y1="17" x2="66" y2="17" stroke="#3b82f6" strokeWidth="1" />
                <line x1="14" y1="39" x2="66" y2="39" stroke="#3b82f6" strokeWidth="1" />
                <line x1="14" y1="43" x2="66" y2="43" stroke="#ef4444" strokeWidth="1" />
                <line x1="12" y1="28" x2="68" y2="28" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 2" />
                {[...Array(5)].map((_, r) => (
                    <g key={r}>
                        {[...Array(8)].map((_, c) => (
                            <rect key={c} x={18 + c * 6} y={20 + (r < 2 ? r * 3 : 8 + (r - 2) * 3)} width="1.8" height="1.8" rx="0.3" fill="#64748b" />
                        ))}
                    </g>
                ))}
            </svg>
        );
    }

    if (type === "resistor") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="8" y1="28" x2="26" y2="28" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="54" y1="28" x2="72" y2="28" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="24" y="20" width="32" height="16" rx="4" fill="#d4a373" stroke="#bc6c25" strokeWidth="1" />
                <rect x="29" y="20" width="3.5" height="16" fill="#dc2626" />
                <rect x="36" y="20" width="3.5" height="16" fill="#dc2626" />
                <rect x="43" y="20" width="3.5" height="16" fill="#78350f" />
                <rect x="50" y="20" width="3.5" height="16" fill="#eab308" />
            </svg>
        );
    }

    if (type === "led" || component.id?.startsWith("led")) {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="36" y1="36" x2="36" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <line x1="44" y1="36" x2="44" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <rect x="32" y="34" width="16" height="4" rx="1.5" fill={color} stroke="#000" strokeOpacity="0.2" />
                <path d="M 33 34 C 33 16, 47 16, 47 34 Z" fill={color} />
                <ellipse cx="37" cy="25" rx="2" ry="5" fill="#ffffff" fillOpacity="0.45" />
            </svg>
        );
    }

    if (type === "button" || type === "push-button") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="22" y1="18" x2="16" y2="18" stroke="#94a3b8" strokeWidth="2.5" />
                <line x1="22" y1="38" x2="16" y2="38" stroke="#94a3b8" strokeWidth="2.5" />
                <line x1="58" y1="18" x2="64" y2="18" stroke="#94a3b8" strokeWidth="2.5" />
                <line x1="58" y1="38" x2="64" y2="38" stroke="#94a3b8" strokeWidth="2.5" />
                <rect x="22" y="14" width="36" height="28" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                <circle cx="26" cy="18" r="1.5" fill="#94a3b8" />
                <circle cx="54" cy="18" r="1.5" fill="#94a3b8" />
                <circle cx="26" cy="38" r="1.5" fill="#94a3b8" />
                <circle cx="54" cy="38" r="1.5" fill="#94a3b8" />
                <circle cx="40" cy="28" r="8" fill="#0f172a" stroke="#334155" strokeWidth="1" />
                <circle cx="40" cy="28" r="5.5" fill="#3b82f6" />
            </svg>
        );
    }

    if (type === "potentiometer") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="32" y1="42" x2="32" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <line x1="40" y1="42" x2="40" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <line x1="48" y1="42" x2="48" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="40" cy="25" r="17" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                <circle cx="40" cy="25" r="11" fill="#0284c7" />
                <line x1="40" y1="25" x2="40" y2="16" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
            </svg>
        );
    }

    if (type === "slide-switch" || type === "switch-spdt") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="30" y1="36" x2="30" y2="50" stroke="#94a3b8" strokeWidth="2" />
                <line x1="40" y1="36" x2="40" y2="50" stroke="#94a3b8" strokeWidth="2" />
                <line x1="50" y1="36" x2="50" y2="50" stroke="#94a3b8" strokeWidth="2" />
                <rect x="22" y="16" width="36" height="20" rx="2" fill="#475569" stroke="#334155" strokeWidth="1" />
                <rect x="26" y="24" width="28" height="4" rx="1" fill="#0f172a" />
                <rect x="36" y="12" width="8" height="16" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
            </svg>
        );
    }

    if (type === "battery-9v") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="26" y="14" width="28" height="38" rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />
                <rect x="26" y="14" width="28" height="10" rx="1" fill="#f97316" />
                <rect x="30" y="8" width="6" height="6" rx="1" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <circle cx="48" cy="11" r="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
                <text x="40" y="38" fill="#e2e8f0" fontSize="7" fontWeight="bold" textAnchor="middle">9V</text>
            </svg>
        );
    }

    if (type === "battery-coin") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <circle cx="40" cy="28" r="18" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="40" cy="28" r="15" fill="#f1f5f9" />
                <text x="40" y="26" fill="#334155" fontSize="8" fontWeight="bold" textAnchor="middle">+</text>
                <text x="40" y="34" fill="#64748b" fontSize="5" fontWeight="bold" textAnchor="middle">3V</text>
            </svg>
        );
    }

    if (type === "buzzer") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="34" y1="42" x2="34" y2="52" stroke="#dc2626" strokeWidth="2" />
                <line x1="46" y1="42" x2="46" y2="52" stroke="#0f172a" strokeWidth="2" />
                <circle cx="40" cy="26" r="16" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                <circle cx="40" cy="26" r="5" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                <path d="M 60 20 A 8 8 0 0 1 60 32" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
        );
    }

    if (type === "multimeter") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="26" y="6" width="28" height="44" rx="4" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
                <rect x="30" y="10" width="20" height="10" rx="1.5" fill="#1e2d24" stroke="#14532d" strokeWidth="1" />
                <text x="40" y="17.5" fill="#4ade80" fontSize="5.5" fontWeight="bold" textAnchor="middle">0.00</text>
                <circle cx="40" cy="30" r="6" fill="#0f172a" />
                <line x1="40" y1="30" x2="40" y2="25" stroke="#f8fafc" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="34" cy="44" r="2" fill="#0f172a" />
                <circle cx="46" cy="44" r="2" fill="#dc2626" />
            </svg>
        );
    }

    if (type === "photoresistor") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="36" y1="38" x2="36" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <line x1="44" y1="38" x2="44" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="40" cy="24" r="14" fill="#fed7aa" stroke="#fb923c" strokeWidth="1.5" />
                <path d="M 32 20 C 36 20, 36 24, 40 24 C 44 24, 44 28, 48 28" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
            </svg>
        );
    }

    if (type === "capacitor-ceramic") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="36" y1="36" x2="36" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <line x1="44" y1="36" x2="44" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <circle cx="40" cy="24" r="12" fill="#ea580c" stroke="#c2410c" strokeWidth="1" />
                <text x="40" y="27" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">104</text>
            </svg>
        );
    }

    if (type === "capacitor-electrolytic") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <line x1="36" y1="40" x2="36" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <line x1="44" y1="40" x2="44" y2="52" stroke="#94a3b8" strokeWidth="2" />
                <rect x="32" y="12" width="16" height="28" rx="2" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1" />
                <rect x="42" y="12" width="4" height="28" fill="#e2e8f0" />
                <text x="44" y="24" fill="#0f172a" fontSize="5" fontWeight="bold" textAnchor="middle">-</text>
            </svg>
        );
    }

    if (type === "lcd-1602") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="8" y="10" width="64" height="36" rx="3" fill="#006644" stroke="#004d33" strokeWidth="1.5" />
                <rect x="14" y="14" width="52" height="26" rx="2" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />
                <rect x="17" y="17" width="46" height="20" rx="1" fill="#0284c7" fillOpacity="0.35" />
                <text x="20" y="26" fill="#38bdf8" fontSize="5" fontFamily="monospace" fontWeight="bold">TwinLab v2.4</text>
                <text x="20" y="33" fill="#38bdf8" fontSize="5" fontFamily="monospace">Ready...</text>
                {/* 4 I2C Backpack pins on left */}
                <rect x="4" y="16" width="4" height="12" rx="0.5" fill="#18181b" />
                <circle cx="6" cy="18" r="0.8" fill="#ca8a04" />
                <circle cx="6" cy="21" r="0.8" fill="#ca8a04" />
                <circle cx="6" cy="24" r="0.8" fill="#ca8a04" />
                <circle cx="6" cy="27" r="0.8" fill="#ca8a04" />
            </svg>
        );
    }

    if (type === "battery-aa" || type === "battery-aaa") {
        const isAA = type === "battery-aa";
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                {/* Black plastic enclosure */}
                <rect x="12" y="10" width="56" height="36" rx="3" fill="#18181b" stroke="#27272a" strokeWidth="1.5" />
                {/* 2 Cylindrical Cells */}
                <rect x="16" y="14" width="48" height="12" rx="2" fill="#0284c7" stroke="#0369a1" strokeWidth="0.8" />
                <rect x="58" y="16" width="3" height="8" rx="0.8" fill="#cbd5e1" />
                <rect x="16" y="29" width="48" height="12" rx="2" fill="#0284c7" stroke="#0369a1" strokeWidth="0.8" />
                <rect x="13" y="31" width="3" height="8" rx="0.8" fill="#cbd5e1" />
                {/* Red and Black snap wires */}
                <path d="M 68 18 Q 74 14 74 22" fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M 68 36 Q 74 40 74 32" fill="none" stroke="#09090b" strokeWidth="1.8" strokeLinecap="round" />
                <text x="38" y="23" fill="#ffffff" fontSize="5" fontWeight="bold" textAnchor="middle">{isAA ? "AA 3V" : "AAA 3V"}</text>
            </svg>
        );
    }

    if (type === "switch-spst") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                <rect x="22" y="16" width="36" height="24" rx="3" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
                <circle cx="40" cy="28" r="8" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                {/* Toggle bat lever */}
                <line x1="40" y1="28" x2="48" y2="18" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                <circle cx="48" cy="18" r="2.5" fill="#94a3b8" />
                {/* 2 Solder Lugs */}
                <rect x="16" y="26" width="6" height="4" rx="1" fill="#94a3b8" />
                <rect x="58" y="26" width="6" height="4" rx="1" fill="#94a3b8" />
            </svg>
        );
    }

    if (type === "starter-led-resistor") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                {/* Mini breadboard base */}
                <rect x="6" y="8" width="68" height="40" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
                <line x1="8" y1="13" x2="72" y2="13" stroke="#ef4444" strokeWidth="0.8" opacity="0.6" />
                <line x1="8" y1="43" x2="72" y2="43" stroke="#3b82f6" strokeWidth="0.8" opacity="0.6" />
                {/* Resistor placed */}
                <rect x="16" y="24" width="22" height="6" rx="2" fill="#d97706" stroke="#b45309" strokeWidth="0.8" />
                <line x1="12" y1="27" x2="16" y2="27" stroke="#64748b" strokeWidth="1.2" />
                <line x1="38" y1="27" x2="44" y2="27" stroke="#64748b" strokeWidth="1.2" />
                {/* 5mm LED placed */}
                <circle cx="52" cy="27" r="7" fill="#ef4444" />
                <circle cx="50" cy="25" r="2.5" fill="#fca5a5" opacity="0.8" />
                <line x1="44" y1="27" x2="48" y2="27" stroke="#64748b" strokeWidth="1.2" />
                <line x1="56" y1="27" x2="62" y2="27" stroke="#64748b" strokeWidth="1.2" />
                {/* Circuit wire */}
                <path d="M 62 27 Q 66 35 40 38" fill="none" stroke="#22c55e" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    if (type === "starter-battery-led") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                {/* 9V Battery */}
                <rect x="8" y="14" width="22" height="28" rx="2" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />
                <rect x="8" y="14" width="22" height="7" rx="0.5" fill="#f97316" />
                <rect x="11" y="10" width="4" height="4" rx="0.5" fill="#cbd5e1" />
                <circle cx="23" cy="12" r="2" fill="#cbd5e1" />
                {/* Resistor */}
                <rect x="36" y="18" width="16" height="5" rx="1.5" fill="#d97706" />
                {/* LED */}
                <circle cx="62" cy="28" r="7" fill="#ef4444" />
                <circle cx="60" cy="26" r="2" fill="#fca5a5" opacity="0.8" />
                {/* Connecting leads */}
                <path d="M 13 10 C 13 6, 36 6, 36 18" fill="none" stroke="#ef4444" strokeWidth="1.2" />
                <line x1="52" y1="20.5" x2="57" y2="24" stroke="#64748b" strokeWidth="1.2" />
                <path d="M 62 35 C 62 46, 23 46, 23 14" fill="none" stroke="#0f172a" strokeWidth="1.2" />
            </svg>
        );
    }

    if (type === "starter-pot-led") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                {/* Potentiometer */}
                <circle cx="26" cy="28" r="14" fill="#1e293b" stroke="#334155" strokeWidth="1.2" />
                <circle cx="26" cy="28" r="9" fill="#0284c7" />
                <line x1="26" y1="28" x2="26" y2="20" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                {/* Wire to LED */}
                <path d="M 38 28 Q 46 22 54 28" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
                {/* LED */}
                <circle cx="60" cy="28" r="7" fill="#ef4444" />
                <circle cx="58" cy="26" r="2" fill="#fca5a5" opacity="0.8" />
            </svg>
        );
    }

    if (type === "starter-button-buzzer") {
        return (
            <svg viewBox="0 0 80 56" className="catalog-svg-art">
                {/* Pushbutton */}
                <rect x="12" y="18" width="22" height="20" rx="3" fill="#1e293b" stroke="#334155" strokeWidth="1" />
                <circle cx="23" cy="28" r="5" fill="#3b82f6" />
                {/* Connecting Wire */}
                <path d="M 34 28 Q 44 20 52 28" fill="none" stroke="#eab308" strokeWidth="1.2" />
                {/* Piezo Buzzer */}
                <circle cx="60" cy="28" r="12" fill="#0f172a" stroke="#334155" strokeWidth="1.2" />
                <circle cx="60" cy="28" r="4" fill="#1e293b" />
                {/* Sound waves */}
                <path d="M 72 23 A 6 6 0 0 1 72 33" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
        );
    }

    // Default microchip fallback
    return (
        <svg viewBox="0 0 80 56" className="catalog-svg-art">
            <rect x="22" y="10" width="36" height="36" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
            <circle cx="28" cy="16" r="2" fill="#475569" />
            <text x="40" y="32" fill="#94a3b8" fontSize="6" fontWeight="bold" textAnchor="middle">IC</text>
            {[...Array(4)].map((_, i) => (
                <g key={i}>
                    <line x1="16" y1="16 + i * 8" x2="22" y2="16 + i * 8" stroke="#94a3b8" strokeWidth="2" />
                    <line x1="58" y1="16 + i * 8" x2="64" y2="16 + i * 8" stroke="#94a3b8" strokeWidth="2" />
                </g>
            ))}
        </svg>
    );
}

function LeftSidebar({ onAddComponent, onCloseInspector }) {
    const [open, setOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [viewMode, setViewMode] = useState(() => {
        try {
            return localStorage.getItem("twinlab_sidebar_view_mode") || "list";
        } catch {
            return "list";
        }
    });
    const [showTip, setShowTip] = useState(true);

    const sidebarRef = useRef(null);

    // Auto-expire drag-hint after 2 seconds
    useEffect(() => {
        const timer = setTimeout(() => {
            setShowTip(false);
        }, 2000);
        return () => clearTimeout(timer);
    }, []);

    // Close sidebar on click outside
    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (sidebarRef.current && !sidebarRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        const handleCloseDrawers = (e) => {
            if (e.detail?.source !== "sidebar") {
                setOpen(false);
            }
        };
        window.addEventListener("mousedown", handleOutsideClick);
        window.addEventListener("twinlab:close_other_drawers", handleCloseDrawers);
        return () => {
            window.removeEventListener("mousedown", handleOutsideClick);
            window.removeEventListener("twinlab:close_other_drawers", handleCloseDrawers);
        };
    }, []);

    const tabs = [
        {
            id: "all",
            title: "All",
            icon: "ri-apps-2-line",
            color: "#A855F7"
        },
        {
            id: "basic",
            title: "Basic",
            icon: "ri-pulse-line",
            color: "#3B82F6"
        },
        {
            id: "starters",
            title: "Starters",
            icon: "ri-rocket-2-line",
            color: "#F59E0B"
        },
        {
            id: "small-components",
            title: "Small Components",
            icon: "ri-sparkling-line",
            color: "#06B6D4"
        },
        {
            id: "boards",
            title: "Boards",
            icon: "ri-cpu-line",
            color: "#FF8A00"
        },
        {
            id: "devices",
            title: "Sensors & Motors",
            icon: "ri-radar-line",
            color: "#10B981"
        },
        {
            id: "logic",
            title: "Logic & ICs",
            icon: "ri-mind-map",
            color: "#EC4899"
        }
    ];

    const currentTab = tabs.find(tab => tab.id === activeTab) || tabs[0];

    const handleTabClick = (tabId) => {
        if (open && activeTab === tabId) {
            setOpen(false);
            return;
        }
        setActiveTab(tabId);
        setOpen(true);
        window.dispatchEvent(new CustomEvent("twinlab:close_other_drawers", { detail: { source: "sidebar" } }));
        window.dispatchEvent(new CustomEvent("twinlab:close_inspector"));
        if (onCloseInspector) onCloseInspector();
    };

    const setViewModePref = (mode) => {
        setViewMode(mode);
        try {
            localStorage.setItem("twinlab_sidebar_view_mode", mode);
        } catch {}
    };

    // Filter out wire tool and bench instruments (all 4 bench instruments live in RightSidebar -> Instruments)
    const EXCLUDED_TYPES = new Set([
        "wire",
        "wire-tool",
        "multimeter",
        "digital-multimeter",
        "dc-supply",
        "function-generator",
        "oscilloscope-bench"
    ]);

    const isStarterComp = (comp) => Boolean(
        comp.isStarter ||
        comp.category === "starters" ||
        comp.id?.startsWith("starter-") ||
        comp.type?.startsWith("starter-") ||
        comp.tag === "Starter"
    );

    const SMALL_COMPONENT_KEYS = [
        "resistor",
        "capacitor",
        "led",
        "button",
        "push",
        "switch",
        "slide-switch",
        "potentiometer",
        "battery",
        "transistor",
        "mosfet",
        "buzzer",
        "photoresistor",
        "sensor-tmp36"
    ];

    const isSmallComp = (comp) => {
        if (isStarterComp(comp)) return false;
        const typeStr = (comp.type || "").toLowerCase();
        const idStr = (comp.id || "").toLowerCase();
        return (
            SMALL_COMPONENT_KEYS.some((key) => typeStr.includes(key) || idStr.includes(key)) ||
            comp.tag === "Passive" ||
            comp.tag === "Discrete"
        );
    };

    const filteredComponents = COMPONENTS_CATALOG.filter((comp) => {
        if (EXCLUDED_TYPES.has(comp.type) || EXCLUDED_TYPES.has(comp.id)) {
            return false;
        }

        const isStarter = isStarterComp(comp);

        // Strict requirement: "dont include starters in any category from now"
        // Starters must ONLY appear in the "starters" category tab!
        if (isStarter && activeTab !== "starters") {
            return false;
        }

        let matchesTab = true;
        if (activeTab === "all") {
            // Starters already excluded above, all regular components match
            matchesTab = true;
        } else if (activeTab === "starters") {
            matchesTab = isStarter;
        } else if (activeTab === "small-components") {
            matchesTab = isSmallComp(comp);
        } else if (activeTab === "basic") {
            matchesTab = !isStarter && !comp.type?.startsWith("ic-") &&
                ["breadboard-half", "arduino-uno", "resistor", "led-red", "push-button", "battery-9v", "potentiometer", "servo-sg90", "sensor-ultrasonic"].includes(comp.id || comp.type);
        } else if (activeTab === "boards") {
            matchesTab = !isStarter && !isSmallComp(comp) && (
                comp.category === "boards" ||
                ["MCU", "Core", "ARM", "IoT", "PIC", "BLE", "AVR", "RISC", "Cortex-M7"].includes(comp.tag)
            );
        } else if (activeTab === "logic") {
            matchesTab = !isStarter && !isSmallComp(comp) && (
                comp.tag === "Logic" ||
                comp.tag === "Driver" ||
                comp.type?.startsWith("ic-") ||
                comp.category === "logic"
            );
        } else if (activeTab === "devices") {
            // Sensors, Motors, Servos, Displays that are not small components and not starters
            matchesTab = !isStarter && !isSmallComp(comp) && (
                comp.tag === "Sensor" ||
                comp.tag === "Motor" ||
                comp.tag === "Output" ||
                comp.type?.includes("sensor") ||
                comp.type?.startsWith("lcd") ||
                comp.type?.includes("motor") ||
                comp.type?.includes("servo")
            );
        } else {
            matchesTab = comp.category === activeTab;
        }

        const q = searchQuery.toLowerCase().trim();
        const matchesSearch = !q || 
                              comp.name.toLowerCase().includes(q) ||
                              (comp.desc && comp.desc.toLowerCase().includes(q)) ||
                              (comp.tag && comp.tag.toLowerCase().includes(q));
        return matchesTab && matchesSearch;
    });

    const handleDragStart = (e, component) => {
        e.dataTransfer.setData("application/twinlab-component", JSON.stringify(component));
        e.dataTransfer.effectAllowed = "copy";
    };

    const getTinkercadSection = (comp) => {
        const type = (comp.type || "").toLowerCase();
        const id = (comp.id || "").toLowerCase();
        if (type.startsWith("breadboard")) return "Breadboards";
        if (comp.tag === "Passive" || comp.tag === "Discrete" || comp.tag === "Wiring") return "General";
        if (comp.tag === "Input" || comp.tag === "Sensor") return "Input";
        if (comp.tag === "Power") return "Power";
        if (comp.tag === "Meter") return "Instruments";
        if (comp.tag === "Driver" || id === "esc-30a") return "Power Control";
        if (comp.tag === "Logic") return "Logic";
        if (comp.tag === "Output" || comp.tag === "Motor" || comp.tag === "Drone") return "Output";
        if (comp.category === "boards") return "Microcontrollers";
        return "Other";
    };

    const TINKERCAD_SECTION_ORDER = [
        "General",
        "Input",
        "Output",
        "Power",
        "Breadboards",
        "Microcontrollers",
        "Instruments",
        "Power Control",
        "Logic",
        "Other"
    ];

    const groupedAllSections = activeTab === "all"
        ? TINKERCAD_SECTION_ORDER
            .map((title) => ({
                title,
                items: filteredComponents.filter((c) => getTinkercadSection(c) === title)
            }))
            .filter((sec) => sec.items.length > 0)
        : null;

    const renderComponentCard = (component) => (
        <div
            key={component.id}
            className={`component-card card-${viewMode}`}
            draggable={true}
            onDragStart={(e) => handleDragStart(e, component)}
            onDragEnd={() => setOpen(false)}
            onClick={() => {
                onAddComponent && onAddComponent(component);
                setOpen(false);
            }}
            title={`Click or drag to add ${component.name}`}
        >
            <div className="component-preview">
                <ComponentCatalogThumbnail component={component} />
                <span className="drag-pill">Drag</span>
            </div>

            <div className="component-info">
                <div className="component-title-row">
                    <h4>{component.name}</h4>
                    {component.tag && (
                        <span className="component-tag">{component.tag}</span>
                    )}
                </div>
                {viewMode === "list" && component.desc && (
                    <p>{component.desc}</p>
                )}
            </div>

            {viewMode === "list" && (
                <button
                    className="quick-add-btn"
                    onClick={(e) => {
                        e.stopPropagation();
                        onAddComponent && onAddComponent(component);
                        setOpen(false);
                    }}
                    title="Quick Add"
                >
                    <i className="ri-add-line"></i>
                </button>
            )}
        </div>
    );

    return (
        <aside
            ref={sidebarRef}
            className={`left-sidebar ${open ? "open" : ""}`}
            style={{
                "--accent": currentTab.color
            }}
        >
            {/* ==========================================
                ICON RAIL (Always left-pinned inside container)
            ========================================== */}
            <div className="sidebar-icons">
                {tabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            className={`sidebar-icon ${isActive && open ? "active" : ""}`}
                            onClick={() => handleTabClick(tab.id)}
                            style={{
                                "--icon-color": tab.color
                            }}
                        >
                            <i className={tab.icon}></i>
                            <span className="tooltip">
                                {tab.title}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* ==========================================
                PANEL (Unveils smoothly as container widens)
            ========================================== */}
            <div className="sidebar-panel">
                <div className="sidebar-header">
                    <div className="header-title-wrap">
                        <h3>{currentTab.title}</h3>
                        <span className="component-count">{filteredComponents.length} items</span>
                    </div>

                    <div className="header-actions">
                        {/* Segmented switch: Blocks vs List */}
                        <div className="view-mode-segmented">
                            <button
                                type="button"
                                className={`mode-seg-btn ${viewMode === "block" ? "active" : ""}`}
                                onClick={() => setViewModePref("block")}
                                title="Grid View"
                            >
                                <i className="ri-layout-grid-fill"></i>
                            </button>
                            <button
                                type="button"
                                className={`mode-seg-btn ${viewMode === "list" ? "active" : ""}`}
                                onClick={() => setViewModePref("list")}
                                title="List View"
                            >
                                <i className="ri-list-check"></i>
                            </button>
                        </div>

                        {/* Close Cross Button */}
                        <button
                            type="button"
                            className="close-sidebar-btn"
                            onClick={() => setOpen(false)}
                            title="Close Sidebar"
                        >
                            <i className="ri-close-line"></i>
                        </button>
                    </div>
                </div>

                {/* Search Bar with Instant Clear */}
                <div className="sidebar-search">
                    <i className="ri-search-line"></i>
                    <input
                        type="text"
                        placeholder="Search boards, sensors, modules..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <button className="clear-search" onClick={() => setSearchQuery("")} title="Clear search">
                            <i className="ri-close-circle-fill"></i>
                        </button>
                    )}
                </div>

                {/* Quick Hint Banner (Expires in 2s) */}
                {showTip && (
                    <div className="drag-hint">
                        <i className="ri-drag-move-fill"></i>
                        <span>Drag & drop onto workspace or click to add</span>
                    </div>
                )}

                {/* Component List / Grid */}
                <div className={`sidebar-content view-${viewMode}`}>
                    {filteredComponents.length > 0 ? (
                        groupedAllSections ? (
                            groupedAllSections.map((section) => (
                                <div key={section.title} className="sidebar-section-group">
                                    <div className="sidebar-section-header">
                                        <span>{section.title}</span>
                                        <span className="sidebar-section-count">{section.items.length}</span>
                                    </div>
                                    {section.items.map(renderComponentCard)}
                                </div>
                            ))
                        ) : (
                            filteredComponents.map(renderComponentCard)
                        )
                    ) : (
                        <div className="empty-state">
                            <i className="ri-search-eye-line"></i>
                            <p>No components found</p>
                        </div>
                    )}
                </div>
            </div>
        </aside>
    );
}

export default LeftSidebar;
