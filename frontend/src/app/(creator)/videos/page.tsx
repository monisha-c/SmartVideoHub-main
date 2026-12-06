"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

interface Video {
  id: string;
  title: string;
  genre: string;
  views: number;
  averageRating: number;
  createdAt: string;
}


export default function MyVideosPage() {
  const [videos, setVideos] =
    useState<Video[]>([]);

  const [loading, setLoading] =
    useState(true);

  useEffect(() => {

    const loadVideos =
      async () => {

        // const response =
        //   await fetch(
        //     `${API_URL}/videos`
        //   );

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

        const data =
          await response.json();

        setVideos(data);

        setLoading(false);
      };

    loadVideos();

  }, []);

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
    <div className="p-8 text-white">

      <h1 className="text-4xl font-bold mb-6">
        My Videos
      </h1>

      {loading && (
        <p>Loading...</p>
      )}

      {!loading && (

        <div className="bg-slate-900 rounded-xl overflow-hidden">

          <table className="w-full">

            <thead>

              <tr className="bg-slate-800">

                <th className="p-4 text-left">
                  Title
                </th>

                <th className="p-4 text-left">
                  Genre
                </th>

                <th className="p-4 text-left">
                  Views
                </th>

                <th className="p-4 text-left">
                  Rating
                </th>

                <th className="p-4 text-left">
                  Uploaded
                </th>

                <th className="p-4 text-left">
                  Actions
                </th>

              </tr>

            </thead>

            <tbody>

              {videos.map(
                (video) => (

                  <tr
                    key={video.id}
                    className="border-t border-slate-700"
                  >

                    <td className="p-4">
                      {video.title}
                    </td>

                    <td className="p-4">
                      {video.genre}
                    </td>

                    <td className="p-4">
                      {video.views}
                    </td>

                    <td className="p-4">
                      ⭐ {video.averageRating}
                    </td>

                    <td className="p-4">
                      {new Date(
                        video.createdAt
                      ).toLocaleDateString()}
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

                )
              )}

            </tbody>

          </table>

        </div>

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
  );
}