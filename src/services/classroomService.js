// TwinLab X Classroom & Teacher Education Service
// Complete Autodesk Tinkercad Classrooms Parity

const CLASSROOMS_STORAGE_KEY = "twinlab_classrooms_vault";
const ACTIVE_CLASS_SESSION_KEY = "twinlab_active_class_session";

// Default Seed Classrooms & Starter Activities
const DEFAULT_CLASSROOMS = [
    {
        id: "class-robo-101",
        code: "TL-ROBO",
        name: "Robotics & Embedded Systems 101",
        subject: "Robotics & Microcontrollers",
        gradeLevel: "High School / Undergraduate",
        teacherName: "Dr. Sarah Vance",
        teacherId: "teacher-1",
        createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
        students: [
            { nickname: "Alex Rivera", joinedAt: "6 days ago", avatarColor: "#38bdf8" },
            { nickname: "Priya Patel", joinedAt: "5 days ago", avatarColor: "#10b981" },
            { nickname: "Marcus Chen", joinedAt: "4 days ago", avatarColor: "#f59e0b" },
            { nickname: "Emily Zhao", joinedAt: "3 days ago", avatarColor: "#a855f7" },
            { nickname: "Liam Smith", joinedAt: "2 days ago", avatarColor: "#ec4899" }
        ],
        activities: [
            {
                id: "act-traffic-light",
                title: "Build an Arduino Traffic Light Sequencer",
                description: "Connect Red, Yellow, and Green LEDs with 220Ω resistors to digital pins 12, 11, and 10 on the Arduino Uno. Program the sequence in C++ or Visual Blocks.",
                dueDate: "Nov 30, 2026",
                points: 100,
                starterComponents: [
                    { id: "arduino-1", type: "arduino-uno", name: "Arduino Uno", x: 180, y: 160, rotation: 0 },
                    { id: "breadboard-1", type: "breadboard-half", name: "Breadboard", x: 440, y: 140, rotation: 0 },
                    { id: "r1", type: "resistor", resistance: 220, x: 480, y: 180, rotation: 0 },
                    { id: "r2", type: "resistor", resistance: 220, x: 480, y: 220, rotation: 0 },
                    { id: "r3", type: "resistor", resistance: 220, x: 480, y: 260, rotation: 0 },
                    { id: "led-red", type: "led", color: "Red", x: 580, y: 180, rotation: 0 },
                    { id: "led-yel", type: "led", color: "Yellow", x: 580, y: 220, rotation: 0 },
                    { id: "led-grn", type: "led", color: "Green", x: 580, y: 260, rotation: 0 }
                ],
                submissions: {
                    "Alex Rivera": {
                        status: "Graded",
                        submittedAt: "Nov 21, 2026",
                        score: 100,
                        feedback: "Superb wiring and clean non-blocking millis() timing! Excellent engineering.",
                        circuitSnapshot: {
                            components: [
                                { id: "arduino-1", type: "arduino-uno", name: "Arduino Uno", x: 180, y: 160, rotation: 0 },
                                { id: "breadboard-1", type: "breadboard-half", name: "Breadboard", x: 440, y: 140, rotation: 0 },
                                { id: "led-red", type: "led", color: "Red", x: 580, y: 180, rotation: 0 },
                                { id: "led-yel", type: "led", color: "Yellow", x: 580, y: 220, rotation: 0 },
                                { id: "led-grn", type: "led", color: "Green", x: 580, y: 260, rotation: 0 }
                            ],
                            wires: []
                        }
                    },
                    "Priya Patel": {
                        status: "Graded",
                        submittedAt: "Nov 22, 2026",
                        score: 95,
                        feedback: "Great job on the visual blocks logic! Consider adding serial debug prints.",
                        circuitSnapshot: {
                            components: [
                                { id: "arduino-1", type: "arduino-uno", name: "Arduino Uno", x: 180, y: 160, rotation: 0 },
                                { id: "breadboard-1", type: "breadboard-half", name: "Breadboard", x: 440, y: 140, rotation: 0 }
                            ],
                            wires: []
                        }
                    },
                    "Marcus Chen": {
                        status: "Submitted",
                        submittedAt: "Just now",
                        score: null,
                        feedback: null,
                        circuitSnapshot: {
                            components: [
                                { id: "arduino-1", type: "arduino-uno", name: "Arduino Uno", x: 180, y: 160, rotation: 0 }
                            ],
                            wires: []
                        }
                    }
                }
            },
            {
                id: "act-ultrasonic-radar",
                title: "Ultrasonic Sonar Distance Alert",
                description: "Wire an HC-SR04 sonar transducer and a piezo buzzer. Program the buzzer to sound alarm beeps when an obstacle enters under 25 cm.",
                dueDate: "Dec 05, 2026",
                points: 100,
                starterComponents: [
                    { id: "arduino-1", type: "arduino-uno", name: "Arduino Uno", x: 200, y: 160, rotation: 0 },
                    { id: "sonar-1", type: "sensor-ultrasonic", name: "HC-SR04 Sonar", x: 460, y: 180, rotation: 0 },
                    { id: "buzzer-1", type: "buzzer", name: "Buzzer", x: 460, y: 280, rotation: 0 }
                ],
                submissions: {}
            }
        ]
    },
    {
        id: "class-physics-202",
        code: "TL-PHYS",
        name: "AP Physics: Ohm's Law & Circuit Analysis",
        subject: "Physics & Electronics",
        gradeLevel: "Grade 11-12",
        teacherName: "Mr. David Harrison",
        teacherId: "teacher-2",
        createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
        students: [
            { nickname: "Alex Rivera", joinedAt: "10 days ago", avatarColor: "#38bdf8" },
            { nickname: "Jordan Blake", joinedAt: "8 days ago", avatarColor: "#eab308" }
        ],
        activities: [
            {
                id: "act-ohms-law",
                title: "Experiment: Verifying V = I × R with Multimeter",
                description: "Connect a 9V battery with 3 different resistors (100Ω, 220Ω, 1kΩ) and measure the current using the virtual multimeter.",
                dueDate: "Dec 02, 2026",
                points: 50,
                starterComponents: [
                    { id: "bat-1", type: "battery-9v", voltage: 9, x: 200, y: 180, rotation: 0 },
                    { id: "r-1", type: "resistor", resistance: 220, x: 380, y: 180, rotation: 0 }
                ],
                submissions: {}
            }
        ]
    }
];

