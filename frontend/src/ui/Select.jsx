import { forwardRef } from "react";

const Select = forwardRef(function Select({ label, className = "", children, ...props }, ref) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-semibold text-stone-700 mb-1.5">{label}</span>}
      <select
        ref={ref}
        className={`w-full px-4 py-2.5 bg-white border border-stone-200 rounded-lg text-sm text-stone-900
          outline-none transition focus:ring-2 focus:ring-accent-400/40 focus:border-accent-500 ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
});

export default Select;
