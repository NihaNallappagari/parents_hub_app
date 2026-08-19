// Client-side convenience only — the backend independently geocodes the full
// address server-side and rejects registration if it can't verify it. This
// just autofills city/state from a ZIP so the user doesn't type them.
export async function lookupZip(zip) {
  if (!/^\d{5}$/.test(zip)) return null;
  try {
    const res = await fetch(`https://api.zippopotam.us/us/${zip}`);
    if (!res.ok) return null;
    const data = await res.json();
    const place = data.places?.[0];
    if (!place) return null;
    return { city: place["place name"], state: place["state abbreviation"] };
  } catch {
    return null;
  }
}
