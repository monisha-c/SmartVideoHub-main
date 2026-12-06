"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";

import { Bar } from "react-chartjs-2";
import { useEffect, useState } from "react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
);

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

export default function AnalyticsPage() {

  const [videos, setVideos] =
    useState<any[]>([]);

  useEffect(() => {

    fetch(
      `${API_URL}/videos`
    )
      .then((r) => r.json())
      .then(setVideos);

  }, []);

  const totalVideos =
    videos.length;

  const totalViews =
    videos.reduce(
      (sum, v) =>
        sum + (v.views || 0),
      0
    );

  const avgRating =
    videos.length
      ? (
        videos.reduce(
          (sum, v) =>
            sum +
            (v.averageRating || 0),
          0
        ) / videos.length
      ).toFixed(1)
      : "0";

  const mostViewedVideo = videos.length
    ? videos.reduce(
      (max, current) =>
        current.views >
          max.views
          ? current
          : max
    )
    : null;

  const highestRatedVideo =
    videos.length
      ? videos.reduce(
        (max, current) =>
          current.averageRating >
            max.averageRating
            ? current
            : max
      )
      : null;

  const chartData = {
    labels: videos.map((v) => v.title),

    datasets: [
      {
        label: "Views",
        data: videos.map((v) => v.views || 0),

        backgroundColor: "rgba(59, 130, 246, 0.7)",
        borderColor: "rgba(59, 130, 246, 1)",
        borderWidth: 1,
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    responsive: true,

    plugins: {
      legend: {
        labels: {
          color: "#e2e8f0", // slate-200
        },
      },
    },

    scales: {
      x: {
        ticks: {
          color: "#94a3b8", // slate-400
        },
        grid: {
          color: "rgba(148,163,184,0.1)",
        },
      },

      y: {
        ticks: {
          color: "#94a3b8",
        },
        grid: {
          color: "rgba(148,163,184,0.1)",
        },
      },
    },
  };

  const ratingChartData = {
    labels: videos.map((v) => v.title),

    datasets: [
      {
        label: "Rating",
        data: videos.map(
          (v) => v.averageRating || 0
        ),

        backgroundColor:
          "rgba(245, 158, 11, 0.7)",
      },
    ],
  };

  return (
    <div className="p-8 text-white">

      <h1 className="text-4xl font-bold mb-8">
        Analytics
      </h1>

      <div className="grid md:grid-cols-3 gap-6">

        <div className="bg-slate-900 p-6 rounded-xl">
          <h2>Total Videos</h2>
          <p className="text-3xl font-bold">
            {totalVideos}
          </p>
        </div>

        <div className="bg-slate-900 p-6 rounded-xl">
          <h2>Total Views</h2>
          <p className="text-3xl font-bold">
            {totalViews}
          </p>
        </div>

        <div className="bg-slate-900 p-6 rounded-xl">
          <h2>Average Rating</h2>
          <p className="text-3xl font-bold">
            ⭐ {avgRating}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mt-6">

          <div className="bg-slate-900 p-6 rounded-xl">

            <h2 className="text-lg mb-2">
              Most Viewed Video
            </h2>

            <p className="text-2xl font-bold">
              {mostViewedVideo?.title || "N/A"}
            </p>

            <p className="text-slate-400">
              {mostViewedVideo?.views || 0}
              {" "}views
            </p>

          </div>

          <div className="bg-slate-900 p-6 rounded-xl">

            <h2 className="text-lg mb-2">
              Highest Rated Video
            </h2>

            <p className="text-2xl font-bold">
              {highestRatedVideo?.title || "N/A"}
            </p>

            <p className="text-slate-400">
              ⭐ {highestRatedVideo?.averageRating || 0}
            </p>

          </div>

        </div>

      </div>

      <div className="bg-slate-900 p-6 rounded-xl mt-8">

        <h2 className="text-xl font-semibold mb-4">
          Views Per Video
        </h2>

        <Bar
          data={chartData}
          options={chartOptions}
        />

      </div>

      <div className="bg-slate-900 p-6 rounded-xl mt-8">
        <h2 className="text-xl font-semibold mb-4">
          Ratings Per Video
        </h2>

        <Bar
          data={ratingChartData}
          options={chartOptions}
        />
      </div>

    </div>
  );
}