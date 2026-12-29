"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Phone,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Zap,
  Loader2,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";

type Step = "login" | "setup-phone";

export default function LoginPage() {
  const router = useRouter();
  const loginWithGoogle = useAuthStore((state) => state.loginWithGoogle);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<Step>("login");
  const [phone, setPhone] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);

  useEffect(() => {
    useAuthStore.persist.rehydrate();
    useAuthStore.setState({ isLoading: false });
    setMounted(true);
  }, []);

  const handleGoogleLogin = async () => {
    const res = await loginWithGoogle();

    if (res.cancelled) return;

    if (!res.success) {
      toast.error(res.message || "Google login failed. Please try again.");
      return;
    }

    const currentUser = useAuthStore.getState().user;

    // Agar naye user ka phone number saved nahi hai, toh optional step dikhao
    if (!currentUser?.phone) {
      setStep("setup-phone");
      toast.success(`Welcome, ${currentUser?.name || "Foodie"}!`);
      return;
    }

    toast.success(`Welcome back, ${currentUser.name}!`);
    router.refresh();
    router.push("/");
  };

  const handleSavePhone = async () => {
    if (!phone || phone.length !== 10) {
      return toast.error("Enter valid 10-digit phone number");
    }

    setSavingPhone(true);
    try {
      await updateProfile({ phone });
      toast.success("Phone number saved!");
      router.refresh();
      router.push("/");
    } finally {
      setSavingPhone(false);
    }
  };

  const handleSkipPhone = () => {
    router.refresh();
    router.push("/");
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* LEFT SIDE: Brand Banner */}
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

      {/* RIGHT SIDE: Auth Form */}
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
            <span className="block text-xs font-bold tracking-[0.25em] uppercase text-[#FF6B00]">
              {step === "login" ? "Welcome Back" : "One Last Step"}
            </span>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mt-3 mb-3">
              {step === "login" ? "Login" : "Add Phone"}
            </h2>
            <p className="text-slate-500">
              {step === "login"
                ? "Sign in instantly with your Google account to start ordering"
                : "Add your phone number for delivery updates (you can skip this for now)"}
            </p>
          </div>

          {step === "login" && (
            <div className="space-y-5">
              <button
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-900 font-bold py-4 px-6 rounded-xl border-2 border-slate-200 hover:border-[#FF6B00] transition-all shadow-sm hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-[#FF6B00]" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-white border border-slate-200/80">
                  <Zap className="w-4 h-4 text-[#FF6B00] shrink-0" />
                  <span className="text-xs font-semibold text-slate-600">
                    1-Click Instant Login
                  </span>
                </div>
                <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-white border border-slate-200/80">
                  <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-600">
                    Secured by Google
                  </span>
                </div>
              </div>
            </div>
          )}

          {step === "setup-phone" && (
            <div className="space-y-4">
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <span className="absolute left-11 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  autoFocus
                  placeholder="10-digit Phone Number"
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  onKeyDown={(e) => e.key === "Enter" && handleSavePhone()}
                  className="w-full pl-[68px] pr-4 py-3.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#FF6B00] focus:ring-2 focus:ring-orange-100 outline-none transition-all"
                />
              </div>

              <button
                onClick={handleSavePhone}
                disabled={savingPhone || phone.length !== 10}
                className="w-full flex items-center justify-center gap-2 bg-[#FF6B00] hover:bg-[#E56000] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-500/30"
              >
                {savingPhone ? "Saving..." : "Save & Continue"}{" "}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleSkipPhone}
                className="w-full py-2.5 text-sm font-semibold text-slate-500 hover:text-[#FF6B00] transition-colors"
              >
                Skip for now →
              </button>
            </div>
          )}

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
        </div>
      </div>
    </div>
  );
}