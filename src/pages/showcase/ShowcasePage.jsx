import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import WorkspaceCircuitThumbnail from "../../components/common/WorkspaceCircuitThumbnail";
import TwinFileIcon from "../../components/common/TwinFileIcon";
import { ComponentAvatar, useComponentAvatar } from "../../components/profile/ComponentAvatar";
import showcaseService, { getUserShowcaseVotes } from "../../services/showcaseService";
import cloudProjectService from "../../services/cloudProjectService";
import authService from "../../services/authService";
import { scanTwinProjectSecurity } from "../../utils/twinSecurityScanner";
import { useOnlineStatus, requireOnline, showOfflineModal, probeOnlineStatus } from "../../utils/networkStatus";
import "./ShowcasePage.css";

const CATEGORIES = [
    "All",
    "Robotics & Drones",
    "IoT & Wi-Fi",
    "ESP32",
    "Arduino",
    "Raspberry Pi",
    "Analog & Power"
];

function getAvgRating(p) {
    const count = Number(p?.ratingCount) || 0;
    if (count === 0) return 0;
    return Number(((Number(p?.ratingSum) || 0) / count).toFixed(1));
}

function getLocalSavedProjects() {
    const found = [];
    const seen = new Set();
    try {
        const activeRaw = localStorage.getItem("twinlab_active_project");
        if (activeRaw) {
            const active = JSON.parse(activeRaw);
            if (active && Array.isArray(active.components) && active.components.length > 0) {
                seen.add(active.id || active.name);
                found.push(active);
            }
        }
    } catch {}
    try {
        const listRaw = localStorage.getItem("twinlab_user_projects");
        if (listRaw) {
            const list = JSON.parse(listRaw);
            if (Array.isArray(list)) {
                list.forEach((p) => {
                    const key = p?.id || p?.name;
                    if (p && Array.isArray(p.components) && !seen.has(key)) {
                        seen.add(key);
                        found.push(p);
                    }
                });
            }
        }
    } catch {}
    return found;
}