class ClassroomService {
    constructor() {
        this.initVault();
    }

    initVault() {
        try {
            const raw = localStorage.getItem(CLASSROOMS_STORAGE_KEY);
            if (!raw) {
                localStorage.setItem(CLASSROOMS_STORAGE_KEY, JSON.stringify(DEFAULT_CLASSROOMS));
            }
        } catch (e) {
            console.error("Classroom init error:", e);
        }
    }

    // -------------------------------------------------------------
    // CLASSROOM RETRIEVAL
    // -------------------------------------------------------------
    getClassrooms() {
        try {
            const raw = localStorage.getItem(CLASSROOMS_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (_) {}
        return DEFAULT_CLASSROOMS;
    }

    getClassroomById(id) {
        const classes = this.getClassrooms();
        return classes.find(c => c.id === id) || null;
    }

    getClassroomByCode(code) {
        if (!code) return null;
        const normalized = code.trim().toUpperCase();
        const classes = this.getClassrooms();
        return classes.find(c => c.code.toUpperCase() === normalized) || null;
    }

    // -------------------------------------------------------------
    // CLASSROOM CREATION & MANAGEMENT
    // -------------------------------------------------------------
    createClassroom({ name, subject = "Electronics & Robotics", gradeLevel = "Grade 9-12", teacherName = "Teacher" }) {
        const classes = this.getClassrooms();
        
        // Generate random 4-digit code e.g. TL-7492
        const randNum = Math.floor(1000 + Math.random() * 9000);
        const code = `TL-${randNum}`;

        const newClass = {
            id: `class-${Date.now()}`,
            code,
            name: name.trim(),
            subject: subject.trim(),
            gradeLevel: gradeLevel.trim(),
            teacherName: teacherName.trim(),
            teacherId: `teacher-${Date.now()}`,
            createdAt: new Date().toISOString(),
            students: [],
            activities: []
        };

        const updated = [newClass, ...classes];
        this.saveClassrooms(updated);
        return newClass;
    }

    deleteClassroom(classId) {
        const classes = this.getClassrooms();
        const updated = classes.filter(c => c.id !== classId);
        this.saveClassrooms(updated);
        return updated;
    }

    // -------------------------------------------------------------
    // STUDENT ENROLLMENT (JOIN CLASSROOM)
    // -------------------------------------------------------------
    joinClassroom(code, studentNickname) {
        if (!code || !studentNickname) throw new Error("Classroom code and Nickname are required.");
        const targetClass = this.getClassroomByCode(code);
        if (!targetClass) {
            throw new Error(`Classroom code "${code}" was not found. Please verify with your teacher.`);
        }

        const trimmedNick = studentNickname.trim();
        const classes = this.getClassrooms();
        const colors = ["#38bdf8", "#10b981", "#f59e0b", "#a855f7", "#ec4899", "#06b6d4"];
        const randColor = colors[Math.floor(Math.random() * colors.length)];

        const updated = classes.map(c => {
            if (c.id === targetClass.id) {
                const existing = (c.students || []).find(s => s.nickname.toLowerCase() === trimmedNick.toLowerCase());
                if (!existing) {
                    return {
                        ...c,
                        students: [...(c.students || []), {
                            nickname: trimmedNick,
                            joinedAt: "Just now",
                            avatarColor: randColor
                        }]
                    };
                }
            }
            return c;
        });

        this.saveClassrooms(updated);
        return {
            classroom: targetClass,
            studentNickname: trimmedNick
        };
    }

    // Add student to roster directly by teacher
    addStudentToRoster(classId, studentNickname) {
        const classes = this.getClassrooms();
        const trimmed = studentNickname.trim();
        const colors = ["#38bdf8", "#10b981", "#f59e0b", "#a855f7", "#ec4899", "#06b6d4"];
        const randColor = colors[Math.floor(Math.random() * colors.length)];

        const updated = classes.map(c => {
            if (c.id === classId) {
                const exists = (c.students || []).some(s => s.nickname.toLowerCase() === trimmed.toLowerCase());
                if (!exists) {
                    return {
                        ...c,
                        students: [...(c.students || []), {
                            nickname: trimmed,
                            joinedAt: "Today",
                            avatarColor: randColor
                        }]
                    };
                }
            }
            return c;
        });

        this.saveClassrooms(updated);
        return updated;
    }

    // -------------------------------------------------------------
    // ACTIVITIES & ASSIGNMENTS
    // -------------------------------------------------------------
    createActivity(classId, { title, description, dueDate = "Next Week", points = 100, starterComponents = [] }) {
        const classes = this.getClassrooms();
        const newAct = {
            id: `act-${Date.now()}`,
            title: title.trim(),
            description: description.trim(),
            dueDate,
            points: Number(points) || 100,
            starterComponents: starterComponents || [],
            submissions: {}
        };

        const updated = classes.map(c => {
            if (c.id === classId) {
                return {
                    ...c,
                    activities: [newAct, ...(c.activities || [])]
                };
            }
            return c;
        });

        this.saveClassrooms(updated);
        return newAct;
    }

    deleteActivity(classId, activityId) {
        const classes = this.getClassrooms();
        const updated = classes.map(c => {
            if (c.id === classId) {
                return {
                    ...c,
                    activities: (c.activities || []).filter(a => a.id !== activityId)
                };
            }
            return c;
        });
        this.saveClassrooms(updated);
        return updated;
    }

    // -------------------------------------------------------------
    // SUBMISSIONS & GRADING (AUTODESK TINKERCAD WORK INSPECTOR EQUIVALENT)
    // -------------------------------------------------------------
    submitStudentWork(classId, activityId, studentNickname, circuitSnapshot) {
        const classes = this.getClassrooms();
        const updated = classes.map(c => {
            if (c.id === classId) {
                return {
                    ...c,
                    activities: (c.activities || []).map(a => {
                        if (a.id === activityId) {
                            const prevSub = a.submissions?.[studentNickname] || {};
                            return {
                                ...a,
                                submissions: {
                                    ...a.submissions,
                                    [studentNickname]: {
                                        status: "Submitted",
                                        submittedAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
                                        score: prevSub.score || null,
                                        feedback: prevSub.feedback || null,
                                        circuitSnapshot
                                    }
                                }
                            };
                        }
                        return a;
                    })
                };
            }
            return c;
        });

        this.saveClassrooms(updated);
        return true;
    }

    gradeStudentWork(classId, activityId, studentNickname, { score, feedback }) {
        const classes = this.getClassrooms();
        const updated = classes.map(c => {
            if (c.id === classId) {
                return {
                    ...c,
                    activities: (c.activities || []).map(a => {
                        if (a.id === activityId) {
                            const sub = a.submissions?.[studentNickname] || {
                                status: "Submitted",
                                submittedAt: "Earlier",
                                circuitSnapshot: null
                            };
                            return {
                                ...a,
                                submissions: {
                                    ...a.submissions,
                                    [studentNickname]: {
                                        ...sub,
                                        status: "Graded",
                                        score: Number(score),
                                        feedback: feedback ? feedback.trim() : ""
                                    }
                                }
                            };
                        }
                        return a;
                    })
                };
            }
            return c;
        });

        this.saveClassrooms(updated);
        return true;
    }

    // -------------------------------------------------------------
    // ACTIVE WORKSPACE SESSION TRACKING
    // -------------------------------------------------------------
    setActiveClassSession(session) {
        try {
            if (!session) {
                localStorage.removeItem(ACTIVE_CLASS_SESSION_KEY);
            } else {
                localStorage.setItem(ACTIVE_CLASS_SESSION_KEY, JSON.stringify(session));
            }
        } catch (_) {}
    }

    getActiveClassSession() {
        try {
            const raw = localStorage.getItem(ACTIVE_CLASS_SESSION_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {}
        return null;
    }

    clearActiveClassSession() {
        try {
            localStorage.removeItem(ACTIVE_CLASS_SESSION_KEY);
        } catch (_) {}
    }

    saveClassrooms(data) {
        try {
            localStorage.setItem(CLASSROOMS_STORAGE_KEY, JSON.stringify(data));
        } catch (e) {
            console.error("Failed to save classrooms to vault:", e);
        }
    }
}

const classroomService = new ClassroomService();
export default classroomService;
