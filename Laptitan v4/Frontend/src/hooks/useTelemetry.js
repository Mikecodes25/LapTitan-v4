// src/hooks/useTelemetry.js
import { useEffect, useRef, useState } from "react";

export function useTelemetry(sim = "acc") {
  const [data, setData] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastError, setLastError] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    const url = `ws://localhost:8000/ws/telemetry?sim=${encodeURIComponent(
      sim
    )}`;

    setConnected(false);
    setLastError(null);

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        setData(parsed);          // REAL telemetry
        setLastError(null);       // ✅ clear any previous error
      } catch (e) {
        console.error("Bad telemetry payload", e);
        setLastError("Bad telemetry payload");
      }
    };

    ws.onerror = () => setLastError("WebSocket error");
    ws.onclose = () => setConnected(false);

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [sim]);

  return { data, connected, lastError };
}
