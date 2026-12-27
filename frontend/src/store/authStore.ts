import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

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
  firebaseLogin: (
    idToken: string,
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

      firebaseLogin: async (idToken, name, email) => {
        set({ isLoading: true });
        try {
          const payload: any = { idToken };
          if (name && name.trim()) payload.name = name.trim();
          if (email && email.trim()) payload.email = email.trim();

          const res = await axios.post(
            `${API_URL}/auth/firebase-login`,
            payload,
            { timeout: 60000 }
          );

          const {
            _id,
            name: resName,
            phone: resPhone,
            email: resEmail,
            role,
            token,
          } = res.data;

          set({
            user: {
              id: _id,
              name: resName || "",
              phone: resPhone,
              email: resEmail,
              role,
              updatedAt: new Date().toISOString(),
            },
            token,
            isLoggedIn: true,
          });
          return true;
        } catch (error: any) {
          console.error(
            "Firebase login failed:",
            error?.response?.status,
            error?.response?.data || error.message
          );
          return false;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: () => set({ user: null, token: null, isLoggedIn: false }),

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
      version: 5,
      skipHydration: true,
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isLoggedIn: state.isLoggedIn,
      }),
    }
  )
);