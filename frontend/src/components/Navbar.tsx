"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { logout as clearAuth } from "@/lib/auth";

export default function Navbar() {
  const [role, setRole] = useState<string | null>(null);

  const syncRole = useCallback(() => {
    setRole(localStorage.getItem("videoverse_role"));
  }, []);

  useEffect(() => {
    syncRole();
    // The storage event does not fire in the same tab that changed localStorage,
    // so auth.ts also dispatches this custom event after login/logout.
    window.addEventListener("videoverse-auth-change", syncRole);
    window.addEventListener("storage", syncRole);
    return () => {
      window.removeEventListener("videoverse-auth-change", syncRole);
      window.removeEventListener("storage", syncRole);
    };
  }, [syncRole]);

  const handleLogout = () => {
    clearAuth();
    window.dispatchEvent(new Event("videoverse-auth-change"));
    window.location.href = "/";
  };

  return (
    <nav className="bg-slate-900 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        <Link href={role === "consumer" ? "/user" : role === "creator" ? "/creator" : "/"}
          className="text-2xl font-bold text-white">
          SmartVideoHub
        </Link>

        <div className="flex gap-6 items-center">
          {!role && (
            <>
              <Link href="/">Home</Link>
              <Link href="/login/viewer">Viewer Login</Link>
              <Link href="/login/creator">Creator Login</Link>
              <Link href="/signup">Sign Up</Link>
            </>
          )}

          {role === "consumer" && (
            <>
              <Link href="/user">Home</Link>
              <button type="button" onClick={handleLogout}>Log Out</button>
            </>
          )}

          {role === "creator" && (
            <button type="button" onClick={handleLogout}>Log Out</button>
          )}
        </div>
      </div>
    </nav>
  );
}
