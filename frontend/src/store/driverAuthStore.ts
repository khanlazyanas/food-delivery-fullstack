import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export type DriverSession = {
  id: string;
  name: string;
  phone: string;
  vehicleNumber: string;
  vehicleType: string;
  rating: number;
  isAvailable: boolean;
};

type DriverAuthStore = {
  driver: DriverSession | null;
  isLoading: boolean;
  driverLogin: (phone: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  toggleAvailability: () => Promise<void>;
};

export const useDriverAuthStore = create<DriverAuthStore>()(
  persist(
    (set, get) => ({
      driver: null,
      isLoading: false,

      driverLogin: async (phone) => {
        set({ isLoading: true });
        try {
          const res = await axios.post(`${API_URL}/orders/driver/login`, { phone });
          set({ driver: res.data, isLoading: false });
          return { success: true };
        } catch (error: any) {
          set({ isLoading: false });
          return {
            success: false,
            message: error?.response?.data?.message || "Login failed",
          };
        }
      },

      logout: () => set({ driver: null }),

      toggleAvailability: async () => {
        const current = get().driver;
        if (!current) return;
        try {
          const res = await axios.put(`${API_URL}/trips/drivers/${current.id}/toggle`);
          set({
            driver: {
              ...current,
              isAvailable: res.data.isAvailable,
            },
          });
        } catch (error) {
          console.error("Failed to toggle availability", error);
        }
      },
    }),
    {
      name: "foodiehub-driver",
      version: 1,
      skipHydration: true,
    }
  )
);