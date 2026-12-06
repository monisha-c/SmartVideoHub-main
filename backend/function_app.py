import json
import os
import uuid
import time
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import azure.functions as func
import bcrypt
import jwt
import psycopg2
from psycopg2.extras import RealDictCursor
from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions
from openai import AzureOpenAI
from azure.identity import DefaultAzureCredential
import requests

app = func.FunctionApp()

# PostgreSQL replaces Cosmos DB. Set DATABASE_URL in local.settings.json / Azure app settings.
DATABASE_URL = os.environ["DATABASE_URL"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_EXPIRY_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "24"))
STORAGE_CONNECTION_STRING = os.environ["STORAGE_CONNECTION_STRING"]
STORAGE_CONTAINER = os.environ["STORAGE_CONTAINER"]
VIDEO_INDEXER_ACCOUNT_ID = os.environ["VIDEO_INDEXER_ACCOUNT_ID"]
VIDEO_INDEXER_SUBSCRIPTION_ID = os.environ["VIDEO_INDEXER_SUBSCRIPTION_ID"]
VIDEO_INDEXER_RESOURCE_NAME = os.environ["VIDEO_INDEXER_RESOURCE_NAME"]
VIDEO_INDEXER_RESOURCE_GROUP = os.environ["VIDEO_INDEXER_RESOURCE_GROUP"]
VIDEO_INDEXER_ACCOUNT_NAME = os.environ["VIDEO_INDEXER_ACCOUNT_NAME"]
VIDEO_INDEXER_LOCATION = os.environ["VIDEO_INDEXER_LOCATION"]
VIDEO_INDEXER_API_VERSION = os.getenv("VIDEO_INDEXER_API_VERSION", "2024-01-01")
AZURE_OPENAI_ENDPOINT = os.environ["AZURE_OPENAI_ENDPOINT"]
AZURE_OPENAI_API_KEY = os.environ["AZURE_OPENAI_API_KEY"]
AZURE_OPENAI_DEPLOYMENT = os.environ["AZURE_OPENAI_DEPLOYMENT"]

blob_service_client = BlobServiceClient.from_connection_string(STORAGE_CONNECTION_STRING)
blob_container_client = blob_service_client.get_container_client(STORAGE_CONTAINER)
openai_client = AzureOpenAI(azure_endpoint=AZURE_OPENAI_ENDPOINT, api_key=AZURE_OPENAI_API_KEY, api_version="2024-10-21")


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
        "description": row.get("description") or "", "aiDescription": row.get("ai_description") or "",
        "aiProcessingStatus": row.get("ai_processing_status") or "queued",
        "aiProcessingError": row.get("ai_processing_error"), "videoIndexerId": row.get("video_indexer_id"),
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

def get_video_indexer_account_id():

    subscription_id = os.environ["AZURE_SUBSCRIPTION_ID"]

    resource_group = (
        "VisualStudioOnline-83601C976E40407BB8211095ADF7BF0C"
    )

    account_name = "videosharingplatform"

    url = (
        f"https://management.azure.com"
        f"/subscriptions/{subscription_id}"
        f"/resourceGroups/{resource_group}"
        f"/providers/Microsoft.VideoIndexer"
        f"/accounts/{account_name}"
        f"?api-version=2025-04-01"
    )

    credential = DefaultAzureCredential()

    token = credential.get_token(
        "https://management.azure.com/.default"
    )

    response = requests.get(
        url,
        headers={
            "Authorization": f"Bearer {token.token}"
        }
    )

    if not response.ok:
        raise Exception(
            f"Failed to get Video Indexer account: "
            f"{response.status_code} {response.text}"
        )

    data = response.json()

    print("Video Indexer account response:")
    print(json.dumps(data, indent=2))

    return data["properties"]["accountId"]

def get_video_indexer_access_token():

    subscription_id = os.environ["AZURE_SUBSCRIPTION_ID"]
    resource_group = os.environ["VIDEO_INDEXER_RESOURCE_GROUP"]
    account_name = os.environ["VIDEO_INDEXER_ACCOUNT_NAME"]

    credential = DefaultAzureCredential()

    # Get Azure Resource Manager token
    token = credential.get_token(
        "https://management.azure.com/.default"
    )

    url = (
        f"https://management.azure.com"
        f"/subscriptions/{subscription_id}"
        f"/resourceGroups/{resource_group}"
        f"/providers/Microsoft.VideoIndexer"
        f"/accounts/{account_name}"
        f"/generateAccessToken"
        f"?api-version=2025-04-01"
    )

    response = requests.post(
        url,
        headers={
            "Authorization": f"Bearer {token.token}",
            "Content-Type": "application/json"
        },
        json={
            "permissionType": "Contributor",
            "scope": "Account"
        },
        timeout=30
    )

    if not response.ok:
        raise Exception(
            f"Video Indexer token request failed: "
            f"{response.status_code} - {response.text}"
        )

    data = response.json()

    access_token = data.get("accessToken")

    if not access_token:
        raise Exception(
            f"Video Indexer did not return an access token: "
            f"{data}"
        )

    return access_token

