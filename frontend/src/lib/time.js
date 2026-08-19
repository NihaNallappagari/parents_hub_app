export function timeAgo(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function hoursLeft(expiresAt) {
  return Math.max(0, Math.floor((expiresAt - Date.now()) / 3600000));
}

export function timeLeft(expiresAt) {
  const h = hoursLeft(expiresAt);
  if (h < 24) return `${h}h remaining`;
  const d = Math.floor(h / 24);
  const rem = h % 24;
  return rem === 0 ? `${d}d remaining` : `${d}d ${rem}h remaining`;
}
