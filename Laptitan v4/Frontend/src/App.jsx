// Frontend/src/App.jsx

import React, { useEffect, useMemo, useState } from 'react';
import './App.css';

const TELEMETRY_URL = 'http://127.0.0.1:8010/telemetry';
const MAX_POINTS = 120;
const POLL_INTERVAL_MS = 200;

const isOverlayWindow =
  typeof window !== 'undefined' &&
  window.electronAPI &&
  window.electronAPI.isOverlay;

// -------- Telemetry hooks --------

function mapTelemetry(raw) {
  if (!raw) return null;

  const speed =
    raw.speed ??
    raw.speedKph ??
    raw.speed_kph ??
    raw.Speed ??
    raw.SpeedKph ??
    0;

  const rpm = raw.rpm ?? raw.RPM ?? 0;
  const gear = raw.gear ?? raw.Gear ?? 0;
  const throttle = raw.throttle ?? raw.Throttle ?? 0;
  const brake = raw.brake ?? raw.Brake ?? 0;
  const source = raw.source ?? 'none';

  return {
    t: Date.now(),
    source,
    speed,
    rpm,
    gear,
    throttle,
    brake,
  };
}

function useTelemetry() {
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    let mounted = true;
    let intervalId;

    const fetchTelemetry = async () => {
      try {
        const res = await fetch(TELEMETRY_URL, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const json = await res.json();
        if (!mounted) return;

        const mapped = mapTelemetry(json);
        if (!mapped) return;

        setHistory((prev) => {
          const next = [...prev, mapped];
          if (next.length > MAX_POINTS) next.splice(0, next.length - MAX_POINTS);
          return next;
        });

        setStatus('live');
      } catch (err) {
        console.error('Telemetry fetch error:', err);
        if (!mounted) return;
        setStatus((prev) => (prev === 'connecting' ? 'connecting' : 'error'));
      }
    };

    fetchTelemetry();
    intervalId = window.setInterval(fetchTelemetry, POLL_INTERVAL_MS);

    return () => {
      mounted = false;
      if (intervalId) window.clearInterval(intervalId);
    };
  }, []);

  const latest = history.length ? history[history.length - 1] : null;

  return { history, latest, status };
}

function useOverlayPaths(history) {
  return useMemo(() => {
    if (!history || history.length < 2) return {};

    const n = history.length;
    const width = 100;
    const height = 100;

    const keys = ['throttle', 'brake'];
    const paths = {};

    keys.forEach((key) => {
      let max = 0;
      history.forEach((row) => {
        const val = row[key] * 100;
        if (val > max) max = val;
      });

      if (!max) {
        paths[key] = '';
        return;
      }

      let d = '';
      history.forEach((row, i) => {
        const val = row[key] * 100;
        const x = (i / (n - 1)) * width;
        const y = height - (val / max) * height;
        d += i === 0 ? `M ${x},${y}` : ` L ${x},${y}`;
      });

      paths[key] = d;
    });

    return paths;
  }, [history]);
}

// -------- Shared components --------

function Titlebar() {
  const handleMinimize = () => {
    window.electronAPI?.windowMinimize?.();
  };

  const handleMaximize = () => {
    window.electronAPI?.windowMaximize?.();
  };

  const handleClose = () => {
    window.electronAPI?.windowClose?.();
  };

  return (
    <div className="lt-titlebar">
      <div className="lt-titlebar-left">
        <div className="lt-logo-orb">LT</div>
        <div className="lt-title-text">
          <div className="lt-title-main">LapTitan V4</div>
          <div className="lt-title-sub">Telemetry Control Center</div>
        </div>
      </div>
      <div className="lt-titlebar-controls">
        <button className="win-btn win-btn-min" onClick={handleMinimize}>
          &#8211;
        </button>
        <button className="win-btn win-btn-max" onClick={handleMaximize}>
          &#9633;
        </button>
        <button className="win-btn win-btn-close" onClick={handleClose}>
          &#10005;
        </button>
      </div>
    </div>
  );
}