def generate_video_sas_url(blob_client, blob_name):
    sas_token = generate_blob_sas(
        account_name=blob_service_client.account_name,
        container_name=STORAGE_CONTAINER,
        blob_name=blob_name,
        account_key=blob_service_client.credential.account_key,
        permission=BlobSasPermissions(read=True),
        expiry=datetime.now(timezone.utc) + timedelta(hours=2)
    )

    return f"{blob_client.url}?{sas_token}"

def upload_video_to_video_indexer(
    video_url,
    video_name
):

    # access_token = (
    #     get_video_indexer_access_token()
    # )

    token = requests.get(f"https://api.videoindexer.ai/Auth/{VIDEO_INDEXER_LOCATION}/Accounts/{VIDEO_INDEXER_ACCOUNT_ID}/AccessToken?allowEdit='true'")

    data = token.json()
    print("data",data)
    
    access_token = data.get("accessToken")
    url = (
        f"https://api.videoindexer.ai"
        f"/{VIDEO_INDEXER_LOCATION}"
        f"/Accounts/{VIDEO_INDEXER_ACCOUNT_ID}"
        "/Videos"
    )

    params = {
        "accessToken": access_token,
        "name": video_name,
        "videoUrl": video_url,
        "privacy": "Private",
        "language": "English"
    }

    response = requests.post(
        url,
        params=params,
        timeout=60
    )

    if not response.ok:
        raise Exception(
            "Video Indexer upload failed: "
            f"{response.status_code} "
            f"{response.text}"
        )

    return response.json()

def wait_for_video_indexer(
    video_id,
    timeout_seconds=900
):

    access_token = (
        get_video_indexer_access_token()
    )

    url = (
        f"https://api.videoindexer.ai"
        f"/{VIDEO_INDEXER_LOCATION}"
        f"/Accounts/{VIDEO_INDEXER_ACCOUNT_NAME}"
        f"/Videos/{video_id}"
    )

    start_time = time.time()

    while True:

        if time.time() - start_time > timeout_seconds:
            raise Exception(
                "Video Indexer processing timed out."
            )

        params = {
            "accessToken": access_token
        }

        response = requests.get(
            url,
            params=params,
            timeout=60
        )

        if not response.ok:
            raise Exception(
                "Failed to get Video Indexer status: "
                f"{response.status_code} "
                f"{response.text}"
            )

        result = response.json()

        state = result.get(
            "state",
            ""
        ).lower()

        print(
            f"Video Indexer state: {state}"
        )

        if state == "processed":
            return result

        if state in {
            "failed",
            "error"
        }:
            raise Exception(
                f"Video Indexer processing failed: {result}"
            )

        time.sleep(15)

def extract_video_indexer_text(index_result):

    parts = []

    # --------------------------------
    # Transcript
    # --------------------------------

    for transcript in index_result.get(
        "videos",
        []
    ):

        for insight in transcript.get(
            "insights",
            []
        ).get(
            "transcript",
            []
        ):

            text = insight.get(
                "text",
                ""
            )

            if text:
                parts.append(text)

    # --------------------------------
    # Keywords
    # --------------------------------

    for video in index_result.get(
        "videos",
        []
    ):

        insights = video.get(
            "insights",
            {}
        )

        for keyword in insights.get(
            "keywords",
            []
        ):

            text = keyword.get(
                "text",
                ""
            )

            if text:
                parts.append(
                    f"Keyword: {text}"
                )

    # --------------------------------
    # Labels
    # --------------------------------

    for video in index_result.get(
        "videos",
        []
    ):

        insights = video.get(
            "insights",
            {}
        )

        for label in insights.get(
            "labels",
            []
        ):

            text = label.get(
                "name",
                ""
            )

            if text:
                parts.append(
                    f"Visual: {text}"
                )

    return "\n".join(parts)

def index_video_with_video_indexer(
    video_id,
    video_name,
    video_url
):
    """
    Submit an existing Blob Storage video to Video Indexer.
    """

    access_token = get_video_indexer_access_token()

    url = (
        f"https://api.videoindexer.ai"
        f"/{VIDEO_INDEXER_LOCATION}"
        f"/Accounts/{VIDEO_INDEXER_ACCOUNT_NAME}"
        f"/Videos"
    )

    params = {
        "accessToken": access_token,
        "name": video_name,
        "videoUrl": video_url,
        "privacy": "Private",
        "externalId": video_id
    }

    response = requests.post(
        url,
        params=params,
        timeout=60
    )

    response.raise_for_status()

    return response.json()

