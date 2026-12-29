import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";
import { auth } from "@/lib/firebase";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

let confirmationResult: ConfirmationResult | null = null;
let recaptchaVerifier: RecaptchaVerifier | null = null;

const clearRecaptcha = () => {
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear();
    } catch {
      // ignore cleanup errors
    }
    recaptchaVerifier = null;
  }
  if (typeof document !== "undefined") {
    const container = document.getElementById("recaptcha-container");
    if (container) {
      container.innerHTML = "";
    }
  }
};

export type User = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  avatar?: string;
  dateOfBirth?: string;
  gender?: "male" | "female" | "other";
  role?: string;
  createdAt?: string;
  updatedAt?: string;
};

type GoogleLoginResult = {
  success: boolean;
  cancelled?: boolean;
  message?: string;
};

type AuthStore = {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  loginWithGoogle: () => Promise<GoogleLoginResult>;
  sendOtp: (phone: string) => Promise<boolean>;
  verifyOtp: (
    phone: string,
    otp: string,
    name?: string,
    email?: string
  ) => Promise<boolean>;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
  updateProfile: (updates: Partial<User>) => Promise<void>;
};

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoggedIn: false,
      isLoading: false,

      loginWithGoogle: async () => {
        set({ isLoading: true });
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: "select_account" });

          const result = await signInWithPopup(auth, provider);
          const idToken = await result.user.getIdToken();

          const response = await axios.post(
            `${API_URL}/auth/google`,
            { idToken },
            { timeout: 60000 }
          );

          const {
            _id,
            name,
            phone,
            email,
            avatar,
            role,
            token,
          } = response.data;

          set({
            user: {
              id: _id,
              name: name || result.user.displayName || "",
              phone: phone || "",
              email: email || result.user.email || "",
              avatar: avatar || result.user.photoURL || "",
              role,
              updatedAt: new Date().toISOString(),
            },
            token,
            isLoggedIn: true,
          });

          return { success: true };
        } catch (error: any) {
          if (
            error?.code === "auth/popup-closed-by-user" ||
            error?.code === "auth/cancelled-popup-request"
          ) {
            return { success: false, cancelled: true };
          }
          console.error(
            "Google Login failed:",
            error?.code || error?.response?.status,
            error?.response?.data || error.message
          );
          return {
            success: false,
            message:
              error?.response?.data?.message ||
              error?.message ||
              "Google login failed. Please try again.",
          };
        } finally {
          set({ isLoading: false });
        }
      },

      sendOtp: async (phone) => {
        set({ isLoading: true });
        try {
          confirmationResult = null;
          clearRecaptcha();

          const container = document.getElementById("recaptcha-container");
          if (!container) {
            throw new Error("recaptcha-container element not found");
          }

          const recaptchaNode = document.createElement("div");
          container.appendChild(recaptchaNode);

          recaptchaVerifier = new RecaptchaVerifier(auth, recaptchaNode, {
            size: "invisible",
          });

          const formattedPhone = `+91${phone}`;
          confirmationResult = await signInWithPhoneNumber(
            auth,
            formattedPhone,
            recaptchaVerifier
          );

          return true;
        } catch (error: any) {
          console.error(
            "Firebase Send OTP failed:",
            error?.code,
            error?.message
          );
          clearRecaptcha();
          return false;
        } finally {
          set({ isLoading: false });
        }
      },

      verifyOtp: async (phone, otp, name, email) => {
        set({ isLoading: true });
        try {
          if (!confirmationResult) {
            console.error("No OTP session found. Please resend OTP.");
            return false;
          }

          const result = await confirmationResult.confirm(otp);
          const idToken = await result.user.getIdToken();

          const config = { timeout: 60000 };
          const payload: any = { idToken };
          if (name && name.trim()) payload.name = name.trim();
          if (email && email.trim()) payload.email = email.trim();

          const response = await axios.post(
            `${API_URL}/auth/verify-otp`,
            payload,
            config
          );

          const {
            _id,
            name: resName,
            phone: resPhone,
            email: resEmail,
            avatar,
            role,
            token,
          } = response.data;

          set({
            user: {
              id: _id,
              name: resName || "",
              phone: resPhone || "",
              email: resEmail,
              avatar,
              role,
              updatedAt: new Date().toISOString(),
            },
            token,
            isLoggedIn: true,
          });
          confirmationResult = null;
          clearRecaptcha();
          return true;
        } catch (error: any) {
          console.error(
            "Verify OTP failed:",
            error?.code || error?.response?.status,
            error?.response?.data || error.message
          );
          return false;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: () => {
        confirmationResult = null;
        clearRecaptcha();
        signOut(auth).catch(() => {});
        set({ user: null, token: null, isLoggedIn: false });
      },

      updateUser: (updates) => {
        const currentUser = get().user;
        if (!currentUser) return;
        set({
          user: {
            ...currentUser,
            ...updates,
            updatedAt: new Date().toISOString(),
          },
        });
      },

      updateProfile: async (updates) => {
        const currentUser = get().user;
        const token = get().token;
        if (!currentUser) return;

        const merged = {
          ...currentUser,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        set({ user: merged });

        try {
          const config = {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            timeout: 60000,
          };
          const response = await axios.put(
            `${API_URL}/auth/profile`,
            updates,
            config
          );
          if (response.data) {
            const data = response.data.user || response.data;
            set({
              user: {
                ...merged,
                ...data,
                updatedAt: new Date().toISOString(),
              },
            });
          }
        } catch (error: any) {
          console.warn(
            "Profile sync failed (kept locally):",
            error?.response?.data || error.message
          );
        }
      },
    }),
    {
      name: "foodiehub-auth",
      version: 6,
      skipHydration: true,
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isLoggedIn: state.isLoggedIn,
      }),
    }
  )
);