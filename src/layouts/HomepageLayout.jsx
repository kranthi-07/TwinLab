import { useState, useEffect, Suspense } from "react";
import { lazyWithRetry } from "../utils/lazyWithRetry";
import { motion, AnimatePresence } from "framer-motion";
import "./HomepageLayout.css";

import Sidebar from "../components/sidebar/sidebar";
import Topbar from "../components/topbar/topbar";
import Dashboard from "../pages/dashboard/dashboard";

const ComponentsPage = lazyWithRetry(() => import("../pages/components/ComponentsPage"));
const ShowcasePage = lazyWithRetry(() => import("../pages/showcase/ShowcasePage"));
const ProfilePage = lazyWithRetry(() => import("../pages/profile/ProfilePage"));
const LearnPage = lazyWithRetry(() => import("../pages/learn/LearnPage"));
const ClassroomsPage = lazyWithRetry(() => import("../pages/classrooms/ClassroomsPage"));
const SettingsPage = lazyWithRetry(() => import("../pages/settings/SettingsPage"));
const AdminPortalPage = lazyWithRetry(() => import("../pages/admin/AdminPortalPage"));
const DownloadPage = lazyWithRetry(() => import("../pages/download/DownloadPage"));
const BugReporterPage = lazyWithRetry(() => import("../pages/bugs/BugReporterPage"));

const TAB_TO_PATH = {
    Dashboard: "/dashboard",
    Public: "/public",
    Profile: "/profile",
    Components: "/components",
    Learn: "/learn",
    Classrooms: "/classrooms",
    Settings: "/settings",
    Admin: "/admin",
    Download: "/download",
    BugReport: "/bug-report",
};

const PATH_TO_TAB = {
    "/": "Dashboard",
    "/dashboard": "Dashboard",
    "/public": "Public",
    "/showcase": "Public",
    "/profile": "Profile",
    "/components": "Components",
    "/learn": "Learn",
    "/classrooms": "Classrooms",
    "/settings": "Settings",
    "/admin": "Admin",
    "/download": "Download",
    "/bug-report": "BugReport",
};

