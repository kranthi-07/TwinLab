import "./CodeEditor.css";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DEFAULT_SKETCHES } from "../../../simulation/mcuRuntime";
import { verifyCppWithGcc } from "../../../simulation/gccVerifier";
import BlockCanvas from "./BlockEditor/BlockCanvas";
import { copyTextToClipboard } from "../../../utils/clipboard";
import { HardwareBridgeModal } from "../HardwareBridge/HardwareBridgeModal";

/**
 * High-performance C++ / Arduino Syntax Tokenizer & Highlighter
 */
export function highlightArduinoCpp(code) {
    if (!code) return "";

    const escaped = code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const tokenRegex = new RegExp(
        [
            "(?<comment>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)",
            "(?<preproc>#[a-zA-Z_]+(?:\\s+&lt;[^&>\\n]+&gt;|\\s+\"[^\"\\n]+\"|\\s+[a-zA-Z0-9_]+)?)",
            "(?<string>\"(?:\\\\.|[^\"\\\\])*\")",
            "(?<char>'(?:\\\\.|[^'\\\\])*')",
            "(?<number>\\b(?:0x[0-9a-fA-F]+|\\d+(?:\\.\\d+)?(?:f|UL|U|L)?)\\b)",
            "(?<constant>\\b(?:HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|true|false|NULL|HEX|BIN|DEC|OCT)\\b)",
            "(?<keyword>\\b(?:void|int|float|double|bool|boolean|char|byte|word|long|short|unsigned|const|static|volatile|return|if|else|for|while|do|switch|case|break|continue|default|class|struct|new|delete|sizeof|typedef)\\b)",
            "(?<builtin>\\b(?:setup|loop|pinMode|digitalWrite|digitalRead|analogRead|analogWrite|analogReference|delay|delayMicroseconds|millis|micros|map|constrain|min|max|abs|random|randomSeed|tone|noTone|pulseIn|shiftOut|shiftIn|Serial|Wire|SPI)\\b)",
            "(?<type>\\b(?:String|HardwareSerial|TwoWire|SPIClass|IPAddress|WiFi|BleDevice|WebServer)\\b)",
            "(?<func>\\b[a-zA-Z_][a-zA-Z0-9_]*(?=\\s*\\())"
        ].join("|"),
        "g"
    );

    return escaped.replace(tokenRegex, (match, ...args) => {
        const groups = args[args.length - 1];
        if (!groups) return match;

        if (groups.comment) return `<span class="syn-comment">${match}</span>`;
        if (groups.preproc) return `<span class="syn-preproc">${match}</span>`;
        if (groups.string || groups.char) return `<span class="syn-string">${match}</span>`;
        if (groups.number) return `<span class="syn-num">${match}</span>`;
        if (groups.constant) return `<span class="syn-const">${match}</span>`;
        if (groups.keyword) return `<span class="syn-keyword">${match}</span>`;
        if (groups.builtin) return `<span class="syn-builtin">${match}</span>`;
        if (groups.type) return `<span class="syn-type">${match}</span>`;
        if (groups.func) return `<span class="syn-func">${match}</span>`;
        return match;
    });
}

export function highlightPython(code) {
    if (!code) return "";
    const escaped = code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const tokenRegex = new RegExp(
        [
            "(?<comment>#[^\\n]*)",
            "(?<string>\"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')",
            "(?<number>\\b(?:0x[0-9a-fA-F]+|\\d+(?:\\.\\d+)?)\\b)",
            "(?<constant>\\b(?:True|False|None)\\b)",
            "(?<keyword>\\b(?:import|from|as|def|return|if|elif|else|for|while|break|continue|pass|try|except|finally|raise|with|class|in|is|not|and|or|lambda|global)\\b)",
            "(?<builtin>\\b(?:print|range|len|str|int|float|bool|list|dict|set|tuple|type|sleep|sleep_ms|sleep_us|time_pulse_us|Pin|ADC|PWM|I2C|SPI|UART|machine|time|utime)\\b)",
            "(?<func>\\b[a-zA-Z_][a-zA-Z0-9_]*(?=\\s*\\())"
        ].join("|"),
        "g"
    );

    return escaped.replace(tokenRegex, (match, ...args) => {
        const groups = args[args.length - 1];
        if (!groups) return match;
        if (groups.comment) return `<span class="syn-comment">${match}</span>`;
        if (groups.string) return `<span class="syn-string">${match}</span>`;
        if (groups.number) return `<span class="syn-num">${match}</span>`;
        if (groups.constant) return `<span class="syn-const">${match}</span>`;
        if (groups.keyword) return `<span class="syn-keyword">${match}</span>`;
        if (groups.builtin) return `<span class="syn-builtin">${match}</span>`;
        if (groups.func) return `<span class="syn-func">${match}</span>`;
        return match;
    });
}

const DEFAULT_BLANK_TEMPLATE = `// TwinLab MCU Firmware
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("MCU Initialized");
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}`;

const LANGUAGE_LABELS = {
    cpp: "Arduino C++",
    micropython: "MicroPython",
    circuitpython: "CircuitPython"
};

