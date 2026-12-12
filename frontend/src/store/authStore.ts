import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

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

type AuthStore = {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  sendOtp: (phone: string) => Promise<boolean>;
  verifyOtp: (phone: string, otp: string, name?: string, email?: string) => Promise<boolean>;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
  updateProfile: (updates: Partial<User>) => void;
};

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoggedIn: false,
      isLoading: false,

      sendOtp: async (phone) => {
        set({ isLoading: true });
        try {
          await axios.post(`${API_URL}/auth/send-otp`, { phone });
          return true;
        } catch (error: any) {
          console.error("Send OTP failed:", error);
          return false;
        } finally {
          set({ isLoading: false }); // 👈 Promise resolve ho ya reject, ye hamesha chalega
        }
      },

      verifyOtp: async (phone, otp, name, email) => {
        set({ isLoading: true });
        try {
          const response = await axios.post(`${API_URL}/auth/verify-otp`, {
            phone, otp, name, email,
          });

          const { _id, name: resName, phone: resPhone, email: resEmail, role, token } = response.data;

          set({
            user: { id: _id, name: resName, phone: resPhone, email: resEmail, role, updatedAt: new Date().toISOString() },
            token,
            isLoggedIn: true,
          });
          return true;
        } catch (error: any) {
          console.error("Verify OTP failed:", error);
          return false;
        } finally {
          set({ isLoading: false }); // 👈 Hamesha reset hoga
        }
      },

      logout: () => set({ user: null, token: null, isLoggedIn: false }),

      updateUser: (updates) => {
        const currentUser = get().user;
        if (!currentUser) return;
        set({ user: { ...currentUser, ...updates, updatedAt: new Date().toISOString() } });
      },

      updateProfile: (updates) => {
        const currentUser = get().user;
        if (!currentUser) return;
        set({ user: { ...currentUser, ...updates, updatedAt: new Date().toISOString() } });
      },
    }),
    {
      name: "foodiehub-auth",
      version: 4,
      skipHydration: true,
      // 👇 Ye line sabse important hai
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isLoggedIn: state.isLoggedIn,
      }),
    }
  )
);