def get_video_indexer_result(video_id):
    """
    Wait until Video Indexer finishes processing.
    """

    access_token = get_video_indexer_access_token()

    url = (
        f"https://api.videoindexer.ai"
        f"/{VIDEO_INDEXER_LOCATION}"
        f"/Accounts/{VIDEO_INDEXER_ACCOUNT_NAME}"
        f"/Videos/{video_id}/Index"
    )

    for _ in range(60):

        response = requests.get(
            url,
            params={
                "accessToken": access_token
            },
            timeout=30
        )

        response.raise_for_status()

        result = response.json()

        state = result.get("state")

        print(
            f"Video Indexer state: {state}"
        )

        if state == "Processed":
            return result

        if state in {
            "Failed",
            "Error"
        }:
            raise Exception(
                f"Video Indexer processing failed: {state}"
            )

        time.sleep(10)

    raise Exception(
        "Video Indexer processing timed out."
    )

def extract_video_insights(index_result):

    insights = index_result.get(
        "videos",
        []
    )

    if not insights:
        return ""

    video = insights[0]

    insight = video.get(
        "insights",
        {}
    )

    parts = []

    # Transcript
    transcript = insight.get(
        "transcript",
        []
    )

    transcript_text = " ".join(
        item.get("text", "")
        for item in transcript
        if item.get("text")
    )

    if transcript_text:
        parts.append(
            f"Transcript:\n{transcript_text}"
        )

    # Keywords
    keywords = insight.get(
        "keywords",
        []
    )

    keyword_text = ", ".join(
        item.get("name", "")
        for item in keywords
        if item.get("name")
    )

    if keyword_text:
        parts.append(
            f"Keywords:\n{keyword_text}"
        )

    # Topics
    topics = insight.get(
        "topics",
        []
    )

    topic_text = ", ".join(
        item.get("name", "")
        for item in topics
        if item.get("name")
    )

    if topic_text:
        parts.append(
            f"Topics:\n{topic_text}"
        )

    return "\n\n".join(parts)

