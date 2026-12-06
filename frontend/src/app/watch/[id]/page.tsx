"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

interface Video {
  id: string;
  title: string;
  publisher: string;
  producer: string;
  genre: string;
  ageRating: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  uploadedBy: string;
  views: number;
  averageRating: number;
  createdAt: string;
}

interface Comment {
  id: string;
  userId: string;
  userName: string;
  comment: string;
  createdAt: string;
}

interface WatchPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function WatchPage({
  params,
}: WatchPageProps) {
  const [video, setVideo] =
    useState<Video | null>(null);

  const [streamUrl, setStreamUrl] =
    useState("");

  const [comments, setComments] =
    useState<Comment[]>([]);

  const [commentText, setCommentText] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [commentsLoading, setCommentsLoading] =
    useState(true);

  const [commentSubmitting, setCommentSubmitting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [commentError, setCommentError] =
    useState("");

  const [videoId, setVideoId] =
    useState("");

  const [rating, setRating] = useState(0);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [ratingMessage, setRatingMessage] = useState("");

  useEffect(() => {
    const loadVideo = async () => {
      try {
        const { id } = await params;

        setVideoId(id);

        // --------------------------------
        // 1. Get video metadata
        // --------------------------------

        const response = await fetch(
          `${API_URL}/videos/${id}`
        );

        console.log(
          "Video API:",
          `${API_URL}/videos/${id}`
        );

        if (!response.ok) {
          throw new Error(
            "Video not found"
          );
        }

        const data =
          await response.json();

        setVideo(data);
        if (data.userRating) {
          setRating(data.userRating);
        }

        // Record video view

        try {
          await fetch(
            `${API_URL}/videos/${id}/view`,
            {
              method: "POST",
            }
          );
        } catch (error) {
          console.error(
            "Unable to record view:",
            error
          );
        }

        // --------------------------------
        // 2. Request temporary SAS URL
        // --------------------------------

        const streamResponse =
          await fetch(
            `${API_URL}/videos/${id}/stream`
          );

        if (!streamResponse.ok) {
          throw new Error(
            "Unable to generate secure video URL"
          );
        }

        const streamData =
          await streamResponse.json();

        // --------------------------------
        // 3. Store secure URL
        // --------------------------------

        setStreamUrl(
          streamData.videoUrl
        );

        // --------------------------------
        // 4. Load comments
        // --------------------------------

        await loadComments(id);

      } catch (err) {
        console.error(err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load video."
        );
      } finally {
        setLoading(false);
      }
    };

    loadVideo();
  }, [params]);

  // ======================================
  // Load Comments
  // ======================================

  const loadComments = async (
    id: string
  ) => {
    try {
      setCommentsLoading(true);
      setCommentError("");

      const response =
        await fetch(
          `${API_URL}/videos/${id}/comments`
        );

      if (!response.ok) {
        throw new Error(
          "Unable to load comments"
        );
      }

      const data =
        await response.json();

      setComments(data);

    } catch (err) {
      console.error(
        "Comments error:",
        err
      );

      setCommentError(
        err instanceof Error
          ? err.message
          : "Unable to load comments"
      );
    } finally {
      setCommentsLoading(false);
    }
  };

  // ======================================
  // Handle Ratings
  // ======================================

  const handleRating = async (value: number) => {
    const token = getToken();

    if (!token) {
      setRatingMessage(
        "Please sign in to rate this video."
      );
      return;
    }

    try {
      setRatingSubmitting(true);
      setRatingMessage("");

      const response = await fetch(
        `${API_URL}/videos/${videoId}/rating`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            rating: value,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to save rating"
        );
      }

      setRating(value);

      setVideo((previous) =>
        previous
          ? {
            ...previous,
            averageRating:
              data.averageRating,
          }
          : previous
      );

      setRatingMessage(
        "Rating saved successfully!"
      );

    } catch (err) {
      setRatingMessage(
        err instanceof Error
          ? err.message
          : "Unable to save rating"
      );
    } finally {
      setRatingSubmitting(false);
    }
  };

  // ======================================
  // Submit Comment
  // ======================================

  const handleCommentSubmit =
    async (
      e: React.FormEvent<HTMLFormElement>
    ) => {
      e.preventDefault();

      setCommentError("");

      const trimmedComment =
        commentText.trim();

      if (!trimmedComment) {
        setCommentError(
          "Please enter a comment."
        );
        return;
      }

      if (!videoId) {
        setCommentError(
          "Video ID is missing."
        );
        return;
      }

      const token = getToken();

      if (!token) {
        setCommentError(
          "Please sign in to comment."
        );
        return;
      }

      try {
        setCommentSubmitting(true);

        const response =
          await fetch(
            `${API_URL}/videos/${videoId}/comments`,
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",

                Authorization:
                  `Bearer ${token}`,
              },

              body: JSON.stringify({
                comment:
                  trimmedComment,
              }),
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ||
            "Unable to post comment"
          );
        }

        // Add newly-created comment
        // immediately to the UI
        setComments((previous) => [
          ...previous,
          data.comment,
        ]);

        // Clear textbox
        setCommentText("");

      } catch (err) {
        console.error(
          "Post comment error:",
          err
        );

        setCommentError(
          err instanceof Error
            ? err.message
            : "Unable to post comment"
        );
      } finally {
        setCommentSubmitting(false);
      }
    };

  // ======================================
  // Loading
  // ======================================

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <p className="text-lg">
          Loading video...
        </p>
      </main>
    );
  }

  // ======================================
  // Error
  // ======================================

  if (error || !video) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-3">
            Video Not Found
          </h1>

          <p className="text-slate-400">
            {error ||
              "The requested video could not be found."}
          </p>
        </div>
      </main>
    );
  }

  // ======================================
  // Main UI
  // ======================================

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">

      <div className="max-w-6xl mx-auto">

        {/* ==============================
            Video Player
        ============================== */}

        <div className="aspect-video bg-black rounded-xl overflow-hidden mb-6">

          {streamUrl ? (
            <video
              controls
              className="h-full w-full"
              poster={
                video.thumbnailUrl ||
                undefined
              }
            >
              <source
                src={streamUrl}
                type="video/mp4"
              />

              Your browser does not support
              video playback.
            </video>
          ) : (
            <div className="flex h-full items-center justify-center">
              <p className="text-slate-400">
                Loading secure video...
              </p>
            </div>
          )}

        </div>

        {/* ==============================
            Title
        ============================== */}

        <h1 className="text-3xl font-bold mb-3">
          {video.title}
        </h1>

        {/* ==============================
            Metadata
        ============================== */}

        <div className="flex flex-wrap gap-3 text-sm text-slate-400 mb-6">

          <span>
            Publisher:{" "}
            {video.publisher}
          </span>

          <span>•</span>

          <span>
            Producer:{" "}
            {video.producer}
          </span>

          <span>•</span>

          <span>
            Genre: {video.genre}
          </span>

          <span>•</span>

          <span>
            Age Rating:{" "}
            {video.ageRating}
          </span>

        </div>

        {/* ==============================
            Statistics
        ============================== */}

        <div className="flex gap-6 mb-6">

          <div>
            <p className="text-xl font-semibold">
              {video.views.toLocaleString()}
            </p>

            <p className="text-slate-400 text-sm">
              Views
            </p>
          </div>

          <div>
            <p className="text-xl font-semibold">
              ⭐ {video.averageRating.toFixed(1)}
            </p>

            <p className="text-slate-400 text-sm">
              Rating
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-8">

            <h2 className="text-xl font-semibold mb-4">
              Rate this video
            </h2>

            <div className="flex gap-2">

              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={ratingSubmitting}
                  onClick={() => handleRating(value)}
                  className={`text-3xl transition ${value <= rating
                    ? "text-yellow-400"
                    : "text-slate-600 hover:text-yellow-300"
                    }`}
                >
                  ★
                </button>
              ))}

            </div>

            {ratingMessage && (
              <p className="text-sm text-slate-400 mt-3">
                {ratingMessage}
              </p>
            )}

          </div>

        </div>

        {/* ==============================
            Description
        ============================== */}

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-8">

          <h2 className="text-xl font-semibold mb-3">
            Description
          </h2>

          <p className="text-slate-300 leading-relaxed">
            {video.description}
          </p>

        </div>

        {/* ==============================
            Comments
        ============================== */}

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">

          <h2 className="text-2xl font-semibold mb-6">
            Comments
          </h2>

          {/* Add Comment */}

          <form
            onSubmit={
              handleCommentSubmit
            }
            className="mb-8"
          >

            <textarea
              value={commentText}
              onChange={(e) =>
                setCommentText(
                  e.target.value
                )
              }
              placeholder="Write a comment..."
              rows={4}
              maxLength={1000}
              className="w-full p-4 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
            />

            <div className="flex items-center justify-between mt-3">

              <span className="text-xs text-slate-500">
                {commentText.length}/1000
              </span>

              <button
                type="submit"
                disabled={
                  commentSubmitting
                }
                className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 rounded-lg font-medium transition"
              >
                {commentSubmitting
                  ? "Posting..."
                  : "Post Comment"}
              </button>

            </div>

          </form>

          {/* Comment Error */}

          {commentError && (
            <div className="bg-red-950/40 border border-red-900 text-red-400 rounded-lg p-3 mb-6">
              {commentError}
            </div>
          )}

          {/* Comments List */}

          {commentsLoading ? (
            <p className="text-slate-400">
              Loading comments...
            </p>
          ) : comments.length === 0 ? (
            <p className="text-slate-400">
              No comments yet. Be the
              first to comment!
            </p>
          ) : (
            <div className="space-y-4">

              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="bg-slate-800 rounded-xl p-4"
                >

                  <div className="flex items-start gap-3">

                    <div className="h-10 w-10 rounded-full bg-purple-600 flex items-center justify-center font-bold text-white">
                      {comment.userName.charAt(0).toUpperCase()}
                    </div>

                    <div className="flex-1">

                      <div className="flex items-center justify-between mb-2">

                        <p className="font-semibold text-white">
                          {comment.userName}
                        </p>

                        <p className="text-xs text-slate-500">
                          {new Date(
                            comment.createdAt
                          ).toLocaleString()}
                        </p>

                      </div>

                      <p className="text-slate-300 leading-relaxed">
                        {comment.comment}
                      </p>

                    </div>

                  </div>

                </div>
              ))}

            </div>
          )}

        </div>

      </div>

    </main>
  );
}