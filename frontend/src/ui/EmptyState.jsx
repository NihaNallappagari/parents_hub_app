export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="py-16 px-6 text-center">
      {icon && <div className="mx-auto mb-4 text-stone-300 w-fit">{icon}</div>}
      {title && <p className="font-semibold text-stone-700">{title}</p>}
      {description && <p className="text-sm text-stone-400 mt-1">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
