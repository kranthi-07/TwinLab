/**
 * Optional Cloud GCC / Strict C++ Syntax & Architecture Verifier
 * Validates Arduino/AVR, ESP32, and STM32 sketches with real GCC (-fsyntax-only)
 * via Wandbox API, with automatic offline strict C++ static fallback.
 */

function getBoardPreamble(boardType = "arduino-uno") {
    const t = String(boardType).toLowerCase();
    const isEsp = t.includes("esp");
    const isStm = t.includes("stm32");
    const extraPins = isStm
        ? "static const int PC13=45, PC6=38, PC8=40, PC9=41, PA5=13, PB0=14, D2=2, D3=3, D4=4, D5=5, D13=13, A0=14, A1=15;"
        : isEsp
            ? "static const int D0=16, D1=5, D2=2, D3=0, D4=4, D5=5, D6=12, D7=13, D8=15, D12=12, D13=13, D14=14, D15=15, D18=18, D19=19, D21=21, D22=22, D23=23, A0=36;"
            : "static const int D2=2, D3=3, D4=4, D5=5, D6=6, D7=7, D8=8, D9=9, D10=10, D11=11, D12=12, D13=13, A0=14, A1=15, A2=16, A3=17, A4=18, A5=19;";

    return `#include <stdint.h>
#include <math.h>
#include <ctype.h>
#include <string>
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define LED_BUILTIN 13
#define WL_CONNECTED 3
#define WIFI_STA 1
#define WIFI_AP 2
class TwinLabString : public std::string {
public:
  using std::string::string;
  TwinLabString(const std::string& s) : std::string(s) {}
  TwinLabString(const char* s) : std::string(s ? s : "") {}
  TwinLabString(int v) : std::string(std::to_string(v)) {}
  TwinLabString(long v) : std::string(std::to_string(v)) {}
  TwinLabString(double v) : std::string(std::to_string(v)) {}
};
using String = TwinLabString;
${extraPins}
inline void pinMode(int, int) {}
inline void digitalWrite(int, int) {}
inline int digitalRead(int) { return 0; }
inline int analogRead(int) { return 0; }
inline void analogWrite(int, int) {}
inline void analogReadResolution(int) {}
inline void delay(unsigned long) {}
inline void delayMicroseconds(unsigned int) {}
inline unsigned long millis() { return 0; }
inline void tone(int, unsigned int, unsigned long = 0) {}
inline void noTone(int) {}
inline long map(long x, long in_min, long in_max, long out_min, long out_max) { return (x - in_min) * (out_max - out_min) / (in_max - in_min) + out_min; }
template<typename T> T constrain(T x, T a, T b) { return x < a ? a : (x > b ? b : x); }
struct HardwareSerialShim {
  void begin(long) {}
  int available() { return 0; }
  int read() { return -1; }
  template<typename T> void print(T) {}
  template<typename T> void println(T) {}
  void println() {}
};
static HardwareSerialShim Serial;
struct Servo {
  int attach(int, int = 544, int = 2400) { return 1; }
  void write(int) {}
  void detach() {}
  int read() { return 0; }
};
struct IPAddress {
  String toString() const { return String("192.168.4.1"); }
};
struct WiFiShim {
  void mode(int) {}
  void begin(const char*, const char* = nullptr) {}
  void softAP(const char*, const char* = nullptr) {}
  int status() { return WL_CONNECTED; }
  IPAddress localIP() { return IPAddress(); }
  IPAddress softAPIP() { return IPAddress(); }
};
static WiFiShim WiFi;
struct WebServerShim {
  WebServerShim(int = 80) {}
  template<typename F> void on(const char*, F) {}
  void begin() {}
  void handleClient() {}
  void send(int, const char*, const String& = String("")) {}
  void sendHeader(const char*, const char*, bool = false) {}
  bool hasArg(const char*) { return false; }
  String arg(const char*) { return String(""); }
};
using ESP8266WebServer = WebServerShim;
using WebServer = WebServerShim;
#line 1 "sketch.ino"
`;
}

export function strictLocalCppCheck(code, boardType = "arduino-uno") {
    const errors = [];
    const warnings = [];
    const lines = String(code || "").split("\n");

    let braceDepth = 0;
    let parenDepth = 0;
    for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        const stripped = raw.replace(/\/\/.*$/, "").replace(/"(?:\\.|[^"\\])*"/g, '""').trim();
        if (!stripped) continue;

        for (const ch of stripped) {
            if (ch === "{") braceDepth++;
            else if (ch === "}") braceDepth--;
            else if (ch === "(") parenDepth++;
            else if (ch === ")") parenDepth--;
            if (braceDepth < 0) {
                errors.push(`Line ${i + 1}: Unmatched closing brace '}'`);
                braceDepth = 0;
            }
            if (parenDepth < 0) {
                errors.push(`Line ${i + 1}: Unmatched closing parenthesis ')'`);
                parenDepth = 0;
            }
        }

        if (
            !stripped.startsWith("#") &&
            !stripped.endsWith(";") &&
            !stripped.endsWith("{") &&
            !stripped.endsWith("}") &&
            !stripped.endsWith(":") &&
            !stripped.endsWith(",") &&
            !/^(if|else|for|while|switch|case|default)\b/.test(stripped) &&
            parenDepth === 0
        ) {
            warnings.push(`Line ${i + 1}: Statement may be missing a trailing semicolon ';'`);
        }
    }

    if (braceDepth > 0) errors.push(`EOF: Missing ${braceDepth} closing brace(s) '}'`);
    if (parenDepth > 0) errors.push(`EOF: Missing ${parenDepth} closing parenthesis ')'`);

    if (!/\bvoid\s+setup\s*\(/.test(code)) warnings.push("Missing 'void setup()' entry point");
    if (!/\bvoid\s+loop\s*\(/.test(code)) warnings.push("Missing 'void loop()' entry point");

    const t = String(boardType).toLowerCase();
    if (!t.includes("stm32") && /\b(PC13|PC6|PC8|PC9|PA5)\b/.test(code)) {
        warnings.push(`STM32 pin name used while target board is ${boardType}`);
    }

    return {
        ok: errors.length === 0,
        engine: "Local Strict C++ Analyzer",
        errors,
        warnings
    };
}

export async function verifyCppWithGcc(code, boardType = "arduino-uno") {
    const cleaned = String(code || "").replace(/^\s*#include\s*<[^>]+>\s*$/gm, "// [shim header]");
    const source = getBoardPreamble(boardType) + cleaned;

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const res = await fetch("https://wandbox.org/api/compile.json", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                compiler: "gcc-head",
                code: source,
                options: "c++17,warning",
                "compiler-option-raw": "-fsyntax-only"
            }),
            signal: controller.signal
        });
        clearTimeout(timeout);

        if (res.ok) {
            const data = await res.json();
            const msg = (data.compiler_error || data.compiler_message || "").trim();
            const ok = String(data.status) === "0" && !/error:/i.test(msg);
            const lines = msg ? msg.split("\n").filter(Boolean).slice(0, 8) : [];
            return {
                ok,
                engine: "Cloud GCC (C++17 -fsyntax-only)",
                errors: ok ? [] : lines,
                warnings: ok ? lines : []
            };
        }
    } catch {
        // Fallback to local strict C++ analyzer when offline or blocked
    }

    return strictLocalCppCheck(code, boardType);
}
