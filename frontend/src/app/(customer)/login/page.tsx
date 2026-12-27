"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Phone,
  User as UserIcon,
  ArrowRight,
  ArrowLeft,
  Mail,
  Sparkles,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";

type Step =
  | "details"
  | "otp"
  | "setup-name"
  | "forgot-phone"
  | "forgot-otp"
  | "forgot-password"
  | "success";

export default function LoginPage() {
  const router = useRouter();
  const firebaseLogin = useAuthStore((state) => state.firebaseLogin);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<Step>("details");
  const [isSignup, setIsSignup] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const otpInputRef = useRef<HTMLInputElement>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  const [forgotPhone, setForgotPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  useEffect(() => {
    useAuthStore.persist.rehydrate();
    useAuthStore.setState({ isLoading: false });
    setMounted(true);
  }, []);

  useEffect(() => {
    if (step === "otp" || step === "forgot-otp") {
      setTimeout(() => otpInputRef.current?.focus(), 100);
    }
  }, [step]);

  const resetOtp = () => setOtp(["", "", "", "", "", ""]);
  const otpString = otp.join("");

  const handleOtpStringChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    const arr = digits.split("");
    while (arr.length < 6) arr.push("");
    setOtp(arr);
  };

  const setupRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {}
    }
    recaptchaVerifierRef.current = new RecaptchaVerifier(
      auth,
      "recaptcha-container",
      { size: "invisible" }
    );
    return recaptchaVerifierRef.current;
  };

  const handleSendOtp = async () => {
    if (!phone || phone.length !== 10)
      return toast.error("Enter valid 10-digit phone number");
    if (isSignup && !name.trim()) return toast.error("Enter your name");
    if (isSignup && email && !/\S+@\S+\.\S+/.test(email))
      return toast.error("Enter valid email");

    setSendingOtp(true);
    try {
      const verifier = setupRecaptcha();
      const confirmation = await signInWithPhoneNumber(
        auth,
        `+91${phone}`,
        verifier
      );
      confirmationRef.current = confirmation;
      resetOtp();
      setStep("otp");
      toast.success("OTP sent successfully!");
    } catch (err: any) {
      console.error("Firebase send OTP error:", err);
      if (err?.code === "auth/too-many-requests") {
        toast.error("Too many attempts. Try again later.");
      } else if (err?.code === "auth/invalid-phone-number") {
        toast.error("Invalid phone number format.");
      } else {
        toast.error(err?.message || "Failed to send OTP");
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpString.length !== 6)
      return toast.error("Please enter 6-digit OTP");
    if (!confirmationRef.current)
      return toast.error("Please resend OTP");

    setVerifyingOtp(true);
    try {
      const result = await confirmationRef.current.confirm(otpString);
      const idToken = await result.user.getIdToken();

      const ok = await firebaseLogin(
        idToken,
        isSignup ? name : undefined,
        isSignup ? email : undefined
      );

      if (!ok) {
        toast.error("Login failed on server.");
        return;
      }

      const currentUser = useAuthStore.getState().user;
      const isDefault =
        currentUser?.name && /^User_\d+$/.test(currentUser.name);

      if (isDefault) {
        setName("");
        setStep("setup-name");
        toast.success("Almost there! Tell us your name.");
        return;
      }

      toast.success(isSignup ? "Account created!" : "Welcome back!");
      router.refresh();
      router.push("/");
    } catch (err: any) {
      console.error("Firebase verify error:", err);
      if (err?.code === "auth/invalid-verification-code") {
        toast.error("Invalid OTP. Check and try again.");
      } else if (err?.code === "auth/code-expired") {
        toast.error("OTP expired. Please resend.");
      } else {
        toast.error(err?.message || "Invalid or expired OTP");
      }
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSetupName = async () => {
    if (!name.trim()) return toast.error("Please enter your name");
    if (name.trim().length < 2) return toast.error("Name too short");

    await updateProfile({ name: name.trim() });
    toast.success(`Welcome, ${name.trim()}!`);
    router.refresh();
    router.push("/");
  };

  const handleForgotSendOtp = () => {
    if (!forgotPhone || forgotPhone.length !== 10)
      return toast.error("Enter valid 10-digit phone number");
    setStep("forgot-otp");
    resetOtp();
    toast.success("OTP sent! (Use 123456 for demo)");
  };

  const handleForgotVerifyOtp = () => {
    if (otpString !== "123456")
      return toast.error("Invalid OTP. Use 123456 for demo");
    setStep("forgot-password");
    resetOtp();
  };

  const handleResetPassword = () => {
    if (newPassword.length < 6)
      return toast.error("Password must be at least 6 characters");
    if (newPassword !== confirmPassword)
      return toast.error("Passwords do not match");
    setStep("success");
    toast.success("Password reset successfully!");
  };

  const goBack = () => {
    setStep("details");
    resetOtp();
    setForgotPhone("");
    setNewPassword("");
    setConfirmPassword("");
  };

  if (!mounted)
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading...
      </div>
    );

  const busy = sendingOtp || isLoading || verifyingOtp;

  return (
    <div className="min-h-screen flex">
      {/* Invisible reCAPTCHA container */}
      <div id="recaptcha-container"></div>

      {/* LEFT SIDE */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-[#FF6B00] via-[#FF7A1A] to-[#FF8C42] overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-white/20 rounded-full blur-[140px] -translate-y-1/2 translate-x-1/3"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-[#3D1C00]/30 rounded-full blur-[140px] translate-y-1/2 -translate-x-1/3"></div>
        <div className="relative z-10 flex flex-col justify-between p-12 lg:p-16 w-full text-white">
          <Link href="/" className="text-3xl font-black tracking-tight">
            Foodie<span className="text-[#3D1C00]">Hub.</span>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-6">
              <Sparkles className="w-5 h-5" />
              <span className="text-xs font-bold tracking-[0.25em] uppercase opacity-90">
                Welcome to the family
              </span>
            </div>
            <h1 className="text-5xl lg:text-6xl font-black tracking-tight leading-[1.05] mb-6">
              Good food is
              <br />
              <span className="text-[#3D1C00]">always waiting.</span>
            </h1>
            <p className="text-lg opacity-95 max-w-md leading-relaxed">
              Login to order your favorite dishes, track deliveries, and get
              exclusive offers — all in one place.
            </p>
          </div>
          <div className="flex gap-8">
            <div>
              <div className="text-3xl font-black">4.9★</div>
              <div className="text-xs font-semibold uppercase tracking-wider opacity-80">
                Rated by locals
              </div>
            </div>
            <div>
              <div className="text-3xl font-black">28min</div>
              <div className="text-xs font-semibold uppercase tracking-wider opacity-80">
                Avg delivery
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-slate-50 px-6 py-12 relative">
        <div className="absolute top-8 left-6 lg:hidden">
          <Link
            href="/"
            className="text-2xl font-black tracking-tight text-slate-900"
          >
            Foodie<span className="text-[#FF6B00]">Hub.</span>
          </Link>
        </div>
        <div className="w-full max-w-md">
          <div className="mb-10">
            {(step === "forgot-phone" ||
              step === "forgot-otp" ||
              step === "forgot-password") && (
              <button
                onClick={goBack}
                className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-[#FF6B00] mb-4 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
              </button>
            )}
            <span className="block text-xs font-bold tracking-[0.25em] uppercase text-[#FF6B00]">
              {step === "details" &&
                (isSignup ? "Create Account" : "Welcome Back")}
              {step === "otp" && "Verification"}
              {step === "setup-name" && "One Last Step"}
              {step === "forgot-phone" && "Password Recovery"}
              {step === "forgot-otp" && "Verify Identity"}
              {step === "forgot-password" && "Set New Password"}
              {step === "success" && "All Done"}
            </span>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mt-3 mb-3">
              {step === "details" && (isSignup ? "Sign Up" : "Login")}
              {step === "otp" && "Verify OTP"}
              {step === "setup-name" && "Your Name"}
              {step === "forgot-phone" && "Forgot Password?"}
              {step === "forgot-otp" && "Enter OTP"}
              {step === "forgot-password" && "New Password"}
              {step === "success" && "Password Reset"}
            </h2>
            <p className="text-slate-500">
              {step === "details" &&
                (isSignup
                  ? "Create your account to start ordering"
                  : "Login with your phone number to continue")}
              {step === "otp" && (
                <>
                  We sent a 6-digit code to{" "}
                  <span className="font-bold text-slate-900">
                    +91 {phone}
                  </span>
                </>
              )}
              {step === "setup-name" &&
                "Almost done! What should we call you?"}
              {step === "forgot-phone" &&
                "Enter your registered phone number to reset password"}
              {step === "forgot-otp" && (
                <>
                  Enter OTP sent to{" "}
                  <span className="font-bold text-slate-900">
                    +91 {forgotPhone}
                  </span>
                </>
              )}
              {step === "forgot-password" &&
                "Create a new password for your account"}
              {step === "success" &&
                "Your password has been updated. You can now login."}
            </p>
          </div>

          {step === "details" && (
            <div className="space-y-4">
              {isSignup && (
                <div className="relative">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Full Name *"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                  />
                </div>
              )}
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <span className="absolute left-11 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  className="w-full pl-[68px] pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                />
              </div>
              {isSignup && (
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                  />
                </div>
              )}
              <button
                onClick={handleSendOtp}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 bg-[#FF6B00] hover:bg-[#E56000] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 mt-2 disabled:bg-slate-400"
              >
                {sendingOtp ? "Sending..." : "Send OTP"}{" "}
                <ArrowRight className="w-4 h-4" />
              </button>
              {!isSignup && (
                <div className="text-center">
                  <button
                    onClick={() => setStep("forgot-phone")}
                    className="text-sm font-semibold text-slate-500 hover:text-[#FF6B00] transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
              <div className="text-center mt-6 text-sm text-slate-500">
                {isSignup ? "Already have an account?" : "New here?"}{" "}
                <button
                  onClick={() => setIsSignup(!isSignup)}
                  className="font-bold text-[#FF6B00] hover:underline"
                >
                  {isSignup ? "Login" : "Sign up"}
                </button>
              </div>
            </div>
          )}

          {/* OTP STEP */}
          {step === "otp" && (
            <div className="space-y-5">
              <div
                className="relative cursor-text"
                onClick={() => otpInputRef.current?.focus()}
              >
                <input
                  ref={otpInputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={otpString}
                  onChange={(e) => handleOtpStringChange(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
                  aria-label="Enter 6-digit OTP"
                />
                <div className="flex justify-between gap-2 sm:gap-3 pointer-events-none">
                  {otp.map((digit, index) => (
                    <div
                      key={index}
                      className={`w-full aspect-square max-w-[56px] flex items-center justify-center text-2xl font-black rounded-2xl bg-white text-slate-900 border-2 transition-all ${
                        digit
                          ? "border-[#FF6B00] ring-2 ring-orange-100"
                          : "border-slate-200"
                      }`}
                    >
                      {digit}
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-center text-xs text-slate-400">
                Type 6-digit OTP directly or paste
              </p>
              <button
                onClick={handleVerifyOtp}
                disabled={otpString.length !== 6 || busy}
                className="w-full bg-[#FF6B00] hover:bg-[#E56000] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30 flex items-center justify-center gap-2"
              >
                {verifyingOtp || isLoading
                  ? "Verifying..."
                  : "Verify & Continue"}
              </button>
              <div className="flex justify-between text-xs">
                <button
                  onClick={() => {
                    setStep("details");
                    resetOtp();
                  }}
                  className="text-slate-500 hover:text-[#FF6B00] font-semibold transition-colors"
                >
                  ← Change number
                </button>
                <button
                  onClick={handleSendOtp}
                  disabled={busy}
                  className="text-[#FF6B00] font-semibold hover:underline disabled:opacity-50"
                >
                  Resend OTP
                </button>
              </div>
            </div>
          )}

          {step === "setup-name" && (
            <div className="space-y-4">
              <div className="relative">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Your Full Name *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSetupName()}
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                />
              </div>
              <button
                onClick={handleSetupName}
                className="w-full flex items-center justify-center gap-2 bg-[#FF6B00] hover:bg-[#E56000] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === "forgot-phone" && (
            <div className="space-y-4">
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <span className="absolute left-11 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  placeholder="Registered Phone Number"
                  value={forgotPhone}
                  onChange={(e) =>
                    setForgotPhone(
                      e.target.value.replace(/\D/g, "").slice(0, 10)
                    )
                  }
                  className="w-full pl-[68px] pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                />
              </div>
              <button
                onClick={handleForgotSendOtp}
                className="w-full flex items-center justify-center gap-2 bg-[#FF6B00] hover:bg-[#E56000] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                Send OTP <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* FORGOT OTP STEP */}
          {step === "forgot-otp" && (
            <div className="space-y-5">
              <div
                className="relative cursor-text"
                onClick={() => otpInputRef.current?.focus()}
              >
                <input
                  ref={otpInputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={otpString}
                  onChange={(e) => handleOtpStringChange(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
                  aria-label="Enter 6-digit OTP"
                />
                <div className="flex justify-between gap-2 sm:gap-3 pointer-events-none">
                  {otp.map((digit, index) => (
                    <div
                      key={index}
                      className={`w-full aspect-square max-w-[56px] flex items-center justify-center text-2xl font-black rounded-2xl bg-white text-slate-900 border-2 transition-all ${
                        digit
                          ? "border-[#FF6B00] ring-2 ring-orange-100"
                          : "border-slate-200"
                      }`}
                    >
                      {digit}
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-center text-xs text-slate-400">
                Demo OTP:{" "}
                <span className="font-bold text-[#FF6B00]">123456</span>
              </p>
              <button
                onClick={handleForgotVerifyOtp}
                disabled={otpString.length !== 6}
                className="w-full bg-[#FF6B00] hover:bg-[#E56000] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                Verify OTP
              </button>
              <button
                onClick={() => {
                  setStep("forgot-phone");
                  resetOtp();
                }}
                className="w-full text-xs text-slate-500 hover:text-[#FF6B00] font-semibold transition-colors"
              >
                ← Change phone number
              </button>
            </div>
          )}

          {step === "forgot-password" && (
            <div className="space-y-4">
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="New Password (min 6 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label="Toggle password"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="relative">
                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                />
              </div>
              <button
                onClick={handleResetPassword}
                className="w-full flex items-center justify-center gap-2 bg-[#FF6B00] hover:bg-[#E56000] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                Reset Password <CheckCircle2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === "success" && (
            <div className="space-y-6">
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-12 h-12" />
              </div>
              <div className="bg-green-50 border border-green-200 rounded-2xl p-4 text-center">
                <p className="text-sm font-semibold text-green-800">
                  Password reset successfully!
                </p>
                <p className="text-xs text-green-700 mt-1">
                  You can now login with your new password.
                </p>
              </div>
              <button
                onClick={() => {
                  setStep("details");
                  setIsSignup(false);
                  setPassword("");
                  setConfirmPassword("");
                  setNewPassword("");
                }}
                className="w-full flex items-center justify-center gap-2 bg-[#FF6B00] hover:bg-[#E56000] text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                Back to Login <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step !== "success" && (
            <p className="text-center text-xs text-slate-400 mt-8">
              By continuing, you agree to our{" "}
              <Link href="/terms" className="hover:text-[#FF6B00] underline">
                Terms
              </Link>{" "}
              &amp;{" "}
              <Link href="/privacy" className="hover:text-[#FF6B00] underline">
                Privacy Policy
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}