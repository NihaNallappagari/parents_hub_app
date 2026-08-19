import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { X, AlertCircle, Info, MessageSquare } from "lucide-react";
import { createPost, updatePost, getPost } from "../../api/posts";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Modal from "../../ui/Modal";
import Textarea from "../../ui/Textarea";
import Select from "../../ui/Select";
import Input from "../../ui/Input";
import Button from "../../ui/Button";

const POST_LIMIT = 500;
const RADII = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
const PRIORITIES = [
  ["Emergency Medical", "Urgent health needs", <AlertCircle size={18} className="text-red-500" />],
  ["Important", "Time-sensitive", <Info size={18} className="text-amber-500" />],
  ["General", "Regular questions", <MessageSquare size={18} className="text-blue-500" />],
];
const EXPIRY_LABEL = {
  "Emergency Medical": "24 hours",
  Important: "48 hours",
  General: "7 days",
};

export default function PostForm({ mode }) {
  const { postId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    content: "",
    priority: location.state?.presetPriority || "General",
    radius: 20,
    tags: [],
  });
  const [tagInput, setTagInput] = useState("");
  const [useAge, setUseAge] = useState(false);
  const [ageMin, setAgeMin] = useState(0);
  const [ageMax, setAgeMax] = useState(18);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(mode === "edit");
  const [error, setError] = useState("");

  const fallbackPath = mode === "create" ? "/feed" : `/posts/${postId}`;
  const close = () => navigate(location.state?.backgroundLocation?.pathname || fallbackPath);

  useEffect(() => {
    if (mode !== "edit") return;
    getPost(postId)
      .then((post) => {
        setForm({ content: post.content, priority: post.priority, radius: post.radius, tags: post.tags || [] });
        if (post.age_range) {
          setUseAge(true);
          setAgeMin(post.age_range[0]);
          setAgeMax(post.age_range[1]);
        }
        setFetching(false);
      })
      .catch((err) => {
        toast.error(err.message);
        navigate(fallbackPath);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, postId]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const addTag = () => {
    if (tagInput.trim()) {
      setForm((f) => ({ ...f, tags: [...f.tags, tagInput.trim()] }));
      setTagInput("");
    }
  };
  const removeTag = (i) => setForm((f) => ({ ...f, tags: f.tags.filter((_, j) => j !== i) }));

  const handleSubmit = async () => {
    if (!form.content.trim()) {
      setError("Please describe what you need.");
      return;
    }
    if (form.content.length > POST_LIMIT) {
      setError(`Post must be ${POST_LIMIT} characters or less.`);
      return;
    }
    setError("");
    setLoading(true);
    const payload = { ...form, age_range: useAge ? [ageMin, ageMax] : null };
    try {
      if (mode === "create") {
        const post = await createPost(token, payload);
        toast.success("Posted to your neighborhood.");
        navigate(`/posts/${post.id}`);
      } else {
        await updatePost(postId, token, payload);
        toast.success("Post updated.");
        navigate(`/posts/${postId}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={mode === "create" ? "Create a Request" : "Edit Post"}
      onClose={close}
      maxWidth="max-w-2xl"
      actions={
        !fetching && (
          <Button onClick={handleSubmit} loading={loading} size="sm">
            {mode === "create" ? "Post" : "Save"}
          </Button>
        )
      }
    >
      {fetching ? (
        <div className="p-12 text-center text-stone-400 text-sm">Loading…</div>
      ) : (
        <div className="p-6 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl flex items-center justify-between">
              {error}
              <button onClick={() => setError("")}>
                <X size={14} />
              </button>
            </div>
          )}

          <div>
            <Textarea
              label="What do you need? *"
              rows={4}
              placeholder="e.g. Need children's Tylenol urgently. My son has a fever and we've run out…"
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              autoFocus
            />
            <div
              className={`flex justify-end text-xs mt-1 ${
                form.content.length > POST_LIMIT ? "text-red-500 font-semibold" : form.content.length > POST_LIMIT * 0.9 ? "text-amber-500" : "text-stone-400"
              }`}
            >
              {form.content.length}/{POST_LIMIT}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">Priority Level *</label>
            <div className="grid grid-cols-3 gap-3">
              {PRIORITIES.map(([p, desc, icon]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => set("priority", p)}
                  className={`text-left px-4 py-3 rounded-xl border-2 transition ${
                    form.priority === p ? "border-accent-500 bg-accent-50" : "border-stone-200 hover:border-stone-300"
                  }`}
                >
                  <div className="mb-1">{icon}</div>
                  <div className="font-semibold text-sm text-stone-800">{p}</div>
                  <div className="text-xs text-stone-500">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <Select label="Search Radius" value={form.radius} onChange={(e) => set("radius", Number(e.target.value))}>
              {RADII.map((r) => (
                <option key={r} value={r}>
                  {r} miles
                </option>
              ))}
            </Select>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">Tags (optional)</label>
              <div className="flex gap-2">
                <Input
                  className="flex-1"
                  placeholder="Add tag, press Enter"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
                />
                <Button type="button" size="md" onClick={addTag}>
                  Add
                </Button>
              </div>
              {form.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {form.tags.map((t, i) => (
                    <span key={i} className="flex items-center gap-1 text-xs px-3 py-1 bg-accent-50 text-accent-700 rounded-full">
                      #{t} <X size={11} className="cursor-pointer" onClick={() => removeTag(i)} />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={useAge} onChange={(e) => setUseAge(e.target.checked)} className="w-4 h-4 accent-accent-600" />
              <span className="text-sm font-semibold text-stone-700">Filter by kid age range (optional)</span>
            </label>
            {useAge && (
              <div className="flex gap-4 mt-3 pl-6">
                <Input type="number" min="0" max="18" label="Min age" className="flex-1" value={ageMin} onChange={(e) => setAgeMin(Number(e.target.value))} />
                <Input type="number" min="0" max="18" label="Max age" className="flex-1" value={ageMax} onChange={(e) => setAgeMax(Number(e.target.value))} />
              </div>
            )}
          </div>

          <div className="bg-accent-50 border border-accent-200 rounded-xl px-4 py-3 text-sm text-accent-800">
            📍 Visible to parents within <strong>{form.radius} miles</strong> for{" "}
            <strong>{EXPIRY_LABEL[form.priority] || EXPIRY_LABEL.General}</strong>
            {useAge && ` · Only parents with kids ages ${ageMin}–${ageMax} notified`}
          </div>
        </div>
      )}
    </Modal>
  );
}
