"use client";

import Link from "next/link";
import { Upload, Film, Eye, Star } from "lucide-react";
import CreatorSidebar from "@/components/CreatorSidebar";
import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

interface Video {
  id: string;
  title: string;
  genre: string;
  views?: number;
  averageRating?: number;
  createdAt: string;
}

export default function CreatorPage() {

  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {

    const loadVideos = async () => {

      try {

        // const response = await fetch(
        //   `${API_URL}/videos`
        // );

        const token =
          localStorage.getItem(
            "videoverse_token"
          );

        const response =
          await fetch(
            `${API_URL}/videos/creator`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`
              }
            }
          );

        if (!response.ok) {
          throw new Error(
            "Failed to load videos"
          );
        }

        const data = await response.json();

        setVideos(data);

      } catch (error) {

        console.error(error);

      } finally {

        setLoading(false);

      }
    };

    loadVideos();

  }, []);

  const totalVideos =
    videos.length;

  const totalViews =
    videos.reduce(
      (sum, video) =>
        sum + (video.views || 0),
      0
    );

  const averageRating =
    videos.length > 0
      ? (
        videos.reduce(
          (sum, video) =>
            sum +
            (video.averageRating || 0),
          0
        ) / videos.length
      ).toFixed(1)
      : "0";

  const [deleteVideoId, setDeleteVideoId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
  if (!deleteVideoId) return;

  setIsDeleting(true);

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/videos/${deleteVideoId}`,
      {
        method: "DELETE",
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to delete video");
    }

    setVideos((prevVideos) =>
      prevVideos.filter((video) => video.id !== deleteVideoId)
    );

    setDeleteVideoId(null);

  } catch (error) {
    console.error("Delete error:", error);
    alert("Failed to delete video");
  } finally {
    setIsDeleting(false);
  }
};

  return (


    <main className="flex-1 min-h-screen bg-slate-950 text-white p-8">

      <div className="max-w-7xl mx-auto">

        <h1 className="text-4xl font-bold mb-2">
          Creator Dashboard
        </h1>

        <p className="text-slate-400 mb-8">
          Manage your video content and metadata.
        </p>

        {/* Stats */}

        <div className="grid md:grid-cols-3 gap-6 mb-10">

          <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">

            <Film className="mb-3 text-blue-400" />

            <h2 className="text-3xl font-bold">
              {totalVideos}
            </h2>

            <p className="text-slate-400">
              Videos Uploaded
            </p>

          </div>

          <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">

            <Eye className="mb-3 text-green-400" />

            <h2 className="text-3xl font-bold">
              {totalViews.toLocaleString()}
            </h2>

            <p className="text-slate-400">
              Total Views
            </p>

          </div>

          <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">

            <Star className="mb-3 text-yellow-400" />

            <h2 className="text-3xl font-bold">
              {averageRating}
            </h2>

            <p className="text-slate-400">
              Average Rating
            </p>

          </div>

        </div>

        {/* Upload */}

        <div className="mb-10">

          <Link
            href="/upload"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg font-medium"
          >
            <Upload size={20} />
            Upload New Video
          </Link>

        </div>

        {/* Recent Uploads */}

        <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">

          <div className="p-5 border-b border-slate-800">

            <h2 className="text-xl font-semibold">
              Recent Uploads
            </h2>

          </div>

          {loading ? (

            <div className="p-6">
              Loading videos...
            </div>

          ) : (

            <table className="w-full">

              <thead>

                <tr className="bg-slate-800 text-left">

                  <th className="p-4">
                    Title
                  </th>

                  <th className="p-4">
                    Genre
                  </th>

                  <th className="p-4">
                    Views
                  </th>

                  <th className="p-4">
                    Rating
                  </th>

                  <th className="p-4 text-left">
                    Uploded
                  </th>

                  <th className="p-4 text-left">
                    Actions
                  </th>

                </tr>

              </thead>

              <tbody>

                {videos.map((video) => (

                  <tr
                    key={video.id}
                    className="border-t border-slate-800"
                  >

                    <td className="p-4">
                      {video.title}
                    </td>

                    <td className="p-4">
                      {video.genre}
                    </td>

                    <td className="p-4">
                      {video.views || 0}
                    </td>

                    <td className="p-4">
                      ⭐ {video.averageRating || 0}
                    </td>

                    <td className="p-4">
                      {new Date(
                        video.createdAt).toLocaleDateString()}
                    </td>

                    <td className="p-4">

                      <div className="flex gap-2">

                        <button
                          className="px-3 py-1 bg-blue-600 rounded"
                        >
                          Edit
                        </button>

                        <button
                           onClick={() => setDeleteVideoId(video.id)}
  className="px-3 py-1 bg-red-600 rounded hover:bg-red-700"
                        >
                          Delete
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          )}

          {deleteVideoId && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">

      <h2 className="text-xl font-semibold text-gray-900">
        Delete Video?
      </h2>

      <p className="mt-2 text-sm text-gray-600">
        Are you sure you want to delete this video? This action cannot be
        undone.
      </p>

      <div className="mt-6 flex justify-end gap-3">

        <button
          onClick={() => setDeleteVideoId(null)}
          disabled={isDeleting}
          className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
        >
          {isDeleting ? "Deleting..." : "Delete"}
        </button>

      </div>

    </div>
  </div>
)}

        </div>

      </div>

    </main>

  );
}