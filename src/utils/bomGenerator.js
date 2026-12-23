// Bill of Materials (BOM) & Parts List Aggregation Engine
// Standardizes components, groups by specification, generates designator lists,
// calculates pricing, and exports to standard RFC 4180 CSV & Markdown.

export function generateBom(components = [], wires = []) {
    const itemMap = new Map();

    // 1. Process Circuit Components
    components.forEach((comp, idx) => {
        const type = comp.type || "unknown";
        let partName = comp.name || type;
        let category = "IC / Active";
        let spec = "Standard";
        let packageType = "Module / Breakout";
        let estUnitPrice = 0.50; // USD default

        // Categorize and extract clean specifications
        if (type === "resistor") {
            const r = comp.resistance != null ? Number(comp.resistance) : 220;
            const rStr = r >= 1000000 ? `${+(r / 1000000).toFixed(2)} MΩ` : r >= 1000 ? `${+(r / 1000).toFixed(2)} kΩ` : `${r} Ω`;
            partName = "Metal Film / Carbon Resistor";
            category = "Passive Components";
            spec = `${rStr}, 1/4W (0.25W), ±5%`;
            packageType = "Through-Hole Axial (0.3\" pitch)";
            estUnitPrice = 0.05;
        } else if (type === "photoresistor" || type === "sensor-light") {
            partName = "Photoresistor (LDR GL5528)";
            category = "Sensors";
            spec = "10kΩ to 2MΩ, 540nm Peak";
            packageType = "5mm Radial Through-Hole";
            estUnitPrice = 0.35;
        } else if (type.startsWith("led")) {
            const rawColor = (comp.color || "").toLowerCase();
            const hexMap = { "#ef4444": "Red", "#22c55e": "Green", "#10b981": "Green", "#3b82f6": "Blue", "#eab308": "Yellow", "#facc15": "Yellow", "#ffffff": "White", "#f97316": "Orange" };
            const color = hexMap[rawColor] || (rawColor && !rawColor.startsWith("#") ? comp.color : (type.includes("green") ? "Green" : type.includes("blue") ? "Blue" : type.includes("yellow") ? "Yellow" : "Red"));
            partName = `${color} Diffused LED`;
            category = "Optoelectronics";
            spec = `${color} 5mm, Vf = 2.0V - 3.2V, 20mA max`;
            packageType = "T-1 3/4 (5mm) Radial";
            estUnitPrice = 0.10;
        } else if (type === "capacitor-ceramic" || type === "capacitor") {
            const cap = comp.capacitance || "100nF";
            partName = "Ceramic Disc Capacitor";
            category = "Passive Components";
            spec = `${cap}, ${comp.voltageRating || 50}V Rating, ±10%`;
            packageType = "Radial Disc (0.1\" pitch)";
            estUnitPrice = 0.08;
        } else if (type === "capacitor-electrolytic" || type === "capacitor-elec") {
            const cap = comp.capacitance || "100μF";
            const vRating = comp.voltageRating || 50;
            partName = "Aluminum Electrolytic Capacitor";
            category = "Passive Components";
            spec = `${cap}, ${vRating}V Rating`;
            packageType = "Radial Can (2.5mm pitch)";
            estUnitPrice = 0.15;
        } else if (type === "potentiometer") {
            const r = comp.resistance ? `${Math.round(comp.resistance / 1000)}kΩ` : "10kΩ";
            partName = "Rotary Potentiometer";
            category = "Electromechanical";
            spec = `${r} Linear (Type B), 3-Pin Breadboard Friendly`;
            packageType = "Panel / Breadboard Mount";
            estUnitPrice = 0.85;
        } else if (type === "button" || type === "pushbutton") {
            partName = "Tactile Push Button";
            category = "Electromechanical";
            spec = "SPST Momentary NO, 12V 50mA";
            packageType = "6x6x5mm 4-Pin DIP";
            estUnitPrice = 0.15;
        } else if (type === "slide-switch" || type === "switch-spdt") {
            partName = "Slide Switch";
            category = "Electromechanical";
            spec = "SPDT 3-Pin, 0.5A 50V DC";
            packageType = "Through-Hole 0.1\" pitch";
            estUnitPrice = 0.30;
        } else if (type === "buzzer" || type === "piezo") {
            partName = "Piezoelectric Buzzer";
            category = "Acoustic";
            spec = "Active/Passive Piezo, 3V-12V, 85dB @ 10cm";
            packageType = "12mm Through-Hole Cylinder";
            estUnitPrice = 0.65;
        } else if (type === "sensor-ultrasonic") {
            partName = "HC-SR04 Ultrasonic Sonar Sensor";
            category = "Sensors";
            spec = "2cm - 400cm Range, 5V DC, 40kHz Transducer";
            packageType = "4-Pin Dual Transducer Module";
            estUnitPrice = 2.20;
        } else if (type === "sensor-pir") {
            partName = "HC-SR501 PIR Motion Sensor";
            category = "Sensors";
            spec = "Passive Infrared Pyroelectric, 3V-5V Out, 7m Range";
            packageType = "3-Pin Fresnel Lens Module";
            estUnitPrice = 1.95;
        } else if (type === "sensor-tmp36" || type === "sensor-temp") {
            partName = "TMP36 Precision Temperature Sensor";
            category = "Sensors";
            spec = "-40°C to +125°C, 10mV/°C Linear Output, 2.7V-5.5V";
            packageType = "TO-92 3-Pin";
            estUnitPrice = 1.50;
        } else if (type === "servo-sg90") {
            partName = "SG90 Micro Servo Motor";
            category = "Actuators";
            spec = "180° Rotation, 1.8 kg·cm Torque @ 4.8V, PWM 50Hz";
            packageType = "Micro Plastic Gearbox + 3-Pin Header";
            estUnitPrice = 2.80;
        } else if (type === "motor-dc" || type === "motor-geared" || type === "motor-bo") {
            partName = "DC Hobby Motor";
            category = "Actuators";
            spec = "3V-6V DC, 100-200mA No-Load, Coreless / Geared";
            packageType = "Standard 130-Size Chassis";
            estUnitPrice = 1.60;
        } else if (type === "battery-9v") {
            const v = comp.voltage != null ? Number(comp.voltage) : 9;
            partName = v === 9 ? "9V Alkaline Battery (PP3)" : `${v}V DC Battery`;
            category = "Power";
            spec = `${v.toFixed(1)}V Nominal, DC Supply`;
            packageType = "Snap Terminal Block";
            estUnitPrice = 2.50;
        } else if (type === "battery-aa" || type === "battery-aaa") {
            const count = comp.cells || 2;
            const cellLabel = type === "battery-aaa" ? "AAA" : "AA";
            partName = `${count}x ${cellLabel} Battery Pack`;
            category = "Power";
            spec = `${(count * 1.5).toFixed(1)}V DC Total (${count}x 1.5V Alkaline)`;
            packageType = "Battery Holder with Flying Leads";
            estUnitPrice = 1.25 * count;
        } else if (type === "battery-coin") {
            partName = "CR2032 Lithium Coin Cell";
            category = "Power";
            spec = "3.0V Nominal, 225mAh";
            packageType = "20mm Coin Socket";
            estUnitPrice = 0.90;
        } else if (type.startsWith("breadboard")) {
            const isFull = type.includes("full");
            const isMini = type.includes("mini");
            partName = isFull ? "Solderless Breadboard (830 Tie-Points)" : isMini ? "Mini Solderless Breadboard (170 Tie-Points)" : "Solderless Breadboard (400 Tie-Points)";
            category = "Prototyping";
            spec = isFull ? "830 Points with Dual Power Rails" : isMini ? "170 Points Solderless" : "400 Points with Power Rails";
            packageType = "ABS Plastic + Phosphor Bronze Clips";
            estUnitPrice = isFull ? 4.50 : isMini ? 1.80 : 3.20;
        } else if (type.startsWith("esp32")) {
            partName = comp.name || "ESP32-S3 DevKit Microcontroller";
            category = "Microcontrollers / IoT";
            spec = "Dual-Core Xtensa LX7 @ 240MHz, Wi-Fi 4 + BLE 5.0, 44 GPIOs";
            packageType = "Dual-Row DIP Module (30-pin / 44-pin)";
            estUnitPrice = 5.50;
        } else if (type.startsWith("arduino-uno") || type === "arduino") {
            partName = "Arduino Uno R3 Compatible Board";
            category = "Microcontrollers / AVR";
            spec = "ATmega328P @ 16MHz, 14 Digital I/O, 6 Analog In, 5V Logic";
            packageType = "Standard Uno Form-Factor";
            estUnitPrice = 6.00;
        } else if (type.startsWith("arduino-mega")) {
            partName = "Arduino Mega 2560 R3 Board";
            category = "Microcontrollers / AVR";
            spec = "ATmega2560 @ 16MHz, 54 Digital I/O, 16 Analog In, 4 UARTs";
            packageType = "Standard Mega Form-Factor";
            estUnitPrice = 9.50;
        } else if (type.startsWith("arduino-nano")) {
            partName = "Arduino Nano 3.0 Board";
            category = "Microcontrollers / AVR";
            spec = "ATmega328P @ 16MHz, 30-Pin DIP, 5V Logic, Mini/Type-C USB";
            packageType = "Compact DIP-30";
            estUnitPrice = 4.00;
        } else if (type.startsWith("rpi") || type.includes("pico")) {
            partName = "Raspberry Pi Pico / Pico 2";
            category = "Microcontrollers / ARM";
            spec = "RP2040 Dual ARM Cortex-M0+ @ 133MHz, 264KB SRAM, 8 PIO";
            packageType = "Castellated DIP-40";
            estUnitPrice = 4.00;
        } else if (type.startsWith("stm32-nucleo")) {
            partName = "STM32 Nucleo-64 (F401RE / F446RE)";
            category = "Microcontrollers / ARM";
            spec = "ARM Cortex-M4 with FPU @ 84MHz, Arduino & Morpho Headers";
            packageType = "ST Nucleo-64 Form-Factor";
            estUnitPrice = 12.00;
        } else if (type.startsWith("teensy")) {
            partName = "Teensy 4.1 Development Board";
            category = "Microcontrollers / ARM";
            spec = "NXP i.MX RT1062 ARM Cortex-M7 @ 600MHz, Micro-SD Slot, 55 I/O";
            packageType = "DIP-48 Through-Hole";
            estUnitPrice = 28.00;
        } else if (type.startsWith("attiny")) {
            partName = "ATtiny85 Microcontroller IC";
            category = "Microcontrollers / AVR";
            spec = "8-Bit RISC, 8KB Flash, 20MHz max, 6 I/O Pins";
            packageType = "DIP-8";
            estUnitPrice = 1.75;
        } else if (type === "multimeter") {
            partName = "Digital Multimeter (TL-890D)";
            category = "Test & Lab Instruments";
            spec = "Auto-Range V / mA / Ω / Continuity";
            packageType = "Bench / Handheld Meter";
            estUnitPrice = 18.00;
        } else if (type === "oscilloscope" || type === "oscilloscope-bench") {
            partName = "Bench Oscilloscope";
            category = "Test & Lab Instruments";
            spec = "Timebase 100µs–500ms/div, AC/DC/GND";
            packageType = "Bench Instrument";
            estUnitPrice = 45.00;
        } else if (type === "function-generator") {
            partName = "Function Generator";
            category = "Test & Lab Instruments";
            spec = `${comp.frequencyHz ?? 1000}Hz ${(comp.waveform || "sine").toUpperCase()}, ${comp.amplitudeVpp ?? 5}Vpp`;
            packageType = "Bench Instrument";
            estUnitPrice = 35.00;
        } else if (type === "dc-supply") {
            partName = "Variable Bench DC Power Supply";
            category = "Power";
            spec = `0–30V (${Number(comp.voltage ?? 12).toFixed(1)}V), ${Number(comp.currentLimit ?? 2).toFixed(1)}A Limit`;
            packageType = "Bench Instrument";
            estUnitPrice = 32.00;
        }

        const designator = comp.designator || comp.name || `${type.toUpperCase()}-${idx + 1}`;
        const groupingKey = `${partName}|${spec}|${packageType}`;

        if (!itemMap.has(groupingKey)) {
            itemMap.set(groupingKey, {
                partName,
                category,
                spec,
                packageType,
                designators: [designator],
                qty: 1,
                unitPrice: estUnitPrice,
                sampleId: comp.id,
                type
            });
        } else {
            const item = itemMap.get(groupingKey);
            item.qty += 1;
            item.designators.push(designator);
        }
    });

    // 2. Process Jumper Wires (Group into jumper wire bundle)
    if (wires && wires.length > 0) {
        const wireCount = wires.length;
        const colorCounts = {};
        wires.forEach(w => {
            const c = w.color || "green";
            colorCounts[c] = (colorCounts[c] || 0) + 1;
        });

        itemMap.set("Jumper Wires", {
            partName: "M-M / M-F Solderless Jumper Wires",
            category: "Prototyping / Interconnect",
            spec: `${wireCount}x Assorted Flexible Jumper Leads (22-26 AWG)`,
            packageType: "DuPont Pin Terminations",
            designators: [`W1 .. W${wireCount}`],
            qty: wireCount,
            unitPrice: 0.08,
            sampleId: "wires",
            type: "wire"
        });
    }

    // Convert map to sorted indexed items
    const items = Array.from(itemMap.values()).map((it, idx) => ({
        itemNumber: idx + 1,
        ...it,
        designatorText: it.designators.join(", "),
        totalPrice: +(it.qty * it.unitPrice).toFixed(2)
    }));

    const totalCost = +items.reduce((sum, it) => sum + it.totalPrice, 0).toFixed(2);
    const totalComponentsCount = items.reduce((sum, it) => it.type !== "wire" ? sum + it.qty : sum, 0);
    const totalUniqueParts = items.length;

    return {
        items,
        totalCost,
        totalComponentsCount,
        totalUniqueParts,
        wireCount: wires ? wires.length : 0
    };
}

