// Embedded MCU Firmware Execution Engine & C++ Transpiler
// Supports Arduino Uno R3 (ATmega328P) & ESP32 DevKit V1 (ESP-WROOM-32)
import { soundManager } from "../utils/audioManager.js";
import { virtualIotEngine } from "./virtualIotEngine.js";
import { virtualBluetoothEngine } from "./virtualBluetoothEngine.js";
import { protocolBus } from "./protocolBus.js";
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
import { solveCircuit } from "./circuitSolver.js";
import { getComponentTerminalPoints } from "../utils/componentGeometry.js";

function getI2cPinSuffixes(boardType, customSda, customScl) {
    if (customSda != null && customScl != null) {
        return {
            sda: [String(customSda), `D${customSda}`, `GP${customSda}`, `GPIO${customSda}`],
            scl: [String(customScl), `D${customScl}`, `GP${customScl}`, `GPIO${customScl}`]
        };
    }
    const t = String(boardType || "").toLowerCase();
    if (t.includes("mega")) return { sda: ["20", "SDA"], scl: ["21", "SCL"] };
    if (t.includes("esp32")) return { sda: ["21", "D21", "GPIO21", "8", "SDA"], scl: ["22", "D22", "GPIO22", "9", "SCL"] };
    if (t.includes("esp8266")) return { sda: ["D2", "4", "SDA"], scl: ["D1", "5", "SCL"] };
    if (t.includes("pico")) return { sda: ["GP4", "4", "SDA"], scl: ["GP5", "5", "SCL"] };
    if (t.includes("stm32")) return { sda: ["PB7", "D14", "SDA"], scl: ["PB6", "D15", "SCL"] };
    return { sda: ["A4", "18", "SDA"], scl: ["A5", "19", "SCL"] };
}

function buildWireUnionFind(wires, components) {
    const nodes = [];
    const parent = [];
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const union = (a, b) => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parent[ra] = rb;
    };
    const getNode = (x, y) => {
        for (let i = 0; i < nodes.length; i++) {
            if (Math.hypot(nodes[i].x - x, nodes[i].y - y) <= 10) return i;
        }
        const idx = nodes.length;
        nodes.push({ x, y });
        parent.push(idx);
        return idx;
    };

    (wires || []).forEach((w) => {
        const pts = w?.points || [];
        if (pts.length < 2) return;
        const a = getNode(pts[0].x, pts[0].y);
        const b = getNode(pts[pts.length - 1].x, pts[pts.length - 1].y);
        union(a, b);
    });

    // Include breadboard 5-hole vertical strips if any nodes land on them
    (components || []).forEach((bb) => {
        if (!bb.type?.startsWith("breadboard")) return;
        const bbPts = getComponentTerminalPoints(bb);
        const strips = new Map();
        bbPts.forEach((p) => {
            const termName = p.term || p.pin || "";
            const key = termName.startsWith("rail_") ? termName : termName.replace(/_r\d+$/, "");
            if (!key) return;
            if (!strips.has(key)) strips.set(key, []);
            strips.get(key).push(p);
        });
        strips.forEach((group) => {
            let first = -1;
            for (const p of group) {
                const existing = nodes.findIndex((n) => Math.hypot(n.x - p.x, n.y - p.y) <= 6);
                if (existing >= 0) {
                    if (first < 0) first = existing;
                    else union(first, existing);
                }
            }
        });
    });

    return { nodes, find };
}