function CustomSelect({ value, options, onChange, placeholder = "Select..." }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const selected = options.find((o) => o.value === value);

    useEffect(() => {
        if (!open) return;
        const onDoc = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onDoc);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDoc);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    return (
        <div className="sc-custom-select" ref={ref}>
            <button
                type="button"
                className={`sc-custom-select-btn ${open ? "open" : ""}`}
                onClick={() => setOpen((v) => !v)}
            >
                <span className="sc-custom-select-val">{selected ? selected.label : placeholder}</span>
                <i className="ri-arrow-down-s-line sc-sort-chevron"></i>
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        className="sc-custom-select-menu"
                        initial={{ opacity: 0, y: -5, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -5, scale: 0.98 }}
                        transition={{ duration: 0.14 }}
                    >
                        {options.length === 0 ? (
                            <div className="sc-custom-select-empty">No options available</div>
                        ) : (
                            options.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    className={`sc-sort-item ${opt.value === value ? "active" : ""}`}
                                    onClick={() => {
                                        onChange(opt.value);
                                        setOpen(false);
                                    }}
                                >
                                    <span>{opt.label}</span>
                                    {opt.value === value && <i className="ri-check-line sc-sort-check"></i>}
                                </button>
                            ))
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default function ShowcasePage({ onOpenWorkspace }) {
    const [projects, setProjects] = useState([]);
    const isOnline = useOnlineStatus();
    const [loading, setLoading] = useState(true);
    const [userVotes, setUserVotes] = useState(() => getUserShowcaseVotes());
    const [showMineOnly, setShowMineOnly] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState("top-rated");
    const [sortOpen, setSortOpen] = useState(false);
    const sortRef = useRef(null);

    const SORT_OPTIONS = [
        { value: "top-rated", label: "Top Rated", icon: "ri-star-line" },
        { value: "most-liked", label: "Most Liked", icon: "ri-heart-3-line" },
        { value: "most-remixed", label: "Most Remixed", icon: "ri-git-branch-line" },
        { value: "newest", label: "Newest", icon: "ri-time-line" },
    ];
    const activeSortOption = SORT_OPTIONS.find((o) => o.value === sortBy) || SORT_OPTIONS[0];

    useEffect(() => {
        if (!sortOpen) return;
        const onDocClick = (e) => {
            if (sortRef.current && !sortRef.current.contains(e.target)) {
                setSortOpen(false);
            }
        };
        const onKey = (e) => {
            if (e.key === "Escape") setSortOpen(false);
        };
        document.addEventListener("mousedown", onDocClick);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDocClick);
            document.removeEventListener("keydown", onKey);
        };
    }, [sortOpen]);
    const [activeDetail, setActiveDetail] = useState(null);
    const [hoverRating, setHoverRating] = useState(0);
    const [commentText, setCommentText] = useState("");
    const [openCommentsId, setOpenCommentsId] = useState(null);
    const [cardCommentDraft, setCardCommentDraft] = useState("");
    const [openMenuId, setOpenMenuId] = useState(null);
    const [followState, setFollowState] = useState(() => showcaseService.getFollowState());
    const componentAvatarId = useComponentAvatar();
    const [toast, setToast] = useState("");

    // Publish Modal State
    const [isPublishOpen, setIsPublishOpen] = useState(false);
    const [savedProjects, setSavedProjects] = useState([]);
    const [selectedSourceId, setSelectedSourceId] = useState("");
    const [uploadedProject, setUploadedProject] = useState(null);
    const [pubTitle, setPubTitle] = useState("");
    const [pubCategory, setPubCategory] = useState("ESP32");
    const [pubTags, setPubTags] = useState("");
    const [pubDesc, setPubDesc] = useState("");
    const [pubThoughts, setPubThoughts] = useState("");
    const [showAuthorProfile, setShowAuthorProfile] = useState(true);
    const [isPublishing, setIsPublishing] = useState(false);

    // Support browser/mobile Back button closing open Showcase modals
    useEffect(() => {
        if (!activeDetail && !isPublishOpen) return;
        window.history.pushState({ scModal: true }, "");
        const onPop = () => {
            setActiveDetail(null);
            setIsPublishOpen(false);
        };
        window.addEventListener("popstate", onPop);
        return () => window.removeEventListener("popstate", onPop);
    }, [Boolean(activeDetail), isPublishOpen]);

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(""), 2800);
    };

    const refreshShowcase = () => {
        setLoading(true);
        showcaseService.getShowcaseProjects().then((list) => {
            setProjects(list || []);
            setLoading(false);
        });
    };

    useEffect(() => {
        let mounted = true;
        probeOnlineStatus();
        showcaseService.getShowcaseProjects().then((list) => {
            if (!mounted) return;
            setProjects(list || []);
            setLoading(false);
        });
        return () => {
            mounted = false;
        };
    }, [isOnline]);

    const openPublishModal = () => {
        if (!requireOnline("Publish Build Online", "Sharing your circuit build to the Public Community Showcase requires an active internet connection.", openPublishModal)) {
            return;
        }
        const saved = getLocalSavedProjects();
        setSavedProjects(saved);
        setUploadedProject(null);
        if (saved.length > 0) {
            const first = saved[0];
            setSelectedSourceId(first.id);
            setPubTitle(first.name || "");
            setPubCategory(first.chip?.includes("ATmega") ? "Arduino" : first.chip?.includes("RP2040") ? "Raspberry Pi" : "ESP32");
            setPubTags(first.chip || "ESP32");
        } else {
            setSelectedSourceId("");
            setPubTitle("");
        }
        setPubDesc("");
        setPubThoughts("");
        setIsPublishOpen(true);
    };

    const selectedSourceProject = useMemo(() => {
        if (uploadedProject) return uploadedProject;
        return savedProjects.find((p) => p.id === selectedSourceId) || null;
    }, [uploadedProject, savedProjects, selectedSourceId]);

    const handleUploadTwinFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            const src = parsed?.project && Array.isArray(parsed.project.components)
                ? parsed.project
                : (parsed && Array.isArray(parsed.components) ? parsed : null);
            if (!src) {
                showToast("Invalid .twin or .json project file.");
                return;
            }
            const rep = scanTwinProjectSecurity(src, text);
            if (!rep.isSafe) {
                showToast(`Security Alert: ${rep.findings[0]?.label || "Suspicious code detected"} — blocked.`);
                return;
            }
            setUploadedProject(src);
            setSelectedSourceId("__uploaded__");
            setPubTitle(src.name || file.name.replace(/\.(twin|json)$/i, ""));
            setPubTags(src.chip || "Hardware Twin");
            showToast(`Loaded "${src.name || file.name}" ready to publish!`);
        } catch {
            showToast("Could not read the selected project file.");
        }
    };

    const handlePublishSubmit = async (e) => {
        e.preventDefault();
        if (!requireOnline("Publish Build Online", "Publishing your project to the Community Showcase requires an active internet connection.")) {
            return;
        }
        if (!selectedSourceProject) {
            showToast("Select one of your projects or upload a .twin file first.");
            return;
        }
        setIsPublishing(true);
        const res = await showcaseService.publishProject({
            sourceProject: selectedSourceProject,
            title: pubTitle,
            description: pubDesc,
            thoughts: pubThoughts,
            category: pubCategory,
            tags: pubTags,
            showAuthorProfile
        });
        setIsPublishing(false);
        if (!res.success) {
            showToast(res.error || "Failed to publish project.");
            return;
        }
        setProjects(res.projects);
        setIsPublishOpen(false);
        setActiveDetail(res.project);
        showToast("Project published to Public!");
    };

    const handleRate = async (projectId, stars) => {
        if (!requireOnline("Rate Community Build", "Rating community builds requires an active internet connection.")) return;
        const res = await showcaseService.rateProject(projectId, stars);
        setProjects(res.projects);
        setUserVotes({ ...res.userVotes });
        if (activeDetail?.id === projectId) {
            const updated = res.projects.find((p) => p.id === projectId);
            if (updated) setActiveDetail(updated);
        }
        showToast(`Rated ${stars}/5 stars!`);
    };

    const handleToggleLike = async (projectId) => {
        if (!requireOnline("Like Community Build", "Liking community builds requires an active internet connection.")) return;
        const res = await showcaseService.toggleLikeProject(projectId);
        setProjects(res.projects);
        setUserVotes({ ...res.userVotes });
        if (activeDetail?.id === projectId) {
            const updated = res.projects.find((p) => p.id === projectId);
            if (updated) setActiveDetail(updated);
        }
    };

    const handleAddComment = async (e) => {
        e.preventDefault();
        if (!requireOnline("Post Comment", "Posting comments on community builds requires an active internet connection.")) return;
        if (!activeDetail || !commentText.trim()) return;
        const nextList = await showcaseService.addComment(activeDetail.id, commentText);
        if (nextList) {
            setProjects(nextList);
            const updated = nextList.find((p) => p.id === activeDetail.id);
            if (updated) setActiveDetail(updated);
            setCommentText("");
        }
    };

    const handleRemixInStudio = async (proj) => {
        const nextList = await showcaseService.recordRemix(proj.id);
        setProjects(nextList);
        await cloudProjectService.forkProject(proj);
        if (onOpenWorkspace) {
            onOpenWorkspace();
        } else {
            window.location.hash = "workspace";
        }
    };

    const handleToggleFollow = (proj) => {
        const key = proj.authorId || proj.authorName;
        const next = showcaseService.toggleFollowAuthor(key, proj.authorName);
        setFollowState(next);
        const nowFollowing = Boolean(next.following?.[key]);
        showToast(nowFollowing ? `Following ${proj.authorName}` : `Unfollowed ${proj.authorName}`);
    };

    const handleShareProject = async (proj) => {
        const nextList = await showcaseService.shareProject(proj.id);
        setProjects(nextList);
        const url = `${window.location.origin}/public?build=${encodeURIComponent(proj.id)}`;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
            }
        } catch {}
        showToast(`Share link copied for "${proj.name}"!`);
    };

    const handleDeleteProject = async (proj) => {
        setOpenMenuId(null);
        const nextList = await showcaseService.deleteProject(proj.id);
        setProjects(nextList);
        if (activeDetail?.id === proj.id) setActiveDetail(null);
        showToast("Post removed from Explore.");
    };

    const handleReportProject = (proj) => {
        setOpenMenuId(null);
        showcaseService.reportItem({ type: "post", projectId: proj.id });
        showToast("Post reported for review. Thank you!");
    };

    const handleCardAddComment = async (e, projectId) => {
        e.preventDefault();
        if (!cardCommentDraft.trim()) return;
        const nextList = await showcaseService.addComment(projectId, cardCommentDraft);
        if (nextList) {
            setProjects(nextList);
            setCardCommentDraft("");
        }
    };

    const handleDeleteComment = async (projectId, commentId) => {
        const nextList = await showcaseService.deleteComment(projectId, commentId);
        setProjects(nextList);
        if (activeDetail?.id === projectId) {
            const updated = nextList.find((p) => p.id === projectId);
            if (updated) setActiveDetail(updated);
        }
        showToast("Comment removed.");
    };

    const handleReportComment = (projectId, commentId) => {
        showcaseService.reportItem({ type: "comment", projectId, commentId });
        showToast("Comment reported.");
    };

    const currentUser = authService.getCurrentUser();
    const myAuthorId = currentUser?.id || "guest-user";

    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return projects
            .filter((p) => {
                if (showMineOnly && p.authorId !== myAuthorId) {
                    return false;
                }
                if (q) {
                    const haystack = [
                        p.name,
                        p.description,
                        p.thoughts,
                        p.authorName,
                        p.chip,
                        ...(p.tags || [])
                    ].join(" ").toLowerCase();
                    if (!haystack.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => {
                if (sortBy === "top-rated") return getAvgRating(b) - getAvgRating(a) || (b.ratingCount || 0) - (a.ratingCount || 0);
                if (sortBy === "most-liked") return (b.likes || 0) - (a.likes || 0);
                if (sortBy === "most-remixed") return (b.remixes || 0) - (a.remixes || 0);
                return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });
    }, [projects, showMineOnly, myAuthorId, searchQuery, sortBy]);

    return (
        <div className="showcase-page">
            {toast && (
                <div className="showcase-toast">
                    <i className="ri-sparkling-2-line"></i>
                    <span>{toast}</span>
                </div>
            )}

            {/* Attractive Hardware Hub Hero & Single-Row Toolbar */}
            <section className="sc-hero-panel">
                <div className="sc-hero-grid-bg" aria-hidden="true" />
                <div className="sc-minimal-header">
                    <div className="sc-header-copy">
                        <span className="sc-eyebrow font-mono">
                            <span className="sc-live-dot" />
                            COMMUNITY HARDWARE HUB
                        </span>
                        <div className="sc-title-profile-row">
                            <h1>
                                <span className="sc-title-gradient">Explore</span> Builds &amp; Twins
                            </h1>
                            <button
                                type="button"
                                className="sc-header-profile-btn"
                                onClick={() => window.dispatchEvent(new CustomEvent("twinlab:open_profile"))}
                                title="Open My Profile"
                                aria-label="Open My Profile"
                            >
                                {componentAvatarId ? (
                                    <ComponentAvatar avatarId={componentAvatarId} size={34} />
                                ) : currentUser?.photoURL ? (
                                    <img src={currentUser.photoURL} alt={currentUser.name || "Profile"} />
                                ) : (
                                    <span>{(currentUser?.name || "M").charAt(0).toUpperCase()}</span>
                                )}
                            </button>
                        </div>
                        <p>Inspect real maker circuits, rate builds, and remix any hardware twin into your Studio.</p>
                    </div>

                    <div className="sc-hero-stats">
                        <div className="sc-mini-stat">
                            <i className="ri-cpu-line"></i>
                            <div>
                                <strong>{projects.length}</strong>
                                <span>Builds</span>
                            </div>
                        </div>
                        <div className="sc-mini-stat">
                            <i className="ri-star-fill" style={{ color: "#fbbf24" }}></i>
                            <div>
                                <strong>{projects.reduce((a, p) => a + (p.ratingCount || 0), 0)}</strong>
                                <span>Ratings</span>
                            </div>
                        </div>
                        <div className="sc-mini-stat">
                            <i className="ri-git-branch-line" style={{ color: "#38bdf8" }}></i>
                            <div>
                                <strong>{projects.reduce((a, p) => a + (p.remixes || 0), 0)}</strong>
                                <span>Remixes</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="sc-search-sort full-width">
                    <div className="sc-search-box">
                        <i className="ri-search-line"></i>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search projects, chips, makers..."
                        />
                    </div>

                    <div className="sc-sort-dropdown" ref={sortRef}>
                        <button
                            type="button"
                            className={`sc-sort-trigger ${sortOpen ? "open" : ""}`}
                            onClick={() => setSortOpen((v) => !v)}
                            aria-expanded={sortOpen}
                            aria-haspopup="listbox"
                        >
                            <i className={activeSortOption.icon}></i>
                            <span>{activeSortOption.label}</span>
                            <i className="ri-arrow-down-s-line sc-sort-chevron"></i>
                        </button>
                        <AnimatePresence>
                            {sortOpen && (
                                <motion.div
                                    className="sc-sort-menu"
                                    role="listbox"
                                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                    transition={{ duration: 0.16, ease: "easeOut" }}
                                >
                                    {SORT_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="option"
                                            aria-selected={sortBy === opt.value}
                                            className={`sc-sort-item ${sortBy === opt.value ? "active" : ""}`}
                                            onClick={() => {
                                                setSortBy(opt.value);
                                                setSortOpen(false);
                                            }}
                                        >
                                            <i className={opt.icon}></i>
                                            <span>{opt.label}</span>
                                            {sortBy === opt.value && <i className="ri-check-line sc-sort-check"></i>}
                                        </button>
                                    ))}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="sc-toolbar-actions">
                        <div className="sc-segmented-filter" role="group" aria-label="Project scope filter">
                            <button
                                type="button"
                                className={`sc-seg-btn ${!showMineOnly ? "active" : ""}`}
                                onClick={() => setShowMineOnly(false)}
                            >
                                {!showMineOnly && (
                                    <motion.span
                                        layoutId="scSegPill"
                                        className="sc-seg-pill-bg"
                                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                                    />
                                )}
                                <i className="ri-apps-2-line"></i>
                                <span>All Projects</span>
                            </button>
                            <button
                                type="button"
                                className={`sc-seg-btn ${showMineOnly ? "active" : ""}`}
                                onClick={() => setShowMineOnly(true)}
                            >
                                {showMineOnly && (
                                    <motion.span
                                        layoutId="scSegPill"
                                        className="sc-seg-pill-bg"
                                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                                    />
                                )}
                                <i className="ri-folder-user-line"></i>
                                <span>My Public</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            className="sc-labeled-btn publish"
                            onClick={openPublishModal}
                        >
                            <i className="ri-upload-cloud-2-line"></i>
                            <span>Upload Project</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Projects Grid with Smooth Scope Transition */}
            {!isOnline && (
                <div className="twin-offline-banner">
                    <div className="twin-offline-banner-left">
                        <div className="twin-offline-banner-icon">
                            <i className="ri-wifi-off-line" />
                        </div>
                        <div className="twin-offline-banner-text">
                            <strong>Offline Mode — Cached Showcase</strong>
                            <span>Connect to the internet to load live community builds, rate, comment, or publish.</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="twin-offline-retry-btn"
                        onClick={async () => {
                            const ok = await probeOnlineStatus();
                            if (ok) {
                                refreshShowcase();
                            } else {
                                showOfflineModal({
                                    feature: "Community Showcase",
                                    description: "Loading live community builds, likes, ratings, and publishing requires an active internet connection.",
                                    onRetry: refreshShowcase
                                });
                            }
                        }}
                    >
                        <i className="ri-refresh-line" />
                        <span>Retry</span>
                    </button>
                </div>
            )}

            {loading ? (
                <div className="showcase-empty">Loading Community Showcase...</div>
            ) : (
                <AnimatePresence mode="wait">
                    <motion.div
                        key={showMineOnly ? "scope-mine" : "scope-all"}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                        {filteredProjects.length === 0 ? (
                            !isOnline ? (
                                <div className="showcase-empty">
                                    <i className="ri-wifi-off-line" style={{ color: "#fbbf24" }}></i>
                                    <p><strong>No Internet Connection</strong> — Connect to Wi-Fi or mobile data to load live community builds.</p>
                                </div>
                            ) : (
                                <div className="showcase-empty">
                                    <i className="ri-compass-3-line"></i>
                                    <p>No projects match your filter. Try another search or upload your own!</p>
                                </div>
                            )
                        ) : (
                            <div className="showcase-grid">
                    {filteredProjects.map((proj) => {
                        const avg = getAvgRating(proj);
                        const myStars = userVotes.ratings?.[proj.id] || 0;
                        const isLiked = Boolean(userVotes.likes?.[proj.id]);
                        const isOwnPost = proj.authorId === myAuthorId;
                        const showProfile = proj.showAuthorProfile !== false;
                        const followKey = proj.authorId || proj.authorName;
                        const isFollowing = Boolean(followState.following?.[followKey]);
                        const commentsOpen = openCommentsId === proj.id;
                        const menuOpen = openMenuId === proj.id;

                        return (
                            <motion.article
                                key={proj.id}
                                className="showcase-card insta-card"
                                whileHover={{ y: -3 }}
                                transition={{ duration: 0.18 }}
                            >
                                {/* Insta-Style Post Header */}
                                <div className="sc-post-header">
                                    <div className="sc-post-author">
                                        {showProfile ? (
                                            <div className="sc-post-avatar">
                                                {proj.authorAvatarId ? (
                                                    <ComponentAvatar avatarId={proj.authorAvatarId} size={34} />
                                                ) : (
                                                    <span>{(proj.authorName || "M").charAt(0).toUpperCase()}</span>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="sc-post-avatar anon">
                                                <i className="ri-spy-line"></i>
                                            </div>
                                        )}
                                        <div className="sc-post-author-meta">
                                            <strong>{showProfile ? proj.authorName || "Maker" : "Anonymous Maker"}</strong>
                                            <span>{proj.chip || "MCU"} • {proj.category || "Hardware"}</span>
                                        </div>
                                    </div>

                                    <div className="sc-post-header-right">
                                        {showProfile && !isOwnPost && (
                                            <button
                                                type="button"
                                                className={`sc-follow-btn ${isFollowing ? "following" : ""}`}
                                                onClick={() => handleToggleFollow(proj)}
                                            >
                                                <i className={isFollowing ? "ri-user-follow-line" : "ri-user-add-line"}></i>
                                                <span>{isFollowing ? "Following" : "Follow"}</span>
                                            </button>
                                        )}
                                        <div className="sc-post-menu-wrap">
                                            <button
                                                type="button"
                                                className="sc-more-btn"
                                                onClick={() => setOpenMenuId(menuOpen ? null : proj.id)}
                                                aria-label="Post options"
                                            >
                                                <i className="ri-more-2-fill"></i>
                                            </button>
                                            {menuOpen && (
                                                <div className="sc-post-menu">
                                                    {isOwnPost && (
                                                        <button
                                                            type="button"
                                                            className="sc-post-menu-item danger"
                                                            onClick={() => handleDeleteProject(proj)}
                                                        >
                                                            <i className="ri-delete-bin-line"></i>
                                                            <span>Remove Post</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="sc-post-menu-item"
                                                        onClick={() => handleReportProject(proj)}
                                                    >
                                                        <i className="ri-flag-line"></i>
                                                        <span>Report Post</span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Circuit Preview + Title/Desc Stage + Bottom-Up Comments Overlay */}
                                <div className="sc-card-content-stage">
                                    <div className="sc-card-thumb">
                                        <div className="sc-thumb-click" onClick={() => setActiveDetail(proj)}>
                                            <WorkspaceCircuitThumbnail
                                                components={proj.components || []}
                                                wires={proj.wires || []}
                                            />
                                        </div>
                                        <span className="sc-card-chip font-mono">
                                            {proj.components?.length || 0} parts · {proj.wires?.length || 0} wires
                                        </span>
                                    </div>

                                    <div className="sc-card-body">
                                        <div className="sc-card-title-row">
                                            <h3 onClick={() => setActiveDetail(proj)}>{proj.name}</h3>
                                            <div className="sc-stars" title="Rate this build">
                                                {[1, 2, 3, 4, 5].map((s) => (
                                                    <button
                                                        key={s}
                                                        type="button"
                                                        className={`sc-star-btn ${s <= (myStars || Math.round(avg)) ? "filled" : ""} ${myStars && s <= myStars ? "mine" : ""}`}
                                                        onClick={() => handleRate(proj.id, s)}
                                                    >
                                                        <i className={s <= (myStars || Math.round(avg)) ? "ri-star-fill" : "ri-star-line"}></i>
                                                    </button>
                                                ))}
                                                <span className="sc-rating-txt font-mono">{avg.toFixed(1)}</span>
                                            </div>
                                        </div>
                                        <p className="sc-card-desc">{proj.description}</p>
                                    </div>

                                    <AnimatePresence>
                                        {commentsOpen && (
                                            <motion.div
                                                className="sc-half-comments-overlay"
                                                initial={{ opacity: 0, y: "100%" }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: "100%" }}
                                                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <div className="sc-half-comments-top">
                                                    <span>
                                                        <i className="ri-chat-3-line"></i> Comments ({proj.comments?.length || 0})
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="sc-half-close"
                                                        onClick={() => setOpenCommentsId(null)}
                                                        aria-label="Close comments"
                                                    >
                                                        <i className="ri-close-line"></i>
                                                    </button>
                                                </div>

                                                <div className="sc-half-comments-scroll">
                                                    {(proj.comments || []).length === 0 ? (
                                                        <div className="sc-half-empty">No comments yet — say hello!</div>
                                                    ) : (
                                                        (proj.comments || []).map((c) => {
                                                            const canRemoveCmt = isOwnPost || c.authorId === myAuthorId;
                                                            return (
                                                                <div key={c.id} className="sc-half-cmt-row">
                                                                    <div className="sc-half-cmt-text">
                                                                        <strong>{c.author}</strong> {c.text}
                                                                    </div>
                                                                    <div className="sc-half-cmt-actions">
                                                                        {canRemoveCmt && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleDeleteComment(proj.id, c.id)}
                                                                                title="Remove comment"
                                                                            >
                                                                                <i className="ri-delete-bin-line"></i>
                                                                            </button>
                                                                        )}
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleReportComment(proj.id, c.id)}
                                                                            title="Report comment"
                                                                        >
                                                                            <i className="ri-flag-line"></i>
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}
                                                </div>

                                                <form
                                                    className="sc-half-cmt-form"
                                                    onSubmit={(e) => handleCardAddComment(e, proj.id)}
                                                >
                                                    <input
                                                        type="text"
                                                        value={cardCommentDraft}
                                                        onChange={(e) => setCardCommentDraft(e.target.value)}
                                                        placeholder="Add a comment..."
                                                    />
                                                    <button type="submit">Post</button>
                                                </form>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                {/* Bottom Social Action Bar */}
                                <div className="sc-social-bar bottom-bar">
                                        <div className="sc-social-left">
                                            <button
                                                type="button"
                                                className={`sc-action-icon-btn ${isLiked ? "liked" : ""}`}
                                                onClick={() => handleToggleLike(proj.id)}
                                                title="Like"
                                            >
                                                <i className={isLiked ? "ri-heart-3-fill" : "ri-heart-3-line"}></i>
                                                <span>{proj.likes || 0}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className={`sc-action-icon-btn ${commentsOpen ? "active" : ""}`}
                                                onClick={() => {
                                                    setOpenCommentsId(commentsOpen ? null : proj.id);
                                                    setCardCommentDraft("");
                                                }}
                                                title="Comments"
                                            >
                                                <i className="ri-chat-3-line"></i>
                                                <span>{proj.comments?.length || 0}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="sc-action-icon-btn"
                                                onClick={() => handleShareProject(proj)}
                                                title="Share Build"
                                            >
                                                <i className="ri-share-forward-line"></i>
                                                <span>{proj.shares || 0}</span>
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            className="sc-btn-remix compact"
                                            onClick={() => handleRemixInStudio(proj)}
                                        >
                                            <i className="ri-git-fork-line"></i>
                                            <span>Remix ({proj.remixes || 0})</span>
                                        </button>
                                    </div>
                            </motion.article>
                        );
                    })}
                </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            )}

            {/* Project Detail & Maker Thoughts / Comments Modal (Portal above Topbar) */}
            {typeof document !== "undefined" && createPortal(
                <AnimatePresence>
                    {activeDetail && (
                        <motion.div
                            className="sc-modal-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            onClick={() => { setActiveDetail(null); setHoverRating(0); }}
                        >
                            <motion.div
                                className="sc-detail-modal"
                                initial={{ opacity: 0, scale: 0.94, y: 18 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 14 }}
                                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="sc-modal-hdr">
                                    <div>
                                        <span className="sc-card-chip font-mono">{activeDetail.chip}</span>
                                        <h2>{activeDetail.name}</h2>
                                        <small>Published by <strong>{activeDetail.authorName}</strong> • {activeDetail.category}</small>
                                    </div>
                                    <button type="button" className="sc-close-btn" onClick={() => { setActiveDetail(null); setHoverRating(0); }}>
                                        <i className="ri-close-line"></i>
                                    </button>
                                </div>

                                <div className="sc-detail-grid">
                                    {/* Left: Circuit Preview, Interactive Star Rating & Actions */}
                                    <div className="sc-detail-left">
                                        <div className="sc-detail-preview">
                                            <WorkspaceCircuitThumbnail
                                                components={activeDetail.components || []}
                                                wires={activeDetail.wires || []}
                                            />
                                        </div>

                                        <div className="sc-detail-rate-card">
                                            <div className="sc-rate-top">
                                                <strong>Rate this build</strong>
                                                <span className="sc-rate-summary font-mono">
                                                    ★ {getAvgRating(activeDetail).toFixed(1)} / 5 ({activeDetail.ratingCount || 0} votes)
                                                </span>
                                            </div>
                                            <div className="sc-rate-stars-row" onMouseLeave={() => setHoverRating(0)}>
                                                {[1, 2, 3, 4, 5].map((s) => {
                                                    const mine = userVotes.ratings?.[activeDetail.id] || 0;
                                                    const displayVal = hoverRating || mine || Math.round(getAvgRating(activeDetail));
                                                    const isFilled = s <= displayVal;
                                                    return (
                                                        <motion.button
                                                            key={s}
                                                            type="button"
                                                            whileHover={{ scale: 1.18 }}
                                                            whileTap={{ scale: 0.9 }}
                                                            className={`sc-star-btn large ${isFilled ? "filled" : ""} ${(hoverRating && s <= hoverRating) || (mine && s <= mine) ? "mine" : ""}`}
                                                            onMouseEnter={() => setHoverRating(s)}
                                                            onClick={() => handleRate(activeDetail.id, s)}
                                                            title={`Rate ${s} star${s > 1 ? "s" : ""}`}
                                                        >
                                                            <i className={isFilled ? "ri-star-fill" : "ri-star-line"}></i>
                                                        </motion.button>
                                                    );
                                                })}
                                                <span className="sc-rate-hint">
                                                    {hoverRating
                                                        ? ["Poor", "Fair", "Good", "Great", "Masterpiece"][hoverRating - 1]
                                                        : userVotes.ratings?.[activeDetail.id]
                                                            ? `Your rating: ${userVotes.ratings[activeDetail.id]}★`
                                                            : "Click a star to rate"}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="sc-detail-cta">
                                            <motion.button
                                                type="button"
                                                whileTap={{ scale: 0.96 }}
                                                className={`sc-like-btn large ${userVotes.likes?.[activeDetail.id] ? "liked" : ""}`}
                                                onClick={() => handleToggleLike(activeDetail.id)}
                                            >
                                                <i className={userVotes.likes?.[activeDetail.id] ? "ri-heart-3-fill" : "ri-heart-3-line"}></i>
                                                <span>{activeDetail.likes || 0} Likes</span>
                                            </motion.button>
                                            <motion.button
                                                type="button"
                                                whileTap={{ scale: 0.96 }}
                                                className="sc-btn-inspect"
                                                onClick={() => cloudProjectService.exportProjectFile(activeDetail)}
                                            >
                                                <TwinFileIcon size={16} />
                                                <span>.twin</span>
                                            </motion.button>
                                            <motion.button
                                                type="button"
                                                whileTap={{ scale: 0.96 }}
                                                className="sc-btn-remix"
                                                onClick={() => handleRemixInStudio(activeDetail)}
                                            >
                                                <i className="ri-git-fork-line"></i>
                                                <span>Remix in Studio</span>
                                            </motion.button>
                                        </div>
                                    </div>

                                    {/* Right: Description, Maker Notes & Community Feedback */}
                                    <div className="sc-detail-right">
                                        <div className="sc-detail-section">
                                            <h4><i className="ri-file-text-line"></i> Project Description</h4>
                                            <p>{activeDetail.description}</p>
                                        </div>

                                        {activeDetail.thoughts && (
                                            <div className="sc-detail-section thoughts-box">
                                                <h4><i className="ri-lightbulb-flash-line"></i> Maker's Thoughts &amp; Build Notes</h4>
                                                <p>{activeDetail.thoughts}</p>
                                            </div>
                                        )}

                                        <div className="sc-detail-section sc-detail-feedback-box">
                                            <h4><i className="ri-chat-3-line"></i> Community Feedback ({activeDetail.comments?.length || 0})</h4>
                                            <form className="sc-comment-form" onSubmit={handleAddComment}>
                                                <input
                                                    type="text"
                                                    value={commentText}
                                                    onChange={(e) => setCommentText(e.target.value)}
                                                    placeholder="Share feedback, wiring tips, or questions..."
                                                />
                                                <button type="submit">Post</button>
                                            </form>
                                            <div className="sc-comments-list">
                                                {(activeDetail.comments || []).length === 0 ? (
                                                    <div className="sc-no-comments">Be the first to leave feedback on this project!</div>
                                                ) : (
                                                    activeDetail.comments.map((c) => (
                                                        <div key={c.id} className="sc-comment-item">
                                                            <div className="sc-comment-meta">
                                                                <strong>{c.author}</strong>
                                                                <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                                                            </div>
                                                            <p>{c.text}</p>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {/* Publish Project Online Modal */}
            <AnimatePresence>
                {isPublishOpen && (
                    <div className="sc-modal-overlay" onClick={() => setIsPublishOpen(false)}>
                        <motion.div
                            className="sc-publish-modal"
                            initial={{ opacity: 0, scale: 0.95, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 12 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="sc-modal-hdr">
                                <div>
                                    <h2>Share Your Build Online</h2>
                                </div>
                                <button type="button" className="sc-close-btn" onClick={() => setIsPublishOpen(false)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <form className="sc-pub-form sc-pub-split" onSubmit={handlePublishSubmit}>
                                {/* Left Column: Live Circuit Preview & .twin Upload */}
                                <div className="sc-pub-preview-col">
                                    <div className="sc-pub-preview-box">
                                        {selectedSourceProject ? (
                                            <WorkspaceCircuitThumbnail
                                                components={selectedSourceProject.components || []}
                                                wires={selectedSourceProject.wires || []}
                                            />
                                        ) : (
                                            <div className="sc-pub-preview-empty">
                                                <i className="ri-cpu-line"></i>
                                                <span>Select or upload a project</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="sc-pub-preview-meta">
                                        <strong>{pubTitle || selectedSourceProject?.name || "Untitled Build"}</strong>
                                        <span className="font-mono">
                                            {selectedSourceProject
                                                ? `${selectedSourceProject.chip || "ESP32"} • ${selectedSourceProject.components?.length || 0} parts • ${selectedSourceProject.wires?.length || 0} wires`
                                                : "No circuit loaded"}
                                        </span>
                                    </div>

                                    <label className="sc-upload-twin-btn full">
                                        <TwinFileIcon size={18} />
                                        <span>Upload .twin File</span>
                                        <input type="file" accept=".twin,.json" onChange={handleUploadTwinFile} style={{ display: "none" }} />
                                    </label>
                                </div>

                                {/* Right Column: Project Details Form */}
                                <div className="sc-pub-form-col">
                                    <div className="sc-pub-two-col">
                                        <div className="sc-field">
                                            <label>Select Saved Project</label>
                                            <CustomSelect
                                                value={selectedSourceId}
                                                placeholder="No local projects — upload .twin"
                                                options={[
                                                    ...savedProjects.map((p) => ({
                                                        value: p.id,
                                                        label: `${p.name} (${p.components?.length || 0} parts)`,
                                                    })),
                                                    ...(uploadedProject
                                                        ? [
                                                              {
                                                                  value: "__uploaded__",
                                                                  label: `[Uploaded] ${uploadedProject.name || "Project"} (${uploadedProject.components?.length || 0} parts)`,
                                                              },
                                                          ]
                                                        : []),
                                                ]}
                                                onChange={(id) => {
                                                    setUploadedProject(null);
                                                    setSelectedSourceId(id);
                                                    const p = savedProjects.find((x) => x.id === id);
                                                    if (p) {
                                                        setPubTitle(p.name || "");
                                                        setPubTags(p.chip || "ESP32");
                                                    }
                                                }}
                                            />
                                        </div>

                                        <div className="sc-field">
                                            <label>Tags (comma separated)</label>
                                            <input
                                                type="text"
                                                value={pubTags}
                                                onChange={(e) => setPubTags(e.target.value)}
                                                placeholder="ESP32, OLED, Robotics"
                                            />
                                        </div>
                                    </div>

                                    <div className="sc-pub-two-col">
                                        <div className="sc-field">
                                            <label>Project Title</label>
                                            <input
                                                type="text"
                                                required
                                                value={pubTitle}
                                                onChange={(e) => setPubTitle(e.target.value)}
                                                placeholder="e.g. Autonomous Rover"
                                            />
                                        </div>
                                        <div className="sc-field">
                                            <label>Category</label>
                                            <CustomSelect
                                                value={pubCategory}
                                                options={CATEGORIES.filter((c) => c !== "All").map((c) => ({
                                                    value: c,
                                                    label: c,
                                                }))}
                                                onChange={(val) => setPubCategory(val)}
                                            />
                                        </div>
                                    </div>

                                    <div className="sc-field">
                                        <label>Project Description</label>
                                        <textarea
                                            rows={2}
                                            required
                                            value={pubDesc}
                                            onChange={(e) => setPubDesc(e.target.value)}
                                            placeholder="Describe what your circuit does and how others can test it..."
                                        />
                                    </div>

                                    <div className="sc-field">
                                        <label>Build Notes &amp; Tips</label>
                                        <textarea
                                            rows={2}
                                            value={pubThoughts}
                                            onChange={(e) => setPubThoughts(e.target.value)}
                                            placeholder="Share calibration tips or future upgrades..."
                                        />
                                    </div>

                                    <label className="sc-profile-vis-toggle">
                                        <input
                                            type="checkbox"
                                            checked={showAuthorProfile}
                                            onChange={(e) => setShowAuthorProfile(e.target.checked)}
                                        />
                                        <span>Show my profile &amp; icon on public post</span>
                                    </label>

                                    <div className="sc-pub-footer">
                                        <button type="button" className="sc-pub-cancel-btn" onClick={() => setIsPublishOpen(false)}>
                                            Cancel
                                        </button>
                                        <button type="submit" className="sc-pub-submit-btn" disabled={isPublishing || !selectedSourceProject}>
                                            <i className="ri-upload-cloud-2-line"></i>
                                            <span>{isPublishing ? "Publishing..." : "Publish Online"}</span>
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