function detectCodeLanguage(source) {
    if (!source || typeof source !== "string") return null;
    const trimmed = source.trim();
    if (!trimmed) return null;

    const hasCppSignals =
        /\bvoid\s+(setup|loop)\s*\(/.test(trimmed) ||
        /^\s*#include\s*[<"]/m.test(trimmed) ||
        /\bSerial\.(begin|print|println|available|read|readString)\b/.test(trimmed) ||
        /\b(pinMode|digitalWrite|digitalRead|analogWrite|analogRead|delay|delayMicroseconds)\s*\(/.test(trimmed) ||
        /\b(int|float|double|boolean|bool|char|unsigned|long|const|String)\s+[A-Za-z_]\w*\s*=/.test(trimmed);

    const hasCircuitPySignals =
        /\bimport\s+board\b/.test(trimmed) ||
        /\bfrom\s+board\s+import\b/.test(trimmed) ||
        /\bimport\s+digitalio\b/.test(trimmed) ||
        /\bdigitalio\./.test(trimmed) ||
        /\bDigitalInOut\s*\(/.test(trimmed) ||
        /\bboard\.(LED|GP\d+|D\d+|A\d+|IO\d+)\b/.test(trimmed) ||
        /\bimport\s+(analogio|pwmio|busio)\b/.test(trimmed) ||
        /\bDirection\.(OUTPUT|INPUT)\b/.test(trimmed);

    const hasMicroPySignals =
        /\bfrom\s+machine\s+import\b/.test(trimmed) ||
        /\bimport\s+machine\b/.test(trimmed) ||
        /\bimport\s+utime\b/.test(trimmed) ||
        /\bfrom\s+utime\s+import\b/.test(trimmed) ||
        /\bPin\.(OUT|IN|PULL_UP|PULL_DOWN)\b/.test(trimmed) ||
        /\bPin\s*\(/.test(trimmed) ||
        /\.toggle\s*\(\s*\)/.test(trimmed) ||
        /\bsleep_ms\s*\(/.test(trimmed) ||
        /\btime_pulse_us\s*\(/.test(trimmed);

    const hasGenericPySignals =
        /^\s*(?:import\s+\w+|from\s+\w+\s+import|def\s+\w+\s*\([^)]*\)\s*:|while\s+True\s*:|elif\b)/m.test(trimmed) ||
        (/\bprint\s*\(/.test(trimmed) && !/\bSerial\.print/.test(trimmed));

    if (hasCppSignals && !hasCircuitPySignals && !hasMicroPySignals) return "cpp";
    if (hasCircuitPySignals && !hasCppSignals) return "circuitpython";
    if ((hasMicroPySignals || hasGenericPySignals) && !hasCppSignals) return "micropython";
    if (hasCppSignals) return "cpp";
    return null;
}

function CodeEditor({
    isOpen = false,
    onClose,
    code: externalCode,
    onCodeChange,
    targetBoard,
    availableBoards = [],
    onSelectTargetBoard,
    onUploadAndRun,
    onStopExecution,
    isExecuting = false,
    isSerialOpen,
    onToggleSerialMonitor,
    serialLogs = [],
    onClearSerialLogs,
    onSendSerialInput,
    baudRate = 9600,
    onChangeBaudRate,
    onSaveProject
}) {
    // -------------------------------------------------------------
    // 1. ACTIVE CODE & PERSISTENCE
    // -------------------------------------------------------------
    const [code, setCode] = useState(() => {
        if (externalCode !== undefined && externalCode !== null && externalCode.trim().length > 0) {
            return externalCode;
        }
        try {
            const savedActive = localStorage.getItem("twinlab_active_code");
            if (savedActive) return savedActive;
            const persistent = localStorage.getItem("twinlab_user_code");
            if (persistent) return persistent;
        } catch (_) {}
        return DEFAULT_SKETCHES?.blank || DEFAULT_BLANK_TEMPLATE;
    });

    const isPico = targetBoard?.type?.includes("pico") || targetBoard?.type?.includes("raspberry");

    const [language, setLanguage] = useState(() => {
        if (externalCode && (
            externalCode.includes("from machine import") || 
            externalCode.includes("import machine") || 
            externalCode.includes("import utime") || 
            externalCode.includes("import time") || 
            externalCode.startsWith("#")
        ) && !externalCode.includes("void setup") && !externalCode.includes("void loop")) {
            return "micropython";
        }
        if (isPico && (!externalCode || (!externalCode.includes("void setup") && !externalCode.includes("void loop")))) {
            return "micropython";
        }
        try {
            const saved = localStorage.getItem("twinlab_active_language");
            if (saved) return saved;
        } catch (_) {}
        return "cpp";
    });

    const [activeFileName, setActiveFileName] = useState(() => {
        if (isPico && (!externalCode || (!externalCode.includes("void setup") && !externalCode.includes("void loop")))) {
            return "main.py";
        }
        try {
            return localStorage.getItem("twinlab_active_filename") || "sketch.ino";
        } catch (_) {
            return "sketch.ino";
        }
    });

    // -------------------------------------------------------------
    // 1B. EDITOR MODE: BLOCKS vs BLOCKS + TEXT vs TEXT (TINKERCAD EQUIVALENT)
    // -------------------------------------------------------------
    const [editorMode, setEditorMode] = useState(() => {
        try {
            return localStorage.getItem("twinlab_editor_mode") || "blocks_text";
        } catch (_) {
            return "blocks_text";
        }
    });
    const [pendingSwitchMode, setPendingSwitchMode] = useState(null);
    const [isModeSwitchModalOpen, setIsModeSwitchModalOpen] = useState(false);
    const [blockGeneratedCode, setBlockGeneratedCode] = useState("");

    // Persistent reference to user's custom text code so it is NEVER lost when switching to/from blocks
    const savedUserTextCodeRef = useRef(() => {
        try {
            return localStorage.getItem("twinlab_user_text_code") || code || "";
        } catch (_) {
            return code || "";
        }
    });

    const handleSwitchEditorMode = (newMode) => {
        if (newMode === editorMode) return;
        setCustomWidth(null);
        // If switching from text to blocks or blocks to text, show warning modal and cache custom text
        if ((editorMode === "blocks" || editorMode === "blocks_text") && newMode === "text") {
            setPendingSwitchMode(newMode);
            setIsModeSwitchModalOpen(true);
        } else if (editorMode === "text" && (newMode === "blocks" || newMode === "blocks_text")) {
            savedUserTextCodeRef.current = code;
            try { localStorage.setItem("twinlab_user_text_code", code); } catch (_) {}
            setPendingSwitchMode(newMode);
            setIsModeSwitchModalOpen(true);
        } else {
            // Direct switch between blocks and blocks_text
            setEditorMode(newMode);
            try { localStorage.setItem("twinlab_editor_mode", newMode); } catch (_) {}
        }
    };

    const confirmModeSwitch = () => {
        if (pendingSwitchMode) {
            setCustomWidth(null);
            const targetMode = pendingSwitchMode;

            if (targetMode === "text") {
                // Restore custom text code if previously typed
                const customText = (typeof savedUserTextCodeRef.current === "string" ? savedUserTextCodeRef.current : "") || localStorage.getItem("twinlab_user_text_code");
                if (customText && customText.trim().length > 0) {
                    setCode(customText);
                    if (onCodeChange) onCodeChange(customText);
                    try {
                        localStorage.setItem("twinlab_active_code", customText);
                        localStorage.setItem("twinlab_user_code", customText);
                    } catch (_) {}
                    showToast("Switched to Text Mode. Custom C++ sketch restored!");
                } else if (blockGeneratedCode) {
                    setCode(blockGeneratedCode);
                    if (onCodeChange) onCodeChange(blockGeneratedCode);
                    showToast("Switched to Text Mode. Blocks converted to C++.");
                }
            } else {
                // Switching from text to blocks or blocks_text: preserve current text code so BlockCanvas parses it!
                if (editorMode === "text" && code) {
                    savedUserTextCodeRef.current = code;
                    try { localStorage.setItem("twinlab_user_text_code", code); } catch (_) {}
                }
                showToast(targetMode === "blocks_text" ? "Switched to Split View." : "Switched to Blocks Mode.");
            }

            setEditorMode(targetMode);
            try { localStorage.setItem("twinlab_editor_mode", targetMode); } catch (_) {}
        }
        setIsModeSwitchModalOpen(false);
        setPendingSwitchMode(null);
    };

    // Callback when blocks change on the BlockCanvas
    const handleBlocksCodeChange = useCallback((cppCode) => {
        setBlockGeneratedCode(cppCode);
        // Only update active code if actively in blocks or blocks_text mode
        if (editorMode === "blocks" || editorMode === "blocks_text") {
            setCode(cppCode);
            try {
                localStorage.setItem("twinlab_active_code", cppCode);
                localStorage.setItem("twinlab_block_code", cppCode);
            } catch (_) {}
            if (onCodeChange) onCodeChange(cppCode);
        }
    }, [editorMode, onCodeChange]);

    const handleSwitchLanguage = (newLang, { preserveCode = false } = {}) => {
        const normalizedLang = newLang === "python" ? "micropython" : newLang;
        setLanguage(normalizedLang);
        try {
            localStorage.setItem("twinlab_active_language", normalizedLang);
        } catch (_) {}

        const isPicoBoard = targetBoard?.type?.includes("pico") || targetBoard?.type?.includes("raspberry");
        const detected = detectCodeLanguage(code);
        const builtinPin = isPicoBoard ? "25" : (targetBoard?.type?.includes("esp") ? "2" : "13");

        if (normalizedLang === "circuitpython") {
            setActiveFileName("code.py");
            try { localStorage.setItem("twinlab_active_filename", "code.py"); } catch (_) {}
            if (!preserveCode && (!code || code.trim().length === 0 || detected === "cpp" || detected === "micropython")) {
                const boardPin = isPicoBoard ? "board.GP25" : (targetBoard?.type?.includes("esp") ? "board.D2" : "board.LED");
                const cpyTemplate = `# CircuitPython Hardware Firmware\nimport time\nimport board\nimport digitalio\n\nled = digitalio.DigitalInOut(${boardPin})\nled.direction = digitalio.Direction.OUTPUT\nprint("CircuitPython Ready on ${boardPin}")\n\nwhile True:\n    led.value = True\n    print("LED ON")\n    time.sleep(0.5)\n    led.value = False\n    print("LED OFF")\n    time.sleep(0.5)\n`;
                handleCodeTextChange(cpyTemplate);
            }
        } else if (normalizedLang === "micropython") {
            if (!activeFileName.endsWith(".py") || activeFileName === "code.py") {
                setActiveFileName("main.py");
                try { localStorage.setItem("twinlab_active_filename", "main.py"); } catch (_) {}
            }
            if (!preserveCode && (!code || code.trim().length === 0 || detected === "cpp" || detected === "circuitpython")) {
                const pyTemplate = isPicoBoard 
                    ? (DEFAULT_SKETCHES.pico_py_blink || `# Raspberry Pi Pico MicroPython Blink\nfrom machine import Pin\nimport utime\n\nled = Pin(25, Pin.OUT)\nprint("Raspberry Pi Pico MicroPython Ready!")\n\nwhile True:\n    led.toggle()\n    print("GP25 LED Toggled")\n    utime.sleep(0.5)\n`)
                    : `# MicroPython Firmware\nfrom machine import Pin\nimport utime\n\nled = Pin(${builtinPin}, Pin.OUT)\nprint("MicroPython Ready on Pin ${builtinPin}")\n\nwhile True:\n    led.toggle()\n    utime.sleep(0.5)\n`;
                handleCodeTextChange(pyTemplate);
            }
        } else {
            if (!activeFileName.endsWith(".ino") && !activeFileName.endsWith(".cpp")) {
                setActiveFileName("sketch.ino");
                try { localStorage.setItem("twinlab_active_filename", "sketch.ino"); } catch (_) {}
            }
            if (!preserveCode && (!code || code.trim().length === 0 || detected === "micropython" || detected === "circuitpython")) {
                const cppTemplate = isPicoBoard 
                    ? (DEFAULT_SKETCHES.pico_c_blink || `void setup() {\n  pinMode(25, OUTPUT);\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  digitalWrite(25, HIGH);\n  delay(500);\n  digitalWrite(25, LOW);\n  delay(500);\n}`)
                    : DEFAULT_BLANK_TEMPLATE;
                handleCodeTextChange(cppTemplate);
            }
        }
    };

    const detectedLang = useMemo(() => detectCodeLanguage(code), [code]);

    const languageMismatch = useMemo(() => {
        if (editorMode === "blocks" || !detectedLang) return null;
        const selected = language === "python" ? "micropython" : language;
        if (selected === detectedLang) return null;
        const selectedLabel = LANGUAGE_LABELS[selected] || selected;
        const detectedLabel = LANGUAGE_LABELS[detectedLang] || detectedLang;
        return {
            selected,
            detected: detectedLang,
            message: `Language mismatch: Editor is set to ${selectedLabel}, but your code looks like ${detectedLabel}.`
        };
    }, [editorMode, language, detectedLang]);

    // Baseline code when last saved or opened, used for the '.' dirty indication
    const [savedCodeBaseline, setSavedCodeBaseline] = useState(() => {
        try {
            return localStorage.getItem("twinlab_saved_code_baseline") || null;
        } catch (_) {
            return null;
        }
    });

    // Whether the current sketch has unsaved modifications
    const isDirty = useMemo(() => {
        if (!code || code.trim().length === 0) return false;
        if (savedCodeBaseline === null) return true; // Never saved yet
        return code !== savedCodeBaseline;
    }, [code, savedCodeBaseline]);

    // Synchronize if external code is injected from parent (e.g. project load or board change)
    useEffect(() => {
        if (externalCode !== undefined && externalCode !== null && externalCode !== code) {
            setCode(externalCode);
            const isPy = (
                externalCode.includes("from machine import") ||
                externalCode.includes("import machine") ||
                externalCode.includes("import utime") ||
                externalCode.includes("import time") ||
                externalCode.includes("time_pulse_us") ||
                externalCode.startsWith("#")
            ) && !externalCode.includes("void setup") && !externalCode.includes("void loop");

            if (isPy) {
                setLanguage("micropython");
                setActiveFileName("main.py");
            } else if (externalCode.includes("void setup") || externalCode.includes("void loop")) {
                setLanguage("cpp");
                setActiveFileName("sketch.ino");
            }
        }
    }, [externalCode]);

    // Synchronize language and file name when target board changes to Pico
    useEffect(() => {
        if (targetBoard) {
            const isPicoBoard = targetBoard.type?.includes("pico") || targetBoard.type?.includes("raspberry");
            if (isPicoBoard) {
                const isCpp = code && (code.includes("void setup") || code.includes("void loop"));
                if (!isCpp) {
                    setLanguage("micropython");
                    setActiveFileName("main.py");
                }
            }
        }
    }, [targetBoard?.id, targetBoard?.type]);

    // Update code helper that preserves immediately into localStorage & auto-detects language
    const handleCodeTextChange = (newCode) => {
        setCode(newCode);
        savedUserTextCodeRef.current = newCode;

        const detected = detectCodeLanguage(newCode);
        if (detected && detected !== language) {
            setLanguage(detected);
            const nextFile = detected === "circuitpython" ? "code.py" : detected === "micropython" ? "main.py" : "sketch.ino";
            setActiveFileName(nextFile);
            try {
                localStorage.setItem("twinlab_active_language", detected);
                localStorage.setItem("twinlab_active_filename", nextFile);
            } catch (_) {}
        }

        try {
            localStorage.setItem("twinlab_active_code", newCode);
            localStorage.setItem("twinlab_user_code", newCode);
            localStorage.setItem("twinlab_user_text_code", newCode);
            localStorage.setItem("twinlab_code_is_custom", "true");
        } catch (_) {}
        if (onCodeChange) {
            onCodeChange(newCode);
        }
    };

    // Continuous Autosave effect to ensure code is never lost
    useEffect(() => {
        const timer = setTimeout(() => {
            if (code && code.trim().length > 0) {
                setSavedCodeBaseline(code);
                try {
                    localStorage.setItem("twinlab_active_code", code);
                    localStorage.setItem("twinlab_user_code", code);
                    if (editorMode === "text") {
                        localStorage.setItem("twinlab_user_text_code", code);
                        savedUserTextCodeRef.current = code;
                    }
                } catch (_) {}
            }
        }, 1200);
        return () => clearTimeout(timer);
    }, [code, editorMode]);

    // Close handler that guarantees persistence
    const handleClose = () => {
        try {
            localStorage.setItem("twinlab_active_code", code);
            localStorage.setItem("twinlab_user_code", code);
            localStorage.setItem("twinlab_active_filename", activeFileName);
        } catch (_) {}
        if (onCodeChange) onCodeChange(code);
        if (onClose) onClose();
    };

    // -------------------------------------------------------------
    // 2. SAVED FILES LIBRARY (Local Storage Database)
    // -------------------------------------------------------------
    const [savedFiles, setSavedFiles] = useState(() => {
        try {
            const list = localStorage.getItem("twinlab_saved_files");
            if (list) {
                const parsed = JSON.parse(list);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (_) {}
        return [];
    });

    const persistSavedFiles = (newList) => {
        setSavedFiles(newList);
        try {
            localStorage.setItem("twinlab_saved_files", JSON.stringify(newList));
        } catch (_) {}
    };

    // -------------------------------------------------------------
    // 3. MODALS (Save Modal & Saved Files Library Modal)
    // -------------------------------------------------------------
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [saveFileNameInput, setSaveFileNameInput] = useState(activeFileName);
    const [isSavedFilesOpen, setIsSavedFilesOpen] = useState(false);
    const [editorToast, setEditorToast] = useState(null);
    const [isSerialCopied, setIsSerialCopied] = useState(false);
    const [isGccChecking, setIsGccChecking] = useState(false);
    const [gccStatus, setGccStatus] = useState(null);
    const [isHwBridgeOpen, setIsHwBridgeOpen] = useState(false);

    const handleGccCheck = async () => {
        if (isGccChecking) return;
        if (languageMismatch) {
            setGccStatus({ ok: false, message: languageMismatch.message });
            showToast(`⚠️ ${languageMismatch.message}`);
            return;
        }
        setIsGccChecking(true);
        setGccStatus(null);
        try {
            const res = await verifyCppWithGcc(code, targetBoard?.type || "arduino-uno");
            setGccStatus(res);
            showToast(res.ok ? `✅ ${res.engine}: 0 errors` : `❌ ${res.engine}: ${res.errors[0] || "Syntax error"}`);
        } finally {
            setIsGccChecking(false);
        }
    };

    const showToast = (msg) => {
        setEditorToast(msg);
        setTimeout(() => setEditorToast(null), 2400);
    };

    const handleCopySerialLogs = async () => {
        if (!serialLogs || serialLogs.length === 0) {
            showToast("Serial monitor output is empty");
            return;
        }
        const textLines = serialLogs
            .map(l => {
                const time = showTimestamps && l.timestamp ? `[${l.timestamp}] ` : "";
                return `${time}${l.text || l.message || ""}`;
            })
            .join("\n");

        const ok = await copyTextToClipboard(textLines);
        if (ok) {
            setIsSerialCopied(true);
            showToast(`📋 Copied ${serialLogs.length} serial log line${serialLogs.length === 1 ? "" : "s"} to clipboard!`);
            setTimeout(() => setIsSerialCopied(false), 2000);
        } else {
            showToast("⚠️ Could not access clipboard");
        }
    };

    // Save File logic
    const handleCommitSaveFile = (e) => {
        if (e) e.preventDefault();
        let name = (saveFileNameInput || "").trim();
        const isPy = language === "micropython" || language === "circuitpython" || language === "python";
        if (!name) name = isPy ? "main.py" : "sketch.ino";
        if (!name.endsWith(".ino") && !name.endsWith(".cpp") && !name.endsWith(".py")) {
            name += isPy ? ".py" : ".ino";
        }

        const now = new Date();
        const dateStr = now.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

        const newFileRecord = {
            id: `sketch_${Date.now()}`,
            name,
            code,
            board: targetBoard?.name || "Arduino Uno R3",
            updatedAt: dateStr,
            timestamp: Date.now()
        };

        const existingIdx = savedFiles.findIndex(f => f.name.toLowerCase() === name.toLowerCase());
        let updatedList = [];
        if (existingIdx >= 0) {
            updatedList = [...savedFiles];
            updatedList[existingIdx] = newFileRecord;
        } else {
            updatedList = [newFileRecord, ...savedFiles];
        }

        persistSavedFiles(updatedList);
        setActiveFileName(name);
        setSavedCodeBaseline(code);
        try {
            localStorage.setItem("twinlab_active_filename", name);
            localStorage.setItem("twinlab_saved_code_baseline", code);
            if (isPy) localStorage.setItem("twinlab_active_language", "micropython");
        } catch (_) {}

        setIsSaveModalOpen(false);
        showToast(`Saved "${name}" successfully`);
    };

    // Open an existing saved file
    const handleOpenSavedFile = (file) => {
        setCode(file.code);
        setActiveFileName(file.name);
        setSavedCodeBaseline(file.code);
        const isPy = file.name.endsWith(".py") || (
            file.code && (
                file.code.includes("from machine import") || 
                file.code.includes("import machine") || 
                file.code.includes("import utime")
            ) && !file.code.includes("void setup") && !file.code.includes("void loop")
        );
        if (isPy) {
            setLanguage("micropython");
        } else {
            setLanguage("cpp");
        }
        try {
            localStorage.setItem("twinlab_active_code", file.code);
            localStorage.setItem("twinlab_user_code", file.code);
            localStorage.setItem("twinlab_active_filename", file.name);
            localStorage.setItem("twinlab_saved_code_baseline", file.code);
            localStorage.setItem("twinlab_active_language", isPy ? "micropython" : "cpp");
        } catch (_) {}
        if (onCodeChange) onCodeChange(file.code);
        setIsSavedFilesOpen(false);
        showToast(`Loaded "${file.name}"`);
    };

    // Delete a saved file
    const handleDeleteSavedFile = (fileId, e) => {
        e.stopPropagation();
        const updated = savedFiles.filter(f => f.id !== fileId);
        persistSavedFiles(updated);
        showToast("File deleted from library");
    };

    // New Blank Sketch (+)
    const handleNewSketch = () => {
        const isPicoBoard = targetBoard?.type?.includes("pico") || targetBoard?.type?.includes("raspberry");
        const blank = isPicoBoard 
            ? (DEFAULT_SKETCHES.pico_py_blink || `# Raspberry Pi Pico MicroPython Blink\nfrom machine import Pin\nimport utime\n\nled = Pin(25, Pin.OUT)\nprint("Raspberry Pi Pico MicroPython Ready!")\n\nwhile True:\n    led.toggle()\n    print("GP25 LED Toggled")\n    utime.sleep(0.5)\n`)
            : DEFAULT_BLANK_TEMPLATE;
        const filename = isPicoBoard ? "main.py" : "sketch.ino";
        setCode(blank);
        setActiveFileName(filename);
        if (isPicoBoard) setLanguage("micropython");
        setSavedCodeBaseline(null);
        try {
            localStorage.setItem("twinlab_active_code", blank);
            localStorage.setItem("twinlab_user_code", blank);
            localStorage.setItem("twinlab_active_filename", filename);
            if (isPicoBoard) localStorage.setItem("twinlab_active_language", "micropython");
            localStorage.removeItem("twinlab_saved_code_baseline");
        } catch (_) {}
        if (onCodeChange) onCodeChange(blank);
        showToast("Created new sketch");
    };

    // Example Templates Dropdown State & Handler
    const [isExamplesOpen, setIsExamplesOpen] = useState(false);
    const loadExample = (key, filename) => {
        if (DEFAULT_SKETCHES[key]) {
            handleCodeTextChange(DEFAULT_SKETCHES[key]);
            setActiveFileName(filename);
            try { localStorage.setItem("twinlab_active_filename", filename); } catch (_) {}
            showToast(`Loaded ${filename}`);
        }
        setIsExamplesOpen(false);
    };

    // -------------------------------------------------------------
    // 4. SERIAL MONITOR STATE
    // (Closed by default, automatically opens on simulation run)
    // -------------------------------------------------------------
    const [isInbuiltSerialOpen, setIsInbuiltSerialOpen] = useState(Boolean(isSerialOpen));
    const [serialInputText, setSerialInputText] = useState("");
    const [autoScroll, setAutoScroll] = useState(true);
    const [showTimestamps, setShowTimestamps] = useState(true);

    useEffect(() => {
        if (typeof isSerialOpen === "boolean") {
            setIsInbuiltSerialOpen(isSerialOpen);
        }
    }, [isSerialOpen]);

    useEffect(() => {
        if (isExecuting) {
            setIsInbuiltSerialOpen(true);
        }
    }, [isExecuting]);

    useEffect(() => {
        if (!onChangeBaudRate || !code) return;
        const match = code.match(/Serial\.begin\s*\(\s*(\d+)\s*\)/);
        if (match) {
            const parsed = Number(match[1]);
            if (Number.isFinite(parsed) && parsed > 0) {
                onChangeBaudRate(parsed);
            }
        }
    }, [code, onChangeBaudRate]);

    // -------------------------------------------------------------
    // 5. EDITOR REFS & SCROLL SYNC
    // -------------------------------------------------------------
    const textareaRef = useRef(null);
    const overlayRef = useRef(null);
    const lineNumbersRef = useRef(null);
    const serialOutputRef = useRef(null);

    const highlightedCode = useMemo(() => {
        if (language === "micropython" || language === "circuitpython" || language === "python" || activeFileName.endsWith(".py")) {
            return highlightPython(code);
        }
        return highlightArduinoCpp(code);
    }, [code, language, activeFileName]);
    const lineCount = Math.max(1, code.split("\n").length);
    const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1);

    useEffect(() => {
        if (autoScroll && serialOutputRef.current && isInbuiltSerialOpen) {
            serialOutputRef.current.scrollTop = serialOutputRef.current.scrollHeight;
        }
    }, [serialLogs, autoScroll, isInbuiltSerialOpen]);

    const handleScroll = () => {
        if (textareaRef.current) {
            const { scrollTop, scrollLeft } = textareaRef.current;
            if (overlayRef.current) {
                overlayRef.current.scrollTop = scrollTop;
                overlayRef.current.scrollLeft = scrollLeft;
            }
            if (lineNumbersRef.current) {
                lineNumbersRef.current.scrollTop = scrollTop;
            }
        }
    };

    // Upload & Run handler
    const handleUpload = () => {
        if (languageMismatch) {
            showToast(`⚠️ ${languageMismatch.message}`);
            return;
        }
        setIsInbuiltSerialOpen(true);
        if (onUploadAndRun) {
            onUploadAndRun(code);
        }
    };

    // Keyboard Shortcuts: Ctrl+S to save, Ctrl+Enter to upload, Tab indentation
    const handleKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
            e.preventDefault();
            if (onSaveProject) {
                onSaveProject();
                showToast("Project & Sketch Saved!");
            } else {
                setSaveFileNameInput(activeFileName);
                setIsSaveModalOpen(true);
            }
            return;
        }

        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            handleUpload();
            return;
        }

        if (e.key === "Tab") {
            e.preventDefault();
            const textarea = textareaRef.current;
            if (!textarea) return;

            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            const tabSpaces = "  ";

            const newCode = code.substring(0, start) + tabSpaces + code.substring(end);
            handleCodeTextChange(newCode);

            setTimeout(() => {
                textarea.selectionStart = textarea.selectionEnd = start + tabSpaces.length;
            }, 0);
        }
    };

    // Serial Send input
    const handleSendSerial = (e) => {
        e.preventDefault();
        const trimmed = serialInputText.trim();
        if (trimmed && onSendSerialInput) {
            onSendSerialInput(trimmed);
            setSerialInputText("");
        }
    };

    // Target Board Display
    const currentBoard = useMemo(() => {
        const board = targetBoard || (availableBoards && availableBoards.length > 0 ? availableBoards[0] : null);
        if (board) {
            let name = board.name;
            const type = board.type || "";
            if (!name || name === "Microcontroller" || name === "Component") {
                if (type.includes("esp8266") || type.includes("nodemcu")) name = "ESP8266 NodeMCU";
                else if (type.includes("esp32-devkit") || type === "esp32") name = "ESP32 DevKit V1";
                else if (type.includes("esp32-s3")) name = "ESP32-S3 WROOM";
                else if (type.includes("mega")) name = "Arduino Mega 2560";
                else if (type.includes("nano")) name = "Arduino Nano";
                else if (type.includes("pico")) name = "Raspberry Pi Pico";
                else if (type.includes("nucleo")) name = "STM32 Nucleo";
                else if (type.includes("bluepill") || type.includes("blue-pill")) name = "STM32 Blue Pill";
                else if (type.includes("black-pill")) name = "STM32 Black Pill";
                else if (type.includes("teensy")) name = "Teensy 4.1";
                else if (type.includes("attiny")) name = "ATtiny85";
                else if (type.includes("lpc1768")) name = "NXP LPC1768";
                else if (type.includes("tiva")) name = "TI Tiva C LaunchPad";
                else if (type.includes("msp430")) name = "TI MSP430 LaunchPad";
                else if (type.includes("pic18")) name = "PIC18F4550";
                else if (type.includes("nrf52840")) name = "Nordic nRF52840";
                else name = "Arduino Uno R3";
            }
            const port = board.port || (
                type.includes("esp8266") ? "COM5" :
                type.includes("esp32") ? "COM7" :
                type.includes("pico") ? "COM4" :
                type.includes("stm32") ? "COM6" :
                type.includes("mega") ? "COM8" :
                "COM3"
            );
            return {
                id: board.id,
                name,
                type,
                port,
                designator: board.designator || ""
            };
        }
        return {
            id: "no-board",
            name: "No Board Detected",
            type: "none",
            port: "N/A",
            designator: ""
        };
    }, [targetBoard, availableBoards]);

    const [isBoardDropdownOpen, setIsBoardDropdownOpen] = useState(false);
    const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
    const [customWidth, setCustomWidth] = useState(null);
    const isResizingRef = useRef(false);

    // Auto-close dropdowns when clicking anywhere outside
    useEffect(() => {
        if (!isBoardDropdownOpen && !isLangDropdownOpen && !isExamplesOpen) return;
        const handleDocClick = (e) => {
            if (!e.target.closest(".board-selector-wrap")) {
                setIsBoardDropdownOpen(false);
            }
            if (!e.target.closest(".custom-lang-selector-wrap")) {
                setIsLangDropdownOpen(false);
            }
            if (!e.target.closest(".examples-dropdown-wrap")) {
                setIsExamplesOpen(false);
            }
        };
        document.addEventListener("mousedown", handleDocClick);
        return () => document.removeEventListener("mousedown", handleDocClick);
    }, [isBoardDropdownOpen, isLangDropdownOpen, isExamplesOpen]);

    const handleResizeMouseDown = useCallback((e) => {
        e.preventDefault();
        isResizingRef.current = true;
        const startX = e.clientX;
        const dockEl = document.querySelector(".code-editor-dock");
        const startWidth = dockEl ? dockEl.getBoundingClientRect().width : 600;

        const onMouseMove = (moveEvt) => {
            if (!isResizingRef.current) return;
            const deltaX = startX - moveEvt.clientX;
            const newWidth = Math.max(420, Math.min(window.innerWidth - 48, startWidth + deltaX));
            setCustomWidth(newWidth);
        };

        const onMouseUp = () => {
            isResizingRef.current = false;
            window.removeEventListener("mousemove", onMouseMove);
            window.removeEventListener("mouseup", onMouseUp);
        };

        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);
    }, []);

    return (
        <motion.div 
            className={`code-editor-dock mode-${editorMode.replace("_", "-")}`}
            style={customWidth ? { width: `${customWidth}px` } : undefined}
            initial={{ x: "100%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        >
            {/* Draggable Left Resize Handle for Custom Pixel Width */}
            <div 
                className="code-editor-resize-handle"
                onMouseDown={handleResizeMouseDown}
                onDoubleClick={() => setCustomWidth(null)}
                title="Drag left/right to resize width (Double-click to reset)"
            >
                <div className="resize-handle-bar" />
            </div>
            {/* ============================================================
               1. TOPBAR: Board Name, Mode Switcher, Actions
            ============================================================ */}
            <div className="code-editor-topbar">
                {/* Left: Selected Board Name Badge */}
                <div className="topbar-board-section">
                    {availableBoards.length > 1 ? (
                        <div className="board-selector-wrap">
                            <button
                                type="button"
                                className="board-pill-btn interactive"
                                onClick={() => setIsBoardDropdownOpen(prev => !prev)}
                                title="Switch Active Target Microcontroller"
                            >
                                <span className={`board-status-dot ${isExecuting ? "executing" : "idle"}`}></span>
                                <i className={currentBoard.type?.includes("esp") ? "ri-wifi-line board-icon" : currentBoard.type?.includes("pico") ? "ri-computer-line board-icon" : "ri-cpu-line board-icon"}></i>
                                <span className="board-name">{currentBoard.name}</span>
                                <span className="board-com-chip font-mono">{currentBoard.port}</span>
                                <i className="ri-arrow-down-s-line board-chevron"></i>
                            </button>

                            <AnimatePresence>
                                {isBoardDropdownOpen && (
                                    <motion.div 
                                        className="board-dropdown-menu"
                                        initial={{ opacity: 0, y: -4, scale: 0.96 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -4, scale: 0.96 }}
                                        transition={{ duration: 0.14 }}
                                    >
                                        <div className="board-dropdown-header font-mono">
                                            <span>TARGET HARDWARE ({availableBoards.length})</span>
                                        </div>
                                        {availableBoards.map(b => (
                                            <button
                                                key={b.id}
                                                type="button"
                                                className={`board-dropdown-item ${b.id === currentBoard.id ? "active" : ""}`}
                                                onClick={() => {
                                                    onSelectTargetBoard && onSelectTargetBoard(b.id);
                                                    setIsBoardDropdownOpen(false);
                                                }}
                                            >
                                                <i className={b.type?.includes("esp") ? "ri-wifi-line" : b.type?.includes("pico") ? "ri-computer-line" : "ri-cpu-line"}></i>
                                                <div className="board-item-details">
                                                    <span className="board-item-name">{b.name || "Microcontroller"}</span>
                                                    {b.designator && <span className="board-item-des font-mono">[{b.designator}]</span>}
                                                </div>
                                                {b.id === currentBoard.id && <i className="ri-check-line opt-check"></i>}
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    ) : (
                        <div className="board-pill-btn">
                            <span className={`board-status-dot ${isExecuting ? "executing" : "idle"}`}></span>
                            <i className={currentBoard.type?.includes("esp") ? "ri-wifi-line board-icon" : currentBoard.type?.includes("pico") ? "ri-computer-line board-icon" : "ri-cpu-line board-icon"}></i>
                            <span className="board-name">{currentBoard.name}</span>
                            <span className="board-com-chip font-mono">{currentBoard.port}</span>
                        </div>
                    )}
                </div>

                {/* Center-Right: Customized Language Dropdown */}
                <div className="topbar-language-section">
                    {editorMode === "text" ? (
                        <div className="custom-lang-selector-wrap">
                            <button
                                type="button"
                                className="custom-lang-trigger-btn"
                                onClick={() => setIsLangDropdownOpen(prev => !prev)}
                                title="Select Programming Language"
                            >
                                <span className={`lang-indicator-dot ${language === "micropython" ? "py" : language === "circuitpython" || language === "python" ? "cpy" : "cpp"}`}></span>
                                <span className="lang-trigger-name font-mono">
                                    {language === "micropython" ? "MicroPython" : language === "circuitpython" || language === "python" ? "CircuitPython" : "C++"}
                                </span>
                                <i className="ri-arrow-down-s-line lang-chevron"></i>
                            </button>

                            <AnimatePresence>
                                {isLangDropdownOpen && (
                                    <motion.div
                                        className="custom-lang-menu"
                                        initial={{ opacity: 0, y: -4, scale: 0.96 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -4, scale: 0.96 }}
                                        transition={{ duration: 0.14 }}
                                    >
                                        <button
                                            type="button"
                                            className={`lang-option-row ${language === "cpp" ? "active" : ""}`}
                                            onClick={() => {
                                                handleSwitchLanguage("cpp");
                                                setIsLangDropdownOpen(false);
                                            }}
                                        >
                                            <div className="lang-option-icon cpp">
                                                <i className="ri-code-s-slash-line"></i>
                                            </div>
                                            <div className="lang-option-text">
                                                <span className="lang-opt-title">C++</span>
                                                <span className="lang-opt-sub">Embedded C++ (.ino / .cpp)</span>
                                            </div>
                                            {language === "cpp" && <i className="ri-check-line opt-check"></i>}
                                        </button>

                                        <button
                                            type="button"
                                            className={`lang-option-row ${language === "micropython" ? "active" : ""}`}
                                            onClick={() => {
                                                handleSwitchLanguage("micropython");
                                                setIsLangDropdownOpen(false);
                                            }}
                                        >
                                            <div className="lang-option-icon py">
                                                <i className="ri-terminal-box-line"></i>
                                            </div>
                                            <div className="lang-option-text">
                                                <span className="lang-opt-title">MicroPython (.py)</span>
                                                <span className="lang-opt-sub">Lightweight Python for ESP & Pico</span>
                                            </div>
                                            {language === "micropython" && <i className="ri-check-line opt-check"></i>}
                                        </button>

                                        <button
                                            type="button"
                                            className={`lang-option-row ${language === "circuitpython" || language === "python" ? "active" : ""}`}
                                            onClick={() => {
                                                handleSwitchLanguage("circuitpython");
                                                setIsLangDropdownOpen(false);
                                            }}
                                        >
                                            <div className="lang-option-icon cpy">
                                                <i className="ri-cpu-line"></i>
                                            </div>
                                            <div className="lang-option-text">
                                                <span className="lang-opt-title">CircuitPython (.py)</span>
                                                <span className="lang-opt-sub">Adafruit Hardware Python</span>
                                            </div>
                                            {(language === "circuitpython" || language === "python") && <i className="ri-check-line opt-check"></i>}
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    ) : (
                        <div className="blocks-mode-chip font-mono">
                            <span className="lang-dot"></span>
                            <span>Target: Arduino C++</span>
                        </div>
                    )}
                </div>

                {/* Right: GCC Check + Upload & Run OR Stop + Re-Upload */}
                <div className="topbar-actions-section">
                    <button
                        type="button"
                        className="ide-topbar-action-btn"
                        onClick={handleGccCheck}
                        disabled={isGccChecking}
                        title="Run Strict C++ / Cloud GCC Syntax Verification"
                        style={{
                            background: gccStatus ? (gccStatus.ok ? "rgba(16,185,129,0.16)" : "rgba(239,68,68,0.16)") : "rgba(56,189,248,0.14)",
                            border: `1px solid ${gccStatus ? (gccStatus.ok ? "#10b981" : "#ef4444") : "rgba(56,189,248,0.35)"}`,
                            color: gccStatus ? (gccStatus.ok ? "#34d399" : "#fca5a5") : "#38bdf8"
                        }}
                    >
                        <i className={isGccChecking ? "ri-loader-4-line" : "ri-shield-check-line"}></i>
                        <span>{isGccChecking ? "..." : "GCC"}</span>
                    </button>
                    <button
                        type="button"
                        className="ide-topbar-action-btn"
                        onClick={() => setIsHwBridgeOpen(true)}
                        title="Real Hardware Bridge (WebSerial / Direct USB Flash)"
                        style={{ borderColor: "rgba(56,189,248,0.4)", color: "#7dd3fc" }}
                    >
                        <i className="ri-usb-line"></i>
                        <span>USB</span>
                    </button>
                    {!isExecuting ? (
                        <button
                            type="button"
                            className="ide-topbar-action-btn run-btn"
                            onClick={handleUpload}
                            title="Compile & Flash Sketch to Board (Ctrl+Enter)"
                        >
                            <i className="ri-play-fill"></i>
                            <span>Run</span>
                        </button>
                    ) : (
                        <div className="running-controls-cluster">
                            <button
                                type="button"
                                className="ide-topbar-action-btn stop-btn"
                                onClick={onStopExecution}
                                title="Stop Firmware Execution"
                            >
                                <i className="ri-stop-fill"></i>
                                <span>Stop</span>
                            </button>
                            <button
                                type="button"
                                className="ide-topbar-action-btn reupload-btn"
                                onClick={handleUpload}
                                title="Hot-Reload / Re-Upload Firmware (Ctrl+Enter)"
                            >
                                <i className="ri-restart-line"></i>
                                <span>Re-Upload</span>
                            </button>
                        </div>
                    )}

                    {/* Clean Close Button */}
                    <button
                        type="button"
                        className="ide-topbar-close-btn"
                        onClick={handleClose}
                        title="Close Code Editor (Esc)"
                    >
                        <i className="ri-close-line"></i>
                    </button>
                </div>
            </div>

            {/* ============================================================
               2. SUB-TOPBAR: File Tab, Unsaved Indicator '.', '+', Saved Files
            ============================================================ */}
            <div className="code-editor-filebar">
                <div className="filebar-left">
                    {/* Active File Tab */}
                    <div className="active-sketch-tab">
                        <i className="ri-file-code-line sketch-tab-icon"></i>
                        <span className="sketch-tab-name font-mono">{activeFileName}</span>
                        {/* Dot indicator: Appears when file is unsaved */}
                        {isDirty && (
                            <span 
                                className="unsaved-dot-indicator" 
                                title="Unsaved changes (Press Ctrl+S to save)"
                            >
                                ●
                            </span>
                        )}
                    </div>

                    {/* '+' Symbol beside file tab to create/clear new sketch */}
                    <button
                        type="button"
                        className="filebar-icon-btn add-sketch-btn"
                        onClick={handleNewSketch}
                        title="New Blank Sketch (+)"
                    >
                        <i className="ri-add-line"></i>
                    </button>

                    {/* 'Saved Files' button */}
                    <button
                        type="button"
                        className={`filebar-pill-btn saved-files-btn ${isSavedFilesOpen ? "active" : ""}`}
                        onClick={() => setIsSavedFilesOpen(prev => !prev)}
                        title="View Saved Files Library"
                    >
                        <i className="ri-folder-open-line"></i>
                        <span>Saved Files</span>
                        {savedFiles.length > 0 && (
                            <span className="saved-count-chip font-mono">{savedFiles.length}</span>
                        )}
                    </button>

                    {/* Quick Example Sketches Dropdown */}
                    <div className="examples-dropdown-wrap" style={{ position: "relative" }}>
                        <button
                            type="button"
                            className={`filebar-pill-btn examples-btn ${isExamplesOpen ? "active" : ""}`}
                            onClick={() => setIsExamplesOpen(prev => !prev)}
                            title="Load Example Hardware & IoT Sketches"
                        >
                            <i className="ri-book-open-line"></i>
                            <span>Examples</span>
                            <i className="ri-arrow-down-s-line"></i>
                        </button>
                        {isExamplesOpen && (
                            <div 
                                className="examples-dropdown-menu"
                                style={{
                                    position: "absolute",
                                    top: "100%",
                                    left: 0,
                                    marginTop: "6px",
                                    background: "rgba(15, 23, 42, 0.96)",
                                    border: "1px solid rgba(255, 255, 255, 0.12)",
                                    borderRadius: "8px",
                                    padding: "6px",
                                    boxShadow: "0 10px 25px rgba(0,0,0,0.6)",
                                    zIndex: 100,
                                    minWidth: "210px",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "3px"
                                }}
                            >
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("blink", "blink.ino")}
                                    style={{ background: "transparent", border: "none", color: "#f8fafc", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}
                                >
                                    💡 <span>Blink (LED_BUILTIN)</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("button_led", "button_led.ino")}
                                    style={{ background: "transparent", border: "none", color: "#f8fafc", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}
                                >
                                    🔘 <span>Button + LED</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("servo", "servo_sweep.ino")}
                                    style={{ background: "transparent", border: "none", color: "#f8fafc", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}
                                >
                                    🦾 <span>Servo Sweep (&lt;Servo.h&gt;)</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("lcd", "lcd_1602.ino")}
                                    style={{ background: "transparent", border: "none", color: "#f8fafc", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px" }}
                                >
                                    📟 <span>16x2 LCD (&lt;LiquidCrystal_I2C.h&gt;)</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("esp8266_webserver", "esp8266_webserver.ino")}
                                    style={{ background: "transparent", border: "none", color: "#38bdf8", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px", fontWeight: "600" }}
                                >
                                    🌐 <span>ESP8266 Web Server & Website</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("wifi_robot_car", "wifi_robot_car.ino")}
                                    style={{ background: "transparent", border: "none", color: "#34d399", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px", fontWeight: "700" }}
                                >
                                    🚗 <span>Wi-Fi Robot Car (NodeMCU + L298N)</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("esp8266_smart_home", "smart_home_hub.ino")}
                                    style={{ background: "transparent", border: "none", color: "#facc15", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px", fontWeight: "700" }}
                                >
                                    🏠 <span>Smart Home Hub (Lights, Fan & Lock)</span>
                                </button>
                                <button 
                                    type="button" 
                                    className="example-item-btn" 
                                    onClick={() => loadExample("iot_wifi_mqtt", "esp32_iot.ino")}
                                    style={{ background: "transparent", border: "none", color: "#06b6d4", padding: "6px 10px", textAlign: "left", borderRadius: "5px", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "6px", fontWeight: "600" }}
                                >
                                    📡 <span>ESP32 IoT & MQTT (&lt;WiFi.h&gt;)</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="filebar-right">
                    {/* Save Button (Ctrl+S popup trigger) */}
                    <button
                        type="button"
                        className="filebar-pill-btn save-sketch-btn"
                        onClick={() => {
                            setSaveFileNameInput(activeFileName);
                            setIsSaveModalOpen(true);
                        }}
                        title="Save Sketch to Website Library (Ctrl+S)"
                    >
                        <i className="ri-save-3-line"></i>
                        <span>Save</span>
                        <kbd className="save-kbd-badge font-mono">Ctrl+S</kbd>
                    </button>

                    {/* Serial Monitor Toggle */}
                    <button
                        type="button"
                        className={`filebar-pill-btn serial-pill-btn ${isInbuiltSerialOpen ? "active" : ""}`}
                        onClick={() => setIsInbuiltSerialOpen(prev => !prev)}
                        title="Toggle Built-in Serial Monitor"
                    >
                        <i className="ri-terminal-box-line"></i>
                        <span>Serial</span>
                    </button>
                </div>
            </div>

            {/* ============================================================
               3. EDITOR WORKSPACE (Blocks vs Blocks+Text vs Text)
                  With Vertical Mode Selection Rail on the Right
            ============================================================ */}
            <div className="code-editor-workspace-shell">
                <div className="code-editor-main-canvas">
                    {languageMismatch && (
                        <div className="lang-mismatch-banner" role="alert">
                            <div className="lang-mismatch-info">
                                <i className="ri-error-warning-fill"></i>
                                <span>{languageMismatch.message}</span>
                            </div>
                            <button
                                type="button"
                                className="lang-mismatch-fix-btn"
                                onClick={() => handleSwitchLanguage(languageMismatch.detected, { preserveCode: true })}
                            >
                                Switch to {LANGUAGE_LABELS[languageMismatch.detected] || languageMismatch.detected}
                            </button>
                        </div>
                    )}
                    {editorMode === "blocks" ? (
                        /* Pure Visual Blocks Mode */
                        <div className={`code-editor-blocks-container ${isInbuiltSerialOpen ? "with-serial-split" : ""}`}>
                            <BlockCanvas sourceCode={code} onBlocksCodeChange={handleBlocksCodeChange} />
                        </div>
                    ) : editorMode === "blocks_text" ? (
                        /* Split Blocks + Live C++ Preview Mode */
                        <div className={`code-editor-split-body ${isInbuiltSerialOpen ? "with-serial-split" : ""}`}>
                            <div className="split-blocks-pane">
                                <BlockCanvas sourceCode={code} onBlocksCodeChange={handleBlocksCodeChange} />
                            </div>
                            <div className="split-text-preview-pane">
                                <div className="split-preview-header">
                                    <div className="preview-header-title">
                                        <i className="ri-code-box-line"></i>
                                        <span>Live Arduino C++</span>
                                        <span className="live-badge">AUTO-GENERATED</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="copy-preview-btn"
                                        onClick={async () => {
                                            const ok = await copyTextToClipboard(code);
                                            if (ok) {
                                                showToast("📋 Copied Live C++ Code!");
                                            } else {
                                                showToast("⚠️ Could not access clipboard");
                                            }
                                        }}
                                        title="Copy Generated C++ Code"
                                    >
                                        <i className="ri-file-copy-line"></i>
                                        <span>Copy</span>
                                    </button>
                                </div>
                                <div className="split-preview-content">
                                    <div className="line-numbers-gutter">
                                        {lineNumbers.map(n => (
                                            <div key={n} className="line-num font-mono">{n}</div>
                                        ))}
                                    </div>
                                    <pre className="split-code-preview font-mono">
                                        <code dangerouslySetInnerHTML={{ __html: highlightedCode + "\n" }} />
                                    </pre>
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* Pure Text Mode (C++ / MicroPython) */
                        <div className={`code-editor-body ${isInbuiltSerialOpen ? "with-serial-split" : ""}`}>
                            {/* Line numbers gutter */}
                            <div className="line-numbers-gutter" ref={lineNumbersRef}>
                                {lineNumbers.map(n => (
                                    <div key={n} className="line-num font-mono">{n}</div>
                                ))}
                            </div>

                            {/* Main Code Input Container with Syntax Highlighting Overlay */}
                            <div className="code-input-container">
                                <pre 
                                    ref={overlayRef}
                                    className="code-syntax-overlay font-mono" 
                                    aria-hidden="true"
                                >
                                    <code dangerouslySetInnerHTML={{ __html: highlightedCode + "\n" }} />
                                </pre>

                                <textarea
                                    ref={textareaRef}
                                    className="code-textarea font-mono"
                                    value={code}
                                    onChange={(e) => handleCodeTextChange(e.target.value)}
                                    onScroll={handleScroll}
                                    onKeyDown={handleKeyDown}
                                    spellCheck={false}
                                    autoCapitalize="off"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    placeholder="// Enter your C++ / Arduino sketch here..."
                                />
                            </div>
                        </div>
                    )}

                    {/* Inbuilt Serial Monitor */}
                    <AnimatePresence>
                        {isInbuiltSerialOpen && (
                            <motion.div 
                                className="code-inbuilt-serial-pane"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 210, opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.18, ease: "easeOut" }}
                            >
                                <div className="inbuilt-serial-header">
                                    <div className="serial-header-left">
                                        <span className="serial-title">
                                            <i className="ri-terminal-box-line"></i>
                                            <span>Serial Monitor</span>
                                        </span>
                                        <span className="serial-port-chip font-mono">
                                            USB {currentBoard.port} @ {baudRate} Baud
                                        </span>
                                        <span className="serial-status-tag online">● ONLINE</span>
                                    </div>

                                    <div className="serial-header-right">
                                        <button
                                            type="button"
                                            className={`serial-icon-btn ${showTimestamps ? "active" : ""}`}
                                            onClick={() => setShowTimestamps(!showTimestamps)}
                                            title="Toggle Timestamps"
                                        >
                                            <i className="ri-time-line"></i>
                                        </button>
                                        <button
                                            type="button"
                                            className={`serial-icon-btn ${autoScroll ? "active" : ""}`}
                                            onClick={() => setAutoScroll(!autoScroll)}
                                            title="Auto-scroll"
                                        >
                                            <i className="ri-arrow-down-double-line"></i>
                                        </button>
                                        <button
                                            type="button"
                                            className={`serial-icon-btn copy-serial-btn ${isSerialCopied ? "active copy-success" : ""}`}
                                            onClick={handleCopySerialLogs}
                                            title={isSerialCopied ? "Copied to Clipboard!" : "Copy Serial Monitor Output"}
                                        >
                                            <i className={isSerialCopied ? "ri-check-line" : "ri-file-copy-line"}></i>
                                        </button>
                                        <button
                                            type="button"
                                            className="serial-icon-btn"
                                            onClick={onClearSerialLogs}
                                            title="Clear Terminal Output"
                                        >
                                            <i className="ri-delete-bin-line"></i>
                                        </button>
                                    </div>
                                </div>

                                <div className="inbuilt-serial-output font-mono" ref={serialOutputRef}>
                                    {serialLogs.length === 0 ? (
                                        <div className="serial-empty-placeholder">
                                            <i className="ri-terminal-line"></i>
                                            <span>Serial interface active. Listening for Serial.print() telemetry...</span>
                                        </div>
                                    ) : (
                                        serialLogs.map((log, idx) => (
                                            <div key={log.id || idx} className={`serial-log-entry ${log.type || "output"}`}>
                                                {showTimestamps && log.timestamp && (
                                                    <span className="entry-time">[{log.timestamp}]</span>
                                                )}
                                                <span className="entry-text">{log.text || log.message}</span>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <form className="inbuilt-serial-input-form" onSubmit={handleSendSerial}>
                                    <span className="input-prompt font-mono">&gt;</span>
                                    <input
                                        type="text"
                                        className="serial-input-field font-mono"
                                        placeholder="Send message or command to MCU..."
                                        value={serialInputText}
                                        onChange={(e) => setSerialInputText(e.target.value)}
                                    />
                                    <button type="submit" className="serial-send-btn font-mono" title="Send (Enter)">
                                        <i className="ri-send-plane-2-fill"></i>
                                        <span>Send</span>
                                    </button>
                                </form>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* ============================================================
                   CODE EDITOR RIGHT SIDEBAR RAIL (Text, Text+Block, Block)
                   Styled like the workspace right sidebar
                ============================================================ */}
                <aside className="code-editor-right-rail" aria-label="Editor View Modes">
                    <div className="editor-rail-icons">
                        {/* 1. Text Mode */}
                        <button
                            type="button"
                            className={`editor-rail-btn ${editorMode === "text" ? "active" : ""}`}
                            style={{ "--rail-color": "#38bdf8" }}
                            onClick={() => handleSwitchEditorMode("text")}
                            title="Text (C++ / MicroPython)"
                        >
                            <i className="ri-code-s-slash-line"></i>
                            <span className="editor-rail-label">TEXT</span>
                            <span className="editor-rail-tooltip">Text (C++ / Python)</span>
                        </button>

                        {/* 2. Text + Block Mode */}
                        <button
                            type="button"
                            className={`editor-rail-btn ${editorMode === "blocks_text" ? "active" : ""}`}
                            style={{ "--rail-color": "#a855f7" }}
                            onClick={() => handleSwitchEditorMode("blocks_text")}
                            title="Text + Block (Split View)"
                        >
                            <i className="ri-layout-column-line"></i>
                            <span className="editor-rail-label">SPLIT</span>
                            <span className="editor-rail-tooltip">Text + Block</span>
                        </button>

                        {/* 3. Block Mode */}
                        <button
                            type="button"
                            className={`editor-rail-btn ${editorMode === "blocks" ? "active" : ""}`}
                            style={{ "--rail-color": "#10b981" }}
                            onClick={() => handleSwitchEditorMode("blocks")}
                            title="Block (Visual Scratch)"
                        >
                            <i className="ri-puzzle-line"></i>
                            <span className="editor-rail-label">BLOCK</span>
                            <span className="editor-rail-tooltip">Block</span>
                        </button>
                    </div>
                </aside>
            </div>

            {/* ============================================================
               5. POPUP MODAL: SAVE SKETCH TO WEBSITE (Ctrl+S)
            ============================================================ */}
            <AnimatePresence>
                {isSaveModalOpen && (
                    <div className="ide-modal-backdrop" onClick={() => setIsSaveModalOpen(false)}>
                        <motion.div 
                            className="ide-modal-card"
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                            transition={{ duration: 0.18 }}
                        >
                            <div className="ide-modal-header">
                                <div className="modal-title-wrap">
                                    <i className="ri-save-3-line modal-icon"></i>
                                    <h3>Save Sketch to TwinLab</h3>
                                </div>
                                <button 
                                    type="button" 
                                    className="modal-close-btn"
                                    onClick={() => setIsSaveModalOpen(false)}
                                >
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <form onSubmit={handleCommitSaveFile} className="ide-modal-form">
                                <p className="modal-desc">
                                    Choose a file name for this sketch. It will be saved into your website library.
                                </p>

                                <div className="modal-field-group">
                                    <label className="modal-field-label">File Name</label>
                                    <div className="modal-input-wrap">
                                        <input
                                            type="text"
                                            className="modal-text-input font-mono"
                                            value={saveFileNameInput}
                                            onChange={(e) => setSaveFileNameInput(e.target.value)}
                                            placeholder="my_sketch.ino"
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                <div className="modal-actions">
                                    <button
                                        type="button"
                                        className="modal-btn secondary"
                                        onClick={() => setIsSaveModalOpen(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="modal-btn primary"
                                    >
                                        <i className="ri-check-line"></i>
                                        <span>Save File</span>
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* ============================================================
               6. POPUP MODAL: SAVED FILES LIBRARY
            ============================================================ */}
            <AnimatePresence>
                {isSavedFilesOpen && (
                    <div className="ide-modal-backdrop" onClick={() => setIsSavedFilesOpen(false)}>
                        <motion.div 
                            className="ide-modal-card saved-files-modal"
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                            transition={{ duration: 0.18 }}
                        >
                            <div className="ide-modal-header">
                                <div className="modal-title-wrap">
                                    <i className="ri-folder-open-line modal-icon"></i>
                                    <h3>Saved Sketches Library</h3>
                                    <span className="saved-library-chip font-mono">{savedFiles.length} files</span>
                                </div>
                                <button 
                                    type="button" 
                                    className="modal-close-btn"
                                    onClick={() => setIsSavedFilesOpen(false)}
                                >
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <div className="saved-files-list">
                                {savedFiles.length === 0 ? (
                                    <div className="saved-files-empty">
                                        <i className="ri-file-code-line empty-icon"></i>
                                        <h4>No Saved Files Yet</h4>
                                        <p>Save your active sketch with <kbd>Ctrl+S</kbd> to access it here anytime.</p>
                                    </div>
                                ) : (
                                    savedFiles.map((file) => (
                                        <div 
                                            key={file.id} 
                                            className={`saved-file-row ${file.name === activeFileName ? "current-active" : ""}`}
                                            onClick={() => handleOpenSavedFile(file)}
                                        >
                                            <div className="file-info-group">
                                                <i className="ri-file-code-fill file-row-icon"></i>
                                                <div className="file-texts">
                                                    <span className="file-name font-mono">{file.name}</span>
                                                    <span className="file-meta font-mono">
                                                        {file.board} • {file.updatedAt || "Saved"}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="file-actions-group">
                                                <button
                                                    type="button"
                                                    className="file-open-btn"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleOpenSavedFile(file);
                                                    }}
                                                    title="Open in Code Editor"
                                                >
                                                    <i className="ri-folder-open-fill"></i>
                                                    <span>Open</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="file-delete-btn"
                                                    onClick={(e) => handleDeleteSavedFile(file.id, e)}
                                                    title="Delete File"
                                                >
                                                    <i className="ri-delete-bin-line"></i>
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="modal-footer-row">
                                <button
                                    type="button"
                                    className="modal-btn secondary"
                                    onClick={() => setIsSavedFilesOpen(false)}
                                >
                                    Close Library
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Mode Switch Warning Modal */}
            <AnimatePresence>
                {isModeSwitchModalOpen && (
                    <div className="ide-modal-backdrop" onClick={() => setIsModeSwitchModalOpen(false)}>
                        <motion.div 
                            className="ide-modal-card mode-switch-modal-card"
                            onClick={(e) => e.stopPropagation()}
                            initial={{ opacity: 0, scale: 0.95, y: 8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 8 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        >
                            <div className="ide-modal-header">
                                <div className="modal-title-wrap">
                                    <i className="ri-shuffle-line modal-icon"></i>
                                    <h3>Switch Editor Mode?</h3>
                                </div>
                                <button
                                    type="button"
                                    className="modal-close-btn"
                                    onClick={() => setIsModeSwitchModalOpen(false)}
                                >
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <div className="ide-modal-body mode-switch-body">
                                {pendingSwitchMode === "text" ? (
                                    <div className="mode-switch-explanation">
                                        <p>
                                            Switching to <strong>Text Mode</strong> lets you write and edit code directly in C++ or MicroPython.
                                        </p>
                                        <div className="mode-switch-notice">
                                            <i className="ri-information-line"></i>
                                            <span>
                                                Your custom text sketch is automatically backed up and restored whenever you return to Text Mode.
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mode-switch-explanation">
                                        <p>
                                            Switching to <strong>Blocks Mode</strong> lets you construct sketches using visual puzzle blocks.
                                        </p>
                                        <div className="mode-switch-notice">
                                            <i className="ri-shield-check-line" style={{ color: "#10b981" }}></i>
                                            <span>
                                                Don't worry: your custom text code is automatically backed up and will be restored when you switch back to Text Mode.
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="modal-actions mode-switch-footer">
                                <button
                                    type="button"
                                    className="modal-btn secondary"
                                    onClick={() => setIsModeSwitchModalOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="modal-btn primary"
                                    onClick={confirmModeSwitch}
                                >
                                    <span>Continue</span>
                                    <i className="ri-arrow-right-line"></i>
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Inline Editor Toast Notification */}
            <AnimatePresence>
                {editorToast && (
                    <motion.div 
                        className="editor-inline-toast font-mono"
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.16 }}
                    >
                        <i className="ri-checkbox-circle-fill"></i>
                        <span>{editorToast}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {isHwBridgeOpen && (
                <HardwareBridgeModal
                    code={code}
                    language={language}
                    boardType={targetBoard?.type || targetBoard?.id || "arduino-uno"}
                    onClose={() => setIsHwBridgeOpen(false)}
                />
            )}
        </motion.div>
    );
}

export default CodeEditor;
