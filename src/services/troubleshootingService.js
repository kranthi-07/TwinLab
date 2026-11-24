/**
 * TwinLab X - Circuit Troubleshooting & Diagnostic Challenges ("Mystery Lab")
 * Pre-built real-world hardware & firmware bug scenarios for interactive diagnosis.
 */

// Helper to trace connected terminals through wire nets
export function getConnectedTerminals(targetComponentId, targetTerminalId, wires) {
    const connected = [];
    const queue = [{ componentId: targetComponentId, terminalId: targetTerminalId }];
    const visited = new Set();

    while (queue.length > 0) {
        const curr = queue.shift();
        const key = `${curr.componentId}:${curr.terminalId}`;
        if (visited.has(key)) continue;
        visited.add(key);

        wires.forEach(w => {
            if (w.from?.componentId === curr.componentId && w.from?.terminalId === curr.terminalId) {
                connected.push(w.to);
                queue.push(w.to);
            } else if (w.to?.componentId === curr.componentId && w.to?.terminalId === curr.terminalId) {
                connected.push(w.from);
                queue.push(w.from);
            }
        });
    }

    return connected;
}

// Check if a terminal connects to a target rail or component, optionally traversing through passive series resistors
export function isTerminalConnectedToRail(componentId, terminalId, targetCriteria, wires, components = []) {
    const directNet = getConnectedTerminals(componentId, terminalId, wires);
    
    // Direct match check
    for (const t of directNet) {
        if (typeof targetCriteria === "function" && targetCriteria(t)) return true;
        if (targetCriteria.componentId && t.componentId === targetCriteria.componentId) {
            if (!targetCriteria.terminalId || t.terminalId === targetCriteria.terminalId) return true;
            if (targetCriteria.terminalContains && t.terminalId?.toLowerCase().includes(targetCriteria.terminalContains)) return true;
        }
        if (targetCriteria.terminalContains && t.terminalId?.toLowerCase().includes(targetCriteria.terminalContains)) return true;
    }

    // Trace through passive 2-terminal resistors
    for (const t of directNet) {
        const comp = components.find(c => c.id === t.componentId);
        if (comp && comp.type === "resistor") {
            const otherTerm = t.terminalId === "terminal_1" ? "terminal_2" : "terminal_1";
            const secondaryNet = getConnectedTerminals(comp.id, otherTerm, wires);
            for (const s of secondaryNet) {
                if (typeof targetCriteria === "function" && targetCriteria(s)) return true;
                if (targetCriteria.componentId && s.componentId === targetCriteria.componentId) {
                    if (!targetCriteria.terminalId || s.terminalId === targetCriteria.terminalId) return true;
                    if (targetCriteria.terminalContains && s.terminalId?.toLowerCase().includes(targetCriteria.terminalContains)) return true;
                }
                if (targetCriteria.terminalContains && s.terminalId?.toLowerCase().includes(targetCriteria.terminalContains)) return true;
            }
        }
    }

    return false;
}