function Sidebar({ active, onChange }) {
  const items = [
    { key: 'laps', label: 'Lap Sessions' },
    { key: 'logs', label: 'Logs' },
    { key: 'setups', label: 'Setups' },
    { key: 'coach', label: 'AI Coach' },
  ];

  return (
    <aside className="lt-sidebar">
      <div className="sidebar-section-label">NAVIGATION</div>
      <nav className="sidebar-nav">
        {items.map((item) => (
          <button
            key={item.key}
            className={
              'sidebar-item ' + (active === item.key ? 'sidebar-item-active' : '')
            }
            onClick={() => onChange(item.key)}
          >
            <span className="sidebar-item-indicator" />
            <span className="sidebar-item-label">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="build-pill">
          <span className="build-label">Build</span>
          <span className="build-value">v4.0.0-gold</span>
        </div>
      </div>
    </aside>
  );
}

/* ---------- CHANGED COMPONENT ---------- */
function GaugeCard({ title, unit, value, pct, accent }) {
  const clampedPct = Math.max(0, Math.min(1, pct ?? 0));
  const widthStyle = { width: `${clampedPct * 100}%` };

  // If value is numeric, round & format. If it's a string ("N", "R"), show as-is.
  let displayValue;
  if (typeof value === 'number') {
    displayValue = Math.round(value).toLocaleString();
  } else if (typeof value === 'string') {
    displayValue = value;
  } else {
    displayValue = '–';
  }

  return (
    <div className="gauge-card">
      <div className="gauge-header">
        <div className="gauge-title">{title}</div>
        <div className="gauge-unit">{unit}</div>
      </div>
      <div className="gauge-value-row">
        <div className="gauge-value">{displayValue}</div>
      </div>
      <div className="gauge-bar">
        <div className={`gauge-bar-fill gauge-bar-${accent}`} style={widthStyle} />
      </div>
    </div>
  );
}
/* ---------- END CHANGED COMPONENT ---------- */

function StatusChip({ status, source }) {
  let text = '';
  if (status === 'connecting') text = 'Connecting…';
  else if (status === 'live') text = `Telemetry live (${source || 'unknown'})`;
  else text = 'Telemetry error';

  return <span className={`status-chip status-${status}`}>{text}</span>;
}

function LapsView({ latest, status, onOpenOverlay }) {
  const speed = latest?.speed ?? 0;
  const rpm = latest?.rpm ?? 0;
  const gear = latest?.gear ?? 0;
  const source = latest?.source ?? 'none';

  const speedPct = speed / 320; // assume 320km/h max
  const rpmPct = rpm / 9000; // assume 9k rpm max
  const gearPct = (gear + 1) / 9; // -1..7

  return (
    <div className="main-content">
      <div className="main-header-row">
        <div>
          <h1 className="main-title">Lap Sessions</h1>
          <p className="main-subtitle">
            Live feed from your sim, rendered in gold. Use the overlay to keep
            speed, RPM &amp; inputs visible on top of the game.
          </p>
        </div>
        <div className="main-header-right">
          <StatusChip status={status} source={source} />
          <button className="primary-btn" onClick={onOpenOverlay}>
            Open Telemetry Overlay
          </button>
        </div>
      </div>

      <div className="gauge-grid">
        <GaugeCard
          title="Speed"
          unit="km/h"
          value={speed}
          pct={speedPct}
          accent="speed"
        />
        <GaugeCard
          title="RPM"
          unit="rpm"
          value={rpm}
          pct={rpmPct}
          accent="rpm"
        />
        <GaugeCard
          title="Gear"
          unit=""
          value={gear === -1 ? 'R' : gear === 0 ? 'N' : gear}
          pct={gearPct}
          accent="gear"
        />
      </div>

      <div className="info-row">
        <div className="info-card">
          <div className="info-title">How to use</div>
          <p className="info-text">
            Keep this dashboard on a second screen for full detail, and pop out
            the overlay to place a compact speed / gear / input bar directly on
            top of ACC or iRacing.
          </p>
        </div>
        <div className="info-card">
          <div className="info-title">Overlay contents</div>
          <p className="info-text">
            The overlay shows speed, gear and a live graph of throttle (green)
            and brake (red), updating at ~5 Hz for smooth but lightweight
            motion.
          </p>
        </div>
      </div>
    </div>
  );
}

function LogsView() {
  return (
    <div className="main-content">
      <div className="main-header-row">
        <div>
          <h1 className="main-title">Logs</h1>
          <p className="main-subtitle">
            Lap-by-lap export and event logging will live here.
          </p>
        </div>
      </div>
      <div className="placeholder-card">
        Coming soon: stint history, stints comparison and export tools.
      </div>
    </div>
  );
}

function SetupsView() {
  return (
    <div className="main-content">
      <div className="main-header-row">
        <div>
          <h1 className="main-title">Setups</h1>
          <p className="main-subtitle">
            Organize and version your setups per car and track.
          </p>
        </div>
      </div>
      <div className="placeholder-card">
        Future: setup library, version diffs, and AI recommendations.
      </div>
    </div>
  );
}

function AICoachView() {
  return (
    <div className="main-content">
      <div className="main-header-row">
        <div>
          <h1 className="main-title">AI Coach</h1>
          <p className="main-subtitle">
            Ask questions about your laps and get targeted feedback.
          </p>
        </div>
      </div>

      <div className="ai-panel">
        <div className="ai-messages">
          <div className="ai-message ai-message-bot">
            <div className="ai-message-label">Coach</div>
            <div className="ai-message-text">
              Try asking:{' '}
              <span className="mono">
                &quot;Where am I losing time in sector 3 at Silverstone?&quot;
              </span>
            </div>
          </div>
        </div>
        <form
          className="ai-input-row"
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <input
            className="ai-input"
            placeholder="Type a question for the AI coach…"
          />
          <button className="primary-btn" type="submit">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

// -------- Overlay view (Track-Titan style) --------

function OverlayView({ latest, status, paths }) {
  const speed = latest?.speed ?? 0;
  const gear = latest?.gear ?? 0;

  const handleClose = () => {
    if (window.electronAPI?.closeOverlay) {
      window.electronAPI.closeOverlay();
    } else {
      window.close();
    }
  };

  return (
    <div className="overlay-root">
      <div className="overlay-panel">
        <div className="overlay-drag-bar">
          <span className="overlay-label">LapTitan Overlay</span>
          <div className="overlay-right">
            <span className={`overlay-dot status-${status}`} />
            <button
              className="overlay-close-btn"
              type="button"
              onClick={handleClose}
            >
              ×
            </button>
          </div>
        </div>

        <div className="overlay-body">
          <div className="overlay-metrics">
            <div className="overlay-speed">
              {Math.round(speed)}
              <span className="overlay-unit">km/h</span>
            </div>
            <div className="overlay-gear">
              {gear === -1 ? 'R' : gear === 0 ? 'N' : gear}
            </div>
          </div>

          <div className="overlay-chart">
            {paths.throttle || paths.brake ? (
              <svg
                className="overlay-chart-svg"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                {[0, 25, 50, 75, 100].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    x2="100"
                    y1={y}
                    y2={y}
                    className="overlay-grid-line"
                  />
                ))}
                {paths.throttle && (
                  <path
                    d={paths.throttle}
                    className="overlay-line overlay-line-throttle"
                    fill="none"
                  />
                )}
                {paths.brake && (
                  <path
                    d={paths.brake}
                    className="overlay-line overlay-line-brake"
                    fill="none"
                  />
                )}
              </svg>
            ) : (
              <div className="overlay-empty">Waiting for telemetry…</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// -------- Main dashboard shell --------

function DashboardApp() {
  const { history, latest, status } = useTelemetry();
  const [activeTab, setActiveTab] = useState('laps');

  const overlayPaths = useOverlayPaths(history);

  const handleOpenOverlay = () => {
    window.electronAPI?.openOverlay?.();
  };

  let content = null;
  if (activeTab === 'laps') {
    content = (
      <LapsView
        latest={latest}
        status={status}
        onOpenOverlay={handleOpenOverlay}
      />
    );
  } else if (activeTab === 'logs') {
    content = <LogsView />;
  } else if (activeTab === 'setups') {
    content = <SetupsView />;
  } else if (activeTab === 'coach') {
    content = <AICoachView />;
  }

  return (
    <div className="lt-root">
      <Titlebar />
      <div className="lt-body">
        <Sidebar active={activeTab} onChange={setActiveTab} />
        {content}
      </div>
    </div>
  );
}

// -------- Root App --------

function App() {
  const { history, latest, status } = useTelemetry();
  const overlayPaths = useOverlayPaths(history);

  if (isOverlayWindow) {
    return (
      <OverlayView latest={latest} status={status} paths={overlayPaths} />
    );
  }

  return <DashboardApp />;
}

export default App;
