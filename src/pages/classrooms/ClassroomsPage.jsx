import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./ClassroomsPage.css";
import classroomService from "../../services/classroomService";
import { useOnlineStatus, requireOnline, showOfflineModal, probeOnlineStatus } from "../../utils/networkStatus";

function ClassroomsPage({ onOpenWorkspace }) {
    const isOnline = useOnlineStatus();

    useEffect(() => {
        probeOnlineStatus();
    }, []);
    // -------------------------------------------------------------
    // 1. STATE & DATA
    // -------------------------------------------------------------
    const [classrooms, setClassrooms] = useState(() => classroomService.getClassrooms());
    const [userRole, setUserRole] = useState("teacher"); // "teacher" | "student"
    const [selectedClassId, setSelectedClassId] = useState(null);
    const [activeTab, setActiveTab] = useState("activities"); // "activities" | "roster"
    
    // Modals
    const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
    const [isJoinClassOpen, setIsJoinClassOpen] = useState(false);
    const [isCreateActivityOpen, setIsCreateActivityOpen] = useState(false);
    const [inspectingSubmission, setInspectingSubmission] = useState(null); // { classId, activityId, student, sub }
    
    // Forms
    const [newClassName, setNewClassName] = useState("");
    const [newClassSubject, setNewClassSubject] = useState("Robotics & Microcontrollers");
    const [newClassGrade, setNewClassGrade] = useState("Grade 9-12");
    
    const [joinCodeInput, setJoinCodeInput] = useState("");
    const [joinNicknameInput, setJoinNicknameInput] = useState("");
    const [joinError, setJoinError] = useState("");

    const [newActTitle, setNewActTitle] = useState("");
    const [newActDesc, setNewActDesc] = useState("");
    const [newActDueDate, setNewActDueDate] = useState("Next Friday");
    const [newActPoints, setNewActPoints] = useState(100);

    const [gradeScoreInput, setGradeScoreInput] = useState("");
    const [gradeFeedbackInput, setGradeFeedbackInput] = useState("");

    const [toastMessage, setToastMessage] = useState("");

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(""), 2600);
    };

    const refreshData = () => {
        setClassrooms(classroomService.getClassrooms());
    };

    const selectedClass = useMemo(() => {
        return classrooms.find(c => c.id === selectedClassId) || null;
    }, [classrooms, selectedClassId]);

    // -------------------------------------------------------------
    // 2. TEACHER ACTIONS
    // -------------------------------------------------------------
    const handleCreateClass = (e) => {
        e.preventDefault();
        if (!newClassName.trim()) return;
        const created = classroomService.createClassroom({
            name: newClassName,
            subject: newClassSubject,
            gradeLevel: newClassGrade,
            teacherName: "Educator"
        });
        refreshData();
        setIsCreateClassOpen(false);
        setNewClassName("");
        setSelectedClassId(created.id);
        showToast(`Created Classroom "${created.name}" (Code: ${created.code})`);
    };

    const handleDeleteClass = (id, e) => {
        e.stopPropagation();
        if (window.confirm("Are you sure you want to delete this classroom?")) {
            classroomService.deleteClassroom(id);
            refreshData();
            if (selectedClassId === id) setSelectedClassId(null);
            showToast("Classroom deleted");
        }
    };

    const handleCreateActivity = (e) => {
        e.preventDefault();
        if (!requireOnline("Assign Classroom Activity", "Syncing new classroom activities with students requires an active internet connection.")) return;
        if (!newActTitle.trim() || !selectedClassId) return;

        classroomService.createActivity(selectedClassId, {
            title: newActTitle,
            description: newActDesc,
            dueDate: newActDueDate,
            points: newActPoints
        });

        refreshData();
        setIsCreateActivityOpen(false);
        setNewActTitle("");
        setNewActDesc("");
        showToast("Activity assigned to classroom!");
    };

    const handleGradeSubmission = (e) => {
        e.preventDefault();
        if (!inspectingSubmission) return;
        const { classId, activityId, student } = inspectingSubmission;
        classroomService.gradeStudentWork(classId, activityId, student.nickname, {
            score: gradeScoreInput,
            feedback: gradeFeedbackInput
        });
        refreshData();
        setInspectingSubmission(null);
        showToast(`Graded submission for ${student.nickname}!`);
    };

    const handleInspectStudentCircuit = (circuitSnapshot, studentNickname, actTitle) => {
        if (!circuitSnapshot) {
            alert("No circuit snapshot submitted yet by this student.");
            return;
        }
        // Save circuit to active draft and launch workspace
        try {
            sessionStorage.setItem("twinlab_workspace_draft", JSON.stringify(circuitSnapshot));
            sessionStorage.setItem("twinlab_active_project_name", `[Student] ${studentNickname} - ${actTitle}`);
        } catch (_) {}
        if (onOpenWorkspace) onOpenWorkspace();
    };

    // -------------------------------------------------------------
    // 3. STUDENT ACTIONS
    // -------------------------------------------------------------
    const handleJoinClass = (e) => {
        e.preventDefault();
        setJoinError("");
        try {
            const res = classroomService.joinClassroom(joinCodeInput, joinNicknameInput);
            refreshData();
            setIsJoinClassOpen(false);
            setJoinCodeInput("");
            setJoinNicknameInput("");
            setSelectedClassId(res.classroom.id);
            showToast(`Joined ${res.classroom.name} as "${res.studentNickname}"!`);
        } catch (err) {
            setJoinError(err.message || "Failed to join classroom");
        }
    };

    const handleStartActivityAsStudent = (cls, act) => {
        // Track session in classroomService
        classroomService.setActiveClassSession({
            classId: cls.id,
            className: cls.name,
            activityId: act.id,
            activityTitle: act.title,
            studentNickname: "Alex Rivera" // Current student alias
        });

        // Load starter circuit components into workspace
        if (act.starterComponents && act.starterComponents.length > 0) {
            const starterPayload = {
                components: act.starterComponents,
                wires: []
            };
            try {
                sessionStorage.setItem("twinlab_workspace_draft", JSON.stringify(starterPayload));
                sessionStorage.setItem("twinlab_active_project_name", `${cls.name}: ${act.title}`);
            } catch (_) {}
        }

        if (onOpenWorkspace) onOpenWorkspace();
    };

    const handleCopyClassCode = (code, e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(code);
        showToast(`Copied Class Code ${code}`);
    };

    const handleCopyJoinLink = (code, e) => {
        e.stopPropagation();
        const url = `${window.location.origin}${window.location.pathname}#classroom=${code}`;
        navigator.clipboard?.writeText(url);
        showToast("Copied Classroom Direct Join Link!");
    };

    return (
        <div className="classrooms-page-container">
            {/* ============================================================
               1. HEADER BANNER
            ============================================================ */}
            <div className="classrooms-header-banner">
                <div className="banner-left">
                    <div className="edu-tag">
                        <i className="ri-graduation-cap-fill"></i>
                        <span>TwinLab for Education</span>
                    </div>
                    <h1>Interactive Electronics Classrooms</h1>
                    <p>
                        Teach robotics, circuit simulation, and Arduino firmware. Distribute starter templates, review student progress, and inspect live circuits in 1 click.
                    </p>
                </div>

                <div className="banner-right">
                    {/* Role Pill Switcher */}
                    <div className="role-switcher-pill">
                        <button
                            type="button"
                            className={`role-btn ${userRole === "teacher" ? "active" : ""}`}
                            onClick={() => setUserRole("teacher")}
                        >
                            <i className="ri-user-star-line"></i>
                            <span>Educator / Teacher</span>
                        </button>
                        <button
                            type="button"
                            className={`role-btn ${userRole === "student" ? "active" : ""}`}
                            onClick={() => setUserRole("student")}
                        >
                            <i className="ri-team-line"></i>
                            <span>Student Mode</span>
                        </button>
                    </div>

                    {/* Action Triggers */}
                    <div className="banner-actions-row">
                        {userRole === "teacher" ? (
                            <button
                                type="button"
                                className="edu-action-btn primary"
                                onClick={() => {
                                    if (!requireOnline("Create Classroom", "Creating and syncing an interactive classroom requires an active internet connection.", () => setIsCreateClassOpen(true))) return;
                                    setIsCreateClassOpen(true);
                                }}
                            >
                                <i className="ri-add-line"></i>
                                <span>Create Classroom</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="edu-action-btn primary"
                                onClick={() => {
                                    if (!requireOnline("Join Classroom", "Joining a classroom with a code requires an active internet connection.", () => setIsJoinClassOpen(true))) return;
                                    setIsJoinClassOpen(true);
                                }}
                            >
                                <i className="ri-login-circle-line"></i>
                                <span>Join with Code</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {!isOnline && (
                <div className="twin-offline-banner">
                    <div className="twin-offline-banner-left">
                        <div className="twin-offline-banner-icon">
                            <i className="ri-wifi-off-line" />
                        </div>
                        <div className="twin-offline-banner-text">
                            <strong>Offline Mode — Classrooms Sync Paused</strong>
                            <span>Connect to the internet to create or join live classrooms and sync student submissions.</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="twin-offline-retry-btn"
                        onClick={() =>
                            showOfflineModal({
                                feature: "Interactive Classrooms",
                                description: "Creating classrooms, joining with a code, and syncing student work requires an active internet connection."
                            })
                        }
                    >
                        <i className="ri-wifi-off-line" />
                        <span>Status</span>
                    </button>
                </div>
            )}

            {/* ============================================================
               2. CLASSROOM CARDS OR DETAIL VIEW
            ============================================================ */}
            {!selectedClass ? (
                /* Classrooms Card Grid */
                <div className="classrooms-grid-section">
                    <div className="section-head-bar">
                        <h3>{userRole === "teacher" ? "Your Active Classrooms" : "Your Enrolled Classes"}</h3>
                        <span className="count-chip font-mono">{classrooms.length} Total</span>
                    </div>

                    <div className="classes-grid">
                        {classrooms.map((c) => (
                            <motion.div
                                key={c.id}
                                className="class-card"
                                whileHover={{ y: -3, borderColor: "rgba(56, 189, 248, 0.4)" }}
                                onClick={() => setSelectedClassId(c.id)}
                            >
                                <div className="class-card-top">
                                    <div className="class-meta-group">
                                        <span className="class-subject-tag">{c.subject}</span>
                                        <span className="class-grade-tag">{c.gradeLevel}</span>
                                    </div>
                                    <span 
                                        className="class-code-badge font-mono"
                                        onClick={(e) => handleCopyClassCode(c.code, e)}
                                        title="Click to copy class code"
                                    >
                                        <i className="ri-file-copy-line"></i>
                                        {c.code}
                                    </span>
                                </div>

                                <h2 className="class-card-title">{c.name}</h2>
                                <span className="class-teacher-name">
                                    <i className="ri-user-line"></i> {c.teacherName}
                                </span>

                                <div className="class-card-metrics">
                                    <div className="metric-chip">
                                        <i className="ri-group-line"></i>
                                        <span>{(c.students || []).length} Students</span>
                                    </div>
                                    <div className="metric-chip">
                                        <i className="ri-task-line"></i>
                                        <span>{(c.activities || []).length} Activities</span>
                                    </div>
                                </div>

                                <div className="class-card-footer">
                                    <button 
                                        type="button" 
                                        className="card-open-btn"
                                        onClick={() => setSelectedClassId(c.id)}
                                    >
                                        <span>Open Class</span>
                                        <i className="ri-arrow-right-line"></i>
                                    </button>

                                    {userRole === "teacher" && (
                                        <button
                                            type="button"
                                            className="card-delete-btn"
                                            onClick={(e) => handleDeleteClass(c.id, e)}
                                            title="Delete Classroom"
                                        >
                                            <i className="ri-delete-bin-line"></i>
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            ) : (
                /* Selected Classroom Details View */
                <div className="class-detail-view">
                    {/* Breadcrumbs & Navigation */}
                    <div className="class-detail-nav">
                        <button
                            type="button"
                            className="back-to-classes-btn"
                            onClick={() => setSelectedClassId(null)}
                        >
                            <i className="ri-arrow-left-line"></i>
                            <span>All Classrooms</span>
                        </button>

                        <div className="nav-center-info">
                            <h2>{selectedClass.name}</h2>
                            <div className="nav-code-wrap">
                                <span>Code:</span>
                                <span 
                                    className="nav-code-badge font-mono" 
                                    onClick={(e) => handleCopyClassCode(selectedClass.code, e)}
                                    title="Click to copy code"
                                >
                                    {selectedClass.code}
                                </span>
                                <button 
                                    type="button" 
                                    className="copy-link-pill"
                                    onClick={(e) => handleCopyJoinLink(selectedClass.code, e)}
                                >
                                    <i className="ri-links-line"></i>
                                    <span>Copy Join Link</span>
                                </button>
                            </div>
                        </div>

                        {userRole === "teacher" && (
                            <button
                                type="button"
                                className="add-activity-top-btn"
                                onClick={() => setIsCreateActivityOpen(true)}
                            >
                                <i className="ri-add-line"></i>
                                <span>New Activity</span>
                            </button>
                        )}
                    </div>

                    {/* Class Detail Sub-Tabs (Activities | Students Roster) */}
                    <div className="class-subtabs-bar">
                        <button
                            type="button"
                            className={`subtab-btn ${activeTab === "activities" ? "active" : ""}`}
                            onClick={() => setActiveTab("activities")}
                        >
                            <i className="ri-task-line"></i>
                            <span>Activities & Assignments ({(selectedClass.activities || []).length})</span>
                        </button>
                        <button
                            type="button"
                            className={`subtab-btn ${activeTab === "roster" ? "active" : ""}`}
                            onClick={() => setActiveTab("roster")}
                        >
                            <i className="ri-group-line"></i>
                            <span>Students Roster ({(selectedClass.students || []).length})</span>
                        </button>
                    </div>

                    {/* Tab 1: Activities List & Student Submissions Inspector */}
                    {activeTab === "activities" && (
                        <div className="activities-tab-content">
                            {(selectedClass.activities || []).length === 0 ? (
                                <div className="empty-activities-placeholder">
                                    <i className="ri-task-line empty-icon"></i>
                                    <h3>No Activities Assigned Yet</h3>
                                    <p>Create an electronic challenge, specify due dates, and attach starter circuits.</p>
                                    {userRole === "teacher" && (
                                        <button
                                            type="button"
                                            className="edu-action-btn primary"
                                            onClick={() => setIsCreateActivityOpen(true)}
                                        >
                                            <i className="ri-add-line"></i>
                                            <span>Create First Activity</span>
                                        </button>
                                    )}
                                </div>
                            ) : (
                                (selectedClass.activities || []).map((act) => {
                                    const submissionCount = Object.keys(act.submissions || {}).length;
                                    const totalStudents = (selectedClass.students || []).length;

                                    return (
                                        <div key={act.id} className="activity-accordion-card">
                                            <div className="act-header-row">
                                                <div className="act-info">
                                                    <div className="act-title-line">
                                                        <h3>{act.title}</h3>
                                                        <span className="act-points-badge font-mono">{act.points} Pts</span>
                                                        <span className="act-due-date font-mono">
                                                            <i className="ri-calendar-line"></i> Due {act.dueDate}
                                                        </span>
                                                    </div>
                                                    <p className="act-desc">{act.description}</p>
                                                </div>

                                                <div className="act-action-right">
                                                    {userRole === "student" ? (
                                                        <button
                                                            type="button"
                                                            className="start-activity-btn"
                                                            onClick={() => handleStartActivityAsStudent(selectedClass, act)}
                                                        >
                                                            <i className="ri-play-circle-line"></i>
                                                            <span>Start / Tinker Circuit</span>
                                                        </button>
                                                    ) : (
                                                        <span className="submissions-counter-chip font-mono">
                                                            {submissionCount} / {totalStudents} Submitted
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Submissions Table (Teacher Inspector View) */}
                                            {userRole === "teacher" && (
                                                <div className="act-submissions-table-wrap">
                                                    <h4>Student Submissions & Live Circuit Review</h4>
                                                    <table className="submissions-table">
                                                        <thead>
                                                            <tr>
                                                                <th>Student Nickname</th>
                                                                <th>Status</th>
                                                                <th>Submitted Date</th>
                                                                <th>Score</th>
                                                                <th>Live Circuit</th>
                                                                <th>Review & Grade</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {(selectedClass.students || []).map((st) => {
                                                                const sub = act.submissions?.[st.nickname];
                                                                const status = sub?.status || "Not Started";

                                                                return (
                                                                    <tr key={st.nickname}>
                                                                        <td className="student-name-cell">
                                                                            <span 
                                                                                className="student-avatar-dot"
                                                                                style={{ backgroundColor: st.avatarColor || "#38bdf8" }}
                                                                            />
                                                                            <strong>{st.nickname}</strong>
                                                                        </td>
                                                                        <td>
                                                                            <span className={`sub-status-pill ${status.toLowerCase().replace(" ", "-")}`}>
                                                                                {status}
                                                                            </span>
                                                                        </td>
                                                                        <td className="font-mono text-muted">
                                                                            {sub?.submittedAt || "—"}
                                                                        </td>
                                                                        <td className="font-mono">
                                                                            {sub?.score != null ? (
                                                                                <strong className="text-emerald">{sub.score} / {act.points}</strong>
                                                                            ) : (
                                                                                "—"
                                                                            )}
                                                                        </td>
                                                                        <td>
                                                                            {sub?.circuitSnapshot ? (
                                                                                <button
                                                                                    type="button"
                                                                                    className="inspect-circuit-btn"
                                                                                    onClick={() => handleInspectStudentCircuit(sub.circuitSnapshot, st.nickname, act.title)}
                                                                                    title="Launch and simulate student's actual circuit"
                                                                                >
                                                                                    <i className="ri-cpu-line"></i>
                                                                                    <span>Inspect Circuit</span>
                                                                                </button>
                                                                            ) : (
                                                                                <span className="text-muted text-sm">No circuit yet</span>
                                                                            )}
                                                                        </td>
                                                                        <td>
                                                                            <button
                                                                                type="button"
                                                                                className="grade-review-btn"
                                                                                onClick={() => {
                                                                                    setInspectingSubmission({
                                                                                        classId: selectedClass.id,
                                                                                        activityId: act.id,
                                                                                        student: st,
                                                                                        sub
                                                                                    });
                                                                                    setGradeScoreInput(sub?.score != null ? String(sub.score) : "");
                                                                                    setGradeFeedbackInput(sub?.feedback || "");
                                                                                }}
                                                                            >
                                                                                <i className="ri-edit-line"></i>
                                                                                <span>{sub?.status === "Graded" ? "Update Grade" : "Grade"}</span>
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    )}

                    {/* Tab 2: Students Roster */}
                    {activeTab === "roster" && (
                        <div className="roster-tab-content">
                            <div className="roster-summary-bar">
                                <h3>Enrolled Students ({(selectedClass.students || []).length})</h3>
                                <p>Students can join instantly by entering code <strong>{selectedClass.code}</strong> with no password required.</p>
                            </div>

                            <div className="roster-grid">
                                {(selectedClass.students || []).map((s) => (
                                    <div key={s.nickname} className="student-roster-card">
                                        <div 
                                            className="roster-avatar"
                                            style={{ backgroundColor: s.avatarColor || "#38bdf8" }}
                                        >
                                            {s.nickname.charAt(0).toUpperCase()}
                                        </div>
                                        <div className="roster-info">
                                            <strong>{s.nickname}</strong>
                                            <span>Joined {s.joinedAt || "Recently"}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ============================================================
               MODALS
            ============================================================ */}

            {/* Modal 1: Create Classroom */}
            <AnimatePresence>
                {isCreateClassOpen && (
                    <div className="modal-backdrop-layer">
                        <motion.div 
                            className="classroom-modal-card"
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                        >
                            <div className="modal-header">
                                <h3><i className="ri-graduation-cap-line"></i> Create New Classroom</h3>
                                <button type="button" onClick={() => setIsCreateClassOpen(false)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <form onSubmit={handleCreateClass} className="modal-form">
                                <div className="form-group">
                                    <label>Classroom Name *</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Robotics & Microcontrollers 101"
                                        value={newClassName}
                                        onChange={(e) => setNewClassName(e.target.value)}
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Subject / Topic</label>
                                    <select
                                        value={newClassSubject}
                                        onChange={(e) => setNewClassSubject(e.target.value)}
                                    >
                                        <option value="Robotics & Microcontrollers">Robotics & Microcontrollers</option>
                                        <option value="Physics & Circuit Analysis">Physics & Circuit Analysis</option>
                                        <option value="Computer Science & Embedded IoT">Computer Science & Embedded IoT</option>
                                        <option value="Digital Logic & Electronics">Digital Logic & Electronics</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label>Grade Level</label>
                                    <select
                                        value={newClassGrade}
                                        onChange={(e) => setNewClassGrade(e.target.value)}
                                    >
                                        <option value="Middle School (Grade 6-8)">Middle School (Grade 6-8)</option>
                                        <option value="High School (Grade 9-12)">High School (Grade 9-12)</option>
                                        <option value="Undergraduate / College">Undergraduate / College</option>
                                        <option value="Maker Workshop">Maker Workshop</option>
                                    </select>
                                </div>

                                <div className="modal-actions">
                                    <button 
                                        type="button" 
                                        className="btn secondary"
                                        onClick={() => setIsCreateClassOpen(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn primary">
                                        Create Class & Generate Code
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal 2: Join Classroom with Code */}
            <AnimatePresence>
                {isJoinClassOpen && (
                    <div className="modal-backdrop-layer">
                        <motion.div 
                            className="classroom-modal-card"
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                        >
                            <div className="modal-header">
                                <h3><i className="ri-login-box-line"></i> Join a Classroom</h3>
                                <button type="button" onClick={() => setIsJoinClassOpen(false)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <form onSubmit={handleJoinClass} className="modal-form">
                                <p className="modal-instruction">
                                    Ask your teacher for the Classroom Code (e.g. <strong>TL-ROBO</strong>). No password required!
                                </p>

                                {joinError && (
                                    <div className="modal-error-alert font-mono">
                                        <i className="ri-error-warning-line"></i> {joinError}
                                    </div>
                                )}

                                <div className="form-group">
                                    <label>Classroom Code *</label>
                                    <input
                                        type="text"
                                        className="font-mono text-uppercase"
                                        placeholder="e.g. TL-ROBO"
                                        value={joinCodeInput}
                                        onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Your Nickname / Alias *</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Alex Rivera"
                                        value={joinNicknameInput}
                                        onChange={(e) => setJoinNicknameInput(e.target.value)}
                                        required
                                    />
                                </div>

                                <div className="modal-actions">
                                    <button 
                                        type="button" 
                                        className="btn secondary"
                                        onClick={() => setIsJoinClassOpen(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn primary">
                                        Join Classroom
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal 3: Create Activity */}
            <AnimatePresence>
                {isCreateActivityOpen && (
                    <div className="modal-backdrop-layer">
                        <motion.div 
                            className="classroom-modal-card"
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                        >
                            <div className="modal-header">
                                <h3><i className="ri-task-line"></i> Assign Activity / Challenge</h3>
                                <button type="button" onClick={() => setIsCreateActivityOpen(false)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <form onSubmit={handleCreateActivity} className="modal-form">
                                <div className="form-group">
                                    <label>Activity Title *</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Ultrasonic Sonar Distance Alert"
                                        value={newActTitle}
                                        onChange={(e) => setNewActTitle(e.target.value)}
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Instructions & Goal</label>
                                    <textarea
                                        rows={3}
                                        placeholder="Explain the circuit goals, pins to use, and expected firmware behavior..."
                                        value={newActDesc}
                                        onChange={(e) => setNewActDesc(e.target.value)}
                                    />
                                </div>

                                <div className="form-row double">
                                    <div className="form-group">
                                        <label>Due Date</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Next Friday"
                                            value={newActDueDate}
                                            onChange={(e) => setNewActDueDate(e.target.value)}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Points</label>
                                        <input
                                            type="number"
                                            min={10}
                                            max={1000}
                                            value={newActPoints}
                                            onChange={(e) => setNewActPoints(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="modal-actions">
                                    <button 
                                        type="button" 
                                        className="btn secondary"
                                        onClick={() => setIsCreateActivityOpen(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn primary">
                                        Assign to Class
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal 4: Grade Student Work (Review & Feedback) */}
            <AnimatePresence>
                {inspectingSubmission && (
                    <div className="modal-backdrop-layer">
                        <motion.div 
                            className="classroom-modal-card"
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                        >
                            <div className="modal-header">
                                <h3>
                                    <i className="ri-award-line"></i> Grade: {inspectingSubmission.student.nickname}
                                </h3>
                                <button type="button" onClick={() => setInspectingSubmission(null)}>
                                    <i className="ri-close-line"></i>
                                </button>
                            </div>

                            <form onSubmit={handleGradeSubmission} className="modal-form">
                                <div className="form-group">
                                    <label>Score (Points)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={200}
                                        placeholder="e.g. 95"
                                        value={gradeScoreInput}
                                        onChange={(e) => setGradeScoreInput(e.target.value)}
                                        required
                                        autoFocus
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Educator Feedback & Notes</label>
                                    <textarea
                                        rows={4}
                                        placeholder="Great job! The timing was spot on and your schematic was well organized..."
                                        value={gradeFeedbackInput}
                                        onChange={(e) => setGradeFeedbackInput(e.target.value)}
                                    />
                                </div>

                                <div className="modal-actions">
                                    <button 
                                        type="button" 
                                        className="btn secondary"
                                        onClick={() => setInspectingSubmission(null)}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="btn primary">
                                        Submit Grade
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Toast Notification */}
            <AnimatePresence>
                {toastMessage && (
                    <motion.div 
                        className="class-toast-notification font-mono"
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.95 }}
                    >
                        <i className="ri-checkbox-circle-fill"></i>
                        <span>{toastMessage}</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default ClassroomsPage;
