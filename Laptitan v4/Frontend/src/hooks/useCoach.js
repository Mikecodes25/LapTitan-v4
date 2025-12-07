// src/hooks/useCoach.js
import { useEffect, useRef } from "react";

// Simple wrapper around browser text-to-speech
function speak(text) {
  if (typeof window === "undefined") return;
  if (!("speechSynthesis" in window)) {
    console.warn("Speech synthesis not supported in this browser.");
    return;
  }

  // Cancel any queued stuff if it's spammy
  window.speechSynthesis.cancel();

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "en-US";
  utter.rate = 1.05; // a bit quicker than normal
  utter.pitch = 1.0;

  window.speechSynthesis.speak(utter);
}

/**
 * useCoach
 * - watches telemetry
 * - occasionally speaks hints if enabled
 */
export function useCoach({ data, enabled }) {
  const lastHintRef = useRef({ time: 0, text: "" });

  useEffect(() => {
    if (!enabled || !data) return;
    if (typeof window === "undefined") return;

    const now = performance.now();
    const minGapMs = 7000; // min 7s between hints

    // Too soon since last hint? bail.
    if (now - lastHintRef.current.time < minGapMs) return;

    const speed = data.speed_kmh ?? 0;
    const throttle = data.throttle ?? 0; // 0–1
    const brake = data.brake ?? 0;       // 0–1
    const delta = data.delta ?? 0;       // seconds (+ slower, - faster)

    let message = null;

    // === SIMPLE COACHING RULES (v1) ===

    // 1) Coasting (high speed, neither braking nor accelerating)
    if (speed > 90 && throttle < 0.15 && brake < 0.05) {
      message =
        "You're coasting on the straight. Either brake later or commit to throttle earlier.";
    }

    // 2) Over-braking (full brake while speed still high)
    else if (speed > 120 && brake > 0.95) {
      message =
        "Very heavy braking. Make sure the car is straight before you stomp the brakes that hard.";
    }

    // 3) Weak exits (low throttle, losing time)
    else if (speed > 70 && throttle < 0.4 && delta > 0.3) {
      message =
        "You're losing time on corner exit. Try to trust the grip and get back to full throttle sooner.";
    }

    // 4) Good exits (full throttle and gaining)
    else if (throttle > 0.9 && brake < 0.05 && delta < -0.1 && speed > 80) {
      message =
        "Nice exit, you're gaining time here. Keep that throttle commitment and smooth steering.";
    }

    // If no rule triggered, do nothing
    if (!message) return;

    // Don't repeat the exact same phrase back-to-back
    if (message === lastHintRef.current.text) return;

    lastHintRef.current = { time: now, text: message };
    speak(message);
  }, [data, enabled]);
}
