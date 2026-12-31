"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  UtensilsCrossed,
  Settings,
  LogOut,
  CalendarDays,
  Grid3x3,
  Music,
  Car,
  Users,
  Tag,
  Cake,
  User,
  CreditCard,
  Layers,
  PieChart,
  Menu,
  X,
  ShieldAlert,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  const user = useAuthStore((state) => state.user);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const logout = useAuthStore((state) => state.logout);

  // ✅ Wait for hydration to complete before checking auth
  useEffect(() => {
    const hydrate = async () => {
      await useAuthStore.persist.rehydrate();
      setMounted(true);
    };
    hydrate();
  }, []);

  // ✅ Redirect using window.location to avoid Next.js client router crash
  useEffect(() => {
    if (!mounted) return;
    if (!isLoggedIn || !user || user.role !== "admin") {
      window.location.replace("/login");
    }
  }, [mounted, isLoggedIn, user]);

  // Show loading until hydration finishes
  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-500 font-semibold">
        Checking admin access...
      </div>
    );
  }

  // Block render if not authorized (will redirect above)
  if (!isLoggedIn || !user || user.role !== "admin") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-black text-slate-900">Admin Access Required</h1>
        <p className="text-slate-500 mt-1 text-sm">
          You do not have permission to view this page. Redirecting to login...
        </p>
        <Link
          href="/login"
          className="mt-6 bg-[#FF6B00] hover:bg-[#E56000] text-white font-bold px-6 py-3 rounded-xl transition-all"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  const navItems = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
    { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
    { href: "/admin/categories", label: "Categories", icon: Layers },
    { href: "/admin/offers", label: "Offers", icon: Tag },
    { href: "/admin/bookings", label: "Bookings", icon: CalendarDays },
    { href: "/admin/tables", label: "Tables", icon: Grid3x3 },
    { href: "/admin/celebrations", label: "Celebrations", icon: Cake },
    { href: "/admin/events", label: "Events", icon: Music },
    { href: "/admin/trips", label: "Trips", icon: Car },
    { href: "/admin/drivers", label: "Drivers", icon: Users },
    { href: "/admin/customers", label: "Customers", icon: User },
    { href: "/admin/payments", label: "Payments", icon: CreditCard },
    { href: "/admin/reports", label: "Reports", icon: PieChart },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ];

  const handleAdminExit = () => {
    logout();
    window.location.replace("/login");
  };

  return (
    <div className="flex min-h-screen bg-slate-100 flex-col md:flex-row">
      {/* ... baaki layout same rahega ... */}
      {/* (Maine sirf upar wala guard part change kiya hai, baaki sidebar/header code bilkul pehle jaisa hi rahega) */}
      {/* Aap original file me se baaki JSX yahan paste kar sakte ho, ya maine jo pehle diya tha wahi use karo */}
    </div>
  );
}