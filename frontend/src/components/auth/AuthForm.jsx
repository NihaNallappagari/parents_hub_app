import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { register, login as loginApi } from "../../api/auth";
import { ApiError } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { formatPhone } from "../../lib/phone";
import { lookupZip } from "../../hooks/useZipLookup";
import Input from "../../ui/Input";
import Button from "../../ui/Button";

const emptyForm = {
  name: "",
  email: "",
  display_name: "",
  password: "",
  phone: "",
  id_verified: false,
  location: { address: "", city: "", state: "", zip: "" },
  kids: [],
};

export default function AuthForm({ mode }) {
  const isSignup = mode === "signup";
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [kidAge, setKidAge] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (field, val) => setForm((f) => ({ ...f, [field]: val }));
  const setLoc = (field, val) => setForm((f) => ({ ...f, location: { ...f.location, [field]: val } }));

  const handleZipChange = async (zip) => {
    setLoc("zip", zip);
    const place = await lookupZip(zip);
    if (place) setForm((f) => ({ ...f, location: { ...f.location, zip, ...place } }));
  };

  const addKid = () => {
    const age = parseInt(kidAge, 10);
    if (age >= 0 && age <= 18) {
      setForm((f) => ({ ...f, kids: [...f.kids, { age, id: Date.now() }] }));
      setKidAge("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isSignup) {
        if (form.kids.length === 0) throw new Error("Please add at least one child.");
        await register({
          ...form,
          profile_picture: "👤",
          kids: form.kids.map((k) => ({ age: k.age })),
        });
        navigate("/verify-email", { state: { email: form.email, password: form.password } });
      } else {
        const data = await loginApi(form.email, form.password);
        login(data.user, data.token);
        navigate("/feed");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        navigate("/verify-email", { state: { email: form.email, password: form.password } });
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-softLg w-full max-w-md p-8">
      <div className="text-center mb-8 lg:hidden">
        <div className="w-16 h-16 mx-auto mb-2 rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center text-3xl shadow-soft">
          👨‍👩‍👧‍👦
        </div>
        <h1 className="text-2xl font-display font-bold text-stone-900">ParentsHub</h1>
      </div>

      <h2 className="text-2xl font-display font-bold text-stone-900 mb-1">
        {isSignup ? "Create your account" : "Welcome back"}
      </h2>
      <p className="text-stone-500 text-sm mb-6">
        {isSignup ? "Join your local parent community." : "Sign in to your account."}
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4 flex items-center justify-between">
          {error}
          <button onClick={() => setError("")}>
            <X size={14} />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {isSignup && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="Full Name *" value={form.name} onChange={(e) => set("name", e.target.value)} required />
              <Input placeholder="Display Name *" value={form.display_name} onChange={(e) => set("display_name", e.target.value)} required />
            </div>
            <Input placeholder="Phone Number *" value={form.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} required />
            <Input placeholder="Address Line *" value={form.location.address} onChange={(e) => setLoc("address", e.target.value)} required />
            <div className="grid grid-cols-3 gap-2">
              <Input placeholder="City *" value={form.location.city} onChange={(e) => setLoc("city", e.target.value)} required />
              <Input placeholder="State *" value={form.location.state} onChange={(e) => setLoc("state", e.target.value)} required />
              <Input placeholder="ZIP *" value={form.location.zip} onChange={(e) => handleZipChange(e.target.value)} required />
            </div>
            <div className="border border-stone-200 rounded-xl p-4 space-y-3">
              <label className="block text-sm font-semibold text-stone-700">Kids Ages (0–18) *</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min="0"
                  max="18"
                  className="flex-1"
                  placeholder="Age"
                  value={kidAge}
                  onChange={(e) => setKidAge(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addKid())}
                />
                <Button type="button" onClick={addKid} size="md">
                  Add
                </Button>
              </div>
              {form.kids.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {form.kids.map((k) => (
                    <span key={k.id} className="flex items-center gap-1 text-sm px-3 py-1 bg-accent-50 text-accent-700 rounded-full">
                      {k.age} yrs
                      <X size={12} className="cursor-pointer" onClick={() => setForm((f) => ({ ...f, kids: f.kids.filter((x) => x.id !== k.id) }))} />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <Input type="email" placeholder="Email *" value={form.email} onChange={(e) => set("email", e.target.value)} required />
        <Input type="password" placeholder="Password *" value={form.password} onChange={(e) => set("password", e.target.value)} required />

        <Button type="submit" loading={loading} className="w-full mt-2" size="lg">
          {isSignup ? "Create Account" : "Sign In"}
        </Button>
      </form>

      <div className="text-center mt-5">
        {isSignup ? (
          <button onClick={() => navigate("/login")} className="text-accent-600 text-sm font-medium hover:underline">
            Already have an account? Sign in
          </button>
        ) : (
          <button onClick={() => navigate("/signup")} className="text-accent-600 text-sm font-medium hover:underline">
            Don't have an account? Sign up
          </button>
        )}
      </div>
    </div>
  );
}
