import { AlertCircle, Info, MessageSquare } from "lucide-react";
import Badge from "../../ui/Badge";

export const PRIORITY_META = {
  "Emergency Medical": { color: "red", icon: <AlertCircle size={13} />, label: "Emergency Medical" },
  Important: { color: "amber", icon: <Info size={13} />, label: "Important" },
  General: { color: "blue", icon: <MessageSquare size={13} />, label: "General" },
};

export default function PriorityBadge({ priority, className }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.General;
  return (
    <Badge color={meta.color} icon={meta.icon} className={className}>
      {meta.label}
    </Badge>
  );
}
