// TwinLab X Cloud Project Persistence & Synchronization Service (Firestore + Local Backup)
import authService from "./authService";
import { db, isFirebaseConfigured } from "./firebase";
import { scanTwinProjectSecurity } from "../utils/twinSecurityScanner";
import { 
    collection, 
    doc, 
    getDoc,
    getDocs, 
    setDoc, 
    deleteDoc, 
    query, 
    where 
} from "firebase/firestore";

const CLOUD_PROJECTS_KEY = "twinlab_cloud_vault";
const LOCAL_PROJECTS_KEY = "twinlab_user_projects";

// Sample cloud seed projects
const DEFAULT_CLOUD_PROJECTS = [
    {
        id: "cloud-proj-1",
        name: "IoT Climate Node (ESP32)",
        chip: "ESP32-S3",
        accent: "#FF8A00",
        icon: "ri-cpu-line",
        status: "Synced",
        cloudSynced: true,
        lastEdited: "10 mins ago",
        updatedAt: new Date(Date.now() - 600000).toISOString(),
        components: [
            { id: "esp32-1", type: "esp32-devkit", name: "ESP32 DevKit", x: 256, y: 144, rotation: 0 },
            { id: "led-1", type: "led", name: "Status LED", color: "#38bdf8", x: 440, y: 180, rotation: 0 }
        ],
        wires: []
    },
    {
        id: "cloud-proj-2",
        name: "Traffic Light Sequencer",
        chip: "ATmega328P",
        accent: "#3B9CFF",
        icon: "ri-router-line",
        status: "Synced",
        cloudSynced: true,
        lastEdited: "Yesterday",
        updatedAt: new Date(Date.now() - 86400000).toISOString(),
        components: [
            { id: "uno-1", type: "arduino-uno", name: "Arduino Uno", x: 200, y: 160, rotation: 0 }
        ],
        wires: []
    }
];

