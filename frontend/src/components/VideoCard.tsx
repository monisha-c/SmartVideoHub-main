"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Video } from "@/types/video";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

interface Props {
  video: Video;
}

export default function VideoCard({ video }: Props) {
  console.log("VIDEO FROM API:", video);
  console.log("VIDEO ID:", video.id);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
          throw new Error("Failed to load videos");
        }

        const data = await response.json();

        setVideos(data);
      } catch (error) {
        console.error(error);

        setError(
          error instanceof Error
            ? error.message
            : "Unable to load videos"
        );
      } finally {
        setLoading(false);
      }
    };

    loadVideos();
  }, []);

  return (
    <Link href={`/watch/${video.id}`}>
      <div className="bg-slate-900 rounded-xl overflow-hidden border border-slate-800 hover:border-blue-500 transition cursor-pointer">

        {video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            className="h-48 w-full object-cover"
          />
        ) : (
          <div className="relative flex h-48 w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-800 to-slate-950">
            <div className="text-5xl">
              ▶
            </div>

            <div className="absolute bottom-3 left-3 rounded bg-black/70 px-2 py-1 text-xs text-white">
              VIDEO
            </div>
          </div>
        )}

        <div className="p-4">
          <h3 className="font-semibold text-lg text-white">
            {video.title}
          </h3>

          <p className="text-slate-400 text-sm">
            {video.publisher}
          </p>

          <div className="mt-2 flex justify-between text-sm text-slate-500">
            <span>{video.views?.toLocaleString()} views</span>
            <span>⭐ {video.averageRating}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}