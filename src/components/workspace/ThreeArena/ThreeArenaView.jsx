import "./ThreeArenaView.css";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { soundManager } from "../../../utils/audioManager";
import { hapticError, hapticSuccess } from "../../../utils/haptics";

const ATMOSPHERES = {
    sunset: {
        skyTop: 0x0f172a,
        skyHorizon: 0xf97316,
        fog: 0x3b2338,
        sunColor: 0xffedd5,
        sunIntensity: 1.5,
        hemiSky: 0xfdba74,
        hemiGround: 0x1e293b,
        ground: 0x1f2d27,
        label: "Golden Sunset"
    },
    day: {
        skyTop: 0x0284c7,
        skyHorizon: 0xbae6fd,
        fog: 0x7dd3fc,
        sunColor: 0xffffff,
        sunIntensity: 1.65,
        hemiSky: 0xe0f2fe,
        hemiGround: 0x1e3a2f,
        ground: 0x243b2e,
        label: "Clear Day"
    },
    night: {
        skyTop: 0x020617,
        skyHorizon: 0x1e1b4b,
        fog: 0x090d1e,
        sunColor: 0x93c5fd,
        sunIntensity: 0.9,
        hemiSky: 0x38bdf8,
        hemiGround: 0x090d16,
        ground: 0x0b1320,
        label: "Night Ops"
    }
};

