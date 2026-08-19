import { useState } from "react";
import { useNavigate, useLocation, Navigate } from "react-router-dom";
import { verifyOtp, resendOtp, login as loginApi } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import Input from "../../ui/Input";
import Button from "../../ui/Button";

export default function OtpScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { email, password } = location.state || {};

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [resendMsg, setResendMsg] = useState("");
  const [loading, setLoading] = useState(false);

  if (!email) return <Navigate to="/login" replace />;

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setResendMsg("");
    setLoading(true);
    try {
      await verifyOtp(email, code);
      const data = await loginApi(email, password);
      login(data.user, data.token);
      navigate("/feed");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setResendMsg("");
    try {
      await resendOtp(email);
      setResendMsg("A new code has been sent.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-softLg w-full max-w-md p-8">
      <h2 className="text-2xl font-display font-bold text-stone-900 mb-1">Verify your email</h2>
      <p className="text-stone-500 text-sm mb-6">
        Enter the 6-digit code we sent to <span className="font-medium text-stone-700">{email}</span>.
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">{error}</div>
      )}
      {resendMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 rounded-xl mb-4">
          {resendMsg}
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-3">
        <Input
          className="text-center text-2xl tracking-[0.5em]"
          inputMode="numeric"
          maxLength={6}
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
        />
        <Button type="submit" loading={loading} disabled={code.length !== 6} className="w-full" size="lg">
          Verify &amp; Sign In
        </Button>
      </form>

      <div className="flex items-center justify-between mt-4 text-sm">
        <button onClick={handleResend} className="text-accent-600 font-medium hover:underline">
          Resend code
        </button>
        <button onClick={() => navigate("/login")} className="text-stone-500 hover:underline">
          Back to sign in
        </button>
      </div>
    </div>
  );
}
