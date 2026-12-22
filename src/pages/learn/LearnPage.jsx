import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import SmallComponent from "../../components/workspace/components/SmallComponent";
import WireLayer from "../../components/workspace/components/WireLayer";
import { ARCADE_STAGES, PARTS_CATALOG, generateEndlessStage } from "./circuitGameLevels";
import "./LearnPage.css";

const HIGH_SCORE_KEY = "twinlab_circuit_arcade_highscore_v2";

function getPlayerRank(score) {
  if (score >= 1500) return "Silicon Legend";
  if (score >= 800) return "Circuit Master";
  if (score >= 350) return "Technician";
  return "Rookie";
}

function playGameSound(kind, enabled) {
  if (!enabled || typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "place") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.06);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === "flip") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.07);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === "win") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.11, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.26);
      });
    } else if (kind === "fail") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.22);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === "blast") {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      oscGain.gain.setValueAtTime(0.32, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(oscGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.62);

      const bufferSize = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.14));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(950, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.35, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      noise.connect(filter).connect(nGain).connect(ctx.destination);
      noise.start(now);
    }
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // Ignore autoplay restrictions
  }
}

/**
 * Renders TwinLab's actual Workspace <SmallComponent /> inside a centered,
 * scaled preview box so Circuit Arcade uses real workspace components only.
 */
function WorkspacePartPreview({
  type,
  props = {},
  scale = 0.85,
  flipped = false,
  charred = false,
  glowing = false,
}) {
  return (
    <div
      className={`cg-ws-part-wrap ${charred ? "cg-charred" : glowing ? "cg-glow" : ""}`}
      aria-hidden="true"
    >
      <div
        className="cg-ws-part-inner"
        style={{
          transform: `scale(${scale}) rotate(${flipped ? 180 : 0}deg)`,
        }}
      >
        <SmallComponent
          id={`arcade-${type}`}
          type={type}
          x={0}
          y={0}
          rotation={0}
          isSelected={false}
          isWireMode={false}
          {...props}
        />
      </div>
    </div>
  );
}

function SourceHardwareGraphic({ voltage, energized }) {
  if (voltage === 9) {
    return (
      <WorkspacePartPreview
        type="battery-9v"
        scale={0.72}
        glowing={energized}
        props={{ voltage: 9, isSimulating: energized }}
      />
    );
  }

  return (
    <WorkspacePartPreview
      type="dc-supply"
      scale={0.56}
      glowing={energized}
      props={{
        voltage,
        isSimulating: energized,
        simState: { voltage, isPowered: energized },
      }}
    />
  );
}

function LoadHardwareGraphic({ loadType, active, fried }) {
  if (loadType === "led") {
    return (
      <WorkspacePartPreview
        type="led"
        scale={0.95}
        charred={fried}
        glowing={active}
        props={{
          color: "#ef4444",
          isSimulating: active || fried,
          simState: { isLit: active, exploded: fried, brightness: active ? 1 : 0 },
        }}
      />
    );
  }

  if (loadType === "relay") {
    return (
      <WorkspacePartPreview
        type="relay-spdt"
        scale={0.74}
        charred={fried}
        glowing={active}
        props={{
          isSimulating: active,
          simState: { energized: active },
        }}
      />
    );
  }

  // Logic / SBC Load rendered with Workspace LED + Buzzer/Module indicator or Light Bulb
  return (
    <WorkspacePartPreview
      type="light-bulb"
      scale={0.78}
      charred={fried}
      glowing={active}
      props={{
        isSimulating: active || fried,
        simState: { isLit: active, exploded: fried },
      }}
    />
  );
}

