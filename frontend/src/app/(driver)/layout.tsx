"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDriverAuthStore } from "@/store/driverAuthStore";

export default function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const driver = useDriverAuthStore((state) => state.driver);
  const isLoginPage = pathname === "/driver/login";

  useEffect(() => {
    useDriverAuthStore.persist.rehydrate();
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    // Allow login page without driver session
    if (isLoginPage) {
      if (driver) {
        router.replace("/driver");
      }
      return;
    }

    // Protect all other driver pages
    if (!driver) {
      router.replace("/driver/login");
    }
  }, [mounted, driver, isLoginPage, router]);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 font-semibold">
        Loading...
      </div>
    );
  }

  // Show loading while redirecting unauthenticated driver
  if (!isLoginPage && !driver) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 font-semibold">
        Redirecting to driver login...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex justify-center">
      {/* Mobile-first container (max-width 400px) */}
      <div className="w-full max-w-md bg-white shadow-2xl relative min-h-screen flex flex-col">
        {children}
      </div>
    </div>
  );
}