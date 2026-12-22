/**
 * Circuit Arcade — Multi-Slot Circuit Survival Stages + Endless Generator
 *
 * Supports 1 to 3 interactive sockets per board, polarity flipping on
 * capacitors/diodes, per-slot blast physics, and procedural Endless stages.
 */

export const PARTS_CATALOG = {
  wire0: { id: "wire0", type: "wire", name: "0Ω Jumper", spec: "Direct Short", bands: [] },
  r10: { id: "r10", type: "resistor", name: "10Ω · 0.25W", spec: "10Ω 1/4W", ohms: 10, watts: 0.25, bands: ["#8b4513", "#111827", "#111827", "#d4af37"] },
  r220: { id: "r220", type: "resistor", name: "220Ω · 0.5W", spec: "220Ω 1/2W", ohms: 220, watts: 0.5, bands: ["#ef4444", "#ef4444", "#8b4513", "#d4af37"] },
  r330: { id: "r330", type: "resistor", name: "330Ω · 0.5W", spec: "330Ω 1/2W", ohms: 330, watts: 0.5, bands: ["#f97316", "#f97316", "#8b4513", "#d4af37"] },
  r1k: { id: "r1k", type: "resistor", name: "1kΩ · 0.5W", spec: "1kΩ 1/2W", ohms: 1000, watts: 0.5, bands: ["#8b4513", "#111827", "#ef4444", "#d4af37"] },
  r2k: { id: "r2k", type: "resistor", name: "2kΩ · 0.5W", spec: "2kΩ 1/2W", ohms: 2000, watts: 0.5, bands: ["#ef4444", "#111827", "#ef4444", "#d4af37"] },
  r10k: { id: "r10k", type: "resistor", name: "10kΩ · 0.25W", spec: "10kΩ 1/4W", ohms: 10000, watts: 0.25, bands: ["#8b4513", "#111827", "#f97316", "#d4af37"] },
  r100k: { id: "r100k", type: "resistor", name: "100kΩ · 0.25W", spec: "100kΩ 1/4W", ohms: 100000, watts: 0.25, bands: ["#8b4513", "#111827", "#eab308", "#d4af37"] },
  r2_5w: { id: "r2_5w", type: "resistor", name: "2.2Ω · 5W", spec: "2.2Ω 5W Ceramic", ohms: 2.2, watts: 5, bands: ["#ef4444", "#ef4444", "#d4af37", "#94a3b8"] },
  c10u_6v: { id: "c10u_6v", type: "capacitor", name: "100µF · 6.3V", spec: "6.3V Max (Polarized)", uf: 100, maxV: 6.3, canFlip: true },
  c470u_25v: { id: "c470u_25v", type: "capacitor", name: "470µF · 25V", spec: "25V Electrolytic (Polarized)", uf: 470, maxV: 25, canFlip: true },
  c100u_25v: { id: "c100u_25v", type: "capacitor", name: "100µF · 25V", spec: "25V Electrolytic (Polarized)", uf: 100, maxV: 25, canFlip: true },
  d1n4007: { id: "d1n4007", type: "diode", name: "1N4007 Diode", spec: "1000V 1A (Polarized)", canFlip: true },
  l100u_03a: { id: "l100u_03a", type: "inductor", name: "100µH · 0.3A", spec: "0.3A Axial Core", uh: 100, maxA: 0.3 },
  l47u_3a: { id: "l47u_3a", type: "inductor", name: "47µH · 3.0A", spec: "3.0A Shielded Choke", uh: 47, maxA: 3.0 },
  fuse1a: { id: "fuse1a", type: "fuse", name: "1A Fast Fuse", spec: "1.0A Overcurrent Guard", maxA: 1.0 },
};

