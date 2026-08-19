import { forwardRef } from "react";

const Input = forwardRef(function Input({ label, error, className = "", ...props }, ref) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-semibold text-stone-700 mb-1.5">{label}</span>}
      <input
        ref={ref}
        className={`w-full px-4 py-2.5 bg-white border rounded-lg text-sm text-stone-900 placeholder:text-stone-400
          outline-none transition focus:ring-2 focus:ring-accent-400/40 focus:border-accent-500
          ${error ? "border-red-300" : "border-stone-200"} ${className}`}
        {...props}
      />
      {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
    </label>
  );
});

export default Input;
