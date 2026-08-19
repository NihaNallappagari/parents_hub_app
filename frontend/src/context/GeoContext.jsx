import { createContext, useContext, useEffect, useState, useCallback } from "react";

const GeoContext = createContext(null);

export function GeoProvider({ children }) {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState("prompt"); // 'prompt' | 'granted' | 'denied' | 'unsupported'

  const request = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("unsupported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus("granted");
      },
      () => setStatus("denied"),
      { timeout: 8000 }
    );
  }, []);

  useEffect(() => {
    request();
  }, [request]);

  const usingFallback = status === "denied" || status === "unsupported";

  return (
    <GeoContext.Provider value={{ coords, status, usingFallback, requestAgain: request }}>
      {children}
    </GeoContext.Provider>
  );
}

export function useGeo() {
  const ctx = useContext(GeoContext);
  if (!ctx) throw new Error("useGeo must be used within GeoProvider");
  return ctx;
}
