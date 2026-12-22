/**
 * TwinLab X Security Scanner for .twin / .json Project Files & Shared Snapshots
 * Detects suspicious code injection, storage theft, external exfiltration, and prototype pollution.
 */

const DANGEROUS_CODE_PATTERNS = [
    {
        id: "eval-exec",
        severity: "high",
        label: "Dynamic code execution (eval / Function)",
        regex: /\b(?:eval|Function)\s*\(/i
    },
    {
        id: "storage-access",
        severity: "high",
        label: "Browser storage or cookie access (localStorage / document.cookie)",
        regex: /\b(?:localStorage|sessionStorage|indexedDB|document\.cookie)\b/i
    },
    {
        id: "dom-escape",
        severity: "high",
        label: "Parent window / DOM tampering (window.parent / window.top / document.write)",
        regex: /\b(?:window\.parent|window\.top|document\.write|innerHTML\s*=|outerHTML\s*=)\b/i
    },
    {
        id: "external-network",
        severity: "high",
        label: "External network request (fetch / XHR / WebSocket / sendBeacon to external URL)",
        regex: /(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(\s*['"`]https?:\/\//i
    },
    {
        id: "dynamic-import",
        severity: "medium",
        label: "Dynamic module import or require()",
        regex: /\b(?:import\s*\(|require\s*\()/i
    },
    {
        id: "obfuscation",
        severity: "medium",
        label: "Obfuscated payload (atob / String.fromCharCode chain)",
        regex: /\b(?:atob\s*\(|String\.fromCharCode\s*\([^)]{12,}\))/i
    },
    {
        id: "xss-handler",
        severity: "medium",
        label: "Inline HTML event handler injection (onerror= / onload=)",
        regex: /\bon(?:error|load|mouseover|focus)\s*=/i
    }
];

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function scanObjectForPrototypePollution(obj, path = "root", hits = []) {
    if (!obj || typeof obj !== "object") return hits;
    if (Array.isArray(obj)) {
        obj.forEach((item, idx) => scanObjectForPrototypePollution(item, `${path}[${idx}]`, hits));
        return hits;
    }
    for (const key of Object.keys(obj)) {
        if (FORBIDDEN_KEYS.has(key)) {
            hits.push({
                id: "proto-pollution",
                severity: "high",
                source: path,
                label: `Suspicious prototype-pollution key "${key}"`
            });
        } else {
            scanObjectForPrototypePollution(obj[key], `${path}.${key}`, hits);
        }
    }
    return hits;
}

function scanCodeString(code, sourceName, findings) {
    if (typeof code !== "string" || !code.trim()) return;
    // Allow TwinLab's own ESP32 WebServer HTML patterns inside String html = "...";
    // while still catching dangerous browser-side exfiltration or eval/cookie/storage access.
    for (const rule of DANGEROUS_CODE_PATTERNS) {
        if (rule.regex.test(code)) {
            findings.push({
                id: rule.id,
                severity: rule.severity,
                source: sourceName,
                label: rule.label
            });
        }
    }
}

/**
 * Scans a parsed .twin project object and returns { isSafe, riskLevel, findings }.
 */
export function scanTwinProjectSecurity(project, rawText = "") {
    const findings = [];

    if (rawText && (/"__proto__"\s*:|"constructor"\s*:|"prototype"\s*:/).test(rawText)) {
        findings.push({
            id: "raw-proto-pollution",
            severity: "high",
            source: "JSON Payload",
            label: "Suspicious prototype-pollution key detected in raw .twin file"
        });
    }

    if (project && typeof project === "object") {
        scanObjectForPrototypePollution(project, "project", findings);

        scanCodeString(project.firmwareCode, "Project Firmware", findings);

        (project.components || []).forEach((comp, idx) => {
            const label = comp.name || comp.type || `Component #${idx + 1}`;
            scanCodeString(comp.flashedCode, `${label} (flashedCode)`, findings);
            scanCodeString(comp.codeDraft, `${label} (codeDraft)`, findings);
            scanCodeString(comp.firmwareCode, `${label} (firmwareCode)`, findings);
        });

        if ((project.components || []).length > 400) {
            findings.push({
                id: "oversized-components",
                severity: "medium",
                source: "Project Structure",
                label: `Unusually large component count (${project.components.length} parts)`
            });
        }
    }

    // Deduplicate by id + source
    const unique = [];
    const seen = new Set();
    for (const f of findings) {
        const k = `${f.id}:${f.source}`;
        if (!seen.has(k)) {
            seen.add(k);
            unique.push(f);
        }
    }

    const hasHigh = unique.some((f) => f.severity === "high");
    const riskLevel = unique.length === 0 ? "safe" : hasHigh ? "high" : "medium";

    return {
        isSafe: unique.length === 0,
        riskLevel,
        findings: unique
    };
}
