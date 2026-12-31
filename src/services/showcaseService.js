import authService from "./authService";
import { db, isFirebaseConfigured } from "./firebase";
import { isAppOnline, reportNetworkFailure, reportNetworkSuccess } from "../utils/networkStatus";
import {
    collection,
    deleteDoc,
    doc,
    getDocs,
    setDoc,
    orderBy,
    query
} from "firebase/firestore";

const SHOWCASE_STORAGE_KEY = "twinlab_community_showcase_v1";
const SHOWCASE_VOTES_KEY = "twinlab_showcase_user_votes_v1";
const LEGACY_SEEDED_IDS = new Set([
    "sc-exp01-truck",
    "sc-xquad-drone",
    "sc-555-osc",
    "sc-iot-climate"
]);

function getLocalShowcaseList() {
    try {
        const raw = localStorage.getItem(SHOWCASE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                const cleaned = parsed.filter((p) => p && !LEGACY_SEEDED_IDS.has(p.id));
                if (cleaned.length !== parsed.length) {
                    localStorage.setItem(SHOWCASE_STORAGE_KEY, JSON.stringify(cleaned));
                }
                return cleaned;
            }
        }
    } catch {}
    return [];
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
        if (isFirebaseConfigured && db && isAppOnline()) {
            try {
                const q = query(collection(db, "showcase"), orderBy("createdAt", "desc"));
                const snap = await Promise.race([
                    getDocs(q),
                    new Promise((_, reject) => setTimeout(() => reject(new Error("Showcase timeout")), 2500))
                ]);
                const remote = [];
                snap.forEach((docSnap) => {
                    const data = docSnap.data();
                    if (!LEGACY_SEEDED_IDS.has(docSnap.id)) {
                        remote.push({ ...data, id: docSnap.id });
                    }
                });
                const mergedMap = new Map();
                remote.forEach((p) => mergedMap.set(p.id, p));
                local.forEach((p) => {
                    if (p && !LEGACY_SEEDED_IDS.has(p.id) && !mergedMap.has(p.id)) {
                        mergedMap.set(p.id, p);
                    }
                });
                const merged = Array.from(mergedMap.values());
                saveLocalShowcaseList(merged);
                reportNetworkSuccess();
                return merged;
            } catch (err) {
                reportNetworkFailure();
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

    async updateProject(projectId, updates) {
        const list = getLocalShowcaseList();
        let updatedItem = null;
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            updatedItem = { ...p, ...updates };
            return updatedItem;
        });
        saveLocalShowcaseList(nextList);

        if (isFirebaseConfigured && db) {
            try {
                await setDoc(doc(db, "showcase", projectId), updates, { merge: true });
            } catch (err) {
                console.warn("⚠️ [TwinLab] Showcase Firestore update fallback:", err?.message || err);
            }
        }
        return { success: true, project: updatedItem, projects: nextList };
    },

    async deleteProject(projectId) {
        const list = getLocalShowcaseList();
        const nextList = list.filter((p) => p.id !== projectId);
        saveLocalShowcaseList(nextList);

        if (isFirebaseConfigured && db) {
            try {
                await deleteDoc(doc(db, "showcase", projectId));
            } catch (err) {
                console.warn("⚠️ [TwinLab] Showcase Firestore delete fallback:", err?.message || err);
            }
        }
        return nextList;
    },

    async deleteComment(projectId, commentId) {
        const list = getLocalShowcaseList();
        let updatedItem = null;
        const nextList = list.map((p) => {
            if (p.id !== projectId) return p;
            updatedItem = { ...p, comments: (p.comments || []).filter((c) => c.id !== commentId) };
            return updatedItem;
        });
        saveLocalShowcaseList(nextList);

        if (updatedItem && isFirebaseConfigured && db) {
            try {
                await setDoc(doc(db, "showcase", projectId), { comments: updatedItem.comments }, { merge: true });
            } catch (err) {
                console.warn("⚠️ [TwinLab] Showcase Firestore comment delete fallback:", err?.message || err);
            }
        }
        return nextList;
    },

    async adminPurgeLegacySeeded() {
        const list = getLocalShowcaseList().filter((p) => !LEGACY_SEEDED_IDS.has(p.id));
        saveLocalShowcaseList(list);
        if (isFirebaseConfigured && db) {
            await Promise.all(
                Array.from(LEGACY_SEEDED_IDS).map((id) =>
                    deleteDoc(doc(db, "showcase", id)).catch(() => {})
                )
            );
        }
        return list;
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
        const legacyFakeFollowerIds = new Set(["f1", "f2", "f3"]);
        try {
            const raw = localStorage.getItem("twinlab_social_follows_v1");
            if (raw) {
                const parsed = JSON.parse(raw);
                const origFollowers = Array.isArray(parsed?.followers) ? parsed.followers : [];
                const cleanFollowers = origFollowers.filter((f) => f && !legacyFakeFollowerIds.has(f.id));
                const cleaned = {
                    following: parsed?.following || {},
                    followers: cleanFollowers
                };
                if (cleanFollowers.length !== origFollowers.length) {
                    localStorage.setItem("twinlab_social_follows_v1", JSON.stringify(cleaned));
                }
                return cleaned;
            }
        } catch {}
        return {
            following: {},
            followers: []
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
