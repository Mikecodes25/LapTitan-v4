// src/components/TelemetryDashboard.jsx
import React from "react";
import { useTelemetry } from "../hooks/useTelemetry";
import { useCoach } from "../hooks/useCoach";
import "./dashboard.css";

function formatLapTime(ms) {
  if (!ms || ms <= 0) return "--:--.---";
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toFixed(3).padStart(6, "0")}`;
}

export function TelemetryDashboard({
  overlayVisible,
  onToggleOverlay,
  coachEnabled,
  onToggleCoach,
}) {
  const { data, connected, lastError } = useTelemetry("acc");

  const speed = data?.speed_kmh ?? 0;
  const rpm = data?.rpm ?? 0;
  const gear = data?.gear ?? 0;
  const throttle = (data?.throttle ?? 0) * 100;
  const brake = (data?.brake ?? 0) * 100;
  const lap = data?.lap ?? 0;
  const lapTimeMs = data?.lap_time_ms ?? 0;
  const sector = data?.sector ?? 0;
  const delta = data?.delta ?? 0;

  const lapTime = formatLapTime(lapTimeMs);
  const deltaText =
    isNaN(delta) ? "--.--" : `${delta > 0 ? "+" : ""}${delta.toFixed(3)}`;
  const deltaPositive = delta > 0;

  // 🔊 Hook: run coach logic
  useCoach({ data, enabled: coachEnabled });

  return (
    <div className="dash-root">
      <header className="dash-header">
        <div>
          <h1>LapTitan V4 Telemetry</h1>
          <p>ACC live session overview</p>
        </div>

        <div className="dash-header-right">
          {/* Coach toggle */}
          <button
            className={
              "overlay-toggle-btn " +
              (coachEnabled ? "overlay-toggle-on" : "")
            }
            type="button"
            onClick={onToggleCoach}
          >
            {coachEnabled ? "Coach: On" : "Coach: Off"}
          </button>

          {/* Overlay toggle */}
          <button
            className={
              "overlay-toggle-btn " +
              (overlayVisible ? "overlay-toggle-on" : "")
            }
            type="button"
            onClick={onToggleOverlay}
          >
            {overlayVisible ? "Hide overlay" : "Overlay"}
          </button>

          <div className={`status-pill ${connected ? "online" : "offline"}`}>
            <span className="status-dot" />
            {connected ? "LIVE" : "OFFLINE"}
          </div>
        </div>
      </header>

      {lastError && <p className="dash-error">Error: {lastError}</p>}

      <main className="dash-grid">
        {/* SPEED */}
        <section className="card card-big">
          <div className="card-label">Speed</div>
          <div className="card-main-number">
            {speed.toFixed(0)} <span className="unit">km/h</span>
          </div>
          <div className="card-sub">Current vehicle speed</div>
        </section>

        {/* RPM + GEAR */}
        <section className="card card-big">
          <div className="card-row">
            <div>
              <div className="card-label">RPM</div>
              <div className="card-main-number">{rpm.toFixed(0)}</div>
              <div className="card-sub">Engine revs</div>
            </div>
            <div className="gear-badge">
              <div className="card-label">Gear</div>
              <div className="gear-value">{gear || "-"}</div>
            </div>
          </div>
          <div className="rpm-bar-outer">
            <div
              className="rpm-bar-inner"
              style={{
                width: `${Math.min(100, (rpm / 8000) * 100)}%`,
              }}
            />
          </div>
        </section>

        {/* PEDALS */}
        <section className="card card-wide">
          <div className="card-label">Pedals</div>
          <div className="pedals">
            <div className="pedal">
              <div className="pedal-label">Throttle</div>
              <div className="pedal-bar">
                <div
                  className="pedal-fill throttle"
                  style={{
                    width: `${Math.max(0, Math.min(100, throttle))}%`,
                  }}
                />
              </div>
            </div>
            <div className="pedal">
              <div className="pedal-label">Brake</div>
              <div className="pedal-bar">
                <div
                  className="pedal-fill brake"
                  style={{
                    width: `${Math.max(0, Math.min(100, brake))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* LAP SUMMARY */}
        <section className="card">
          <div className="card-label">Lap</div>
          <div className="card-main-number">#{lap}</div>
          <div className="card-sub">Sector {sector || "-"}</div>
          <div className="card-chip">Current lap time: {lapTime}</div>
        </section>

        {/* DELTA vs BEST */}
        <section className="card">
          <div className="card-label">Delta vs Best</div>
          <div
            className={
              "delta-value " +
              (deltaPositive ? "delta-slower" : "delta-faster")
            }
          >
            {deltaText}
          </div>
          <div className="card-sub">Negative = faster</div>
        </section>

        {/* PLACEHOLDER CHART / EXTRA CARD */}
        <section className="card card-wide fake-chart">
          <div className="card-label">Session pace trend</div>
          <div className="chart-placeholder">
            <span>Chart / history can go here later</span>
          </div>
        </section>
      </main>
    </div>
  );
}