function ComponentGraphic({ item, flipped = false, charred = false, glowing = false }) {
  if (!item) return null;

  if (item.type === "resistor") {
    return (
      <WorkspacePartPreview
        type="resistor"
        scale={0.85}
        charred={charred}
        glowing={glowing}
        props={{ resistance: item.ohms || 220 }}
      />
    );
  }

  if (item.type === "capacitor") {
    return (
      <WorkspacePartPreview
        type="capacitor-electrolytic"
        scale={0.85}
        flipped={flipped}
        charred={charred}
        glowing={glowing}
        props={{ capacitance: `${item.uf || 100}uF` }}
      />
    );
  }

  if (item.type === "diode") {
    return (
      <WorkspacePartPreview
        type="diode-1n4007"
        scale={0.85}
        flipped={flipped}
        charred={charred}
        glowing={glowing}
      />
    );
  }

  if (item.type === "inductor") {
    return (
      <WorkspacePartPreview
        type="inductor"
        scale={0.82}
        charred={charred}
        glowing={glowing}
      />
    );
  }

  if (item.type === "fuse") {
    return (
      <WorkspacePartPreview
        type="slide-switch"
        scale={0.82}
        charred={charred}
        glowing={glowing}
        props={{ switchState: "left" }}
      />
    );
  }

  // 0Ω Jumper Wire (simple workspace trace jumper)
  return (
    <svg className={`cg-svg ${charred ? "cg-charred" : ""}`} viewBox="0 0 120 44" aria-hidden="true">
      <line x1="4" y1="22" x2="116" y2="22" stroke={charred ? "#374151" : "#22c55e"} strokeWidth="5" strokeLinecap="round" />
      <circle cx="14" cy="22" r="4" fill="#cbd5e1" />
      <circle cx="106" cy="22" r="4" fill="#cbd5e1" />
    </svg>
  );
}

const SPARK_VECTORS = [
  { tx: "-74px", ty: "-58px", delay: "0s" },
  { tx: "78px", ty: "-52px", delay: "0.02s" },
  { tx: "-88px", ty: "12px", delay: "0.04s" },
  { tx: "92px", ty: "18px", delay: "0.01s" },
  { tx: "-58px", ty: "68px", delay: "0.03s" },
  { tx: "62px", ty: "64px", delay: "0.05s" },
  { tx: "0px", ty: "-86px", delay: "0.02s" },
  { tx: "18px", ty: "-72px", delay: "0.06s" },
  { tx: "-28px", ty: "-76px", delay: "0.04s" },
  { tx: "46px", ty: "-74px", delay: "0.03s" },
  { tx: "-48px", ty: "42px", delay: "0.05s" },
  { tx: "42px", ty: "-34px", delay: "0.01s" },
];

function BlastExplosionFx({ label = "BOOM!" }) {
  return (
    <div className="cg-explosion-fx" aria-hidden="true">
      <span className="cg-flash-burst"></span>
      <span className="cg-boom-ring"></span>
      <span className="cg-boom-ring secondary"></span>
      <span className="cg-fireball"></span>
      {SPARK_VECTORS.map((sp, i) => (
        <span key={i} className="cg-spark" style={{ "--tx": sp.tx, "--ty": sp.ty, "--delay": sp.delay }} />
      ))}
      <span className="cg-smoke s1"></span>
      <span className="cg-smoke s2"></span>
      <span className="cg-smoke s3"></span>
      <span className="cg-boom-text">{label}</span>
    </div>
  );
}

