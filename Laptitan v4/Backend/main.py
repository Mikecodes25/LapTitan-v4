from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import irsdk
from pyaccsharedmemory import accSharedMemory

app = FastAPI(title="LapTitan V4 Telemetry")

# Allow Electron/React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------
# Shared instances
# -------------------------------------------------------------------

ir = irsdk.IRSDK()              # iRacing SDK
acc_asm = accSharedMemory()     # ACC shared memory reader


# -------------------------------------------------------------------
# iRacing telemetry
# -------------------------------------------------------------------
def read_iracing() -> Optional[dict]:
    try:
        if not ir.is_initialized:
            ir.startup()

        if not ir.is_connected:
            ir.startup()
            if not ir.is_connected:
                return None

        ir.freeze_var_buffer_latest()

        speed_ms = float(ir["Speed"])
        speed_kph = speed_ms * 3.6

        rpm = float(ir["RPM"])
        gear = int(ir["Gear"])
        throttle = float(ir["Throttle"])
        brake = float(ir["Brake"])

        return {
            "source": "iracing",
            "speed": speed_kph,
            "rpm": rpm,
            "gear": gear,
            "throttle": throttle,
            "brake": brake,
        }
    except Exception as e:
        print(f"[iRacing] telemetry error: {e!r}")
        return None


# -------------------------------------------------------------------
# ACC telemetry (same style as acc_test.py)
# -------------------------------------------------------------------
def read_acc() -> Optional[dict]:
    """
    Read one telemetry snapshot from Assetto Corsa Competizione.
    """
    try:
        sm = acc_asm.read_shared_memory()
        if sm is None:
            # Game not on track yet or memory not visible
            return None

        # Some versions expose Physics, others physics – handle both.
        physics = getattr(sm, "Physics", getattr(sm, "physics", None))
        if physics is None:
            return None

        speed_kph = float(
            getattr(physics, "speedKmh", getattr(physics, "speed_kmh", 0.0))
        )
        rpm = float(getattr(physics, "rpms", getattr(physics, "rpm", 0.0)))
        gear = int(getattr(physics, "gear", 0))
        throttle = float(getattr(physics, "gas", 0.0))
        brake = float(getattr(physics, "brake", 0.0))

        return {
            "source": "acc",
            "speed": speed_kph,
            "rpm": rpm,
            "gear": gear,
            "throttle": throttle,
            "brake": brake,
        }
    except Exception as e:
        print(f"[ACC] telemetry error: {e!r}")
        return None


# -------------------------------------------------------------------
# API endpoints
# -------------------------------------------------------------------


@app.get("/")
async def root():
    return "LapTitan V4 backend is running"


@app.get("/telemetry")
async def get_telemetry():
    """
    Main endpoint the Electron app calls.
    Order: iRacing, then ACC, fallback to zeros.
    """
    data = read_iracing()
    if data is None:
        data = read_acc()

    if data is None:
        data = {
            "source": "none",
            "speed": 0.0,
            "rpm": 0.0,
            "gear": 0,
            "throttle": 0.0,
            "brake": 0.0,
        }

    return data


@app.get("/debug/acc")
async def debug_acc():
    """
    Direct ACC-only debug endpoint.
    """
    data = read_acc()
    return data or {
        "detail": "No ACC data (game not running on track or shared memory unavailable)"
    }
