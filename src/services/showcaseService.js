import authService from "./authService";
import { db, isFirebaseConfigured } from "./firebase";
import {
    collection,
    doc,
    getDocs,
    setDoc,
    orderBy,
    query
} from "firebase/firestore";

const SHOWCASE_STORAGE_KEY = "twinlab_community_showcase_v1";
const SHOWCASE_VOTES_KEY = "twinlab_showcase_user_votes_v1";

const DEFAULT_SHOWCASE_PROJECTS = [
    {
        id: "sc-exp01-truck",
        name: "EXP-01 Wi-Fi RC Truck + OLED & AEB",
        chip: "ESP32-S3",
        category: "Robotics & Drones",
        tags: ["ESP32", "L298N", "SG90", "OLED", "Wi-Fi"],
        accent: "#38bdf8",
        authorName: "Kranthi Labs",
        description: "Full-stack 4WD/2WD RC truck powered by ESP32 SoftAP WebServer, L298N dual H-bridge, SG90 front steering servo, SSD1306 telemetry OLED, and HC-SR04 Autonomous Emergency Braking.",
        thoughts: "Tuning the servo center to 90 deg and adding a 50ms throttle deadband eliminated jitter on mobile landscape controls. Next step: add headlights and speed telemetry.",
        ratingSum: 97,
        ratingCount: 20,
        likes: 42,
        remixes: 19,
        views: 184,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        comments: [
            { id: "c1", author: "Arjun ECE", text: "The mobile landscape steering + OLED sync works super smoothly!", createdAt: new Date(Date.now() - 3600000 * 14).toISOString() },
            { id: "c2", author: "Maya R.", text: "Remixed this for my college robotics demo — AEB saved it from crashing in 3D Arena.", createdAt: new Date(Date.now() - 3600000 * 5).toISOString() }
        ],
        components: [
            { id: "esp-sc1", type: "esp32-devkit", name: "ESP32 DevKit V1", x: 224, y: 160, rotation: 0 },
            { id: "l298-sc1", type: "module-l298n", name: "L298N Driver", x: 464, y: 144, rotation: 0 },
            { id: "m1-sc1", type: "motor-geared", name: "Left BO Motor", x: 64, y: 144, rotation: 0 },
            { id: "m2-sc1", type: "motor-geared", name: "Right BO Motor", x: 64, y: 288, rotation: 0 },
            { id: "srv-sc1", type: "servo-sg90", name: "Steering Servo", x: 672, y: 160, rotation: 0 },
            { id: "oled-sc1", type: "oled-ssd1306", name: "OLED 128x64", x: 480, y: 352, rotation: 0 },
            { id: "bat-sc1", type: "battery-aa", name: "6V Battery Pack", x: 688, y: 320, rotation: 0 }
        ],
        wires: [
            { id: "w1", color: "#ef4444", points: [{ x: 708, y: 306 }, { x: 474, y: 194 }] },
            { id: "w2", color: "#1e293b", points: [{ x: 764, y: 306 }, { x: 474, y: 226 }] },
            { id: "w3", color: "#38bdf8", points: [{ x: 416, y: 240 }, { x: 576, y: 360 }] },
            { id: "w4", color: "#10b981", points: [{ x: 416, y: 288 }, { x: 592, y: 360 }] },
            { id: "w5", color: "#f97316", points: [{ x: 240, y: 304 }, { x: 704, y: 160 }] }
        ],
        firmwareCode: "// EXP-01 Truck Wi-Fi Cockpit\n#include <WiFi.h>\n#include <WebServer.h>\n#include <Servo.h>\nvoid setup(){ Serial.begin(115200); }\nvoid loop(){}"
    },
    {
        id: "sc-xquad-drone",
        name: "X-Quad 4-BLDC Brushless Drone + GCS",
        chip: "ESP32-S3",
        category: "Robotics & Drones",
        tags: ["Drone", "BLDC", "ESC", "MPU6050", "GCS"],
        accent: "#a855f7",
        authorName: "AeroTwin Studio",
        description: "Quadcopter flight controller with 4x 30A ESCs, 4x 2300KV BLDC motors, MPU-6050 6-axis IMU, 3S 11.1V LiPo, OLED telemetry, and dual-thumb X-QUAD GCS v4.0 web cockpit.",
        thoughts: "Adding yaw mixing across CW (M1, M4) and CCW (M2, M3) motors made 3D Arena hovering way more stable. Always verify ESC signal grounds share a common reference.",
        ratingSum: 73,
        ratingCount: 15,
        likes: 37,
        remixes: 14,
        views: 152,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        comments: [
            { id: "c3", author: "Dev Patel", text: "The artificial horizon + 4-motor mixer radar on the phone controller looks sick!", createdAt: new Date(Date.now() - 3600000 * 9).toISOString() }
        ],
        components: [
            { id: "fc-sc2", type: "esp32-devkit", name: "ESP32 Flight Controller", x: 384, y: 176, rotation: 0 },
            { id: "b1-sc2", type: "motor-bldc", name: "M1 FL", x: 64, y: 64, rotation: 0 },
            { id: "b2-sc2", type: "motor-bldc", name: "M2 FR", x: 800, y: 64, rotation: 0 },
            { id: "b3-sc2", type: "motor-bldc", name: "M3 RL", x: 64, y: 368, rotation: 0 },
            { id: "b4-sc2", type: "motor-bldc", name: "M4 RR", x: 800, y: 368, rotation: 0 },
            { id: "e1-sc2", type: "esc-30a", name: "ESC 1", x: 208, y: 96, rotation: 0 },
            { id: "e2-sc2", type: "esc-30a", name: "ESC 2", x: 640, y: 96, rotation: 0 },
            { id: "lipo-sc2", type: "battery-lipo", name: "3S 11.1V LiPo", x: 432, y: 448, rotation: 0 },
            { id: "imu-sc2", type: "sensor-mpu6050", name: "MPU-6050", x: 448, y: 64, rotation: 0 }
        ],
        wires: [
            { id: "dw1", color: "#f97316", points: [{ x: 400, y: 384 }, { x: 208, y: 144 }] },
            { id: "dw2", color: "#f97316", points: [{ x: 400, y: 368 }, { x: 640, y: 144 }] },
            { id: "dw3", color: "#ef4444", points: [{ x: 544, y: 464 }, { x: 208, y: 112 }] },
            { id: "dw4", color: "#ef4444", points: [{ x: 544, y: 464 }, { x: 640, y: 112 }] }
        ],
        firmwareCode: "// X-Quad Flight Controller\n#include <Servo.h>\nServo esc1, esc2, esc3, esc4;\nvoid setup(){}\nvoid loop(){}"
    },
    {
        id: "sc-555-osc",
        name: "NE555 Astable Pulse & RC Filter Lab",
        chip: "NE555",
        category: "Analog & Power",
        tags: ["555", "MNA", "Oscilloscope", "Analog"],
        accent: "#10b981",
        authorName: "Prof. Meera K.",
        description: "Classic NE555 astable multivibrator tuned for ~1.4Hz LED pulse output, demonstrating live MNA transient charging curves on the TwinLab Oscilloscope.",
        thoughts: "Great starter bench for ECE labs: students can swap the timing capacitor between 10uF and 100nF and immediately watch the frequency shift in real time.",
        ratingSum: 59,
        ratingCount: 13,
        likes: 28,
        remixes: 22,
        views: 130,
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        comments: [],
        components: [
            { id: "psu-sc3", type: "dc-supply", name: "5V Bench PSU", x: 112, y: 176, voltage: 5 },
            { id: "ic-sc3", type: "ic-555", name: "NE555 Timer", x: 352, y: 176 },
            { id: "r1-sc3", type: "resistor", name: "10kΩ", resistance: 10000, x: 256, y: 112 },
            { id: "c1-sc3", type: "capacitor-electrolytic", name: "10µF", capacitance: "10uF", x: 256, y: 272 },
            { id: "led-sc3", type: "led", name: "Pulse LED", color: "#10b981", x: 528, y: 208 }
        ],
        wires: [
            { id: "nw1", color: "#ef4444", points: [{ x: 228, y: 274 }, { x: 428, y: 198 }] },
            { id: "nw2", color: "#10b981", points: [{ x: 360, y: 234 }, { x: 528, y: 208 }] }
        ],
        firmwareCode: ""
    },
    {
        id: "sc-iot-climate",
        name: "ESP32 IoT Climate & Gas Safety Node",
        chip: "ESP32-S3",
        category: "IoT & Wi-Fi",
        tags: ["DHT22", "MQ-2", "MQTT", "OLED", "IoT"],
        accent: "#f59e0b",
        authorName: "Rohan Verma",
        description: "Smart home safety monitor combining DHT22 temperature/humidity, MQ-2 smoke sensor, OLED display, and live MQTT telemetry gauges in IoT Cloud Studio.",
        thoughts: "Added a buzzer threshold alert when MQ-2 analog reading exceeds 60%. Works cleanly with both the Virtual Web Browser and Mobile Remote.",
        ratingSum: 51,
        ratingCount: 11,
        likes: 24,
        remixes: 9,
        views: 98,
        createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
        comments: [],
        components: [
            { id: "esp-sc4", type: "esp32-devkit", name: "ESP32 Node", x: 272, y: 160 },
            { id: "dht-sc4", type: "sensor-dht22", name: "DHT22", x: 112, y: 144 },
            { id: "mq2-sc4", type: "sensor-mq2", name: "MQ-2 Gas", x: 112, y: 304 },
            { id: "oled-sc4", type: "oled-ssd1306", name: "OLED", x: 544, y: 160 },
            { id: "buz-sc4", type: "buzzer", name: "Alarm Buzzer", x: 544, y: 336 }
        ],
        wires: [
            { id: "iw1", color: "#38bdf8", points: [{ x: 148, y: 230 }, { x: 288, y: 240 }] },
            { id: "iw2", color: "#10b981", points: [{ x: 464, y: 240 }, { x: 656, y: 168 }] }
        ],
        firmwareCode: "// IoT Climate & Gas Safety Node\n#include <WiFi.h>\nvoid setup(){ Serial.begin(115200); }\nvoid loop(){}"
    }
];

