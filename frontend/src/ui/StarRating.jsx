export default function StarRating({ value, onChange, readonly = false, size = 24 }) {
  const stars = [1, 2, 3, 4, 5];
  return (
    <div className="flex items-center gap-1">
      {stars.map((s) => (
        <button
          key={s}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(s)}
          style={{ fontSize: size }}
          className={`leading-none transition-transform ${!readonly && "hover:scale-110 cursor-pointer"} ${
            s <= value ? "text-amber-400" : "text-stone-300"
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
