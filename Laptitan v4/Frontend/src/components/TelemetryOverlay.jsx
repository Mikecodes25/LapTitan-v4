// src/components/TelemetryOverlay.jsx
import React, { useEffect, useRef, useState } from "react";
import { useTelemetry } from "../hooks/useTelemetry";
import "./overlay.css";

function formatNumber(n, digits = 0) {
  if (n == null || isNaN(n)) return "--";
  return n.toFixed(digits);
}

export function TelemetryOverlay({ sim = "acc" }) {
  const { data, connected } = useTelemetry(sim);

  const speed = data?.speed_kmh ?? 0;
  const rpm = data?.rpm ?? 0;
  const gear = data?.gear ?? 0;
  const throttle = (data?.throttle ?? 0) * 100;
  const brake = (data?.brake ?? 0) * 100;

  // ----- Dragging state -----
  const [position, setPosition] = useState(() => ({
    x: window.innerWidth / 2 - 260, // center-ish
    y: window.innerHeight - 170, // near bottom
  }));
  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  const handleMouseDown = (e) => {
    e.preventDefault();
    setDragging(true);
    dragOffset.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
  };

  useEffect(() => {
    const handleMove = (e) => {
      if (!dragging) return;
      setPosition({
        x: e.clientX - dragOffset.current.x,
        y: e.clientY - dragOffset.current.y,
      });
    };

    const handleUp = () => setDragging(false);

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [dragging]);

  return (
    <div
      className="overlay-root"
      style={{ left: position.x, top: position.y }}
    >
      <div
        className={`overlay-shell ${dragging ? "dragging" : ""}`}
        onMouseDown={handleMouseDown}
      >
        {/* LEFT: speed */}
        <div className="overlay-section overlay-speed">
          <div className="overlay-label">Speed</div>
          <div className="overlay-speed-value">
            {formatNumber(speed, 0)}
            <span className="overlay-unit">km/h</span>
          </div>
        </div>

        {/* CENTER: gear */}
        <div className="overlay-section overlay-gear-block">
          <div className="overlay-label">Gear</div>
          <div className="overlay-gear">{gear || "-"}</div>
        </div>

        {/* RIGHT TOP: RPM bar */}
        <div className="overlay-section overlay-rpm-block">
          <div className="overlay-label">RPM</div>
          <div className="overlay-rpm-row">
            <div className="overlay-rpm-number">
              {formatNumber(rpm, 0)}
            </div>
            <div className="overlay-rpm-bar">
              <div
                className="overlay-rpm-fill"
                style={{
                  width: `${Math.min(100, (rpm / 8000) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* BOTTOM: pedals */}
        <div className="overlay-bottom-row">
          <div className="overlay-pedal">
            <div className="overlay-pedal-label">Throttle</div>
            <div className="overlay-pedal-bar">
              <div
                className="overlay-pedal-fill throttle"
                style={{
                  width: `${Math.max(0, Math.min(100, throttle))}%`,
                }}
              />
            </div>
          </div>
          <div className="overlay-pedal">
            <div className="overlay-pedal-label">Brake</div>
            <div className="overlay-pedal-bar">
              <div
                className="overlay-pedal-fill brake"
                style={{
                  width: `${Math.max(0, Math.min(100, brake))}%`,
                }}
              />
            </div>
          </div>

          <div className="overlay-status">
            <span
              className={
                "overlay-status-dot " + (connected ? "online" : "offline")
              }
            />
            <span className="overlay-status-text">
              {connected ? "LIVE" : "OFF"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
