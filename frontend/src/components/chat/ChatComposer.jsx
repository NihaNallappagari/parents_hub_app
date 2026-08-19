import { useState } from "react";
import { Send } from "lucide-react";
import Input from "../../ui/Input";

export default function ChatComposer({ onSend }) {
  const [text, setText] = useState("");

  const send = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
  };

  return (
    <div className="p-4 border-t border-stone-100 shrink-0">
      <div className="flex gap-3">
        <Input
          className="flex-1 rounded-full"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message…"
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button
          onClick={send}
          className="w-11 h-11 rounded-full bg-accent-600 hover:bg-accent-700 text-white flex items-center justify-center transition shrink-0"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