export const TROUBLESHOOTING_CHALLENGES = [
    // -------------------------------------------------------------
    // CHALLENGE 1: UNLIT LED (POLARITY ERROR)
    // -------------------------------------------------------------
    {
        id: "bug_dark_knight_led",
        title: "The Dark Knight: Unlit LED",
        difficulty: "Beginner",
        category: "Semiconductors & Polarity",
        badge: "Polarity Detective",
        badgeIcon: "ri-flashlight-line",
        points: 100,
        symptom: "The microcontroller sketch is driving Pin 13 HIGH, but the LED on the breadboard refuses to emit any light.",
        description: "Diagnose why the indicator LED fails to illuminate. Use your virtual Multimeter or Logic Probe to inspect voltages across the circuit rails.",
        hints: [
            "Hint 1: Diodes and LEDs are polarized semiconductors that only permit current flow from Anode (+) to Cathode (-).",
            "Hint 2: Use the Logic Probe on Pin 13. Is the MCU pin outputting 5V? If yes, probe both legs of the LED.",
            "Hint 3: Notice which leg of the LED connects to GND vs the resistor. The flat notch / shorter lead is the Cathode!"
        ],
        circuitSetup: {
            name: "Lab Challenge: Unlit LED",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "res_1", type: "resistor", name: "220Ω Resistor", x: 420, y: 180, resistance: "220" },
                { id: "led_1", type: "led", name: "Red LED", x: 540, y: 180, color: "red", isReversed: true }
            ],
            wires: [
                // Pin 13 connects to resistor terminal 1
                { id: "w_1", color: "#3b82f6", from: { componentId: "uno_1", terminalId: "pin_13" }, to: { componentId: "res_1", terminalId: "terminal_1" } },
                // Resistor terminal 2 connects to LED CATHODE (BUG: Anode should be here!)
                { id: "w_2", color: "#ef4444", from: { componentId: "res_1", terminalId: "terminal_2" }, to: { componentId: "led_1", terminalId: "cathode" } },
                // LED ANODE connects to GND (BUG!)
                { id: "w_3", color: "#1e293b", from: { componentId: "led_1", terminalId: "anode" }, to: { componentId: "uno_1", terminalId: "pin_gnd_1" } }
            ],
            sketch: `// The Dark Knight - Troubleshooting Challenge
// Objective: Make the Red LED illuminate continuously!

void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("MCU Initialized. Pin 13 set to HIGH.");
}

void loop() {
  digitalWrite(13, HIGH);
  delay(100);
}`
        },
        validator: (components, wires, _code, _pinStates) => {
            const led = components.find(c => c.type === "led");
            if (!led) return { solved: false, message: "LED is missing from the canvas!" };

            const anodeHasPositive = isTerminalConnectedToRail(led.id, "anode", t => 
                (t.componentId?.startsWith("uno") || t.componentId?.startsWith("arduino")) && 
                (t.terminalId === "pin_13" || t.terminalId === "pin_5v"),
                wires, components
            );

            const cathodeHasGnd = isTerminalConnectedToRail(led.id, "cathode", t => 
                (t.componentId?.startsWith("uno") || t.componentId?.startsWith("arduino")) && 
                t.terminalId?.toLowerCase().includes("gnd"),
                wires, components
            );

            const anodeHasGnd = isTerminalConnectedToRail(led.id, "anode", t => 
                t.terminalId?.toLowerCase().includes("gnd"),
                wires, components
            );

            if (anodeHasPositive && cathodeHasGnd) {
                return { solved: true, message: "Brilliant! You corrected the LED polarity and restored forward bias!" };
            }
            if (anodeHasGnd) {
                return { solved: false, message: "Diagnosis: LED Anode (+) is currently wired to GND. The diode is reverse-biased! Swap the leads so Anode receives Pin 13 (+5V)." };
            }
            return { solved: false, message: "The circuit loop is incomplete. Ensure Pin 13 drives the Anode (via resistor) and Cathode connects to GND." };
        }
    },

    // -------------------------------------------------------------
    // CHALLENGE 2: FLOATING BUTTON INPUT
    // -------------------------------------------------------------
    {
        id: "bug_floating_button",
        title: "Ghost in the Machine: Floating Button Input",
        difficulty: "Intermediate",
        category: "Digital Logic & Noise",
        badge: "Noise Eliminator",
        badgeIcon: "ri-pulse-line",
        points: 150,
        symptom: "The Serial Monitor shows random, frantic button triggers even when nobody is pressing the pushbutton!",
        description: "The digital input pin is picking up ambient electrical noise because it is floating. Fix the floating pin by adding a pull-down resistor or configuring internal pull-up.",
        hints: [
            "Hint 1: A CMOS micro-controller input pin has gigohms of impedance. When disconnected, it drifts randomly between HIGH and LOW.",
            "Hint 2: You can either wire an external 10kΩ resistor from the button pin to GND (Pull-Down), or change pinMode(2, INPUT_PULLUP) in the code.",
            "Hint 3: If using INPUT_PULLUP, remember that pressing the button will pull the pin LOW to GND!"
        ],
        circuitSetup: {
            name: "Lab Challenge: Floating Pin",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "btn_1", type: "pushbutton", name: "Momentary Pushbutton", x: 440, y: 200 }
            ],
            wires: [
                // 5V to button terminal 1
                { id: "w_1", color: "#ef4444", from: { componentId: "uno_1", terminalId: "pin_5v" }, to: { componentId: "btn_1", terminalId: "terminal_1a" } },
                // Button terminal 2 to Pin 2 (NO PULLDOWN RESISTOR - FLOATING!)
                { id: "w_2", color: "#10b981", from: { componentId: "btn_1", terminalId: "terminal_2a" }, to: { componentId: "uno_1", terminalId: "pin_2" } }
            ],
            sketch: `// Ghost in the Machine - Floating Input
// Objective: Stabilize the button so it only triggers when actively pressed.

void setup() {
  pinMode(2, INPUT); // BUG: Floating pin! Needs pullup or pulldown
  Serial.begin(9600);
}

void loop() {
  int reading = digitalRead(2);
  if (reading == HIGH) {
    Serial.println("GHOST TRIGGER! Button reading is HIGH!");
  }
  delay(150);
}`
        },
        validator: (components, wires, code, _pinStates) => {
            // Solution A: User edited code to use INPUT_PULLUP
            const hasPullupCode = /pinMode\s*\(\s*(2|[a-zA-Z_]\w*)\s*,\s*INPUT_PULLUP\s*\)/i.test(code);
            
            // Solution B: User added a pull-down resistor to GND
            const res = components.find(c => c.type === "resistor");
            let hasHardwarePulldown = false;
            if (res) {
                const resNet1 = getConnectedTerminals(res.id, "terminal_1", wires);
                const resNet2 = getConnectedTerminals(res.id, "terminal_2", wires);
                const toPin2 = resNet1.some(t => (t.componentId?.startsWith("uno") && t.terminalId === "pin_2") || (t.componentId?.startsWith("btn") && t.terminalId?.includes("2"))) ||
                               resNet2.some(t => (t.componentId?.startsWith("uno") && t.terminalId === "pin_2") || (t.componentId?.startsWith("btn") && t.terminalId?.includes("2")));
                const toGnd = resNet1.some(t => t.terminalId?.toLowerCase().includes("gnd")) ||
                              resNet2.some(t => t.terminalId?.toLowerCase().includes("gnd"));
                hasHardwarePulldown = toPin2 && toGnd;
            }

            if (hasPullupCode || hasHardwarePulldown) {
                return { solved: true, message: "Superb! You banished the floating pin using a solid reference potential!" };
            }
            return { solved: false, message: "Diagnosis: Pin 2 is still floating! Apply INPUT_PULLUP in firmware or wire a pull-down resistor to GND." };
        }
    },

    // -------------------------------------------------------------
    // CHALLENGE 3: INVERTED MOTOR POLARITY
    // -------------------------------------------------------------
    {
        id: "bug_reverse_motor",
        title: "The Reverse Drive: TT Motor Inverted",
        difficulty: "Intermediate",
        category: "Actuators & Motors",
        badge: "Motor Maestro",
        badgeIcon: "ri-settings-5-line",
        points: 150,
        symptom: "When commanded to drive Forward (clockwise), the TT Geared Motor spins in Reverse (counter-clockwise)!",
        description: "The DC geared motor wires are inverted. Re-wire the motor terminals so Terminal 1 connects to Pin 5 (+5V) and Terminal 2 connects to GND.",
        hints: [
            "Hint 1: DC permanent magnet motors reverse rotation whenever the DC polarity across terminal 1 and 2 is swapped.",
            "Hint 2: Check which terminal is receiving HIGH vs LOW voltage.",
            "Hint 3: Swapping the two motor wires will invert rotation direction."
        ],
        circuitSetup: {
            name: "Lab Challenge: Inverted Motor",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "motor_1", type: "dc-motor", name: "TT Geared DC Motor", x: 460, y: 180, speed: 0 }
            ],
            wires: [
                // Pin 5 (FWD) connected to terminal 2 instead of terminal 1
                { id: "w_1", color: "#f59e0b", from: { componentId: "uno_1", terminalId: "pin_5" }, to: { componentId: "motor_1", terminalId: "terminal_2" } },
                // GND connected to terminal 1 instead of terminal 2
                { id: "w_2", color: "#1e293b", from: { componentId: "uno_1", terminalId: "pin_gnd_1" }, to: { componentId: "motor_1", terminalId: "terminal_1" } }
            ],
            sketch: `// The Reverse Drive - Motor Direction
// Objective: Rotate motor clockwise (Forward) when Pin 5 is energized!

void setup() {
  pinMode(5, OUTPUT);
  Serial.begin(9600);
  Serial.println("Commanding Forward Drive on Pin 5...");
}

void loop() {
  digitalWrite(5, HIGH);
  delay(100);
}`
        },
        validator: (components, wires, _code, _pinStates) => {
            const motor = components.find(c => c.type === "dc-motor" || c.type === "motor-geared" || c.type?.includes("motor"));
            if (!motor) return { solved: false, message: "DC Motor is missing from canvas!" };

            const t1Net = getConnectedTerminals(motor.id, "terminal_1", wires);
            const t2Net = getConnectedTerminals(motor.id, "terminal_2", wires);

            const t1HasPos = t1Net.some(t => (t.componentId?.startsWith("uno") || t.componentId?.startsWith("arduino")) && (t.terminalId === "pin_5" || t.terminalId === "pin_5v"));
            const t2HasGnd = t2Net.some(t => t.terminalId?.toLowerCase().includes("gnd"));

            if (t1HasPos && t2HasGnd) {
                return { solved: true, message: "Outstanding! The TT Geared Motor is now rotating in the correct forward direction!" };
            }
            return { solved: false, message: "Diagnosis: Motor polarity is still reversed or unpowered. Wire Terminal 1 to Pin 5 (+5V) and Terminal 2 to GND." };
        }
    },

    // -------------------------------------------------------------
    // CHALLENGE 4: SWAPPED SONAR TRIG/ECHO PINS
    // -------------------------------------------------------------
    {
        id: "bug_swapped_sonar",
        title: "Silent Echo: Swapped Sonar Pins",
        difficulty: "Advanced",
        category: "Sensors & Timing",
        badge: "Acoustic Ace",
        badgeIcon: "ri-radar-line",
        points: 200,
        symptom: "The HC-SR04 ultrasonic sensor reads 0 cm continuously, failing to measure obstacles.",
        description: "The TRIG and ECHO lines have been crossed! Pin 9 in code is triggering echo, while Trig is never pulsed.",
        hints: [
            "Hint 1: The TRIG pin receives a short 10µs pulse to emit 40kHz ultrasound bursts.",
            "Hint 2: The ECHO pin pulses HIGH for the duration of the return bounce time.",
            "Hint 3: Ensure the MCU output pin matches the sensor's TRIG terminal."
        ],
        circuitSetup: {
            name: "Lab Challenge: Crossed Sonar Wires",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "sonar_1", type: "sensor-ultrasonic", name: "HC-SR04 Ultrasonic", x: 450, y: 180, distanceCm: 42 }
            ],
            wires: [
                { id: "w_vcc", color: "#ef4444", from: { componentId: "uno_1", terminalId: "pin_5v" }, to: { componentId: "sonar_1", terminalId: "vcc" } },
                { id: "w_gnd", color: "#1e293b", from: { componentId: "uno_1", terminalId: "pin_gnd_1" }, to: { componentId: "sonar_1", terminalId: "gnd" } },
                // BUG: Pin 9 (TRIG in code) is connected to ECHO!
                { id: "w_cross1", color: "#8b5cf6", from: { componentId: "uno_1", terminalId: "pin_9" }, to: { componentId: "sonar_1", terminalId: "echo" } },
                // BUG: Pin 10 (ECHO in code) is connected to TRIG!
                { id: "w_cross2", color: "#3b82f6", from: { componentId: "uno_1", terminalId: "pin_10" }, to: { componentId: "sonar_1", terminalId: "trig" } }
            ],
            sketch: `// Silent Echo - Ultrasonic Distance Challenge
// Objective: Correct the TRIG/ECHO wiring or pin definitions so distance is measured!

const int trigPin = 9;
const int echoPin = 10;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  long duration = pulseIn(echoPin, HIGH);
  long distanceCm = duration * 0.034 / 2;

  Serial.print("Distance: ");
  Serial.print(distanceCm);
  Serial.println(" cm");
  delay(500);
}`
        },
        validator: (components, wires, code, _pinStates) => {
            const sonar = components.find(c => c.type === "sensor-ultrasonic" || c.type?.includes("ultrasonic"));
            if (!sonar) return { solved: false, message: "Ultrasonic HC-SR04 sensor is missing!" };

            const trigNet = getConnectedTerminals(sonar.id, "trig", wires);
            const echoNet = getConnectedTerminals(sonar.id, "echo", wires);

            // Hardware fix:
            const wireFixed = trigNet.some(t => t.terminalId === "pin_9") &&
                              echoNet.some(t => t.terminalId === "pin_10");

            // Firmware fix:
            const codeFixed = (/trigPin\s*=\s*10/i.test(code) && /echoPin\s*=\s*9/i.test(code)) ||
                              (/pinMode\s*\(\s*10\s*,\s*OUTPUT\s*\)/i.test(code) && /pinMode\s*\(\s*9\s*,\s*INPUT\s*\)/i.test(code));

            if (wireFixed || codeFixed) {
                return { solved: true, message: "Perfection! Ultrasonic pings and echoes are now in perfect acoustic harmony!" };
            }
            return { solved: false, message: "Diagnosis: Trig and Echo pins are still crossed. Swap wires or update trigPin/echoPin assignments in code." };
        }
    },

    // -------------------------------------------------------------
    // CHALLENGE 5: OVERCURRENT RESISTOR HAZARD
    // -------------------------------------------------------------
    {
        id: "bug_overcurrent_resistor",
        title: "Danger Zone: Overcurrent Resistor",
        difficulty: "Beginner",
        category: "Safety & Ohm's Law",
        badge: "Safety Inspector",
        badgeIcon: "ri-shield-check-line",
        points: 100,
        symptom: "The LED is drawing an alarming 320mA from 5V, risking thermal destruction of the semiconductor!",
        description: "Someone put a 10Ω resistor instead of a 220Ω-470Ω current limiter. Adjust the resistor value to keep current under 25mA.",
        hints: [
            "Hint 1: Ohm's Law states I = V / R. With 10Ω and 3.2V drop, I = 320mA (16x the max safe rating)!",
            "Hint 2: Click the resistor and increase its resistance to a safe value between 220Ω and 1kΩ."
        ],
        circuitSetup: {
            name: "Lab Challenge: Overcurrent Hazard",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "res_1", type: "resistor", name: "Resistor", x: 420, y: 180, resistance: "10" }, // BUG: 10Ω!
                { id: "led_1", type: "led", name: "Green LED", x: 540, y: 180, color: "green" }
            ],
            wires: [
                { id: "w_1", color: "#10b981", from: { componentId: "uno_1", terminalId: "pin_13" }, to: { componentId: "res_1", terminalId: "terminal_1" } },
                { id: "w_2", color: "#10b981", from: { componentId: "res_1", terminalId: "terminal_2" }, to: { componentId: "led_1", terminalId: "anode" } },
                { id: "w_3", color: "#1e293b", from: { componentId: "led_1", terminalId: "cathode" }, to: { componentId: "uno_1", terminalId: "pin_gnd_1" } }
            ],
            sketch: `void setup() {
  pinMode(13, OUTPUT);
}
void loop() {
  digitalWrite(13, HIGH);
  delay(100);
}`
        },
        validator: (components) => {
            const res = components.find(c => c.type === "resistor");
            if (!res) return { solved: false, message: "Current-limiting resistor is missing!" };

            let val = String(res.resistance || "").trim().toLowerCase();
            let ohms = parseFloat(val);
            if (val.includes("k")) ohms *= 1000;
            if (val.includes("m")) ohms *= 1000000;

            if (ohms >= 150 && ohms <= 4700) {
                return { solved: true, message: `Safe & sound! You properly restricted diode current using Ohm's Law (${ohms}Ω)!` };
            }
            if (ohms < 150) {
                return { solved: false, message: `Diagnosis: Resistance (${ohms}Ω) is dangerously low! Current will burn out the LED. Increase to 220Ω-1kΩ.` };
            }
            return { solved: false, message: `Diagnosis: Resistance (${ohms}Ω) is too high; insufficient current to illuminate the LED.` };
        }
    },

    // -------------------------------------------------------------
    // CHALLENGE 6: UNPOWERED TMP36 SENSOR
    // -------------------------------------------------------------
    {
        id: "bug_tmp36_unpowered",
        title: "The Cold Sensor: Disconnected TMP36 VCC",
        difficulty: "Intermediate",
        category: "Analog Sensors & ADC",
        badge: "Thermal Tracker",
        badgeIcon: "ri-temp-hot-line",
        points: 150,
        symptom: "The Serial Monitor reports -50.0°C continuously, failing to detect room temperature variations!",
        description: "The TMP36 temperature sensor's power rail was left unconnected. Wire +5V or +3.3V from the Arduino to the VCC terminal of the sensor.",
        hints: [
            "Hint 1: Active semiconductor sensors require supply power (2.7V to 5.5V) to power their internal bandgap references.",
            "Hint 2: Inspect the TMP36 terminals: VCC (pin 1), VOUT (pin 2), and GND (pin 3).",
            "Hint 3: Wire a jumper from the Arduino 5V pin directly to the TMP36 VCC pin."
        ],
        circuitSetup: {
            name: "Lab Challenge: Unpowered Sensor",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "temp_1", type: "sensor-temp", name: "TMP36 Temperature Sensor", x: 460, y: 180, temperature: 25 }
            ],
            wires: [
                // A0 to Vout
                { id: "w_vout", color: "#f59e0b", from: { componentId: "uno_1", terminalId: "pin_a0" }, to: { componentId: "temp_1", terminalId: "vout" } },
                // GND to GND
                { id: "w_gnd", color: "#1e293b", from: { componentId: "uno_1", terminalId: "pin_gnd_1" }, to: { componentId: "temp_1", terminalId: "gnd" } }
                // BUG: VCC IS DISCONNECTED!
            ],
            sketch: `// TMP36 Temperature Challenge
// Objective: Restore supply power to the sensor so A0 samples accurate temperature.

void setup() {
  Serial.begin(9600);
}

void loop() {
  int sensorVal = analogRead(A0);
  float voltage = (sensorVal / 1024.0) * 5.0;
  float temperatureC = (voltage - 0.5) * 100.0;
  
  Serial.print("Temp: ");
  Serial.print(temperatureC);
  Serial.println(" C");
  delay(500);
}`
        },
        validator: (components, wires) => {
            const sensor = components.find(c => c.type === "sensor-temp" || c.type === "sensor-tmp36" || c.type?.includes("temp"));
            if (!sensor) return { solved: false, message: "TMP36 sensor is missing!" };

            const vccNet = getConnectedTerminals(sensor.id, "vcc", wires);
            const hasPower = vccNet.some(t => 
                (t.componentId?.startsWith("uno") || t.componentId?.startsWith("arduino")) && 
                (t.terminalId === "pin_5v" || t.terminalId === "pin_3v3")
            );

            if (hasPower) {
                return { solved: true, message: "Splendid! Supply power is restored to the bandgap sensor. Readings are calibrated!" };
            }
            return { solved: false, message: "Diagnosis: TMP36 VCC pin has 0V. Wire +5V from the Arduino power header to the sensor VCC terminal." };
        }
    },

    // -------------------------------------------------------------
    // CHALLENGE 7: ACTIVE-LOW INVERSION BUG
    // -------------------------------------------------------------
    {
        id: "bug_active_low_buzzer",
        title: "The Screaming Siren: Active-Low Inversion",
        difficulty: "Intermediate",
        category: "Firmware & Logic Inversion",
        badge: "Acoustic Logic Master",
        badgeIcon: "ri-volume-up-line",
        points: 150,
        symptom: "The Piezo Buzzer sounds an unbearable alarm constantly and only silences when the emergency button is pressed down!",
        description: "Logic inversion bug in firmware! The input button uses INPUT_PULLUP (Active-LOW: unpressed = HIGH, pressed = LOW). Invert the sketch condition to sound only when pressed.",
        hints: [
            "Hint 1: INPUT_PULLUP keeps the pin at 5V (HIGH) by default.",
            "Hint 2: When the momentary button is pressed, it shorts the pin to GND, driving the reading to LOW.",
            "Hint 3: Change 'if (reading == HIGH)' to 'if (reading == LOW)' in loop()."
        ],
        circuitSetup: {
            name: "Lab Challenge: Active-Low Inversion",
            components: [
                { id: "uno_1", type: "arduino-uno", name: "Arduino Uno R3", x: 120, y: 140, isLocked: true },
                { id: "btn_1", type: "pushbutton", name: "Pushbutton", x: 440, y: 160 },
                { id: "buzz_1", type: "buzzer", name: "Piezo Buzzer", x: 440, y: 260 }
            ],
            wires: [
                // Button to Pin 2 and GND
                { id: "w_1", color: "#10b981", from: { componentId: "uno_1", terminalId: "pin_2" }, to: { componentId: "btn_1", terminalId: "terminal_1a" } },
                { id: "w_2", color: "#1e293b", from: { componentId: "btn_1", terminalId: "terminal_2a" }, to: { componentId: "uno_1", terminalId: "pin_gnd_1" } },
                // Buzzer to Pin 8 and GND
                { id: "w_3", color: "#ef4444", from: { componentId: "uno_1", terminalId: "pin_8" }, to: { componentId: "buzz_1", terminalId: "positive" } },
                { id: "w_4", color: "#1e293b", from: { componentId: "buzz_1", terminalId: "negative" }, to: { componentId: "uno_1", terminalId: "pin_gnd_2" } }
            ],
            sketch: `// Emergency Alarm System - Logic Inversion Bug
// Objective: Silence buzzer during standby, sound alarm ONLY when button is pressed!

const int buttonPin = 2;
const int buzzerPin = 8;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(buzzerPin, OUTPUT);
}

void loop() {
  int reading = digitalRead(buttonPin);
  
  // BUG: With INPUT_PULLUP, unpressed is HIGH! So this sounds buzzer when NOT pressed!
  if (reading == HIGH) {
    tone(buzzerPin, 1000); // Screaming siren!
  } else {
    noTone(buzzerPin);
  }
}`
        },
        validator: (components, wires, code) => {
            // Check if code was inverted to reading == LOW or !reading
            const hasCorrectLogic = /reading\s*==\s*LOW/i.test(code) || 
                                   /!\s*reading/i.test(code) || 
                                   /digitalRead\s*\([^)]+\)\s*==\s*LOW/i.test(code);

            if (hasCorrectLogic) {
                return { solved: true, message: "Fantastic! You mastered active-low input logic. The siren now only fires on active press!" };
            }
            return { solved: false, message: "Diagnosis: Firmware is still testing 'reading == HIGH'. With INPUT_PULLUP, test for 'reading == LOW'." };
        }
    }
];

const STORAGE_KEY = "twinlab_solved_challenges_v1";

export function getSolvedChallenges() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (_) {
        return [];
    }
}

export function saveSolvedChallenge(challengeId) {
    try {
        const solved = getSolvedChallenges();
        if (!solved.includes(challengeId)) {
            solved.push(challengeId);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(solved));
        }
        return solved;
    } catch (_) {
        return [];
    }
}