export const ARCADE_STAGES = [
  {
    id: "stage-1-led-guard",
    stageNumber: 1,
    world: "World 1 · Basics",
    title: "Save the Red LED",
    difficulty: "Rookie",
    supplyVoltage: 9,
    sourceLabel: "9V Battery",
    loadLabel: "Red LED (2V / 20mA)",
    loadType: "led",
    mission:
      "A 9V battery is wired to a Red LED (2.0V, 20mA max). Place the right current-limiting resistor in Socket A so it glows safely without blasting!",
    hint: "Ohm's Law: R = (9V - 2V) / 0.02A = 350Ω. Pick 330Ω · 0.5W!",
    slots: [
      { id: "A", label: "Socket A (Series Limiter)", role: "inline" },
    ],
    trayIds: ["wire0", "r10", "r330", "r100k"],
    evaluate(placed) {
      const a = placed.A?.part;
      if (a?.id === "wire0") {
        return {
          outcome: "blast",
          blastTarget: "load",
          metrics: { voltage: "9.0 V", current: "1,800 mA", power: "16.2 W", temp: "440 °C" },
          reason: "LED EXPLODED! A 0Ω jumper dumped 1.8A straight into a 20mA LED.",
        };
      }
      if (a?.id === "r10") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "7.0 V", current: "700 mA", power: "4.90 W", temp: "390 °C" },
          reason: "RESISTOR BLASTED! 10Ω on 9V dissipated 4.9W on a 0.25W resistor!",
        };
      }
      if (a?.id === "r100k") {
        return {
          outcome: "fail",
          metrics: { voltage: "2.0 V", current: "0.07 mA", power: "0.0005 W", temp: "25 °C" },
          reason: "LED TOO DIM! 100kΩ choked current to 0.07mA.",
        };
      }
      if (a?.id === "r330") {
        return {
          outcome: "win",
          metrics: { voltage: "2.0 V (LED)", current: "21.2 mA", power: "0.15 W", temp: "32 °C" },
          reason: "PERFECT! 330Ω keeps the LED glowing safely at 21.2mA.",
        };
      }
      return {
        outcome: "fail",
        metrics: { voltage: "0 V", current: "0 mA", power: "0 W", temp: "25 °C" },
        reason: "Pick a resistor to limit LED current.",
      };
    },
  },
  {
    id: "stage-2-voltage-divider",
    stageNumber: 2,
    world: "World 1 · Basics",
    title: "3.3V Logic Voltage Divider",
    difficulty: "Rookie",
    supplyVoltage: 10,
    sourceLabel: "10V Sensor Bus",
    loadLabel: "ESP32 ADC (3.3V Max!)",
    loadType: "mcu",
    mission:
      "Step down a 10V sensor bus to ~3.33V for an ESP32 ADC pin! Place Top Resistor R1 (2kΩ) in Socket A and Bottom Resistor R2 (1kΩ) in Socket B.",
    hint: "Vout = Vin × R2 / (R1 + R2). With R1 = 2kΩ and R2 = 1kΩ: 10V × 1 / 3 = 3.33V!",
    slots: [
      { id: "A", label: "Socket A (Top R1)", role: "inline" },
      { id: "B", label: "Socket B (Bottom R2 to GND)", role: "shunt" },
    ],
    trayIds: ["r2k", "r1k", "r10", "r10k", "wire0"],
    evaluate(placed) {
      const a = placed.A?.part;
      const b = placed.B?.part;
      if (a?.id === "wire0") {
        return {
          outcome: "blast",
          blastTarget: "load",
          metrics: { voltage: "10.0 V (OVP!)", current: "450 mA", power: "4.5 W", temp: "360 °C" },
          reason: "ESP32 ADC FRIED! Bypassing R1 fed full 10V into a 3.3V GPIO pin!",
        };
      }
      if (a?.id === "r10" && b?.id === "r10") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "5.0 V", current: "500 mA", power: "2.5 W", temp: "340 °C" },
          reason: "DIVIDER BURNED & ADC OVERVOLTED! Two 10Ω resistors drew 500mA (2.5W on 0.25W parts)!",
        };
      }
      if (b?.id === "wire0") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "0.0 V", current: "1.0 A", power: "10 W", temp: "380 °C" },
          reason: "R1 BLASTED! Shorting Socket B to GND dumped full 10V across R1!",
        };
      }
      if (a?.id === "r2k" && b?.id === "r1k") {
        return {
          outcome: "win",
          metrics: { voltage: "3.33 V (Safe)", current: "3.33 mA", power: "0.03 W", temp: "27 °C" },
          reason: "EXACT 3.33V! Your 2kΩ / 1kΩ divider cleanly stepped 10V down to ESP32 logic levels.",
        };
      }
      const r1 = a?.ohms || 1000;
      const r2 = b?.ohms || 1000;
      const vout = +(10 * (r2 / (r1 + r2))).toFixed(2);
      if (vout > 3.6) {
        return {
          outcome: "blast",
          blastTarget: "load",
          metrics: { voltage: `${vout} V (>3.6V!)`, current: "120 mA", power: "1.2 W", temp: "290 °C" },
          reason: `ESP32 DESTROYED! Your divider output ${vout}V, exceeding the 3.6V absolute maximum!`,
        };
      }
      return {
        outcome: "fail",
        metrics: { voltage: `${vout} V (Too Low)`, current: "1.5 mA", power: "0.01 W", temp: "25 °C" },
        reason: `SIGNAL TOO WEAK (${vout}V). Aim for ~3.33V using R1 = 2kΩ and R2 = 1kΩ.`,
      };
    },
  },
  {
    id: "stage-3-rectifier-filter",
    stageNumber: 3,
    world: "World 2 · Caps & Diodes",
    title: "Polarity & Ripple Gauntlet",
    difficulty: "Technician",
    supplyVoltage: 12,
    sourceLabel: "12V Reverse-Risk PSU",
    loadLabel: "MCU Board (12V In)",
    loadType: "mcu",
    mission:
      "Guard the 12V MCU input! Place a Reverse-Polarity Diode in Socket A (forward-biased) AND a 25V Filter Capacitor in Socket B (+ up). Watch polarity — use FLIP +/- if needed!",
    hint: "Diode in Socket A must pass current forward (not flipped). Capacitor in Socket B must be 25V rated and NOT reversed!",
    slots: [
      { id: "A", label: "Socket A (Series Diode)", role: "inline" },
      { id: "B", label: "Socket B (Shunt Cap)", role: "shunt" },
    ],
    trayIds: ["d1n4007", "c470u_25v", "c10u_6v", "r10", "wire0"],
    evaluate(placed) {
      const a = placed.A;
      const b = placed.B;
      if (a?.part?.id === "r10") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "8.0 V", current: "800 mA", power: "6.4 W", temp: "390 °C" },
          reason: "SOCKET A SMOKED! A 10Ω 0.25W resistor in series with an MCU rail burned out!",
        };
      }
      if (a?.part?.id !== "d1n4007") {
        return {
          outcome: "fail",
          metrics: { voltage: "12.0 V", current: "0 mA", power: "0 W", temp: "26 °C" },
          reason: "NO REVERSE PROTECTION! Socket A needs the 1N4007 diode.",
        };
      }
      if (a?.flipped) {
        return {
          outcome: "fail",
          metrics: { voltage: "0.0 V (Blocked)", current: "0 mA", power: "0 W", temp: "25 °C" },
          reason: "DIODE BACKWARDS! Click FLIP +/- on Socket A so the 1N4007 conducts forward!",
        };
      }
      if (b?.part?.id === "c10u_6v") {
        return {
          outcome: "blast",
          blastTarget: "B",
          metrics: { voltage: "11.3 V (>6.3V!)", current: "3.4 A", power: "38 W", temp: "305 °C" },
          reason: "CAPACITOR EXPLODED! 11.3V blew the 6.3V capacitor's dielectric!",
        };
      }
      if (b?.part?.id === "c470u_25v" && b?.flipped) {
        return {
          outcome: "blast",
          blastTarget: "B",
          metrics: { voltage: "-11.3 V (REV!)", current: "4.2 A", power: "47 W", temp: "320 °C" },
          reason: "POLARITY BLAST! You placed the 470µF capacitor backwards — click FLIP +/- to fix polarity!",
        };
      }
      if (b?.part?.id === "wire0") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "0.7 V", current: "9.0 A", power: "12 W", temp: "375 °C" },
          reason: "DEAD SHORT! A jumper wire in Socket B shorted +12V straight to GND!",
        };
      }
      if (b?.part?.id === "c470u_25v" && !b?.flipped) {
        return {
          outcome: "win",
          metrics: { voltage: "11.3 V (Clean)", current: "210 mA", power: "0.14 W", temp: "29 °C" },
          reason: "CLEAN & PROTECTED! Forward 1N4007 + properly polarized 470µF 25V cap stabilized the rail.",
        };
      }
      return {
        outcome: "fail",
        metrics: { voltage: "11.3 V (Noisy)", current: "200 mA", power: "0.1 W", temp: "28 °C" },
        reason: "UNFILTERED RAIL! Place the 470µF 25V capacitor in Socket B.",
      };
    },
  },
  {
    id: "stage-4-relay-driver",
    stageNumber: 4,
    world: "World 2 · Caps & Diodes",
    title: "Relay Driver & Flyback Shield",
    difficulty: "Technician",
    supplyVoltage: 12,
    sourceLabel: "12V + Driver Gate",
    loadLabel: "12V Relay Coil",
    loadType: "relay",
    mission:
      "Complete the Relay Driver! Put a 1kΩ Gate/Base Resistor in Socket A AND a Reverse-Biased 1N4007 Flyback Diode across the coil in Socket B (cathode stripe to +12V!).",
    hint: "In Socket B, the flyback diode must be REVERSE-BIASED (flipped) so it blocks +12V normally and only conducts the -180V kickback!",
    slots: [
      { id: "A", label: "Socket A (Gate Limiter)", role: "inline" },
      { id: "B", label: "Socket B (Flyback Across Coil)", role: "shunt" },
    ],
    trayIds: ["r1k", "d1n4007", "r10", "wire0", "c10u_6v"],
    evaluate(placed) {
      const a = placed.A;
      const b = placed.B;
      if (b?.part?.id === "wire0") {
        return {
          outcome: "blast",
          blastTarget: "B",
          metrics: { voltage: "12.0 V", current: "10.0 A", power: "120 W", temp: "450 °C" },
          reason: "DEAD SHORT! A jumper in Socket B shorted the relay coil directly!",
        };
      }
      if (b?.part?.id === "d1n4007" && !b?.flipped) {
        return {
          outcome: "blast",
          blastTarget: "B",
          metrics: { voltage: "0.7 V", current: "8.2 A", power: "5.7 W", temp: "355 °C" },
          reason: "FLYBACK DIODE EXPLODED! It was forward-biased across +12V — click FLIP +/- to reverse-bias it!",
        };
      }
      if (a?.part?.id === "r10") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "12.0 V", current: "1.2 A", power: "14.4 W", temp: "400 °C" },
          reason: "GATE RESISTOR SMOKED! 10Ω drew too much gate/base drive current.",
        };
      }
      if (b?.part?.id !== "d1n4007") {
        return {
          outcome: "blast",
          blastTarget: "load",
          metrics: { voltage: "-185 V Spike!", current: "0.2 mA", power: "0.1 W", temp: "290 °C" },
          reason: "MOSFET FRIED BY -185V KICKBACK! You must place a reverse-biased 1N4007 in Socket B!",
        };
      }
      if (a?.part?.id === "r1k" && b?.part?.id === "d1n4007" && b?.flipped) {
        return {
          outcome: "win",
          metrics: { voltage: "12.7 V Clamp", current: "155 mA", power: "0.12 W", temp: "31 °C" },
          reason: "RELAY CLAMPED! 1kΩ drove the gate cleanly and the reverse-biased 1N4007 absorbed the inductive spike.",
        };
      }
      return {
        outcome: "fail",
        metrics: { voltage: "12.0 V", current: "12 mA", power: "0.05 W", temp: "26 °C" },
        reason: "CHECK SOCKET A! Use the 1kΩ resistor to drive the relay switch.",
      };
    },
  },
  {
    id: "stage-5-buck-power",
    stageNumber: 5,
    world: "World 3 · Inductors & Power",
    title: "5V / 1.5A Buck Converter Core",
    difficulty: "Pro",
    supplyVoltage: 5,
    sourceLabel: "Buck Switch (100kHz)",
    loadLabel: "5V / 1.5A SBC Load",
    loadType: "mcu",
    mission:
      "Build the 3-part Buck LC Output Stage! Socket A: high-current Choke Inductor. Socket B: 25V Output Filter Cap (+ up). Socket C: 5W Current-Sense Resistor.",
    hint: "Socket A = 47µH 3.0A Inductor (0.3A will saturate & blast!). Socket B = 470µF 25V Cap. Socket C = 2.2Ω 5W Resistor.",
    slots: [
      { id: "A", label: "Socket A (Choke L1)", role: "inline" },
      { id: "B", label: "Socket B (Filter C1)", role: "shunt" },
      { id: "C", label: "Socket C (Sense R1)", role: "inline" },
    ],
    trayIds: ["l47u_3a", "l100u_03a", "c470u_25v", "c10u_6v", "r2_5w", "r10"],
    evaluate(placed) {
      const a = placed.A;
      const b = placed.B;
      const c = placed.C;
      if (a?.part?.id === "l100u_03a") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: "5.0 V", current: "1.50 A (5× Isat!)", power: "4.4 W", temp: "340 °C" },
          reason: "INDUCTOR SATURATED & BLASTED! 1.5A melted the 0.3A ferrite core!",
        };
      }
      if (b?.part?.id === "c470u_25v" && b?.flipped) {
        return {
          outcome: "blast",
          blastTarget: "B",
          metrics: { voltage: "-5.0 V", current: "3.8 A", power: "19 W", temp: "295 °C" },
          reason: "OUTPUT CAP EXPLODED! Polarity was reversed on Socket B!",
        };
      }
      if (c?.part?.id === "r10") {
        return {
          outcome: "blast",
          blastTarget: "C",
          metrics: { voltage: "5.0 V", current: "1.50 A", power: "22.5 W!", temp: "460 °C" },
          reason: "SENSE RESISTOR VAPORIZED! 1.5A through 10Ω is 22.5W on a 0.25W resistor!",
        };
      }
      if (a?.part?.id === "l47u_3a" && b?.part?.id === "c470u_25v" && !b?.flipped && c?.part?.id === "r2_5w") {
        return {
          outcome: "win",
          metrics: { voltage: "5.00 V (12mVpp)", current: "1.50 A", power: "0.22 W", temp: "41 °C" },
          reason: "SILICON LEGEND! 94% efficiency Buck LC stage delivering rock-solid 5.00V at 1.5A!",
        };
      }
      if (b?.part?.id === "c10u_6v") {
        return {
          outcome: "fail",
          metrics: { voltage: "5.0 V (Noisy)", current: "1.5 A", power: "0.4 W", temp: "58 °C" },
          reason: "LOW HEADROOM! Use the 470µF 25V capacitor for clean buck ripple suppression.",
        };
      }
      return {
        outcome: "fail",
        metrics: { voltage: "0.0 V", current: "0 mA", power: "0 W", temp: "26 °C" },
        reason: "INCOMPLETE LC STAGE! Check Inductor (47µH 3A), Cap (470µF 25V), and Sense (2.2Ω 5W).",
      };
    },
  },
];

