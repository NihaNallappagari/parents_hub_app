import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const STYLES = {
  success: { icon: CheckCircle2, wrap: "bg-emerald-50 border-emerald-200 text-emerald-800", iconColor: "text-emerald-500" },
  error: { icon: AlertCircle, wrap: "bg-red-50 border-red-200 text-red-800", iconColor: "text-red-500" },
  info: { icon: Info, wrap: "bg-white border-stone-200 text-stone-800", iconColor: "text-accent-500" },
};

export default function Toast({ type, message, onDismiss }) {
  const { icon: Icon, wrap, iconColor } = STYLES[type] || STYLES.info;
  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-softLg min-w-[280px] max-w-sm ${wrap}`}>
      <Icon size={18} className={`shrink-0 mt-0.5 ${iconColor}`} />
      <p className="text-sm font-medium flex-1">{message}</p>
      <button onClick={onDismiss} className="shrink-0 opacity-60 hover:opacity-100 transition">
        <X size={15} />
      </button>
    </div>
  );
}
