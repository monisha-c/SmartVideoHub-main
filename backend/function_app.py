import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import azure.functions as func
import bcrypt
import jwt
import psycopg2
from psycopg2.extras import RealDictCursor
from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions

app = func.FunctionApp()

# PostgreSQL replaces Cosmos DB. Set DATABASE_URL in local.settings.json / Azure app settings.
DATABASE_URL = os.environ["DATABASE_URL"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_EXPIRY_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "24"))
STORAGE_CONNECTION_STRING = os.environ["STORAGE_CONNECTION_STRING"]
STORAGE_CONTAINER = os.environ["STORAGE_CONTAINER"]

blob_service_client = BlobServiceClient.from_connection_string(STORAGE_CONNECTION_STRING)
blob_container_client = blob_service_client.get_container_client(STORAGE_CONTAINER)


def get_db_connection():
    return psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor, connect_timeout=10)


def json_response(data, status_code=200):
    return func.HttpResponse(json.dumps(data, default=lambda value: value.isoformat() if hasattr(value, "isoformat") else (float(value) if isinstance(value, Decimal) else str(value))), status_code=status_code, mimetype="application/json")


def row_to_video(row):
    if not row:
        return None
    return {
        "id": row["id"], "tenantId": "videoverse", "title": row["title"],
        "publisher": row.get("publisher"), "producer": row.get("producer"),
        "genre": row.get("genre"), "ageRating": row.get("age_rating"),
        "description": row.get("description") or "", "aiDescription": "",
        "aiProcessingStatus": "not_configured",
        "aiProcessingError": None, "videoIndexerId": None,
        "videoUrl": row.get("video_url") or "", "thumbnailUrl": row.get("thumbnail_url") or "",
        "uploadedBy": row.get("uploaded_by"), "uploadedByName": row.get("uploaded_by_name") or "",
        "views": row.get("views", 0), "averageRating": float(row.get("average_rating") or 0),
        "ratingsCount": row.get("ratings_count", 0), "createdAt": row.get("created_at"),
        "uploadStatus": row.get("upload_status")
    }


def get_video_record(cur, video_id):
    cur.execute("SELECT * FROM videos WHERE id = %s", (video_id,))
    return cur.fetchone()


def get_current_user(req):
    auth_header = req.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    try:
        return jwt.decode(auth_header.split(" ", 1)[1], JWT_SECRET, algorithms=["HS256"])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None

