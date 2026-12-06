"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import VideoCard from "@/components/VideoCard";
import { Video } from "@/types/video";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:7071/api";

export default function UserPage() {

  const [videos, setVideos] =
    useState<Video[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [genre, setGenre] =
    useState("");

  const [ageRating, setAgeRating] =
    useState("");

  const [publisher, setPublisher] =
    useState("");

  const [sortBy, setSortBy] =
    useState("latest");

  const [suggestions, setSuggestions] =
    useState<any[]>([]);

  const [searchTime, setSearchTime] =
    useState(0);

  // ======================================
  // Load videos
  // ======================================

  const loadVideos = async (
    searchValue = search,
    genreValue = genre,
    ageRatingValue = ageRating
  ) => {

    try {

      setLoading(true);
      setError("");

      const params =
        new URLSearchParams();

      if (searchValue.trim()) {
        params.set(
          "q",
          searchValue.trim()
        );
      }

      if (genreValue) {
        params.set(
          "genre",
          genreValue
        );
      }

      if (ageRatingValue) {
        params.set(
          "ageRating",
          ageRatingValue
        );
      }

      if (publisher) {
        params.set(
          "publisher",
          publisher
        );
      }

      params.set(
        "sortBy",
        sortBy
      );

      const queryString =
        params.toString();

      const url =
        queryString
          ? `${API_URL}/search/videos?${queryString}`
          : `${API_URL}/videos`;

      console.log(
        "Loading videos:",
        url
      );

      const start = performance.now();

      const response =
        await fetch(url);

      if (!response.ok) {
        throw new Error(
          "Failed to load videos"
        );
      }

      const data =
        await response.json();

      console.log(
        "Videos from API:",
        data
      );

      const end =
        performance.now();

      setSearchTime(
        Math.round(end - start)
      );

      setVideos(Array.isArray(data) ? data.filter((video: Video) => (video as Video & { uploadStatus?: string }).uploadStatus === "published") : []);

    } catch (error) {

      console.error(
        "Error loading videos:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Unable to load videos"
      );

    } finally {

      setLoading(false);

    }
  };

  // ======================================
  // Initial load
  // ======================================

  useEffect(() => {
    loadVideos("", "", "");
  }, []);

  useEffect(() => {

    if (
      search.trim().length < 2
    ) {

      setSuggestions([]);
      return;
    }

    const timer =
      setTimeout(async () => {

        const response =
          await fetch(
            `${API_URL}/videos/suggestions?q=${search}`
          );

        if (response.ok) {

          const data =
            await response.json();

          setSuggestions(data);
        }

      }, 300);

    return () =>
      clearTimeout(timer);

  }, [search]);

  // ======================================
  // Search
  // ======================================

  const handleSearch = () => {

    loadVideos(
      search,
      genre,
      ageRating
    );

  };

  // ======================================
  // Clear filters
  // ======================================

  const clearFilters = () => {

    setSearch("");
    setGenre("");
    setAgeRating("");

    loadVideos(
      "",
      "",
      ""
    );

  };

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">

      <div className="max-w-7xl mx-auto">

        {/* ==================================
            Header
        ================================== */}

        <h1 className="text-4xl font-bold mb-8">
          Discover Videos
        </h1>

        {/* ==================================
            Search
        ================================== */}

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-10">

          <h2 className="text-xl font-semibold mb-5">
            Search Videos
          </h2>

          <div className="grid md:grid-cols-4 gap-4">

            {/* Search text */}

            <div className="relative md:col-span-2">

              <Search
                className="absolute left-4 top-3.5 text-slate-400"
                size={20}
              />

              <input
                type="text"
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter"
                  ) {
                    handleSearch();
                  }
                }}
                placeholder="Search title, publisher, producer, genre..."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-3 pl-12 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />

              {
                suggestions.length > 0 && (

                  <div className="absolute top-full left-0 right-0 bg-slate-900 border border-slate-700 rounded-lg mt-1 z-50">

                    {suggestions.map(
                      (item) => (

                        <button
                          key={item.id}
                          onClick={() => {

                            setSearch(
                              item.title
                            );

                            setSuggestions(
                              []
                            );
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-slate-800"
                        >
                          {item.title}
                        </button>

                      )
                    )}

                  </div>

                )
              }

            </div>

            {/* Genre */}

            <select
              value={genre}
              onChange={(e) => {
                setGenre(e.target.value);
              }}
              className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >

              <option value="">
                All Genres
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

              <option value="News">
                News
              </option>

            </select>

            <select
              value={publisher}
              onChange={(e) =>
                setPublisher(
                  e.target.value
                )
              }
              className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-3"
            >

              <option value="">
                All Publishers
              </option>

              <option value="VideoVerse">
                VideoVerse
              </option>

            </select>

            {/* Age Rating */}

            <select
              value={ageRating}
              onChange={(e) => {
                setAgeRating(e.target.value);
              }}
              className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >

              <option value="">
                All Ratings
              </option>

              <option value="U">
                U
              </option>

              <option value="PG">
                PG
              </option>

              <option value="12">
                12
              </option>

              <option value="15">
                15
              </option>

              <option value="18">
                18
              </option>

            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value
                )
              }
              className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-3"
            >

              <option value="latest">
                Latest
              </option>

              <option value="views">
                Most Viewed
              </option>

              <option value="rating">
                Highest Rated
              </option>

              <option value="title">
                Title A-Z
              </option>

            </select>

          </div>

          {/* Buttons */}

          <div className="flex gap-3 mt-5">

            <button
              onClick={handleSearch}
              className="bg-purple-600 hover:bg-purple-700 px-6 py-3 rounded-lg font-medium transition"
            >
              Search
            </button>

            <button
              onClick={clearFilters}
              className="bg-slate-800 hover:bg-slate-700 px-6 py-3 rounded-lg font-medium transition"
            >
              Clear
            </button>

          </div>

        </div>

        {/* ==================================
            Results heading
        ================================== */}

        <div className="flex items-center justify-between mb-6">

          <h2 className="text-2xl font-semibold">
            {search ||
              genre ||
              ageRating
              ? "Search Results"
              : "Latest Videos"}
          </h2>

          <div className="text-right text-sm text-slate-400">

            <div>
              {videos.length} videos found
            </div>

            <div>
              Search time:
              {searchTime} ms
            </div>

          </div>

        </div>

        {/* ==================================
            Loading
        ================================== */}

        {loading && (
          <p className="text-gray-400">
            Loading videos...
          </p>
        )}

        {/* ==================================
            Error
        ================================== */}

        {error && (
          <p className="text-red-400">
            {error}
          </p>
        )}

        {/* ==================================
            Empty
        ================================== */}

        {!loading &&
          !error &&
          videos.length === 0 && (
            <div className="text-center py-16">

              <p className="text-gray-400 text-lg">
                No videos found.
              </p>

              <p className="text-slate-500 mt-2">
                Try changing your search
                or filters.
              </p>

            </div>
          )}

        {/* ==================================
            Video Cards
        ================================== */}

        {!loading &&
          !error &&
          videos.length > 0 && (

            <div className="grid md:grid-cols-3 gap-6">

              {videos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                />
              ))}

            </div>

          )}

      </div>

    </main>
  );
}