/**
 * Exports BOM as standard RFC 4180 CSV file (compatible with DigiKey, Mouser, Excel, Sheets)
 */
export function exportBomCsv(bomData, projectName = "TwinLab-Project") {
    const headers = [
        "Item #",
        "Part Name",
        "Reference Designator",
        "Category",
        "Specifications / Value",
        "Package / Footprint",
        "Quantity",
        "Est Unit Price (USD)",
        "Est Total (USD)"
    ];

    const escapeCsv = (str) => {
        const s = String(str ?? "").replace(/"/g, '""');
        return `"${s}"`;
    };

    const rows = [
        headers.join(","),
        ...bomData.items.map(it => [
            it.itemNumber,
            escapeCsv(it.partName),
            escapeCsv(it.designatorText),
            escapeCsv(it.category),
            escapeCsv(it.spec),
            escapeCsv(it.packageType),
            it.qty,
            it.unitPrice.toFixed(2),
            it.totalPrice.toFixed(2)
        ].join(","))
    ];

    rows.push("");
    rows.push(`"TOTAL ESTIMATED HARDWARE SOURCING COST",,,,,,,,"$${bomData.totalCost.toFixed(2)}"`);
    rows.push(`"Generated by TwinLab X Hardware Digital Twin Platform",,,,,,,,"${new Date().toLocaleDateString()}"`);

    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(rows.join("\r\n"));
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    const safeName = (projectName || "Project").replace(/[^a-zA-Z0-9_-]/g, "_");
    link.setAttribute("download", `TwinLab_BOM_${safeName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/**
 * Copies BOM table as formatted Markdown for GitHub, Notion, or documentation
 */
export function copyBomMarkdown(bomData, projectName = "TwinLab-Project") {
    let md = `# Bill of Materials (BOM) — ${projectName}\n\n`;
    md += `*Generated by TwinLab X on ${new Date().toLocaleDateString()}*\n\n`;
    md += `| Item # | Part Name | Designators | Spec / Value | Qty | Est. Cost |\n`;
    md += `| :---: | :--- | :--- | :--- | :---: | :---: |\n`;

    bomData.items.forEach(it => {
        md += `| ${it.itemNumber} | **${it.partName}** | \`${it.designatorText}\` | ${it.spec} | ${it.qty} | $${it.totalPrice.toFixed(2)} |\n`;
    });

    md += `\n**Total Estimated Parts Cost:** $${bomData.totalCost.toFixed(2)} (${bomData.totalComponentsCount} parts total)\n`;

    if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(md);
        return true;
    }
    return false;
}
