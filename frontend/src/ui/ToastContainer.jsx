import { useToastQueue } from "../context/ToastContext";
import Toast from "./Toast";

export default function ToastContainer() {
  const { toasts, dismiss } = useToastQueue();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 inset-x-0 z-[200] flex flex-col items-center gap-2 px-4 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <Toast type={t.type} message={t.message} onDismiss={() => dismiss(t.id)} />
        </div>
      ))}
    </div>
  );
}
