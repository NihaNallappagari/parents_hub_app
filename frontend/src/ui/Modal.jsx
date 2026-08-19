import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export default function Modal({ onClose, title, actions, children, maxWidth = "max-w-lg", bare = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-stone-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-2xl shadow-softLg w-full ${maxWidth} max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {!bare && (title || onClose) && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 shrink-0">
            <h2 className="font-display font-semibold text-lg text-stone-900">{title}</h2>
            <div className="flex items-center gap-3">
              {actions}
              <button
                onClick={onClose}
                className="text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg p-1 transition"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        )}
        <div className={bare ? "flex-1 overflow-hidden flex flex-col" : "overflow-y-auto"}>{children}</div>
      </div>
    </div>,
    document.body
  );
}
