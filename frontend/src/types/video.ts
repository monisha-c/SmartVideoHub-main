export interface Video {
  id: string;
  title: string;
  publisher: string;
  producer: string;
  genre: string;
  ageRating: string;
  thumbnailUrl: string;
  videoUrl: string;
  views?: number;
  averageRating?: number;
  createdAt?: string;
  uploadStatus?: "pending" | "uploading" | "uploaded" | "validated" | "published" | "failed";
}