// Web Audio API manager for Piezo Buzzers & Electric DC Motors
class SoundManager {
    constructor() {
        this.ctx = null;
        this.activeBuzzers = new Map();
        this.activeMotors = new Map();
    }

    getAudioContext() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === "suspended") {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    startBuzzer(id, frequency = 880) {
        if (this.activeBuzzers.has(id)) return;
        try {
            const ctx = this.getAudioContext();
            if (!ctx) return;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = "square";
            osc.frequency.setValueAtTime(frequency, ctx.currentTime);

            // Safe, pleasant low volume so it doesn't disturb users
            gain.gain.setValueAtTime(0.04, ctx.currentTime);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();

            this.activeBuzzers.set(id, { osc, gain });
        } catch {
            // Audio context policy blocked or unavailable
        }
    }

    stopBuzzer(id) {
        const buzzer = this.activeBuzzers.get(id);
        if (buzzer) {
            try {
                buzzer.osc.stop();
                buzzer.osc.disconnect();
                buzzer.gain.disconnect();
            } catch {
                /* silent */
            }
            this.activeBuzzers.delete(id);
        }
    }

    /**
     * Synthesize authentic electric DC motor sound with realistic spin-up inertia pitch ramp
     */
    startMotorSound(id, { type = "motor-dc", rpm = 12500, voltage = 6.0 } = {}) {
        if (this.activeMotors.has(id)) {
            this.updateMotorSound(id, { rpm, voltage });
            return;
        }

        try {
            const ctx = this.getAudioContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const isGeared = type === "motor-geared" || type === "motor-bo";
            const isBldc = type === "motor-bldc";

            // Target running frequency based on motor mechanics
            const targetFreq = isBldc
                ? Math.min(760, Math.max(150, 150 + ((rpm || 5000) / 22000) * 580))
                : isGeared 
                    ? Math.min(260, Math.max(110, 120 + ((rpm || 200) / 220) * 110))
                    : Math.min(520, Math.max(90, ((rpm || 12500) / 12500) * 310));

            // 1. Primary rotor / brushless stator oscillator
            const osc = ctx.createOscillator();
            osc.type = isBldc ? "sawtooth" : isGeared ? "sawtooth" : "triangle";
            // Start low (slow spin-up) and ramp up smoothly to target frequency
            const startFreq = isBldc ? 65 : isGeared ? 50 : 60;
            osc.frequency.setValueAtTime(startFreq, now);
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, targetFreq), now + 1.25);

            // 2. Sub-harmonic prop/body hum for aerodynamic weight
            const subOsc = ctx.createOscillator();
            subOsc.type = isBldc ? "triangle" : "sine";
            subOsc.frequency.setValueAtTime(startFreq * 0.5, now);
            subOsc.frequency.exponentialRampToValueAtTime(Math.max(10, targetFreq * 0.5), now + 1.25);

            // 3. Lowpass acoustic filter (sweeps open as rotor accelerates)
            const targetCutoff = isBldc ? 1650 : isGeared ? 620 : 950;
            const filter = ctx.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.setValueAtTime(isBldc ? 260 : isGeared ? 180 : 220, now);
            filter.frequency.exponentialRampToValueAtTime(targetCutoff, now + 1.25);
            filter.Q.setValueAtTime(isBldc ? 2.4 : isGeared ? 2.5 : 1.8, now);

            // 4. Smooth Gain Envelope (gradual spin-up volume, pleasant levels)
            const targetGain = isBldc ? 0.024 : isGeared ? 0.032 : 0.038;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0005, now);
            gain.gain.linearRampToValueAtTime(targetGain, now + 0.85);

            // Connect graph
            osc.connect(filter);
            subOsc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            subOsc.start(now);

            this.activeMotors.set(id, { osc, subOsc, filter, gain, targetGain, isGeared, isBldc });
        } catch {
            // Audio policy blocked
        }
    }

    /**
     * Dynamically update motor sound pitch with RPM changes
     */
    updateMotorSound(id, { rpm = 12500, voltage: _voltage = 6.0 } = {}) {
        const motor = this.activeMotors.get(id);
        if (!motor || !this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const targetFreq = motor.isBldc
                ? Math.min(760, Math.max(150, 150 + ((rpm || 5000) / 22000) * 580))
                : motor.isGeared 
                    ? Math.min(260, Math.max(110, 120 + ((rpm || 200) / 220) * 110))
                    : Math.min(520, Math.max(90, ((rpm || 12500) / 12500) * 310));

            motor.osc.frequency.cancelScheduledValues(now);
            motor.osc.frequency.setValueAtTime(Math.max(20, motor.osc.frequency.value), now);
            motor.osc.frequency.exponentialRampToValueAtTime(Math.max(20, targetFreq), now + 0.25);

            motor.subOsc.frequency.cancelScheduledValues(now);
            motor.subOsc.frequency.setValueAtTime(Math.max(10, motor.subOsc.frequency.value), now);
            motor.subOsc.frequency.exponentialRampToValueAtTime(Math.max(10, targetFreq * 0.5), now + 0.25);

            const targetCutoff = motor.isBldc ? Math.min(2100, 480 + (targetFreq * 1.8)) : motor.isGeared ? 620 : 950;
            motor.filter.frequency.cancelScheduledValues(now);
            motor.filter.frequency.setValueAtTime(Math.max(80, motor.filter.frequency.value), now);
            motor.filter.frequency.exponentialRampToValueAtTime(targetCutoff, now + 0.25);
        } catch {
            /* silent */
        }
    }

    /**
     * Stop motor sound with realistic spin-down coasting deceleration
     */
    stopMotorSound(id) {
        const motor = this.activeMotors.get(id);
        if (!motor) return;

        try {
            if (this.ctx) {
                const now = this.ctx.currentTime;
                // Spin-down coasting pitch & filter glide
                motor.osc.frequency.cancelScheduledValues(now);
                motor.osc.frequency.setValueAtTime(Math.max(20, motor.osc.frequency.value), now);
                motor.osc.frequency.exponentialRampToValueAtTime(24, now + 1.45);

                motor.subOsc.frequency.cancelScheduledValues(now);
                motor.subOsc.frequency.setValueAtTime(Math.max(10, motor.subOsc.frequency.value), now);
                motor.subOsc.frequency.exponentialRampToValueAtTime(12, now + 1.45);

                motor.filter.frequency.cancelScheduledValues(now);
                motor.filter.frequency.setValueAtTime(Math.max(80, motor.filter.frequency.value), now);
                motor.filter.frequency.exponentialRampToValueAtTime(130, now + 1.45);

                motor.gain.gain.cancelScheduledValues(now);
                motor.gain.gain.setValueAtTime(Math.max(0.0001, motor.gain.gain.value), now);
                motor.gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

                setTimeout(() => {
                    try {
                        motor.osc.stop();
                        motor.subOsc.stop();
                        motor.osc.disconnect();
                        motor.subOsc.disconnect();
                        motor.filter.disconnect();
                        motor.gain.disconnect();
                    } catch {
                        /* silent */
                    }
                }, 1600);
            }
        } catch {
            /* silent */
        }

        this.activeMotors.delete(id);
    }

    /**
     * Synthesize authentic SG90 nylon gear micro servo rotational whine
     */
    playServoMovement(id, angleDelta = 45) {
        try {
            const nowMs = performance.now();
            if (!this._lastServoAudio) this._lastServoAudio = new Map();
            const lastMs = this._lastServoAudio.get(id) || 0;
            if (nowMs - lastMs < 90) return;
            this._lastServoAudio.set(id, nowMs);

            const ctx = this.getAudioContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const duration = Math.min(0.35, Math.max(0.12, (Math.abs(angleDelta) / 180) * 0.35));

            // High-pitched gear whine oscillator
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(580, now);
            osc.frequency.exponentialRampToValueAtTime(740, now + duration * 0.4);
            osc.frequency.exponentialRampToValueAtTime(520, now + duration);

            filter.type = "bandpass";
            filter.frequency.setValueAtTime(800, now);
            filter.Q.setValueAtTime(2.5, now);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
            gain.gain.linearRampToValueAtTime(0.001, now + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            osc.stop(now + duration);
        } catch {
            /* silent */
        }
    }

    /**
     * Subtle PIR motion trigger / Sonar acoustic ping
     */
    playSensorPing(type = "sonar") {
        try {
            const ctx = this.getAudioContext();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            if (type === "pir") {
                osc.type = "sine";
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.exponentialRampToValueAtTime(1760, now + 0.08);
                gain.gain.setValueAtTime(0.03, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.12);
            } else {
                // Sonar acoustic click
                osc.type = "sine";
                osc.frequency.setValueAtTime(2400, now);
                osc.frequency.exponentialRampToValueAtTime(1200, now + 0.04);
                gain.gain.setValueAtTime(0.02, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.05);
            }
        } catch {
            /* silent */
        }
    }

    /**
     * General UI sound trigger (snap, click, wire, delete, etc.)
     */
    play(soundName = "snap") {
        try {
            const ctx = this.getAudioContext();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            if (soundName === "snap" || soundName === "place") {
                // Crisp subtle breadboard pin insertion / component snap
                osc.type = "sine";
                osc.frequency.setValueAtTime(650, now);
                osc.frequency.exponentialRampToValueAtTime(1400, now + 0.025);
                gain.gain.setValueAtTime(0.045, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.04);
            } else if (soundName === "wire" || soundName === "connect") {
                // Dual chirp tone
                osc.type = "triangle";
                osc.frequency.setValueAtTime(880, now);
                osc.frequency.exponentialRampToValueAtTime(1760, now + 0.035);
                gain.gain.setValueAtTime(0.04, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.05);
            } else if (soundName === "delete") {
                osc.type = "sine";
                osc.frequency.setValueAtTime(420, now);
                osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
                gain.gain.setValueAtTime(0.035, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.07);
            } else {
                // Subtle default UI tick
                osc.type = "sine";
                osc.frequency.setValueAtTime(1000, now);
                gain.gain.setValueAtTime(0.03, now);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.03);
            }
        } catch {
            /* silent fallback if audio blocked */
        }
    }

    stopAll() {
        this.activeBuzzers.forEach((_, id) => this.stopBuzzer(id));
        this.activeMotors.forEach((_, id) => this.stopMotorSound(id));
    }
}

export const soundManager = new SoundManager();