export default function LearnPage() {
  const [stageIdx, setStageIdx] = useState(0);
  const [endlessMode, setEndlessMode] = useState(false);
  const [endlessRound, setEndlessRound] = useState(1);
  const [placedSlots, setPlacedSlots] = useState({});
  const [activeSlotId, setActiveSlotId] = useState("A");
  const [simPhase, setSimPhase] = useState("idle"); // idle | energizing | win | fail | blast
  const [evalResult, setEvalResult] = useState(null);
  const [blastBannerVisible, setBlastBannerVisible] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [clearedIds, setClearedIds] = useState([]);
  const [showHint, setShowHint] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [dragOverSlotId, setDragOverSlotId] = useState(null);
  const [highScore, setHighScore] = useState(() => {
    try {
      return Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
    } catch {
      return 0;
    }
  });

  const timerRef = useRef(null);
  const blastTimerRef = useRef(null);

  const stage = useMemo(
    () => (endlessMode ? generateEndlessStage(endlessRound) : ARCADE_STAGES[stageIdx]),
    [endlessMode, endlessRound, stageIdx]
  );

  const trayParts = useMemo(
    () => stage.trayIds.map((id) => PARTS_CATALOG[id]).filter(Boolean),
    [stage]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (blastTimerRef.current) clearTimeout(blastTimerRef.current);
    };
  }, []);

  const resetForStage = useCallback((nextIdx, isEndless = false, nextRound = 1) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (blastTimerRef.current) clearTimeout(blastTimerRef.current);
    setEndlessMode(isEndless);
    setEndlessRound(nextRound);
    setStageIdx(nextIdx);
    setPlacedSlots({});
    setActiveSlotId("A");
    setSimPhase("idle");
    setEvalResult(null);
    setBlastBannerVisible(false);
    setShowHint(false);
  }, []);

  const placePartInSlot = (part, targetSlotId = activeSlotId) => {
    if (simPhase === "energizing" || simPhase === "blast" || simPhase === "win") return;
    const nextPlaced = {
      ...placedSlots,
      [targetSlotId]: { part, flipped: false },
    };
    setPlacedSlots(nextPlaced);
    setSimPhase("idle");
    setEvalResult(null);
    playGameSound("place", soundOn);

    // Auto-advance active socket to next empty slot
    const nextEmpty = stage.slots.find((s) => !nextPlaced[s.id]);
    if (nextEmpty) {
      setActiveSlotId(nextEmpty.id);
    }
  };

  const handleFlipSlot = (slotId, e) => {
    e.stopPropagation();
    if (simPhase === "energizing" || simPhase === "blast" || simPhase === "win") return;
    const current = placedSlots[slotId];
    if (!current?.part?.canFlip) return;
    setPlacedSlots((prev) => ({
      ...prev,
      [slotId]: { ...current, flipped: !current.flipped },
    }));
    setSimPhase("idle");
    setEvalResult(null);
    playGameSound("flip", soundOn);
  };

  const handleClearSlot = (slotId, e) => {
    e.stopPropagation();
    if (simPhase === "energizing" || simPhase === "blast" || simPhase === "win") return;
    setPlacedSlots((prev) => {
      const copy = { ...prev };
      delete copy[slotId];
      return copy;
    });
    setActiveSlotId(slotId);
    setSimPhase("idle");
    setEvalResult(null);
  };

  const allSlotsFilled = stage.slots.every((s) => Boolean(placedSlots[s.id]));

  const handlePowerOn = () => {
    if (!allSlotsFilled || simPhase === "energizing") return;
    if (blastTimerRef.current) clearTimeout(blastTimerRef.current);
    setBlastBannerVisible(false);
    setSimPhase("energizing");

    timerRef.current = setTimeout(() => {
      const res = stage.evaluate(placedSlots);
      setEvalResult(res);
      setSimPhase(res.outcome);

      if (res.outcome === "win") {
        playGameSound("win", soundOn);
        const nextStreak = streak + 1;
        const points = 150 + streak * 50 + (stage.slots.length > 2 ? 100 : 0);
        const nextScore = score + points;
        setStreak(nextStreak);
        setScore(nextScore);
        if (!endlessMode && !clearedIds.includes(stage.id)) {
          setClearedIds((prev) => [...prev, stage.id]);
        }
        if (nextScore > highScore) {
          setHighScore(nextScore);
          try {
            localStorage.setItem(HIGH_SCORE_KEY, String(nextScore));
          } catch {
            // ignore storage error
          }
        }
      } else if (res.outcome === "blast") {
        playGameSound("blast", soundOn);
        setStreak(0);
        setLives((prev) => Math.max(0, prev - 1));
        blastTimerRef.current = setTimeout(() => {
          setBlastBannerVisible(true);
        }, 620);
      } else {
        playGameSound("fail", soundOn);
        setStreak(0);
      }
    }, 650);
  };

  const handleRetryStage = () => {
    if (blastTimerRef.current) clearTimeout(blastTimerRef.current);
    setBlastBannerVisible(false);
    if (lives === 0) {
      setScore(0);
      setStreak(0);
      setLives(3);
      setClearedIds([]);
      resetForStage(0, false, 1);
      return;
    }
    setPlacedSlots({});
    setActiveSlotId("A");
    setSimPhase("idle");
    setEvalResult(null);
  };

  const handleNextStage = () => {
    if (endlessMode) {
      resetForStage(stageIdx, true, endlessRound + 1);
      return;
    }
    if (stageIdx + 1 < ARCADE_STAGES.length) {
      resetForStage(stageIdx + 1, false, 1);
    } else {
      resetForStage(stageIdx, true, 1);
    }
  };

  const metrics =
    simPhase === "idle" || simPhase === "energizing"
      ? {
          voltage: simPhase === "energizing" ? `${stage.supplyVoltage}.0 V` : "0.0 V",
          current: simPhase === "energizing" ? "Measuring..." : "0 mA",
          power: simPhase === "energizing" ? "Rising..." : "0.00 W",
          temp: simPhase === "energizing" ? "45 °C" : "25 °C",
        }
      : evalResult?.metrics || { voltage: "0 V", current: "0 mA", power: "0 W", temp: "25 °C" };

  const isBlasted = simPhase === "blast";
  const isWon = simPhase === "win";
  const isFailed = simPhase === "fail";
  const isEnergizing = simPhase === "energizing";

  // Build real Workspace 90-degree Manhattan WireLayer connections in a responsive 640x270 bench space
  const { socketPositions, benchWires, wireSimResult } = useMemo(() => {
    const count = stage.slots.length;
    const xs =
      count === 1
        ? [320]
        : count === 2
        ? [255, 395]
        : [215, 320, 425];

    const positions = stage.slots.map((slot, i) => ({
      ...slot,
      x: xs[i],
      y: slot.role === "shunt" ? 168 : 118,
    }));

    const wires = [];
    const wireStates = {};
    const liveFlow = isWon || isEnergizing;

    const addWire = (id, points, color, voltage = stage.supplyVoltage, currentMa = isWon ? 21 : 0) => {
      wires.push({ id, points, color, routingMode: "manhattan" });
      wireStates[id] = {
        hasCurrent: liveFlow,
        direction: "forward",
        voltage,
        currentMa,
      };
    };

    // Exact terminal coordinates aligned to Workspace SmallComponent pins inside 640x270 bench:
    const is9V = stage.supplyVoltage === 9;
    const srcPlus = is9V ? { x: 64, y: 84 } : { x: 58, y: 148 };
    const srcMinus = is9V ? { x: 80, y: 84 } : { x: 86, y: 148 };
    const loadPlus = stage.loadType === "led" ? { x: 562, y: 148 } : { x: 556, y: 148 };
    const loadMinus = stage.loadType === "led" ? { x: 574, y: 148 } : { x: 580, y: 148 };

    let prevTap = srcPlus;

    positions.forEach((pos, idx) => {
      if (pos.role === "shunt") {
        const busTap = { x: pos.x, y: 64 };
        const busPts =
          prevTap.y === busTap.y
            ? [prevTap, busTap]
            : [prevTap, { x: prevTap.x, y: busTap.y }, busTap];
        addWire(`w-bus-${idx}`, busPts, idx === 0 ? "#ef4444" : "#f59e0b");
        addWire(`w-shunt-top-${idx}`, [busTap, { x: pos.x, y: pos.y - 26 }], "#3b82f6");
        addWire(`w-shunt-gnd-${idx}`, [{ x: pos.x, y: pos.y + 26 }, { x: pos.x, y: 232 }], "#334155", 0);
        prevTap = busTap;
      } else {
        const leftPin = { x: pos.x - 42, y: pos.y };
        const rightPin = { x: pos.x + 42, y: pos.y };
        const pts =
          prevTap.y === leftPin.y
            ? [prevTap, leftPin]
            : idx === 0
            ? [prevTap, { x: prevTap.x, y: 64 }, { x: 138, y: 64 }, { x: 138, y: leftPin.y }, leftPin]
            : [prevTap, { x: Math.round((prevTap.x + leftPin.x) / 2), y: prevTap.y }, { x: Math.round((prevTap.x + leftPin.x) / 2), y: leftPin.y }, leftPin];
        addWire(`w-in-${idx}`, pts, idx === 0 ? "#ef4444" : "#22c55e");
        prevTap = rightPin;
      }
    });

    const loadPts = [prevTap, { x: 520, y: prevTap.y }, { x: 520, y: 186 }, { x: loadPlus.x, y: 186 }, loadPlus];
    addWire("w-load-in", loadPts, "#22c55e");

    // Crisp 90-degree ground return rail: Load (-) -> bottom rail -> Battery (-) terminal
    const gndPts = is9V
      ? [loadMinus, { x: loadMinus.x, y: 232 }, { x: 118, y: 232 }, { x: 118, y: 48 }, { x: srcMinus.x, y: 48 }, srcMinus]
      : [loadMinus, { x: loadMinus.x, y: 232 }, { x: srcMinus.x, y: 232 }, srcMinus];
    addWire("w-gnd-return", gndPts, "#334155", 0);

    return {
      socketPositions: positions,
      benchWires: wires,
      wireSimResult: { wireStates },
    };
  }, [stage, isWon, isEnergizing]);

  return (
    <div className={`cg-arcade-shell ${isBlasted ? "cg-shake" : ""}`}>
      {/* Cyber-Arcade Header */}
      <header className="cg-arcade-hud">
        <div className="cg-brand-lockup">
          <div className="cg-arcade-badge">
            <i className="ri-gamepad-fill"></i>
          </div>
          <div>
            <div className="cg-brand-eyebrow">MULTI-COMPONENT HARDWARE GAME</div>
            <h1>CIRCUIT ARCADE</h1>
          </div>
        </div>

        <div className="cg-stage-bar">
          <div className="cg-level-pills">
            {ARCADE_STAGES.map((lvl, idx) => {
              const done = clearedIds.includes(lvl.id);
              return (
                <button
                  key={lvl.id}
                  type="button"
                  className={`cg-lvl-pill ${!endlessMode && idx === stageIdx ? "active" : ""} ${done ? "cleared" : ""}`}
                  onClick={() => resetForStage(idx, false, 1)}
                  title={lvl.title}
                >
                  {done ? <i className="ri-check-line"></i> : idx + 1}
                </button>
              );
            })}
            <button
              type="button"
              className={`cg-lvl-pill endless ${endlessMode ? "active" : ""}`}
              onClick={() => resetForStage(stageIdx, true, 1)}
              title="Endless Procedural Mode"
            >
              ∞
            </button>
          </div>
        </div>

        <div className="cg-hud-stats">
          <div className="cg-stat-chip rank">{getPlayerRank(score)}</div>
          <div className="cg-stat-chip lives" title="Remaining Lives">
            {[0, 1, 2].map((i) => (
              <i key={i} className={i < lives ? "ri-heart-3-fill alive" : "ri-heart-3-line dead"}></i>
            ))}
          </div>
          <div className="cg-stat-chip combo">
            <i className="ri-fire-fill"></i>
            <span>{streak}x</span>
          </div>
          <div className="cg-stat-chip score">
            <i className="ri-trophy-fill"></i>
            <span>{score}</span>
            <small>HI {highScore}</small>
          </div>
          <button
            type="button"
            className={`cg-sound-btn ${soundOn ? "on" : ""}`}
            onClick={() => setSoundOn((v) => !v)}
            title={soundOn ? "Mute Audio" : "Enable Audio"}
          >
            <i className={soundOn ? "ri-volume-up-fill" : "ri-volume-mute-fill"}></i>
          </button>
        </div>
      </header>

      <div className="cg-workspace">
        <section className="cg-board-panel">
          <div className="cg-mission-bar">
            <div className="cg-mission-head">
              <span className="cg-tag-level">{stage.world}</span>
              <span className="cg-tag-cat">{stage.slots.length} SOCKETS</span>
              <span className="cg-tag-diff">{stage.difficulty}</span>
              <h2>{stage.title}</h2>
            </div>
            <p>{stage.mission}</p>
          </div>

          {/* Real Workspace Bench Arena */}
          <div className={`cg-canvas ${isWon ? "state-win" : ""} ${isBlasted ? "state-blast" : ""}`}>
            <div className="cg-bench-stage">
              {/* Real Workspace WireLayer (90-degree Manhattan) */}
              <WireLayer
                wires={benchWires}
                routingMode="manhattan"
                isSimulating={isWon || isEnergizing}
                simulationResult={wireSimResult}
              />

              {/* Power Source (Real Workspace Component directly on bench) */}
              <div className="cg-bench-node cg-bench-source">
                <SourceHardwareGraphic voltage={stage.supplyVoltage} energized={isWon || isEnergizing} />
                <span className="cg-node-pill">{stage.sourceLabel}</span>
              </div>

              {/* Interactive Test Sockets positioned at exact wire terminals */}
              {socketPositions.map((slot) => {
                const entry = placedSlots[slot.id];
                const isSelected = activeSlotId === slot.id;
                const isSlotBlasted = isBlasted && evalResult?.blastTarget === slot.id;

                return (
                  <div
                    key={slot.id}
                    style={{
                      left: `${slot.x}px`,
                      top: `${slot.y}px`,
                    }}
                    onClick={() => setActiveSlotId(slot.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverSlotId(slot.id);
                    }}
                    onDragLeave={() => setDragOverSlotId(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverSlotId(null);
                      const id = e.dataTransfer.getData("text/plain");
                      const found = trayParts.find((o) => o.id === id);
                      if (found) placePartInSlot(found, slot.id);
                    }}
                    className={`cg-bench-socket ${entry ? "filled" : ""} ${
                      isSelected && !entry ? "target-active" : ""
                    } ${dragOverSlotId === slot.id ? "drag-over" : ""} ${
                      isEnergizing ? "heating" : ""
                    } ${isSlotBlasted ? "blasted" : ""} ${isWon ? "safe-ok" : ""}`}
                  >
                    <div className="cg-socket-header">
                      <span className="cg-slot-title">{slot.label}</span>
                      {entry && !isWon && !isBlasted && (
                        <button
                          type="button"
                          className="cg-slot-clear"
                          onClick={(e) => handleClearSlot(slot.id, e)}
                          title="Remove part"
                        >
                          ×
                        </button>
                      )}
                    </div>

                    {entry ? (
                      <div className="cg-slot-part">
                        <ComponentGraphic
                          item={entry.part}
                          flipped={entry.flipped}
                          charred={isSlotBlasted}
                          glowing={isWon}
                        />
                        <span className="cg-node-pill">{entry.part.name}</span>
                        {entry.part.canFlip && !isWon && !isBlasted && (
                          <button
                            type="button"
                            className="cg-flip-btn"
                            onClick={(e) => handleFlipSlot(slot.id, e)}
                          >
                            ⇄ FLIP +/- {entry.flipped ? "(REV)" : "(FWD)"}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="cg-slot-empty">
                        <i className="ri-crosshair-2-line"></i>
                        <span>{isSelected ? "TARGETED" : `DROP ${slot.id}`}</span>
                      </div>
                    )}

                    {isSlotBlasted && <BlastExplosionFx label="BOOM!" />}
                  </div>
                );
              })}

              {/* Target Load (Real Workspace Component directly on bench) */}
              <div
                className={`cg-bench-node cg-bench-load ${isWon ? "load-active" : ""} ${
                  isBlasted && evalResult?.blastTarget === "load" ? "blasted" : ""
                }`}
              >
                <LoadHardwareGraphic
                  loadType={stage.loadType}
                  active={isWon}
                  fried={isBlasted && evalResult?.blastTarget === "load"}
                />
                <span className="cg-node-pill">{stage.loadLabel}</span>
                {isBlasted && evalResult?.blastTarget === "load" && <BlastExplosionFx label="BOOM!" />}
              </div>
            </div>

            {((isBlasted && blastBannerVisible) || isWon || isFailed) && (
              <div className={`cg-result-banner ${simPhase}`}>
                <div className="cg-result-icon">
                  {isWon && <i className="ri-checkbox-circle-fill"></i>}
                  {isBlasted && <i className="ri-fire-fill"></i>}
                  {isFailed && <i className="ri-error-warning-fill"></i>}
                </div>
                <div className="cg-result-copy">
                  <h3>
                    {isWon
                      ? "STAGE CLEARED! +XP EARNED"
                      : isBlasted
                      ? lives === 0
                        ? "GAME OVER — OUT OF LIVES!"
                        : "CRITICAL BLAST! COMPONENT DESTROYED"
                      : "CIRCUIT FAULT — ADJUST PARTS & RETEST"}
                  </h3>
                  <p>{evalResult?.reason}</p>
                </div>
                <div className="cg-result-actions">
                  {isWon ? (
                    <button type="button" className="cg-btn-primary" onClick={handleNextStage}>
                      <span>{endlessMode ? "NEXT WAVE" : "NEXT STAGE"}</span>
                      <i className="ri-arrow-right-line"></i>
                    </button>
                  ) : (
                    <button type="button" className="cg-btn-danger" onClick={handleRetryStage}>
                      <i className="ri-restart-line"></i>
                      <span>{lives === 0 ? "RESTART RUN" : "RETRY STAGE"}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Inventory Tray */}
          <div className="cg-tray-bar">
            <div className="cg-tray-header">
              <span>
                <i className="ri-cpu-line"></i> INVENTORY — TARGETING{" "}
                <strong className="cg-target-pill">SOCKET {activeSlotId}</strong> (CLICK OR DRAG)
              </span>
              <button
                type="button"
                className={`cg-power-btn ${allSlotsFilled ? "ready" : ""} ${isEnergizing ? "running" : ""}`}
                disabled={!allSlotsFilled || isEnergizing || isWon || isBlasted}
                onClick={handlePowerOn}
              >
                <i className="ri-flashlight-fill"></i>
                <span>{isEnergizing ? "ENERGIZING..." : allSlotsFilled ? "POWER ON" : "FILL ALL SOCKETS"}</span>
              </button>
            </div>

            <div className="cg-parts-grid">
              {trayParts.map((part) => (
                <button
                  key={part.id}
                  type="button"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", part.id)}
                  onClick={() => placePartInSlot(part)}
                  className="cg-part-card"
                >
                  <div className="cg-part-art">
                    <ComponentGraphic item={part} />
                  </div>
                  <div className="cg-part-info">
                    <strong>{part.name}</strong>
                    <span>{part.spec}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Telemetry HUD */}
        <aside className="cg-side-panel">
          <div className="cg-telemetry-card">
            <h3>
              <i className="ri-pulse-line"></i> LIVE TELEMETRY
            </h3>
            <div className="cg-meter-grid">
              <div className="cg-meter">
                <span>VOLTAGE</span>
                <strong>{metrics.voltage}</strong>
              </div>
              <div className="cg-meter">
                <span>CURRENT</span>
                <strong className={isBlasted ? "danger-txt" : ""}>{metrics.current}</strong>
              </div>
              <div className="cg-meter">
                <span>POWER</span>
                <strong className={isBlasted ? "danger-txt" : ""}>{metrics.power}</strong>
              </div>
              <div className="cg-meter">
                <span>CORE TEMP</span>
                <strong className={isBlasted ? "danger-txt" : isWon ? "ok-txt" : ""}>{metrics.temp}</strong>
              </div>
            </div>
          </div>

          <div className="cg-hint-card">
            <button type="button" className="cg-hint-toggle" onClick={() => setShowHint((v) => !v)}>
              <span>
                <i className="ri-lightbulb-flash-line"></i> ENGINEERING HINT
              </span>
              <i className={showHint ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}></i>
            </button>
            {showHint && <p className="cg-hint-body">{stage.hint}</p>}
          </div>

          <div className="cg-rules-card">
            <h4>ARCADE CONTROLS</h4>
            <ul>
              <li>1. Click a Socket (A / B / C) or drag parts directly.</li>
              <li>2. Use <strong>⇄ FLIP +/-</strong> on Diodes &amp; Capacitors to set polarity!</li>
              <li>3. Fill all sockets and hit <strong>POWER ON</strong>.</li>
              <li>4. Clear all 5 stages to unlock <strong>∞ Endless Waves</strong>!</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
