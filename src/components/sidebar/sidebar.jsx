import { useEffect, useState } from "react";
import authService, { isAdminUser } from "../../services/authService";
import { ComponentAvatar, useComponentAvatar } from "../profile/ComponentAvatar";
import "./sidebar.css";

const MENU_ITEMS = [
    {
        id: "Dashboard",
        icon: "ri-home-5-line",
        title: "Home",
        desc: "Dashboard & Circuits",
        badge: "HOME",
        color: "#ff8a00"
    },
    {
        id: "Public",
        icon: "ri-global-line",
        title: "Public",
        desc: "Community Projects",
        badge: "PUBLIC",
        color: "#00f0ff"
    },
    {
        id: "Components",
        icon: "ri-apps-2-line",
        title: "Components",
        desc: "Sensors, ICs & Parts",
        badge: "90+",
        color: "#10b981"
    },
    {
        id: "Learn",
        icon: "ri-gamepad-line",
        title: "Game",
        desc: "Circuit Arcade",
        badge: "GAME",
        color: "#a855f7"
    },
    {
        id: "Classrooms",
        icon: "ri-graduation-cap-line",
        title: "Classrooms",
        desc: "Classes & Teacher Labs",
        badge: "EDU",
        color: "#ec4899"
    },
    {
        id: "Settings",
        icon: "ri-settings-3-line",
        title: "Settings",
        desc: "Themes & Preferences",
        badge: "CFG",
        color: "#94a3b8"
    },
    {
        id: "BugReport",
        icon: "ri-bug-line",
        title: "Report Bug",
        desc: "Screenshots & Feedback",
        badge: "BUG",
        color: "#f43f5e"
    }
];

function Sidebar({ onOpenWorkspace, activeTab = "Dashboard", onSelectTab }) {
    const [sidebarWidth, setSidebarWidth] = useState(248);
    const [user, setUser] = useState(() => authService.getCurrentUser());

    useEffect(() => {
        const unsub = authService.subscribe((u) => setUser(u));
        return () => unsub();
    }, []);

    const [isMobile, setIsMobile] = useState(() =>
        typeof window !== "undefined" ? window.innerWidth <= 768 : false
    );

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener("resize", checkMobile);
        const brandEl = document.querySelector(".topbar .brand");
        if (!brandEl) return () => window.removeEventListener("resize", checkMobile);
        const syncWidth = () => {
            const w = Math.round(brandEl.getBoundingClientRect().width);
            if (w >= 180 && w <= 340) setSidebarWidth(w);
        };
        syncWidth();
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncWidth) : null;
        if (ro) ro.observe(brandEl);
        window.addEventListener("resize", syncWidth);
        return () => {
            ro?.disconnect();
            window.removeEventListener("resize", syncWidth);
            window.removeEventListener("resize", checkMobile);
        };
    }, []);

    const handleItemClick = (id) => {
        onSelectTab && onSelectTab(id);
    };
    const componentAvatarId = useComponentAvatar();

    return (
        <aside
            className="nav-rail tech-nav-dock"
            style={isMobile ? undefined : { width: sidebarWidth }}
        >
            {/* Side-by-Side Profile Avatar + Name & Subtitle (Click to open Profile Page) */}
            <button
                type="button"
                className={`dock-profile-block ${activeTab === "Profile" ? "active" : ""}`}
                onClick={() => onSelectTab && onSelectTab("Profile")}
                title="Open Profile Page"
            >
                <div className="dock-profile-avatar">
                    {componentAvatarId ? (
                        <ComponentAvatar avatarId={componentAvatarId} size={36} />
                    ) : user?.photoURL ? (
                        <img src={user.photoURL} alt={user.name || "Profile"} />
                    ) : (
                        <i className="ri-user-3-fill"></i>
                    )}
                </div>
                <div className="dock-profile-info">
                    <span className="dock-profile-name">
                        {user?.name || (user?.isGuest ? "Guest Maker" : "Engineer")}
                    </span>
                    <span className="dock-profile-sub">
                        {user?.email || (user?.isGuest ? "Digital Twin Maker" : "Hardware Studio")}
                    </span>
                </div>
            </button>

            {/* Nav Items */}
            <div className="dock-items-group">
                {(isAdminUser(user)
                    ? [
                        ...MENU_ITEMS,
                        {
                            id: "Admin",
                            icon: "ri-shield-keyhole-line",
                            title: "Admin",
                            desc: "Posts & Site Control",
                            badge: "ADMIN",
                            color: "#f43f5e"
                        }
                    ]
                    : MENU_ITEMS
                ).map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                        <button
                            key={item.id}
                            data-tab={item.id}
                            className={`rail-item tech-rail-item ${isActive ? "active" : ""}`}
                            style={{ "--item-accent": item.color }}
                            onClick={() => handleItemClick(item.id)}
                            type="button"
                        >
                            <span className="rail-active-indicator" aria-hidden="true" />
                            <div className="icon-box">
                                <i className={item.icon}></i>
                            </div>

                            <div className="rail-item-labels">
                                <div className="rail-label-top">
                                    <span className="rail-label-title">{item.title}</span>
                                    <span className="rail-label-badge font-mono">{item.badge}</span>
                                </div>
                                <span className="rail-label-desc">{item.desc}</span>
                            </div>
                        </button>
                    );
                })}
            </div>
        </aside>
    );
}

export default Sidebar;
