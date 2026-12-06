"use client";

import { useEffect, useState } from "react";

interface UserProfile {
  name: string;
  email: string;
  role: string;
  joinedDate: string;
}

export default function SettingsPage() {

  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {

    const name =
      localStorage.getItem("videoverse_name") || "";

    const email =
      localStorage.getItem("videoverse_email") || "";

    const role =
      localStorage.getItem("videoverse_role") || "";

    const joinedDate =
      localStorage.getItem("videoverse_joinedDate") || "";

    setUser({
      name,
      email,
      role,
      joinedDate,
    });

  }, []);

  const logout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  if (!user) {
    return null;
  }

  return (
    <div className="p-8 text-white">

      <h1 className="mb-6 text-4xl font-bold">
        Settings
      </h1>

      <div className="max-w-2xl rounded-xl bg-slate-900 p-6">

        <h2 className="mb-6 text-xl font-semibold">
          Account Information
        </h2>

        <div className="space-y-5">

          <div>
            <p className="text-sm text-slate-400">
              Name
            </p>

            <p className="mt-1 text-lg">
              {user.name}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-400">
              Role
            </p>

            <span className="mt-1 inline-block rounded-full bg-blue-600/20 px-3 py-1 text-sm text-blue-400">
              {user.role}
            </span>
          </div>

        </div>

        <button
          onClick={logout}
          className="mt-8 rounded-lg bg-red-600 px-5 py-2.5 font-medium hover:bg-red-700"
        >
          Logout
        </button>

      </div>

    </div>
  );
}