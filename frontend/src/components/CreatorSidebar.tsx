"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Upload,
  Film,
  BarChart3,
  Settings,
} from "lucide-react";

export default function CreatorSidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-64 min-h-screen bg-slate-900 border-r border-slate-800">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-white">
          SmartVideoHub
        </h1>
      </div>

      <nav className="px-4 space-y-2">

        {/* <Link
          href="/creator"
          className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800 text-white"
        >
          <LayoutDashboard size={20} />
          Dashboard
        </Link> */}
        <Link
          href="/creator"
          className={`flex items-center gap-3 p-3 rounded-lg text-white ${pathname === "/creator"
              ? "bg-blue-600"
              : "hover:bg-slate-800"
            }`}
        >
          <LayoutDashboard size={20} />
          Dashboard
        </Link>

        <Link
          href="/upload"
          className={`flex items-center gap-3 p-3 rounded-lg text-white ${pathname === "/upload"
              ? "bg-blue-600"
              : "hover:bg-slate-800"
            }`}
        >
          <Upload size={20} />
          Upload Video
        </Link>

        <Link
          href="/videos"
          className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800 text-white"
        >
          <Film size={20} />
          My Videos
        </Link>

        <Link
          href="/analytics"
          className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800 text-white"
        >
          <BarChart3 size={20} />
          Analytics
        </Link>

        <Link
          href="/settings"
          className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800 text-white"
        >
          <Settings size={20} />
          Settings
        </Link>

      </nav>
    </aside>
  );
}