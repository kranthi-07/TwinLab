import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import authService from "../../services/authService";
import showcaseService, { getUserShowcaseVotes } from "../../services/showcaseService";
import WorkspaceCircuitThumbnail from "../../components/common/WorkspaceCircuitThumbnail";
import { LoginModal } from "../../components/auth/LoginModal";
import { ConfirmLogoutModal } from "../../components/auth/ConfirmLogoutModal";
import {
    COMPONENT_AVATARS,
    ComponentAvatar,
    saveComponentAvatar,
    useComponentAvatar,
} from "../../components/profile/ComponentAvatar";
import "./ProfilePage.css";

const PROFILE_META_KEY = "twinlab_profile_meta_v1";

function loadProfileMeta() {
    try {
        const raw = localStorage.getItem(PROFILE_META_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}

export default function ProfilePage({ onOpenWorkspace, onNavigateTab }) {
    const [user, setUser] = useState(() => authService.getCurrentUser());
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [savedProjects, setSavedProjects] = useState([]);
    const [publicProjects, setPublicProjects] = useState([]);
    const [meta, setMeta] = useState(() => loadProfileMeta());
    const componentAvatarId = useComponentAvatar();
    const [showAllIconsModal, setShowAllIconsModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [draftName, setDraftName] = useState("");
    const [draftRole, setDraftRole] = useState("");
    const [draftBio, setDraftBio] = useState("");
    const [toast, setToast] = useState("");

    // Support browser/mobile Back button closing Edit Profile or Icon modal
    useEffect(() => {
        if (!isEditing && !showAllIconsModal) return;
        window.history.pushState({ profModal: true }, "");
        const onPop = () => {
            if (showAllIconsModal) {
                setShowAllIconsModal(false);
            } else {
                setIsEditing(false);
            }
        };
        window.addEventListener("popstate", onPop);
        return () => window.removeEventListener("popstate", onPop);
    }, [isEditing, showAllIconsModal]);
    const [followState, setFollowState] = useState(() => showcaseService.getFollowState());
    const [userVotes] = useState(() => getUserShowcaseVotes());
    const topFiveAvatars = COMPONENT_AVATARS.slice(0, 5);

    useEffect(() => {
        const unsub = authService.subscribe((u) => setUser(u));
        return () => unsub();
    }, []);

    useEffect(() => {
        const onSocial = () => setFollowState(showcaseService.getFollowState());
        window.addEventListener("twinlab:social_changed", onSocial);
        return () => window.removeEventListener("twinlab:social_changed", onSocial);
    }, []);

    useEffect(() => {
        const unsub = authService.subscribe((u) => setUser(u));
        return () => unsub();
    }, []);

    useEffect(() => {
        try {
            const raw = localStorage.getItem("twinlab_user_projects");
            const list = raw ? JSON.parse(raw) : [];
            setSavedProjects(Array.isArray(list) ? list : []);
        } catch {
            setSavedProjects([]);
        }
        showcaseService.getShowcaseProjects().then((list) => {
            setPublicProjects(Array.isArray(list) ? list : []);
        });
    }, []);

    const displayName = user?.isGuest
        ? (user?.name || "Guest Engineer")
        : (meta.displayName || user?.name || "Engineer");
    const roleText = user?.isGuest
        ? (user?.role || "Guest Prototyper")
        : (meta.role || "Digital Twin Engineer");
    const bioText = user?.isGuest
        ? "Exploring hardware circuits, PCB layouts, and 3D robotics in Guest Mode."
        : (meta.bio || "Building embedded systems, PCB layouts, and real-time 3D robotics twins in TwinLab X.");

    const myPublicBuilds = useMemo(() => {
        return publicProjects.filter(
            (p) => p.authorId === user?.id || p.authorName === displayName
        );
    }, [publicProjects, user?.id, displayName]);

    const stats = useMemo(() => {
        const totalParts = savedProjects.reduce((acc, p) => acc + (p.components?.length || 0), 0);
        const totalWires = savedProjects.reduce((acc, p) => acc + (p.wires?.length || 0), 0);
        const totalLikes = myPublicBuilds.reduce((acc, p) => acc + (p.likes || 0), 0);
        return {
            circuits: savedProjects.length,
            parts: totalParts,
            wires: totalWires,
            published: myPublicBuilds.length,
            likes: totalLikes
        };
    }, [savedProjects, myPublicBuilds]);

    const startEdit = () => {
        setDraftName(displayName);
        setDraftRole(roleText);
        setDraftBio(bioText);
        setIsEditing(true);
    };

    const saveProfile = (e) => {
        e.preventDefault();
        const nextMeta = {
            displayName: draftName.trim() || displayName,
            role: draftRole.trim() || roleText,
            bio: draftBio.trim() || bioText
        };
        setMeta(nextMeta);
        try {
            localStorage.setItem(PROFILE_META_KEY, JSON.stringify(nextMeta));
        } catch {}
        setIsEditing(false);
        setToast("Profile updated!");
        setTimeout(() => setToast(""), 2400);
    };

    const openProjectInStudio = (proj) => {
        try {
            localStorage.setItem("twinlab_active_project", JSON.stringify(proj));
            sessionStorage.removeItem("twinlab_workspace_draft");
        } catch {}
        if (onOpenWorkspace) onOpenWorkspace();
        else window.location.hash = "workspace";
    };

    const totalLikesReceived = publicProjects.reduce((acc, p) => acc + (p.likes || 0), 0);
    const followersCount = (followState.followers || []).length;
    const followingCount = Object.keys(followState.following || {}).length;

    if (isEditing) {
        return (
            <div className="profile-page">
                {toast && (
                    <div className="profile-toast">
                        <i className="ri-check-double-line"></i>
                        <span>{toast}</span>
                    </div>
                )}

                <div className="prof-edit-page-hdr">
                    <button type="button" className="prof-back-btn" onClick={() => setIsEditing(false)}>
                        <i className="ri-arrow-left-line"></i>
                        <span>Back to Profile</span>
                    </button>
                    <h2>Edit Profile</h2>
                </div>

                <form className="profile-edit-view" onSubmit={saveProfile}>
                    <div className="prof-avatar-strip-section">
                        <label>Component Profile Icon</label>
                        <div className="prof-avatar-compact-row">
                            <button
                                type="button"
                                className={`prof-ava-sm ${!componentAvatarId ? "active" : ""}`}
                                onClick={() => {
                                    saveComponentAvatar("");
                                    setToast("Reset to default icon!");
                                }}
                                title="Default"
                            >
                                <i className="ri-user-3-fill"></i>
                            </button>
                            {topFiveAvatars.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    className={`prof-ava-sm ${componentAvatarId === item.id ? "active" : ""}`}
                                    onClick={() => {
                                        saveComponentAvatar(item.id);
                                        setToast(`Icon set to ${item.label}!`);
                                    }}
                                    title={item.label}
                                >
                                    <ComponentAvatar avatarId={item.id} size={34} />
                                </button>
                            ))}
                            <button
                                type="button"
                                className="prof-ava-sm more"
                                onClick={() => setShowAllIconsModal(true)}
                                title="More component icons"
                                aria-label="More component icons"
                            >
                                <i className="ri-add-line"></i>
                            </button>
                        </div>
                    </div>

                    <div className="prof-edit-grid">
                        <div className="prof-field">
                            <label>Display Name</label>
                            <input type="text" value={draftName} onChange={(e) => setDraftName(e.target.value)} required />
                        </div>
                        <div className="prof-field">
                            <label>Headline / Specialty</label>
                            <input type="text" value={draftRole} onChange={(e) => setDraftRole(e.target.value)} />
                        </div>
                    </div>

                    <div className="prof-field">
                        <label>About / Bio</label>
                        <textarea rows={3} value={draftBio} onChange={(e) => setDraftBio(e.target.value)} />
                    </div>

                    <div className="prof-edit-actions">
                        <button type="button" className="prof-btn secondary" onClick={() => setIsEditing(false)}>
                            Cancel
                        </button>
                        <button type="submit" className="prof-btn primary">
                            <i className="ri-save-line"></i> Save Profile
                        </button>
                    </div>
                </form>

                {showAllIconsModal && (
                    <div className="prof-icon-modal-backdrop" onClick={() => setShowAllIconsModal(false)}>
                        <div className="prof-icon-modal" onClick={(e) => e.stopPropagation()}>
                            <div className="prof-icon-modal-hdr">
                                <h3>Choose Component Icon</h3>
                                <button type="button" onClick={() => setShowAllIconsModal(false)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>
                            <div className="profile-avatar-grid">
                                {COMPONENT_AVATARS.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={`profile-avatar-opt ${componentAvatarId === item.id ? "active" : ""}`}
                                        onClick={() => {
                                            saveComponentAvatar(item.id);
                                            setShowAllIconsModal(false);
                                            setToast(`Icon set to ${item.label}!`);
                                        }}
                                    >
                                        <ComponentAvatar avatarId={item.id} size={42} />
                                        <span>{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="profile-page clean-flat">
            {toast && (
                <div className="profile-toast">
                    <i className="ri-check-double-line"></i>
                    <span>{toast}</span>
                </div>
            )}

            {/* Professional Split Hero: Profile Left + Follows/Likes & Actions Right */}
            <motion.section
                className="profile-hero-card split-hero"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
            >
                <div className="profile-hero-left">
                    <div className="profile-hero-avatar">
                        {componentAvatarId ? (
                            <ComponentAvatar avatarId={componentAvatarId} size={82} />
                        ) : user?.photoURL ? (
                            <img src={user.photoURL} alt={displayName} />
                        ) : (
                            <span>{displayName.charAt(0).toUpperCase()}</span>
                        )}
                        <span className={`profile-status-dot ${user?.isGuest ? "guest" : "online"}`} title={user?.isGuest ? "Local Guest Mode" : "Cloud Synced"} />
                    </div>

                    <div className="profile-hero-identity">
                        <div className="profile-name-row">
                            <h1>{displayName}</h1>
                            <span className="profile-plan-pill font-mono">
                                {user?.isGuest ? "GUEST" : (user?.plan || "PRO")}
                            </span>
                        </div>
                        <p className="profile-role">{roleText}</p>
                        <p className="profile-bio">{bioText}</p>
                        <div className="profile-email-line font-mono">
                            <i className="ri-mail-line"></i>
                            <span>{user?.email || "local-workspace@twinlab.io"}</span>
                        </div>
                    </div>
                </div>

                <div className="profile-hero-right">
                    <div className="profile-hero-follows">
                        <div className="prof-follow-stat">
                            <strong>{followersCount}</strong>
                            <span>Followers</span>
                        </div>
                        <div className="prof-follow-stat">
                            <strong>{followingCount}</strong>
                            <span>Following</span>
                        </div>
                        <div className="prof-follow-stat">
                            <strong>{totalLikesReceived}</strong>
                            <span>Likes</span>
                        </div>
                    </div>

                    <div className="profile-hero-top-actions inline">
                        <button type="button" className="prof-btn primary sm" onClick={startEdit}>
                            <i className="ri-edit-line"></i>
                            <span>Edit Profile</span>
                        </button>
                        {user?.isGuest ? (
                            <button type="button" className="prof-btn secondary sm" onClick={() => setShowLoginModal(true)}>
                                <i className="ri-login-circle-line"></i>
                                <span>Sign In</span>
                            </button>
                        ) : (
                            <button type="button" className="prof-btn secondary sm" onClick={() => setShowLogoutConfirm(true)}>
                                <i className="ri-logout-box-r-line"></i>
                                <span>Log Out</span>
                            </button>
                        )}
                    </div>
                </div>
            </motion.section>

            {/* Stats Row */}
            <section className="profile-stats-grid">
                <div className="prof-stat-card">
                    <div className="prof-stat-icon" style={{ color: "#38bdf8" }}><i className="ri-cpu-line"></i></div>
                    <div>
                        <strong>{stats.circuits}</strong>
                        <span>Saved Circuits</span>
                    </div>
                </div>
                <div className="prof-stat-card">
                    <div className="prof-stat-icon" style={{ color: "#ff8a00" }}><i className="ri-shapes-line"></i></div>
                    <div>
                        <strong>{stats.parts}</strong>
                        <span>Components Placed</span>
                    </div>
                </div>
                <div className="prof-stat-card">
                    <div className="prof-stat-icon" style={{ color: "#10b981" }}><i className="ri-git-branch-line"></i></div>
                    <div>
                        <strong>{stats.wires}</strong>
                        <span>Wires Routed</span>
                    </div>
                </div>
                <div className="prof-stat-card">
                    <div className="prof-stat-icon" style={{ color: "#a855f7" }}><i className="ri-global-line"></i></div>
                    <div>
                        <strong>{stats.published}</strong>
                        <span>Public Builds</span>
                    </div>
                </div>
                <div className="prof-stat-card">
                    <div className="prof-stat-icon" style={{ color: "#fb7185" }}><i className="ri-heart-3-fill"></i></div>
                    <div>
                        <strong>{publicProjects.reduce((acc, p) => acc + (p.likes || 0), 0)}</strong>
                        <span>Community Likes</span>
                    </div>
                </div>
                <div className="prof-stat-card">
                    <div className="prof-stat-icon" style={{ color: "#38bdf8" }}><i className="ri-group-line"></i></div>
                    <div>
                        <strong>{(followState.followers || []).length}</strong>
                        <span>Followers · {Object.keys(followState.following || {}).length} Following</span>
                    </div>
                </div>
            </section>

            {/* Social Connections: Followers, Following & Liked Builds */}
            <section className="profile-social-lists-grid">
                <div className="profile-panel">
                    <div className="prof-panel-hdr">
                        <h3><i className="ri-user-heart-line"></i> Followers ({(followState.followers || []).length})</h3>
                    </div>
                    <div className="prof-social-list">
                        {(followState.followers || []).length === 0 ? (
                            <div className="prof-social-empty">No followers yet.</div>
                        ) : (
                            (followState.followers || []).map((f) => (
                                <div key={f.id} className="prof-social-row">
                                    <div className="prof-social-ava">{f.name.charAt(0)}</div>
                                    <div className="prof-social-meta">
                                        <strong>{f.name}</strong>
                                        <span>{f.handle}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="profile-panel">
                    <div className="prof-panel-hdr">
                        <h3><i className="ri-user-follow-line"></i> Following ({Object.keys(followState.following || {}).length})</h3>
                    </div>
                    <div className="prof-social-list">
                        {Object.values(followState.following || {}).length === 0 ? (
                            <div className="prof-social-empty">Follow makers in Explore to see them here.</div>
                        ) : (
                            Object.values(followState.following || {}).map((f) => (
                                <div key={f.id} className="prof-social-row">
                                    <div className="prof-social-ava">{(f.name || "M").charAt(0)}</div>
                                    <div className="prof-social-meta">
                                        <strong>{f.name}</strong>
                                        <span>Following</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="prof-unfollow-btn"
                                        onClick={() => setFollowState(showcaseService.toggleFollowAuthor(f.id, f.name))}
                                    >
                                        Unfollow
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="profile-panel">
                    <div className="prof-panel-hdr">
                        <h3><i className="ri-heart-3-line"></i> Liked Builds ({Object.values(userVotes.likes || {}).filter(Boolean).length})</h3>
                    </div>
                    <div className="prof-social-list">
                        {publicProjects.filter((p) => userVotes.likes?.[p.id]).length === 0 ? (
                            <div className="prof-social-empty">Like builds in Explore to bookmark them here.</div>
                        ) : (
                            publicProjects
                                .filter((p) => userVotes.likes?.[p.id])
                                .map((p) => (
                                    <div key={p.id} className="prof-social-row">
                                        <div className="prof-social-ava like"><i className="ri-heart-3-fill"></i></div>
                                        <div className="prof-social-meta">
                                            <strong>{p.name}</strong>
                                            <span>by {p.authorName} · {p.likes || 0} likes</span>
                                        </div>
                                    </div>
                                ))
                        )}
                    </div>
                </div>
            </section>

            {/* Saved Circuits + Quick Shortcuts */}
            <section className="profile-content-grid">
                <div className="profile-panel">
                    <div className="prof-panel-hdr">
                        <h3><i className="ri-folder-3-line"></i> My Circuits ({savedProjects.length})</h3>
                        <button type="button" className="prof-link-btn" onClick={() => onNavigateTab?.("Dashboard")}>
                            View All on Home <i className="ri-arrow-right-line"></i>
                        </button>
                    </div>
                    {savedProjects.length === 0 ? (
                        <div className="prof-empty">No saved circuits yet. Launch the Studio to build your first circuit!</div>
                    ) : (
                        <div className="prof-circuits-list">
                            {savedProjects.slice(0, 4).map((p) => (
                                <div key={p.id} className="prof-circuit-item" onClick={() => openProjectInStudio(p)}>
                                    <div className="prof-circuit-thumb">
                                        <WorkspaceCircuitThumbnail components={p.components || []} wires={p.wires || []} />
                                    </div>
                                    <div className="prof-circuit-meta">
                                        <strong>{p.name || "Untitled Circuit"}</strong>
                                        <span>{p.chip || "MCU"} · {p.components?.length || 0} parts · {p.wires?.length || 0} wires</span>
                                    </div>
                                    <span className="prof-open-tag">Open <i className="ri-arrow-right-up-line"></i></span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="profile-panel">
                    <div className="prof-panel-hdr">
                        <h3><i className="ri-global-line"></i> Public & Quick Actions</h3>
                    </div>
                    <div className="prof-quick-actions">
                        <button type="button" className="prof-qa-btn" onClick={() => onNavigateTab?.("Public")}>
                            <i className="ri-upload-cloud-2-line" style={{ color: "#38bdf8" }}></i>
                            <div>
                                <strong>Publish to Public</strong>
                                <span>Share your circuits & thoughts with makers</span>
                            </div>
                        </button>
                        <button type="button" className="prof-qa-btn" onClick={() => onNavigateTab?.("Settings")}>
                            <i className="ri-settings-3-line" style={{ color: "#a855f7" }}></i>
                            <div>
                                <strong>Studio Preferences</strong>
                                <span>Themes, audio, and simulation settings</span>
                            </div>
                        </button>
                        <button type="button" className="prof-qa-btn" onClick={() => onOpenWorkspace?.()}>
                            <i className="ri-play-circle-line" style={{ color: "#ff8a00" }}></i>
                            <div>
                                <strong>Open Circuit Studio</strong>
                                <span>Jump back into the live workspace</span>
                            </div>
                        </button>
                    </div>
                </div>
            </section>

            <LoginModal
                isOpen={showLoginModal}
                onClose={() => setShowLoginModal(false)}
                onLoginSuccess={(u) => setUser(u)}
            />
            <ConfirmLogoutModal isOpen={showLogoutConfirm} onClose={() => setShowLogoutConfirm(false)} />
        </div>
    );
}