@app.route(route="ping", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def ping(req: func.HttpRequest):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT current_database() AS database, version() AS version")
                row = cur.fetchone()
        return json_response({"status": "ok", "database": row["database"], "storage": "configured"})
    except Exception as exc:
        return json_response({"status": "error", "error": str(exc)}, 503)


@app.route(route="auth/signup", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def signup(req: func.HttpRequest):
    try:
        body = req.get_json()
        full_name, email, password = body.get("fullName"), (body.get("email") or "").strip().lower(), body.get("password")
        if not full_name or not email or not password:
            return json_response({"error": "Full name, email and password are required"}, 400)
        password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        user_id = str(uuid.uuid4())
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM users WHERE LOWER(email) = %s", (email,))
                if cur.fetchone():
                    return json_response({"error": "User already exists"}, 409)
                cur.execute("INSERT INTO users (id, full_name, email, password_hash, role) VALUES (%s,%s,%s,%s,'consumer')", (user_id, full_name, email, password_hash))
        return json_response({"message": "Signup successful"}, 201)
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="auth/login", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def login(req: func.HttpRequest):
    try:
        body = req.get_json()
        email, password = (body.get("email") or "").strip().lower(), body.get("password") or ""
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT * FROM users WHERE LOWER(email) = %s", (email,))
                user = cur.fetchone()
        if not user or not bcrypt.checkpw(password.encode(), user["password_hash"].encode()):
            return json_response({"error": "Invalid credentials"}, 401)
        full_name = user["full_name"]
        token = jwt.encode({"userId": user["id"], "email": user["email"], "fullName": full_name, "role": user["role"], "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS)}, JWT_SECRET, algorithm="HS256")
        return json_response({"token": token, "role": user["role"], "email": user["email"], "fullName": full_name})
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def get_videos(req: func.HttpRequest):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT * FROM videos WHERE upload_status='published' ORDER BY created_at DESC")
                rows = cur.fetchall()
        return json_response([row_to_video(row) for row in rows])
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/{video_id}", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def get_video(req: func.HttpRequest):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                row = get_video_record(cur, req.route_params.get("video_id"))
                if not row or row.get("upload_status") != "published":
                    return json_response({"error": "Published video not found"}, 404)
                video = row_to_video(row)
                cur.execute('SELECT id, user_id AS "userId", user_name AS "userName", comment_text AS comment, created_at AS "createdAt" FROM comments WHERE video_id=%s ORDER BY created_at', (row["id"],))
                video["comments"] = cur.fetchall()
                cur.execute('SELECT user_id AS "userId", rating FROM ratings WHERE video_id=%s', (row["id"],))
                video["ratings"] = cur.fetchall()
        return json_response(video)
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/{video_id}", methods=["DELETE"], auth_level=func.AuthLevel.ANONYMOUS)
def delete_video(req: func.HttpRequest):
    user = get_current_user(req)
    if not user:
        return json_response({"error": "Unauthorized"}, 401)
    video_id = req.route_params.get("video_id")
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                row = get_video_record(cur, video_id)
                if not row:
                    return json_response({"error": "Video not found"}, 404)
                if user.get("role") != "admin" and row.get("uploaded_by") != user.get("userId"):
                    return json_response({"error": "Forbidden"}, 403)
                blob_name = row.get("blob_name")
                cur.execute("DELETE FROM video_uploads WHERE video_id=%s", (video_id,))
                cur.execute("DELETE FROM videos WHERE id=%s", (video_id,))
        if blob_name:
            try:
                blob_container_client.delete_blob(blob_name)
            except Exception as blob_exc:
                print(f"Blob cleanup warning for {blob_name}: {blob_exc}")
        return json_response({"message": "Video deleted successfully", "videoId": video_id})
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/{video_id}/stream", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def get_video_stream(req: func.HttpRequest):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                row = get_video_record(cur, req.route_params.get("video_id"))
        if not row or not row.get("video_url") or row.get("upload_status") != "published":
            return json_response({"error": "Video file not available"}, 404)
        blob_name = row.get("blob_name") or row["video_url"].split(f"{STORAGE_CONTAINER}/")[-1]
        blob_client = blob_container_client.get_blob_client(blob_name)
        sas = generate_blob_sas(account_name=blob_service_client.account_name, container_name=STORAGE_CONTAINER, blob_name=blob_name, account_key=blob_service_client.credential.account_key, permission=BlobSasPermissions(read=True), expiry=datetime.now(timezone.utc) + timedelta(hours=1))
        return json_response({"videoId": row["id"], "videoUrl": f"{blob_client.url}?{sas}", "expiresIn": 3600})
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/upload", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def upload_video(req: func.HttpRequest):
    """Upload to Blob Storage, verify the blob, then publish metadata in PostgreSQL."""
    user = get_current_user(req)
    if not user:
        return json_response({"error": "Unauthorized. Please sign in."}, 401)
    if user.get("role") != "creator":
        return json_response({"error": "Only creators can upload videos."}, 403)

    video_id = None
    upload_id = None
    blob_name = None
    try:
        fields = {key: req.form.get(key) for key in ("title", "publisher", "producer", "genre", "ageRating", "description")}
        missing = [key for key in ("title", "publisher", "producer", "genre", "ageRating") if not fields[key]]
        if missing:
            return json_response({"error": "Missing required fields", "fields": missing}, 400)

        video_file = req.files.get("video")
        if not video_file:
            return json_response({"error": "Video file is required"}, 400)
        extension = os.path.splitext(video_file.filename or "")[1].lower()
        if extension not in {".mp4", ".webm", ".mov"}:
            return json_response({"error": "Unsupported video format"}, 400)

        video_id, upload_id = str(uuid.uuid4()), str(uuid.uuid4())
        blob_name = f"{video_id}{extension}"

        # Step 1: Persist the upload intent before contacting Blob Storage.
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """INSERT INTO videos
                    (id,title,publisher,producer,genre,age_rating,description,blob_name,
                     uploaded_by,uploaded_by_name,upload_status)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'uploading')""",
                    (video_id, fields["title"], fields["publisher"], fields["producer"],
                     fields["genre"], fields["ageRating"], fields["description"] or "",
                     blob_name, user["userId"], user.get("fullName", ""))
                )
                cur.execute(
                    "INSERT INTO video_uploads (id,video_id,blob_name,status) VALUES (%s,%s,%s,'uploading')",
                    (upload_id, video_id, blob_name)
                )

        # Step 2: Upload the file. overwrite=False prevents accidental blob replacement.
        blob_client = blob_container_client.get_blob_client(blob_name)
        blob_client.upload_blob(video_file.stream, overwrite=False)

        # Step 3: Verify that Blob Storage can see the completed object before publishing.
        properties = blob_client.get_blob_properties()
        if not properties or not properties.size:
            raise RuntimeError("Blob validation failed: uploaded file is empty or unavailable")

        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE videos SET video_url=%s, upload_status='validated' WHERE id=%s",
                    (blob_client.url, video_id)
                )
                cur.execute(
                    "UPDATE video_uploads SET status='validated', updated_at=NOW() WHERE id=%s",
                    (upload_id,)
                )

        # Step 4: Publish only after Blob validation has succeeded.
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE videos SET upload_status='published' WHERE id=%s AND upload_status='validated'", (video_id,))
                cur.execute("UPDATE video_uploads SET status='published', updated_at=NOW() WHERE id=%s AND status='validated'", (upload_id,))

        video = {
            "id": video_id, "tenantId": "videoverse", **fields,
            "aiDescription": "", "aiProcessingStatus": "not_configured",
            "videoUrl": blob_client.url, "thumbnailUrl": "",
            "uploadedBy": user["userId"], "uploadedByName": user.get("fullName", ""),
            "views": 0, "averageRating": 0, "ratingsCount": 0,
            "ratings": [], "comments": [], "uploadStatus": "published",
            "createdAt": datetime.now(timezone.utc).isoformat()
        }
        return json_response({"message": "Video uploaded and validated successfully", "video": video}, 201)

    except Exception as exc:
        # Record failure for later inspection/reconciliation. If the blob exists, do not
        # silently publish it; the upload remains failed until explicitly recovered.
        if video_id:
            try:
                with get_db_connection() as conn:
                    with conn.cursor() as cur:
                        cur.execute("UPDATE videos SET upload_status='failed' WHERE id=%s", (video_id,))
                        if upload_id:
                            cur.execute(
                                "UPDATE video_uploads SET status='failed', error_message=%s, retry_count=retry_count+1, updated_at=NOW() WHERE id=%s",
                                (str(exc), upload_id)
                            )
            except Exception as db_exc:
                print(f"Could not record upload failure for {video_id}: {db_exc}")
        return json_response({"error": str(exc), "videoId": video_id, "uploadStatus": "failed" if video_id else None}, 500)


@app.route(route="videos/{video_id}/comments", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def add_comment(req: func.HttpRequest):
    user = get_current_user(req)
    if not user:
        return json_response({"error": "Unauthorized"}, 401)
    try:
        video_id = req.route_params.get("video_id")
        comment_text = (req.get_json().get("comment") or "").strip()
        if not comment_text:
            return json_response({"error": "Comment cannot be empty"}, 400)
        if len(comment_text) > 1000:
            return json_response({"error": "Comment is too long"}, 400)
        comment_id = str(uuid.uuid4())
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if not get_video_record(cur, video_id):
                    return json_response({"error": "Video not found"}, 404)
                cur.execute("SELECT full_name FROM users WHERE id=%s", (user["userId"],))
                author = cur.fetchone()
                full_name = author["full_name"] if author else user.get("fullName", "User")
                cur.execute("INSERT INTO comments (id,video_id,user_id,user_name,comment_text) VALUES (%s,%s,%s,%s,%s) RETURNING created_at", (comment_id, video_id, user["userId"], full_name, comment_text))
                created_at = cur.fetchone()["created_at"]
        return json_response({"message": "Comment added successfully", "comment": {"id": comment_id, "userId": user["userId"], "userName": full_name, "comment": comment_text, "createdAt": created_at}}, 201)
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/{video_id}/comments", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def get_comments(req: func.HttpRequest):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if not get_video_record(cur, req.route_params.get("video_id")):
                    return json_response({"error": "Video not found"}, 404)
                cur.execute("SELECT id, user_id AS \"userId\", user_name AS \"userName\", comment_text AS comment, created_at AS \"createdAt\" FROM comments WHERE video_id=%s ORDER BY created_at ASC", (req.route_params.get("video_id"),))
                comments = cur.fetchall()
        return json_response(comments)
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/{video_id}/rating", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def rate_video(req: func.HttpRequest):
    user = get_current_user(req)
    if not user:
        return json_response({"error": "Unauthorized"}, 401)
    try:
        rating = req.get_json().get("rating")
        if not isinstance(rating, int) or not 1 <= rating <= 5:
            return json_response({"error": "Rating must be an integer between 1 and 5"}, 400)
        video_id = req.route_params.get("video_id")
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if not get_video_record(cur, video_id):
                    return json_response({"error": "Video not found"}, 404)
                cur.execute("INSERT INTO ratings (id,video_id,user_id,rating) VALUES (%s,%s,%s,%s) ON CONFLICT (video_id,user_id) DO UPDATE SET rating=EXCLUDED.rating, updated_at=NOW()", (str(uuid.uuid4()), video_id, user["userId"], rating))
                cur.execute("UPDATE videos SET average_rating=(SELECT COALESCE(ROUND(AVG(rating)::numeric,1),0) FROM ratings WHERE video_id=%s), ratings_count=(SELECT COUNT(*) FROM ratings WHERE video_id=%s) WHERE id=%s RETURNING average_rating, ratings_count", (video_id, video_id, video_id))
                result = cur.fetchone()
        return json_response({"message": "Rating saved successfully", "averageRating": float(result["average_rating"]), "ratingsCount": result["ratings_count"], "yourRating": rating})
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/{video_id}/view", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def record_view(req: func.HttpRequest):
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE videos SET views=views+1 WHERE id=%s RETURNING views", (req.route_params.get("video_id"),))
                row = cur.fetchone()
        if not row:
            return json_response({"error": "Video not found"}, 404)
        return json_response({"videoId": req.route_params.get("video_id"), "views": row["views"]})
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="search/videos", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def search_videos(req: func.HttpRequest):
    try:
        search = (req.params.get("q") or "").strip()
        genre = (req.params.get("genre") or "").strip()
        age = (req.params.get("ageRating") or "").strip()
        publisher = (req.params.get("publisher") or "").strip()
        sort = (req.params.get("sortBy") or "latest").strip()
        sql = "SELECT * FROM videos WHERE upload_status='published'"
        params = []
        if search:
            sql += " AND (title ILIKE %s OR publisher ILIKE %s OR producer ILIKE %s OR genre ILIKE %s OR description ILIKE %s)"
            params.extend([f"%{search}%"] * 5)
        if genre:
            sql += " AND genre=%s"; params.append(genre)
        if age:
            sql += " AND age_rating=%s"; params.append(age)
        if publisher:
            sql += " AND publisher=%s"; params.append(publisher)
        order = {"views": "views DESC", "rating": "average_rating DESC", "title": "title ASC"}.get(sort, "created_at DESC")
        sql += " ORDER BY " + order
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, tuple(params)); rows = cur.fetchall()
        return json_response([row_to_video(row) for row in rows])
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/suggestions", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def get_suggestions(req: func.HttpRequest):
    search = (req.params.get("q") or "").strip()
    if len(search) < 2:
        return json_response([])
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id,title FROM videos WHERE upload_status='published' AND title ILIKE %s ORDER BY created_at DESC LIMIT 10", (f"%{search}%",))
                rows = cur.fetchall()
        return json_response(rows)
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/creator", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def get_creator_videos(req: func.HttpRequest):
    user = get_current_user(req)
    if not user:
        return json_response({"error": "Unauthorized"}, 401)
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if user.get("role") == "admin":
                    cur.execute("SELECT * FROM videos ORDER BY created_at DESC")
                else:
                    cur.execute("SELECT * FROM videos WHERE uploaded_by=%s ORDER BY created_at DESC", (user["userId"],))
                rows = cur.fetchall()
        return json_response([row_to_video(row) for row in rows])
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)
