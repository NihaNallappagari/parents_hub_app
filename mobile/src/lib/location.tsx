import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import * as Location from "expo-location";
import type { Coords } from "./api";

type Status = "checking" | "granted" | "denied";

interface LocationState {
  coords: Coords | null;
  status: Status;
  refresh: () => Promise<void>;
}

const LocationContext = createContext<LocationState | null>(null);

/**
 * The phone's current position, used to show requests near where the parent is right
 * now. Without permission the server falls back to the home address from signup.
 * Balanced accuracy is enough at the 5–50 mile scale and is easier on the battery.
 */
export function LocationProvider({ children }: { children: ReactNode }) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [status, setStatus] = useState<Status>("checking");

  const refresh = useCallback(async () => {
    const result = await readLocation((c) => setCoords(c));
    setStatus(result);
  }, []);

  useEffect(() => {
    let active = true;
    readLocation((c) => active && setCoords(c)).then((result) => active && setStatus(result));
    return () => {
      active = false;
    };
  }, []);

  return <LocationContext.Provider value={{ coords, status, refresh }}>{children}</LocationContext.Provider>;
}

/** Asks for permission and reports positions to `onCoords`: the last known one right away, then a fresh fix. */
async function readLocation(onCoords: (c: Coords) => void): Promise<Status> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return "denied";
    const last = await Location.getLastKnownPositionAsync();
    if (last) onCoords({ lat: last.coords.latitude, lng: last.coords.longitude });
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    onCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    return "granted";
  } catch {
    return "denied";
  }
}

export function useLocation(): LocationState {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocation must be used inside LocationProvider");
  return ctx;
}
