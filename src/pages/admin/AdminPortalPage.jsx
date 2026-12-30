import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import authService, { isAdminUser, ADMIN_EMAIL } from "../../services/authService";
import showcaseService from "../../services/showcaseService";
import cloudProjectService from "../../services/cloudProjectService";
import bugReportService from "../../services/bugReportService";
import "./AdminPortalPage.css";

const CATEGORIES = [
    "Robotics & Drones",
    "IoT & Wi-Fi",
    "ESP32",
    "Arduino",
    "Analog & Power",
    "Sensors & Displays"
];

export default function AdminPortalPage({ onNavigateTab }) {
    const [user, setUser] = useState(() => authService.getCurrentUser());
    const [posts, setPosts] = useState([]);
    const [bugReports, setBugReports] = useState([]);
    const [adminSection, setAdminSection] = useState("posts"); // "posts" | "bugs"
    const [previewScreenshot, setPreviewScreenshot] = useState(null);
    const [localProjects, setLocalProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedCommentsId, setExpandedCommentsId] = useState(null);
    const [toast, setToast] = useState("");

    // Admin inline sign-in gate state (if not yet signed in as iamadmin@gmail.com)
    const [loginEmail, setLoginEmail] = useState(ADMIN_EMAIL);
    const [loginPass, setLoginPass] = useState("");
    const [loginError, setLoginError] = useState("");
    const [loginBusy, setLoginBusy] = useState(false);

    // Add / Edit modal state
    const [editorMode, setEditorMode] = useState(null); // null | "create" | "edit"
    const [editingId, setEditingId] = useState(null);
    const [selectedSourceId, setSelectedSourceId] = useState("");
    const [importedTwinProject, setImportedTwinProject] = useState(null);
    const [form, setForm] = useState({
        name: "",
        authorName: "TwinLab Admin",
        chip: "ESP32-S3",
        category: "ESP32",
        accent: "#38bdf8",
        tags: "",
        description: "",
        thoughts: "",
        featured: false,
        firmwareCode: ""
    });

    const isAdmin = isAdminUser(user);

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(""), 3200);
    };

    const loadAllData = async () => {
        setLoading(true);
        try {
            const [showcaseList, projectsList, bugsList] = await Promise.all([
                showcaseService.getShowcaseProjects(),
                cloudProjectService.getProjects(),
                bugReportService.getBugReports()
            ]);
            setPosts(Array.isArray(showcaseList) ? showcaseList : []);
            setLocalProjects(Array.isArray(projectsList) ? projectsList : []);
            setBugReports(Array.isArray(bugsList) ? bugsList : []);
        } catch (err) {
            console.error("Admin load error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const unsub = authService.subscribe((u) => setUser(u));
        return () => unsub();
    }, []);

    useEffect(() => {
        if (isAdmin) {
            loadAllData();
        }
    }, [isAdmin]);

    const handleAdminSignIn = async (e) => {
        e.preventDefault();
        setLoginError("");
        setLoginBusy(true);
        try {
            await authService.login(loginEmail, loginPass);
            showToast("Admin session unlocked.");
        } catch (err) {
            setLoginError(err?.message || "Invalid admin credentials.");
        } finally {
            setLoginBusy(false);
        }
    };

    const openCreateModal = () => {
        setEditorMode("create");
        setEditingId(null);
        setSelectedSourceId(localProjects[0]?.id || "");
        setImportedTwinProject(null);
        setForm({
            name: localProjects[0]?.name || "",
            authorName: "TwinLab Admin",
            chip: localProjects[0]?.chip || "ESP32-S3",
            category: "ESP32",
            accent: localProjects[0]?.accent || "#38bdf8",
            tags: "ESP32, Digital Twin",
            description: localProjects[0]?.description || "",
            thoughts: "",
            featured: false,
            firmwareCode: localProjects[0]?.firmwareCode || ""
        });
    };

    const openEditModal = (post) => {
        setEditorMode("edit");
        setEditingId(post.id);
        setForm({
            name: post.name || "",
            authorName: post.authorName || "Community Maker",
            chip: post.chip || "ESP32-S3",
            category: post.category || "ESP32",
            accent: post.accent || "#38bdf8",
            tags: Array.isArray(post.tags) ? post.tags.join(", ") : (post.tags || ""),
            description: post.description || "",
            thoughts: post.thoughts || "",
            featured: Boolean(post.featured),
            firmwareCode: post.firmwareCode || ""
        });
    };

    const handleImportTwinFile = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || "{}"));
                const proj = parsed.project || parsed;
                if (!Array.isArray(proj.components)) {
                    showToast("Invalid .twin file: missing components array.");
                    return;
                }
                setImportedTwinProject(proj);
                setForm((prev) => ({
                    ...prev,
                    name: proj.name || prev.name,
                    chip: proj.chip || prev.chip,
                    accent: proj.accent || prev.accent,
                    description: proj.description || prev.description,
                    firmwareCode: proj.firmwareCode || prev.firmwareCode
                }));
                showToast(`Loaded "${proj.name || file.name}"`);
            } catch {
                showToast("Could not parse .twin JSON file.");
            }
        };
        reader.readAsText(file);
    };

    const handleSaveModal = async (e) => {
        e.preventDefault();
        if (!form.name.trim() || !form.description.trim()) {
            showToast("Title and description are required.");
            return;
        }
        const parsedTags = String(form.tags || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);

        if (editorMode === "create") {
            const sourceProj =
                importedTwinProject ||
                localProjects.find((p) => p.id === selectedSourceId) || {
                    name: form.name.trim(),
                    chip: form.chip,
                    accent: form.accent,
                    components: [],
                    wires: [],
                    firmwareCode: form.firmwareCode || ""
                };

            const res = await showcaseService.publishProject({
                sourceProject: {
                    ...sourceProj,
                    name: form.name.trim(),
                    chip: form.chip,
                    accent: form.accent,
                    firmwareCode: form.firmwareCode || sourceProj.firmwareCode || ""
                },
                title: form.name.trim(),
                description: form.description.trim(),
                thoughts: form.thoughts.trim(),
                category: form.category,
                tags: parsedTags,
                showAuthorProfile: true
            });

            if (res?.success && res.project) {
                if (form.authorName.trim() || form.featured) {
                    await showcaseService.updateProject(res.project.id, {
                        authorName: form.authorName.trim() || "TwinLab Admin",
                        featured: Boolean(form.featured)
                    });
                }
                showToast("New post published to Community Showcase.");
            }
        } else if (editorMode === "edit" && editingId) {
            await showcaseService.updateProject(editingId, {
                name: form.name.trim(),
                authorName: form.authorName.trim() || "Community Maker",
                chip: form.chip.trim() || "ESP32-S3",
                category: form.category,
                accent: form.accent || "#38bdf8",
                tags: parsedTags,
                description: form.description.trim(),
                thoughts: form.thoughts.trim(),
                featured: Boolean(form.featured),
                firmwareCode: form.firmwareCode || ""
            });
            showToast("Post updated across the website.");
        }

        setEditorMode(null);
        await loadAllData();
    };

    const handleDeletePost = async (post) => {
        if (!window.confirm(`Delete "${post.name}" permanently from the website?`)) return;
        const next = await showcaseService.deleteProject(post.id);
        setPosts(next);
        showToast(`Deleted "${post.name}"`);
    };

    const handleToggleFeatured = async (post) => {
        const nextFeatured = !post.featured;
        await showcaseService.updateProject(post.id, { featured: nextFeatured });
        setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, featured: nextFeatured } : p)));
        showToast(nextFeatured ? `Featured "${post.name}"` : `Unfeatured "${post.name}"`);
    };

    const handleDeleteComment = async (postId, commentId) => {
        const next = await showcaseService.deleteComment(postId, commentId);
        setPosts(next);
        showToast("Comment removed.");
    };

    const handlePurgeLegacy = async () => {
        const next = await showcaseService.adminPurgeLegacySeeded();
        setPosts(next);
        showToast("Purged all legacy fake seeded posts.");
    };

    const filteredPosts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return posts;
        return posts.filter((p) =>
            (p.name || "").toLowerCase().includes(q) ||
            (p.authorName || "").toLowerCase().includes(q) ||
            (p.chip || "").toLowerCase().includes(q) ||
            (p.category || "").toLowerCase().includes(q)
        );
    }, [posts, searchQuery]);

    const stats = useMemo(() => {
        return {
            total: posts.length,
            featured: posts.filter((p) => p.featured).length,
            likes: posts.reduce((acc, p) => acc + (Number(p.likes) || 0), 0),
            comments: posts.reduce((acc, p) => acc + (Array.isArray(p.comments) ? p.comments.length : 0), 0),
            remixes: posts.reduce((acc, p) => acc + (Number(p.remixes) || 0), 0)
        };
    }, [posts]);

    if (!isAdmin) {
        return (
            <div className="admin-portal-root">
                <div className="admin-gate-card">
                    <div className="admin-badge" style={{ alignSelf: "center" }}>
                        <i className="ri-shield-keyhole-line" />
                        <span>RESTRICTED ADMIN PORTAL</span>
                    </div>
                    <h2 style={{ margin: 0, color: "#f8fafc" }}>Administrator Sign-In Required</h2>
                    <p style={{ margin: 0, fontSize: 13, color: "#94a3b8" }}>
                        Only <strong>{ADMIN_EMAIL}</strong> is authorized to manage website posts and content.
                    </p>
                    <form onSubmit={handleAdminSignIn} style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "left" }}>
                        <div className="admin-field">
                            <label>Admin Email</label>
                            <input
                                type="email"
                                value={loginEmail}
                                onChange={(e) => setLoginEmail(e.target.value)}
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label>Password</label>
                            <input
                                type="password"
                                value={loginPass}
                                onChange={(e) => setLoginPass(e.target.value)}
                                placeholder="Enter admin password"
                                required
                            />
                        </div>
                        {loginError && (
                            <div style={{ fontSize: 12, color: "#fca5a5" }}>{loginError}</div>
                        )}
                        <button type="submit" className="admin-btn-primary" disabled={loginBusy} style={{ justifyContent: "center" }}>
                            <i className="ri-lock-unlock-line" />
                            <span>{loginBusy ? "Verifying..." : "Unlock Admin Portal"}</span>
                        </button>
                    </form>
                    {onNavigateTab && (
                        <button type="button" className="admin-btn-secondary" onClick={() => onNavigateTab("Dashboard")} style={{ justifyContent: "center" }}>
                            Return to Dashboard
                        </button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="admin-portal-root">
            <div className="admin-hero-banner">
                <div>
                    <div className="admin-badge">
                        <i className="ri-shield-check-line" />
                        <span>ADMIN PORTAL • {user?.email}</span>
                    </div>
                    <h1>Website Content &amp; Posts Manager</h1>
                    <p>Customize, feature, add, or remove community posts across TwinLab X in real time.</p>
                </div>
                <div className="admin-hero-actions">
                    <button type="button" className="admin-btn-secondary" onClick={handlePurgeLegacy}>
                        <i className="ri-delete-bin-6-line" />
                        <span>Purge Fake Seeded</span>
                    </button>
                    <button type="button" className="admin-btn-secondary" onClick={loadAllData}>
                        <i className="ri-refresh-line" />
                        <span>Refresh</span>
                    </button>
                    <button type="button" className="admin-btn-primary" onClick={openCreateModal}>
                        <i className="ri-add-circle-line" />
                        <span>Add New Post</span>
                    </button>
                </div>
            </div>

            <div className="admin-stats-grid">
                <div className="admin-stat-card">
                    <span className="admin-stat-label">Real Posts</span>
                    <span className="admin-stat-value">{stats.total}</span>
                </div>
                <div className="admin-stat-card">
                    <span className="admin-stat-label">Featured</span>
                    <span className="admin-stat-value" style={{ color: "#fde047" }}>{stats.featured}</span>
                </div>
                <div className="admin-stat-card">
                    <span className="admin-stat-label">Total Likes</span>
                    <span className="admin-stat-value" style={{ color: "#fda4af" }}>{stats.likes}</span>
                </div>
                <div className="admin-stat-card">
                    <span className="admin-stat-label">Comments</span>
                    <span className="admin-stat-value" style={{ color: "#7dd3fc" }}>{stats.comments}</span>
                </div>
                <div className="admin-stat-card">
                    <span className="admin-stat-label">Remixes</span>
                    <span className="admin-stat-value" style={{ color: "#6ee7b7" }}>{stats.remixes}</span>
                </div>
                <div className="admin-stat-card">
                    <span className="admin-stat-label">Open Bugs</span>
                    <span className="admin-stat-value" style={{ color: "#fb7185" }}>
                        {bugReports.filter((b) => b.status !== "resolved").length}
                    </span>
                </div>
            </div>

            <div className="admin-toolbar">
                <div style={{ display: "flex", gap: 8 }}>
                    <button
                        type="button"
                        className={adminSection === "posts" ? "admin-btn-primary" : "admin-btn-secondary"}
                        onClick={() => setAdminSection("posts")}
                    >
                        <i className="ri-layout-grid-line" />
                        <span>Community Posts ({posts.length})</span>
                    </button>
                    <button
                        type="button"
                        className={adminSection === "bugs" ? "admin-btn-primary" : "admin-btn-secondary"}
                        onClick={() => setAdminSection("bugs")}
                    >
                        <i className="ri-bug-line" />
                        <span>Bug Reports ({bugReports.length})</span>
                    </button>
                </div>
                <input
                    type="search"
                    className="admin-search-input"
                    placeholder={adminSection === "bugs" ? "Search bug reports by title, category, or reporter..." : "Search posts by title, author, chip, or category..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {adminSection === "bugs" ? (
                <div className="admin-posts-list">
                    {bugReports
                        .filter((b) => {
                            const q = searchQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                                (b.title || "").toLowerCase().includes(q) ||
                                (b.category || "").toLowerCase().includes(q) ||
                                (b.reporterName || "").toLowerCase().includes(q) ||
                                (b.description || "").toLowerCase().includes(q)
                            );
                        })
                        .map((bug) => (
                            <div key={bug.id} className="admin-post-row">
                                <div className="admin-post-main">
                                    <div className="admin-post-info">
                                        <div className="admin-post-meta">
                                            <span className="admin-chip-pill">{bug.category || "Bug"}</span>
                                            <span className="admin-featured-pill" style={{ background: bug.severity === "High" ? "rgba(239,68,68,0.2)" : undefined, color: bug.severity === "High" ? "#fca5a5" : undefined }}>
                                                {bug.severity || "Medium"}
                                            </span>
                                            <span>• by <strong>{bug.reporterName || "Guest"}</strong> ({bug.reporterEmail || "guest"})</span>
                                            {bug.environment?.platform && <span>• {bug.environment.platform} ({bug.environment.viewport})</span>}
                                        </div>
                                        <h3 className="admin-post-title">{bug.title}</h3>
                                        <p className="admin-post-desc">{bug.description}</p>
                                        {bug.steps && (
                                            <p className="admin-post-desc" style={{ marginTop: 6, color: "#94a3b8", fontSize: 12 }}>
                                                <strong>Steps:</strong> {bug.steps}
                                            </p>
                                        )}
                                        {Array.isArray(bug.screenshots) && bug.screenshots.length > 0 && (
                                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                                                {bug.screenshots.map((src, i) => (
                                                    <img
                                                        key={i}
                                                        src={src}
                                                        alt={`Screenshot ${i + 1}`}
                                                        onClick={() => setPreviewScreenshot(src)}
                                                        style={{ width: 120, height: 76, objectFit: "cover", borderRadius: 8, border: "1px solid rgba(148,163,184,0.3)", cursor: "pointer" }}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="admin-post-actions">
                                        <select
                                            value={bug.status || "open"}
                                            onChange={async (e) => {
                                                const next = await bugReportService.updateBugStatus(bug.id, e.target.value);
                                                setBugReports(next);
                                                showToast(`Updated bug status to ${e.target.value}`);
                                            }}
                                            style={{ padding: "8px 10px", borderRadius: 9, background: "#0f172a", border: "1px solid rgba(148,163,184,0.28)", color: "#e2e8f0", fontSize: 12 }}
                                        >
                                            <option value="open">Open</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="resolved">Resolved</option>
                                        </select>
                                        <button
                                            type="button"
                                            className="admin-btn-danger"
                                            onClick={async () => {
                                                const next = await bugReportService.deleteBugReport(bug.id);
                                                setBugReports(next);
                                                showToast("Bug report deleted.");
                                            }}
                                        >
                                            <i className="ri-delete-bin-line" />
                                            <span>Delete</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    {bugReports.length === 0 && (
                        <div className="admin-post-row" style={{ textAlign: "center", color: "#94a3b8" }}>
                            No bug reports submitted yet.
                        </div>
                    )}
                </div>
            ) : (
            <div className="admin-posts-list">
                {loading ? (
                    <div className="admin-post-row" style={{ textAlign: "center", color: "#94a3b8" }}>
                        Loading community posts...
                    </div>
                ) : filteredPosts.length === 0 ? (
                    <div className="admin-post-row" style={{ textAlign: "center", color: "#94a3b8" }}>
                        No real user posts found yet. Click <strong>Add New Post</strong> above or wait for makers to publish.
                    </div>
                ) : (
                    filteredPosts.map((post) => {
                        const comments = Array.isArray(post.comments) ? post.comments : [];
                        const isExpanded = expandedCommentsId === post.id;
                        return (
                            <div key={post.id} className={`admin-post-row ${post.featured ? "is-featured" : ""}`}>
                                <div className="admin-post-main">
                                    <div className="admin-post-info">
                                        <div className="admin-post-meta">
                                            <span className="admin-chip-pill">{post.chip || "ESP32"}</span>
                                            {post.featured && <span className="admin-featured-pill">★ Featured</span>}
                                            <span>{post.category || "Hardware"}</span>
                                            <span>• by <strong>{post.authorName || "Maker"}</strong></span>
                                            <span>• ♥ {post.likes || 0} • 💬 {comments.length} • ⑂ {post.remixes || 0}</span>
                                        </div>
                                        <h3 className="admin-post-title">{post.name}</h3>
                                        <p className="admin-post-desc">{post.description}</p>
                                    </div>
                                    <div className="admin-post-actions">
                                        <button type="button" className="admin-btn-secondary" onClick={() => handleToggleFeatured(post)}>
                                            <i className={post.featured ? "ri-star-fill" : "ri-star-line"} />
                                            <span>{post.featured ? "Unfeature" : "Feature"}</span>
                                        </button>
                                        <button type="button" className="admin-btn-secondary" onClick={() => setExpandedCommentsId(isExpanded ? null : post.id)}>
                                            <i className="ri-chat-3-line" />
                                            <span>Comments ({comments.length})</span>
                                        </button>
                                        <button type="button" className="admin-btn-secondary" onClick={() => openEditModal(post)}>
                                            <i className="ri-edit-line" />
                                            <span>Customize</span>
                                        </button>
                                        <button type="button" className="admin-btn-danger" onClick={() => handleDeletePost(post)}>
                                            <i className="ri-delete-bin-line" />
                                            <span>Remove</span>
                                        </button>
                                    </div>
                                </div>

                                {isExpanded && (
                                    <div className="admin-comments-drawer">
                                        {comments.length === 0 ? (
                                            <span style={{ fontSize: 12, color: "#64748b" }}>No comments on this post.</span>
                                        ) : (
                                            comments.map((c) => (
                                                <div key={c.id} className="admin-comment-item">
                                                    <div>
                                                        <strong style={{ color: "#f8fafc" }}>{c.author}:</strong>{" "}
                                                        <span style={{ color: "#cbd5e1" }}>{c.text}</span>
                                                    </div>
                                                    <button type="button" className="admin-btn-danger" style={{ padding: "4px 9px", fontSize: 11 }} onClick={() => handleDeleteComment(post.id, c.id)}>
                                                        Delete
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
            )}

            {previewScreenshot && typeof document !== "undefined" && createPortal(
                <div className="admin-form-overlay" onClick={() => setPreviewScreenshot(null)}>
                    <img
                        src={previewScreenshot}
                        alt="Full bug screenshot"
                        style={{ maxWidth: "92vw", maxHeight: "90vh", borderRadius: 12, boxShadow: "0 24px 60px rgba(0,0,0,0.75)" }}
                    />
                </div>,
                document.body
            )}

            {typeof document !== "undefined" && createPortal(
                <AnimatePresence>
                    {editorMode && (
                        <motion.div
                            className="admin-form-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setEditorMode(null)}
                        >
                            <motion.form
                                className="admin-form-modal"
                                initial={{ opacity: 0, scale: 0.95, y: 14 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 14 }}
                                onClick={(e) => e.stopPropagation()}
                                onSubmit={handleSaveModal}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <h2 style={{ margin: 0, fontSize: 18, color: "#f8fafc" }}>
                                        {editorMode === "create" ? "Add New Community Post" : "Customize Post"}
                                    </h2>
                                    <button type="button" className="admin-btn-secondary" style={{ padding: "5px 10px" }} onClick={() => setEditorMode(null)}>
                                        <i className="ri-close-line" />
                                    </button>
                                </div>

                                {editorMode === "create" && (
                                    <div className="admin-form-grid">
                                        <div className="admin-field">
                                            <label>Source Workspace Project (Optional)</label>
                                            <select
                                                value={selectedSourceId}
                                                onChange={(e) => {
                                                    const id = e.target.value;
                                                    setSelectedSourceId(id);
                                                    const p = localProjects.find((item) => item.id === id);
                                                    if (p) {
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            name: p.name || prev.name,
                                                            chip: p.chip || prev.chip,
                                                            description: p.description || prev.description,
                                                            firmwareCode: p.firmwareCode || prev.firmwareCode
                                                        }));
                                                    }
                                                }}
                                            >
                                                <option value="">Blank / Custom Post</option>
                                                {localProjects.map((p) => (
                                                    <option key={p.id} value={p.id}>{p.name} ({p.components?.length || 0} parts)</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="admin-field">
                                            <label>Or Import .twin File</label>
                                            <input type="file" accept=".twin,.json" onChange={handleImportTwinFile} />
                                        </div>
                                    </div>
                                )}

                                <div className="admin-form-grid">
                                    <div className="admin-field">
                                        <label>Post Title *</label>
                                        <input
                                            type="text"
                                            value={form.name}
                                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="admin-field">
                                        <label>Author Display Name</label>
                                        <input
                                            type="text"
                                            value={form.authorName}
                                            onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                                        />
                                    </div>
                                    <div className="admin-field">
                                        <label>MCU / Chip</label>
                                        <input
                                            type="text"
                                            value={form.chip}
                                            onChange={(e) => setForm({ ...form, chip: e.target.value })}
                                        />
                                    </div>
                                    <div className="admin-field">
                                        <label>Category</label>
                                        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                                            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    <div className="admin-field">
                                        <label>Tags (comma separated)</label>
                                        <input
                                            type="text"
                                            value={form.tags}
                                            onChange={(e) => setForm({ ...form, tags: e.target.value })}
                                            placeholder="ESP32, IoT, OLED"
                                        />
                                    </div>
                                    <div className="admin-field">
                                        <label>Accent Color</label>
                                        <input
                                            type="color"
                                            value={form.accent}
                                            onChange={(e) => setForm({ ...form, accent: e.target.value })}
                                            style={{ height: 38, padding: 3 }}
                                        />
                                    </div>
                                    <div className="admin-field full">
                                        <label>Description *</label>
                                        <textarea
                                            rows={3}
                                            value={form.description}
                                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="admin-field full">
                                        <label>Maker Thoughts / Notes</label>
                                        <textarea
                                            rows={2}
                                            value={form.thoughts}
                                            onChange={(e) => setForm({ ...form, thoughts: e.target.value })}
                                        />
                                    </div>
                                    <div className="admin-field full" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                        <input
                                            id="admin-featured-chk"
                                            type="checkbox"
                                            checked={form.featured}
                                            onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                                            style={{ width: 16, height: 16 }}
                                        />
                                        <label htmlFor="admin-featured-chk" style={{ cursor: "pointer" }}>
                                            Feature this post on Community Showcase
                                        </label>
                                    </div>
                                </div>

                                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                                    <button type="button" className="admin-btn-secondary" onClick={() => setEditorMode(null)}>
                                        Cancel
                                    </button>
                                    <button type="submit" className="admin-btn-primary">
                                        <i className="ri-save-line" />
                                        <span>{editorMode === "create" ? "Publish Post" : "Save Changes"}</span>
                                    </button>
                                </div>
                            </motion.form>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {toast && <div className="admin-toast">{toast}</div>}
        </div>
    );
}
