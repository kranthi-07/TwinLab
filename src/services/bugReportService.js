import authService from "./authService";
import { db, isFirebaseConfigured } from "./firebase";
import { isAppOnline, reportNetworkFailure, reportNetworkSuccess } from "../utils/networkStatus";
import {
    collection,
    deleteDoc,
    doc,
    getDocs,
    orderBy,
    query,
    setDoc
} from "firebase/firestore";

const BUG_STORAGE_KEY = "twinlab_bug_reports_v1";

function getLocalBugReports() {
    try {
        const raw = localStorage.getItem(BUG_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {}
    return [];
}

function saveLocalBugReports(list) {
    try {
        localStorage.setItem(BUG_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
    } catch {}
}

export async function compressScreenshotFile(file, maxWidth = 1280, quality = 0.72) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type?.startsWith("image/")) {
            reject(new Error("Please select an image file (PNG, JPG, WebP)."));
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Failed to read image file."));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("Invalid image file."));
            img.onload = () => {
                const scale = Math.min(1, maxWidth / (img.width || maxWidth));
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);
                const dataUrl = canvas.toDataURL("image/jpeg", quality);
                resolve(dataUrl);
            };
            img.src = String(reader.result || "");
        };
        reader.readAsDataURL(file);
    });
}

export const bugReportService = {
    async submitBugReport({ title, category = "UI / Layout", severity = "Medium", description, steps = "", screenshots = [] }) {
        const cleanTitle = (title || "").trim();
        const cleanDesc = (description || "").trim();
        if (!cleanTitle || !cleanDesc) {
            return { success: false, error: "Please provide both a bug title and description." };
        }

        const user = authService.getCurrentUser();
        const id = `bug-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const entry = {
            id,
            title: cleanTitle.slice(0, 160),
            category: String(category || "General").slice(0, 60),
            severity: String(severity || "Medium").slice(0, 30),
            description: cleanDesc.slice(0, 3000),
            steps: String(steps || "").trim().slice(0, 2000),
            screenshots: Array.isArray(screenshots) ? screenshots.slice(0, 3) : [],
            reporterName: String(user?.name || "Guest Engineer").slice(0, 100),
            reporterEmail: String(user?.email || "guest").slice(0, 254),
            reporterId: String(user?.id || "guest").slice(0, 128),
            environment: {
                platform: typeof window !== "undefined" && window.twinlabDesktop?.isDesktopApp ? "Desktop App" : "Web Browser",
                viewport: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : "unknown",
                userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 180) : "unknown"
            },
            status: "open",
            createdAt: new Date().toISOString()
        };

        const local = getLocalBugReports();
        saveLocalBugReports([entry, ...local]);

        if (isFirebaseConfigured && db) {
            try {
                await setDoc(doc(db, "bug_reports", id), entry);
            } catch (err) {
                console.warn("⚠️ [TwinLab] Bug report Firestore fallback:", err?.message || err);
            }
        }

        return { success: true, report: entry };
    },

    async getBugReports() {
        const local = getLocalBugReports();
        if (isFirebaseConfigured && db && isAppOnline()) {
            try {
                const q = query(collection(db, "bug_reports"), orderBy("createdAt", "desc"));
                const snap = await Promise.race([
                    getDocs(q),
                    new Promise((_, reject) => setTimeout(() => reject(new Error("Bug reports timeout")), 2500))
                ]);
                const remote = [];
                snap.forEach((docSnap) => remote.push({ ...docSnap.data(), id: docSnap.id }));
                const mergedMap = new Map();
                remote.forEach((r) => mergedMap.set(r.id, r));
                local.forEach((r) => {
                    if (r && !mergedMap.has(r.id)) mergedMap.set(r.id, r);
                });
                const merged = Array.from(mergedMap.values()).sort((a, b) =>
                    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
                );
                saveLocalBugReports(merged);
                reportNetworkSuccess();
                return merged;
            } catch (err) {
                reportNetworkFailure();
                console.warn("⚠️ [TwinLab] Bug reports Firestore read fallback:", err?.message || err);
            }
        }
        return local;
    },

    async updateBugStatus(reportId, status) {
        const nextStatus = ["open", "in_progress", "resolved"].includes(status) ? status : "open";
        const next = getLocalBugReports().map((r) => (r.id === reportId ? { ...r, status: nextStatus } : r));
        saveLocalBugReports(next);
        if (isFirebaseConfigured && db) {
            try {
                await setDoc(doc(db, "bug_reports", reportId), { status: nextStatus }, { merge: true });
            } catch (err) {
                console.warn("⚠️ [TwinLab] Bug status update fallback:", err?.message || err);
            }
        }
        return next;
    },

    async deleteBugReport(reportId) {
        const next = getLocalBugReports().filter((r) => r.id !== reportId);
        saveLocalBugReports(next);
        if (isFirebaseConfigured && db) {
            try {
                await deleteDoc(doc(db, "bug_reports", reportId));
            } catch (err) {
                console.warn("⚠️ [TwinLab] Bug report delete fallback:", err?.message || err);
            }
        }
        return next;
    }
};

export default bugReportService;
