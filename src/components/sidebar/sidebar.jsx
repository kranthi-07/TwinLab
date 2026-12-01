import { motion } from "framer-motion";
import "./sidebar.css";

const MENU_ITEMS = [
    {
        id: "Dashboard",
        icon: "ri-home-5-line",
        title: "Home",
        desc: "Dashboard & Circuits",
        badge: "HOME",
        shortcut: "1",
        color: "#ff8a00"
    },
    {
        id: "Workspace",
        icon: "ri-cpu-line",
        title: "Workspace",
        desc: "Circuit Builder & Simulator",
        badge: "BUILD",
        shortcut: "2",
        color: "#00f0ff"
    },
    {
        id: "Components",
        icon: "ri-apps-2-line",
        title: "Components",
        desc: "50+ Sensors, ICs & Parts",
        badge: "50+",
        shortcut: "3",
        color: "#10b981"
    },
    {
        id: "Learn",
        icon: "ri-book-open-line",
        title: "Learn",
        desc: "Tutorials & Mystery Lab",
        badge: "LEARN",
        shortcut: "4",
        color: "#a855f7"
    },
    {
        id: "Classrooms",
        icon: "ri-graduation-cap-line",
        title: "Classrooms",
        desc: "Classes & Teacher Labs",
        badge: "EDU",
        shortcut: "5",
        color: "#ec4899"
    },
    {
        id: "Settings",
        icon: "ri-settings-3-line",
        title: "Settings",
        desc: "Themes & Preferences",
        badge: "CFG",
        shortcut: "6",
        color: "#94a3b8"
    }
];

function Sidebar({ onOpenWorkspace, activeTab = "Dashboard", onSelectTab }) {
    const handleItemClick = (id) => {
        if (id === "Workspace") {
            onOpenWorkspace && onOpenWorkspace();
            return;
        }
        onSelectTab && onSelectTab(id);
    };

    return (
        <aside className="nav-rail tech-nav-dock">
            {/* Subtle Vertical ECE Bus Trace */}
            <svg className="sidebar-circuit-trace" viewBox="0 0 68 380" preserveAspectRatio="none" fill="none" aria-hidden="true">
                <path d="M 14 24 L 14 140 L 22 152 L 22 250 L 14 264 L 14 356" stroke="rgba(56,189,248,0.22)" strokeWidth="1.4" />
                <path d="M 54 32 L 54 190 L 46 204 L 46 340" stroke="rgba(255,138,0,0.18)" strokeWidth="1.2" />
                <circle cx="22" cy="152" r="2" fill="#38bdf8" opacity="0.45" />
                <circle cx="46" cy="204" r="2" fill="#FF8A00" opacity="0.4" />
            </svg>

            {/* Top Indicator */}
            <div className="dock-top-beacon" title="Quantum SPICE Bus Synchronized">
                <span className="beacon-ring"></span>
                <span className="beacon-dot"></span>
            </div>

            {/* Nav Items */}
            <div className="dock-items-group">
                {MENU_ITEMS.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                        <motion.button
                            key={item.id}
                            className={`rail-item tech-rail-item ${isActive ? "active" : ""}`}
                            style={{ "--item-accent": item.color }}
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => handleItemClick(item.id)}
                            type="button"
                        >
                            <div className="icon-box">
                                <i className={item.icon}></i>
                            </div>

                            {/* Floating Rich Tooltip */}
                            <div className="dock-tooltip">
                                <div className="tooltip-header">
                                    <span className="tooltip-title">{item.title}</span>
                                    <span className="tooltip-key font-mono">{item.shortcut}</span>
                                </div>
                                <span className="tooltip-desc">{item.desc}</span>
                                <span className="tooltip-badge font-mono">{item.badge}</span>
                            </div>

                            {isActive && (
                                <motion.div 
                                    className="rail-active-indicator" 
                                    layoutId="dock-active-glow" 
                                    transition={{ type: "spring", stiffness: 350, damping: 25 }}
                                />
                            )}
                        </motion.button>
                    );
                })}
            </div>
        </aside>
    );
}

export default Sidebar;
