import { avatarColor } from "../lib/avatarColor";

const SIZES = {
  sm: { box: "w-8 h-8", text: "text-base" },
  md: { box: "w-11 h-11", text: "text-2xl" },
  lg: { box: "w-16 h-16", text: "text-3xl" },
  xl: { box: "w-20 h-20", text: "text-4xl" },
};

export default function Avatar({ user, size = "md", ring = true, className = "", onClick }) {
  const { box, text } = SIZES[size] || SIZES.md;
  const { bg, ring: ringColor } = avatarColor(user?.id);
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      onClick={onClick}
      className={`${box} ${bg} rounded-full flex items-center justify-center shrink-0
        ${ring ? `ring-2 ${ringColor}` : ""} ${onClick ? "hover:opacity-80 transition cursor-pointer" : ""} ${className}`}
    >
      <span className={text} style={{ lineHeight: 1 }}>
        {user?.profile_picture || "👤"}
      </span>
    </Tag>
  );
}