function getLocalCloudVault() {
    try {
        const data = localStorage.getItem(CLOUD_PROJECTS_KEY);
        if (data) {
            const parsed = JSON.parse(data);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) {}
    try {
        localStorage.setItem(CLOUD_PROJECTS_KEY, JSON.stringify(DEFAULT_CLOUD_PROJECTS));
    } catch (e) {}
    return DEFAULT_CLOUD_PROJECTS;
}

export const cloudProjectService = {
    // Fetch all projects stored in user's cloud vault (Firestore or local fallback)
    async getCloudProjects() {
        const user = authService.getCurrentUser();

        // 1. Try fetching live from Firebase Firestore if configured
        if (isFirebaseConfigured && db) {
            try {
                const projectsRef = collection(db, "projects");
                let q;
                if (user && user.id && !user.isGuest) {
                    q = query(projectsRef, where("ownerId", "==", user.id));
                } else {
                    q = query(projectsRef);
                }
                const querySnapshot = await Promise.race([
                    getDocs(q),
                    new Promise((_, reject) => setTimeout(() => reject(new Error("Firestore timeout")), 2500))
                ]);
                const projects = [];
                querySnapshot.forEach((docSnap) => {
                    projects.push({ ...docSnap.data(), id: docSnap.id, cloudId: docSnap.id });
                });

                if (projects.length > 0) {
                    try {
                        localStorage.setItem(CLOUD_PROJECTS_KEY, JSON.stringify(projects));
                    } catch (e) {}
                    return projects;
                }
            } catch (err) {
                console.warn("⚠️ [TwinLab] Firestore read error, falling back to local vault:", err);
            }
        }

        // 2. Fallback to local storage vault
        await new Promise((res) => setTimeout(res, 80));
        return getLocalCloudVault();
    },

    // Save or update an existing project to Firebase Cloud Firestore
    async saveProjectToCloud(project) {
        if (!project || !project.name) return { success: false, error: "Invalid project data" };

        const user = authService.getCurrentUser();
        const docId = project.cloudId || project.id || `proj-${Date.now().toString(36)}`;

        const cloudProject = {
            ...project,
            id: docId,
            cloudId: docId,
            ownerId: user.id || "guest-user",
            ownerEmail: user.email || "guest@twinlab.io",
            cloudSynced: true,
            status: "Cloud Synced",
            lastEdited: "Just now",
            updatedAt: new Date().toISOString()
        };

        // 1. Write to Firestore if configured
        if (isFirebaseConfigured && db) {
            try {
                const projectDocRef = doc(db, "projects", docId);
                await setDoc(projectDocRef, cloudProject, { merge: true });
                console.log("🔥 [TwinLab] Successfully synced project to Firestore:", docId);
            } catch (err) {
                console.error("❌ [TwinLab] Firestore save error:", err);
            }
        }

        // 2. Always maintain local cache for offline resiliency
        const vault = getLocalCloudVault();
        const existingIndex = vault.findIndex((p) => p.id === docId || p.cloudId === docId);
        let updatedVault;
        if (existingIndex >= 0) {
            updatedVault = [...vault];
            updatedVault[existingIndex] = cloudProject;
        } else {
            updatedVault = [cloudProject, ...vault];
        }

        try {
            localStorage.setItem(CLOUD_PROJECTS_KEY, JSON.stringify(updatedVault));
        } catch (e) {
            console.error("Cloud vault write error:", e);
        }

        return { success: true, project: cloudProject };
    },

    // Delete a project from Firestore and local cache
    async deleteFromCloud(projectId) {
        if (isFirebaseConfigured && db) {
            try {
                await deleteDoc(doc(db, "projects", projectId));
                console.log("🔥 [TwinLab] Successfully deleted project from Firestore:", projectId);
            } catch (err) {
                console.error("❌ [TwinLab] Firestore delete error:", err);
            }
        }

        const vault = getLocalCloudVault();
        const updated = vault.filter((p) => p.id !== projectId && p.cloudId !== projectId);
        try {
            localStorage.setItem(CLOUD_PROJECTS_KEY, JSON.stringify(updated));
        } catch (e) {}
        return { success: true };
    },

    // Transfer local / guest project(s) to a registered Firebase account
    async migrateGuestProjectsToUser(user, activeProject = null) {
        if (!user || user.isGuest) return { success: false, error: "Target user is guest" };

        const projectsToMigrate = [];

        if (activeProject && activeProject.name) {
            projectsToMigrate.push(activeProject);
        } else {
            try {
                const activeStr = localStorage.getItem("twinlab_active_project");
                if (activeStr) {
                    const parsed = JSON.parse(activeStr);
                    if (parsed && parsed.name) projectsToMigrate.push(parsed);
                }
            } catch (_) {}
        }

        try {
            const listStr = localStorage.getItem("twinlab_user_projects");
            if (listStr) {
                const list = JSON.parse(listStr);
                if (Array.isArray(list)) {
                    list.forEach(p => {
                        if (p && p.name && !projectsToMigrate.some(exist => exist.id === p.id)) {
                            projectsToMigrate.push(p);
                        }
                    });
                }
            }
        } catch (_) {}

        let migratedCount = 0;
        for (const proj of projectsToMigrate) {
            const docId = proj.cloudId || proj.id || `proj-${Date.now().toString(36)}`;
            const migratedProject = {
                ...proj,
                id: docId,
                cloudId: docId,
                ownerId: user.id,
                ownerEmail: user.email || "engineer@twinlab.io",
                cloudSynced: true,
                status: "Cloud Synced",
                lastEdited: "Just now",
                updatedAt: new Date().toISOString()
            };

            await this.saveProjectToCloud(migratedProject);
            migratedCount++;
        }

        try {
            window.dispatchEvent(new CustomEvent("twinlab:projects_updated"));
        } catch (_) {}

        return { success: true, count: migratedCount };
    },

    // Download project as .twin JSON file
    exportProjectFile(project) {
        try {
            const exportPayload = {
                twinlab_version: "2.4-X",
                exported_at: new Date().toISOString(),
                project: {
                    ...project,
                    cloudSynced: true
                }
            };
            const jsonStr = JSON.stringify(exportPayload, null, 2);
            const blob = new Blob([jsonStr], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${(project.name || "twinlab-project").toLowerCase().replace(/\s+/g, "_")}.twin`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            return true;
        } catch (e) {
            console.error("Export error:", e);
            return false;
        }
    },

    // Parse a .twin (or .json) project file without saving yet (for preview confirmation)
    parseImportedProjectText(rawText) {
        try {
            const parsed = JSON.parse(rawText);
            const source = parsed?.project && Array.isArray(parsed.project.components)
                ? parsed.project
                : (parsed && Array.isArray(parsed.components) ? parsed : null);

            if (!source) {
                return { success: false, error: "Invalid .twin project file: missing components array." };
            }

            const now = Date.now();
            const newId = `proj-${now}-${Math.random().toString(36).slice(2, 6)}`;
            const importedProject = {
                ...source,
                id: newId,
                cloudId: undefined,
                name: source.name || "Imported Circuit",
                chip: source.chip || "ESP32-S3",
                accent: source.accent || "#FF8A00",
                icon: source.icon || "ri-cpu-line",
                components: JSON.parse(JSON.stringify(source.components || [])),
                wires: JSON.parse(JSON.stringify(source.wires || [])),
                firmwareCode: source.firmwareCode || "",
                status: "Imported",
                lastEdited: "Ready to Import",
                updatedAt: new Date().toISOString()
            };

            const securityReport = scanTwinProjectSecurity(importedProject, rawText);
            importedProject.securityReport = securityReport;

            return { success: true, project: importedProject };
        } catch {
            return { success: false, error: "Could not parse project file. Please select a valid .twin or .json file." };
        }
    },

    // Persist a parsed imported project into My Circuits & Projects
    saveImportedProject(sourceProject) {
        const clean = { ...sourceProject };
        delete clean.isImportPreview;
        clean.lastEdited = "Just now";
        clean.updatedAt = new Date().toISOString();
        try {
            const existingRaw = localStorage.getItem(LOCAL_PROJECTS_KEY);
            const existing = existingRaw ? JSON.parse(existingRaw) : [];
            const nextList = [clean, ...(Array.isArray(existing) ? existing : [])];
            localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(nextList));
            localStorage.setItem("twinlab_active_project", JSON.stringify(clean));
            sessionStorage.removeItem("twinlab_workspace_draft");
            window.dispatchEvent(new CustomEvent("twinlab:project_saved", { detail: clean }));
        } catch (err) {
            console.warn("LocalStorage save warning during import:", err);
        }
        return clean;
    },

    // Parse & import a .twin (or .json) project file exported from another laptop
    importProjectFromText(rawText) {
        const res = this.parseImportedProjectText(rawText);
        if (!res.success) return res;
        const saved = this.saveImportedProject(res.project);
        return { success: true, project: saved };
    },

    // Retrieve a single project by ID (from Firestore, local vault, or user projects)
    async getProjectById(projectId) {
        if (!projectId) return null;

        // 1. Try Firestore if configured
        if (isFirebaseConfigured && db) {
            try {
                const projectDocRef = doc(db, "projects", projectId);
                const snap = await Promise.race([
                    getDoc(projectDocRef),
                    new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 3000))
                ]);
                if (snap.exists()) {
                    return { ...snap.data(), id: snap.id, cloudId: snap.id };
                }
            } catch (err) {
                console.warn("⚠️ [TwinLab] Firestore read for project " + projectId + " failed:", err);
            }
        }

        // 2. Check local cloud vault
        const vault = getLocalCloudVault();
        const found = vault.find(p => p.id === projectId || p.cloudId === projectId);
        if (found) return found;

        // 3. Check user projects in localStorage
        try {
            const localStr = localStorage.getItem(LOCAL_PROJECTS_KEY);
            if (localStr) {
                const list = JSON.parse(localStr);
                const localFound = list.find(p => p.id === projectId || p.cloudId === projectId);
                if (localFound) return localFound;
            }
        } catch (_) {}

        return null;
    },

    // Fork ("Copy & Tinker") an existing project into the current user's workspace
    async forkProject(sourceProject) {
        if (!sourceProject) return null;
        const user = authService.getCurrentUser();
        const newId = `proj-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
        
        // Deep clone components and wires
        const clonedComponents = JSON.parse(JSON.stringify(sourceProject.components || []));
        const clonedWires = JSON.parse(JSON.stringify(sourceProject.wires || []));
        
        const forkedProject = {
            ...sourceProject,
            id: newId,
            cloudId: newId,
            name: `${sourceProject.name || "Circuit"} (Copy)`,
            ownerId: user?.id || "guest-user",
            ownerEmail: user?.email || "guest@twinlab.io",
            ownerName: user?.name || (user?.isGuest ? "Guest Maker" : "Engineer"),
            originalAuthor: sourceProject.ownerName || sourceProject.ownerEmail || "Community",
            forkedFromId: sourceProject.id,
            components: clonedComponents,
            wires: clonedWires,
            firmwareCode: sourceProject.firmwareCode || "",
            viewport: sourceProject.viewport || { pan: { x: 0, y: 0 }, zoom: 1 },
            status: "Forked Remix",
            cloudSynced: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            lastEdited: "Just now"
        };

        // Save into local vault and Firestore
        await this.saveProjectToCloud(forkedProject);

        // Also save to active project in localStorage
        try {
            localStorage.setItem("twinlab_active_project", JSON.stringify(forkedProject));
        } catch (_) {}

        return forkedProject;
    },

    // Encode a project snapshot into a portable base64 share hash
    encodeProjectSharePayload(project) {
        try {
            const minimalPayload = {
                n: project.name,
                c: project.chip || "ESP32-S3",
                a: project.accent || "#FF8A00",
                comps: (project.components || []).map(cp => ({
                    id: cp.id,
                    t: cp.type,
                    n: cp.name,
                    x: Math.round(cp.x),
                    y: Math.round(cp.y),
                    r: cp.rotation || 0,
                    v: cp.voltage,
                    res: cp.resistance,
                    col: cp.color,
                    cap: cp.capacitance,
                    model: cp.model,
                    w: cp.wiperValue,
                    fc: cp.flashedCode,
                    cd: cp.codeDraft
                })),
                w: (project.wires || []).map(wr => ({
                    id: wr.id,
                    c: wr.color,
                    p: wr.points,
                    m: wr.routingMode
                })),
                code: project.firmwareCode || ""
            };
            const json = JSON.stringify(minimalPayload);
            return btoa(encodeURIComponent(json));
        } catch (e) {
            console.error("Payload encode error:", e);
            return null;
        }
    },

    // Decode a portable base64 share hash back into project data
    decodeProjectSharePayload(base64Str) {
        try {
            const json = decodeURIComponent(atob(base64Str));
            const p = JSON.parse(json);
            const decoded = {
                id: `shared-${Date.now().toString(36)}`,
                name: p.n || "Shared Circuit",
                chip: p.c || "ESP32-S3",
                accent: p.a || "#FF8A00",
                components: (p.comps || []).map(c => ({
                    id: c.id,
                    type: c.t,
                    name: c.n,
                    x: c.x,
                    y: c.y,
                    rotation: c.r || 0,
                    voltage: c.v,
                    resistance: c.res,
                    color: c.col,
                    capacitance: c.cap,
                    model: c.model,
                    wiperValue: c.w,
                    ...(c.fc ? { flashedCode: c.fc } : {}),
                    ...(c.cd ? { codeDraft: c.cd } : {})
                })),
                wires: (p.w || []).map(w => ({
                    id: w.id,
                    color: w.c,
                    points: w.p,
                    routingMode: w.m || "curved"
                })),
                firmwareCode: p.code || "",
                status: "Shared Circuit",
                lastEdited: "Shared View"
            };
            decoded.securityReport = scanTwinProjectSecurity(decoded);
            return decoded;
        } catch (e) {
            console.error("Payload decode error:", e);
            return null;
        }
    }
};

export default cloudProjectService;
