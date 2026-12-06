import Link from "next/link";
import { Video, Upload, PlayCircle } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white">
      <div className="container mx-auto px-6 py-16">
        
        {/* Header */}
        <div className="text-center mb-16">
          <div className="flex justify-center mb-4">
            <Video size={60} />
          </div>

          <h1 className="text-5xl font-bold mb-4">
            SmartVideoHub
          </h1>

          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Cloud-Native Video Sharing Platform built using
            Next.js, Azure Functions and Azure Cloud Services.
          </p>
        </div>

        {/* Role Selection */}
        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">

          {/* Creator */}
          <div className="bg-slate-800 rounded-2xl p-8 shadow-xl border border-slate-700 hover:border-blue-500 transition">
            <Upload size={50} className="mb-4 text-blue-400" />

            <h2 className="text-3xl font-semibold mb-3">
              Creator Dashboard
            </h2>

            <p className="text-gray-300 mb-6">
              Upload videos and manage metadata including
              title, publisher, producer, genre and age rating.
            </p>

            <ul className="space-y-2 text-gray-400 mb-8">
              <li>✓ Upload Video Content</li>
              <li>✓ Manage Metadata</li>
              <li>✓ View Analytics</li>
              <li>✓ Content Management</li>
            </ul>

            <Link
              href="/login/creator"
              className="block text-center bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg font-medium"
            >
              Creator Login
            </Link>
          </div>

          {/* Viewer */}
          <div className="bg-slate-800 rounded-2xl p-8 shadow-xl border border-slate-700 hover:border-purple-500 transition">
            <PlayCircle
              size={50}
              className="mb-4 text-purple-400"
            />

            <h2 className="text-3xl font-semibold mb-3">
              Viewer Portal
            </h2>

            <p className="text-gray-300 mb-6">
              Discover, search and stream videos. Leave
              comments, rate content and explore media.
            </p>

            <ul className="space-y-2 text-gray-400 mb-8">
              <li>✓ Search Videos</li>
              <li>✓ Watch Content</li>
              <li>✓ Comment & Rate</li>
              <li>✓ Personalized Experience</li>
            </ul>

            <Link
              href="/login/viewer"
              className="block text-center bg-purple-600 hover:bg-purple-700 px-6 py-3 rounded-lg font-medium"
            >
              Viewer Login
            </Link>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-16 text-gray-500">
          MSc Cloud Computing Project
        </div>
      </div>
    </main>
  );
}