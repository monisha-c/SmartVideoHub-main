"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function Navbar() {

  const [role, setRole] =
    useState<string | null>(null);

  useEffect(() => {

    const userRole =
      localStorage.getItem(
        "videoverse_role"
      );

    setRole(userRole);

  }, []);

  const logout = () => {

    localStorage.removeItem(
      "videoverse_token"
    );

    localStorage.removeItem(
      "videoverse_role"
    );

    window.location.href = "/";
  };

  return (
    <nav className="bg-slate-900 border-b border-slate-800">

      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">

        <Link
          href="/"
          className="text-2xl font-bold text-white"
        >
          VideoVerse
        </Link>

        <div className="flex gap-6 items-center">

          {!role && (
            <>
              <Link href="/">
                Home
              </Link>

              <Link href="/login/viewer">
                Viewer Login
              </Link>

              <Link href="/login/creator">
                Creator Login
              </Link>

              <Link href="/signup">
                Sign Up
              </Link>
            </>
          )}

          {role === "consumer" && (
            <>
              <Link href="/user">
                Discover
              </Link>

              <button
                onClick={logout}
              >
                Logout
              </button>
            </>
          )}

          {role === "creator" && (
            <>
              <Link href="/creator">
                Dashboard
              </Link>

              <button
                onClick={logout}
              >
                Logout
              </button>
            </>
          )}

        </div>

      </div>

    </nav>
  );
}