"use client";

import { useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:7071/api";

interface Video {
  id: string;
  title: string;
  genre?: string;
  views?: number;
  averageRating?: number;
  createdAt?: string;
  uploadStatus?: string;
}

function statusStyle(status?: string) {
  switch ((status || "unknown").toLowerCase()) {
    case "published": return "bg-green-900/60 text-green-300 border-green-700";
    case "validated": return "bg-blue-900/60 text-blue-300 border-blue-700";
    case "uploaded": return "bg-cyan-900/60 text-cyan-300 border-cyan-700";
    case "uploading": return "bg-amber-900/60 text-amber-300 border-amber-700";
    case "failed": return "bg-red-900/60 text-red-300 border-red-700";
    default: return "bg-slate-800 text-slate-300 border-slate-600";
  }
}

export default function MyVideosPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [deleteVideoId, setDeleteVideoId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const loadVideos = async () => {
      try {
        const token = localStorage.getItem("videoverse_token");
        const response = await fetch(`${API_URL}/videos/creator`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load your videos");
        setVideos(Array.isArray(data) ? data : []);
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : "Unable to load your videos");
      } finally {
        setLoading(false);
      }
    };
    loadVideos();
  }, []);

  const handleDelete = async () => {
    if (!deleteVideoId) return;
    setIsDeleting(true);
    try {
      const token = localStorage.getItem("videoverse_token");
      const response = await fetch(`${API_URL}/videos/${deleteVideoId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to delete video");
      setVideos((previous) => previous.filter((video) => video.id !== deleteVideoId));
      setDeleteVideoId(null);
    } catch (error) {
      console.error("Delete error:", error);
      alert(error instanceof Error ? error.message : "Failed to delete video");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-8 text-white">
      <h1 className="text-4xl font-bold mb-6">My Videos</h1>

      {loading && <p className="text-slate-400">Loading your videos...</p>}
      {!loading && loadError && (
        <p role="alert" className="mb-4 rounded-lg border border-red-800 bg-red-950/40 p-4 text-red-300">{loadError}</p>
      )}
      {!loading && !loadError && videos.length === 0 && (
        <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-slate-400">You have not uploaded any videos yet.</p>
      )}

      {!loading && !loadError && videos.length > 0 && (
        <div className="bg-slate-900 rounded-xl overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-800">
                <th className="p-4 text-left">Title</th>
                <th className="p-4 text-left">Genre</th>
                <th className="p-4 text-left">Upload Status</th>
                <th className="p-4 text-left">Views</th>
                <th className="p-4 text-left">Rating</th>
                <th className="p-4 text-left">Uploaded</th>
                <th className="p-4 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {videos.map((video) => (
                <tr key={video.id} className="border-t border-slate-700">
                  <td className="p-4">{video.title}</td>
                  <td className="p-4">{video.genre || "—"}</td>
                  <td className="p-4">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusStyle(video.uploadStatus)}`}>
                      {(video.uploadStatus || "unknown").replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="p-4">{video.views ?? 0}</td>
                  <td className="p-4">⭐ {video.averageRating ?? 0}</td>
                  <td className="p-4">{video.createdAt ? new Date(video.createdAt).toLocaleDateString() : "—"}</td>
                  <td className="p-4">
                    <button onClick={() => setDeleteVideoId(video.id)} className="px-3 py-1 bg-red-600 rounded hover:bg-red-700">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {deleteVideoId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-semibold text-gray-900">Delete Video?</h2>
            <p className="mt-2 text-sm text-gray-600">Are you sure you want to delete this video? This action cannot be undone.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setDeleteVideoId(null)} disabled={isDeleting} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-100 disabled:opacity-50">Cancel</button>
              <button onClick={handleDelete} disabled={isDeleting} className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50">{isDeleting ? "Deleting..." : "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