function getLocalShowcaseList() {
    try {
        const raw = localStorage.getItem(SHOWCASE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch {}
    try {
        localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(DEFAULT_SHOWCASE_PROJECTS));
    } catch {}
    return DEFAULT_SHOWCASE_PROJECTS;
}

function saveLocalShowcaseList(list) {
    try {
        localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(list));
    } catch {}
}

export function getUserShowcaseVotes() {
    try {
        const raw = localStorage.getItem(SHOWCASE_VOTES_KEY);
        return raw ? JSON.parse(raw) : { ratings: {}, likes: {} };
    } catch {
        return { ratings: {}, likes: {} };
    }
}

function saveUserShowcaseVotes(votes) {
    try {
        localStorage.setItem(SHOWCASE_VOTES_KEY, JSON.stringify(votes));
    } catch {}
}

export const showcaseService = {
    async getShowcaseProjects() {
        const local = getLocalShowcaseList();
        if (isFirebaseConfigured && db) {
            try {
                const q = query(collection(db, "showcase"), orderBy("createdAt", "desc"));
                const snap = await Promise.race([
                    getDocs(q),
                    new Promise((_, reject) => setTimeout(() => reject(new Error("Showcase timeout")), 2500))
                ]);
                const remote = [];
                snap.forEach((docSnap) => remote.push({ ...docSnap.data(), id: docSnap.id }));
                if (remote.length > 0) {
                    const mergedMap = new Map();
                    remote.forEach((p) => mergedMap.set(p.id, p));
                    local.forEach((p) => {
                        if (!mergedMap.has(p.id)) mergedMap.set(p.id, p);
                    });
                    const merged = Array.from(mergedMap.values());
                    saveLocalShowcaseList(merged);
                    return merged;
                }
            } catch (err) {
                console.warn("⚠️ [TwinLab] Showcase Firestore read fallback:", err?.message || err);
            }
        }
        return local;
    },

    async publishProject({
        sourceProject,
        title,
        description,
        thoughts,
        category = "ESP32",
        tags = [],
        showAuthorProfile = true
    }) {
        if (!sourceProject || !Array.isArray(sourceProject.components)) {
            return { success: false, error: "Please select a valid project or .twin file." };
        }
        const user = authService.getCurrentUser();
        let avatarId = "";
        try {
            avatarId = localStorage.getItem("twinlab_profile_component_avatar_v1") || "";
        } catch {}
        const id = `sc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const entry = {
            id,
            name: (title || sourceProject.name || "Untitled Project").trim(),
            chip: sourceProject.chip || "ESP32-S3",
            category,
            tags: Array.isArray(tags) ? tags : String(tags || "").split(",").map(s => s.trim()).filter(Boolean),
            accent: sourceProject.accent || "#38bdf8",
            showAuthorProfile: Boolean(showAuthorProfile),
            authorName: showAuthorProfile
                ? (user?.isGuest ? "Community Maker" : (user?.name || user?.email?.split("@")[0] || "Engineer"))
                : "Anonymous Maker",
            authorAvatarId: showAuthorProfile ? avatarId : "",
            authorId: user?.id || "guest-user",
            description: (description || "").trim() || "Shared hardware twin circuit built in TwinLab X.",
            thoughts: (thoughts || "").trim(),
            ratingSum: 5,
            ratingCount: 1,
            likes: 1,
            shares: 0,
            remixes: 0,
            views: 1,
            createdAt: new Date().toISOString(),
            comments: [],
            components: JSON.parse(JSON.stringify(sourceProject.components || [])),
            wires: JSON.parse(JSON.stringify(sourceProject.wires || [])),
            firmwareCode: sourceProject.firmwareCode || ""
        };

        const list = getLocalShowcaseList();
        const updated = [entry, ...list];
        saveLocalShowcaseList(updated);

        if (isFirebaseConfigured && db) {
            try {
                await setDoc(doc(db, "showcase", id), entry, { merge: true });
            } catch (err) {
                console.warn("⚠️ [TwinLab] Showcase Firestore publish fallback:", err?.message || err);
            }
        }

        return { success: true, project: entry, projects: updated };
    },

    async rateProject(projectId, stars) {
        const clamped = Math.max(1, Math.min(5, Math.round(Number(stars) || 5)));
        const votes = getUserShowcaseVotes();
        const prevVote = votes.ratings?.[projectId] || 0;
        votes.ratings = { ...(votes.ratings || {}), [projectId]: clamped };
        saveUserShowcaseVotes(votes);

        const list = getLocalShowcaseList();
        let updatedItem = null;
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            const prevSum = Number(p.ratingSum) || 0;
            const prevCount = Number(p.ratingCount) || 0;
            const nextSum = prevVote ? prevSum - prevVote + clamped : prevSum + clamped;
            const nextCount = prevVote ? prevCount : prevCount + 1;
            updatedItem = { ...p, ratingSum: nextSum, ratingCount: nextCount };
            return updatedItem;
        });
        saveLocalShowcaseList(nextList);

        if (updatedItem && isFirebaseConfigured && db) {
            setDoc(doc(db, "showcase", projectId), {
                ratingSum: updatedItem.ratingSum,
                ratingCount: updatedItem.ratingCount
            }, { merge: true }).catch(() => {});
        }

        return { projects: nextList, userVotes: votes };
    },

    async toggleLikeProject(projectId) {
        const votes = getUserShowcaseVotes();
        const alreadyLiked = Boolean(votes.likes?.[projectId]);
        votes.likes = { ...(votes.likes || {}), [projectId]: !alreadyLiked };
        saveUserShowcaseVotes(votes);

        const list = getLocalShowcaseList();
        let updatedItem = null;
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            const delta = alreadyLiked ? -1 : 1;
            updatedItem = { ...p, likes: Math.max(0, (Number(p.likes) || 0) + delta) };
            return updatedItem;
        });
        saveLocalShowcaseList(nextList);

        if (updatedItem && isFirebaseConfigured && db) {
            setDoc(doc(db, "showcase", projectId), { likes: updatedItem.likes }, { merge: true }).catch(() => {});
        }

        return { projects: nextList, userVotes: votes };
    },

    async addComment(projectId, text) {
        const clean = String(text || "").trim();
        if (!clean) return null;
        const user = authService.getCurrentUser();
        const comment = {
            id: `cmt-${Date.now().toString(36)}`,
            authorId: user?.id || "guest-user",
            author: user?.isGuest ? "Maker Guest" : (user?.name || user?.email?.split("@")[0] || "Engineer"),
            text: clean,
            createdAt: new Date().toISOString()
        };

        const list = getLocalShowcaseList();
        let updatedItem = null;
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            updatedItem = { ...p, comments: [comment, ...(p.comments || [])] };
            return updatedItem;
        });
        saveLocalShowcaseList(nextList);

        if (updatedItem && isFirebaseConfigured && db) {
            setDoc(doc(db, "showcase", projectId), { comments: updatedItem.comments }, { merge: true }).catch(() => {});
        }

        return nextList;
    },

    async recordRemix(projectId) {
        const list = getLocalShowcaseList();
        let updatedItem = null;
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            updatedItem = { ...p, remixes: (Number(p.remixes) || 0) + 1 };
            return updatedItem;
        });
        saveLocalShowcaseList(nextList);

        if (updatedItem && isFirebaseConfigured && db) {
            setDoc(doc(db, "showcase", projectId), { remixes: updatedItem.remixes }, { merge: true }).catch(() => {});
        }

        return nextList;
    },

    async shareProject(projectId) {
        const list = getLocalShowcaseList();
        const nextList = list.map((p) =>
            p.id === projectId ? { ...p, shares: (Number(p.shares) || 0) + 1 } : p
        );
        saveLocalShowcaseList(nextList);
        return nextList;
    },

    async deleteProject(projectId) {
        const list = getLocalShowcaseList();
        const nextList = list.filter((p) => p.id !== projectId);
        saveLocalShowcaseList(nextList);
        return nextList;
    },

    async deleteComment(projectId, commentId) {
        const list = getLocalShowcaseList();
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            return { ...p, comments: (p.comments || []).filter((c) => c.id !== commentId) };
        });
        saveLocalShowcaseList(nextList);
        return nextList;
    },

    reportItem({ type, projectId, commentId = null, reason = "Inappropriate or spam" }) {
        try {
            const key = "twinlab_showcase_reports_v1";
            const existing = JSON.parse(localStorage.getItem(key) || "[]");
            existing.unshift({
                id: `rep-${Date.now().toString(36)}`,
                type,
                projectId,
                commentId,
                reason,
                createdAt: new Date().toISOString()
            });
            localStorage.setItem(key, JSON.stringify(existing.slice(0, 100)));
        } catch {}
        return true;
    },

    getFollowState() {
        try {
            const raw = localStorage.getItem("twinlab_social_follows_v1");
            if (raw) return JSON.parse(raw);
        } catch {}
        return {
            following: {},
            followers: [
                { id: "f1", name: "Arjun ECE", handle: "Robotics & ESP32" },
                { id: "f2", name: "Maya R.", handle: "Autonomous Vehicles" },
                { id: "f3", name: "Dev Patel", handle: "Drone Flight Lab" }
            ]
        };
    },

    toggleFollowAuthor(authorId, authorName) {
        const state = this.getFollowState();
        const key = authorId || authorName || "maker";
        const nextFollowing = { ...(state.following || {}) };
        if (nextFollowing[key]) {
            delete nextFollowing[key];
        } else {
            nextFollowing[key] = { id: key, name: authorName || "Maker", followedAt: new Date().toISOString() };
        }
        const nextState = { ...state, following: nextFollowing };
        try {
            localStorage.setItem("twinlab_social_follows_v1", JSON.stringify(nextState));
        } catch {}
        window.dispatchEvent(new CustomEvent("twinlab:social_changed"));
        return nextState;
    }
};

export default showcaseService;
