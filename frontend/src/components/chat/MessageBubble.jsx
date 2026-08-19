export default function MessageBubble({ message, isOwn }) {
  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-sm ${
          isOwn ? "bg-accent-600 text-white rounded-br-md" : "bg-stone-100 text-stone-800 rounded-bl-md"
        }`}
      >
        {message.content}
        <p className={`text-xs mt-1 ${isOwn ? "text-accent-100" : "text-stone-400"}`}>
          {new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </div>
  );
}