function verifyI2cBus(boardId, boardType, targetComp, components, wires, customWirePins) {
    const boardComp = (components || []).find((c) => c.id === boardId);
    if (!boardComp || !targetComp) return { ok: true };

    const isOled = targetComp.type?.startsWith("oled");
    const isMpu = targetComp.type === "sensor-mpu6050";
    const targetPts = getComponentTerminalPoints(targetComp);
    const sdaPt = targetPts.find((p) => (p.term || p.pin) === (isOled ? "oled_sda" : isMpu ? "sda" : "lcd_3"));
    const sclPt = targetPts.find((p) => (p.term || p.pin) === (isOled ? "oled_scl" : isMpu ? "scl" : "lcd_4"));
    if (!sdaPt || !sclPt) return { ok: true };

    const { nodes, find } = buildWireUnionFind(wires, components);
    const findPtNet = (pt) => {
        let bestIdx = -1;
        let bestDist = 14;
        for (let i = 0; i < nodes.length; i++) {
            const d = Math.hypot(nodes[i].x - pt.x, nodes[i].y - pt.y);
            if (d <= bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        return bestIdx >= 0 ? find(bestIdx) : -1;
    };

    const targetSdaNet = findPtNet(sdaPt);
    const targetSclNet = findPtNet(sclPt);
    if (targetSdaNet < 0 || targetSclNet < 0) {
        return { ok: false, reason: `${targetComp.name || "Display"} SDA/SCL pins are not wired to the MCU.` };
    }

    const { sda: sdaSuffixes, scl: sclSuffixes } = getI2cPinSuffixes(boardType, customWirePins?.sda, customWirePins?.scl);
    const boardPts = getComponentTerminalPoints(boardComp);
    const matchesSuffix = (pinName, suffixes) => {
        if (!pinName) return false;
        const clean = pinName.replace(/^[a-z0-9]+_/, "").toUpperCase();
        return suffixes.some((s) => clean === s.toUpperCase());
    };

    const mcuSdaNets = new Set(boardPts.filter((p) => matchesSuffix(p.term || p.pin, sdaSuffixes)).map(findPtNet).filter((n) => n >= 0));
    const mcuSclNets = new Set(boardPts.filter((p) => matchesSuffix(p.term || p.pin, sclSuffixes)).map(findPtNet).filter((n) => n >= 0));

    if (mcuSdaNets.has(targetSclNet) && mcuSclNets.has(targetSdaNet)) {
        return { ok: false, reason: `I2C NACK on ${targetComp.name || "Display"}: SDA and SCL wires are swapped!` };
    }
    if (!mcuSdaNets.has(targetSdaNet) || !mcuSclNets.has(targetSclNet)) {
        return { ok: false, reason: `I2C NACK on ${targetComp.name || "Display"}: wire SDA to ${sdaSuffixes[0]} and SCL to ${sclSuffixes[0]}.` };
    }
    return { ok: true };
}

function isServoWiredToPin(boardId, servoComp, pin, components, wires) {
    if (!pin || !servoComp || !wires || wires.length === 0) return false;
    const boardComp = (components || []).find((c) => c.id === boardId);
    if (!boardComp) return false;

    const srvPts = getComponentTerminalPoints(servoComp);
    const sigPt = srvPts.find((p) => (p.term || p.pin) === "srvSig");
    const v5Pt = srvPts.find((p) => (p.term || p.pin) === "srv5V");
    const gndPt = srvPts.find((p) => (p.term || p.pin) === "srvGnd");
    if (!sigPt || !v5Pt || !gndPt) return false;

    const { nodes, find } = buildWireUnionFind(wires, components);
    const findPtNet = (pt) => {
        let bestIdx = -1;
        let bestDist = 14;
        for (let i = 0; i < nodes.length; i++) {
            const d = Math.hypot(nodes[i].x - pt.x, nodes[i].y - pt.y);
            if (d <= bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        return bestIdx >= 0 ? find(bestIdx) : -1;
    };

    const sigNet = findPtNet(sigPt);
    const v5Net = findPtNet(v5Pt);
    const gndNet = findPtNet(gndPt);
    if (sigNet < 0 || v5Net < 0 || gndNet < 0 || v5Net === gndNet) return false;

    const rawPin = String(pin).trim().toUpperCase();
    const cleanPin = rawPin.replace(/^(D|GP|GPIO)/, "");
    const boardPts = getComponentTerminalPoints(boardComp);
    return boardPts.some((p) => {
        const name = (p.term || p.pin || "").replace(/^[a-z0-9]+_/i, "").toUpperCase();
        const stripped = name.replace(/^(D|GP|GPIO)/, "");
        if (name !== rawPin && stripped !== cleanPin) return false;
        return findPtNet(p) === sigNet;
    });
}

function verifyBluetoothUartWiring(boardId, btComp, rxPin, txPin, components, wires) {
    const boardComp = (components || []).find((c) => c.id === boardId);
    if (!boardComp || !btComp) return { ok: true };
    const btPts = getComponentTerminalPoints(btComp);
    const rxdPt = btPts.find((p) => (p.term || p.pin) === "rxd");
    const txdPt = btPts.find((p) => (p.term || p.pin) === "txd");
    if (!rxdPt || !txdPt) return { ok: true };

    const { nodes, find } = buildWireUnionFind(wires, components);
    const findPtNet = (pt) => {
        let bestIdx = -1;
        let bestDist = 14;
        for (let i = 0; i < nodes.length; i++) {
            const d = Math.hypot(nodes[i].x - pt.x, nodes[i].y - pt.y);
            if (d <= bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        return bestIdx >= 0 ? find(bestIdx) : -1;
    };

    const btRxdNet = findPtNet(rxdPt);
    const btTxdNet = findPtNet(txdPt);
    if (btRxdNet < 0 || btTxdNet < 0) {
        return { ok: false, reason: "HC-05 RXD/TXD pins are not wired to the MCU." };
    }

    const boardPts = getComponentTerminalPoints(boardComp);
    const matchPin = (pinName, target) => {
        if (!pinName) return false;
        const clean = pinName.replace(/^[a-z0-9]+_/, "").toUpperCase();
        const t = String(target).toUpperCase();
        return clean === t || clean === `D${t}` || clean === `GP${t}` || clean === `GPIO${t}`;
    };

    const mcuRxNets = new Set(boardPts.filter((p) => matchPin(p.term || p.pin, rxPin)).map(findPtNet).filter((n) => n >= 0));
    const mcuTxNets = new Set(boardPts.filter((p) => matchPin(p.term || p.pin, txPin)).map(findPtNet).filter((n) => n >= 0));

    // Correct UART crossover: MCU TX -> HC-05 RXD, MCU RX -> HC-05 TXD
    if (mcuTxNets.has(btTxdNet) && mcuRxNets.has(btRxdNet)) {
        return { ok: false, reason: "HC-05 TXD/RXD are connected straight instead of crossed (connect MCU TX → HC-05 RXD, MCU RX → HC-05 TXD)." };
    }
    if (!mcuTxNets.has(btRxdNet) || !mcuRxNets.has(btTxdNet)) {
        return { ok: false, reason: `HC-05 UART mismatch: wire MCU pin ${txPin} → RXD and pin ${rxPin} → TXD.` };
    }
    return { ok: true };
}

export const DEFAULT_SKETCHES = {
    blank: `// Clean Empty Arduino Sketch\nvoid setup() {\n  // put your setup code here, to run once:\n\n}\n\nvoid loop() {\n  // put your main code here, to run repeatedly:\n\n}`,

    button_led: `// TwinLab X Pushbutton + LED Sketch
// Pushbutton -> Pin 19 (ESP32) or Pin 2 (Arduino) to GND
// LED -> Pin 18 (ESP32) or Pin 13 (Arduino) through 220Ω resistor

#if defined(ESP32) || defined(ARDUINO_ARCH_ESP32)
  const int BUTTON_PIN = 19;
  const int LED_PIN = 18;
#else
  const int BUTTON_PIN = 2;
  const int LED_PIN = 13;
#endif

void setup() {
  pinMode(LED_PIN, OUTPUT);
  // Internal pullup: Pin reads HIGH when released, LOW when pressed
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  Serial.begin(9600);
  Serial.println("Pushbutton Controller Online");
}

void loop() {
  int buttonState = digitalRead(BUTTON_PIN);

  if (buttonState == LOW) {
    // Button pressed (closed to GND)
    digitalWrite(LED_PIN, HIGH);
    Serial.println("Button: PRESSED -> LED ON");
  } else {
    // Button released (pulled to HIGH)
    digitalWrite(LED_PIN, LOW);
  }
  delay(50);
}`,

    blink: `// TwinLab X Arduino / ESP32 Blink Sketch
// Onboard LED is Pin 13 (Arduino Uno) or Pin 2 (ESP32 DevKit)

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("System Initialized: Blink Active");
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  Serial.println("LED State: HIGH (ON)");
  delay(1000);

  digitalWrite(LED_BUILTIN, LOW);
  Serial.println("LED State: LOW (OFF)");
  delay(1000);
}`,

    strobe: `// TwinLab X High-Speed Strobe Test (100ms)
// Fast switching test for visual responsiveness

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("High-Speed Strobe Test Running");
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(100);
  digitalWrite(LED_BUILTIN, LOW);
  delay(100);
}`,

    counter: `// TwinLab X Serial Telemetry Counter
// Prints telemetry counter to the Serial Monitor every 500ms

int counter = 0;

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Serial Telemetry Online");
}

void loop() {
  counter++;
  digitalWrite(LED_BUILTIN, counter % 2 == 0 ? HIGH : LOW);
  Serial.print("Telemetry Ping #");
  Serial.print(counter);
  Serial.println(" - System Operational");
  delay(500);
}`,

    dual_pins: `// TwinLab X Dual Alternating Outputs (Pins 13 & 12)
// Useful for flip-flop LED indicators and relay switching

void setup() {
  pinMode(13, OUTPUT);
  pinMode(12, OUTPUT);
  Serial.begin(9600);
  Serial.println("Dual Channel Phase Alternator Active");
}

void loop() {
  digitalWrite(13, HIGH);
  digitalWrite(12, LOW);
  Serial.println("Phase A: Pin 13 HIGH, Pin 12 LOW");
  delay(800);

  digitalWrite(13, LOW);
  digitalWrite(12, HIGH);
  Serial.println("Phase B: Pin 13 LOW, Pin 12 HIGH");
  delay(800);
}`,

    analog_serial: `// TwinLab X Analog Voltage Monitor (Pin A0)
// Reads sensor voltage from potentiometer / divider

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Analog Voltage Monitor Ready (Pin A0)");
}

void loop() {
  int sensorValue = analogRead(A0);
  float voltage = sensorValue * (5.0 / 1023.0);
  
  Serial.print("Analog A0: ");
  Serial.print(sensorValue);
  Serial.print(" raw | Calculated: ");
  Serial.print(voltage);
  Serial.println(" V");
  
  digitalWrite(LED_BUILTIN, HIGH);
  delay(150);
  digitalWrite(LED_BUILTIN, LOW);
  delay(850);
}`,

    ultrasonic: `// HC-SR04 Ultrasonic Distance Sensor Demo
// TRIG -> Pin 9, ECHO -> Pin 10
#define TRIG_PIN 9
#define ECHO_PIN 10

void setup() {
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("HC-SR04 Sonar Radar Active");
}

void loop() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH);
  long distance = duration * 0.034 / 2;

  Serial.print("Target Distance: ");
  Serial.print(distance);
  Serial.println(" cm");

  if (distance < 20) {
    digitalWrite(LED_BUILTIN, HIGH);
  } else {
    digitalWrite(LED_BUILTIN, LOW);
  }
  delay(300);
}`,

    pir: `// HC-SR501 PIR Motion Sensor Alarm
// OUT -> Pin 2, LED -> Pin 13, Buzzer -> Pin 8
#define PIR_PIN 2
#define LED_PIN 13
#define BUZZER_PIN 8

void setup() {
  pinMode(PIR_PIN, INPUT);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("PIR Motion Security System Armed");
}

void loop() {
  int motion = digitalRead(PIR_PIN);
  if (motion == HIGH) {
    digitalWrite(LED_PIN, HIGH);
    digitalWrite(LED_BUILTIN, HIGH);
    digitalWrite(BUZZER_PIN, HIGH);
    Serial.println("🚨 MOTION DETECTED! Sensor OUT is HIGH");
  } else {
    digitalWrite(LED_PIN, LOW);
    digitalWrite(LED_BUILTIN, LOW);
    digitalWrite(BUZZER_PIN, LOW);
    Serial.println("Zone Clear • Standby Scanning");
  }
  delay(150);
}`,

    servo: `// SG90 Micro Servo 0°-180° Sweep
// PWM Signal -> Pin 9
#include <Servo.h>

Servo myservo;

void setup() {
  myservo.attach(9);
  Serial.begin(9600);
  Serial.println("SG90 Micro Servo Sweep Initialized");
}

void loop() {
  for (int pos = 0; pos <= 180; pos += 30) {
    myservo.write(pos);
    Serial.print("Servo Horn Position: ");
    Serial.println(pos);
    delay(200);
  }
  for (int pos = 180; pos >= 0; pos -= 30) {
    myservo.write(pos);
    Serial.print("Servo Horn Position: ");
    Serial.println(pos);
    delay(200);
  }
}`,

    lcd: `// TwinLab X 16x2 / 20x4 I2C Character LCD
// SDA -> Pin A4, SCL -> Pin A5, VCC -> 5V, GND -> GND
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

int counter = 0;

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("TwinLab X 1602");
  lcd.setCursor(0, 1);
  lcd.print("Counter: 0");
  Serial.begin(9600);
  Serial.println("LCD I2C Display Initialized (0x27)");
}

void loop() {
  delay(1000);
  counter++;
  lcd.setCursor(9, 1);
  lcd.print(counter);
  lcd.print("   ");
  Serial.print("LCD Telemetry Value: ");
  Serial.println(counter);
}`,

    esp8266_wifi: `// ESP8266 NodeMCU Wi-Fi Connection & Station Link
#include <ESP8266WiFi.h>

const char* ssid = "TwinLab_Virtual_AP";
const char* password = "iot_password";

void setup() {
  Serial.begin(115200);
  Serial.println("\n[Wi-Fi] Initializing ESP8266 802.11b/g/n Radio...");

  // Start Wi-Fi station connection
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }

  Serial.println("\n-------------------------------------------");
  Serial.println("  ESP8266 WI-FI LINK ESTABLISHED!  ");
  Serial.println("-------------------------------------------");
  Serial.print("SSID Connected   : "); Serial.println(ssid);
  Serial.print("Assigned IP      : "); Serial.println(WiFi.localIP());
  Serial.print("MAC Address      : "); Serial.println(WiFi.macAddress());
  Serial.print("Signal Strength  : "); Serial.println("-54 dBm (Excellent)");
  Serial.println("Ready for HTTP WebServer & MQTT Telemetry.");
}

void loop() {
  // Built-in Blue LED pulses during Wi-Fi transmission
  digitalWrite(2, LOW);   // Active-LOW on ESP8266: LED ON
  delay(200);
  digitalWrite(2, HIGH);  // LED OFF
  delay(1800);
}`,

    esp8266_webserver: `// ESP8266 NodeMCU Wi-Fi Web Server & Interactive Dashboard
#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>

const char* ssid = "TwinLab_Virtual_AP";
const char* password = "iot_password";

ESP8266WebServer server(80);

int ledStatus = 0; // 0 = OFF, 1 = ON

void sendHtmlPage() {
  String html = "<!DOCTYPE html><html>";
  html += "<head><meta name='viewport' content='width=device-width, initial-scale=1'>";
  html += "<title>NodeMCU ESP8266 Web Server</title>";
  html += "<style>";
  html += "body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b1329; color: #f8fafc; text-align: center; padding: 25px 15px; margin: 0; }";
  html += ".card { max-width: 440px; margin: 0 auto; background: rgba(17, 24, 39, 0.95); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 16px; padding: 28px 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }";
  html += "h1 { color: #38bdf8; font-size: 20px; margin: 0 0 10px 0; }";
  html += "p { color: #94a3b8; font-size: 14px; margin: 6px 0; }";
  html += ".status-box { display: inline-block; padding: 8px 18px; border-radius: 999px; font-weight: 700; font-size: 13px; margin: 15px 0 25px; letter-spacing: 0.5px; }";
  html += ".status-on { background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid #10b981; }";
  html += ".status-off { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid #ef4444; }";
  html += ".btn-group { display: flex; gap: 14px; justify-content: center; }";
  html += ".btn { display: inline-block; padding: 12px 28px; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: 10px; cursor: pointer; transition: all 0.2s; }";
  html += ".btn-on { background: #10b981; color: white; box-shadow: 0 0 15px rgba(16, 185, 129, 0.4); }";
  html += ".btn-off { background: #ef4444; color: white; box-shadow: 0 0 15px rgba(239, 68, 68, 0.4); }";
  html += "</style></head>";
  html += "<body><div class='card'>";
  html += "<h1>ESP8266 Web Server</h1>";
  html += "<p>Connected to: <b>TwinLab_Virtual_AP</b></p>";
  html += "<div class='status-box " + String(ledStatus == 1 ? "status-on" : "status-off") + "'>BUILTIN LED: " + String(ledStatus == 1 ? "ON (ACTIVE)" : "OFF (IDLE)") + "</div><br>";
  html += "<div class='btn-group'>";
  html += "<a href='/led/on' class='btn btn-on'>TURN LED ON</a>";
  html += "<a href='/led/off' class='btn btn-off'>TURN LED OFF</a>";
  html += "</div>";
  html += "<p style='margin-top: 24px; font-size: 12px; color: #64748b;'>TwinLab Virtual Embedded WebServer (Port 80)</p>";
  html += "</div></body></html>";
  server.send(200, "text/html", html);
}

void handleRoot() {
  sendHtmlPage();
}

void handleLedOn() {
  ledStatus = 1;
  digitalWrite(2, HIGH);  // Built-in Module LED (D4) ON
  digitalWrite(16, HIGH); // Built-in User Board LED (D0) ON
  Serial.println("[WebServer] GET /led/on -> Built-in LED ON");
  sendHtmlPage();
}

void handleLedOff() {
  ledStatus = 0;
  digitalWrite(2, LOW);  // Built-in Module LED (D4) OFF
  digitalWrite(16, LOW); // Built-in User Board LED (D0) OFF
  Serial.println("[WebServer] GET /led/off -> Built-in LED OFF");
  sendHtmlPage();
}

void setup() {
  pinMode(2, OUTPUT);
  pinMode(16, OUTPUT);
  digitalWrite(2, LOW);  // Turn off LED initially
  digitalWrite(16, LOW);

  Serial.begin(115200);
  Serial.println("\\n[Wi-Fi] Initializing ESP8266 Station...");

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }

  Serial.println("\\n[Wi-Fi] Link Established!");
  Serial.print("Assigned IP: "); Serial.println(WiFi.localIP());

  // Setup Web Server Routes
  server.on("/", handleRoot);
  server.on("/led/on", handleLedOn);
  server.on("/led/off", handleLedOff);
  server.begin();
  Serial.println("[HTTP Server] Listening on http://" + WiFi.localIP().toString() + "/");
}

void loop() {
  server.handleClient();
  delay(10);
}`,

    esp8266_smart_home: `// ESP8266 NodeMCU Smart Home Automation & Appliance Hub
#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include <Servo.h>

const char* ssid = "TwinLab_Virtual_AP";
const char* password = "iot_password";

ESP8266WebServer server(80);
Servo doorLock;

// Appliance Pin Assignments (NodeMCU Pin Mapping)
const int PIN_LIGHT = 5;     // D1 (GPIO 5) -> Living Room Light (LED / Relay)
const int PIN_FAN = 4;       // D2 (GPIO 4) -> Fan / AC (LED / DC Motor)
const int PIN_SERVO = 2;     // D4 (GPIO 2) -> Smart Door Lock (SG90 Servo)
const int PIN_BUZZER = 14;   // D5 (GPIO 14) -> Security Chime / Buzzer
const int PIN_DOORBELL = 0;  // D3 (GPIO 0) -> Physical Doorbell Pushbutton (to GND)

// Appliance States
bool lightState = false;
bool fanState = false;
bool lockState = true; // true = Locked (0°), false = Unlocked (90°)

void sendDashboard() {
  String html = "<!DOCTYPE html><html><head><meta name='viewport' content='width=device-width, initial-scale=1'>";
  html += "<title>Smart Home Hub</title>";
  html += "<style>";
  html += "body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b1329; color: #f8fafc; text-align: center; padding: 20px 10px; margin: 0; }";
  html += ".card { max-width: 480px; margin: 0 auto; background: rgba(17, 24, 39, 0.95); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 20px; padding: 26px 20px; box-shadow: 0 12px 36px rgba(0,0,0,0.6); }";
  html += "h1 { color: #38bdf8; font-size: 22px; margin: 0 0 4px 0; }";
  html += ".sub { color: #94a3b8; font-size: 13px; margin-bottom: 22px; }";
  html += ".grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; }";
  html += ".tile { background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(71, 85, 105, 0.5); border-radius: 14px; padding: 18px 12px; }";
  html += ".tile-title { font-size: 13px; font-weight: 700; color: #cbd5e1; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px; }";
  html += ".badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; margin-bottom: 12px; }";
  html += ".badge-on { background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid #10b981; }";
  html += ".badge-off { background: rgba(100, 116, 139, 0.2); color: #94a3b8; border: 1px solid #64748b; }";
  html += ".btn { display: block; width: 85%; margin: 0 auto; padding: 10px 0; font-size: 13px; font-weight: 700; text-decoration: none; border-radius: 8px; cursor: pointer; transition: all 0.2s; }";
  html += ".btn-on { background: #10b981; color: white; box-shadow: 0 0 12px rgba(16, 185, 129, 0.4); }";
  html += ".btn-off { background: #475569; color: #e2e8f0; }";
  html += ".btn-action { background: #0284c7; color: white; box-shadow: 0 0 12px rgba(2, 132, 199, 0.4); }";
  html += ".door-tile { grid-column: span 2; background: rgba(30, 41, 59, 0.9); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 14px; padding: 18px 14px; }";
  html += ".footer { font-size: 12px; color: #64748b; margin-top: 20px; }";
  html += "</style></head><body>";
  html += "<div class='card'>";
  html += "<h1>🏠 Smart Home Hub</h1>";
  html += "<div class='sub'>Connected: <b>TwinLab_Virtual_AP</b> (NodeMCU ESP8266)</div>";
  html += "<div class='grid'>";

  // Light Tile
  html += "<div class='tile'>";
  html += "<div class='tile-title'>💡 Living Light</div>";
  html += "<span class='badge " + String(lightState ? "badge-on" : "badge-off") + "'>" + String(lightState ? "ON" : "OFF") + "</span>";
  html += "<a href='/light/toggle' class='btn " + String(lightState ? "btn-on" : "btn-off") + "'>" + String(lightState ? "TURN OFF" : "TURN ON") + "</a>";
  html += "</div>";

  // Fan Tile
  html += "<div class='tile'>";
  html += "<div class='tile-title'>🌀 Ceiling Fan</div>";
  html += "<span class='badge " + String(fanState ? "badge-on" : "badge-off") + "'>" + String(fanState ? "RUNNING" : "OFF") + "</span>";
  html += "<a href='/fan/toggle' class='btn " + String(fanState ? "btn-on" : "btn-off") + "'>" + String(fanState ? "TURN OFF" : "TURN ON") + "</a>";
  html += "</div>";

  // Smart Door Lock Tile
  html += "<div class='door-tile'>";
  html += "<div class='tile-title'>🔐 Smart Door Lock (Servo D4)</div>";
  html += "<span class='badge " + String(lockState ? "badge-off" : "badge-on") + "'>" + String(lockState ? "LOCKED (0°)" : "UNLOCKED (90°)") + "</span><br>";
  html += "<div style='display: flex; gap: 10px; justify-content: center;'>";
  html += "<a href='/door/lock' class='btn btn-off' style='width: 45%;'>🔒 LOCK</a>";
  html += "<a href='/door/unlock' class='btn btn-on' style='width: 45%;'>🔓 UNLOCK</a>";
  html += "</div>";
  html += "</div>";

  // Doorbell chime test button
  html += "<div class='door-tile' style='background: rgba(15, 23, 42, 0.6);'>";
  html += "<div class='tile-title'>🔔 Security Chime / Doorbell</div>";
  html += "<a href='/doorbell/chime' class='btn btn-action' style='width: 50%;'>TEST CHIME</a>";
  html += "</div>";

  html += "</div>";
  html += "<div class='footer'>TwinLab IoT Cloud Smart Home v1.0 • NodeMCU WebServer</div>";
  html += "</div></body></html>";
  server.send(200, "text/html", html);
}

void soundChime() {
  digitalWrite(PIN_BUZZER, HIGH);
  delay(120);
  digitalWrite(PIN_BUZZER, LOW);
  delay(80);
  digitalWrite(PIN_BUZZER, HIGH);
  delay(160);
  digitalWrite(PIN_BUZZER, LOW);
}

void handleLightToggle() {
  lightState = !lightState;
  digitalWrite(PIN_LIGHT, lightState ? HIGH : LOW);
  Serial.println("[Smart Home] Living Room Light: " + String(lightState ? "ON" : "OFF"));
  sendDashboard();
}

void handleFanToggle() {
  fanState = !fanState;
  digitalWrite(PIN_FAN, fanState ? HIGH : LOW);
  Serial.println("[Smart Home] Ceiling Fan: " + String(fanState ? "ON" : "OFF"));
  sendDashboard();
}

void handleDoorLock() {
  lockState = true;
  doorLock.write(0); // 0 degrees = Locked
  Serial.println("[Smart Home] Door Lock: LOCKED (0°)");
  soundChime();
  sendDashboard();
}

void handleDoorUnlock() {
  lockState = false;
  doorLock.write(90); // 90 degrees = Unlocked
  Serial.println("[Smart Home] Door Lock: UNLOCKED (90°)");
  soundChime();
  sendDashboard();
}

void handleDoorbellChime() {
  Serial.println("[Smart Home] Doorbell Chime Triggered!");
  soundChime();
  sendDashboard();
}

void setup() {
  pinMode(PIN_LIGHT, OUTPUT);
  pinMode(PIN_FAN, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_DOORBELL, INPUT_PULLUP);

  digitalWrite(PIN_LIGHT, LOW);
  digitalWrite(PIN_FAN, LOW);
  digitalWrite(PIN_BUZZER, LOW);

  doorLock.attach(PIN_SERVO);
  doorLock.write(0); // Initial position: Locked

  Serial.begin(115200);
  Serial.println("\n[Wi-Fi] Connecting to TwinLab_Virtual_AP...");
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }

  Serial.println("\n[Wi-Fi] Link Established!");
  Serial.print("Assigned IP: "); Serial.println(WiFi.localIP());

  // Setup Web Server Routes
  server.on("/", sendDashboard);
  server.on("/light/toggle", handleLightToggle);
  server.on("/fan/toggle", handleFanToggle);
  server.on("/door/lock", handleDoorLock);
  server.on("/door/unlock", handleDoorUnlock);
  server.on("/doorbell/chime", handleDoorbellChime);

  server.begin();
  Serial.println("[HTTP Server] Listening on http://" + WiFi.localIP().toString() + "/");
}

void loop() {
  server.handleClient();

  // Check physical doorbell button
  if (digitalRead(PIN_DOORBELL) == LOW) {
    Serial.println("[Physical Button] Doorbell Pressed at Door!");
    soundChime();
    delay(350); // Debounce
  }
  delay(10);
}`,

    wifi_robot_car: `// ESP8266 NodeMCU + L298N Wi-Fi Controlled Smart Robot Car
#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>

const char* ssid = "TwinLab_Virtual_AP";
const char* password = "iot_password";

ESP8266WebServer server(80);

// Motor A (Left) Pins: NodeMCU D1 (GPIO 5), D2 (GPIO 4)
const int IN1 = 5;
const int IN2 = 4;

// Motor B (Right) Pins: NodeMCU D5 (GPIO 14), D6 (GPIO 12)
const int IN3 = 14;
const int IN4 = 12;

String currentAction = "STOPPED";

void moveForward() {
  currentAction = "FORWARD";
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
  Serial.println("[ROBOT CAR] Action: FORWARD ▲");
}

void moveBackward() {
  currentAction = "BACKWARD";
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);
  Serial.println("[ROBOT CAR] Action: BACKWARD ▼");
}

void turnLeft() {
  currentAction = "TURNING LEFT";
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
  Serial.println("[ROBOT CAR] Action: TURN LEFT ◄");
}

void turnRight() {
  currentAction = "TURNING RIGHT";
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);
  Serial.println("[ROBOT CAR] Action: TURN RIGHT ►");
}

void stopRobot() {
  currentAction = "STOPPED";
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, LOW);
  Serial.println("[ROBOT CAR] Action: STOP ■");
}

void sendRemoteControlUI() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<meta name='viewport' content='width=device-width, initial-scale=1, user-scalable=no'>";
  html += "<title>Wi-Fi Robot Car Controller</title>";
  html += "<style>";
  html += "body { font-family: -apple-system, sans-serif; background: #0b1120; color: #f8fafc; text-align: center; margin: 0; padding: 20px 10px; }";
  html += ".panel { max-width: 400px; margin: 0 auto; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 20px; padding: 24px; box-shadow: 0 12px 36px rgba(0,0,0,0.6); }";
  html += "h1 { color: #38bdf8; font-size: 22px; margin: 0 0 6px 0; }";
  html += ".status { display: inline-block; padding: 6px 16px; border-radius: 999px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; font-weight: 700; font-size: 13px; margin: 12px 0 20px; border: 1px solid rgba(56, 189, 248, 0.3); }";
  html += ".dpad { display: grid; grid-template-columns: repeat(3, 76px); grid-template-rows: repeat(3, 76px); gap: 10px; justify-content: center; margin: 15px auto; }";
  html += ".btn { display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; text-decoration: none; border-radius: 14px; background: #1e293b; color: white; border: 1px solid #334155; transition: all 0.15s; }";
  html += ".btn:hover { background: #38bdf8; color: #0f172a; transform: scale(0.96); box-shadow: 0 0 18px rgba(56, 189, 248, 0.6); }";
  html += ".btn-stop { background: #ef4444; border-color: #dc2626; font-size: 18px; }";
  html += ".btn-stop:hover { background: #f87171; color: white; box-shadow: 0 0 18px rgba(239, 68, 68, 0.7); }";
  html += "</style></head><body><div class='panel'>";
  html += "<h1>🚗 Wi-Fi Robot Car</h1>";
  html += "<p style='color:#94a3b8; font-size:13px; margin:0;'>NodeMCU + L298N Remote Dashboard</p>";
  html += "<div class='status'>STATUS: " + currentAction + "</div>";
  html += "<div class='dpad'>";
  html += "<div></div>";
  html += "<a href='/forward' class='btn'>▲</a>";
  html += "<div></div>";
  html += "<a href='/left' class='btn'>◄</a>";
  html += "<a href='/stop' class='btn btn-stop'>STOP</a>";
  html += "<a href='/right' class='btn'>►</a>";
  html += "<div></div>";
  html += "<a href='/backward' class='btn'>▼</a>";
  html += "<div></div>";
  html += "</div>";
  html += "<p style='color:#64748b; font-size:12px; margin-top:20px;'>TwinLab Virtual Wi-Fi Stack • Port 80</p>";
  html += "</div></body></html>";
  server.send(200, "text/html", html);
}

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  stopRobot();

  Serial.begin(115200);
  Serial.println("\\n[Wi-Fi Robot Car] Initializing NodeMCU Driver...");

  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(300);
    Serial.print(".");
  }

  Serial.println("\\n[Wi-Fi] Connected to AP!");
  Serial.print("Remote Control URL: http://");
  Serial.println(WiFi.localIP());

  server.on("/", sendRemoteControlUI);
  server.on("/forward", []() { moveForward(); sendRemoteControlUI(); });
  server.on("/backward", []() { moveBackward(); sendRemoteControlUI(); });
  server.on("/left", []() { turnLeft(); sendRemoteControlUI(); });
  server.on("/right", []() { turnRight(); sendRemoteControlUI(); });
  server.on("/stop", []() { stopRobot(); sendRemoteControlUI(); });

  server.begin();
  Serial.println("[HTTP Server] Remote controller listening on port 80!");
}

void loop() {
  server.handleClient();
  delay(10);
}`,

    iot_wifi_mqtt: `// ESP32 Virtual IoT & MQTT Telemetry Cloud
#include <WiFi.h>
#include <PubSubClient.h>

const char* ssid = "TwinLab_Virtual_AP";
const char* password = "iot_password";
const char* mqtt_server = "broker.twinlab.io";

WiFiClient espClient;
PubSubClient client(espClient);

long lastMsg = 0;
int sensorVal = 24;

void setup() {
  Serial.begin(115200);
  Serial.println("[IoT] Initializing Virtual Network Stack...");
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("");
  Serial.print("[WiFi] Connected! IP Address: ");
  Serial.println(WiFi.localIP());
  
  client.setServer(mqtt_server, 1883);
}

void loop() {
  if (!client.connected()) {
    client.connect("TwinLab_ESP32_Node");
    Serial.println("[MQTT] Connected to Broker: broker.twinlab.io:1883");
  }
  
  long now = millis();
  if (now - lastMsg > 2000) {
    lastMsg = now;
    sensorVal = 20 + random(0, 15);
    char msg[16];
    sprintf(msg, "%d C", sensorVal);
    client.publish("device/telemetry", msg);
    Serial.print("[Telemetry Publish] topic 'device/telemetry' -> ");
    Serial.println(msg);
  }
  delay(100);
}`,

    pico_c_blink: `// Raspberry Pi Pico C++ (Arduino) Blink
// Built-in LED on GP25

void setup() {
  pinMode(25, OUTPUT);
  Serial.begin(115200);
  Serial.println("Raspberry Pi Pico (C++) Ready!");
}

void loop() {
  digitalWrite(25, HIGH);
  Serial.println("GP25 LED: ON");
  delay(500);

  digitalWrite(25, LOW);
  Serial.println("GP25 LED: OFF");
  delay(500);
}`,

    pico_py_blink: `# Raspberry Pi Pico MicroPython Blink
from machine import Pin
import utime

# Built-in LED on GP25
led = Pin(25, Pin.OUT)
print("Raspberry Pi Pico MicroPython Ready!")

while True:
    led.toggle()
    print("GP25 LED Toggled")
    utime.sleep(0.5)
`,

    pico_py_ultrasonic: `# Raspberry Pi Pico MicroPython Ultrasonic Sonar
from machine import Pin, time_pulse_us
import time

trig = Pin(9, Pin.OUT)
echo = Pin(10, Pin.IN)
print("Pico Ultrasonic Sensor Active")

while True:
    trig.value(0)
    time.sleep_us(2)
    trig.value(1)
    time.sleep_us(10)
    trig.value(0)

    duration = time_pulse_us(echo, 1, 30000)
    distance = (duration * 0.034) / 2
    print("Distance:", distance, "cm")
    time.sleep(0.2)
`,

    pico_cpp_ultrasonic_lcd: `// Raspberry Pi Pico + HC-SR04 + 16x2 LCD
#include <LiquidCrystal.h>

LiquidCrystal lcd(12, 11, 5, 4, 3, 2);
const int trigPin = 9;
const int echoPin = 10;

void setup() {
  lcd.begin(16, 2);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  lcd.setCursor(0, 0);
  lcd.print("Distance:");
  Serial.begin(115200);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  long duration = pulseIn(echoPin, HIGH);
  float distanceCm = duration * 0.034 / 2.0;

  lcd.setCursor(0, 1);
  lcd.print(distanceCm, 1);
  lcd.print(" cm      ");

  delay(200);
}`
};

export class McuExecutionSession {
    constructor(boardId, boardType = "arduino-uno", callbacks = {}) {
        this.boardId = boardId;
        this.boardType = boardType;
        this.callbacks = callbacks; // onPinStateChange, onSerialLog, onTxPulse, onCompileError
        this.isRunning = false;
        this.runningRef = { current: false };
        this.pinStates = {}; // { 13: 1, 2: 0, ... }
        this.pinModes = {};  // { 19: "INPUT_PULLUP", 18: "OUTPUT", ... }
        this.activeTimeouts = new Set();
        this.simStartTime = Date.now();
        this.serialBuffer = "";
        this._serialFlushTimer = null;
    }

    getBuiltinLedPin() {
        if (this.boardType?.includes("pico") || this.boardType === "raspberry-pi") return 25;
        if (this.boardType === "esp8266-nodemcu" || this.boardType === "esp8266") return 2;
        if (this.boardType === "stm32-nucleo" || this.boardType === "stm32-f401re") return 13;
        if (this.boardType === "teensy-41" || this.boardType === "teensy41") return 13;
        return (this.boardType === "esp32" || this.boardType === "esp32-devkit" || this.boardType === "esp32-s3") ? 2 : 13;
    }

    stop() {
        this.isRunning = false;
        this.runningRef.current = false;
        this.activeTimeouts.forEach(t => clearTimeout(t));
        this.activeTimeouts.clear();
        if (this._serialFlushTimer) {
            clearTimeout(this._serialFlushTimer);
            this._serialFlushTimer = null;
        }
        this.serialBuffer = "";
        this.pinStates = {};
        this.pinModes = {};
        try { virtualIotEngine.disconnectWifi(); } catch (_) {}
        if (this.callbacks.onPinStateChange) {
            this.callbacks.onPinStateChange(this.boardId, this.pinStates, false, false, false, {});
        }
    }

    readPinHardwareLevel(pin) {
        let p = String(pin).trim();
        if (/^GP/i.test(p)) p = p.replace(/^GP/i, "");
        
        const isEsp8266 = this.boardType === "esp8266-nodemcu" || this.boardType === "esp8266";
        const espMap = {
            D0: "16", D1: "5", D2: "4", D3: "0", D4: "2",
            D5: "14", D6: "12", D7: "13", D8: "15", D9: "3", D10: "1"
        };
        if (isEsp8266) {
            const up = p.toUpperCase();
            if (espMap[up]) p = espMap[up];
        } else {
            if (/^D/i.test(p)) p = p.replace(/^D/i, "");
        }

        const mode = this.pinModes[p] || (isEsp8266 && espMap[p.toUpperCase()] && this.pinModes[espMap[p.toUpperCase()]]);
        if (mode === "OUTPUT") {
            return this.pinStates[p] != null ? this.pinStates[p] : 0;
        }

        const comps = this.callbacks.getComponents ? this.callbacks.getComponents() : [];
        const wires = this.callbacks.getWires ? this.callbacks.getWires() : [];

        // 1. Run full circuit solver (cached for 25ms to avoid blocking UI on tight digitalRead polling)
        try {
            const now = Date.now();
            if (!this._solverCache || (now - (this._solverCacheTime || 0)) > 25) {
                this._solverCache = solveCircuit({
                    components: comps,
                    wires: wires,
                    isSimulating: true,
                    mcuStates: {
                        [this.boardId]: {
                            pins: { ...this.pinStates },
                            modes: { ...this.pinModes },
                            isPowered: true,
                            d13High: this.pinStates["13"] === 1,
                            d2High: this.pinStates["2"] === 1,
                            gp25High: this.pinStates["25"] === 1
                        }
                    }
                });
                this._solverCacheTime = now;
            }

            const boardState = this._solverCache?.mcuStates?.[this.boardId];
            if (boardState?.pinInputs && boardState.pinInputs[p] != null) {
                return boardState.pinInputs[p];
            }
        } catch (err) {
            console.warn("solveCircuit readPinHardwareLevel fallback:", err);
        }

        const board = comps.find(c => c.id === this.boardId);
        if (!board) {
            return (mode === "INPUT_PULLUP") ? 1 : (this.pinStates[p] != null ? this.pinStates[p] : 0);
        }

        const rotRad = ((board.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);

        // Find pin physical location on this MCU board
        let pinDef;
        if (this.boardType === "esp32" || this.boardType === "esp32-devkit" || this.boardType === "esp32-s3") {
            const allPins = [...(ESP32_PINS.leftCol || []), ...(ESP32_PINS.rightCol || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType === "arduino-mega") {
            const allPins = [
                ...(ARDUINO_MEGA_PINS.digitalHigh || []),
                ...(ARDUINO_MEGA_PINS.digitalLow || []),
                ...(ARDUINO_MEGA_PINS.communication || []),
                ...(ARDUINO_MEGA_PINS.dualDigital || []),
                ...(ARDUINO_MEGA_PINS.analog || []),
                ...(ARDUINO_MEGA_PINS.power || [])
            ];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType === "arduino-nano") {
            const allPins = [
                ...(ARDUINO_NANO_PINS.topRow || []),
                ...(ARDUINO_NANO_PINS.botRow || [])
            ];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType?.includes("pico") || this.boardType === "raspberry-pi") {
            const allPins = [...(RPI_PICO_PINS.leftCol || []), ...(RPI_PICO_PINS.rightCol || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `GP${p}`);
        } else if (this.boardType === "esp8266-nodemcu" || this.boardType === "esp8266") {
            const allPins = [...(ESP8266_NODEMCU_PINS.topRow || []), ...(ESP8266_NODEMCU_PINS.botRow || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType === "stm32-nucleo" || this.boardType === "stm32-f401re") {
            const allPins = [...(STM32_NUCLEO_PINS.topDigital || []), ...(STM32_NUCLEO_PINS.botAnalogPower || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType === "teensy-41" || this.boardType === "teensy41") {
            const allPins = [...(TEENSY41_PINS.topRow || []), ...(TEENSY41_PINS.botRow || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType === "nxp-lpc1768") {
            const allPins = [...(NXP_LPC1768_PINS.topRow || []), ...(NXP_LPC1768_PINS.botRow || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `p${p}`);
        } else if (this.boardType === "ti-tiva-c") {
            const allPins = [...(TI_TIVA_C_PINS.leftCol || []), ...(TI_TIVA_C_PINS.rightCol || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p);
        } else if (this.boardType === "ti-msp430") {
            const allPins = [...(TI_MSP430_PINS.topRow || []), ...(TI_MSP430_PINS.botRow || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p);
        } else if (this.boardType === "pic18f4550") {
            const allPins = [...(PIC18F4550_PINS.topRow || []), ...(PIC18F4550_PINS.botRow || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p);
        } else if (this.boardType === "nordic-nrf52840") {
            const allPins = [...(NORDIC_NRF52840_PINS.topRow || []), ...(NORDIC_NRF52840_PINS.botRow || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        } else if (this.boardType === "stm32-blue-pill" || this.boardType === "stm32-bluepill" || this.boardType === "stm32-black-pill") {
            const allPins = [...(STM32_BLUEPILL_PINS.leftCol || []), ...(STM32_BLUEPILL_PINS.rightCol || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p);
        } else if (this.boardType === "attiny85") {
            const allPins = [...(ATTINY85_PINS.leftCol || []), ...(ATTINY85_PINS.rightCol || [])];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p);
        } else {
            // Arduino Uno
            const allPins = [
                ...(ARDUINO_PINS.digitalHigh || []),
                ...(ARDUINO_PINS.digitalLow || []),
                ...(ARDUINO_PINS.analog || []),
                ...(ARDUINO_PINS.power || [])
            ];
            pinDef = allPins.find(pt => String(pt.pinNum) === p || pt.name === p || pt.name === `D${p}`);
        }

        if (!pinDef) {
            return (mode === "INPUT_PULLUP") ? 1 : (this.pinStates[p] != null ? this.pinStates[p] : 0);
        }

        const pinWx = Math.round(board.x + pinDef.x * cos - pinDef.y * sin);
        const pinWy = Math.round(board.y + pinDef.x * sin + pinDef.y * cos);

        // Find all connected wire endpoints connected to this pin (net traversal)
        const connectedPoints = [{ x: pinWx, y: pinWy }];
        const visitedWires = new Set();
        let changed = true;

        while (changed) {
            changed = false;
            wires.forEach(w => {
                if (visitedWires.has(w.id || w)) return;
                if (!w.points || w.points.length < 2) return;
                const p1 = w.points[0];
                const p2 = w.points[w.points.length - 1];

                const touches1 = connectedPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20);
                const touches2 = connectedPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 20);

                if (touches1 || touches2) {
                    visitedWires.add(w.id || w);
                    if (touches1 && !connectedPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 8)) {
                        connectedPoints.push(p2);
                    }
                    if (touches2 && !connectedPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 8)) {
                        connectedPoints.push(p1);
                    }
                    changed = true;
                }
            });
        }

        // Trace board GND net
        let gndDef;
        if (this.boardType === "esp32" || this.boardType === "esp32-devkit" || this.boardType === "esp32-s3") {
            gndDef = (ESP32_PINS.leftCol || []).find(pt => pt.isGnd);
        } else if (this.boardType === "esp8266-nodemcu" || this.boardType === "esp8266") {
            gndDef = (ESP8266_NODEMCU_PINS.botRow || []).find(pt => pt.isGnd) || (ESP8266_NODEMCU_PINS.topRow || []).find(pt => pt.isGnd);
        } else if (this.boardType === "arduino-mega") {
            gndDef = (ARDUINO_MEGA_PINS.power || []).find(pt => pt.isGnd);
        } else if (this.boardType?.includes("pico")) {
            gndDef = (RPI_PICO_PINS.leftCol || []).find(pt => pt.isGnd);
        } else {
            gndDef = (ARDUINO_PINS.power || []).find(pt => pt.isGnd);
        }

        const gndPoints = [];
        if (gndDef) {
            const gWx = Math.round(board.x + gndDef.x * cos - gndDef.y * sin);
            const gWy = Math.round(board.y + gndDef.x * sin + gndDef.y * cos);
            gndPoints.push({ x: gWx, y: gWy });
            const visitedGndWires = new Set();
            let gChanged = true;
            while (gChanged) {
                gChanged = false;
                wires.forEach(w => {
                    if (visitedGndWires.has(w.id || w)) return;
                    if (!w.points || w.points.length < 2) return;
                    const p1 = w.points[0];
                    const p2 = w.points[w.points.length - 1];

                    const t1 = gndPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20);
                    const t2 = gndPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 20);

                    if (t1 || t2) {
                        visitedGndWires.add(w.id || w);
                        if (t1) gndPoints.push(p2);
                        if (t2) gndPoints.push(p1);
                        gChanged = true;
                    }
                });
            }
        }

        // Trace VCC (3.3V / 5V) net
        let vccDef;
        if (this.boardType === "esp32" || this.boardType === "esp32-devkit" || this.boardType === "esp32-s3") {
            vccDef = (ESP32_PINS.rightCol || []).find(pt => pt.is3V3) || (ESP32_PINS.leftCol || []).find(pt => pt.is5V);
        } else if (this.boardType === "esp8266-nodemcu" || this.boardType === "esp8266") {
            vccDef = (ESP8266_NODEMCU_PINS.botRow || []).find(pt => pt.is3V3) || (ESP8266_NODEMCU_PINS.botRow || []).find(pt => pt.is5V);
        } else if (this.boardType?.includes("pico")) {
            vccDef = (RPI_PICO_PINS.rightCol || []).find(pt => pt.is3V3);
        } else {
            vccDef = (ARDUINO_PINS.power || []).find(pt => pt.is5V);
        }

        const vccPoints = [];
        if (vccDef) {
            const vWx = Math.round(board.x + vccDef.x * cos - vccDef.y * sin);
            const vWy = Math.round(board.y + vccDef.x * sin + vccDef.y * cos);
            vccPoints.push({ x: vWx, y: vWy });
            const visitedVccWires = new Set();
            let vChanged = true;
            while (vChanged) {
                vChanged = false;
                wires.forEach(w => {
                    if (visitedVccWires.has(w.id || w)) return;
                    if (!w.points || w.points.length < 2) return;
                    const p1 = w.points[0];
                    const p2 = w.points[w.points.length - 1];
                    const t1 = vccPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20);
                    const t2 = vccPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 20);
                    if (t1 || t2) {
                        visitedVccWires.add(w.id || w);
                        if (t1) vccPoints.push(p2);
                        if (t2) vccPoints.push(p1);
                        vChanged = true;
                    }
                });
            }
        }

        // 1. Check Pushbuttons
        const buttons = comps.filter(c => c.type === "button" || c.type === "pushbutton");
        for (const btn of buttons) {
            const bRot = ((btn.rotation || 0) * Math.PI) / 180;
            const bCos = Math.cos(bRot);
            const bSin = Math.sin(bRot);

            // Side 1: Top pins (1a at 0,0 and 1b at 32,0)
            const p1a = { x: Math.round(btn.x), y: Math.round(btn.y) };
            const p1b = { x: Math.round(btn.x + 32 * bCos), y: Math.round(btn.y + 32 * bSin) };
            // Side 2: Bottom pins (2a at 0,32 and 2b at 32,32)
            const p2a = { x: Math.round(btn.x - 32 * bSin), y: Math.round(btn.y + 32 * bCos) };
            const p2b = { x: Math.round(btn.x + 32 * bCos - 32 * bSin), y: Math.round(btn.y + 32 * bSin + 32 * bCos) };

            const netTouchesSide1 = connectedPoints.some(pt => Math.hypot(pt.x - p1a.x, pt.y - p1a.y) <= 20 || Math.hypot(pt.x - p1b.x, pt.y - p1b.y) <= 20);
            const netTouchesSide2 = connectedPoints.some(pt => Math.hypot(pt.x - p2a.x, pt.y - p2a.y) <= 20 || Math.hypot(pt.x - p2b.x, pt.y - p2b.y) <= 20);

            if (netTouchesSide1 || netTouchesSide2) {
                const gndTouchesSide1 = gndPoints.some(pt => Math.hypot(pt.x - p1a.x, pt.y - p1a.y) <= 20 || Math.hypot(pt.x - p1b.x, pt.y - p1b.y) <= 20);
                const gndTouchesSide2 = gndPoints.some(pt => Math.hypot(pt.x - p2a.x, pt.y - p2a.y) <= 20 || Math.hypot(pt.x - p2b.x, pt.y - p2b.y) <= 20);

                const vccTouchesSide1 = vccPoints.some(pt => Math.hypot(pt.x - p1a.x, pt.y - p1a.y) <= 20 || Math.hypot(pt.x - p1b.x, pt.y - p1b.y) <= 20);
                const vccTouchesSide2 = vccPoints.some(pt => Math.hypot(pt.x - p2a.x, pt.y - p2a.y) <= 20 || Math.hypot(pt.x - p2b.x, pt.y - p2b.y) <= 20);

                // Shorted case: User connected BOTH MCU pin and GND to the same side of the button!
                if ((netTouchesSide1 && gndTouchesSide1) || (netTouchesSide2 && gndTouchesSide2)) {
                    return 0; // Shorted directly to GND!
                }
                if ((netTouchesSide1 && vccTouchesSide1) || (netTouchesSide2 && vccTouchesSide2)) {
                    return 1; // Shorted directly to VCC!
                }

                // Standard Active-LOW (MCU pin on one side, GND on the opposite side)
                const isGndOpposite = (netTouchesSide1 && gndTouchesSide2) || (netTouchesSide2 && gndTouchesSide1);
                if (isGndOpposite) {
                    return btn.isPressed ? 0 : 1;
                }

                // Active-HIGH (MCU pin on one side, VCC on the opposite side)
                const isVccOpposite = (netTouchesSide1 && vccTouchesSide2) || (netTouchesSide2 && vccTouchesSide1);
                if (isVccOpposite) {
                    return btn.isPressed ? 1 : 0;
                }

                return btn.isPressed ? 0 : 1;
            }
        }

        // 2. Check Slide switch
        const switches = comps.filter(c => c.type === "switch-slide");
        for (const sw of switches) {
            const sRot = ((sw.rotation || 0) * Math.PI) / 180;
            const sCos = Math.cos(sRot);
            const sSin = Math.sin(sRot);

            const p1 = { x: Math.round(sw.x), y: Math.round(sw.y) };
            const pCom = { x: Math.round(sw.x + 16 * sCos), y: Math.round(sw.y + 16 * sSin) };
            const p2 = { x: Math.round(sw.x + 32 * sCos), y: Math.round(sw.y + 32 * sSin) };

            const touchesCom = connectedPoints.some(pt => Math.hypot(pt.x - pCom.x, pt.y - pCom.y) <= 20);
            const touches1 = connectedPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20);
            const touches2 = connectedPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 20);

            const swPos = sw.switchState ?? sw.state ?? 0;
            if (touchesCom || touches1 || touches2) {
                const isClosedToGnd = (touchesCom && ((swPos === 0 && gndPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20)) || (swPos === 1 && gndPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 20)))) ||
                                      (touches1 && swPos === 0 && gndPoints.some(pt => Math.hypot(pt.x - pCom.x, pt.y - pCom.y) <= 20)) ||
                                      (touches2 && swPos === 1 && gndPoints.some(pt => Math.hypot(pt.x - pCom.x, pt.y - pCom.y) <= 20));
                if (isClosedToGnd) return 0;

                const isClosedToVcc = (touchesCom && ((swPos === 0 && vccPoints.some(pt => Math.hypot(pt.x - p1.x, pt.y - p1.y) <= 20)) || (swPos === 1 && vccPoints.some(pt => Math.hypot(pt.x - p2.x, pt.y - p2.y) <= 20)))) ||
                                      (touches1 && swPos === 0 && vccPoints.some(pt => Math.hypot(pt.x - pCom.x, pt.y - pCom.y) <= 20)) ||
                                      (touches2 && swPos === 1 && vccPoints.some(pt => Math.hypot(pt.x - pCom.x, pt.y - pCom.y) <= 20));
                if (isClosedToVcc) return 1;

                return mode === "INPUT_PULLUP" ? 1 : 0;
            }
        }

        // 3. Check PIR Motion Sensor
        const pirs = comps.filter(c => c.type === "sensor-pir" || c.type === "pir");
        for (const pir of pirs) {
            const pRot = ((pir.rotation || 0) * Math.PI) / 180;
            const pOut = { x: Math.round(pir.x + 16 * Math.cos(pRot)), y: Math.round(pir.y + 16 * Math.sin(pRot)) };
            if (connectedPoints.some(pt => Math.hypot(pt.x - pOut.x, pt.y - pOut.y) <= 24)) {
                let isPirActive = Boolean(pir.motionActive || pir.isMotion || pir.isTriggered);
                if (pir.pirBallX != null && pir.pirBallY != null) {
                    const rM = pir.rangeM != null ? pir.rangeM : 5;
                    const pirRangeR = 60 + rM * 35;
                    const pirAngleRad = (32 * Math.PI) / 180;
                    const dx = pir.pirBallX - 16;
                    const dy = -70 - pir.pirBallY;
                    const distPx = Math.hypot(dx, dy);
                    const phi = Math.atan2(dx, dy);
                    if (dy > 0 && Math.abs(phi) <= pirAngleRad && distPx <= pirRangeR) {
                        isPirActive = true;
                    }
                }
                return isPirActive ? 1 : 0;
            }
        }

        // Default Pullup / direct wire logic
        if (mode === "INPUT_PULLUP" || !mode) {
            const isDirectGnd = connectedPoints.some(pt => gndPoints.some(gpt => Math.hypot(pt.x - gpt.x, pt.y - gpt.y) <= 20));
            return isDirectGnd ? 0 : 1;
        }

        const isDirectVcc = connectedPoints.some(pt => vccPoints.some(vpt => Math.hypot(pt.x - vpt.x, pt.y - vpt.y) <= 20));
        if (isDirectVcc) return 1;

        return this.pinStates[p] != null ? this.pinStates[p] : 0;
    }

    startDefaultBlink() {
        this.stop();
        this.isRunning = true;
        this.runningRef.current = true;
        const builtinPin = this.getBuiltinLedPin();
        let state = 0;

        const tick = () => {
            if (!this.runningRef.current) return;
            state = state ? 0 : 1;
            this.pinStates[builtinPin] = state;
            const isD13 = builtinPin === 13 ? Boolean(state) : false;
            const isD2 = builtinPin === 2 ? Boolean(state) : false;
            const isGP25 = builtinPin === 25 ? Boolean(state) : false;

            if (this.callbacks.onPinStateChange) {
                this.callbacks.onPinStateChange(this.boardId, { ...this.pinStates }, isD13, isD2, isGP25);
            }

            const t = setTimeout(tick, 1000);
            this.activeTimeouts.add(t);
        };

        tick();
    }

    transpilePython(pyCode) {
        const rawLines = pyCode.split("\n");
        const jsLines = [];
        const indentStack = [0];
        const declaredVars = new Set([
            "Pin", "I2C", "time", "utime", "sleep", "sleep_ms", "sleep_us", "time_pulse_us", "I2cLcd", 
            "machine", "board", "digitalio", "DigitalInOut", "Direction", "Pull", "analogio", "pwmio",
            "SSD1306_I2C", "ssd1306", "adafruit_ssd1306",
            "random", "len", "bytearray", "ord", "chr", "str", "int", "float", "bool", "round", "abs", "min", "max", "sum", "range", "Exception",
            "print", "true", "false", "null"
        ]);

        for (let line of rawLines) {
            let stripped = line;
            let inQuote = false;
            let quoteChar = "";
            for (let i = 0; i < line.length; i++) {
                const ch = line[i];
                if ((ch === '"' || ch === "'") && (i === 0 || line[i - 1] !== "\\")) {
                    if (!inQuote) { inQuote = true; quoteChar = ch; }
                    else if (quoteChar === ch) { inQuote = false; }
                } else if (ch === "#" && !inQuote) {
                    stripped = line.substring(0, i);
                    break;
                }
            }

            const trimmed = stripped.trim();
            if (!trimmed) continue;

            const indentMatch = line.match(/^(\s*)/);
            const indent = indentMatch ? indentMatch[1].length : 0;

            while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
                indentStack.pop();
                jsLines.push(" ".repeat(indentStack[indentStack.length - 1]) + "}");
            }

            let stmt = trimmed;
            let isBlock = false;
            if (stmt.endsWith(":")) {
                isBlock = true;
                stmt = stmt.slice(0, -1).trim();
            }

            // Skip pure python imports
            if (/^(?:from\s+[\w.]+\s+)?import\s+/.test(stmt)) {
                continue;
            }

            if (stmt === "pass") {
                continue;
            }

            if (stmt.startsWith("raise ")) {
                const errExpr = stmt.substring(6).trim();
                stmt = `throw new Exception(${this.transformPyExpr(errExpr.replace(/^Exception\s*\(/, "("))})`;
            } else if (stmt === "while True") {
                stmt = "while (__runningRef.current)";
            } else if (stmt.startsWith("while ")) {
                const cond = stmt.substring(6).trim();
                stmt = `while (__runningRef.current && (${this.transformPyExpr(cond)}))`;
            } else if (stmt.startsWith("if ")) {
                stmt = `if (${this.transformPyExpr(stmt.substring(3).trim())})`;
            } else if (stmt.startsWith("elif ")) {
                stmt = `else if (${this.transformPyExpr(stmt.substring(5).trim())})`;
            } else if (stmt === "else") {
                stmt = "else";
            } else if (stmt.startsWith("for ") && stmt.includes(" in range(")) {
                const m = stmt.match(/for\s+([A-Za-z0-9_]+)\s+in\s+range\(([^)]+)\)/);
                if (m) {
                    const varName = m[1];
                    declaredVars.add(varName);
                    const parts = m[2].split(",").map(p => this.transformPyExpr(p.trim()));
                    if (parts.length === 1) {
                        stmt = `for (let ${varName} = 0; ${varName} < (${parts[0]}); ${varName}++)`;
                    } else {
                        stmt = `for (let ${varName} = (${parts[0]}); ${varName} < (${parts[1]}); ${varName} += (${parts[2] || 1}))`;
                    }
                }
            } else if (stmt.startsWith("for ") && stmt.includes(" in ")) {
                const m = stmt.match(/for\s+([A-Za-z0-9_,\s()]+)\s+in\s+(.+)/);
                if (m) {
                    const varName = m[1].trim();
                    declaredVars.add(varName);
                    const iterable = this.transformPyExpr(m[2].trim());
                    stmt = `for (const ${varName} of (${iterable}))`;
                }
            } else if (stmt.startsWith("def ")) {
                const fnMatch = stmt.match(/def\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/);
                if (fnMatch) {
                    declaredVars.add(fnMatch[1]);
                    stmt = `async function ${fnMatch[1]}(${fnMatch[2]})`;
                }
            } else {
                const assignMatch = stmt.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
                if (assignMatch) {
                    const varName = assignMatch[1];
                    const expr = this.transformPyExpr(assignMatch[2]);
                    if (!declaredVars.has(varName)) {
                        declaredVars.add(varName);
                        stmt = `let ${varName} = ${expr}`;
                    } else {
                        stmt = `${varName} = ${expr}`;
                    }
                } else {
                    stmt = this.transformPyExpr(stmt);
                }
            }

            if (isBlock) {
                jsLines.push(" ".repeat(indent) + stmt + " {");
                indentStack.push(indent + 4);
                if (stmt.startsWith("while ")) {
                    jsLines.push(" ".repeat(indent + 4) + "await __delay(5);");
                }
            } else {
                jsLines.push(" ".repeat(indent) + stmt + ";");
            }
        }

        while (indentStack.length > 1) {
            indentStack.pop();
            jsLines.push(" ".repeat(indentStack[indentStack.length - 1]) + "}");
        }

        return jsLines.join("\n");
    }

    transformPyExpr(expr) {
        // Preserve string literals while replacing operators
        const strings = [];
        let s = expr.replace(/(["'])(?:(?=(\\?))\2.)*?\1/g, (match) => {
            strings.push(match);
            return `__STR_${strings.length - 1}__`;
        });

        s = s.replace(/\bTrue\b/g, "true");
        s = s.replace(/\bFalse\b/g, "false");
        s = s.replace(/\bNone\b/g, "null");
        s = s.replace(/\band\b/g, "&&");
        s = s.replace(/\bor\b/g, "||");
        s = s.replace(/\bnot\b/g, "!");

        // Pin & I2C instantiation
        s = s.replace(/(^|[^.\w])Pin\s*\(/g, "$1new Pin(");
        s = s.replace(/(^|[^.\w])I2cLcd\s*\(/g, "$1new I2cLcd(");
        s = s.replace(/(^|[^.\w])I2C\s*\(/g, "$1new I2C(");
        s = s.replace(/\b(sda|scl|freq|id)\s*=\s*/g, "");

        // Sleep calls (utime, time, sleep)
        s = s.replace(/\butime\.sleep\s*\(\s*([^)]+)\s*\)/g, "await utime.sleep($1)");
        s = s.replace(/\butime\.sleep_ms\s*\(\s*([^)]+)\s*\)/g, "await utime.sleep_ms($1)");
        s = s.replace(/\butime\.sleep_us\s*\(\s*([^)]+)\s*\)/g, "await utime.sleep_us($1)");
        s = s.replace(/\btime\.sleep\s*\(\s*([^)]+)\s*\)/g, "await time.sleep($1)");
        s = s.replace(/\btime\.sleep_ms\s*\(\s*([^)]+)\s*\)/g, "await time.sleep_ms($1)");
        s = s.replace(/\btime\.sleep_us\s*\(\s*([^)]+)\s*\)/g, "await time.sleep_us($1)");
        s = s.replace(/(^|[^.\w])sleep\s*\(\s*([^)]+)\s*\)/g, "$1await sleep($2)");
        s = s.replace(/(^|[^.\w])sleep_ms\s*\(\s*([^)]+)\s*\)/g, "$1await sleep_ms($2)");
        s = s.replace(/(^|[^.\w])sleep_us\s*\(\s*([^)]+)\s*\)/g, "$1await sleep_us($2)");

        // MicroPython time ticks
        s = s.replace(/\butime\.ticks_ms\s*\(\s*\)/g, "Date.now()");
        s = s.replace(/\butime\.ticks_us\s*\(\s*\)/g, "(Date.now() * 1000)");
        s = s.replace(/\butime\.ticks_diff\s*\(\s*([^,]+),\s*([^)]+)\)/g, "(($1) - ($2))");
        s = s.replace(/\btime\.ticks_ms\s*\(\s*\)/g, "Date.now()");
        s = s.replace(/\btime\.ticks_us\s*\(\s*\)/g, "(Date.now() * 1000)");
        s = s.replace(/\btime\.ticks_diff\s*\(\s*([^,]+),\s*([^)]+)\)/g, "(($1) - ($2))");

        // Ultrasonic pulse
        s = s.replace(/\btime_pulse_us\s*\(\s*([^)]+)\s*\)/g, "await time_pulse_us($1)");

        // Print (preserve nested parentheses like round(), str(), len())
        s = s.replace(/(^|[^.\w])print\s*\(/g, "$1await print(");

        // Python f-strings
        s = s.replace(/\bf"(.*?)"/g, (m, content) => {
            const parts = content.replace(/\{([^}]+)\}/g, '" + ($1) + "');
            return `"${parts}"`.replace(/"" \+ /g, "").replace(/ \+ ""/g, "");
        });

        // Python inline ternary: A if COND else B -> ((COND) ? (A) : (B))
        const ternaryMatch = s.match(/^(.+?)\s+if\s+(.+?)\s+else\s+(.+)$/);
        if (ternaryMatch) {
            s = `((${ternaryMatch[2]}) ? (${ternaryMatch[1]}) : (${ternaryMatch[3]}))`;
        }

        // Restore strings
        s = s.replace(/__STR_(\d+)__/g, (m, idx) => strings[Number(idx)]);

        return s;
    }

    createExecutionContext(builtinPin, rawCode = "") {
        const isEsp8266 = this.boardType === "esp8266-nodemcu" || this.boardType === "esp8266" ||
            (typeof rawCode === "string" && (rawCode.includes("ESP8266") || rawCode.includes("nodemcu")));

        const espMap = {
            D0: "16", D1: "5", D2: "4", D3: "0", D4: "2",
            D5: "14", D6: "12", D7: "13", D8: "15", D9: "3", D10: "1"
        };
        const espRevMap = {
            "16": "D0", "5": "D1", "4": "D2", "0": "D3", "2": "D4",
            "14": "D5", "12": "D6", "13": "D7", "15": "D8", "3": "D9", "1": "D10"
        };

        const sessionBoardId = this.boardId;
        const sessionBoardType = this.boardType;

        const context = {
            __delay: (ms) => {
                const duration = Math.max(1, Number(ms) || 0);
                return new Promise((resolve) => {
                    const t = setTimeout(() => {
                        this.activeTimeouts.delete(t);
                        resolve();
                    }, duration);
                    this.activeTimeouts.add(t);
                });
            },
            __delayMicroseconds: (us) => {
                const duration = Math.max(1, Math.round((Number(us) || 1) / 500));
                return new Promise((resolve) => {
                    const t = setTimeout(() => {
                        this.activeTimeouts.delete(t);
                        resolve();
                    }, duration);
                    this.activeTimeouts.add(t);
                });
            },
            __pulseIn: async (_pin, _val, _timeout) => {
                const comps = this.callbacks.getComponents ? this.callbacks.getComponents() : [];
                const ultrasonic = comps.find(c => c.type === "sensor-ultrasonic");
                if (!ultrasonic) return 0;
                let dist;
                if (typeof window !== "undefined" && window.__twinlab_sensor_live?.[ultrasonic.id]?.measuredDistanceCm != null) {
                    dist = window.__twinlab_sensor_live[ultrasonic.id].measuredDistanceCm;
                } else if (typeof window !== "undefined" && window.__twinlab_ultrasonic_distance != null) {
                    dist = window.__twinlab_ultrasonic_distance;
                } else if (ultrasonic.measuredDistanceCm != null) {
                    dist = ultrasonic.measuredDistanceCm;
                } else if (ultrasonic.distanceCm != null) {
                    dist = ultrasonic.distanceCm;
                } else {
                    dist = 25;
                }
                await new Promise(r => setTimeout(r, 4));
                return Math.round(dist * 58.2);
            },
            __analogWrite: (pin, val) => {
                const p = String(pin).trim();
                const duty = Math.max(0, Math.min(255, Number(val) || 0));
                this.pinStates[p] = duty;
                const comps = this.callbacks.getComponents ? this.callbacks.getComponents() : [];
                const wires = this.callbacks.getWires ? this.callbacks.getWires() : [];
                const servos = comps.filter(c => c.type === "servo-sg90" && isServoWiredToPin(this.boardId, c, p, comps, wires));
                if (servos.length > 0) {
                    const angle = Math.round((duty / 255) * 180);
                    servos.forEach(srv => {
                        const prevAngle = srv.angle != null ? srv.angle : 90;
                        const delta = Math.abs(prevAngle - angle);
                        if (this.callbacks.onUpdateComponent) {
                            this.callbacks.onUpdateComponent(srv.id, { angle });
                        }
                        if (delta >= 1) {
                            try { soundManager.playServoMovement(srv.id, delta); } catch (_) {}
                        }
                    });
                }
                if (this.callbacks.onPinStateChange) {
                    this.callbacks.onPinStateChange(
                        this.boardId, 
                        { ...this.pinStates }, 
                        this.pinStates["13"] === 1, 
                        this.pinStates["2"] === 1,
                        this.pinStates["25"] === 1
                    );
                }
            },
            __Servo: class {
                constructor() {
                    this.pin = null;
                    this.currentAngle = 90;
                    this.currentUs = 1500;
                }
                attach(p) {
                    this.pin = String(p).trim();
                }
                writeMicroseconds(us) {
                    const clampedUs = Math.max(1000, Math.min(2000, Math.round(Number(us) || 1000)));
                    this.currentUs = clampedUs;
                    this.currentAngle = Math.round(((clampedUs - 1000) / 1000) * 180);
                    const pct = (clampedUs - 1000) / 1000;
                    const rpm = Math.round(pct * 22000);

                    const comps = context.__getComponents ? context.__getComponents() : [];
                    const wires = context.__getWires ? context.__getWires() : [];
                    const hasLipo = comps.some(c => c.type === "battery-lipo");
                    const escs = comps.filter(c => c.type === "esc-30a");
                    const bldcs = comps.filter(c => c.type === "motor-bldc");
                    const boardComp = comps.find(c => c.id === sessionBoardId);

                    if (boardComp && this.pin != null && wires.length > 0) {
                        const { nodes, find } = buildWireUnionFind(wires, comps);
                        const findPtNet = (pt) => {
                            const nIdx = nodes.findIndex((n) => Math.hypot(n.x - pt.x, n.y - pt.y) <= 14);
                            return nIdx >= 0 ? find(nIdx) : -1;
                        };
                        const boardPts = getComponentTerminalPoints(boardComp);
                        const targetStr = String(this.pin).toUpperCase();
                        const mcuPinNets = new Set(
                            boardPts
                                .filter((p) => {
                                    const clean = (p.term || p.pin || "").replace(/^[a-z0-9]+_/, "").toUpperCase();
                                    return clean === targetStr || clean === `D${targetStr}` || clean === `GP${targetStr}` || clean === `GPIO${targetStr}`;
                                })
                                .map(findPtNet)
                                .filter((n) => n >= 0)
                        );

                        const activeEscs = escs.filter((e) =>
                            getComponentTerminalPoints(e).some((pt) => mcuPinNets.has(findPtNet(pt)))
                        );
                        activeEscs.forEach((e) => {
                            if (context.__onUpdateComponent) {
                                context.__onUpdateComponent(e.id, { throttleUs: clampedUs });
                            }
                        });

                        const activeEscNets = new Set();
                        activeEscs.forEach((e) => {
                            getComponentTerminalPoints(e).forEach((pt) => {
                                const net = findPtNet(pt);
                                if (net >= 0) activeEscNets.add(net);
                            });
                        });

                        bldcs.forEach((m) => {
                            if (!context.__onUpdateComponent) return;
                            const isWiredToActiveEsc = hasLipo && getComponentTerminalPoints(m).some((pt) => activeEscNets.has(findPtNet(pt)));
                            if (isWiredToActiveEsc) {
                                context.__onUpdateComponent(m.id, { rpm });
                            } else {
                                // Only force 0 if this motor has NO wired ESC at all on the canvas
                                const hasAnyEsc = hasLipo && escs.some((e) => {
                                    const eNets = new Set(getComponentTerminalPoints(e).map(findPtNet).filter((n) => n >= 0));
                                    return getComponentTerminalPoints(m).some((pt) => eNets.has(findPtNet(pt)));
                                });
                                if (!hasAnyEsc && (m.rpm || 0) !== 0) {
                                    context.__onUpdateComponent(m.id, { rpm: 0 });
                                }
                            }
                        });
                    } else {
                        bldcs.forEach(m => context.__onUpdateComponent && (m.rpm || 0) !== 0 && context.__onUpdateComponent(m.id, { rpm: 0 }));
                    }
                }
                write(angle) {
                    const a = Math.max(0, Math.min(180, Math.round(Number(angle) || 0)));
                    this.currentAngle = a;
                    this.currentUs = Math.round(1000 + (a / 180) * 1000);
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    const wires = context.__getWires ? context.__getWires() : [];
                    const servos = comps.filter(c => c.type === "servo-sg90" && isServoWiredToPin(self.boardId, c, this.pin, comps, wires));
                    servos.forEach(srv => {
                        const prevAngle = srv.angle != null ? srv.angle : 90;
                        const delta = Math.abs(prevAngle - a);
                        if (context.__onUpdateComponent) {
                            context.__onUpdateComponent(srv.id, { angle: a });
                        }
                        if (delta >= 1) {
                            try { soundManager.playServoMovement(srv.id, delta); } catch (_) {}
                        }
                    });
                    // Also drive ESC/BLDC if present on canvas
                    if (comps.some(c => c.type === "esc-30a" || c.type === "motor-bldc")) {
                        this.writeMicroseconds(this.currentUs);
                    }
                }
                read() {
                    return this.currentAngle;
                }
            },
            __LiquidCrystal: class {
                constructor(...args) {
                    if (args.length >= 4) {
                        this.address = 0x27;
                        this.cols = 16;
                        this.rows = 2;
                        this.isI2C = false;
                    } else {
                        const [addrOrRs = 0x27, colsOrEn = 16, rowsOrD4 = 2] = args;
                        this.address = typeof addrOrRs === "number" ? addrOrRs : 0x27;
                        this.cols = Number(colsOrEn) || 16;
                        this.rows = Number(rowsOrD4) || 2;
                        this.isI2C = true;
                    }
                    this._busErrorLogged = false;
                    this.cursorCol = 0;
                    this.cursorRow = 0;
                    this.showCursor = false;
                    this.blinkCursor = false;
                    this.backlightOn = true;
                    this.displayOn = true;
                    this.contrast = 85;
                    this.lines = Array(this.rows).fill("").map(() => "".padEnd(this.cols, " "));
                    this.customChars = {};
                }

                _notify() {
                    if (this._notifyScheduled) return;
                    this._notifyScheduled = true;
                    queueMicrotask(() => {
                        this._notifyScheduled = false;
                        const comps = context.__getComponents ? context.__getComponents() : [];
                        const wires = context.__getWires ? context.__getWires() : [];
                        const lcds = comps.filter(c => c.type === "lcd-1602" || c.type === "lcd-2004" || c.type?.startsWith("lcd"));
                        lcds.forEach(lcd => {
                            if (this.isI2C) {
                                const bus = verifyI2cBus(sessionBoardId, sessionBoardType, lcd, comps, wires, context.__i2cPins);
                                if (!bus.ok) {
                                    if (!this._busErrorLogged) {
                                        this._busErrorLogged = true;
                                        context.Serial?.println?.(`[I2C Error] ${bus.reason}`);
                                    }
                                    return;
                                }
                            }
                            if (context.__onUpdateComponent) {
                                context.__onUpdateComponent(lcd.id, {
                                    textLines: [...this.lines],
                                    lines: [...this.lines],
                                    backlightOn: this.backlightOn,
                                    displayOn: this.displayOn,
                                    cursorCol: this.cursorCol,
                                    cursorRow: this.cursorRow,
                                    showCursor: this.showCursor,
                                    blinkCursor: this.blinkCursor,
                                    contrast: this.contrast
                                });
                            }
                        });
                    });
                }

                init(cols, rows) {
                    this.begin(cols || this.cols, rows || this.rows);
                }

                begin(cols = 16, rows = 2) {
                    this.cols = Number(cols) || 16;
                    this.rows = Number(rows) || 2;
                    this.lines = Array(this.rows).fill("").map(() => "".padEnd(this.cols, " "));
                    this.cursorCol = 0;
                    this.cursorRow = 0;
                    this.backlightOn = true;
                    this.displayOn = true;
                    this._notify();
                }

                clear() {
                    this.lines = Array(this.rows).fill("").map(() => "".padEnd(this.cols, " "));
                    this.cursorCol = 0;
                    this.cursorRow = 0;
                    this._notify();
                }

                home() {
                    this.cursorCol = 0;
                    this.cursorRow = 0;
                    this._notify();
                }

                setCursor(col, row) {
                    this.cursorCol = Math.max(0, Math.min(this.cols - 1, Number(col) || 0));
                    this.cursorRow = Math.max(0, Math.min(this.rows - 1, Number(row) || 0));
                }

                print(val, precision) {
                    let str;
                    if (typeof val === "number" && typeof precision === "number") {
                        str = val.toFixed(precision);
                    } else {
                        str = String(val != null ? val : "");
                    }
                    if (!this.lines[this.cursorRow]) {
                        this.lines[this.cursorRow] = "".padEnd(this.cols, " ");
                    }
                    const rowChars = this.lines[this.cursorRow].padEnd(this.cols, " ").split("");
                    for (let i = 0; i < str.length; i++) {
                        const targetCol = this.cursorCol + i;
                        if (targetCol < this.cols) {
                            rowChars[targetCol] = str[i];
                        }
                    }
                    this.lines[this.cursorRow] = rowChars.join("").slice(0, this.cols);
                    this.cursorCol = Math.min(this.cols - 1, this.cursorCol + str.length);
                    this._notify();
                }

                println(val) {
                    this.print(val);
                    this.cursorCol = 0;
                    this.cursorRow = (this.cursorRow + 1) % this.rows;
                    this._notify();
                }

                write(charOrCode) {
                    let ch;
                    if (typeof charOrCode === "number") {
                        ch = String.fromCharCode(charOrCode);
                    } else {
                        ch = String(charOrCode || "");
                    }
                    this.print(ch);
                }

                cursor() {
                    this.showCursor = true;
                    this._notify();
                }

                noCursor() {
                    this.showCursor = false;
                    this._notify();
                }

                blink() {
                    this.blinkCursor = true;
                    this._notify();
                }

                noBlink() {
                    this.blinkCursor = false;
                    this._notify();
                }

                display() {
                    this.displayOn = true;
                    this._notify();
                }

                noDisplay() {
                    this.displayOn = false;
                    this._notify();
                }

                backlight() {
                    this.backlightOn = true;
                    this._notify();
                }

                noBacklight() {
                    this.backlightOn = false;
                    this._notify();
                }

                scrollDisplayLeft() {
                    this.lines = this.lines.map(row => {
                        const r = row.padEnd(this.cols, " ");
                        return r.slice(1) + r.slice(0, 1);
                    });
                    this._notify();
                }

                scrollDisplayRight() {
                    this.lines = this.lines.map(row => {
                        const r = row.padEnd(this.cols, " ");
                        return r.slice(-1) + r.slice(0, -1);
                    });
                    this._notify();
                }

                autoscroll() {}
                noAutoscroll() {}

                createChar(num, charmap) {
                    const idx = Math.max(0, Math.min(7, Number(num) || 0));
                    this.customChars[idx] = charmap;
                }
            },
            __Adafruit_SSD1306: class {
                constructor(w = 128, h = 64) {
                    this._width = Number(w) || 128;
                    this._height = Number(h) || 64;
                    this.cmds = [];
                    this.cursorX = 0;
                    this.cursorY = 0;
                    this.textSize = 1;
                    this.textColor = 1;
                    this.inverted = false;
                }
                begin(_vcc = 0x02, _addr = 0x3C) {
                    this.cmds = [];
                    this.display();
                    return true;
                }
                clearDisplay() {
                    this.cmds = [];
                    this.cursorX = 0;
                    this.cursorY = 0;
                }
                display() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    const wires = context.__getWires ? context.__getWires() : [];
                    const oleds = comps.filter(c => c.type?.startsWith("oled"));
                    oleds.forEach(oled => {
                        if (oled.type !== "oled-spi") {
                            const bus = verifyI2cBus(sessionBoardId, sessionBoardType, oled, comps, wires, context.__i2cPins);
                            if (!bus.ok) {
                                if (!this._busErrorLogged) {
                                    this._busErrorLogged = true;
                                    context.Serial?.println?.(`[I2C Error] ${bus.reason}`);
                                }
                                return;
                            }
                        }
                        if (context.__onUpdateComponent) {
                            context.__onUpdateComponent(oled.id, {
                                oledDrawCmds: [...this.cmds],
                                oledInverted: this.inverted
                            });
                        }
                    });
                }
                setTextSize(s = 1) { this.textSize = Math.max(1, Number(s) || 1); }
                setTextColor(c = 1) { this.textColor = c; }
                setCursor(x = 0, y = 0) {
                    this.cursorX = Number(x) || 0;
                    this.cursorY = Number(y) || 0;
                }
                print(val) {
                    const str = String(val != null ? val : "");
                    this.cmds.push({ op: "text", x: this.cursorX, y: this.cursorY, text: str, size: this.textSize, c: this.textColor });
                    this.cursorX += str.length * 6 * this.textSize;
                }
                println(val = "") {
                    this.print(val);
                    this.cursorX = 0;
                    this.cursorY += 8 * this.textSize + 2;
                }
                drawPixel(x, y, c = 1) { this.cmds.push({ op: "pixel", x, y, c }); }
                drawLine(x0, y0, x1, y1, c = 1) { this.cmds.push({ op: "line", x0, y0, x1, y1, c }); }
                drawFastHLine(x, y, w, c = 1) { this.cmds.push({ op: "line", x0: x, y0: y, x1: Number(x) + Number(w), y1: y, c }); }
                drawFastVLine(x, y, h, c = 1) { this.cmds.push({ op: "line", x0: x, y0: y, x1: x, y1: Number(y) + Number(h), c }); }
                drawRect(x, y, w, h, c = 1) { this.cmds.push({ op: "rect", x, y, w, h, c }); }
                fillRect(x, y, w, h, c = 1) { this.cmds.push({ op: "fillRect", x, y, w, h, c }); }
                drawRoundRect(x, y, w, h, r, c = 1) { this.cmds.push({ op: "rect", x, y, w, h, r, c }); }
                fillRoundRect(x, y, w, h, r, c = 1) { this.cmds.push({ op: "fillRect", x, y, w, h, r, c }); }
                drawCircle(x, y, r, c = 1) { this.cmds.push({ op: "circle", x, y, r, c }); }
                fillCircle(x, y, r, c = 1) { this.cmds.push({ op: "fillCircle", x, y, r, c }); }
                invertDisplay(inv) {
                    this.inverted = Boolean(inv);
                    this.display();
                }
                dim() {}
                width() { return this._width; }
                height() { return this._height; }
            },
            __Adafruit_NeoPixel: class {
                constructor(n = 12, _pin = 6, _type = 0) {
                    this._count = Math.max(1, Number(n) || 12);
                    this._pixels = Array(this._count).fill(null);
                    this._brightness = 255;
                }
                begin() { this.clear(); }
                numPixels() { return this._count; }
                setBrightness(b = 255) { this._brightness = Math.max(0, Math.min(255, Number(b) || 0)); }
                Color(r = 0, g = 0, b = 0) {
                    const rr = Math.max(0, Math.min(255, Number(r) || 0));
                    const gg = Math.max(0, Math.min(255, Number(g) || 0));
                    const bb = Math.max(0, Math.min(255, Number(b) || 0));
                    return ((rr & 0xff) << 16) | ((gg & 0xff) << 8) | (bb & 0xff);
                }
                setPixelColor(i, rOrColor, g, b) {
                    const idx = Number(i);
                    if (idx < 0 || idx >= this._count) return;
                    let rr, gg, bb;
                    if (g !== undefined && b !== undefined) {
                        rr = Number(rOrColor) || 0; gg = Number(g) || 0; bb = Number(b) || 0;
                    } else {
                        const c = Number(rOrColor) || 0;
                        rr = (c >> 16) & 0xff; gg = (c >> 8) & 0xff; bb = c & 0xff;
                    }
                    const scale = this._brightness / 255;
                    rr = Math.round(rr * scale); gg = Math.round(gg * scale); bb = Math.round(bb * scale);
                    this._pixels[idx] = (rr === 0 && gg === 0 && bb === 0) ? null : `rgb(${rr}, ${gg}, ${bb})`;
                }
                clear() { this._pixels = Array(this._count).fill(null); }
                show() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    comps.filter(c => c.type === "neopixel-ring").forEach(np => {
                        if (context.__onUpdateComponent) {
                            context.__onUpdateComponent(np.id, { neopixelColors: [...this._pixels] });
                        }
                    });
                }
            },
            __TM1637Display: class {
                constructor(_clk = 2, _dio = 3) {
                    this._text = "    ";
                }
                setBrightness(_b = 7, _on = true) {}
                clear() {
                    this._text = "    ";
                    this._flush();
                }
                showNumberDec(num = 0, leadingZero = false) {
                    const n = Math.trunc(Number(num) || 0);
                    const s = leadingZero ? String(Math.abs(n)).padStart(4, "0") : String(n).padStart(4, " ");
                    this._text = s.slice(-4);
                    this._flush();
                }
                showNumberDecEx(num = 0, dots = 0, leadingZero = false) {
                    const n = Math.trunc(Number(num) || 0);
                    const raw = (leadingZero ? String(Math.abs(n)).padStart(4, "0") : String(Math.abs(n)).padStart(4, "0")).slice(-4);
                    this._text = dots ? `${raw.slice(0, 2)}:${raw.slice(2, 4)}` : raw;
                    this._flush();
                }
                _flush() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    comps.filter(c => c.type === "seven-seg-4digit").forEach(seg => {
                        if (context.__onUpdateComponent) {
                            context.__onUpdateComponent(seg.id, { segText: this._text });
                        }
                    });
                }
            },
            __LedControl: class {
                constructor(_din = 11, _clk = 13, _cs = 10, _num = 1) {
                    this._rows = Array(8).fill(0);
                }
                shutdown(_addr = 0, _b = false) {}
                setIntensity(_addr = 0, _v = 8) {}
                clearDisplay(_addr = 0) {
                    this._rows = Array(8).fill(0);
                    this._flush();
                }
                setRow(_addr = 0, row = 0, val = 0) {
                    const r = Number(row);
                    if (r >= 0 && r < 8) this._rows[r] = Number(val) & 0xff;
                    this._flush();
                }
                setLed(_addr = 0, row = 0, col = 0, state = true) {
                    const r = Number(row);
                    const c = Number(col);
                    if (r >= 0 && r < 8 && c >= 0 && c < 8) {
                        if (state) this._rows[r] |= (1 << (7 - c));
                        else this._rows[r] &= ~(1 << (7 - c));
                        this._flush();
                    }
                }
                _flush() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    comps.filter(c => c.type === "led-matrix-max7219").forEach(mat => {
                        if (context.__onUpdateComponent) {
                            context.__onUpdateComponent(mat.id, { matrixRows: [...this._rows] });
                        }
                    });
                }
            },
            SD: {
                _files: {},
                begin(_cs = 10) { return true; },
                exists(name) { return Boolean(this._files[String(name)]); },
                open(name, _mode = 0) {
                    const fname = String(name || "log.txt");
                    if (!this._files[fname]) this._files[fname] = [];
                    const fileObj = {
                        print: (v) => { this._files[fname].push(String(v)); },
                        println: (v = "") => {
                            this._files[fname].push(String(v));
                            const comps = context.__getComponents ? context.__getComponents() : [];
                            comps.filter(c => c.type === "module-microsd").forEach(sd => {
                                if (context.__onUpdateComponent) {
                                    context.__onUpdateComponent(sd.id, { sdLogs: [...this._files[fname].slice(-50)] });
                                }
                            });
                        },
                        close: () => {}
                    };
                    return fileObj;
                }
            },
            __SoftwareSerial: class {
                constructor(rxPin = 10, txPin = 11) {
                    this.rxPin = rxPin;
                    this.txPin = txPin;
                    this.baud = 9600;
                    this._errLogged = false;
                }
                _checkWiring() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    const wires = context.__getWires ? context.__getWires() : [];
                    const bt = comps.find(c => c.type === "module-bluetooth");
                    if (!bt) return true;
                    const res = verifyBluetoothUartWiring(sessionBoardId, bt, this.rxPin, this.txPin, comps, wires);
                    if (!res.ok) {
                        if (!this._errLogged) {
                            this._errLogged = true;
                            context.Serial?.println?.(`[Bluetooth Error] ${res.reason}`);
                        }
                        return false;
                    }
                    return true;
                }
                begin(baud = 9600) {
                    this.baud = Number(baud) || 9600;
                    virtualBluetoothEngine.baudRate = this.baud;
                    this._checkWiring();
                }
                available() {
                    return this._checkWiring() ? virtualBluetoothEngine.available() : 0;
                }
                read() {
                    return this._checkWiring() ? virtualBluetoothEngine.readByte() : -1;
                }
                peek() {
                    return this._checkWiring() ? virtualBluetoothEngine.peekByte() : -1;
                }
                readString() {
                    return this._checkWiring() ? virtualBluetoothEngine.readString() : "";
                }
                readStringUntil(term = "\n") {
                    return this._checkWiring() ? virtualBluetoothEngine.readStringUntil(term) : "";
                }
                print(val = "") {
                    if (!this._checkWiring()) return 0;
                    const s = String(val != null ? val : "");
                    virtualBluetoothEngine.mcuTransmit(s, false);
                    return s.length;
                }
                println(val = "") {
                    if (!this._checkWiring()) return 0;
                    const s = String(val != null ? val : "");
                    virtualBluetoothEngine.mcuTransmit(s, true);
                    return s.length + 1;
                }
                write(byteOrStr) {
                    const s = typeof byteOrStr === "number" ? String.fromCharCode(byteOrStr) : String(byteOrStr ?? "");
                    return this.print(s);
                }
                listen() { return true; }
                isListening() { return true; }
            },
            __BluetoothSerial: class {
                begin(localName = "ESP32_TwinLab_BT") {
                    virtualBluetoothEngine.connectVirtual(String(localName || "ESP32_TwinLab_BT"));
                    return true;
                }
                end() { virtualBluetoothEngine.disconnect(); }
                available() { return virtualBluetoothEngine.available(); }
                read() { return virtualBluetoothEngine.readByte(); }
                peek() { return virtualBluetoothEngine.peekByte(); }
                readString() { return virtualBluetoothEngine.readString(); }
                readStringUntil(term = "\n") { return virtualBluetoothEngine.readStringUntil(term); }
                print(val = "") {
                    const s = String(val != null ? val : "");
                    virtualBluetoothEngine.mcuTransmit(s, false);
                    return s.length;
                }
                println(val = "") {
                    const s = String(val != null ? val : "");
                    virtualBluetoothEngine.mcuTransmit(s, true);
                    return s.length + 1;
                }
                write(byteOrStr) {
                    const s = typeof byteOrStr === "number" ? String.fromCharCode(byteOrStr) : String(byteOrStr ?? "");
                    return this.print(s);
                }
                connected() { return virtualBluetoothEngine.isConnected; }
                hasClient() { return virtualBluetoothEngine.isConnected; }
            },
            __DHT: class {
                begin() {}
                readTemperature() {
                    const comps = this.callbacks?.getComponents ? this.callbacks.getComponents() : (context.__getComponents ? context.__getComponents() : []);
                    const dht = (comps || []).find(c => c.type === "sensor-dht22");
                    return dht && dht.temperature != null ? Number(dht.temperature) : 24.0;
                }
                readHumidity() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    const dht = (comps || []).find(c => c.type === "sensor-dht22");
                    return dht && dht.humidity != null ? Number(dht.humidity) : 55.0;
                }
                computeHeatIndex(t, h) { return Number(t) + 0.05 * Number(h); }
            },
            __MFRC522: class {
                constructor() {
                    this._lastTap = 0;
                    this.uid = { size: 4, uidByte: [0xA1, 0xB2, 0xC3, 0xD4] };
                }
                PCD_Init() {}
                PICC_IsNewCardPresent() {
                    const comps = context.__getComponents ? context.__getComponents() : [];
                    const rfid = (comps || []).find(c => c.type === "rfid-rc522");
                    if (!rfid || !rfid.rfidTapAt) return false;
                    if (rfid.rfidTapAt > this._lastTap) {
                        this._lastTap = rfid.rfidTapAt;
                        const bytes = String(rfid.rfidUid || "A1:B2:C3:D4").split(/[:\s-]+/).map(h => parseInt(h, 16) || 0);
                        if (bytes.length >= 4) this.uid = { size: bytes.length, uidByte: bytes };
                        return true;
                    }
                    return false;
                }
                PICC_ReadCardSerial() { return true; }
                PICC_HaltA() {}
                PCD_StopCrypto1() {}
            },
            __TinyGPSPlus: class {
                constructor() {
                    const getGps = () => {
                        const comps = context.__getComponents ? context.__getComponents() : [];
                        return (comps || []).find(c => c.type === "gps-neo6m");
                    };
                    this.location = {
                        isValid: () => Boolean(getGps()),
                        lat: () => { const g = getGps(); return g && g.gpsLat != null ? Number(g.gpsLat) : 17.3850; },
                        lng: () => { const g = getGps(); return g && g.gpsLon != null ? Number(g.gpsLon) : 78.4867; }
                    };
                    this.satellites = {
                        isValid: () => Boolean(getGps()),
                        value: () => 8
                    };
                }
                encode() { return true; }
            },
            __getComponents: () => (this.callbacks.getComponents ? this.callbacks.getComponents() : []),
            __getWires: () => (this.callbacks.getWires ? this.callbacks.getWires() : []),
            __onUpdateComponent: (id, updates) => {
                if (this.callbacks.onUpdateComponent) {
                    this.callbacks.onUpdateComponent(id, updates);
                }
            },
            __digitalWrite: (pin, val) => {
                let p = String(pin).trim();
                if (/^GP/i.test(p)) {
                    p = p.replace(/^GP/i, "");
                }
                const v = val === 1 || val === "1" || val === true ? 1 : 0;
                this.pinStates[p] = v;

                if (isEsp8266) {
                    const up = p.toUpperCase();
                    if (espMap[up]) {
                        this.pinStates[espMap[up]] = v;
                    } else if (espRevMap[p]) {
                        this.pinStates[espRevMap[p]] = v;
                    }
                }

                const isD13 = this.pinStates["13"] === 1;
                const isD2 = this.pinStates["2"] === 1;
                const isGP25 = this.pinStates["25"] === 1;

                if (this.callbacks.onPinStateChange) {
                    this.callbacks.onPinStateChange(this.boardId, { ...this.pinStates }, isD13, isD2, isGP25, { ...this.pinModes });
                }
            },
            __digitalRead: (pin) => {
                return this.readPinHardwareLevel(pin);
            },
            __analogRead: (pin) => {
                const pStr = String(pin).trim();
                const comps = this.callbacks.getComponents ? this.callbacks.getComponents() : [];
                const tempSen = comps.find(c => c.type === "sensor-temp" || c.type === "sensor-temperature" || c.type === "sensor-tmp36");
                const photo = comps.find(c => c.type === "photoresistor");
                const soil = comps.find(c => c.type === "sensor-soil" || c.type === "sensor-soil-moisture");
                const mq2 = comps.find(c => c.type === "sensor-mq2");
                const flame = comps.find(c => c.type === "sensor-flame");
                const irLine = comps.find(c => c.type === "sensor-ir-line");
                const pot = comps.find(c => c.type === "potentiometer");

                if (flame && (pStr === "A4" || pStr === "4" || pStr === "35" || (!mq2 && !tempSen && !pot && !photo && !soil && !irLine))) {
                    const lvl = flame.flameLevel != null ? Number(flame.flameLevel) : 15;
                    return Math.min(1023, Math.max(0, Math.round(((100 - lvl) / 100) * 1023)));
                }
                if (irLine && (pStr === "A5" || pStr === "5" || pStr === "32" || (!mq2 && !tempSen && !pot && !photo && !soil && !flame))) {
                    return irLine.onBlackLine ? 920 : 120;
                }
                if (mq2 && (pStr === "A3" || pStr === "3" || pStr === "34" || (!tempSen && !pot && !photo && !soil))) {
                    const ppm = mq2.gasPpm != null ? Number(mq2.gasPpm) : 180;
                    return Math.min(1023, Math.max(0, Math.round((ppm / 1000) * 1023)));
                }

                if (tempSen && (pStr === "A0" || pStr === "0" || (!pot && !photo && !soil))) {
                    const temp = tempSen.temperature != null ? Number(tempSen.temperature) : 25;
                    const vOut = 0.5 + temp * 0.01;
                    return Math.min(1023, Math.max(0, Math.round((vOut / 5.0) * 1023)));
                }
                if (photo && (pStr === "A1" || pStr === "1" || (!pot && !soil))) {
                    const lux = photo.lux != null ? Number(photo.lux) : 50;
                    return Math.min(1023, Math.max(0, Math.round((lux / 100) * 960 + 25)));
                }
                if (soil && (pStr === "A2" || pStr === "2" || !pot)) {
                    const moisture = soil.moisture != null ? Number(soil.moisture) : 45;
                    return Math.min(1023, Math.max(0, Math.round((moisture / 100) * 1023)));
                }
                if (pot) {
                    const wiper = pot.wiperValue != null ? Number(pot.wiperValue) : 0.5;
                    return Math.round(wiper * 1023);
                }
                return 512;
            },
            __pinMode: (pin, mode) => {
                let p = String(pin).trim();
                if (/^GP/i.test(p)) p = p.replace(/^GP/i, "");
                if (isEsp8266) {
                    const up = p.toUpperCase();
                    if (espMap[up]) {
                        this.pinModes[espMap[up]] = mode;
                    }
                } else {
                    if (/^D/i.test(p)) p = p.replace(/^D/i, "");
                }
                this.pinModes[p] = mode;
                if (this.callbacks.onPinStateChange) {
                    this.callbacks.onPinStateChange(
                        this.boardId, 
                        { ...this.pinStates }, 
                        this.pinStates["13"] === 1, 
                        this.pinStates["2"] === 1, 
                        this.pinStates["25"] === 1, 
                        { ...this.pinModes }
                    );
                }
            },
            __serialBegin: (baud) => {
                const elapsed = ((Date.now() - this.simStartTime) / 1000).toFixed(2);
                if (this.callbacks.onSerialLog) {
                    this.callbacks.onSerialLog({
                        time: `${elapsed}s`,
                        type: "serial",
                        text: `[UART] Serial interface opened at ${baud} baud`
                    });
                }
            },
            __serialPrint: (msg) => {
                const text = String(msg != null ? msg : "");
                this.serialBuffer += text;
                if (this.serialBuffer.includes("\n")) {
                    const lines = this.serialBuffer.split("\n");
                    this.serialBuffer = lines.pop(); // keep trailing incomplete segment
                    lines.forEach(line => {
                        const elapsed = ((Date.now() - this.simStartTime) / 1000).toFixed(2);
                        if (this.callbacks.onSerialLog) {
                            this.callbacks.onSerialLog({
                                time: `${elapsed}s`,
                                type: "serial",
                                text: line
                            });
                        }
                    });
                } else {
                    if (this._serialFlushTimer) clearTimeout(this._serialFlushTimer);
                    this._serialFlushTimer = setTimeout(() => {
                        if (this.serialBuffer && this.callbacks.onSerialLog) {
                            const elapsed = ((Date.now() - this.simStartTime) / 1000).toFixed(2);
                            this.callbacks.onSerialLog({
                                time: `${elapsed}s`,
                                type: "serial",
                                text: this.serialBuffer
                            });
                            this.serialBuffer = "";
                        }
                    }, 120);
                }
                if (this.callbacks.onTxPulse) this.callbacks.onTxPulse();
            },
            __serialPrintln: (msg) => {
                if (this._serialFlushTimer) {
                    clearTimeout(this._serialFlushTimer);
                    this._serialFlushTimer = null;
                }
                const text = String(msg != null ? msg : "");
                const fullLine = this.serialBuffer + text;
                this.serialBuffer = "";
                const elapsed = ((Date.now() - this.simStartTime) / 1000).toFixed(2);
                if (this.callbacks.onSerialLog) {
                    this.callbacks.onSerialLog({
                        time: `${elapsed}s`,
                        type: "serial",
                        text: fullLine
                    });
                }
                if (this.callbacks.onTxPulse) this.callbacks.onTxPulse();
            },
            __runningRef: this.runningRef,
            millis: () => Date.now() - this.simStartTime,
            random: (min, max) => max === undefined ? Math.floor(Math.random() * (min || 1)) : Math.floor(min + Math.random() * (max - min)),
            randomSeed: (_seed) => {},
            map: (x, in_min, in_max, out_min, out_max) => (x - in_min) * (out_max - out_min) / (in_max - in_min) + out_min,
            constrain: (amt, low, high) => amt < low ? low : amt > high ? high : amt,
            sq: (x) => x * x,
            sqrt: Math.sqrt,
            abs: Math.abs,
            min: Math.min,
            max: Math.max,
            A0: "A0", A1: "A1", A2: "A2", A3: "A3", A4: "A4", A5: "A5",
            A6: "A6", A7: "A7", A8: "A8", A9: "A9", A10: "A10",
            A11: "A11", A12: "A12", A13: "A13", A14: "A14", A15: "A15",
            GP0: 0, GP1: 1, GP2: 2, GP3: 3, GP4: 4, GP5: 5, GP6: 6, GP7: 7,
            GP8: 8, GP9: 9, GP10: 10, GP11: 11, GP12: 12, GP13: 13, GP14: 14,
            GP15: 15, GP16: 16, GP17: 17, GP18: 18, GP19: 19, GP20: 20, GP21: 21,
            GP22: 22, GP23: 23, GP24: 24, GP25: 25, GP26: 26, GP27: 27, GP28: 28,
            D0: isEsp8266 ? 16 : 0,
            D1: isEsp8266 ? 5 : 1,
            D2: isEsp8266 ? 4 : 2,
            D3: isEsp8266 ? 0 : 3,
            D4: isEsp8266 ? 2 : 4,
            D5: isEsp8266 ? 14 : 5,
            D6: isEsp8266 ? 12 : 6,
            D7: isEsp8266 ? 13 : 7,
            D8: isEsp8266 ? 15 : 8,
            D9: isEsp8266 ? 3 : 9,
            D10: isEsp8266 ? 1 : 10,
            D11: 11,
            D12: 12,
            D13: 13
        };

        // MicroPython & Python Objects and Classes
        function PyPin(pinNum, mode = "OUTPUT", pull = null) {
            if (!(this instanceof PyPin)) {
                return new PyPin(pinNum, mode, pull);
            }
            let p = pinNum;
            if (typeof p === "string" && (p.toLowerCase() === "led" || p.toUpperCase() === "LED")) {
                p = builtinPin;
            }
            this.pin = String(p).replace(/^GP/i, "").trim();
            if (mode === "INPUT" || mode === 0 || mode === "IN" || mode === PyPin.IN) {
                this.mode = (pull === "PULL_UP" || pull === PyPin.PULL_UP) ? "INPUT_PULLUP" : "INPUT";
            } else {
                this.mode = "OUTPUT";
            }
            this.currentVal = 0;
            context.__pinMode(this.pin, this.mode);
        }
        PyPin.OUT = "OUTPUT";
        PyPin.IN = "INPUT";
        PyPin.PULL_UP = "INPUT_PULLUP";
        PyPin.PULL_DOWN = "INPUT";

        PyPin.prototype.value = function(v) {
            if (v === undefined) {
                return context.__digitalRead(this.pin);
            }
            const val = (v === 1 || v === true || v === "1") ? 1 : 0;
            this.currentVal = val;
            context.__digitalWrite(this.pin, val);
            return val;
        };
        PyPin.prototype.on = function() { return this.value(1); };
        PyPin.prototype.off = function() { return this.value(0); };
        PyPin.prototype.high = function() { return this.value(1); };
        PyPin.prototype.low = function() { return this.value(0); };
        PyPin.prototype.toggle = function() { return this.value(this.currentVal === 1 ? 0 : 1); };
        PyPin.prototype.init = function(mode, pull) {
            if (mode) {
                if (mode === "INPUT" || mode === 0 || mode === "IN" || mode === PyPin.IN) {
                    this.mode = (pull === "PULL_UP" || pull === PyPin.PULL_UP) ? "INPUT_PULLUP" : "INPUT";
                } else {
                    this.mode = "OUTPUT";
                }
            }
            context.__pinMode(this.pin, this.mode);
        };

        const pyTime = {
            sleep: async (s) => await context.__delay(Math.round((Number(s) || 0) * 1000)),
            sleep_ms: async (ms) => await context.__delay(Math.round(Number(ms) || 0)),
            sleep_us: async (us) => await context.__delayMicroseconds(Math.round(Number(us) || 0)),
            ticks_ms: () => Date.now(),
            ticks_us: () => Date.now() * 1000,
            ticks_diff: (t1, t2) => (Number(t1) || 0) - (Number(t2) || 0),
            time: () => Math.floor(Date.now() / 1000)
        };

        const pyPulse = async (pinObj, val, timeout = 30000) => {
            const p = pinObj?.pin != null ? pinObj.pin : pinObj;
            return await context.__pulseIn(p, val, timeout);
        };

        function PyI2cLcd(i2c, addr = 0x27, rows = 2, cols = 16) {
            if (!(this instanceof PyI2cLcd)) {
                return new PyI2cLcd(i2c, addr, rows, cols);
            }
            this.lcd = new context.__LiquidCrystal(addr, cols, rows);
            this.lcd.begin(cols, rows);
        }
        PyI2cLcd.prototype.putstr = function(str) { this.lcd.print(str); };
        PyI2cLcd.prototype.clear = function() { this.lcd.clear(); };
        PyI2cLcd.prototype.move_to = function(col, row) { this.lcd.setCursor(col, row); };
        PyI2cLcd.prototype.backlight_on = function() { this.lcd.backlight(); };
        PyI2cLcd.prototype.backlight_off = function() { this.lcd.noBacklight(); };

        function PyI2C(id, sda, scl, freq) {
            if (!(this instanceof PyI2C)) {
                return new PyI2C(id, sda, scl, freq);
            }
            this.id = id;
            this.sda = sda?.pin != null ? sda.pin : sda;
            this.scl = scl?.pin != null ? scl.pin : scl;
            this.freq = freq;
            this.lcd = new context.__LiquidCrystal(0x27, 16, 2);
            this.lcd.begin(16, 2);
            this._highNibble = null;
        }
        PyI2C.prototype.scan = function() {
            return [0x27];
        };
        PyI2C.prototype.writeto = function(addr, buf) {
            const bytes = Array.from(buf || []);
            for (const b of bytes) {
                const en = (b & 0x04) !== 0;
                const rs = (b & 0x01) !== 0;
                const nibble = (b & 0xF0);
                if (en) {
                    if (this._highNibble === null) {
                        this._highNibble = nibble;
                    } else {
                        const fullByte = this._highNibble | (nibble >> 4);
                        this._highNibble = null;
                        if (rs) {
                            this.lcd.write(fullByte);
                        } else {
                            if (fullByte === 0x01) this.lcd.clear();
                            else if (fullByte === 0x02) this.lcd.home();
                            else if ((fullByte & 0x80) !== 0) {
                                const col = (fullByte & 0x7F) % 16;
                                const row = fullByte >= 0xC0 ? 1 : 0;
                                this.lcd.setCursor(col, row);
                            }
                        }
                    }
                }
            }
        };
        PyI2C.prototype.readfrom = function(addr, nbytes) {
            return new Uint8Array(nbytes || 0);
        };
        PyI2C.prototype.writeto_mem = function(addr, memaddr, buf) {
            return this.writeto(addr, buf);
        };
        PyI2C.prototype.readfrom_mem = function(addr, memaddr, nbytes) {
            return new Uint8Array(nbytes || 0);
        };

        const arduinoRandom = (min, max) => max === undefined ? Math.floor(Math.random() * (min || 1)) : Math.floor(min + Math.random() * (max - min));
        const pyRandom = Object.assign(
            (min, max) => arduinoRandom(min, max),
            {
                randint: (a, b) => Math.floor(Math.random() * (Number(b) - Number(a) + 1)) + Number(a),
                choice: (arr) => arr[Math.floor(Math.random() * arr.length)],
                random: () => Math.random(),
                randrange: (start, stop, step = 1) => {
                    const range = [];
                    for (let i = start; i < stop; i += step) range.push(i);
                    return range[Math.floor(Math.random() * range.length)];
                }
            }
        );

        const pyLen = (obj) => {
            if (obj == null) return 0;
            if (typeof obj === "string" || Array.isArray(obj) || obj instanceof Uint8Array) return obj.length;
            if (typeof obj === "object") return Object.keys(obj).length;
            return 0;
        };

        const pyBytearray = (arg) => {
            if (Array.isArray(arg)) return new Uint8Array(arg);
            if (typeof arg === "number") return new Uint8Array(arg);
            return new Uint8Array(arg || []);
        };

        const pyOrd = (c) => (typeof c === "string" ? c.charCodeAt(0) : Number(c));
        const pyChr = (n) => String.fromCharCode(Number(n));
        const pyStr = (v) => String(v != null ? v : "");
        const pyInt = (v, base = 10) => parseInt(v, base) || 0;
        const pyFloat = (v) => parseFloat(v) || 0.0;

        class PyException extends Error {
            constructor(message) {
                super(message);
                this.name = "Exception";
            }
        }

        function PyADC(pin) {
            if (!(this instanceof PyADC)) return new PyADC(pin);
            let p = pin?.pin != null ? pin.pin : pin;
            this.pin = String(p).replace(/^GP/i, "").trim();
        }
        PyADC.prototype.read_u16 = function() {
            const raw10 = context.__analogRead(this.pin);
            return Math.min(65535, Math.round((raw10 / 1023) * 65535));
        };

        function PyPWM(pin) {
            if (!(this instanceof PyPWM)) return new PyPWM(pin);
            let p = pin?.pin != null ? pin.pin : pin;
            this.pin = String(p).replace(/^GP/i, "").trim();
        }
        PyPWM.prototype.freq = function(hz) { this.frequency = hz; };
        PyPWM.prototype.duty_u16 = function(val) {
            const duty8 = Math.max(0, Math.min(255, Math.round((Number(val) || 0) / 257)));
            context.__analogWrite(this.pin, duty8);
        };

        // CircuitPython Hardware Modules (board, digitalio, analogio, pwmio)
        const cpDirection = { OUTPUT: "OUTPUT", INPUT: "INPUT" };
        const cpPull = { UP: "PULL_UP", DOWN: "PULL_DOWN" };
        const cpBoard = new Proxy({
            LED: builtinPin,
            D13: "13",
            D2: "2",
            GP25: "25",
            A0: "A0",
            A1: "A1",
            A2: "A2",
            A3: "A3"
        }, {
            get(target, prop) {
                if (prop in target) return target[prop];
                if (typeof prop === "string") {
                    if (/^GP\d+$/i.test(prop)) return prop.slice(2);
                    if (/^D\d+$/i.test(prop)) return prop.slice(1);
                    if (/^IO\d+$/i.test(prop)) return prop.slice(2);
                    if (/^A\d+$/i.test(prop)) return prop.toUpperCase();
                }
                return prop;
            }
        });

        function CpDigitalInOut(pin) {
            if (!(this instanceof CpDigitalInOut)) return new CpDigitalInOut(pin);
            let p = pin?.pin != null ? pin.pin : pin;
            this.pin = String(p).replace(/^(?:GP|D|IO)/i, "").trim();
            this._direction = "INPUT";
            this._pull = null;
            this._value = false;
            context.__pinMode(this.pin, "INPUT");
        }
        Object.defineProperty(CpDigitalInOut.prototype, "direction", {
            get() { return this._direction; },
            set(dir) {
                this._direction = dir === "OUTPUT" ? "OUTPUT" : "INPUT";
                context.__pinMode(this.pin, this._direction === "INPUT" && this._pull === "PULL_UP" ? "INPUT_PULLUP" : this._direction);
            }
        });
        Object.defineProperty(CpDigitalInOut.prototype, "pull", {
            get() { return this._pull; },
            set(p) {
                this._pull = p;
                if (this._direction === "INPUT") {
                    context.__pinMode(this.pin, p === "PULL_UP" ? "INPUT_PULLUP" : "INPUT");
                }
            }
        });
        Object.defineProperty(CpDigitalInOut.prototype, "value", {
            get() {
                if (this._direction === "OUTPUT") return this._value;
                return Boolean(context.__digitalRead(this.pin));
            },
            set(v) {
                this._value = Boolean(v);
                context.__digitalWrite(this.pin, this._value ? 1 : 0);
            }
        });
        CpDigitalInOut.prototype.deinit = function() {};

        function CpAnalogIn(pin) {
            if (!(this instanceof CpAnalogIn)) return new CpAnalogIn(pin);
            let p = pin?.pin != null ? pin.pin : pin;
            this.pin = String(p).replace(/^(?:GP|D|IO)/i, "").trim();
        }
        Object.defineProperty(CpAnalogIn.prototype, "value", {
            get() {
                const raw10 = context.__analogRead(this.pin);
                return Math.min(65535, Math.round((raw10 / 1023) * 65535));
            }
        });

        function CpPWMOut(pin) {
            if (!(this instanceof CpPWMOut)) return new CpPWMOut(pin);
            let p = pin?.pin != null ? pin.pin : pin;
            this.pin = String(p).replace(/^(?:GP|D|IO)/i, "").trim();
            this._duty = 0;
        }
        Object.defineProperty(CpPWMOut.prototype, "duty_cycle", {
            get() { return this._duty; },
            set(val) {
                this._duty = Number(val) || 0;
                const duty8 = Math.max(0, Math.min(255, Math.round(this._duty / 257)));
                context.__analogWrite(this.pin, duty8);
            }
        });

        context.board = cpBoard;
        context.Direction = cpDirection;
        context.Pull = cpPull;
        context.DigitalInOut = CpDigitalInOut;
        context.digitalio = {
            DigitalInOut: CpDigitalInOut,
            Direction: cpDirection,
            Pull: cpPull
        };
        context.analogio = { AnalogIn: CpAnalogIn };
        context.pwmio = { PWMOut: CpPWMOut };

        function PySSD1306_I2C(w = 128, h = 64, _i2c = null, _addr = 0x3C) {
            if (!(this instanceof PySSD1306_I2C)) return new PySSD1306_I2C(w, h, _i2c, _addr);
            this._w = Number(w) || 128;
            this._h = Number(h) || 64;
            this._drv = new context.__Adafruit_SSD1306(this._w, this._h);
        }
        PySSD1306_I2C.prototype.fill = function(c = 0) {
            this._drv.clearDisplay();
            if (c) this._drv.fillRect(0, 0, this._w, this._h, c);
        };
        PySSD1306_I2C.prototype.text = function(str, x = 0, y = 0, c = 1) {
            this._drv.setTextSize(1);
            this._drv.setTextColor(c);
            this._drv.setCursor(x, y);
            this._drv.print(str);
        };
        PySSD1306_I2C.prototype.pixel = function(x, y, c = 1) { this._drv.drawPixel(x, y, c); };
        PySSD1306_I2C.prototype.line = function(x0, y0, x1, y1, c = 1) { this._drv.drawLine(x0, y0, x1, y1, c); };
        PySSD1306_I2C.prototype.hline = function(x, y, w, c = 1) { this._drv.drawFastHLine(x, y, w, c); };
        PySSD1306_I2C.prototype.vline = function(x, y, h, c = 1) { this._drv.drawFastVLine(x, y, h, c); };
        PySSD1306_I2C.prototype.rect = function(x, y, w, h, c = 1) { this._drv.drawRect(x, y, w, h, c); };
        PySSD1306_I2C.prototype.fill_rect = function(x, y, w, h, c = 1) { this._drv.fillRect(x, y, w, h, c); };
        PySSD1306_I2C.prototype.invert = function(inv) { this._drv.invertDisplay(inv); };
        PySSD1306_I2C.prototype.show = function() { this._drv.display(); };

        context.SSD1306_I2C = PySSD1306_I2C;
        context.ssd1306 = { SSD1306_I2C: PySSD1306_I2C };
        context.adafruit_ssd1306 = { SSD1306_I2C: PySSD1306_I2C };

        context.Pin = PyPin;
        context.I2C = PyI2C;
        context.time = pyTime;
        context.utime = pyTime;
        context.sleep = pyTime.sleep;
        context.sleep_ms = pyTime.sleep_ms;
        context.sleep_us = pyTime.sleep_us;
        context.time_pulse_us = pyPulse;
        context.I2cLcd = PyI2cLcd;
        context.ADC = PyADC;
        context.PWM = PyPWM;
        context.random = pyRandom;
        context.len = pyLen;
        context.bytearray = pyBytearray;
        context.ord = pyOrd;
        context.chr = pyChr;
        context.str = pyStr;
        context.int = pyInt;
        context.float = pyFloat;
        context.bool = (v) => Boolean(v);
        context.round = (n, digits = 0) => {
            const num = Number(n) || 0;
            const d = parseInt(digits, 10) || 0;
            if (d <= 0) return Math.round(num);
            const factor = Math.pow(10, d);
            return Math.round(num * factor) / factor;
        };
        context.abs = (n) => Math.abs(Number(n) || 0);
        context.min = (...args) => Math.min(...(args.length === 1 && Array.isArray(args[0]) ? args[0] : args));
        context.max = (...args) => Math.max(...(args.length === 1 && Array.isArray(args[0]) ? args[0] : args));
        context.sum = (arr) => (Array.isArray(arr) ? arr.reduce((a, b) => a + (Number(b) || 0), 0) : 0);
        context.range = (start, stop, step = 1) => {
            const s = stop === undefined ? 0 : Number(start);
            const e = stop === undefined ? Number(start) : Number(stop);
            const st = Number(step) || 1;
            const out = [];
            if (st > 0) for (let i = s; i < e; i += st) out.push(i);
            else if (st < 0) for (let i = s; i > e; i += st) out.push(i);
            return out;
        };
        context.Exception = PyException;
        context.machine = {
            Pin: PyPin,
            I2C: PyI2C,
            ADC: PyADC,
            PWM: PyPWM,
            time_pulse_us: pyPulse,
            time: pyTime,
            utime: pyTime
        };
        context.print = async (...args) => {
            const text = args.map(a => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ");
            await context.__serialPrintln(text);
        };

        // Virtual IoT, Wi-Fi & WebServer Simulation
        const self = this;
        context.WL_CONNECTED = 3;
        context.WL_DISCONNECTED = 6;
        context.WL_IDLE_STATUS = 0;
        context.WL_NO_SSID_AVAIL = 1;
        context.WL_SCAN_COMPLETED = 2;
        context.WL_CONNECT_FAILED = 4;
        context.WL_CONNECTION_LOST = 5;
        context.WL_NO_SHIELD = 255;

        context.WIFI_OFF = 0;
        context.WIFI_STA = 1;
        context.WIFI_AP = 2;
        context.WIFI_AP_STA = 3;
        context.WIFI_MODE_NULL = 0;
        context.WIFI_MODE_STA = 1;
        context.WIFI_MODE_AP = 2;
        context.WIFI_MODE_APSTA = 3;

        class IPAddress {
            constructor(...args) {
                if (args.length === 4) {
                    this.octets = args.map(Number);
                } else if (typeof args[0] === "string") {
                    this.octets = args[0].split(".").map(Number);
                } else {
                    this.octets = [192, 168, 1, 105];
                }
            }
            toString() {
                return this.octets.join(".");
            }
            [Symbol.toPrimitive]() {
                return this.octets.join(".");
            }
        }
        context.IPAddress = IPAddress;

        context.WiFi = {
            begin: (ssid, pass) => {
                const res = virtualIotEngine.connectWifi(ssid, pass, "STA");
                if (self.callbacks.onSerialLog) {
                    const elapsed = ((Date.now() - self.simStartTime) / 1000).toFixed(2);
                    self.callbacks.onSerialLog({
                        time: `${elapsed}s`,
                        type: "serial",
                        text: `[Wi-Fi] Connecting to "${res.ssid}"... Connected! IP: ${res.ip}`
                    });
                }
                return 3; // WL_CONNECTED
            },
            softAP: (ssid, pass) => {
                const res = virtualIotEngine.connectWifi(ssid, pass, "AP");
                if (self.callbacks.onSerialLog) {
                    const elapsed = ((Date.now() - self.simStartTime) / 1000).toFixed(2);
                    self.callbacks.onSerialLog({
                        time: `${elapsed}s`,
                        type: "serial",
                        text: `[Wi-Fi SoftAP] Access Point started: "${res.ssid}" (IP: ${res.ip})`
                    });
                }
                return true;
            },
            mode: (_m) => true,
            getMode: () => 3,
            isConnected: () => virtualIotEngine.wifiState.isConnected,
            config: () => true,
            setAutoConnect: () => true,
            setAutoReconnect: () => true,
            hostname: () => "twinlab-esp8266",
            setHostname: () => true,
            channel: () => 1,
            scanNetworks: () => ["TwinLab_Virtual_AP", "Home_IoT_5G"],
            SSID: () => virtualIotEngine.wifiState.ssid || "TwinLab_Virtual_AP",
            psk: () => virtualIotEngine.wifiState.password || "",
            BSSIDstr: () => virtualIotEngine.wifiState.mac,
            WIFI_OFF: 0,
            WIFI_STA: 1,
            WIFI_AP: 2,
            WIFI_AP_STA: 3,
            status: () => virtualIotEngine.wifiState.isConnected ? 3 : 6,
            localIP: () => ({
                toString: () => virtualIotEngine.wifiState.ip,
                [Symbol.toPrimitive]: () => virtualIotEngine.wifiState.ip
            }),
            softAPIP: () => ({
                toString: () => virtualIotEngine.wifiState.ip,
                [Symbol.toPrimitive]: () => virtualIotEngine.wifiState.ip
            }),
            macAddress: () => virtualIotEngine.wifiState.mac,
            RSSI: () => virtualIotEngine.wifiState.rssi,
            disconnect: () => virtualIotEngine.disconnectWifi()
        };

        class __WebServer {
            constructor(port = 80) {
                this.port = Number(port) || 80;
                this._currentReq = null;
                this._headers = {};
            }
            on(path, handler) {
                virtualIotEngine.registerRoute(path, async (req) => {
                    this._currentReq = req;
                    this._headers = {};
                    if (typeof handler === "function") {
                        await handler(req, this);
                    }
                    this._currentReq = null;
                });
            }
            sendHeader(name, value) {
                this._headers[name] = value;
                if (this._currentReq && typeof this._currentReq.sendHeader === "function") {
                    this._currentReq.sendHeader(name, value);
                }
            }
            async send(...args) {
                let resolvedCode = 200;
                let resolvedType = "text/html";
                let resolvedContent = "";

                if (args.length === 1) {
                    if (typeof args[0] === "number") {
                        resolvedCode = args[0];
                        resolvedType = "text/plain";
                        resolvedContent = "";
                    } else {
                        resolvedCode = 200;
                        resolvedType = "text/html";
                        resolvedContent = args[0];
                    }
                } else if (args.length === 2) {
                    if (typeof args[0] === "number") {
                        resolvedCode = args[0];
                        resolvedType = "text/plain";
                        resolvedContent = args[1];
                    } else {
                        resolvedCode = 200;
                        resolvedType = args[0];
                        resolvedContent = args[1];
                    }
                } else if (args.length >= 3) {
                    resolvedCode = args[0];
                    resolvedType = args[1];
                    resolvedContent = args[2];
                }

                if (resolvedContent && typeof resolvedContent.then === "function") {
                    resolvedContent = await resolvedContent;
                }

                if (this._currentReq && typeof this._currentReq.send === "function") {
                    await this._currentReq.send(resolvedCode, resolvedType, resolvedContent);
                }
                return virtualIotEngine.sendResponse(resolvedCode, resolvedType, resolvedContent, this._headers);
            }
            uri() {
                return this._currentReq?.path || "/";
            }
            method() {
                return this._currentReq?.method || "GET";
            }
            hasArg(name) {
                return this._currentReq?.query && name in this._currentReq.query;
            }
            arg(name) {
                const raw = String(this._currentReq?.query?.[name] ?? "");
                const s = new String(raw);
                s.toInt = () => parseInt(raw, 10) || 0;
                s.toFloat = () => parseFloat(raw) || 0;
                return s;
            }
            args() {
                return Object.keys(this._currentReq?.query || {}).length;
            }
            argName(i) {
                const keys = Object.keys(this._currentReq?.query || {});
                return keys[i] || "";
            }
            begin() {
                virtualIotEngine.startWebServer(this.port);
                if (self.callbacks.onSerialLog) {
                    const elapsed = ((Date.now() - self.simStartTime) / 1000).toFixed(2);
                    self.callbacks.onSerialLog({
                        time: `${elapsed}s`,
                        type: "serial",
                        text: `[HTTP Server] Listening on http://${virtualIotEngine.wifiState.ip}:${this.port}`
                    });
                }
            }
            handleClient() {
                // Cooperative loop tick
            }
        }
        context.__WebServer = __WebServer;
        context.WebServer = __WebServer;
        context.ESP8266WebServer = __WebServer;

        class __PubSubClient {
            constructor() {
                this.broker = "broker.twinlab.io";
                this.port = 1883;
                this.callback = null;
            }
            setServer(broker, port = 1883) {
                this.broker = broker;
                this.port = port;
                virtualIotEngine.mqtt.broker = broker;
                virtualIotEngine.mqtt.port = port;
                return this;
            }
            setCallback(fn) {
                this.callback = fn;
                return this;
            }
            connect(clientId) {
                const ok = virtualIotEngine.connectMqtt(clientId);
                if (ok && self.callbacks.onSerialLog) {
                    const elapsed = ((Date.now() - self.simStartTime) / 1000).toFixed(2);
                    self.callbacks.onSerialLog({
                        time: `${elapsed}s`,
                        type: "serial",
                        text: `[MQTT] Connected to ${this.broker}:${this.port} as '${clientId}'`
                    });
                }
                return ok;
            }
            connected() {
                return virtualIotEngine.mqtt.isConnected;
            }
            publish(topic, payload) {
                const str = String(payload != null ? payload : "");
                return virtualIotEngine.publishMqtt(topic, str);
            }
            subscribe(topic, cb) {
                return virtualIotEngine.subscribeMqtt(topic, cb || this.callback);
            }
            loop() {
                return true;
            }
        }
        context.__PubSubClient = __PubSubClient;
        context.PubSubClient = __PubSubClient;

        // MicroPython network module
        context.network = {
            STA_IF: 0,
            AP_IF: 1,
            WLAN: function(mode = 0) {
                return {
                    active: (state) => Boolean(state),
                    connect: (ssid, pass) => {
                        return virtualIotEngine.connectWifi(ssid, pass, mode === 1 ? "AP" : "STA");
                    },
                    isconnected: () => virtualIotEngine.wifiState.isConnected,
                    ifconfig: () => [virtualIotEngine.wifiState.ip, "255.255.255.0", "192.168.1.1", "8.8.8.8"],
                    disconnect: () => virtualIotEngine.disconnectWifi()
                };
            }
        };

        // Standard C & Arduino Standard Library Functions (sprintf, itoa, math, strings, interrupts)
        const sprintfImpl = (destOrFmt, ...args) => {
            let fmt = "";
            let valArgs = [];
            let target = null;
            if (typeof destOrFmt === "string") {
                fmt = destOrFmt;
                valArgs = args;
            } else {
                target = destOrFmt;
                fmt = String(args[0] ?? "");
                valArgs = args.slice(1);
            }
            let argIdx = 0;
            const formatted = fmt.replace(/%(-)?(0)?(\d+)?(?:\.(\d+))?([%diousxXfFeEgGcp])/g, (match, leftAlign, zeroPad, widthStr, precStr, spec) => {
                if (spec === "%") return "%";
                if (argIdx >= valArgs.length) return match;
                const val = valArgs[argIdx++];
                let res = "";
                switch (spec) {
                    case "d":
                    case "i":
                        res = String(parseInt(val, 10) || 0);
                        break;
                    case "u":
                        res = String(Math.abs(parseInt(val, 10) || 0));
                        break;
                    case "o":
                        res = (parseInt(val, 10) || 0).toString(8);
                        break;
                    case "x":
                        res = (parseInt(val, 10) || 0).toString(16).toLowerCase();
                        break;
                    case "X":
                        res = (parseInt(val, 10) || 0).toString(16).toUpperCase();
                        break;
                    case "f":
                    case "F": {
                        const prec = precStr != null ? parseInt(precStr, 10) : 6;
                        res = Number(val || 0).toFixed(prec);
                        break;
                    }
                    case "s":
                        res = String(val ?? "");
                        break;
                    case "c":
                        res = typeof val === "number" ? String.fromCharCode(val) : String(val).charAt(0);
                        break;
                    case "p":
                        res = "0x" + Number(val || 0).toString(16);
                        break;
                    default:
                        res = String(val);
                }
                const width = widthStr ? parseInt(widthStr, 10) : 0;
                if (res.length < width) {
                    const padChar = zeroPad && !leftAlign ? "0" : " ";
                    const padding = padChar.repeat(width - res.length);
                    res = leftAlign ? res + padding : padding + res;
                }
                return res;
            });
            if (target != null && typeof target === "object") {
                target.toString = () => formatted;
                target.valueOf = () => formatted;
            }
            return formatted;
        };

        context.sprintf = sprintfImpl;
        context.snprintf = (dest, size, fmt, ...args) => sprintfImpl(dest, fmt, ...args);
        context.printf = (fmt, ...args) => {
            const str = sprintfImpl(fmt, ...args);
            if (self.callbacks.onSerialLog) {
                const elapsed = ((Date.now() - self.simStartTime) / 1000).toFixed(2);
                self.callbacks.onSerialLog({ time: `${elapsed}s`, type: "serial", text: str });
            }
            return str.length;
        };

        // String conversions
        context.dtostrf = (val, width, prec) => (Number(val) || 0).toFixed(prec || 2);
        context.itoa = (val, buf, radix = 10) => (Number(val) || 0).toString(radix);
        context.ltoa = (val, buf, radix = 10) => (Number(val) || 0).toString(radix);
        context.utoa = (val, buf, radix = 10) => Math.abs(Number(val) || 0).toString(radix);
        context.atoi = (str) => parseInt(str, 10) || 0;
        context.atof = (str) => parseFloat(str) || 0.0;
        context.atol = (str) => parseInt(str, 10) || 0;

        // String & memory functions
        context.strlen = (str) => String(str || "").length;
        context.strcpy = (dest, src) => String(src || "");
        context.strncpy = (dest, src, n) => String(src || "").substring(0, n);
        context.strcat = (dest, src) => String(dest || "") + String(src || "");
        context.strcmp = (s1, s2) => String(s1).localeCompare(String(s2));
        context.strncmp = (s1, s2, n) => String(s1).substring(0, n).localeCompare(String(s2).substring(0, n));
        context.strstr = (h, n) => String(h).includes(n) ? String(n) : null;
        context.strchr = (s, c) => String(s).includes(typeof c === "number" ? String.fromCharCode(c) : c);
        context.memset = (dest, val, len) => dest;
        context.memcpy = (dest, src, len) => src;
        context.memcmp = () => 0;

        // Bitwise and math macros
        context.bitRead = (value, bit) => ((value >> bit) & 1);
        context.bitSet = (value, bit) => (value | (1 << bit));
        context.bitClear = (value, bit) => (value & ~(1 << bit));
        context.bitWrite = (value, bit, bitvalue) => (bitvalue ? (value | (1 << bit)) : (value & ~(1 << bit)));
        context.bit = (b) => (1 << b);
        context.lowByte = (w) => ((w) & 0xFF);
        context.highByte = (w) => (((w) >> 8) & 0xFF);
        context.radians = (deg) => ((deg) * Math.PI / 180.0);
        context.degrees = (rad) => ((rad) * 180.0 / Math.PI);
        context.pow = Math.pow;
        context.floor = Math.floor;
        context.ceil = Math.ceil;
        context.sin = Math.sin;
        context.cos = Math.cos;
        context.tan = Math.tan;

        // Timing & Interrupts
        context.micros = () => (Date.now() - self.simStartTime) * 1000;
        context.interrupts = () => {};
        context.noInterrupts = () => {};
        context.sei = () => {};
        context.cli = () => {};
        context.attachInterrupt = () => {};
        context.detachInterrupt = () => {};

        // Character utilities
        context.isAlpha = (c) => /^[a-zA-Z]$/.test(typeof c === "number" ? String.fromCharCode(c) : String(c));
        context.isAlphaNumeric = (c) => /^[a-zA-Z0-9]$/.test(typeof c === "number" ? String.fromCharCode(c) : String(c));
        context.isAscii = (c) => (typeof c === "number" ? c : String(c).charCodeAt(0)) <= 127;
        context.isWhitespace = (c) => /\s/.test(typeof c === "number" ? String.fromCharCode(c) : String(c));
        context.isDigit = (c) => /^[0-9]$/.test(typeof c === "number" ? String.fromCharCode(c) : String(c));
        context.isHexadecimalDigit = (c) => /^[0-9a-fA-F]$/.test(typeof c === "number" ? String.fromCharCode(c) : String(c));
        context.toUpperCase = (c) => String(c).toUpperCase();
        context.toLowerCase = (c) => String(c).toLowerCase();
        context.toupper = (c) => (typeof c === "string" ? c.toUpperCase() : String.fromCharCode(Number(c) || 0).toUpperCase());
        context.tolower = (c) => (typeof c === "string" ? c.toLowerCase() : String.fromCharCode(Number(c) || 0).toLowerCase());
        context.analogReadResolution = () => {};
        context.Serial = {
            available: () => 0,
            read: () => -1,
            flush: () => {},
            begin: context.__serialBegin,
            print: context.__serialPrint,
            println: context.__serialPrintln
        };
        // Arduino / STM32 Digital Constants (available in both global initializers & functions)
        context.HIGH = 1;
        context.LOW = 0;
        context.OUTPUT = "OUTPUT";
        context.INPUT = "INPUT";
        context.INPUT_PULLUP = "INPUT_PULLUP";

        // STM32 Nucleo Morpho Pin Constants
        ["PC5", "PC6", "PC8", "PC9", "PC13", "PB12", "PB13", "PB14", "PB15"].forEach((pName) => {
            context[pName] = pName;
        });

        // Hardware IO stubs
        context.tone = (pin, freq, duration) => {
            const p = String(pin).trim();
            context.__digitalWrite(p, 1);
            try { soundManager.startBuzzer(`tone_${this.boardId}_${p}`, freq || 880); } catch (_) {}
            if (duration && Number(duration) > 0) {
                const dur = Math.max(10, Number(duration));
                const t = setTimeout(() => {
                    this.activeTimeouts.delete(t);
                    context.__digitalWrite(p, 0);
                    try { soundManager.stopBuzzer(`tone_${this.boardId}_${p}`); } catch (_) {}
                }, dur);
                this.activeTimeouts.add(t);
            }
        };
        context.noTone = (pin) => {
            const p = String(pin).trim();
            context.__digitalWrite(p, 0);
            try { soundManager.stopBuzzer(`tone_${this.boardId}_${p}`); } catch (_) {}
        };
        context.shiftIn = () => 0;
        context.shiftOut = () => {};
        context.pulseIn = context.__pulseIn;
        context.pulseInLong = context.__pulseIn;

        // OLED / SSD1306 & I2C Wire Constants
        context.SSD1306_SWITCHCAPVCC = 0x02;
        context.SSD1306_EXTERNALVCC = 0x01;
        context.SSD1306_WHITE = 1;
        context.SSD1306_BLACK = 0;
        context.WHITE = 1;
        context.BLACK = 0;
        context.INVERSE = 2;
        context.Wire = {
            _txAddr: null,
            _checkAddr(addr) {
                const comps = context.__getComponents ? context.__getComponents() : [];
                const wires = context.__getWires ? context.__getWires() : [];
                const a = Number(addr);
                let target = null;
                if (a === 0x68 || a === 0x69) target = comps.find(c => c.type === "sensor-mpu6050");
                else if (a === 0x3c || a === 0x3d) target = comps.find(c => c.type?.startsWith("oled") && c.type !== "oled-spi");
                else if (a === 0x27 || a === 0x3f) target = comps.find(c => c.type?.startsWith("lcd"));
                if (!target) return false;
                return verifyI2cBus(sessionBoardId, sessionBoardType, target, comps, wires, context.__i2cPins).ok;
            },
            begin: (sda, scl) => {
                if (sda != null && scl != null) context.__i2cPins = { sda, scl };
            },
            beginTransmission: function(addr) { this._txAddr = addr; this._txBytes = []; },
            write: function(b) { (this._txBytes ??= []).push(b); return 1; },
            endTransmission: function() {
                if (this._txAddr == null) return 0;
                const ok = this._checkAddr(this._txAddr);
                const hexAddr = "0x" + Number(this._txAddr).toString(16).toUpperCase().padStart(2, "0");
                protocolBus.publishFrame({
                    protocol: "I2C",
                    sourceBoardId: sessionBoardId,
                    target: hexAddr,
                    summary: `${ok ? "ACK" : "NACK"} Write ${(this._txBytes || []).length}B to ${hexAddr}`
                });
                return ok ? 0 : 2;
            },
            requestFrom: function(addr, qty = 0) {
                return this._checkAddr(addr) ? Number(qty) || 0 : 0;
            },
            available: () => 0,
            read: () => 0
        };

        return context;
    }

    compileAndRun(sketchCode) {
        this.stop();
        protocolBus.registerBoard(this.boardId);
        this.isRunning = true;
        this.runningRef.current = true;
        this.simStartTime = Date.now();
        let pinpointSketchError = null;

        try {
            const builtinPin = this.getBuiltinLedPin();

            let code = sketchCode != null ? String(sketchCode) : "";
            code = code.replace(/\r\n/g, "\n");

            // Check if code is MicroPython / Python
            const isPythonCode = (
                /^\s*(?:import\s+|from\s+|def\s+|while\s+True\s*:|led\s*=\s*Pin\b|#)/m.test(code) ||
                code.includes("from machine import") ||
                code.includes("import machine") ||
                code.includes("import board") ||
                code.includes("from board import") ||
                code.includes("import digitalio") ||
                code.includes("DigitalInOut") ||
                code.includes("board.") ||
                code.includes("import time") ||
                code.includes("import utime") ||
                code.includes("from utime import") ||
                code.includes("from time import") ||
                code.includes("time_pulse_us") ||
                code.includes("Pin.OUT") ||
                code.includes("Pin.IN") ||
                code.includes("Pin(") ||
                code.includes("machine.Pin") ||
                code.includes("utime.") ||
                code.includes(".toggle()") ||
                code.includes(".value(") ||
                code.includes(".on()") ||
                code.includes(".off()") ||
                code.includes(".low()") ||
                code.includes(".high()") ||
                (code.includes("print(") && !code.includes("Serial.print")) ||
                ((this.boardType?.includes("pico") || this.boardType === "raspberry-pi") && !code.includes("void setup") && !code.includes("void loop") && !code.includes("int main"))
            ) && !code.includes("void setup") && !code.includes("void loop");

            if (isPythonCode) {
                const strippedPy = code.replace(/#.*$/gm, "").replace(/\s+/g, "");
                if (!strippedPy) return;

                const transpiledPyJs = this.transpilePython(code, builtinPin);
                const pyRunner = new Function(
                    "__context",
                    `
                    return (async function() {
                        const {
                            __delay,
                            __delayMicroseconds,
                            __pulseIn,
                            __digitalWrite,
                            __digitalRead,
                            __analogWrite,
                            __analogRead,
                            __pinMode,
                            __serialPrint,
                            __serialPrintln,
                            __runningRef,
                            Pin,
                            I2C,
                            time,
                            utime,
                            sleep,
                            sleep_ms,
                            sleep_us,
                            time_pulse_us,
                            I2cLcd,
                            machine,
                            board,
                            digitalio,
                            DigitalInOut,
                            Direction,
                            Pull,
                            analogio,
                            pwmio,
                            SSD1306_I2C,
                            ssd1306,
                            adafruit_ssd1306,
                            ADC,
                            PWM,
                            random,
                            len,
                            bytearray,
                            ord,
                            chr,
                            str,
                            int,
                            float,
                            bool,
                            round,
                            abs,
                            min,
                            max,
                            sum,
                            range,
                            Exception,
                            print
                        } = __context;

                        ${transpiledPyJs}
                    })();
                    `
                );

                const pyContext = this.createExecutionContext(builtinPin);
                pyRunner(pyContext).catch((err) => {
                    if (this.runningRef.current) {
                        console.warn("Python execution exception:", err.message);
                        if (this.callbacks.onSerialLog) {
                            this.callbacks.onSerialLog({
                                time: "ERR",
                                type: "warn",
                                text: `MicroPython error: ${err.message}`
                            });
                        }
                    }
                });

                return { success: true, message: "MicroPython script running!" };
            }

            // Normalize line endings and typography
            code = code.replace(/\r\n/g, "\n");
            // Normalize smart quotes and unicode spaces from web copy-pastes
            code = code
                .replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"')
                .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
                .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ");

            // Strip include directives and comments safely for clean transpilation (supports both <lib.h> and "lib.h")
            // Crucial: preserve // inside string literals (e.g. "http://192.168.1.105") and raw literals!
            const stripCommentsSafe = (src) => {
                return src.replace(/(R"([A-Za-z0-9_]*)\([\s\S]*?\)\2")|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(\/\*[\s\S]*?\*\/|\/\/[^\r\n]*)/g, (match, raw, tag, s1, s2, comm) => {
                    if (comm) {
                        return comm.startsWith("/*") ? "\n".repeat(comm.split("\n").length - 1) : "";
                    }
                    return match;
                });
            };

            // Preprocessor pass: evaluate #define / #ifdef / #ifndef / #else / #endif blocks cleanly
            const preprocessDirectives = (src) => {
                const activeMacros = new Set(["ARDUINO", "TWINLAB_SIM"]);
                if (this.boardType?.includes("esp32")) activeMacros.add("ESP32");
                if (this.boardType?.includes("esp8266")) activeMacros.add("ESP8266");
                if (this.boardType?.includes("stm32")) activeMacros.add("STM32");
                const stack = [];
                const outLines = [];
                for (const line of src.split("\n")) {
                    const trimmed = line.trim();
                    const defM = trimmed.match(/^#define\s+([A-Za-z0-9_]+)(?:\s+.*)?$/);
                    const ifdefM = trimmed.match(/^#ifdef\s+([A-Za-z0-9_]+)/);
                    const ifndefM = trimmed.match(/^#ifndef\s+([A-Za-z0-9_]+)/);
                    if (ifdefM) {
                        const parentActive = stack.every(s => s.active);
                        stack.push({ active: parentActive && activeMacros.has(ifdefM[1]), seenElse: false });
                        outLines.push("");
                        continue;
                    }
                    if (ifndefM) {
                        const parentActive = stack.every(s => s.active);
                        stack.push({ active: parentActive && !activeMacros.has(ifndefM[1]), seenElse: false });
                        outLines.push("");
                        continue;
                    }
                    if (/^#else\b/.test(trimmed) && stack.length > 0) {
                        const top = stack[stack.length - 1];
                        const parentActive = stack.slice(0, -1).every(s => s.active);
                        if (!top.seenElse) {
                            top.active = parentActive && !top.active;
                            top.seenElse = true;
                        }
                        outLines.push("");
                        continue;
                    }
                    if (/^#endif\b/.test(trimmed) && stack.length > 0) {
                        stack.pop();
                        outLines.push("");
                        continue;
                    }
                    const isActive = stack.every(s => s.active);
                    if (!isActive) {
                        outLines.push("");
                        continue;
                    }
                    if (defM) activeMacros.add(defM[1]);
                    outLines.push(line);
                }
                return outLines.join("\n");
            };

            const sanitizedCode = preprocessDirectives(stripCommentsSafe(code))
                .replace(/#include\s*["<][^">]+[">]/g, "")
                .replace(/#(?:pragma|elif)\b[^\n]*/g, "")
                .trim();

            // If empty sketch or blank template with no instructions, stay in quiet standby
            const strippedBody = sanitizedCode.replace(/\s+/g, "");
            if (!sanitizedCode || strippedBody === "" || strippedBody === "voidsetup(){}voidloop(){}") {
                return;
            }

            // Transform #define NAME VALUE
            const defines = {};
            const defineRegex = /#define\s+([A-Za-z0-9_]+)\s+([^\n]+)/g;
            let defMatch;
            while ((defMatch = defineRegex.exec(sanitizedCode)) !== null) {
                defines[defMatch[1]] = defMatch[2].trim();
            }

            // Helper function to extract all C++ functions (setup, loop, callbacks, route handlers, etc.)
            const extractAllFunctions = (source, rawSource) => {
                const fnRegex = /\b(?:void|int|float|double|long|bool|boolean|String|auto)\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*\{/g;
                const functions = [];
                let match;
                while ((match = fnRegex.exec(source)) !== null) {
                    const fnName = match[1];
                    const rawParams = match[2];
                    const startIndex = match.index + match[0].length;
                    let braceCount = 1;
                    let i = startIndex;
                    while (i < source.length && braceCount > 0) {
                        if (source[i] === '{') braceCount++;
                        else if (source[i] === '}') braceCount--;
                        i++;
                    }
                    const body = source.substring(startIndex, i - 1);
                    const full = source.substring(match.index, i);

                    // Compute approximate start line number in original code
                    const sourceSlice = rawSource ? rawSource.substring(0, rawSource.indexOf(fnName, match.index)) : "";
                    const startLine = sourceSlice ? sourceSlice.split("\n").length : 1;

                    functions.push({ name: fnName, params: rawParams, body, full, startLine });
                    fnRegex.lastIndex = i;
                }
                return functions;
            };

            const cleanParams = (paramsStr) => {
                if (!paramsStr || !paramsStr.trim()) return "";
                return paramsStr
                    .split(",")
                    .map(p => {
                        const trimmed = p.trim();
                        if (!trimmed) return "";
                        const paramMatch = trimmed.match(/(?:[A-Za-z0-9_]+(?:\s*\*)?\s+)+([A-Za-z0-9_]+)(?:\s*=\s*([^,]+))?$/);
                        if (paramMatch) {
                            return paramMatch[2] ? `${paramMatch[1]} = ${paramMatch[2]}` : paramMatch[1];
                        }
                        return trimmed;
                    })
                    .filter(Boolean)
                    .join(", ");
            };

            const allFunctions = extractAllFunctions(sanitizedCode, code);

            // Strip all function bodies so outsideCode only contains global variables and includes
            let outsideCode = sanitizedCode;
            allFunctions.forEach(f => {
                outsideCode = outsideCode.replace(f.full, "");
            });
            // Also strip #define lines from outsideCode
            outsideCode = outsideCode.replace(/#define\s+[^\n]+/g, "");

            // Extract variable declarations outside setup/loop
            // E.g. int counter = 0; float val = 1.0; const int trigPin = 9; const char* ssid = "...";
            const globalVarLines = [];

            // Support C++ enum declarations: enum Mode { IDLE, RUN = 2, STOP };
            const enumRegex = /\benum\s+(?:class\s+)?(?:[A-Za-z0-9_]+\s*)?\{([^}]+)\}\s*;/g;
            let enumMatch;
            while ((enumMatch = enumRegex.exec(outsideCode)) !== null) {
                let nextVal = 0;
                const items = enumMatch[1].split(",").map(x => x.trim()).filter(Boolean);
                items.forEach(item => {
                    const eqM = item.match(/^([A-Za-z0-9_]+)\s*=\s*(.+)$/);
                    if (eqM) {
                        const parsed = Number(eqM[2]);
                        nextVal = Number.isFinite(parsed) ? parsed : nextVal;
                        globalVarLines.push(`const ${eqM[1]} = ${eqM[2]};`);
                        nextVal += 1;
                    } else if (/^[A-Za-z0-9_]+$/.test(item)) {
                        globalVarLines.push(`const ${item} = ${nextVal};`);
                        nextVal += 1;
                    }
                });
            }

            // Support C++ struct definitions: struct Point { int x; float y; };
            const structNames = [];
            const structRegex = /\bstruct\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}\s*;/g;
            let stMatch;
            while ((stMatch = structRegex.exec(outsideCode)) !== null) {
                const sName = stMatch[1];
                structNames.push(sName);
                const fields = stMatch[2]
                    .split(";")
                    .map(f => f.trim())
                    .filter(Boolean)
                    .map(f => {
                        const fm = f.match(/([A-Za-z0-9_]+)(?:\s*=\s*([^;]+))?$/);
                        return fm ? { name: fm[1], def: fm[2] ? fm[2].trim() : "0" } : null;
                    })
                    .filter(Boolean);
                const ctorParams = fields.map((f, idx) => `a${idx} = ${f.def}`).join(", ");
                const ctorAssigns = fields.map((f, idx) => `this.${f.name} = a${idx};`).join(" ");
                globalVarLines.push(`class ${sName} { constructor(${ctorParams}) { ${ctorAssigns} } }`);
            }
            if (structNames.length > 0) {
                const stInstRegex = new RegExp(`\\b(?:${structNames.join("|")})\\s+([A-Za-z0-9_]+)(?:\\s*=\\s*\\{([^}]*)\\})?\\s*;`, "g");
                let instM;
                while ((instM = stInstRegex.exec(outsideCode)) !== null) {
                    const typeName = instM[0].trim().split(/\s+/)[0];
                    const args = instM[2] ? instM[2].trim() : "";
                    globalVarLines.push(`let ${instM[1]} = new ${typeName}(${args});`);
                }
            }
            const varRegex = /(?:(?:const\s+)?(?:unsigned\s+long|unsigned\s+int|int|float|double|long|byte|bool|boolean|char(?:\s*\*|\s*\[\s*\d*\s*\])?|String|auto)\s+([A-Za-z0-9_]+)(?:\s*\[\s*\d*\s*\])?(?:\s*(?:PROGMEM\s*)?=\s*([^;]+))?;)/g;
            let vMatch;
            while ((vMatch = varRegex.exec(outsideCode)) !== null) {
                const varName = vMatch[1];
                let initVal = vMatch[2] ? vMatch[2].trim() : "0";
                // Handle raw string literals e.g. R"rawliteral(...)rawliteral"
                const rawMatch = initVal.match(/R"([A-Za-z0-9_]*)\(([\s\S]*?)\)\1"/);
                if (rawMatch) {
                    initVal = JSON.stringify(rawMatch[2]);
                } else if (initVal.startsWith("{") && initVal.endsWith("}")) {
                    initVal = "[" + initVal.slice(1, -1) + "]";
                }
                globalVarLines.push(`let ${varName} = ${initVal};`);
            }

            // Extract global Servo / ESP32Servo instances (single or comma-separated)
            const servoRegex = /\b(?:ESP32Servo|Servo)\s+([A-Za-z0-9_]+(?:\s*,\s*[A-Za-z0-9_]+)*)\s*;/g;
            let srvMatch;
            while ((srvMatch = servoRegex.exec(outsideCode)) !== null) {
                srvMatch[1].split(",").map(v => v.trim()).filter(Boolean).forEach(name => {
                    globalVarLines.push(`let ${name} = new __Servo();`);
                });
            }

            // Extract global LiquidCrystal & LiquidCrystal_I2C instances
            const lcdRegex = /\b(?:LiquidCrystal_I2C|LiquidCrystal)\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*;/g;
            let lcdMatch;
            while ((lcdMatch = lcdRegex.exec(outsideCode)) !== null) {
                const varName = lcdMatch[1];
                const args = lcdMatch[2] ? lcdMatch[2].trim() : "0x27, 16, 2";
                globalVarLines.push(`let ${varName} = new __LiquidCrystal(${args});`);
            }

            // Extract global OLED (Adafruit_SSD1306 / SSD1306Wire) instances
            const oledRegex = /\b(?:Adafruit_SSD1306|SSD1306Wire|SSD1306)\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g;
            let oledMatch;
            while ((oledMatch = oledRegex.exec(outsideCode)) !== null) {
                globalVarLines.push(`let ${oledMatch[1]} = new __Adafruit_SSD1306(128, 64);`);
            }

            // Extract global NeoPixel (Adafruit_NeoPixel) instances
            const neoRegex = /\bAdafruit_NeoPixel\s+([A-Za-z0-9_]+)(?:\s*\(([^)]*)\))?\s*;/g;
            let neoMatch;
            while ((neoMatch = neoRegex.exec(outsideCode)) !== null) {
                const args = neoMatch[2] ? neoMatch[2].trim() : "12, 6";
                globalVarLines.push(`let ${neoMatch[1]} = new __Adafruit_NeoPixel(${args});`);
            }

            // Extract global DHT, MFRC522, TinyGPSPlus instances
            const dhtRegex = /\bDHT\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g;
            let dhtM;
            while ((dhtM = dhtRegex.exec(outsideCode)) !== null) globalVarLines.push(`let ${dhtM[1]} = new __DHT();`);
            const rfidRegex = /\bMFRC522\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g;
            let rfidM;
            while ((rfidM = rfidRegex.exec(outsideCode)) !== null) globalVarLines.push(`let ${rfidM[1]} = new __MFRC522();`);
            const gpsRegex = /\bTinyGPSPlus\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g;
            let gpsM;
            while ((gpsM = gpsRegex.exec(outsideCode)) !== null) globalVarLines.push(`let ${gpsM[1]} = new __TinyGPSPlus();`);

            // Extract global TM1637Display instances
            const tmRegex = /\bTM1637Display\s+([A-Za-z0-9_]+)(?:\s*\(([^)]*)\))?\s*;/g;
            let tmMatch;
            while ((tmMatch = tmRegex.exec(outsideCode)) !== null) {
                const args = tmMatch[2] ? tmMatch[2].trim() : "2, 3";
                globalVarLines.push(`let ${tmMatch[1]} = new __TM1637Display(${args});`);
            }

            // Extract global LedControl (MAX7219) instances
            const lcRegex = /\bLedControl\s+([A-Za-z0-9_]+)(?:\s*\(([^)]*)\))?\s*;/g;
            let lcMatch;
            while ((lcMatch = lcRegex.exec(outsideCode)) !== null) {
                const args = lcMatch[2] ? lcMatch[2].trim() : "11, 13, 10, 1";
                globalVarLines.push(`let ${lcMatch[1]} = new __LedControl(${args});`);
            }

            // Extract global SoftwareSerial & BluetoothSerial instances
            const ssRegex = /\bSoftwareSerial\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*;/g;
            let ssMatch;
            while ((ssMatch = ssRegex.exec(outsideCode)) !== null) {
                const args = ssMatch[2] ? ssMatch[2].trim() : "10, 11";
                globalVarLines.push(`let ${ssMatch[1]} = new __SoftwareSerial(${args});`);
            }
            const btRegex = /\bBluetoothSerial\s+([A-Za-z0-9_]+)\s*;/g;
            let btMatch;
            while ((btMatch = btRegex.exec(outsideCode)) !== null) {
                globalVarLines.push(`let ${btMatch[1]} = new __BluetoothSerial();`);
            }

            // Extract global WebServer instances: WebServer server(80);
            const serverRegex = /\b(?:WebServer|ESP8266WebServer|WiFiServer)\s+([A-Za-z0-9_]+)(?:\s*\(\s*(\d+)?\s*\))?\s*;/g;
            let srvWbMatch;
            while ((srvWbMatch = serverRegex.exec(outsideCode)) !== null) {
                const port = srvWbMatch[2] || "80";
                globalVarLines.push(`let ${srvWbMatch[1]} = new __WebServer(${port});`);
            }

            // Extract global PubSubClient / MQTT instances: PubSubClient client(espClient);
            const mqttRegex = /\b(?:PubSubClient|MQTTClient)\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g;
            let mqttMatch;
            while ((mqttMatch = mqttRegex.exec(outsideCode)) !== null) {
                globalVarLines.push(`let ${mqttMatch[1]} = new __PubSubClient();`);
            }

            // Extract WiFiClient instances: WiFiClient espClient;
            const wifiClientRegex = /\bWiFiClient\s+([A-Za-z0-9_]+)\s*;/g;
            let wcMatch;
            while ((wcMatch = wifiClientRegex.exec(outsideCode)) !== null) {
                globalVarLines.push(`let ${wcMatch[1]} = {};`);
            }

            // Helper to clean statements inside function bodies
            const cleanBody = (bodyStr) => {
                let s = bodyStr;

                // Handle C++ raw string literals e.g. R"rawliteral(...)rawliteral"
                s = s.replace(/R"([A-Za-z0-9_]*)\(([\s\S]*?)\)\1"/g, (match, tag, content) => {
                    return JSON.stringify(content);
                });

                // Handle C++ lambdas e.g. []() { ... } or [&]() { ... }
                s = s.replace(/\[\s*[&=]?\s*\]\s*\(([^)]*)\)\s*\{/g, "async ($1) => {");

                // Handle array declarations inside functions e.g. char msg[50]; or int arr[4] = {1, 2, 3, 4};
                s = s.replace(/\b(?:const\s+)?(?:int|float|double|long|unsigned\s+int|byte|bool|boolean|char(?:\s*\*)?|String|auto)\s+([A-Za-z0-9_]+)\s*\[\s*(\d*)\s*\](?:\s*=\s*([^;]+))?\s*;/g, (match, varName, size, initVal) => {
                    if (initVal) {
                        let cleanInit = initVal.trim();
                        if (cleanInit.startsWith("{") && cleanInit.endsWith("}")) {
                            cleanInit = "[" + cleanInit.slice(1, -1) + "]";
                        }
                        return `let ${varName} = ${cleanInit};`;
                    }
                    return `let ${varName} = [];`;
                });

                // Replace C++ types inside functions
                s = s.replace(/\b(?:const\s+)?(?:unsigned\s+long|unsigned\s+int|int|float|double|long|byte|bool|boolean|char(?:\s*\*?)?|String|auto)\s+/g, "let ");
                // Strip C-style casts e.g. (char)payload[0], (unsigned long)x, (int)x, (float)v
                s = s.replace(/\((?:unsigned\s+long|unsigned\s+int|unsigned\s+char|char|int|float|double|long|byte|bool|boolean|uint8_t|uint16_t|uint32_t)\)\s*/g, "");
                s = s.replace(/\b(?:ESP32Servo|Servo)\s+([A-Za-z0-9_]+(?:\s*,\s*[A-Za-z0-9_]+)*)\s*;/g, (_, list) =>
                    list.split(",").map(v => v.trim()).filter(Boolean).map(name => `let ${name} = new __Servo();`).join(" ")
                );
                s = s.replace(/\bDHT\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g, "let $1 = new __DHT();");
                s = s.replace(/\bMFRC522\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g, "let $1 = new __MFRC522();");
                s = s.replace(/\bTinyGPSPlus\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g, "let $1 = new __TinyGPSPlus();");
                s = s.replace(/\b(?:LiquidCrystal_I2C|LiquidCrystal)\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*;/g, "let $1 = new __LiquidCrystal($2);");
                s = s.replace(/\b(?:WebServer|ESP8266WebServer|WiFiServer)\s+([A-Za-z0-9_]+)(?:\s*\(\s*(\d+)?\s*\))?\s*;/g, "let $1 = new __WebServer($2 || 80);");
                s = s.replace(/\b(?:PubSubClient|MQTTClient)\s+([A-Za-z0-9_]+)(?:\s*\([^)]*\))?\s*;/g, "let $1 = new __PubSubClient();");
                s = s.replace(/\bWiFiClient\s+([A-Za-z0-9_]+)\s*;/g, "let $1 = {};");

                // Replace constants
                s = s.replace(/\bLED_BUILTIN\b/g, String(builtinPin));
                s = s.replace(/\bHIGH\b/g, "1");
                s = s.replace(/\bLOW\b/g, "0");
                s = s.replace(/\bOUTPUT\b/g, '"OUTPUT"');
                s = s.replace(/\bINPUT\b/g, '"INPUT"');
                s = s.replace(/\bINPUT_PULLUP\b/g, '"INPUT_PULLUP"');

                // Replace GP0..GP28 pins (Raspberry Pi Pico) e.g. GP25 -> 25
                s = s.replace(/\bGP([0-9]|1[0-9]|2[0-8])\b/gi, "$1");

                // Replace defines
                for (const [k, v] of Object.entries(defines)) {
                    s = s.replace(new RegExp(`\\b${k}\\b`, "g"), v);
                }

                // Helper to replace function calls with balanced parentheses (supports nested function calls & strings)
                const replaceBalancedCall = (sourceStr, callRegex, replacementFn) => {
                    let result = "";
                    let lastIndex = 0;
                    let match;
                    callRegex.lastIndex = 0;
                    while ((match = callRegex.exec(sourceStr)) !== null) {
                        result += sourceStr.substring(lastIndex, match.index);
                        const startIndex = match.index + match[0].length;
                        let depth = 1;
                        let i = startIndex;
                        let inString = false;
                        let quoteChar = "";

                        while (i < sourceStr.length && depth > 0) {
                            const char = sourceStr[i];
                            const prevChar = sourceStr[i - 1];

                            if (!inString) {
                                if (char === '"' || char === "'") {
                                    inString = true;
                                    quoteChar = char;
                                } else if (char === '(') {
                                    depth++;
                                } else if (char === ')') {
                                    depth--;
                                }
                            } else {
                                if (char === quoteChar && prevChar !== '\\') {
                                    inString = false;
                                }
                            }
                            i++;
                        }

                        const args = sourceStr.substring(startIndex, i - 1);
                        result += replacementFn(args, match);
                        lastIndex = i;
                        callRegex.lastIndex = i;
                    }
                    result += sourceStr.substring(lastIndex);
                    return result;
                };

                // Replace delay(ms) with await __delay(ms)
                s = replaceBalancedCall(s, /\bdelay\s*\(/g, (args) => `await __delay(${args})`);
                s = replaceBalancedCall(s, /\bdelayMicroseconds\s*\(/g, (args) => `await __delayMicroseconds(${args})`);

                // Replace pulseIn(...) with await __pulseIn(...)
                s = replaceBalancedCall(s, /\bpulseIn\s*\(/g, (args) => `await __pulseIn(${args})`);

                // Replace Serial.println(...) with await __serialPrintln(...)
                s = replaceBalancedCall(s, /\bSerial\.println\s*\(/g, (args) => `await __serialPrintln(${args})`);

                // Replace Serial.print(...) with await __serialPrint(...)
                s = replaceBalancedCall(s, /\bSerial\.print\s*\(/g, (args) => `await __serialPrint(${args})`);

                // Replace digitalWrite(...) with __digitalWrite(...)
                s = replaceBalancedCall(s, /\bdigitalWrite\s*\(/g, (args) => `__digitalWrite(${args})`);

                // Replace digitalRead(...) with __digitalRead(...)
                s = replaceBalancedCall(s, /\bdigitalRead\s*\(/g, (args) => `__digitalRead(${args})`);

                // Replace analogWrite(...) with __analogWrite(...)
                s = replaceBalancedCall(s, /\banalogWrite\s*\(/g, (args) => `__analogWrite(${args})`);

                // Replace analogRead(...) with __analogRead(...)
                s = replaceBalancedCall(s, /\banalogRead\s*\(/g, (args) => `__analogRead(${args})`);

                // Replace pinMode(...) with __pinMode(...)
                s = replaceBalancedCall(s, /\bpinMode\s*\(/g, (args) => `__pinMode(${args})`);

                // Replace Serial.begin(...) with __serialBegin(...)
                s = replaceBalancedCall(s, /\bSerial\.begin\s*\(/g, (args) => `__serialBegin(${args})`);

                // Transform sprintf(buf, ...) -> buf = sprintf(buf, ...)
                s = s.replace(/\bsprintf\s*\(\s*([A-Za-z0-9_]+)\s*,\s*/g, "$1 = sprintf($1, ");
                // Transform snprintf(buf, size, ...) -> buf = snprintf(buf, size, ...)
                s = s.replace(/\bsnprintf\s*\(\s*([A-Za-z0-9_]+)\s*,\s*[^,]+,\s*/g, "$1 = snprintf($1, ");
                // Transform dtostrf(val, width, prec, buf) -> buf = dtostrf(...)
                s = s.replace(/\bdtostrf\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([A-Za-z0-9_]+)\s*\)/g, "$4 = dtostrf($1, $2, $3, $4)");
                // Transform itoa(val, buf, radix) -> buf = itoa(...)
                s = s.replace(/\bitoa\s*\(\s*([^,]+)\s*,\s*([A-Za-z0-9_]+)\s*(?:,\s*([^)]+))?\s*\)/g, (m, v, b, r) => `${b} = itoa(${v}, ${b}, ${r || 10})`);
                // Transform yield() -> await __delay(1)
                s = s.replace(/\byield\s*\(\s*\)/g, "await __delay(1)");

                // Escape any unescaped raw newlines inside string literals so JS doesn't throw SyntaxError
                s = s.replace(/"([^"\\]*(?:\\.[^"\\]*)*)"/g, (match, content) => {
                    return '"' + content.replace(/\r?\n/g, "\\n") + '"';
                });

                return s;
            };

            // Build custom functions (e.g. callback, handleRoot, handleLedOn, etc.)
            const customFunctionObjects = allFunctions
                .filter(f => f.name !== "setup" && f.name !== "loop")
                .map(f => {
                    const jsParams = cleanParams(f.params);
                    const jsBody = cleanBody(f.body);
                    return {
                        name: f.name,
                        rawBody: f.body,
                        startLine: f.startLine,
                        jsParams,
                        jsBody,
                        fullDeclaration: `async function ${f.name}(${jsParams}) {\n${jsBody}\n}`
                    };
                });

            const customFunctionLines = customFunctionObjects.map(f => f.fullDeclaration);

            const setupFn = allFunctions.find(f => f.name === "setup");
            const loopFn = allFunctions.find(f => f.name === "loop");
            const transformedSetup = cleanBody(setupFn ? setupFn.body : "");
            const transformedLoop = cleanBody(loopFn ? loopFn.body : "");

            // Helper to pinpoint exact line number of compilation / syntax errors
            pinpointSketchError = () => {
                const origLines = code.split(/\r?\n/);

                // 1. Check global variables
                for (const gLine of globalVarLines) {
                    try {
                        new Function(gLine);
                    } catch (e) {
                        const varName = gLine.replace(/^let\s+/, "").split(/[=[\s;]/)[0].trim();
                        const foundIdx = origLines.findIndex(l => l.includes(varName));
                        return {
                            line: foundIdx !== -1 ? foundIdx + 1 : 1,
                            snippet: foundIdx !== -1 ? origLines[foundIdx].trim() : gLine,
                            message: e.message
                        };
                    }
                }

                // 2. Check each custom function individually
                for (const f of customFunctionObjects) {
                    try {
                        new Function(f.fullDeclaration);
                    } catch (fnErr) {
                        const bodyLines = f.rawBody.split(/\r?\n/);
                        for (let i = 0; i < bodyLines.length; i++) {
                            const trimmed = cleanBody(bodyLines[i]).trim();
                            if (!trimmed || trimmed === "{" || trimmed === "}" || trimmed.startsWith("//")) continue;
                            let testStmt = trimmed;
                            if (/^(?:if|while|for|else|switch)\b/.test(trimmed) || trimmed.endsWith("{")) {
                                testStmt = trimmed + "\n}";
                            }
                            try {
                                new Function(`async function _stmt() {\n${testStmt}\n}`);
                            } catch (stmtErr) {
                                if (!stmtErr.message.includes("Unexpected end of input")) {
                                    return {
                                        line: f.startLine + i,
                                        snippet: bodyLines[i].trim(),
                                        message: stmtErr.message
                                    };
                                }
                            }
                        }
                        return {
                            line: f.startLine || 1,
                            snippet: origLines[(f.startLine || 1) - 1]?.trim() || f.name,
                            message: fnErr.message
                        };
                    }
                }

                // 3. Check setup function
                try {
                    new Function(`async function setup() {\n${transformedSetup}\n}`);
                } catch (setupErr) {
                    const setupStart = origLines.findIndex(l => /\bvoid\s+setup\s*\(/.test(l));
                    const setupLineOffset = setupStart !== -1 ? setupStart + 1 : 1;
                    const bodyLines = (setupFn ? setupFn.body : "").split(/\r?\n/);
                    for (let i = 0; i < bodyLines.length; i++) {
                        const cleaned = cleanBody(bodyLines[i]).trim();
                        if (!cleaned || cleaned === "{" || cleaned === "}" || cleaned.startsWith("//")) continue;
                        let testStmt = cleaned;
                        if (/^(?:if|while|for|else|switch)\b/.test(cleaned) || cleaned.endsWith("{")) {
                            testStmt = cleaned + "\n}";
                        }
                        try {
                            new Function(`async function _stmt() {\n${testStmt}\n}`);
                        } catch (lineErr) {
                            if (!lineErr.message.includes("Unexpected end of input")) {
                                return {
                                    line: setupLineOffset + i + 1,
                                    snippet: bodyLines[i].trim(),
                                    message: lineErr.message
                                };
                            }
                        }
                    }
                    return {
                        line: setupLineOffset,
                        snippet: origLines[setupLineOffset - 1]?.trim() || "void setup()",
                        message: setupErr.message
                    };
                }

                // 4. Check loop function
                try {
                    new Function(`async function loop() {\n${transformedLoop}\n}`);
                } catch (loopErr) {
                    const loopStart = origLines.findIndex(l => /\bvoid\s+loop\s*\(/.test(l));
                    const loopLineOffset = loopStart !== -1 ? loopStart + 1 : 1;
                    const bodyLines = (loopFn ? loopFn.body : "").split(/\r?\n/);
                    for (let i = 0; i < bodyLines.length; i++) {
                        const cleaned = cleanBody(bodyLines[i]).trim();
                        if (!cleaned || cleaned === "{" || cleaned === "}" || cleaned.startsWith("//")) continue;
                        let testStmt = cleaned;
                        if (/^(?:if|while|for|else|switch)\b/.test(cleaned) || cleaned.endsWith("{")) {
                            testStmt = cleaned + "\n}";
                        }
                        try {
                            new Function(`async function _stmt() {\n${testStmt}\n}`);
                        } catch (lineErr) {
                            if (!lineErr.message.includes("Unexpected end of input")) {
                                return {
                                    line: loopLineOffset + i + 1,
                                    snippet: bodyLines[i].trim(),
                                    message: lineErr.message
                                };
                            }
                        }
                    }
                    return {
                        line: loopLineOffset,
                        snippet: origLines[loopLineOffset - 1]?.trim() || "void loop()",
                        message: loopErr.message
                    };
                }

                // 5. Fallback line scan across all source lines
                for (let i = 0; i < origLines.length; i++) {
                    const trimmed = origLines[i].trim();
                    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*")) continue;
                    // Check for invalid tokens or unterminated quotes
                    const quotes = (trimmed.match(/"/g) || []).length;
                    if (quotes % 2 !== 0 && !trimmed.includes('\\"')) {
                        return {
                            line: i + 1,
                            snippet: trimmed,
                            message: "Unterminated string token"
                        };
                    }
                    if (trimmed.startsWith("#") && !trimmed.startsWith("#define") && !trimmed.startsWith("#include")) {
                        return {
                            line: i + 1,
                            snippet: trimmed,
                            message: `Invalid preprocessor token '${trimmed}'`
                        };
                    }
                }

                return null;
            };

            // Construct sandbox execution function
            let runtimeRunner;
            const functionString = `
                return (async function() {
                    const {
                        __delay,
                        __delayMicroseconds,
                        __pulseIn,
                        __analogWrite,
                        __Servo,
                        __LiquidCrystal,
                        __Adafruit_SSD1306,
                        __Adafruit_NeoPixel,
                        __TM1637Display,
                        __LedControl,
                        __SoftwareSerial,
                        __BluetoothSerial,
                        __DHT,
                        __MFRC522,
                        __TinyGPSPlus,
                        SD,
                        SSD1306_SWITCHCAPVCC,
                        SSD1306_EXTERNALVCC,
                        SSD1306_WHITE,
                        SSD1306_BLACK,
                        WHITE,
                        BLACK,
                        INVERSE,
                        Wire,
                        __WebServer,
                        __PubSubClient,
                        WiFi,
                        WL_CONNECTED,
                        WL_DISCONNECTED,
                        WL_IDLE_STATUS,
                        WL_NO_SHIELD,
                        WL_NO_SSID_AVAIL,
                        WL_SCAN_COMPLETED,
                        WL_CONNECT_FAILED,
                        WL_CONNECTION_LOST,
                        WIFI_OFF,
                        WIFI_STA,
                        WIFI_AP,
                        WIFI_AP_STA,
                        WIFI_MODE_NULL,
                        WIFI_MODE_STA,
                        WIFI_MODE_AP,
                        WIFI_MODE_APSTA,
                        IPAddress,
                        WebServer,
                        PubSubClient,
                        __digitalWrite,
                        __digitalRead,
                        __analogRead,
                        __pinMode,
                        __serialBegin,
                        __serialPrint,
                        __serialPrintln,
                        __runningRef,
                        millis,
                        micros,
                        random,
                        randomSeed,
                        map,
                        constrain,
                        sq,
                        sqrt,
                        abs,
                        min,
                        max,
                        pow,
                        round,
                        floor,
                        ceil,
                        sin,
                        cos,
                        tan,
                        sprintf,
                        snprintf,
                        printf,
                        dtostrf,
                        itoa,
                        ltoa,
                        utoa,
                        atoi,
                        atof,
                        atol,
                        strlen,
                        strcpy,
                        strncpy,
                        strcat,
                        strcmp,
                        strncmp,
                        strstr,
                        strchr,
                        memset,
                        memcpy,
                        memcmp,
                        bitRead,
                        bitSet,
                        bitClear,
                        bitWrite,
                        bit,
                        lowByte,
                        highByte,
                        radians,
                        degrees,
                        interrupts,
                        noInterrupts,
                        sei,
                        cli,
                        attachInterrupt,
                        detachInterrupt,
                        isAlpha,
                        isAlphaNumeric,
                        isAscii,
                        isWhitespace,
                        isDigit,
                        isHexadecimalDigit,
                        toUpperCase,
                        toLowerCase,
                        toupper,
                        tolower,
                        analogReadResolution,
                        Serial,
                        HIGH, LOW, OUTPUT, INPUT, INPUT_PULLUP,
                        PC5, PC6, PC8, PC9, PC13, PB12, PB13, PB14, PB15,
                        tone,
                        noTone,
                        shiftIn,
                        shiftOut,
                        A0, A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12, A13, A14, A15,
                        GP0, GP1, GP2, GP3, GP4, GP5, GP6, GP7, GP8, GP9, GP10, GP11, GP12, GP13, GP14, GP15, GP16, GP17, GP18, GP19, GP20, GP21, GP22, GP23, GP24, GP25, GP26, GP27, GP28,
                        D0, D1, D2, D3, D4, D5, D6, D7, D8, D9, D10, D11, D12, D13
                    } = __context;

                    ${globalVarLines.join("\n")}

                    ${customFunctionLines.join("\n\n")}

                    async function setup() {
                        ${transformedSetup}
                    }

                    async function loop() {
                        ${transformedLoop}
                    }

                    // Execute setup once
                    await setup();

                    // Repeatedly loop until cancelled
                    while (__runningRef.current) {
                        await loop();
                        await __delay(10); // cooperative yield to keep 60fps UI
                    }
                })();
                `;
            try {
                runtimeRunner = new Function("__context", functionString);
            } catch (syntaxErr) {
                console.error("SYNTAX ERROR IN GENERATED CODE:\n", functionString);
                throw syntaxErr;
            }

            const context = this.createExecutionContext(builtinPin, code);

            // Launch execution
            runtimeRunner(context).catch((err) => {
                if (this.runningRef.current) {
                    console.warn("MCU Runtime execution stopped:", err.message);
                    if (this.callbacks.onSerialLog) {
                        this.callbacks.onSerialLog({
                            time: "ERR",
                            type: "warn",
                            text: `Runtime exception: ${err.message}`
                        });
                    }
                }
            });

            return { success: true, message: "Sketch compiled & uploaded successfully!" };

        } catch (compileErr) {
            console.error("Compilation error in sketch:", compileErr);
            const errInfo = pinpointSketchError ? pinpointSketchError() : null;
            const errHeader = errInfo 
                ? `Compilation error at line ${errInfo.line}: ${errInfo.message}`
                : `Compilation error: ${compileErr.message}`;

            if (this.callbacks.onCompileError) {
                this.callbacks.onCompileError(errInfo ? `Line ${errInfo.line}: ${errInfo.message}` : compileErr.message);
            }
            if (this.callbacks.onSerialLog) {
                this.callbacks.onSerialLog({
                    time: errInfo ? `L${errInfo.line}` : "ERR",
                    type: "warn",
                    text: errHeader
                });
                if (errInfo && errInfo.snippet) {
                    this.callbacks.onSerialLog({
                        time: `L${errInfo.line}`,
                        type: "warn",
                        text: `  --> Line ${errInfo.line}: ${errInfo.snippet}`
                    });
                }
            }
            // Fall back to default blink so hardware doesn't freeze
            this.startDefaultBlink();
            return { success: false, error: errHeader };
        }
    }
}