function HomepageLayout({ onOpenWorkspace }) {
    const [activeTab, setActiveTab] = useState(() => {
        const h = window.location.hash;
        if (h.startsWith("#classroom") || h.startsWith("#/classroom")) return "Classrooms";
        return PATH_TO_TAB[window.location.pathname.toLowerCase()] || "Dashboard";
    });

    const [isSwitchingTab, setIsSwitchingTab] = useState(false);

    const handleSelectTab = (tabId) => {
        if (tabId === activeTab) return;
        setIsSwitchingTab(true);
        setActiveTab(tabId);
        const targetPath = TAB_TO_PATH[tabId] || "/dashboard";
        if (window.location.pathname.toLowerCase() !== targetPath || window.location.hash) {
            window.history.pushState({ tab: tabId }, "", targetPath + window.location.search);
        }
        window.dispatchEvent(new CustomEvent("twinlab:tab_changed", { detail: { tab: tabId } }));
        setTimeout(() => setIsSwitchingTab(false), 240);
    };

    useEffect(() => {
        // Normalize initial URL (e.g. "/" or "/#" -> "/dashboard") without adding a history entry
        const h = window.location.hash;
        const targetPath = TAB_TO_PATH[activeTab] || "/dashboard";
        if (!h.startsWith("#classroom") && !h.startsWith("#/classroom")) {
            if (window.location.pathname.toLowerCase() !== targetPath || h) {
                window.history.replaceState({ tab: activeTab }, "", targetPath + window.location.search);
            }
        }
    }, []);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent("twinlab:tab_changed", { detail: { tab: activeTab } }));
    }, [activeTab]);

    useEffect(() => {
        const syncFromLocation = (e) => {
            const h = window.location.hash;
            if (h.startsWith("#classroom") || h.startsWith("#/classroom")) {
                setActiveTab("Classrooms");
                return;
            }
            const nextTab = e?.state?.tab || PATH_TO_TAB[window.location.pathname.toLowerCase()];
            if (nextTab && TAB_TO_PATH[nextTab]) {
                setActiveTab(nextTab);
            }
        };
        const handleEvent = () => handleSelectTab("Classrooms");
        const handleOpenProfile = () => handleSelectTab("Profile");
        const handleOpenSettings = () => handleSelectTab("Settings");
        const handleOpenDownload = () => handleSelectTab("Download");
        const handleGoBack = () => {
            if (window.history.length > 1 && activeTab !== "Dashboard") {
                window.history.back();
            } else {
                handleSelectTab("Dashboard");
            }
        };
        window.addEventListener("popstate", syncFromLocation);
        window.addEventListener("hashchange", syncFromLocation);
        window.addEventListener("twinlab:open_classrooms", handleEvent);
        window.addEventListener("twinlab:open_profile", handleOpenProfile);
        window.addEventListener("twinlab:open_settings", handleOpenSettings);
        window.addEventListener("twinlab:open_download", handleOpenDownload);
        window.addEventListener("twinlab:go_back", handleGoBack);
        return () => {
            window.removeEventListener("popstate", syncFromLocation);
            window.removeEventListener("hashchange", syncFromLocation);
            window.removeEventListener("twinlab:open_classrooms", handleEvent);
            window.removeEventListener("twinlab:open_profile", handleOpenProfile);
            window.removeEventListener("twinlab:open_settings", handleOpenSettings);
            window.removeEventListener("twinlab:open_download", handleOpenDownload);
            window.removeEventListener("twinlab:go_back", handleGoBack);
        };
    }, [activeTab]);

    const pageVariants = {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } },
        exit: { opacity: 0, y: -8, transition: { duration: 0.16 } }
    };

    return (
        <div className="layout">
            <Topbar onOpenWorkspace={onOpenWorkspace} />

            <div className="body">
                <Sidebar 
                    onOpenWorkspace={onOpenWorkspace} 
                    activeTab={activeTab} 
                    onSelectTab={handleSelectTab} 
                />

                <main className="page">
                    {isSwitchingTab ? (
                        <div className="page-skeleton-wrap" aria-busy="true" aria-label="Loading page">
                            <div className="skel-hero shimmer" />
                            <div className="skel-section-title shimmer" />
                            <div className="skel-grid">
                                <div className="skel-card shimmer" />
                                <div className="skel-card shimmer" />
                                <div className="skel-card shimmer" />
                            </div>
                        </div>
                    ) : (
                        <Suspense
                            fallback={
                                <div className="page-skeleton-wrap" aria-busy="true">
                                    <div className="skel-hero shimmer" />
                                    <div className="skel-section-title shimmer" />
                                    <div className="skel-grid">
                                        <div className="skel-card shimmer" />
                                        <div className="skel-card shimmer" />
                                        <div className="skel-card shimmer" />
                                    </div>
                                </div>
                            }
                        >
                        <AnimatePresence mode="wait">
                        {activeTab === "Dashboard" && (
                            <motion.div
                                key="page-dashboard"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <Dashboard onOpenWorkspace={onOpenWorkspace} />
                            </motion.div>
                        )}

                        {activeTab === "Public" && (
                            <motion.div
                                key="page-public"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <ShowcasePage onOpenWorkspace={onOpenWorkspace} />
                            </motion.div>
                        )}

                        {activeTab === "Profile" && (
                            <motion.div
                                key="page-profile"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <ProfilePage onOpenWorkspace={onOpenWorkspace} onNavigateTab={handleSelectTab} />
                            </motion.div>
                        )}

                        {activeTab === "Components" && (
                            <motion.div
                                key="page-components"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <ComponentsPage onOpenWorkspace={onOpenWorkspace} />
                            </motion.div>
                        )}

                        {activeTab === "Learn" && (
                            <motion.div
                                key="page-learn"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <LearnPage onOpenWorkspace={onOpenWorkspace} />
                            </motion.div>
                        )}

                        {activeTab === "Classrooms" && (
                            <motion.div
                                key="page-classrooms"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <ClassroomsPage onOpenWorkspace={onOpenWorkspace} />
                            </motion.div>
                        )}

                        {activeTab === "Settings" && (
                            <motion.div
                                key="page-settings"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <SettingsPage />
                            </motion.div>
                        )}

                        {activeTab === "Admin" && (
                            <motion.div
                                key="page-admin"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <AdminPortalPage onNavigateTab={setActiveTab} />
                            </motion.div>
                        )}

                        {activeTab === "Download" && (
                            <motion.div
                                key="page-download"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <DownloadPage />
                            </motion.div>
                        )}

                        {activeTab === "BugReport" && (
                            <motion.div
                                key="page-bugreport"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "auto" }}
                            >
                                <BugReporterPage />
                            </motion.div>
                        )}
                        </AnimatePresence>
                        </Suspense>
                    )}
                </main>
            </div>
        </div>
    );
}

export default HomepageLayout;
