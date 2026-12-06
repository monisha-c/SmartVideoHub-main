"use client";

import { FormEvent, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

export default function UploadPage() {
  const [title, setTitle] = useState("");
  const [publisher, setPublisher] = useState("");
  const [producer, setProducer] = useState("");
  const [genre, setGenre] = useState("");
  const [ageRating, setAgeRating] = useState("");
  const [description, setDescription] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "published" | "failed">("idle");
  const [error, setError] = useState("");

  const handleUpload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setUploadStatus("idle");

    if (!videoFile) {
      setError("Please select a video file.");
      return;
    }

    if (!title || !publisher || !producer || !genre || !ageRating) {
      setError("Please fill in all required fields.");
      return;
    }

    setUploading(true);
    setUploadStatus("uploading");

    try {
      const formData = new FormData();

      formData.append("title", title);
      formData.append("publisher", publisher);
      formData.append("producer", producer);
      formData.append("genre", genre);
      formData.append("ageRating", ageRating);
      formData.append("description", description);
      formData.append("video", videoFile);

      const token =
          localStorage.getItem(
            "videoverse_token"
          );
          
      const response = await fetch(
        `${API_URL}/videos/upload`,
        {
          headers: {
                Authorization:
                  `Bearer ${token}`
          },
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Video upload failed.");
      }

      setUploadStatus("published");
      setMessage("Published successfully. Blob Storage verification completed and the video is now available to viewers.");

      console.log("Uploaded video:", data.video);

      setTitle("");
      setPublisher("");
      setProducer("");
      setGenre("");
      setAgeRating("");
      setDescription("");
      setVideoFile(null);

      const fileInput = document.getElementById(
        "video"
      ) as HTMLInputElement | null;

      if (fileInput) {
        fileInput.value = "";
      }
    } catch (error) {
      console.error("Upload error:", error);

      setUploadStatus("failed");
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong while uploading."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <main className="text-white px-6 py-10">
      <div className="mx-auto max-w-3xl">

        {/* Header */}
        <div className="mb-8">
          <p className="mb-2 text-sm font-medium text-blue-400">
            CREATOR DASHBOARD
          </p>

          <h1 className="text-4xl font-bold">
            Upload Video
          </h1>

          <p className="mt-2 text-slate-400">
            Upload your video and provide the required metadata.
          </p>
        </div>

        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-8"
        >

          {/* Video */}
          <div>
            <label
              htmlFor="video"
              className="mb-2 block text-sm font-medium"
            >
              Video File *
            </label>

            <input
              id="video"
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(e) =>
                setVideoFile(
                  e.target.files?.[0] || null
                )
              }
              className="block w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-slate-300"
            />

            {videoFile && (
              <p className="mt-2 text-sm text-slate-400">
                Selected: {videoFile.name}
              </p>
            )}
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="title"
              className="mb-2 block text-sm font-medium"
            >
              Title *
            </label>

            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) =>
                setTitle(e.target.value)
              }
              placeholder="Enter video title"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              required
            />
          </div>

          {/* Publisher */}
          <div>
            <label
              htmlFor="publisher"
              className="mb-2 block text-sm font-medium"
            >
              Publisher *
            </label>

            <input
              id="publisher"
              type="text"
              value={publisher}
              onChange={(e) =>
                setPublisher(e.target.value)
              }
              placeholder="Enter publisher"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              required
            />
          </div>

          {/* Producer */}
          <div>
            <label
              htmlFor="producer"
              className="mb-2 block text-sm font-medium"
            >
              Producer *
            </label>

            <input
              id="producer"
              type="text"
              value={producer}
              onChange={(e) =>
                setProducer(e.target.value)
              }
              placeholder="Enter producer"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              required
            />
          </div>

          {/* Genre */}
          <div>
            <label
              htmlFor="genre"
              className="mb-2 block text-sm font-medium"
            >
              Genre *
            </label>

            <select
              id="genre"
              value={genre}
              onChange={(e) =>
                setGenre(e.target.value)
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              required
            >
              <option value="">
                Select genre
              </option>

              <option value="Technology">
                Technology
              </option>

              <option value="Education">
                Education
              </option>

              <option value="Entertainment">
                Entertainment
              </option>

              <option value="Sports">
                Sports
              </option>

              <option value="Documentary">
                Documentary
              </option>

              <option value="Music">
                Music
              </option>

              <option value="Other">
                Other
              </option>
            </select>
          </div>

          {/* Age Rating */}
          <div>
            <label
              htmlFor="ageRating"
              className="mb-2 block text-sm font-medium"
            >
              Age Rating *
            </label>

            <select
              id="ageRating"
              value={ageRating}
              onChange={(e) =>
                setAgeRating(e.target.value)
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
              required
            >
              <option value="">
                Select age rating
              </option>

              <option value="U">U</option>
              <option value="PG">PG</option>
              <option value="12">12</option>
              <option value="15">15</option>
              <option value="18">18</option>
            </select>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="description"
              className="mb-2 block text-sm font-medium"
            >
              Description
            </label>

            <textarea
              id="description"
              value={description}
              onChange={(e) =>
                setDescription(e.target.value)
              }
              placeholder="Describe your video..."
              rows={5}
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          {/* Error */}
          {uploadStatus === "uploading" && (
            <div role="status" className="rounded-lg border border-blue-800 bg-blue-950/40 p-4 text-sm text-blue-200">
              <p className="font-semibold">Uploading and validating</p>
              <p className="mt-1 text-blue-300">Your file is being sent to Blob Storage. The server will verify the stored file before publishing it.</p>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-red-800 bg-red-950/40 p-4 text-sm text-red-300">
              <p className="font-semibold">Upload failed</p>
              <p className="mt-1">{error}</p>
              <p className="mt-1 text-xs text-red-400">The video has not been made available to viewers.</p>
            </div>
          )}

          {/* Success */}
          {message && (
            <div role="status" className="rounded-lg border border-green-800 bg-green-950/40 p-4 text-sm text-green-300">
              <p className="font-semibold">Published</p>
              <p className="mt-1">{message}</p>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={uploading}
            className="w-full rounded-lg bg-blue-600 px-6 py-3 font-semibold transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading
              ? "Uploading..."
              : "Upload Video"}
          </button>

        </form>

        {/* Storage information */}
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <h2 className="font-semibold">
            Cloud Storage
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Your video file is stored in Azure Blob
            Storage, while video metadata is stored in
            Azure Cosmos DB.
          </p>
        </div>

      </div>
    </main>
  );
}