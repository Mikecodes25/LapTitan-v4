from time import sleep
from pyaccsharedmemory import accSharedMemory

def main():
    asm = accSharedMemory()

    try:
        for i in range(20):
            sm = asm.read_shared_memory()
            if sm is None:
                print("No shared memory (sm is None) – ACC not visible yet")
            else:
                # Some versions expose Physics, others physics – handle both.
                physics = getattr(sm, "Physics", getattr(sm, "physics", None))
                if physics is None:
                    print("Got shared memory, but no Physics/physics block")
                else:
                    speed = getattr(physics, "speedKmh",
                            getattr(physics, "speed_kmh", 0.0))
                    rpm = getattr(physics, "rpms", getattr(physics, "rpm", 0.0))
                    gear = getattr(physics, "gear", 0)
                    gas = getattr(physics, "gas", 0.0)
                    brake = getattr(physics, "brake", 0.0)

                    print(
                        f"speed={speed:.1f} km/h, rpm={rpm:.0f}, "
                        f"gear={gear}, gas={gas:.2f}, brake={brake:.2f}"
                    )

            sleep(0.5)

    finally:
        asm.close()
        print("Closed ACC shared memory handle")

if __name__ == "__main__":
    main()
