import { ArrowLeft, ArrowRight, Eye, KeyRound, Lock, Phone, Tag } from "lucide-react";
import { FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { login } from "../api/auth";
import { AppleSignInButton } from "../components/auth/AppleSignInButton";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";
import { resetPassword, sendForgotOtp, sendRegisterOtp, verifyForgotOtp, verifyRegisterOtp } from "../api/sms";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { OTPInput } from "../components/ui/OTPInput";
import { apiMessage } from "../lib/utils";
import { useAuthStore } from "../stores/authStore";

type Mode = "login" | "signup" | "otp" | "forgot" | "forgotOtp" | "reset";
type LoginLocationState = {
  from?: string;
};

const phoneError = (value: string) => (/^\+251\d{9}$/.test(value) ? null : "Use E.164 format, e.g. +251900000000");
const passwordError = (value: string) => (value.length >= 8 ? null : "Password must be at least 8 characters");

function loginErrorMessage(error: unknown) {
  const message = apiMessage(error).toLowerCase();
  const isCredentialIssue = message.includes("invalid") || message.includes("incorrect") || message.includes("unauthorized") || message.includes("not found") || message.includes("password") || message.includes("phone");

  if (isCredentialIssue) {
    return "Please check your phone number and password and try again.";
  }

  return apiMessage(error);
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setTokens = useAuthStore((state) => state.setTokens);
  const setUser = useAuthStore((state) => state.setUser);
  const [mode, setMode] = useState<Mode>("login");
  const name = "Gust";
  const [phone, setPhone] = useState("+251");
  const [password, setPassword] = useState("");
  const [salesCode, setSalesCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function changeMode(nextMode: Mode) {
    setMode(nextMode);
    setSubmitted(false);
    setOtp("");
  }

  async function applyAuth(access: string | undefined, refresh: string | undefined, user: Parameters<typeof setUser>[0]) {
    if (!access || !refresh) {
      throw new Error("Missing auth tokens");
    }
    setTokens(access, refresh);
    setUser(user);
    navigate((location.state as LoginLocationState | null)?.from || "/", { replace: true });
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (phoneError(phone) || passwordError(password)) {
      return;
    }
    setLoading(true);
    try {
      const response = await login({ phone, password });
      await applyAuth(response.accessToken || response.token, response.refreshToken, response.user);
      toast.success("Welcome back");
    } catch (error) {
      toast.error(loginErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const cleanPhone = phone.trim();
    if (!name.trim() || phoneError(cleanPhone) || passwordError(password)) {
      return;
    }
    setLoading(true);
    try {
      setPhone(cleanPhone);
      const trimmedSalesCode = salesCode.trim();
      await sendRegisterOtp({
        name: name.trim(),
        phone: cleanPhone,
        password,
        ...(trimmedSalesCode ? { registeredBy: trimmedSalesCode } : {})
      });
      toast.info("OTP sent");
      changeMode("otp");  
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const cleanPhone = phone.trim();
    const cleanOtp = otp.trim();
    if (phoneError(cleanPhone) || passwordError(password) || cleanOtp.length !== 6) {
      toast.error("OTP invalid or expired");
      return;
    }
    setLoading(true);
    try {
      setPhone(cleanPhone);
      setOtp(cleanOtp);
      const response = await verifyRegisterOtp({ phone: cleanPhone, otp: cleanOtp });
      await applyAuth(response.accessToken || response.token, response.refreshToken, response.user);
      toast.success("Account created");
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleSendForgotOtp(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const cleanPhone = phone.trim();
    if (phoneError(cleanPhone)) {
      return;
    }
    setLoading(true);
    try {
      setPhone(cleanPhone);
      await sendForgotOtp({ phone: cleanPhone });
      toast.info("OTP sent");
      changeMode("forgotOtp");
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyForgotOtp(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const cleanPhone = phone.trim();
    const cleanOtp = otp.trim();
    if (phoneError(cleanPhone) || cleanOtp.length !== 6) {
      toast.error("OTP invalid or expired");
      return;
    }
    setLoading(true);
    try {
      setPhone(cleanPhone);
      setOtp(cleanOtp);
      await verifyForgotOtp({ phone: cleanPhone, otp: cleanOtp });
      toast.success("OTP verified");
      changeMode("reset");
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const cleanPhone = phone.trim();
    if (phoneError(cleanPhone) || passwordError(newPassword)) {
      return;
    }
    setLoading(true);
    try {
      setPhone(cleanPhone);
      await resetPassword({ phone: cleanPhone, newPassword });
      toast.success("Password updated. Please login.");
      setPassword("");
      setNewPassword("");
      changeMode("login");
    } catch (error) {
      toast.error(apiMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-cream px-5 py-9">
      <Card className="mx-auto max-w-[420px] bg-cream-2 p-8">
        <div className="mb-8 text-center">
          <p className="font-display text-xl font-bold uppercase tracking-wide text-coffee-dark">Bahiran Delivery</p>
          <p className="mt-2 font-body text-base leading-6 text-coffee-dark/80">Please sign in to continue</p>
        </div>
        <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-white p-1">
          <button type="button" className={`h-11 rounded-xl font-body text-sm font-semibold ${mode !== "signup" && mode !== "otp" ? "bg-coffee text-white" : "text-coffee"}`} onClick={() => changeMode("login")}>
            Login
          </button>
          <button type="button" className={`h-11 rounded-xl font-body text-sm font-semibold ${mode === "signup" || mode === "otp" ? "bg-coffee text-white" : "text-coffee"}`} onClick={() => changeMode("signup")}>
            Sign Up
          </button>
        </div>
        {mode === "login" ? (
          <form className="space-y-5" onSubmit={handleLogin}>
            <Input label="Phone Number" value={phone} onChange={(event) => setPhone(event.target.value)} error={submitted ? phoneError(phone) : null} leftIcon={<Phone className="h-5 w-5" />} />
            <Input label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} error={submitted ? passwordError(password) : null} leftIcon={<Lock className="h-5 w-5" />} rightIcon={<Eye className="h-5 w-5" />} />
            <button type="button" className="block w-full text-right font-body text-sm font-semibold text-coffee" onClick={() => changeMode("forgot")}>
              Forgot password?
            </button>
            <Button fullWidth size="lg" loading={loading}>
              Login
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button type="button" fullWidth variant="secondary" onClick={() => navigate("/", { replace: true })}>
              Continue as Guest
            </Button>
            {/* <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-coffee/15" />
              <span className="font-body text-xs font-semibold uppercase text-muted">or</span>
              <div className="h-px flex-1 bg-coffee/15" />
            </div>  */}
            {/* <GoogleSignInButton />
             <AppleSignInButton /> */}
          </form>
        ) : mode === "signup" ? (
          <form className="space-y-5" onSubmit={handleSendOtp}>

            {/* <Input label="Full Name" value={name} onChange={(event) => setName(event.target.value)} error={submitted && !name.trim() ? "Name is required" : null} leftIcon={<User className="h-5 w-5" />} /> */}
            <Input label="Phone Number" value={phone} onChange={(event) => setPhone(event.target.value)} error={submitted ? phoneError(phone) : null} leftIcon={<Phone className="h-5 w-5" />} />
            <Input label="Sales Code (optional)" value={salesCode} onChange={(event) => setSalesCode(event.target.value)} leftIcon={<Tag className="h-5 w-5" />} />
            <Input label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} error={submitted ? passwordError(password) : null} leftIcon={<Lock className="h-5 w-5" />} rightIcon={<Eye className="h-5 w-5" />} />
            <Button fullWidth size="lg" loading={loading}>
              Send OTP
            </Button>
            {/* <div className="flex items-center gap-3"> 
              <div className="h-px flex-1 bg-coffee/15" />
              <span className="font-body text-xs font-semibold uppercase text-muted">or</span>
              <div className="h-px  flex-1 bg-coffee/15" />
            </div>
             <GoogleSignInButton />
             <AppleSignInButton /> */}
          </form>
        ) : mode === "otp" ? (
          <form className="space-y-5" onSubmit={handleVerifyOtp}>
            <p className="font-body text-sm leading-6 text-muted">Enter the 6-digit code sent to {phone}.</p>
            <OTPInput value={otp} onChange={setOtp} error={submitted && otp.length !== 6 ? "Enter all 6 digits" : null} />
            <Button fullWidth size="lg" loading={loading}>
              Verify & Continue
            </Button>
          </form>
        ) : mode === "forgot" ? (
          <form className="space-y-5" onSubmit={handleSendForgotOtp}>
            <p className="font-body text-sm leading-6 text-muted">Enter your phone number and we will send a 6-digit reset code.</p>
            <Input label="Phone Number" value={phone} onChange={(event) => setPhone(event.target.value)} error={submitted ? phoneError(phone) : null} leftIcon={<Phone className="h-5 w-5" />} />
            <Button fullWidth size="lg" loading={loading}>
              Send Reset OTP
            </Button>
            <Button type="button" fullWidth variant="ghost" onClick={() => changeMode("login")}>
              <ArrowLeft className="h-4 w-4" />
              Back to Login
            </Button>
          </form>
        ) : mode === "forgotOtp" ? (
          <form className="space-y-5" onSubmit={handleVerifyForgotOtp}>
            <p className="font-body text-sm leading-6 text-muted">Enter the 6-digit reset code sent to {phone}.</p>
            <OTPInput value={otp} onChange={setOtp} error={submitted && otp.length !== 6 ? "Enter all 6 digits" : null} />
            <Button fullWidth size="lg" loading={loading}>
              Verify OTP
            </Button>
            <Button type="button" fullWidth variant="ghost" onClick={() => changeMode("forgot")}>
              <ArrowLeft className="h-4 w-4" />
              Change Phone Number
            </Button>
          </form>
        ) : (
          <form className="space-y-5" onSubmit={handleResetPassword}>
            <p className="font-body text-sm leading-6 text-muted">Create a new password for {phone}.</p>
            <Input label="New Password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} error={submitted ? passwordError(newPassword) : null} leftIcon={<KeyRound className="h-5 w-5" />} rightIcon={<Eye className="h-5 w-5" />} />
            <Button fullWidth size="lg" loading={loading}>
              Change Password
            </Button>
            <Button type="button" fullWidth variant="ghost" onClick={() => changeMode("login")}>
              <ArrowLeft className="h-4 w-4" />
              Back to Login
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
