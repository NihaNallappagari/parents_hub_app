// Deterministic user id -> {bg, ring} pair so the same person always renders
// with the same avatar color across the app, without persisting anything.
const PALETTE = [
  { bg: "bg-accent-100", ring: "ring-accent-300", text: "text-accent-800" },
  { bg: "bg-rose-100", ring: "ring-rose-300", text: "text-rose-800" },
  { bg: "bg-amber-100", ring: "ring-amber-300", text: "text-amber-800" },
  { bg: "bg-teal-100", ring: "ring-teal-300", text: "text-teal-800" },
  { bg: "bg-violet-100", ring: "ring-violet-300", text: "text-violet-800" },
  { bg: "bg-sky-100", ring: "ring-sky-300", text: "text-sky-800" },
  { bg: "bg-emerald-100", ring: "ring-emerald-300", text: "text-emerald-800" },
  { bg: "bg-fuchsia-100", ring: "ring-fuchsia-300", text: "text-fuchsia-800" },
];

export function avatarColor(id) {
  if (!id) return PALETTE[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}
