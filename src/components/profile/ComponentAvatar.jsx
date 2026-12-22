import { useState, useEffect } from "react";
import SmallComponent from "../workspace/components/SmallComponent";
import "./ComponentAvatar.css";

const AVATAR_STORAGE_KEY = "twinlab_profile_component_avatar_v1";
const AVATAR_EVENT = "twinlab:profile_avatar_changed";

export const COMPONENT_AVATARS = [
  { id: "led", label: "Red LED", type: "led", props: { color: "#ef4444", simState: { isLit: true } }, scale: 0.68, offsetY: 5 },
  { id: "resistor", label: "Resistor", type: "resistor", props: { resistance: 330 }, scale: 0.54, offsetY: 0 },
  { id: "capacitor", label: "Capacitor", type: "capacitor-electrolytic", props: { capacitance: "470uF" }, scale: 0.52, offsetY: 6 },
  { id: "diode", label: "1N4007 Diode", type: "diode-1n4007", props: {}, scale: 0.54, offsetY: 0 },
  { id: "neopixel", label: "NeoPixel Ring", type: "neopixel-ring", props: {}, scale: 0.42, offsetY: 0 },
  { id: "inductor", label: "Inductor", type: "inductor", props: {}, scale: 0.5, offsetY: 0 },
  { id: "pot", label: "Potentiometer", type: "potentiometer", props: { wiperValue: 0.65 }, scale: 0.46, offsetY: 2 },
  { id: "motor", label: "DC Motor", type: "motor-dc", props: {}, scale: 0.42, offsetY: 0 },
  { id: "relay", label: "SPDT Relay", type: "relay-spdt", props: {}, scale: 0.44, offsetY: 0 },
];

export function getSavedComponentAvatar() {
  try {
    return localStorage.getItem(AVATAR_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveComponentAvatar(avatarId) {
  try {
    if (avatarId) {
      localStorage.setItem(AVATAR_STORAGE_KEY, avatarId);
    } else {
      localStorage.removeItem(AVATAR_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(AVATAR_EVENT, { detail: avatarId || "" }));
}

export function useComponentAvatar() {
  const [avatarId, setAvatarId] = useState(() => getSavedComponentAvatar());

  useEffect(() => {
    const onChange = (e) => {
      setAvatarId(e?.detail ?? getSavedComponentAvatar());
    };
    window.addEventListener(AVATAR_EVENT, onChange);
    return () => window.removeEventListener(AVATAR_EVENT, onChange);
  }, []);

  return avatarId;
}

export function ComponentAvatar({ avatarId, size = 36 }) {
  const preset = COMPONENT_AVATARS.find((c) => c.id === avatarId);
  if (!preset) return null;

  const ratio = size / 44;
  return (
    <div
      className="comp-avatar-wrap"
      style={{ width: size, height: size }}
      aria-label={preset.label}
    >
      <div
        className="comp-avatar-inner"
        style={{
          transform: `translate(${(preset.offsetX || 0) * ratio}px, ${(preset.offsetY || 0) * ratio}px) scale(${preset.scale * ratio})`
        }}
      >
        <SmallComponent
          id={`avatar-${preset.id}`}
          type={preset.type}
          x={0}
          y={0}
          rotation={0}
          isSelected={false}
          isWireMode={false}
          {...preset.props}
        />
      </div>
    </div>
  );
}
