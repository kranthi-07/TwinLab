import { useState, useEffect, lazy, Suspense } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./HomepageLayout.css";

import Sidebar from "../components/sidebar/sidebar";
import Topbar from "../components/topbar/topbar";
import Dashboard from "../pages/dashboard/dashboard";

const ComponentsPage = lazy(() => import("../pages/components/ComponentsPage"));
const LearnPage = lazy(() => import("../pages/learn/LearnPage"));
const ClassroomsPage = lazy(() => import("../pages/classrooms/ClassroomsPage"));
const SettingsPage = lazy(() => import("../pages/settings/SettingsPage"));

function HomepageLayout({ onOpenWorkspace }) {
    const [activeTab, setActiveTab] = useState(() => {
        const h = window.location.hash;
        if (h.startsWith("#classroom") || h.startsWith("#/classroom")) return "Classrooms";
        return "Dashboard";
    });

    useEffect(() => {
        const handleHash = () => {
            const h = window.location.hash;
            if (h.startsWith("#classroom") || h.startsWith("#/classroom")) {
                setActiveTab("Classrooms");
            }
        };
        const handleEvent = () => setActiveTab("Classrooms");
        window.addEventListener("hashchange", handleHash);
        window.addEventListener("twinlab:open_classrooms", handleEvent);
        return () => {
            window.removeEventListener("hashchange", handleHash);
            window.removeEventListener("twinlab:open_classrooms", handleEvent);
        };
    }, []);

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
                    onSelectTab={setActiveTab} 
                />

                <main className="page">
                    <Suspense fallback={<div style={{ padding: 28, color: "#94a3b8" }}>Loading...</div>}>
                        <AnimatePresence mode="wait">
                        {activeTab === "Dashboard" && (
                            <motion.div
                                key="page-dashboard"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "100%" }}
                            >
                                <Dashboard onOpenWorkspace={onOpenWorkspace} />
                            </motion.div>
                        )}

                        {activeTab === "Components" && (
                            <motion.div
                                key="page-components"
                                variants={pageVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{ width: "100%", height: "100%" }}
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
                                style={{ width: "100%", height: "100%" }}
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
                                style={{ width: "100%", height: "100%" }}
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
                                style={{ width: "100%", height: "100%" }}
                            >
                                <SettingsPage />
                            </motion.div>
                        )}
                        </AnimatePresence>
                    </Suspense>
                </main>
            </div>
        </div>
    );
}

export default HomepageLayout;