/**
 * Procedural Endless Mode Generator — creates unlimited new circuit survival rounds
 * with randomized supply voltages & target LED / Divider parameters.
 */
export function generateEndlessStage(roundNumber) {
  const mode = roundNumber % 2 === 1 ? "led-resistor" : "divider";
  if (mode === "led-resistor") {
    const voltages = [5, 9, 12];
    const vSupply = voltages[roundNumber % voltages.length];
    const targetId = vSupply === 5 ? "r220" : vSupply === 9 ? "r330" : "r1k";
    return {
      id: `endless-${roundNumber}`,
      stageNumber: roundNumber,
      world: "∞ Endless Arcade",
      title: `Endless Wave #${roundNumber}: ${vSupply}V LED`,
      difficulty: "Endless",
      supplyVoltage: vSupply,
      sourceLabel: `${vSupply}V Arcade Rail`,
      loadLabel: "Red LED (2V / 20mA)",
      loadType: "led",
      mission: `Endless Wave #${roundNumber}! Power the 2V Red LED safely from a ${vSupply}V rail using a single Resistor in Socket A.`,
      hint: `For ${vSupply}V: R ≈ (${vSupply} - 2) / 0.02 = ${Math.round((vSupply - 2) / 0.02)}Ω.`,
      slots: [
        { id: "A", label: "Socket A (Limiter)", role: "inline" },
      ],
      trayIds: ["r220", "r330", "r1k", "r10", "wire0"],
      evaluate(placed) {
        const a = placed.A?.part;
        if (a?.id === "wire0" || a?.id === "r10") {
          return {
            outcome: "blast",
            blastTarget: a?.id === "r10" ? "A" : "load",
            metrics: { voltage: `${vSupply}.0 V`, current: "900+ mA", power: "8.5 W", temp: "400 °C" },
            reason: `OVERLOAD BLAST! ${vSupply}V with ${a.name} destroyed the circuit!`,
          };
        }
        if (a?.id === targetId) {
          return {
            outcome: "win",
            metrics: { voltage: "2.0 V (LED)", current: "15–20 mA", power: "0.14 W", temp: "31 °C" },
            reason: `WAVE #${roundNumber} CLEARED! Exact resistor match for ${vSupply}V.`,
          };
        }
        if (a?.ohms && a.ohms < PARTS_CATALOG[targetId].ohms) {
          return {
            outcome: "blast",
            blastTarget: "load",
            metrics: { voltage: `${vSupply}.0 V`, current: "65 mA+", power: "0.7 W", temp: "240 °C" },
            reason: `LED OVERHEATED! ${a.name} is too small for ${vSupply}V — pick a higher resistance!`,
          };
        }
        return {
          outcome: "fail",
          metrics: { voltage: "2.0 V", current: "4 mA", power: "0.02 W", temp: "25 °C" },
          reason: `TOO DIM! Pick a smaller resistor closer to ${Math.round((vSupply - 2) / 0.02)}Ω.`,
        };
      },
    };
  }

  // Voltage divider wave (10V or 12V -> ~3.3V)
  const vSupply = roundNumber % 4 === 0 ? 12 : 10;
  return {
    id: `endless-${roundNumber}`,
    stageNumber: roundNumber,
    world: "∞ Endless Arcade",
    title: `Endless Wave #${roundNumber}: ${vSupply}V Divider`,
    difficulty: "Endless",
    supplyVoltage: vSupply,
    sourceLabel: `${vSupply}V Bus`,
    loadLabel: "3.3V Logic Pin",
    loadType: "mcu",
    mission: `Endless Wave #${roundNumber}! Build a safe divider from ${vSupply}V down to ≤3.6V for the 3.3V Logic Pin.`,
    hint: `Use R1 = 2kΩ in Socket A and R2 = 1kΩ (or 330Ω) in Socket B so Vout ≤ 3.6V.`,
    slots: [
      { id: "A", label: "Socket A (Top R1)", role: "inline" },
      { id: "B", label: "Socket B (Bottom R2)", role: "shunt" },
    ],
    trayIds: ["r2k", "r1k", "r330", "r10", "wire0"],
    evaluate(placed) {
      const a = placed.A?.part;
      const b = placed.B?.part;
      if (a?.id === "wire0" || b?.id === "wire0") {
        return {
          outcome: "blast",
          blastTarget: a?.id === "wire0" ? "load" : "A",
          metrics: { voltage: `${vSupply}.0 V`, current: "1.0 A", power: "10 W", temp: "390 °C" },
          reason: "SHORT CIRCUIT BLAST! Never use a jumper wire in a voltage divider!",
        };
      }
      if (a?.id === "r10" && b?.id === "r10") {
        return {
          outcome: "blast",
          blastTarget: "A",
          metrics: { voltage: `${vSupply / 2} V`, current: "600 mA", power: "3.6 W", temp: "340 °C" },
          reason: "DIVIDER OVERHEATED! 10Ω resistors drew way too much current.",
        };
      }
      const r1 = a?.ohms || 1000;
      const r2 = b?.ohms || 1000;
      const vout = +(vSupply * (r2 / (r1 + r2))).toFixed(2);
      if (vout > 3.6) {
        return {
          outcome: "blast",
          blastTarget: "load",
          metrics: { voltage: `${vout} V (>3.6V!)`, current: "110 mA", power: "1.1 W", temp: "290 °C" },
          reason: `LOGIC PIN FRIED! Output ${vout}V exceeded 3.6V max.`,
        };
      }
      if (vout >= 2.0 && vout <= 3.6) {
        return {
          outcome: "win",
          metrics: { voltage: `${vout} V (Safe)`, current: "3.3 mA", power: "0.03 W", temp: "27 °C" },
          reason: `WAVE #${roundNumber} CLEARED! Safe ${vout}V logic level achieved.`,
        };
      }
      return {
        outcome: "fail",
        metrics: { voltage: `${vout} V (Too Low)`, current: "1 mA", power: "0.01 W", temp: "25 °C" },
        reason: `OUTPUT TOO LOW (${vout}V). Aim between 2.0V and 3.6V!`,
      };
    },
  };
}