def generate_ai_description(
    title,
    publisher,
    producer,
    genre,
    age_rating,
    index_result
):

    extracted_text = (
        extract_video_indexer_text(
            index_result
        )
    )

    if not extracted_text:
        extracted_text = (
            "No transcript or visual insights "
            "were extracted."
        )

    prompt = f"""
Create a concise and engaging description
for a video-sharing platform.

Video metadata:

Title: {title}
Publisher: {publisher}
Producer: {producer}
Genre: {genre}
Age Rating: {age_rating}

Video Indexer insights:

{extracted_text[:12000]}

Requirements:

- Write 2-4 sentences.
- Accurately describe the video's content.
- Use the transcript and visual insights.
- Incorporate the metadata naturally.
- Do not invent information.
- Do not mention Video Indexer or AI.
- Make it suitable for a video watch page.
"""

    response = openai_client.chat.completions.create(
        model=AZURE_OPENAI_DEPLOYMENT,
        messages=[
            {
                "role": "system",
                "content": (
                    "You generate accurate video "
                    "descriptions for a video "
                    "sharing platform."
                )
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        temperature=0.4,
        max_tokens=250
    )

    return (
        response.choices[0]
        .message
        .content
        .strip()
    )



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
                cur.execute("SELECT * FROM videos WHERE upload_status IN ('uploaded','validated','published') ORDER BY created_at DESC")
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
                if not row:
                    return json_response({"error": "Video not found"}, 404)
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
        if not row or not row.get("video_url") or row.get("upload_status") not in ("uploaded", "validated", "published"):
            return json_response({"error": "Video file not available"}, 404)
        blob_name = row.get("blob_name") or row["video_url"].split(f"{STORAGE_CONTAINER}/")[-1]
        blob_client = blob_container_client.get_blob_client(blob_name)
        sas = generate_blob_sas(account_name=blob_service_client.account_name, container_name=STORAGE_CONTAINER, blob_name=blob_name, account_key=blob_service_client.credential.account_key, permission=BlobSasPermissions(read=True), expiry=datetime.now(timezone.utc) + timedelta(hours=1))
        return json_response({"videoId": row["id"], "videoUrl": f"{blob_client.url}?{sas}", "expiresIn": 3600})
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.route(route="videos/upload", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
@app.queue_output(arg_name="ai_queue", queue_name="video-ai-processing", connection="STORAGE_CONNECTION_STRING")
def upload_video(req: func.HttpRequest, ai_queue: func.Out[str]):
    user = get_current_user(req)
    if not user:
        return json_response({"error": "Unauthorized. Please sign in."}, 401)
    if user.get("role") != "creator":
        return json_response({"error": "Only creators can upload videos."}, 403)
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
        # Persist intent before writing to Blob. The upload row records failures for later reconciliation.
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("INSERT INTO videos (id,title,publisher,producer,genre,age_rating,description,blob_name,uploaded_by,uploaded_by_name,upload_status,ai_processing_status) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'uploading','queued')", (video_id, fields['title'], fields['publisher'], fields['producer'], fields['genre'], fields['ageRating'], fields['description'] or '', blob_name, user['userId'], user.get('fullName','')))
                cur.execute("INSERT INTO video_uploads (id,video_id,blob_name,status) VALUES (%s,%s,%s,'uploading')", (upload_id, video_id, blob_name))
        try:
            blob_client = blob_container_client.get_blob_client(blob_name)
            blob_client.upload_blob(video_file.stream, overwrite=False)
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("UPDATE videos SET video_url=%s, upload_status='published' WHERE id=%s", (blob_client.url, video_id))
                    cur.execute("UPDATE video_uploads SET status='published', updated_at=NOW() WHERE id=%s", (upload_id,))
        except Exception as upload_exc:
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("UPDATE videos SET upload_status='failed' WHERE id=%s", (video_id,))
                    cur.execute("UPDATE video_uploads SET status='failed', error_message=%s, retry_count=retry_count+1, updated_at=NOW() WHERE id=%s", (str(upload_exc), upload_id))
            raise
        video = {"id": video_id, "tenantId": "videoverse", **fields, "ageRating": fields["ageRating"], "aiDescription": "", "aiProcessingStatus": "queued", "videoUrl": blob_client.url, "thumbnailUrl": "", "uploadedBy": user["userId"], "uploadedByName": user.get("fullName", ""), "views": 0, "averageRating": 0, "ratingsCount": 0, "ratings": [], "comments": [], "uploadStatus": "published", "createdAt": datetime.now(timezone.utc).isoformat()}
        try:
            ai_queue.set(json.dumps({"videoId": video_id, "blobName": blob_name, "title": fields["title"], "publisher": fields["publisher"], "producer": fields["producer"], "genre": fields["genre"], "ageRating": fields["ageRating"]}))
        except Exception as queue_exc:
            print(f"AI queue enqueue failed for {video_id}: {queue_exc}")
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("UPDATE videos SET ai_processing_status='failed', ai_processing_error=%s WHERE id=%s", (str(queue_exc), video_id))
        return json_response({"message": "Video uploaded successfully", "video": video}, 201)
    except Exception as exc:
        return json_response({"error": str(exc)}, 500)


@app.queue_trigger(arg_name="msg", queue_name="video-ai-processing", connection="STORAGE_CONNECTION_STRING")
def process_video_ai(msg: func.QueueMessage):
    data = json.loads(msg.get_body().decode("utf-8"))
    video_id, blob_name = data["videoId"], data["blobName"]
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE videos SET ai_processing_status='processing', ai_processing_error=NULL WHERE id=%s", (video_id,))
                row = get_video_record(cur, video_id)
        if not row:
            raise Exception("Video record not found")
        blob_client = blob_container_client.get_blob_client(blob_name)
        sas_url = generate_video_sas_url(blob_client, blob_name)
        index_response = upload_video_to_video_indexer(sas_url, data["title"])
        indexer_id = index_response.get("id")
        if not indexer_id:
            raise Exception("Video Indexer did not return video ID")
        index_result = wait_for_video_indexer(indexer_id)
        ai_description = generate_ai_description(title=data["title"], publisher=data["publisher"], producer=data["producer"], genre=data["genre"], age_rating=data["ageRating"], index_result=index_result)
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE videos SET ai_description=%s, ai_processing_status='completed', video_indexer_id=%s WHERE id=%s", (ai_description, indexer_id, video_id))
    except Exception as exc:
        print(f"AI processing failed for {video_id}: {exc}")
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE videos SET ai_processing_status='failed', ai_processing_error=%s WHERE id=%s", (str(exc), video_id))
        raise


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
        sql = "SELECT * FROM videos WHERE upload_status IN ('uploaded','validated','published')"
        params = []
        if search:
            sql += " AND (title ILIKE %s OR publisher ILIKE %s OR producer ILIKE %s OR genre ILIKE %s OR description ILIKE %s OR ai_description ILIKE %s)"
            params.extend([f"%{search}%"] * 6)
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
                cur.execute("SELECT id,title FROM videos WHERE upload_status IN ('uploaded','validated','published') AND title ILIKE %s ORDER BY created_at DESC LIMIT 10", (f"%{search}%",))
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