function ThreeArenaView({
    components = [],
    simulationResult = {},
    isSimulating = false,
    onSensorFeedback,
    onClose
}) {
    const hostRef = useRef(null);
    const simRef = useRef({ simulationResult, isSimulating, components });
    simRef.current = { simulationResult, isSimulating, components };

    const [atmosphere, setAtmosphere] = useState("sunset");
    const [obstacleDist, setObstacleDist] = useState(3.2);
    const [followCam, setFollowCam] = useState(true);
    const followCamRef = useRef(true);
    followCamRef.current = followCam;

    const [soundEnabled, setSoundEnabled] = useState(true);
    const soundEnabledRef = useRef(true);
    soundEnabledRef.current = soundEnabled;

    // Drone Topbar Flight Controller State
    const [droneArmed, setDroneArmed] = useState(false);
    const [droneThrottle, setDroneThrottle] = useState(0); // 0..100
    const [droneYawDeg, setDroneYawDeg] = useState(0); // -180..180
    const [flightMode, setFlightMode] = useState("STABILIZE"); // STABILIZE | ALT_HOLD | ACRO
    const [droneCamMode, setDroneCamMode] = useState("CHASE"); // CHASE | FPV | ORBIT

    // Truck (Rover) Topbar Controller State
    const [roverDriveDir, setRoverDriveDir] = useState(0); // 1 = DRIVE, 0 = STOP/BRAKE, -1 = REV
    const [roverThrottle, setRoverThrottle] = useState(75); // 0..100
    const [roverSteer, setRoverSteer] = useState(90); // 45..135
    const [roverCamMode, setRoverCamMode] = useState("CHASE"); // CHASE | BUMPER | ORBIT

    // Robotic Arm Topbar Controller State
    const [armPose, setArmPose] = useState({ b: 90, s: 90, e: 90, g: 40, active: false });

    const droneCtrlRef = useRef({ armed: false, throttle: 0, yawDeg: 0, mode: "STABILIZE", camMode: "CHASE" });
    droneCtrlRef.current = { armed: droneArmed, throttle: droneThrottle, yawDeg: droneYawDeg, mode: flightMode, camMode: droneCamMode };

    const roverCtrlRef = useRef({ dir: 0, throttle: 75, steer: 90, camMode: "CHASE" });
    roverCtrlRef.current = { dir: roverDriveDir, throttle: roverThrottle, steer: roverSteer, camMode: roverCamMode };

    const armCtrlRef = useRef(armPose);
    armCtrlRef.current = armPose;

    const [arenaStats, setArenaStats] = useState({ speed: 0, steer: 90, distCm: 200, alt: 0, mode: "STANDBY" });
    const [rigOverride, setRigOverride] = useState("auto");
    const [lineTrackMode, setLineTrackMode] = useState(false);
    const [autoLineFollow, setAutoLineFollow] = useState(false);
    const [fireDemoActive, setFireDemoActive] = useState(false);
    const [manualSpray, setManualSpray] = useState(false);
    const [trainSpeed, setTrainSpeed] = useState(55);
    const [trainGateManual, setTrainGateManual] = useState("auto"); // "auto" | "open" | "closed"
    const [gameMode, setGameMode] = useState("sandbox"); // "sandbox" | "playing" | "won" | "lost"
    const [gameDifficulty, setGameDifficulty] = useState("pro"); // "rookie" | "pro" | "overdrive"
    const [gameScore, setGameScore] = useState(0);
    const [gameCombo, setGameCombo] = useState(1);
    const [boostEnergy, setBoostEnergy] = useState(100);
    const [boostActive, setBoostActive] = useState(false);
    const [gameLives, setGameLives] = useState(3);
    const [gameTime, setGameTime] = useState(55);
    const [gameProgress, setGameProgress] = useState(0);
    const [gameBest, setGameBest] = useState(() => {
        try { return Number(localStorage.getItem("twinlab_arena_hi_v1") || 0); } catch { return 0; }
    });
    const [gameBanner, setGameBanner] = useState("");
    const resetTriggerRef = useRef(false);
    const keysRef = useRef({ w: false, s: false, a: false, d: false, q: false, e: false, space: false, shift: false });

    const { rigType, driveMotors, steerServo, armServos, droneMotors, leds, servos, sonars, hasIrLine, hasFireSensor } = useMemo(() => {
        const list = (components || []).filter(Boolean);
        const dMotors = list.filter(c => c.type === "motor-dc" || c.type === "motor-geared" || c.type === "motor-bo");
        const allServos = list.filter(c => c.type === "servo-sg90");
        const bldcs = list.filter(c => c.type === "motor-bldc" || c.type === "esc-30a");
        const allLeds = list.filter(c => c.type === "led");
        const allSonars = list.filter(c => c.type === "sensor-ultrasonic");
        const irLines = list.filter(c => c.type === "sensor-ir-line");
        const fireSens = list.filter(c => c.type === "sensor-flame" || c.type === "sensor-mq2");

        let detected = "bench";
        if (bldcs.length >= 2) detected = "drone";
        else if (allServos.length >= 3 && dMotors.length === 0) detected = "arm";
        else if (dMotors.length >= 2 || (dMotors.length >= 1 && allServos.length >= 1)) detected = "rover";

        const finalRig = rigOverride !== "auto" ? rigOverride : detected;

        const findByRole = (arr, regex, fallbackIdx) =>
            arr.find(c => regex.test(`${c.name || ""} ${c.designator || ""}`)) || arr[fallbackIdx];

        return {
            rigType: finalRig,
            driveMotors: dMotors,
            steerServo: findByRole(allServos, /steer|front/i, 0),
            armServos: [
                findByRole(allServos, /base|yaw/i, 0),
                findByRole(allServos, /shoulder|lift/i, 1),
                findByRole(allServos, /elbow|reach/i, 2),
                findByRole(allServos, /grip|claw/i, 3)
            ],
            droneMotors: bldcs.filter(c => c.type === "motor-bldc").length > 0
                ? bldcs.filter(c => c.type === "motor-bldc")
                : bldcs,
            leds: allLeds,
            servos: allServos,
            sonars: allSonars,
            hasIrLine: irLines.length > 0,
            hasFireSensor: fireSens.length > 0
        };
    }, [components, rigOverride]);

    // Auto-enable 3D Line Track or Fire Demo when matching sensors are in the circuit
    useEffect(() => {
        if (hasIrLine) setLineTrackMode(true);
    }, [hasIrLine]);

    useEffect(() => {
        if (hasFireSensor) setFireDemoActive(true);
    }, [hasFireSensor]);

    const extCtrlRef = useRef({ lineTrack: false, autoFollow: false, fireActive: false, spray: false, trainSpeed: 55, trainGate: "auto" });
    extCtrlRef.current = { lineTrack: lineTrackMode, autoFollow: autoLineFollow, fireActive: fireDemoActive, spray: manualSpray, trainSpeed, trainGate: trainGateManual };

    const gameGoal = rigType === "train" || rigType === "arm" ? 3 : 5;
    const gameStateRef = useRef({ mode: "sandbox", progress: 0, score: 0, lives: 3, goal: 5, combo: 1, diff: "pro", boost: 100, boostOn: false, lastHitMs: 0, lastLapMs: 0, lastDropMs: 0, lastScoreMs: 0 });
    gameStateRef.current.mode = gameMode;
    gameStateRef.current.progress = gameProgress;
    gameStateRef.current.score = gameScore;
    gameStateRef.current.lives = gameLives;
    gameStateRef.current.goal = gameGoal;
    gameStateRef.current.combo = gameCombo;
    gameStateRef.current.diff = gameDifficulty;
    gameStateRef.current.boostOn = boostActive;

    const startGameMission = () => {
        resetTriggerRef.current = true;
        const baseTime = gameDifficulty === "rookie" ? 75 : gameDifficulty === "overdrive" ? 40 : 55;
        setGameScore(0);
        setGameCombo(1);
        setBoostEnergy(100);
        setGameLives(gameDifficulty === "overdrive" ? 2 : 3);
        setGameProgress(0);
        setGameTime(rigType === "train" ? baseTime + 15 : baseTime);
        setGameMode("playing");
        setGameBanner(
            rigType === "drone" ? "Fly through all 5 sky gates! Hold SHIFT for Nitro Boost" :
            rigType === "train" ? "Close the crossing gate before each train pass!" :
            rigType === "arm" ? "Pick & place the cargo cube onto the green pad 3x!" :
            "Follow the holo-arrow to 5 beacons! Hold SHIFT for Nitro Boost"
        );
        if (rigType === "drone" && !droneArmed) {
            setDroneArmed(true);
            setDroneThrottle(50);
        }
    };

    useEffect(() => {
        if (gameMode !== "playing") return;
        const iv = setInterval(() => {
            setGameTime(t => {
                if (t <= 1) {
                    setGameMode("lost");
                    return 0;
                }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(iv);
    }, [gameMode]);

    useEffect(() => {
        if (gameScore > gameBest) {
            setGameBest(gameScore);
            try { localStorage.setItem("twinlab_arena_hi_v1", String(gameScore)); } catch {}
        }
    }, [gameScore, gameBest]);

    // Keyboard controls
    useEffect(() => {
        const onDown = (e) => {
            if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return;
            const k = e.key.toLowerCase();
            if (k === "w" || k === "arrowup") keysRef.current.w = true;
            if (k === "s" || k === "arrowdown") keysRef.current.s = true;
            if (k === "a" || k === "arrowleft") keysRef.current.a = true;
            if (k === "d" || k === "arrowright") keysRef.current.d = true;
            if (k === "q") keysRef.current.q = true;
            if (k === "e") keysRef.current.e = true;
            if (e.code === "Space") { e.preventDefault(); keysRef.current.space = true; }
            if (e.key === "Shift") keysRef.current.shift = true;
            if (k === "r") resetTriggerRef.current = true;
        };
        const onUp = (e) => {
            const k = e.key.toLowerCase();
            if (k === "w" || k === "arrowup") keysRef.current.w = false;
            if (k === "s" || k === "arrowdown") keysRef.current.s = false;
            if (k === "a" || k === "arrowleft") keysRef.current.a = false;
            if (k === "d" || k === "arrowright") keysRef.current.d = false;
            if (k === "q") keysRef.current.q = false;
            if (k === "e") keysRef.current.e = false;
            if (e.code === "Space") keysRef.current.space = false;
            if (e.key === "Shift") keysRef.current.shift = false;
        };
        window.addEventListener("keydown", onDown);
        window.addEventListener("keyup", onUp);
        return () => {
            window.removeEventListener("keydown", onDown);
            window.removeEventListener("keyup", onUp);
        };
    }, []);

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;

        const atmo = ATMOSPHERES[atmosphere] || ATMOSPHERES.sunset;
        const width = host.clientWidth || window.innerWidth;
        const height = host.clientHeight || window.innerHeight;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(atmo.skyHorizon);
        scene.fog = new THREE.FogExp2(atmo.fog, 0.016);

        const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 180);
        let camYaw = 0.55;
        let camPitch = 0.42;
        let camDist = 6.2;

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        host.innerHTML = "";
        host.appendChild(renderer.domElement);

        // Atmospheric Sky Dome (Vertex-color gradient from Horizon to Zenith)
        const skyGeo = new THREE.SphereGeometry(120, 24, 16);
        const posAttr = skyGeo.attributes.position;
        const colors = [];
        const cTop = new THREE.Color(atmo.skyTop);
        const cHor = new THREE.Color(atmo.skyHorizon);
        for (let i = 0; i < posAttr.count; i++) {
            const y = posAttr.getY(i);
            const t = Math.max(0, Math.min(1, (y + 10) / 95));
            const col = cHor.clone().lerp(cTop, Math.pow(t, 0.65));
            colors.push(col.r, col.g, col.b);
        }
        skyGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        const skyDome = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
        scene.add(skyDome);

        // Sun / Moon Disc
        const sunDisc = new THREE.Mesh(
            new THREE.SphereGeometry(3.2, 16, 16),
            new THREE.MeshBasicMaterial({ color: atmo.sunColor, fog: false })
        );
        sunDisc.position.set(-38, atmosphere === "sunset" ? 16 : 42, -55);
        scene.add(sunDisc);

        // Lighting
        scene.add(new THREE.HemisphereLight(atmo.hemiSky, atmo.hemiGround, 0.95));
        const sun = new THREE.DirectionalLight(atmo.sunColor, atmo.sunIntensity);
        sun.position.set(16, 24, 18);
        sun.castShadow = true;
        sun.shadow.mapSize.width = 1024;
        sun.shadow.mapSize.height = 1024;
        sun.shadow.camera.near = 1;
        sun.shadow.camera.far = 70;
        sun.shadow.camera.left = -22;
        sun.shadow.camera.right = 22;
        sun.shadow.camera.top = 22;
        sun.shadow.camera.bottom = -22;
        scene.add(sun);

        // Procedural Rolling Terrain (Organic hills for Drone; flat urban/factory ground for Rover/Arm)
        const terrainGeo = new THREE.PlaneGeometry(140, 140, 48, 48);
        terrainGeo.rotateX(-Math.PI / 2);
        if (rigType === "drone") {
            const tPos = terrainGeo.attributes.position;
            for (let i = 0; i < tPos.count; i++) {
                const vx = tPos.getX(i);
                const vz = tPos.getZ(i);
                const distFromCenter = Math.hypot(vx, vz);
                const hillFactor = Math.max(0, (distFromCenter - 12) / 28);
                const h = (Math.sin(vx * 0.14) * Math.cos(vz * 0.14) * 3.8 + Math.sin(vx * 0.06 + vz * 0.05) * 4.5) * Math.min(1.6, hillFactor);
                tPos.setY(i, Math.max(-0.3, h));
            }
            terrainGeo.computeVertexNormals();
        }
        const groundColor = rigType === "arm" ? 0x111827 : rigType === "rover" ? 0x171c26 : atmo.ground;
        const terrain = new THREE.Mesh(
            terrainGeo,
            new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.9, metalness: rigType === "arm" ? 0.2 : 0.05 })
        );
        terrain.receiveShadow = true;
        scene.add(terrain);

        // Unified Obstacle Registry (Buildings, Trees, Streetlamps, Wall, Roaming Cars)
        const staticObstacles = []; // { x, z, hw, hd, maxY }

        // Helipad Landing Zone (Drone only)
        if (rigType === "drone") {
            const padBase = new THREE.Mesh(
                new THREE.CylinderGeometry(1.8, 1.95, 0.06, 32),
                new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
            );
            padBase.position.y = 0.03;
            padBase.receiveShadow = true;
            scene.add(padBase);

            const padRing = new THREE.Mesh(
                new THREE.RingGeometry(1.35, 1.52, 32),
                new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
            );
            padRing.rotation.x = -Math.PI / 2;
            padRing.position.y = 0.065;
            scene.add(padRing);

            const hMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
            [[-0.45, 0, 0.18, 1.2], [0.45, 0, 0.18, 1.2], [0, 0, 0.9, 0.18]].forEach(([hx, hz, hw, hd]) => {
                const bar = new THREE.Mesh(new THREE.PlaneGeometry(hw, hd), hMat);
                bar.rotation.x = -Math.PI / 2;
                bar.position.set(hx, 0.066, hz);
                scene.add(bar);
            });

            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const b = new THREE.Mesh(
                    new THREE.SphereGeometry(0.08, 8, 8),
                    new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0x10b981 })
                );
                b.position.set(Math.cos(a) * 1.75, 0.09, Math.sin(a) * 1.75);
                scene.add(b);
            }

            // Pine Trees for Drone Countryside
            const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
            const leafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
            [[-9, -7], [-12, 4], [10, -9], [13, 6], [-7, 11], [8, 12], [-16, -12], [16, -14], [18, 2], [-18, 8]].forEach(([tx, tz]) => {
                const tree = new THREE.Group();
                const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 8), trunkMat);
                trunk.position.y = 0.6;
                trunk.castShadow = true;
                const crown = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.8, 8), leafMat);
                crown.position.y = 2.4;
                crown.castShadow = true;
                tree.add(trunk, crown);
                tree.position.set(tx, 0, tz);
                scene.add(tree);
                staticObstacles.push({ x: tx, z: tz, hw: 0.75, hd: 0.75, maxY: 3.8 });
            });
        }

        // Roaming City Traffic (for Rover) & Factory Interactive Cargo Cube (for Arm)
        const roamingCars = [];
        let targetCube = null;
        let isCubeGrabbed = false;
        const clawMarker = new THREE.Object3D();
        const clawWorldPos = new THREE.Vector3();

        // FPV Racing Gates (Drone), City Skyscrapers + Traffic (Rover), or Factory Workstation + Conveyor (Arm)
        if (rigType === "drone") {
            const gateMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0284c7, emissiveIntensity: 0.7 });
            [
                [0, 2.2, -7, 0],
                [5.5, 2.8, -13, -0.4],
                [-5.5, 2.5, -13, 0.4]
            ].forEach(([gx, gy, gz, ry]) => {
                const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.1, 10, 28), gateMat);
                hoop.position.set(gx, gy, gz);
                hoop.rotation.y = ry;
                scene.add(hoop);
            });
        } else if (rigType === "rover") {
            // Multi-lane City Boulevard + Cross Street + Sidewalks
            const roadMain = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 56), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
            roadMain.rotation.x = -Math.PI / 2;
            roadMain.position.set(0, 0.015, -4);
            roadMain.receiveShadow = true;
            const roadCross = new THREE.Mesh(new THREE.PlaneGeometry(56, 6.4), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
            roadCross.rotation.x = -Math.PI / 2;
            roadCross.position.set(0, 0.014, -8);
            roadCross.receiveShadow = true;
            scene.add(roadMain, roadCross);

            const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
            for (let z = -28; z <= 20; z += 2.6) {
                const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.2), dashMat);
                dash.rotation.x = -Math.PI / 2;
                dash.position.set(0, 0.02, z);
                scene.add(dash);
            }

            // City Skyscrapers & Streetlamps
            const bldgColors = [0x1e293b, 0x334155, 0x0f172a, 0x1e3a5f];
            const winMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
            const bldgSpecs = [
                [-7.5, -18, 4.2, 9.5, 4.2], [-7.8, -1.5, 4.0, 6.5, 4.5], [-7.5, 8.5, 4.4, 11.0, 4.2],
                [7.5, -18, 4.4, 12.0, 4.2], [7.8, -1.5, 4.2, 7.5, 4.2], [7.5, 8.5, 4.0, 8.8, 4.4],
                [-14.5, -18, 4.5, 14.0, 4.5], [14.5, -18, 4.5, 10.5, 4.5], [-14.5, 8.5, 4.5, 8.0, 4.5], [14.5, 8.5, 4.5, 13.0, 4.5]
            ];
            bldgSpecs.forEach(([bx, bz, bw, bh, bd], idx) => {
                const bldg = new THREE.Mesh(
                    new THREE.BoxGeometry(bw, bh, bd),
                    new THREE.MeshStandardMaterial({ color: bldgColors[idx % bldgColors.length], roughness: 0.7 })
                );
                bldg.position.set(bx, bh / 2, bz);
                bldg.castShadow = true;
                bldg.receiveShadow = true;
                scene.add(bldg);
                staticObstacles.push({ x: bx, z: bz, hw: bw / 2 + 0.55, hd: bd / 2 + 0.55, maxY: bh });
                // Lit window strips
                for (let wy = 1.6; wy < bh - 1; wy += 1.8) {
                    const win = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.65, 0.45), winMat);
                    win.position.set(bx < 0 ? bx + bw / 2 + 0.02 : bx - bw / 2 - 0.02, wy, bz);
                    win.rotation.y = bx < 0 ? Math.PI / 2 : -Math.PI / 2;
                    scene.add(win);
                }
            });

            // Streetlamps along sidewalks
            const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 });
            const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
            [-4.1, 4.1].forEach(lx => {
                [-14, -2, 8].forEach(lz => {
                    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8), poleMat);
                    pole.position.set(lx, 1.6, lz);
                    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bulbMat);
                    lamp.position.set(lx, 3.25, lz);
                    scene.add(pole, lamp);
                    staticObstacles.push({ x: lx, z: lz, hw: 0.45, hd: 0.45, maxY: 3.3 });
                });
            });

            // 3 Roaming City Vehicles
            [
                { color: 0x38bdf8, laneX: -2.1, z: -12, dir: 1, spd: 0.065, axis: "z" },
                { color: 0xf59e0b, laneX: 2.1, z: 10, dir: -1, spd: 0.055, axis: "z" },
                { color: 0x10b981, laneZ: -8.0, x: -16, dir: 1, spd: 0.07, axis: "x" }
            ].forEach((cfg) => {
                const car = new THREE.Group();
                const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 1.7), new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.35 }));
                cBody.position.y = 0.28;
                cBody.castShadow = true;
                const cRoof = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.28, 0.9), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
                cRoof.position.set(0, 0.56, -0.05);
                car.add(cBody, cRoof);
                if (cfg.axis === "x") {
                    car.rotation.y = -Math.PI / 2;
                    car.position.set(cfg.x, 0, cfg.laneZ);
                } else {
                    car.rotation.y = cfg.dir > 0 ? Math.PI : 0;
                    car.position.set(cfg.laneX, 0, cfg.z);
                }
                scene.add(car);
                roamingCars.push({ mesh: car, ...cfg });
            });
        } else if (rigType === "arm") {
            // Industrial Factory Bay: Steel Columns, Overhead Gantry, Conveyor & Pick/Place Stations
            const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
            const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 7, 0.4), wallMat);
            backWall.position.set(0, 3.5, -8);
            scene.add(backWall);

            // Steel Factory Pillars & Overhead Gantry Beam
            const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
            [[-6, -5], [6, -5], [-6, 4], [6, 4]].forEach(([px, pz]) => {
                const col = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.5, 0.4), steelMat);
                col.position.set(px, 3.25, pz);
                col.castShadow = true;
                scene.add(col);
            });
            const beam = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.35, 0.35), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5 }));
            beam.position.set(0, 6.2, -5);
            scene.add(beam);

            // Workstation Bench + Conveyor Belt
            const bench = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 3.6), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
            bench.position.set(0, 0.07, 0.3);
            bench.receiveShadow = true;
            scene.add(bench);

            const pickPad = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.38, 24), new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }));
            pickPad.rotation.x = -Math.PI / 2;
            pickPad.position.set(-1.05, 0.145, 1.05);
            const placePad = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.38, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
            placePad.rotation.x = -Math.PI / 2;
            placePad.position.set(1.05, 0.145, 1.05);
            scene.add(pickPad, placePad);

            // Liftable Target Cargo Cube
            targetCube = new THREE.Mesh(
                new THREE.BoxGeometry(0.32, 0.32, 0.32),
                new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.2 })
            );
            targetCube.position.set(-1.05, 0.3, 1.05);
            targetCube.castShadow = true;
            scene.add(targetCube);
        }

        // Soft High-Altitude Clouds
        const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: atmosphere === "night" ? 0.12 : 0.45, fog: false });
        [[-18, 18, -28], [16, 21, -34], [0, 22, -42], [-28, 17, 12], [24, 19, 14]].forEach(([cx, cy, cz]) => {
            const c = new THREE.Group();
            [0, 1.5, -1.4].forEach((ox, idx) => {
                const puff = new THREE.Mesh(new THREE.SphereGeometry(idx === 0 ? 2.2 : 1.6, 10, 10), cloudMat);
                puff.position.set(ox, idx === 0 ? 0.3 : 0, 0);
                puff.scale.y = 0.55;
                c.add(puff);
            });
            c.position.set(cx, cy, cz);
            scene.add(c);
        });

        // Movable Wall Obstacle
        const mainWall = new THREE.Mesh(
            new THREE.BoxGeometry(1.8, 0.9, 0.55),
            new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
        );
        mainWall.position.set(0, 0.45, -obstacleDist);
        mainWall.castShadow = true;
        if (rigType === "rover" || sonars.length > 0) scene.add(mainWall);

        const robot = new THREE.Group();
        scene.add(robot);

        // --- ROVER RIG ---
        const tailMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.15 });
        const sonarConeMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.16, side: THREE.DoubleSide });
        const wheelGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.14, 20);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
        const mkWheel = (x, z) => {
            const pivot = new THREE.Group();
            pivot.position.set(x, 0.21, z);
            const m = new THREE.Mesh(wheelGeo, wheelMat);
            m.castShadow = true;
            pivot.add(m);
            return { pivot, mesh: m };
        };
        const wFL = mkWheel(-0.56, -0.52);
        const wFR = mkWheel(0.56, -0.52);
        const wRL = mkWheel(-0.56, 0.52);
        const wRR = mkWheel(0.56, 0.52);

        // --- ARM RIG ---
        const armBase = new THREE.Group();
        const armShoulder = new THREE.Group();
        const armElbow = new THREE.Group();
        const clawL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.08), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
        const clawR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.08), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));

        // --- DETAILED QUADCOPTER DRONE RIG ---
        const droneGroup = new THREE.Group();
        const rotors = [];
        const rotorBlurs = [];

        // --- TRAIN & RAILWAY CROSSING RIG ---
        const trainGroup = new THREE.Group();
        const trainEngine = new THREE.Group();
        const trainCar = new THREE.Group();
        const crossingArmPivot = new THREE.Group();
        const crossingLightRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 });
        const crossingLightGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.8 });

        // --- LINE FOLLOWING TRACK (WHITE MAT + BLACK OVAL TRACK) ---
        const lineTrackGroup = new THREE.Group();
        if (rigType === "rover") {
            const matMesh = new THREE.Mesh(
                new THREE.PlaneGeometry(16, 16),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
            );
            matMesh.rotation.x = -Math.PI / 2;
            matMesh.position.y = 0.012;
            matMesh.receiveShadow = true;
            lineTrackGroup.add(matMesh);

            const trackPts = [];
            for (let i = 0; i <= 72; i++) {
                const t = (i / 72) * Math.PI * 2;
                const tx = Math.sin(t) * 5.2;
                const tz = Math.cos(t) * 4.4 + Math.sin(t * 2) * 0.7;
                trackPts.push(new THREE.Vector3(tx, 0.02, tz));
            }
            const trackCurve = new THREE.CatmullRomCurve3(trackPts, true);
            const trackMesh = new THREE.Mesh(
                new THREE.TubeGeometry(trackCurve, 120, 0.14, 8, true),
                new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 })
            );
            trackMesh.scale.y = 0.15;
            lineTrackGroup.add(trackMesh);
            lineTrackGroup.visible = lineTrackMode;
            scene.add(lineTrackGroup);
        }

        // --- 3D FIRE HAZARD & WATER SPRAY EXTINGUISHER ---
        const fireGroup = new THREE.Group();
        fireGroup.position.set(0, 0, -2.6);
        const fireBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.52, 0.12, 16),
            new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.8 })
        );
        fireBase.position.y = 0.06;
        fireGroup.add(fireBase);
        const flameCones = [
            new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 10), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 })),
            new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 10), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 })),
            new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 10), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8 }))
        ];
        flameCones[0].position.set(0, 0.52, 0);
        flameCones[1].position.set(0.05, 0.42, 0.04);
        flameCones[2].position.set(-0.06, 0.44, -0.03);
        flameCones.forEach(c => fireGroup.add(c));
        const fireLight = new THREE.PointLight(0xf97316, 2.2, 8);
        fireLight.position.set(0, 0.8, 0);
        fireGroup.add(fireLight);

        // Extinguisher Nozzle + Water Spray Droplets
        const nozzle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.09, 0.36, 12),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5 })
        );
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.set(0, 0.45, 1.45);
        fireGroup.add(nozzle);

        const sprayDrops = [];
        const sprayGeo = new THREE.SphereGeometry(0.045, 6, 6);
        const sprayMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 });
        for (let i = 0; i < 24; i++) {
            const drop = new THREE.Mesh(sprayGeo, sprayMat);
            drop.visible = false;
            fireGroup.add(drop);
            sprayDrops.push({ mesh: drop, phase: i / 24 });
        }
        fireGroup.visible = fireDemoActive;
        scene.add(fireGroup);

        // --- 3D GAME MISSION CHECKPOINT / TARGET BEACON ---
        const missionWaypoints = rigType === "drone"
            ? [[0, 2.2, -7], [5.5, 2.8, -13], [-5.5, 2.5, -13], [-7, 2.4, -3], [7, 2.6, -4]]
            : rigType === "arm"
                ? [[1.05, 0.25, 1.05], [1.05, 0.25, 1.05], [1.05, 0.25, 1.05]]
                : [[0, 0.65, -4.5], [4.5, 0.65, -8], [-4.5, 0.65, -8], [0, 0.65, -13], [3.5, 0.65, 1.5]];
        const missionGroup = new THREE.Group();
        const missionRing = new THREE.Mesh(
            new THREE.TorusGeometry(rigType === "drone" ? 1.55 : 0.72, 0.08, 12, 32),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.2 })
        );
        if (rigType !== "drone") missionRing.rotation.x = Math.PI / 2;
        const missionCore = new THREE.Mesh(
            new THREE.OctahedronGeometry(rigType === "drone" ? 0.32 : 0.26, 0),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.1 })
        );
        missionGroup.add(missionRing, missionCore);
        missionGroup.visible = false;
        scene.add(missionGroup);

        // Holographic Waypoint Guide Arrow above Robot
        const guideArrow = new THREE.Mesh(
            new THREE.ConeGeometry(0.16, 0.42, 4),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
        );
        guideArrow.rotation.x = Math.PI / 2;
        guideArrow.visible = false;
        scene.add(guideArrow);

        // 3D Shockwave + Spark Particle Burst Pool
        const shockRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide });
        const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.42, 24), shockRingMat);
        shockRing.rotation.x = -Math.PI / 2;
        shockRing.visible = false;
        scene.add(shockRing);

        const burstSparks = [];
        const sparkGeo = new THREE.SphereGeometry(0.06, 6, 6);
        for (let i = 0; i < 14; i++) {
            const spMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 });
            const sp = new THREE.Mesh(sparkGeo, spMat);
            sp.visible = false;
            scene.add(sp);
            const ang = (i / 14) * Math.PI * 2;
            burstSparks.push({ mesh: sp, mat: spMat, vx: Math.cos(ang) * 0.14, vy: 0.08 + (i % 3) * 0.04, vz: Math.sin(ang) * 0.14 });
        }
        let burstLife = 0;
        let shakeAmt = 0;
        const triggerBurst = (bx, by, bz, hex) => {
            burstLife = 1.0;
            shockRing.position.set(bx, Math.max(0.06, by), bz);
            shockRing.scale.set(1, 1, 1);
            shockRingMat.color.setHex(hex);
            shockRing.visible = true;
            burstSparks.forEach(s => {
                s.mesh.position.set(bx, by, bz);
                s.mat.color.setHex(hex);
                s.mesh.visible = true;
            });
        };

        // --- BENCH RIG ---
        const benchLedMeshes = [];
        const benchMotorMeshes = [];
        const benchServoMeshes = [];

        if (rigType === "rover") {
            const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.24, 1.65), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55 }));
            chassis.position.y = 0.28;
            chassis.castShadow = true;
            const cab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.28, 0.62), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
            cab.position.set(0, 0.52, -0.32);
            cab.castShadow = true;
            const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.05), tailMat);
            const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.05), tailMat);
            tlL.position.set(-0.32, 0.3, 0.83);
            tlR.position.set(0.32, 0.3, 0.83);
            robot.add(chassis, cab, tlL, tlR, wFL.pivot, wFR.pivot, wRL.pivot, wRR.pivot);

            if (sonars.length > 0) {
                const sonarBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.1), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
                sonarBar.position.set(0, 0.38, -0.85);
                const sonarCone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.0, 20, 1, true), sonarConeMat);
                sonarCone.rotation.x = Math.PI / 2;
                sonarCone.position.set(0, 0.38, -1.9);
                robot.add(sonarBar, sonarCone);
            }
        } else if (rigType === "arm") {
            const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.28, 24), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
            ped.position.y = 0.14;
            armShoulder.position.y = 0.28;
            const link1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
            link1.position.y = 0.57;
            armElbow.position.y = 1.15;
            const link2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
            link2.position.y = 0.47;
            clawL.position.set(-0.08, 1.05, 0);
            clawR.position.set(0.08, 1.05, 0);
            clawMarker.position.set(0, 1.08, 0);
            armElbow.add(link2, clawL, clawR, clawMarker);
            armShoulder.add(link1, armElbow);
            armBase.add(ped, armShoulder);
            robot.add(armBase);
        } else if (rigType === "drone") {
            droneGroup.position.y = 0.22;
            // Carbon-fiber central stack + LiPo battery + FPV camera nose + landing skids
            const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.62), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 }));
            dBody.castShadow = true;
            const dTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.44), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
            dTop.position.y = 0.1;
            const fpvCam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 }));
            fpvCam.rotation.x = Math.PI / 2;
            fpvCam.position.set(0, 0.04, -0.32);

            const skidMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
            [-0.24, 0.24].forEach(sx => {
                const skid = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.72), skidMat);
                skid.position.set(sx, -0.14, 0);
                droneGroup.add(skid);
            });

            const armMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 });
            const dArm1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.09), armMat);
            dArm1.rotation.y = Math.PI / 4;
            const dArm2 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.09), armMat);
            dArm2.rotation.y = -Math.PI / 4;
            droneGroup.add(dBody, dTop, fpvCam, dArm1, dArm2);

            [
                [-0.55, 0.06, -0.55, 0x22c55e], [0.55, 0.06, -0.55, 0x22c55e],
                [-0.55, 0.06, 0.55, 0xef4444], [0.55, 0.06, 0.55, 0xef4444]
            ].forEach(([rx, ry, rz, ledHex], idx) => {
                const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.7 }));
                bell.position.set(rx, ry, rz);
                const navLed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: ledHex }));
                navLed.position.set(rx, ry - 0.05, rz);
                const prop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.015, 0.065), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
                prop.position.set(rx, ry + 0.05, rz);
                prop.castShadow = true;
                const blurMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide });
                const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(0.27, 20), blurMat);
                blurDisc.rotation.x = -Math.PI / 2;
                blurDisc.position.set(rx, ry + 0.052, rz);
                droneGroup.add(bell, navLed, prop, blurDisc);
                rotors.push({ mesh: prop, compId: droneMotors[idx]?.id });
                rotorBlurs.push(blurMat);
            });
            robot.add(droneGroup);
        } else if (rigType === "bench") {
            const table = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 2.8), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }));
            table.position.y = 0.08;
            table.receiveShadow = true;
            robot.add(table);

            // Render ALL placed 3D MCU Boards (Arduino / ESP32 / Pico / STM32 / Teensy / LPC / Tiva / MSP / PIC / nRF / ATtiny)
            const mcuBoards = (components || []).filter(c => /^(arduino|esp|rpi|stm32|teensy|lpc|tiva|msp|pic|nrf|attiny)/i.test(c?.type || ""));
            mcuBoards.forEach((mcuBoard, idx) => {
                const isEsp = /^esp/i.test(mcuBoard.type || "");
                const isPico = /^rpi/i.test(mcuBoard.type || "");
                const isStm = /^stm32/i.test(mcuBoard.type || "");
                const pcbColor = isEsp ? 0x1e293b : isPico ? 0x15803d : isStm ? 0x1d4ed8 : 0x008184;
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                const bx = -1.85 + col * 1.15;
                const bz = -0.85 + row * 0.88;
                const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.72), new THREE.MeshStandardMaterial({ color: pcbColor, roughness: 0.45 }));
                pcb.position.set(bx, 0.19, bz);
                const usb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.24), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8 }));
                usb.position.set(bx - 0.4, 0.24, bz);
                const chip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.2), new THREE.MeshStandardMaterial({ color: 0x09090b }));
                chip.position.set(bx + 0.06, 0.24, bz);
                robot.add(pcb, usb, chip);
            });

            // Fallback 3D modules for all other placed components (sensors, displays, ICs, passives, batteries, instruments)
            const handledIds = new Set([
                ...mcuBoards.map(b => b.id),
                ...leds.map(l => l.id),
                ...driveMotors.map(m => m.id),
                ...servos.map(s => s.id)
            ]);
            const otherComps = (components || []).filter(c => c && !handledIds.has(c.id) && !c.type?.startsWith("breadboard"));
            otherComps.slice(0, 24).forEach((comp, idx) => {
                const col = idx % 4;
                const row = Math.floor(idx / 4);
                const ox = 0.75 + col * 0.52;
                const oz = -0.95 + row * 0.46;
                const t = (comp.type || "").toLowerCase();
                const boxColor = t.includes("battery") || t.includes("supply") ? 0xf59e0b
                    : t.includes("oled") || t.includes("lcd") || t.includes("matrix") || t.includes("seg") ? 0x0284c7
                    : t.includes("sensor") || t.includes("pir") || t.includes("ultrasonic") ? 0x10b981
                    : t.includes("ic-") ? 0x18181b
                    : 0x64748b;
                const mod = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.28), new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.4 }));
                mod.position.set(ox, 0.23, oz);
                robot.add(mod);
            });

            let slotX = -0.7;
            leds.forEach((led) => {
                const col = new THREE.Color(led.color || "#ef4444");
                const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.05, roughness: 0.25 });
                const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), mat);
                bulb.position.set(slotX, 0.34, 0.3);
                robot.add(bulb);
                benchLedMeshes.push({ id: led.id, mat });
                slotX += 0.6;
            });

            driveMotors.forEach((m) => {
                const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.45), new THREE.MeshStandardMaterial({ color: 0xeab308 }));
                body.position.set(slotX, 0.34, -0.2);
                const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.1), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
                blade.position.set(slotX, 0.34, 0.12);
                robot.add(body, blade);
                benchMotorMeshes.push({ id: m.id, blade });
                slotX += 0.85;
            });

            servos.forEach((sv) => {
                const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.25), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
                body.position.set(slotX, 0.36, -0.2);
                const horn = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.08), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
                horn.position.set(slotX, 0.6, -0.2);
                robot.add(body, horn);
                benchServoMeshes.push({ id: sv.id, horn });
                slotX += 0.75;
            });
        } else if (rigType === "train") {
            // Oval Railway Track (rx = 7.2, rz = 4.8)
            const rx = 7.2, rz = 4.8;
            const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
            const sleeperGeo = new THREE.BoxGeometry(1.1, 0.06, 0.16);
            for (let i = 0; i < 48; i++) {
                const ang = (i / 48) * Math.PI * 2;
                const sx = Math.cos(ang) * rx;
                const sz = Math.sin(ang) * rz;
                const sl = new THREE.Mesh(sleeperGeo, sleeperMat);
                sl.position.set(sx, 0.03, sz);
                sl.rotation.y = -Math.atan2(Math.cos(ang) * rz, -Math.sin(ang) * rx) + Math.PI / 2;
                scene.add(sl);
            }
            const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
            [0.34, -0.34].forEach(offset => {
                const pts = [];
                for (let i = 0; i <= 72; i++) {
                    const ang = (i / 72) * Math.PI * 2;
                    pts.push(new THREE.Vector3(Math.cos(ang) * (rx + offset), 0.08, Math.sin(ang) * (rz + offset)));
                }
                const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.035, 6, true), railMat);
                scene.add(rail);
            });

            // Road Crossing Strip at x = rx, z = 0
            const road = new THREE.Mesh(
                new THREE.BoxGeometry(4.2, 0.02, 1.8),
                new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
            );
            road.position.set(rx, 0.01, 0);
            scene.add(road);

            // Crossing Gate Post & Servo Boom Barrier
            const gatePost = new THREE.Mesh(
                new THREE.CylinderGeometry(0.08, 0.1, 1.2, 12),
                new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 })
            );
            gatePost.position.set(rx + 1.15, 0.6, 1.05);
            scene.add(gatePost);

            crossingArmPivot.position.set(rx + 1.15, 0.95, 1.05);
            const armBar = new THREE.Mesh(
                new THREE.BoxGeometry(2.3, 0.07, 0.06),
                new THREE.MeshStandardMaterial({ color: 0xef4444 })
            );
            armBar.position.x = -1.15;
            crossingArmPivot.add(armBar);
            scene.add(crossingArmPivot);

            // Crossing Signal Lights
            const sigRed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), crossingLightRedMat);
            sigRed.position.set(rx + 1.15, 1.32, 1.05);
            const sigGreen = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), crossingLightGreenMat);
            sigGreen.position.set(rx + 1.15, 1.56, 1.05);
            scene.add(sigRed, sigGreen);

            // Locomotive
            const locoBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 2.0), new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.3 }));
            locoBody.position.y = 0.45;
            const locoCab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.45, 0.7), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
            locoCab.position.set(0, 0.92, 0.55);
            const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.35, 12), new THREE.MeshStandardMaterial({ color: 0x18181b }));
            chimney.position.set(0, 0.9, -0.65);
            const headLight = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
            headLight.position.set(0, 0.55, -1.02);
            trainEngine.add(locoBody, locoCab, chimney, headLight);

            // Passenger Carriage
            const carBody = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 1.9), new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.35 }));
            carBody.position.y = 0.46;
            const carRoof = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 1.94), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
            carRoof.position.y = 0.83;
            trainCar.add(carBody, carRoof);

            trainGroup.add(trainEngine, trainCar);
            scene.add(trainGroup);
        }

        // Orbit Camera Listeners
        let orbitDrag = null;
        const onPointerDown = (e) => { orbitDrag = { sx: e.clientX, sy: e.clientY, y0: camYaw, p0: camPitch }; };
        const onPointerMove = (e) => {
            if (!orbitDrag) return;
            camYaw = orbitDrag.y0 - (e.clientX - orbitDrag.sx) * 0.006;
            camPitch = Math.max(0.08, Math.min(1.35, orbitDrag.p0 + (e.clientY - orbitDrag.sy) * 0.005));
        };
        const onPointerUp = () => { orbitDrag = null; };
        const onWheel = (e) => {
            e.preventDefault();
            camDist = Math.max(2.4, Math.min(22, camDist + (e.deltaY > 0 ? 0.6 : -0.6)));
        };

        const dom = renderer.domElement;
        dom.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        dom.addEventListener("wheel", onWheel, { passive: false });

        let posX = 0, posZ = rigType === "drone" ? 0 : 2.0, heading = 0;
        let altY = 0.22;
        let linePhase = 0;
        let trainPhase = 0;
        let fireHealth = 1.0;
        let lastFeedback = 0;
        let lastBumpMs = 0;
        let lastBeepMs = 0;
        let lastRevBeepMs = 0;
        let prevDroneArmed = false;
        let prevArmSig = "";
        let rafId = null;

        // Multi-Layer Web Audio Engine (Truck Idle/Drive/Reverse + Drone Armed/Thrust/Descend)
        let audioCtx = null;
        let motorOsc = null;
        let motorSubOsc = null;
        let motorFilter = null;
        let motorGain = null;
        const ensureAudio = () => {
            if (!soundEnabledRef.current) return null;
            if (!audioCtx && typeof window !== "undefined") {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (Ctx) {
                    try {
                        audioCtx = new Ctx();
                        motorOsc = audioCtx.createOscillator();
                        motorSubOsc = audioCtx.createOscillator();
                        motorFilter = audioCtx.createBiquadFilter();
                        motorGain = audioCtx.createGain();

                        motorOsc.type = rigType === "drone" ? "sawtooth" : "sawtooth";
                        motorSubOsc.type = "triangle";
                        motorOsc.frequency.value = rigType === "drone" ? 90 : 44;
                        motorSubOsc.frequency.value = rigType === "drone" ? 180 : 88;
                        motorFilter.type = "lowpass";
                        motorFilter.frequency.value = rigType === "drone" ? 480 : 200;
                        motorGain.gain.value = 0;

                        motorOsc.connect(motorFilter);
                        motorSubOsc.connect(motorFilter);
                        motorFilter.connect(motorGain);
                        motorGain.connect(audioCtx.destination);
                        motorOsc.start();
                        motorSubOsc.start();
                    } catch { audioCtx = null; }
                }
            }
            if (audioCtx && audioCtx.state === "suspended") {
                audioCtx.resume().catch(() => {});
            }
            return audioCtx;
        };
        const playFx = (freq, durSec, vol = 0.06, wave = "sine") => {
            if (!soundEnabledRef.current) return;
            const ctx = ensureAudio();
            if (!ctx) return;
            try {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = wave;
                o.frequency.value = freq;
                g.gain.setValueAtTime(vol, ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durSec);
                o.connect(g);
                g.connect(ctx.destination);
                o.start();
                o.stop(ctx.currentTime + durSec);
            } catch {}
        };
        const setMotorSound = (freq, gainVal, cutoff = 320) => {
            if (!soundEnabledRef.current || gainVal <= 0.001) {
                if (motorGain && audioCtx) motorGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
                return;
            }
            const ctx = ensureAudio();
            if (!ctx || !motorOsc || !motorSubOsc || !motorFilter || !motorGain) return;
            motorOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
            motorSubOsc.frequency.setTargetAtTime(freq * 2, ctx.currentTime, 0.05);
            motorFilter.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.06);
            motorGain.gain.setTargetAtTime(gainVal, ctx.currentTime, 0.05);
        };

        const checkBlocked = (nx, nz, yHeight = 0.5) => {
            if ((rigType === "rover" || sonars.length > 0) && yHeight < 1.2) {
                if (Math.abs(nx - mainWall.position.x) < 1.35 && Math.abs(nz - mainWall.position.z) < 0.85) return true;
            }
            for (const o of staticObstacles) {
                if (yHeight <= o.maxY && Math.abs(nx - o.x) < o.hw && Math.abs(nz - o.z) < o.hd) return true;
            }
            for (const rc of roamingCars) {
                if (yHeight < 1.1 && Math.abs(nx - rc.mesh.position.x) < 1.1 && Math.abs(nz - rc.mesh.position.z) < 1.35) return true;
            }
            return false;
        };

        const animate = () => {
            rafId = requestAnimationFrame(animate);
            const { simulationResult: sr, isSimulating: simOn, components: liveComps } = simRef.current;

            if (resetTriggerRef.current) {
                posX = 0;
                posZ = rigType === "drone" ? 0 : 2.0;
                heading = 0;
                altY = 0.22;
                if (targetCube) {
                    isCubeGrabbed = false;
                    targetCube.position.set(-1.05, 0.3, 1.05);
                }
                resetTriggerRef.current = false;
            }

            // Animate Roaming City Vehicles
            roamingCars.forEach((rc) => {
                if (rc.axis === "x") {
                    rc.mesh.position.x += rc.dir * rc.spd;
                    if (rc.mesh.position.x > 22) rc.mesh.position.x = -22;
                } else {
                    rc.mesh.position.z += rc.dir * rc.spd;
                    if (rc.mesh.position.z > 20) rc.mesh.position.z = -24;
                    if (rc.mesh.position.z < -24) rc.mesh.position.z = 20;
                }
            });

            mainWall.position.z = -obstacleDist;

            let speedVal = 0;
            let steerDeg = 90;
            let modeStr = simOn ? "CIRCUIT LIVE" : "STANDBY";

            if (rigType === "rover") {
                const rCtrl = roverCtrlRef.current;
                if (simOn) {
                    const m0 = driveMotors[0] ? sr?.motorStates?.[driveMotors[0].id] : null;
                    const m1 = driveMotors[1] ? sr?.motorStates?.[driveMotors[1].id] : null;
                    const getVel = (m) => !m?.isSpinning ? 0 : (m.direction === "reverse" ? -1 : 1) * ((m.speedPct ?? 100) / 100);
                    const v0 = getVel(m0);
                    const v1 = m1 ? getVel(m1) : v0;
                    speedVal = ((v0 + v1) / 2) * 0.065;

                    if (steerServo && sr?.servoStates?.[steerServo.id]?.angle != null) steerDeg = sr.servoStates[steerServo.id].angle;
                    else if (m1) steerDeg = 90 + (v0 - v1) * 28;
                }

                // Topbar Truck Controller override when active
                if (speedVal === 0 && rCtrl.dir !== 0) {
                    speedVal = rCtrl.dir * (rCtrl.throttle / 100) * 0.065;
                    modeStr = rCtrl.dir > 0 ? "HUD DRIVE" : "HUD REV";
                }
                if (!simOn || Math.abs(rCtrl.steer - 90) > 1) {
                    if (rCtrl.steer !== 90) steerDeg = rCtrl.steer;
                }

                const ks = keysRef.current;
                if (ks.w) { speedVal = 0.065; modeStr = "WASD DRIVE"; }
                else if (ks.s) { speedVal = -0.05; modeStr = "WASD REV"; }
                if (ks.a) steerDeg = 55;
                else if (ks.d) steerDeg = 125;

                // Line-Following Track Visibility & Auto-Follow
                const ec = extCtrlRef.current;
                lineTrackGroup.visible = ec.lineTrack;
                if (ec.lineTrack && ec.autoFollow) {
                    linePhase = (linePhase + 0.0055) % (Math.PI * 2);
                    const lx = Math.sin(linePhase) * 5.2;
                    const lz = Math.cos(linePhase) * 4.4 + Math.sin(linePhase * 2) * 0.7;
                    const nx = Math.sin(linePhase + 0.02) * 5.2;
                    const nz = Math.cos(linePhase + 0.02) * 4.4 + Math.sin((linePhase + 0.02) * 2) * 0.7;
                    posX = lx;
                    posZ = lz;
                    heading = Math.atan2(-(nx - lx), -(nz - lz));
                    speedVal = 0.055;
                    modeStr = "LINE FOLLOW";
                }

                const steerRad = ((steerDeg - 90) * Math.PI) / 180;
                wFL.pivot.rotation.y = -steerRad;
                wFR.pivot.rotation.y = -steerRad;
                tailMat.emissiveIntensity = (simOn || rCtrl.dir !== 0) && speedVal === 0 ? 0.85 : speedVal < 0 ? 0.55 : 0.15;

                if (Math.abs(speedVal) > 0.001) {
                    const nextHeading = heading - speedVal * Math.sin(steerRad) * 0.95;
                    const nextX = Math.max(-24, Math.min(24, posX - Math.sin(nextHeading) * speedVal));
                    const nextZ = Math.max(-26, Math.min(20, posZ - Math.cos(nextHeading) * speedVal));
                    if (!checkBlocked(nextX, nextZ, 0.4)) {
                        heading = nextHeading;
                        posX = nextX;
                        posZ = nextZ;
                        [wFL, wFR, wRL, wRR].forEach(w => { w.mesh.rotation.x -= speedVal * 4.2; });
                        const spdNorm = Math.min(1, Math.abs(speedVal) / 0.065);
                        setMotorSound(44 + spdNorm * 78, 0.03 + spdNorm * 0.03, 210 + spdNorm * 340);
                        // Classic Truck Reverse Beep-Beep Warning
                        if (speedVal < -0.001 && Date.now() - lastRevBeepMs > 520) {
                            lastRevBeepMs = Date.now();
                            playFx(920, 0.14, 0.055, "square");
                        }
                    } else {
                        modeStr = "COLLISION STOP";
                        setMotorSound(40, simOn ? 0.018 : 0, 160);
                        if (Date.now() - lastBumpMs > 450) {
                            lastBumpMs = Date.now();
                            playFx(85, 0.16, 0.1, "triangle");
                        }
                    }
                } else if (simOn) {
                    // Truck Engine Idle Purr when simulation is running
                    setMotorSound(42, 0.02, 165);
                } else {
                    setMotorSound(0, 0);
                }
                robot.position.set(posX, 0, posZ);
                robot.rotation.y = heading;
            } else if (rigType === "arm") {
                const aCtrl = armCtrlRef.current;
                const bAng = simOn && !aCtrl.active && armServos[0] ? (sr?.servoStates?.[armServos[0].id]?.angle ?? aCtrl.b) : aCtrl.b;
                const sAng = simOn && !aCtrl.active && armServos[1] ? (sr?.servoStates?.[armServos[1].id]?.angle ?? aCtrl.s) : aCtrl.s;
                const eAng = simOn && !aCtrl.active && armServos[2] ? (sr?.servoStates?.[armServos[2].id]?.angle ?? aCtrl.e) : aCtrl.e;
                const gAng = simOn && !aCtrl.active && armServos[3] ? (sr?.servoStates?.[armServos[3].id]?.angle ?? aCtrl.g) : aCtrl.g;
                if (aCtrl.active) modeStr = "HUD MANUAL";

                armBase.rotation.y = ((bAng - 90) * Math.PI) / 180;
                armShoulder.rotation.x = ((sAng - 90) * Math.PI) / 180;
                armElbow.rotation.x = ((eAng - 90) * Math.PI) / 180;
                const open = 0.06 + ((120 - gAng) / 90) * 0.14;
                clawL.position.x = -open;
                clawR.position.x = open;

                const armSig = `${Math.round(bAng)}_${Math.round(sAng)}_${Math.round(eAng)}_${Math.round(gAng)}`;
                if (armSig !== prevArmSig) {
                    if (prevArmSig && soundEnabledRef.current) {
                        soundManager.playServoMovement?.("arena-arm", sAng);
                    }
                    prevArmSig = armSig;
                }

                // Factory Object Lift & Drop Physics
                if (targetCube) {
                    clawMarker.getWorldPosition(clawWorldPos);
                    if (!isCubeGrabbed && gAng > 75 && clawWorldPos.distanceTo(targetCube.position) < 0.72) {
                        isCubeGrabbed = true;
                        playFx(520, 0.09, 0.08, "square");
                    }
                    if (isCubeGrabbed) {
                        if (gAng <= 65) {
                            isCubeGrabbed = false;
                            targetCube.position.y = 0.3;
                            playFx(240, 0.11, 0.08, "triangle");
                        } else {
                            targetCube.position.copy(clawWorldPos);
                            modeStr = "LIFTING CARGO";
                        }
                    }
                }
            } else if (rigType === "drone") {
                const liveBldcs = (liveComps || []).filter(c => c.type === "motor-bldc");
                const liveEscs = (liveComps || []).filter(c => c.type === "esc-30a");
                const { armed: uiArmed, throttle: uiThr, mode: fMode } = droneCtrlRef.current;

                let circuitSpinCount = 0;
                let circuitThrottleSum = 0;
                rotors.forEach((r, idx) => {
                    const comp = liveBldcs[idx] || (r.compId ? (liveComps || []).find(c => c.id === r.compId) : null);
                    const esc = liveEscs[idx];
                    const rpm = Number(comp?.rpm || 0);
                    const throttleUs = Number(esc?.throttleUs || 1000);
                    if (simOn && (rpm > 50 || throttleUs > 1020)) {
                        circuitSpinCount++;
                        circuitThrottleSum += rpm > 50 ? Math.min(1, rpm / 12000) : Math.min(1, (throttleUs - 1000) / 1000);
                    }
                });

                const ks = keysRef.current;
                const manualKeyActive = ks.space || ks.w || ks.s || ks.a || ks.d || ks.q || ks.e;
                const effectiveThrottle = circuitSpinCount > 0
                    ? circuitThrottleSum / circuitSpinCount
                    : uiArmed
                        ? Math.max(0.12, uiThr / 100)
                        : manualKeyActive ? 0.55 : 0;

                const isSpinning = effectiveThrottle > 0.05;
                if (isSpinning && !prevDroneArmed) {
                    playFx(660, 0.09, 0.05, "sine");
                    setTimeout(() => playFx(880, 0.12, 0.05, "sine"), 90);
                } else if (!isSpinning && prevDroneArmed) {
                    playFx(520, 0.09, 0.04, "sine");
                    setTimeout(() => playFx(340, 0.14, 0.04, "sine"), 90);
                }
                prevDroneArmed = isSpinning;

                if (isSpinning) {
                    modeStr = circuitSpinCount > 0 ? `CIRCUIT ${fMode}` : uiArmed ? `ARMED ${fMode}` : "TEST FLIGHT";
                    rotors.forEach((r, idx) => {
                        r.mesh.rotation.y += (idx % 2 === 0 ? 1 : -1) * (0.28 + effectiveThrottle * 0.75);
                    });
                    rotorBlurs.forEach(bm => { bm.opacity = Math.min(0.28, effectiveThrottle * 0.3); });
                    const dirBoost = (ks.w || ks.a || ks.d || ks.space) ? 1.12 : (ks.s || ks.shift) ? 0.86 : 1.0;
                    setMotorSound((85 + effectiveThrottle * 175) * dirBoost, 0.022 + effectiveThrottle * 0.02, 420 + effectiveThrottle * 520);
                } else {
                    rotorBlurs.forEach(bm => { bm.opacity = 0; });
                    setMotorSound(0, 0);
                }

                // Altitude & Flight Dynamics
                const targetAlt = isSpinning
                    ? (fMode === "ALT_HOLD" ? Math.max(1.8, effectiveThrottle * 4.5) : 0.22 + effectiveThrottle * 4.8)
                    : 0.22;
                if (ks.space && isSpinning) altY = Math.min(12, altY + 0.07);
                else if (ks.shift) altY = Math.max(0.22, altY - 0.07);
                else altY += (targetAlt - altY) * 0.06;

                const hoverBob = altY > 0.35 ? Math.sin(Date.now() * 0.005) * 0.04 : 0;
                droneGroup.position.y = altY + hoverBob;

                if (altY > 0.35) {
                    const flySpd = fMode === "ACRO" ? 0.11 : 0.07;
                    if (ks.q) heading += 0.035;
                    else if (ks.e) heading -= 0.035;
                    else if (Math.abs(droneCtrlRef.current.yawDeg) > 0.5) {
                        const targetYaw = (droneCtrlRef.current.yawDeg * Math.PI) / 180;
                        heading += (targetYaw - heading) * 0.12;
                    }

                    let pitch = 0, roll = 0;
                    let nx = posX, nz = posZ;
                    if (ks.w) {
                        nx -= Math.sin(heading) * flySpd;
                        nz -= Math.cos(heading) * flySpd;
                        pitch = -0.18;
                        speedVal = flySpd * 1.5;
                    } else if (ks.s) {
                        nx += Math.sin(heading) * flySpd;
                        nz += Math.cos(heading) * flySpd;
                        pitch = 0.18;
                        speedVal = flySpd * 1.5;
                    }
                    if (ks.a) {
                        nx -= Math.cos(heading) * flySpd;
                        nz += Math.sin(heading) * flySpd;
                        roll = 0.18;
                        speedVal = flySpd * 1.5;
                    } else if (ks.d) {
                        nx += Math.cos(heading) * flySpd;
                        nz -= Math.sin(heading) * flySpd;
                        roll = -0.18;
                        speedVal = flySpd * 1.5;
                    }
                    nx = Math.max(-24, Math.min(24, nx));
                    nz = Math.max(-24, Math.min(24, nz));
                    if (!checkBlocked(nx, nz, altY)) {
                        posX = nx;
                        posZ = nz;
                    } else {
                        modeStr = "TREE/OBJ BLOCK";
                        if (Date.now() - lastBumpMs > 450) {
                            lastBumpMs = Date.now();
                            playFx(95, 0.14, 0.08, "triangle");
                        }
                    }
                    droneGroup.rotation.x += (pitch - droneGroup.rotation.x) * 0.15;
                    droneGroup.rotation.z += (roll - droneGroup.rotation.z) * 0.15;
                } else {
                    droneGroup.rotation.x *= 0.85;
                    droneGroup.rotation.z *= 0.85;
                }
                robot.position.set(posX, 0, posZ);
                robot.rotation.y = heading;
            } else if (rigType === "bench") {
                benchLedMeshes.forEach(({ id, mat }) => {
                    const st = sr?.ledStates?.[id];
                    mat.emissiveIntensity = simOn && st?.isOn ? Math.max(0.4, (st.brightness || 1) * 1.4) : 0.05;
                });
                benchMotorMeshes.forEach(({ id, blade }) => {
                    const st = sr?.motorStates?.[id];
                    if (simOn && st?.isSpinning) blade.rotation.z += (st.direction === "reverse" ? -0.28 : 0.28);
                });
                benchServoMeshes.forEach(({ id, horn }) => {
                    const st = sr?.servoStates?.[id];
                    horn.rotation.y = (((st?.angle ?? 90) - 90) * Math.PI) / 180;
                });
            } else if (rigType === "train") {
                const ec = extCtrlRef.current;
                const m0 = driveMotors[0] ? sr?.motorStates?.[driveMotors[0].id] : null;
                const mSpd = simOn && m0 ? (m0.isSpinning ? (m0.direction === "reverse" ? -1 : 1) * ((m0.speedPct ?? 100) / 100) : 0) : (ec.trainSpeed / 100);
                trainPhase = (trainPhase + mSpd * 0.014) % (Math.PI * 2);
                const rx = 7.2, rz = 4.8;
                const setOnTrack = (mesh, ph) => {
                    const x = Math.cos(ph) * rx;
                    const z = Math.sin(ph) * rz;
                    const tx = -Math.sin(ph) * rx;
                    const tz = Math.cos(ph) * rz;
                    mesh.position.set(x, 0.08, z);
                    mesh.rotation.y = Math.atan2(-tx, -tz);
                };
                setOnTrack(trainEngine, trainPhase);
                setOnTrack(trainCar, trainPhase - 0.32);

                const nearCrossing = Math.abs(Math.sin(trainPhase)) < 0.45 && Math.cos(trainPhase) > 0;
                let gateClosed = nearCrossing;
                if (ec.trainGate === "closed") gateClosed = true;
                else if (ec.trainGate === "open") gateClosed = false;
                else if (simOn && servos[0] && sr?.servoStates?.[servos[0].id]?.angle != null) {
                    gateClosed = sr.servoStates[servos[0].id].angle < 45;
                }
                const targetAngle = gateClosed ? 0 : Math.PI / 2.2;
                crossingArmPivot.rotation.z += (targetAngle - crossingArmPivot.rotation.z) * 0.12;
                const blink = Math.sin(Date.now() * 0.012) > 0;
                crossingLightRedMat.emissiveIntensity = gateClosed && blink ? 1.4 : 0.08;
                crossingLightGreenMat.emissiveIntensity = !gateClosed ? 1.0 : 0.05;
                speedVal = mSpd * 0.06;
                modeStr = gateClosed ? "CROSSING CLOSED" : "RAILWAY CLEAR";
            }

            // 3D Fire & Water-Spray Extinguisher Animation
            const ecFire = extCtrlRef.current;
            fireGroup.visible = ecFire.fireActive;
            if (ecFire.fireActive) {
                const circuitExtinguish = simOn && (
                    driveMotors.some(m => sr?.motorStates?.[m.id]?.isSpinning) ||
                    servos.some(sv => (sr?.servoStates?.[sv.id]?.angle ?? 90) > 105)
                );
                const isSpraying = ecFire.spray || circuitExtinguish;
                if (isSpraying) {
                    fireHealth = Math.max(0.08, fireHealth - 0.008);
                    modeStr = "EXTINGUISHING";
                } else {
                    fireHealth = Math.min(1.0, fireHealth + 0.004);
                }
                const tNow = Date.now() * 0.01;
                flameCones.forEach((c, idx) => {
                    const flicker = 0.85 + Math.sin(tNow + idx * 2.1) * 0.18;
                    c.scale.set(fireHealth * flicker, fireHealth * (0.9 + Math.cos(tNow * 1.3 + idx) * 0.2), fireHealth * flicker);
                });
                fireLight.intensity = fireHealth * (1.8 + Math.sin(tNow * 1.7) * 0.5);
                sprayDrops.forEach((d) => {
                    d.mesh.visible = isSpraying;
                    if (isSpraying) {
                        d.phase = (d.phase + 0.04) % 1;
                        d.mesh.position.set(
                            (Math.sin(d.phase * 19) * 0.12) * d.phase,
                            0.45 + Math.sin(d.phase * Math.PI) * 0.25,
                            1.28 - d.phase * 1.25
                        );
                    }
                });
            }

            // 3D Arena Arcade Mission Logic
            const gs = gameStateRef.current;
            const isBoosting = (keysRef.current.shift || gs.boostOn) && gs.boost > 2 && (rigType === "rover" || rigType === "drone");
            if (isBoosting) {
                gs.boost = Math.max(0, gs.boost - 0.85);
                if (rigType === "rover" && Math.abs(speedVal) > 0.001) {
                    const boostStep = speedVal * 0.65;
                    const bx = Math.max(-24, Math.min(24, posX - Math.sin(heading) * boostStep));
                    const bz = Math.max(-26, Math.min(20, posZ - Math.cos(heading) * boostStep));
                    if (!checkBlocked(bx, bz, 0.4)) { posX = bx; posZ = bz; robot.position.set(posX, 0, posZ); }
                    modeStr = "NITRO BOOST";
                }
            } else {
                gs.boost = Math.min(100, gs.boost + 0.25);
            }
            const targetFov = isBoosting ? 62 : 50;
            if (Math.abs(camera.fov - targetFov) > 0.2) {
                camera.fov += (targetFov - camera.fov) * 0.14;
                camera.updateProjectionMatrix();
            }

            if (burstLife > 0) {
                burstLife = Math.max(0, burstLife - 0.04);
                shockRingMat.opacity = burstLife * 0.85;
                const sc = 1 + (1 - burstLife) * 6;
                shockRing.scale.set(sc, sc, sc);
                burstSparks.forEach(s => {
                    s.mesh.position.x += s.vx;
                    s.mesh.position.y += s.vy;
                    s.mesh.position.z += s.vz;
                    s.mat.opacity = burstLife;
                });
                if (burstLife === 0) {
                    shockRing.visible = false;
                    burstSparks.forEach(s => { s.mesh.visible = false; });
                }
            }

            missionGroup.visible = gs.mode === "playing" && rigType !== "train" && rigType !== "bench";
            guideArrow.visible = gs.mode === "playing" && (rigType === "rover" || rigType === "drone");
            if (gs.mode === "playing") {
                const wp = missionWaypoints[gs.progress % missionWaypoints.length];
                missionGroup.position.set(wp[0], wp[1], wp[2]);
                missionCore.rotation.y += 0.05;
                missionRing.rotation.z += 0.025;
                const tPulse = 1 + Math.sin(Date.now() * 0.008) * 0.08;
                missionGroup.scale.set(tPulse, tPulse, tPulse);

                if (guideArrow.visible) {
                    guideArrow.position.set(posX, rigType === "drone" ? altY + 0.7 : 1.35, posZ);
                    guideArrow.lookAt(wp[0], wp[1], wp[2]);
                }

                const diffMult = gs.diff === "overdrive" ? 2.2 : gs.diff === "pro" ? 1.5 : 1.0;

                const awardStep = (basePts, msg, bx = wp[0], by = wp[1], bz = wp[2]) => {
                    const nowMs = Date.now();
                    const nextCombo = (nowMs - gs.lastScoreMs < 9000) ? Math.min(4, gs.combo + 1) : 1;
                    gs.lastScoreMs = nowMs;
                    gs.combo = nextCombo;
                    setGameCombo(nextCombo);
                    const totalPts = Math.round(basePts * nextCombo * diffMult);
                    const nextProg = gs.progress + 1;
                    gs.progress = nextProg;
                    setGameScore(s => s + totalPts);
                    setGameProgress(nextProg);
                    setGameBanner(`${msg} (+${totalPts}${nextCombo > 1 ? ` • ${nextCombo}x COMBO!` : ""})`);
                    triggerBurst(bx, by, bz, nextCombo >= 3 ? 0xfacc15 : 0x38bdf8);
                    hapticSuccess();
                    playFx(660 + nextCombo * 140, 0.14, 0.08, "triangle");
                    if (nextProg >= gs.goal) {
                        const bonus = Math.round(300 * diffMult);
                        setGameScore(s => s + bonus);
                        setGameMode("won");
                        setGameBanner(`MISSION COMPLETE! +${bonus} CLEAR BONUS`);
                        playFx(1046, 0.25, 0.1, "sine");
                    }
                };

                const hitPenalty = (msg) => {
                    const nowMs = Date.now();
                    if (nowMs - gs.lastHitMs < 1500) return;
                    gs.lastHitMs = nowMs;
                    gs.combo = 1;
                    setGameCombo(1);
                    shakeAmt = 0.35;
                    triggerBurst(posX, rigType === "drone" ? altY : 0.6, posZ, 0xef4444);
                    hapticError();
                    playFx(110, 0.22, 0.11, "sawtooth");
                    setGameBanner(msg);
                    setGameLives(lv => {
                        const nl = lv - 1;
                        if (nl <= 0) setGameMode("lost");
                        return nl;
                    });
                };

                if (rigType === "drone" || rigType === "rover") {
                    const dWp = Math.hypot(posX - wp[0], posZ - wp[2]);
                    const dyWp = rigType === "drone" ? Math.abs(altY - wp[1]) : 0;
                    if (dWp < (rigType === "drone" ? 1.65 : 1.15) && dyWp < 1.35) {
                        awardStep(150, `CHECKPOINT ${gs.progress + 1}/${gs.goal}`);
                    }
                    if (rigType === "rover" && modeStr === "COLLISION!") {
                        hitPenalty("COLLISION! -1 SHIELD (COMBO RESET)");
                    }
                    if (ecFire.fireActive && fireHealth <= 0.12 && Date.now() - gs.lastDropMs > 2500) {
                        gs.lastDropMs = Date.now();
                        awardStep(250, "FIRE EXTINGUISHED!", 0, 0.6, -2.6);
                    }
                } else if (rigType === "train") {
                    const atCross = Math.cos(trainPhase) > 0.96 && Math.abs(Math.sin(trainPhase)) < 0.26;
                    if (atCross && Date.now() - gs.lastLapMs > 2500) {
                        gs.lastLapMs = Date.now();
                        const isClosed = crossingArmPivot.rotation.z < 0.45;
                        if (isClosed) awardStep(200, `SAFE CROSSING ${gs.progress + 1}/${gs.goal}`, 7.2, 0.8, 0);
                        else hitPenalty("GATE LEFT OPEN! -1 LIFE");
                    }
                } else if (rigType === "arm" && targetCube) {
                    const onPad = !isCubeGrabbed && Math.hypot(targetCube.position.x - 1.05, targetCube.position.z - 1.05) < 0.55;
                    if (onPad && Date.now() - gs.lastDropMs > 1800) {
                        gs.lastDropMs = Date.now();
                        targetCube.position.set(-1.05, 0.3, 1.05);
                        awardStep(200, `CARGO DELIVERED ${gs.progress + 1}/${gs.goal}`, 1.05, 0.4, 1.05);
                    }
                }
            }

            // Multi-Object Forward Sonar Raycast (Wall + Buildings + Trees + Roaming Cars)
            const fwdX = -Math.sin(heading);
            const fwdZ = -Math.cos(heading);
            let distCm = 200;
            const checkSonarTarget = (tx, tz, rad) => {
                const dxW = tx - posX;
                const dzW = tz - posZ;
                const proj = dxW * fwdX + dzW * fwdZ;
                const perp = Math.abs(dxW * fwdZ - dzW * fwdX);
                if (proj > 0.5 && perp < rad) {
                    const cm = Math.max(4, Math.min(200, Math.round((proj - rad) * 100)));
                    if (cm < distCm) distCm = cm;
                }
            };
            if (rigType === "rover" || sonars.length > 0) checkSonarTarget(mainWall.position.x, mainWall.position.z, 1.15);
            staticObstacles.forEach(o => checkSonarTarget(o.x, o.z, Math.max(o.hw, o.hd)));
            roamingCars.forEach(rc => checkSonarTarget(rc.mesh.position.x, rc.mesh.position.z, 1.2));

            sonarConeMat.color.setHex(distCm < 35 ? 0xef4444 : 0x10b981);
            if (rigType === "rover" && distCm < 35 && Math.abs(speedVal) > 0.001 && Date.now() - lastBeepMs > 280) {
                lastBeepMs = Date.now();
                playFx(1400, 0.06, 0.04, "sine");
            }

            // Camera Positioning (FPV / Bumper vs Chase vs Orbit)
            if (rigType === "drone" && droneCtrlRef.current.camMode === "FPV") {
                camera.position.set(posX - Math.sin(heading) * 0.4, altY + 0.1, posZ - Math.cos(heading) * 0.4);
                camera.lookAt(posX - Math.sin(heading) * 10, Math.max(0, altY - 0.8), posZ - Math.cos(heading) * 10);
            } else if (rigType === "rover" && roverCtrlRef.current.camMode === "BUMPER") {
                camera.position.set(posX - Math.sin(heading) * 0.65, 0.72, posZ - Math.cos(heading) * 0.65);
                camera.lookAt(posX - Math.sin(heading) * 10, 0.45, posZ - Math.cos(heading) * 10);
            } else {
                const targetX = followCamRef.current && (rigType === "rover" || rigType === "drone") ? robot.position.x : 0;
                const targetY = rigType === "drone" ? altY + 0.2 : 0.55;
                const targetZ = followCamRef.current && (rigType === "rover" || rigType === "drone") ? robot.position.z : 0;
                const effYaw = (rigType === "drone" && droneCtrlRef.current.camMode === "CHASE") ||
                    (rigType === "rover" && roverCtrlRef.current.camMode === "CHASE")
                    ? heading
                    : camYaw;
                camera.position.set(
                    targetX + Math.sin(effYaw) * Math.cos(camPitch) * camDist,
                    targetY + Math.sin(camPitch) * camDist,
                    targetZ + Math.cos(effYaw) * Math.cos(camPitch) * camDist
                );
                camera.lookAt(targetX, targetY, targetZ);
            }

            const now = Date.now();
            if (now - lastFeedback > 85) {
                lastFeedback = now;
                setBoostEnergy(Math.round(gameStateRef.current.boost));
                setArenaStats({
                    speed: +(Math.abs(speedVal) * 220).toFixed(1),
                    steer: Math.round(steerDeg),
                    distCm,
                    alt: +Math.max(0, altY - 0.22).toFixed(1),
                    mode: modeStr
                });
                if (simOn && onSensorFeedback && sonars.length > 0) {
                    onSensorFeedback(distCm);
                }
            }

            if (shakeAmt > 0.01) {
                camera.position.x += (Math.random() - 0.5) * shakeAmt;
                camera.position.y += (Math.random() - 0.5) * shakeAmt;
                shakeAmt *= 0.84;
            }
            renderer.render(scene, camera);
        };

        animate();

        const handleResize = () => {
            if (!host) return;
            const w = host.clientWidth || window.innerWidth;
            const h = host.clientHeight || window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener("resize", handleResize);

        return () => {
            cancelAnimationFrame(rafId);
            try { motorOsc?.stop(); motorSubOsc?.stop(); audioCtx?.close(); } catch {}
            dom.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            dom.removeEventListener("wheel", onWheel);
            window.removeEventListener("resize", handleResize);
            renderer.dispose();
        };
    }, [atmosphere, rigType, driveMotors, steerServo, armServos, droneMotors, leds, servos, sonars, obstacleDist, onSensorFeedback]);

    return (
        <div className="three-arena-container">
            <div className="arena-hud-bar">
                <div className="arena-hud-group">
                    <button type="button" className="arena-btn" onClick={onClose}>
                        <i className="ri-arrow-left-line"></i>
                        <span>Circuit</span>
                    </button>
                    <select className="arena-select" value={rigOverride} onChange={(e) => setRigOverride(e.target.value)} title="3D Rig / Scene Mode">
                        <option value="auto">Auto Rig</option>
                        <option value="rover">Rover / Line Bot</option>
                        <option value="train">Train & Crossing</option>
                        <option value="drone">Quadcopter Drone</option>
                        <option value="arm">Robotic Arm</option>
                        <option value="bench">Lab Bench</option>
                    </select>
                    <select className="arena-select" value={atmosphere} onChange={(e) => setAtmosphere(e.target.value)} title="Atmosphere & Time of Day">
                        {Object.entries(ATMOSPHERES).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                        ))}
                    </select>
                </div>

                <div className="arena-hud-group">
                    <span className="arena-stat-pill">{arenaStats.mode}</span>
                    {rigType === "drone" && (
                        <>
                            <button
                                type="button"
                                className={`arena-btn arm-btn ${droneArmed ? "armed" : ""}`}
                                onClick={() => {
                                    const next = !droneArmed;
                                    setDroneArmed(next);
                                    if (!next) setDroneThrottle(0);
                                    else if (droneThrottle === 0) setDroneThrottle(45);
                                }}
                            >
                                <i className={droneArmed ? "ri-shield-flash-line" : "ri-shield-line"}></i>
                                <span>{droneArmed ? "DISARM" : "ARM"}</span>
                            </button>
                            <div className="arena-throttle-wrap">
                                <span>THR:{droneThrottle}%</span>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={droneThrottle}
                                    onChange={(e) => {
                                        const v = Number(e.target.value);
                                        setDroneThrottle(v);
                                        if (v > 0 && !droneArmed) setDroneArmed(true);
                                    }}
                                    style={{ width: 75 }}
                                />
                            </div>
                            <div className="arena-throttle-wrap">
                                <span>YAW:{droneYawDeg}°</span>
                                <input
                                    type="range"
                                    min="-180"
                                    max="180"
                                    value={droneYawDeg}
                                    onChange={(e) => setDroneYawDeg(Number(e.target.value))}
                                    style={{ width: 68 }}
                                />
                            </div>
                            <select className="arena-select" value={flightMode} onChange={(e) => setFlightMode(e.target.value)}>
                                <option value="STABILIZE">STABILIZE</option>
                                <option value="ALT_HOLD">ALT HOLD</option>
                                <option value="ACRO">ACRO</option>
                            </select>
                            <select className="arena-select" value={droneCamMode} onChange={(e) => setDroneCamMode(e.target.value)}>
                                <option value="CHASE">Chase Cam</option>
                                <option value="FPV">FPV Cam</option>
                                <option value="ORBIT">Orbit Cam</option>
                            </select>
                            <span className="arena-stat-pill">ALT: {arenaStats.alt}m</span>
                        </>
                    )}
                    {(rigType === "rover" || rigType === "drone") && (
                        <span className="arena-stat-pill">SPD: {arenaStats.speed} km/h</span>
                    )}
                    {rigType === "rover" && (
                        <>
                            <button type="button" className={`arena-btn ${roverDriveDir === 1 ? "active" : ""}`} onClick={() => setRoverDriveDir(roverDriveDir === 1 ? 0 : 1)}>DRIVE</button>
                            <button type="button" className={`arena-btn arm-btn ${roverDriveDir === 0 ? "armed" : ""}`} onClick={() => setRoverDriveDir(0)}>BRAKE</button>
                            <button type="button" className={`arena-btn ${roverDriveDir === -1 ? "active" : ""}`} onClick={() => setRoverDriveDir(roverDriveDir === -1 ? 0 : -1)}>REV</button>
                            <div className="arena-throttle-wrap">
                                <span>PWR:{roverThrottle}%</span>
                                <input type="range" min="15" max="100" value={roverThrottle} onChange={(e) => setRoverThrottle(Number(e.target.value))} style={{ width: 62 }} />
                            </div>
                            <div className="arena-throttle-wrap">
                                <span>STR:{roverSteer}°</span>
                                <input type="range" min="45" max="135" value={roverSteer} onChange={(e) => setRoverSteer(Number(e.target.value))} style={{ width: 65 }} />
                            </div>
                            <select className="arena-select" value={roverCamMode} onChange={(e) => setRoverCamMode(e.target.value)}>
                                <option value="CHASE">Chase Cam</option>
                                <option value="BUMPER">Bumper Cam</option>
                                <option value="ORBIT">Orbit Cam</option>
                            </select>
                            <button
                                type="button"
                                className={`arena-btn ${lineTrackMode ? "active" : ""}`}
                                onClick={() => setLineTrackMode(v => !v)}
                                title="Toggle 3D Black-Line Track"
                            >
                                <span>Line Track</span>
                            </button>
                            {lineTrackMode && (
                                <button
                                    type="button"
                                    className={`arena-btn ${autoLineFollow ? "primary" : ""}`}
                                    onClick={() => setAutoLineFollow(v => !v)}
                                >
                                    <span>{autoLineFollow ? "Following" : "Auto Follow"}</span>
                                </button>
                            )}
                        </>
                    )}
                    {rigType === "train" && (
                        <>
                            <div className="arena-throttle-wrap">
                                <span>TRAIN:{trainSpeed}%</span>
                                <input type="range" min="0" max="100" value={trainSpeed} onChange={(e) => setTrainSpeed(Number(e.target.value))} style={{ width: 64 }} />
                            </div>
                            <select className="arena-select" value={trainGateManual} onChange={(e) => setTrainGateManual(e.target.value)}>
                                <option value="auto">Auto Gate</option>
                                <option value="open">Gate Open</option>
                                <option value="closed">Gate Closed</option>
                            </select>
                        </>
                    )}
                    <button
                        type="button"
                        className={`arena-btn ${fireDemoActive ? "danger" : ""}`}
                        onClick={() => setFireDemoActive(v => !v)}
                        title="Toggle 3D Fire & Extinguisher"
                    >
                        <i className="ri-fire-line"></i>
                        <span>{fireDemoActive ? "Hide Fire" : "Fire Demo"}</span>
                    </button>
                    {fireDemoActive && (
                        <button
                            type="button"
                            className={`arena-btn ${manualSpray ? "primary" : ""}`}
                            onClick={() => setManualSpray(v => !v)}
                        >
                            <span>{manualSpray ? "Spraying..." : "Spray"}</span>
                        </button>
                    )}
                    {rigType === "arm" && (
                        <>
                            <div className="arena-throttle-wrap">
                                <span>B:{armPose.b}°</span>
                                <input type="range" min="0" max="180" value={armPose.b} onChange={(e) => setArmPose(p => ({ ...p, b: Number(e.target.value), active: true }))} style={{ width: 54 }} />
                            </div>
                            <div className="arena-throttle-wrap">
                                <span>S:{armPose.s}°</span>
                                <input type="range" min="15" max="165" value={armPose.s} onChange={(e) => setArmPose(p => ({ ...p, s: Number(e.target.value), active: true }))} style={{ width: 54 }} />
                            </div>
                            <div className="arena-throttle-wrap">
                                <span>E:{armPose.e}°</span>
                                <input type="range" min="15" max="165" value={armPose.e} onChange={(e) => setArmPose(p => ({ ...p, e: Number(e.target.value), active: true }))} style={{ width: 54 }} />
                            </div>
                            <div className="arena-throttle-wrap">
                                <span>G:{armPose.g}°</span>
                                <input type="range" min="30" max="120" value={armPose.g} onChange={(e) => setArmPose(p => ({ ...p, g: Number(e.target.value), active: true }))} style={{ width: 54 }} />
                            </div>
                            <button type="button" className="arena-btn" onClick={() => setArmPose({ b: 90, s: 90, e: 90, g: 40, active: true })}>HOME</button>
                            <button type="button" className="arena-btn active" onClick={() => setArmPose({ b: 45, s: 145, e: 120, g: 115, active: true })}>PICK</button>
                            <button type="button" className="arena-btn" onClick={() => setArmPose(p => ({ ...p, s: 100, e: 80, active: true }))}>LIFT</button>
                            <button type="button" className="arena-btn primary" onClick={() => setArmPose({ b: 135, s: 145, e: 120, g: 40, active: true })}>PLACE</button>
                            {armPose.active && (
                                <button type="button" className="arena-btn" onClick={() => setArmPose(p => ({ ...p, active: false }))}>Sync Circuit</button>
                            )}
                        </>
                    )}
                    {sonars.length > 0 && (
                        <span className={`arena-stat-pill ${arenaStats.distCm < 35 ? "danger" : ""}`}>
                            SONAR: {arenaStats.distCm} cm
                        </span>
                    )}
                </div>

                <div className="arena-hud-group">
                    {(rigType === "rover" || sonars.length > 0) && (
                        <>
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>Wall:</span>
                            <input type="range" min="0.5" max="6" step="0.2" value={obstacleDist} onChange={(e) => setObstacleDist(Number(e.target.value))} style={{ width: 70 }} />
                        </>
                    )}
                    {rigType === "drone" && (
                        <button
                            type="button"
                            className="arena-btn active"
                            onClick={() => {
                                if (!droneArmed) setDroneArmed(true);
                                setDroneThrottle(droneThrottle > 20 ? 0 : 60);
                            }}
                        >
                            {droneThrottle > 20 ? "Land" : "Takeoff"}
                        </button>
                    )}
                    <select className="arena-select" value={gameDifficulty} onChange={(e) => setGameDifficulty(e.target.value)} title="Mission Difficulty">
                        <option value="rookie">Rookie (1.0x)</option>
                        <option value="pro">Pro (1.5x)</option>
                        <option value="overdrive">Overdrive (2.2x)</option>
                    </select>
                    <button
                        type="button"
                        className={`arena-btn ${gameMode === "playing" ? "arm-btn armed" : "primary"}`}
                        onClick={() => (gameMode === "playing" ? setGameMode("sandbox") : startGameMission())}
                        title="Play 3D Robotics Mission Game"
                    >
                        <i className={gameMode === "playing" ? "ri-stop-circle-line" : "ri-gamepad-line"}></i>
                        <span>{gameMode === "playing" ? "Exit Game" : "Play Mission"}</span>
                    </button>
                    {gameMode === "playing" && (
                        <>
                            <span className="arena-stat-pill game-score">PTS: {gameScore}</span>
                            {gameCombo > 1 && <span className="arena-stat-pill game-combo">x{gameCombo} COMBO</span>}
                            <span className={`arena-stat-pill ${gameTime <= 12 ? "danger" : ""}`}>TIME: {gameTime}s</span>
                            <span className="arena-stat-pill">GOAL: {gameProgress}/{gameGoal}</span>
                            <span className="arena-stat-pill game-lives">{"❤️".repeat(Math.max(0, gameLives))}</span>
                            {(rigType === "rover" || rigType === "drone") && (
                                <button
                                    type="button"
                                    className={`arena-btn ${boostActive ? "primary" : ""}`}
                                    onPointerDown={() => setBoostActive(true)}
                                    onPointerUp={() => setBoostActive(false)}
                                    onPointerLeave={() => setBoostActive(false)}
                                    title="Hold for Nitro Boost (or Shift)"
                                >
                                    <i className="ri-flashlight-line"></i>
                                    <span>BOOST {boostEnergy}%</span>
                                </button>
                            )}
                        </>
                    )}
                    <button
                        type="button"
                        className={`arena-btn ${soundEnabled ? "active" : ""}`}
                        onClick={() => setSoundEnabled(s => !s)}
                        title="Toggle 3D Arena Sound"
                    >
                        <i className={soundEnabled ? "ri-volume-up-line" : "ri-volume-mute-line"}></i>
                    </button>
                    <button type="button" className="arena-btn primary" onClick={() => { resetTriggerRef.current = true; setDroneYawDeg(0); }}>
                        <i className="ri-restart-line"></i>
                        <span>RTH</span>
                    </button>
                </div>
            </div>

            <div ref={hostRef} className="arena-canvas-host" />

            {gameMode === "playing" && gameBanner && (
                <div className="arena-mission-banner">
                    <i className="ri-flag-2-line"></i>
                    <span>{gameBanner}</span>
                </div>
            )}

            {(gameMode === "won" || gameMode === "lost") && (
                <div className="arena-game-modal-backdrop">
                    <div className={`arena-game-modal ${gameMode}`}>
                        <div className="agm-badge">{gameMode === "won" ? "MISSION COMPLETE" : "MISSION FAILED"}</div>
                        <h2>{gameMode === "won" ? `Rank ${gameScore >= 1400 ? "S" : gameScore >= 900 ? "A" : "B"} • Arena Cleared!` : "Out of Time / Shields"}</h2>
                        <div className="agm-stats">
                            <div><span>Score</span><strong>{gameScore}</strong></div>
                            <div><span>Progress</span><strong>{gameProgress} / {gameGoal}</strong></div>
                            <div><span>Best</span><strong>{gameBest}</strong></div>
                        </div>
                        <div className="agm-actions">
                            <button type="button" className="arena-btn primary" onClick={startGameMission}>
                                <i className="ri-restart-line"></i> Play Again
                            </button>
                            <button type="button" className="arena-btn" onClick={() => setGameMode("sandbox")}>
                                Free Sandbox
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="arena-bottom-hint">
                <span>
                    {rigType === "drone"
                        ? "W/S: Pitch • A/D: Roll • Q/E: Yaw • Space/Shift: Climb/Descend • R: Return to Helipad"
                        : rigType === "bench"
                            ? "3D Electronics Bench • Live LEDs, Motors & Servos mapped by component ID • Drag to Orbit"
                            : "Drag to Orbit • Scroll to Zoom • WASD / Arrows to Drive"}
                </span>
            </div>
        </div>
    );
}

export default ThreeArenaView;
