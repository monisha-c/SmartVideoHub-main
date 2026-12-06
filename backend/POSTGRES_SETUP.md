# SmartVideoHub backend: PostgreSQL setup

The API now uses PostgreSQL for users, videos, comments, ratings, and upload tracking. Azure Blob Storage, Azure Queue Storage, Video Indexer, and Azure OpenAI remain external services.

## Local PostgreSQL connection

For the Docker setup used in development, add this setting to `backend/local.settings.json` under `Values`:

```json
"DATABASE_URL": "postgresql://username:password@127.0.0.1:5433/smarthub"
```

Keep all existing non-Cosmos settings required by the backend, including `JWT_SECRET`, `STORAGE_CONNECTION_STRING`, `STORAGE_CONTAINER`, the Video Indexer settings, and the Azure OpenAI settings. The local PostgreSQL container must be running and listening on host port `5433`.

For Azure Database for PostgreSQL, set `DATABASE_URL` in the Function App configuration to the connection string for that database and require TLS (for example, append `?sslmode=require` if your connection string does not already specify an SSL mode). Do not deploy the local `username/password` credentials. Use a dedicated database user and store credentials in Function App settings/Key Vault.

## Install and run

From the `backend` directory:

```bash
python -m pip install -r requirements.txt
func start
```

The `ping` route now checks the PostgreSQL connection.

## Database tables expected

This backend expects the `users`, `videos`, `comments`, `ratings`, and `video_uploads` tables created in the PostgreSQL database. It uses the column names from the SQL setup supplied during this migration. The `users.role` check constraint must include `consumer`, `creator`, `admin`, and `viewer` (you have already updated this).

## Important migration notes

- No Cosmos DB client or Cosmos DB environment variables are used by this version. Keep the old Cosmos settings temporarily if you want, but they are no longer read.
- Existing frontend API routes and camelCase response properties are retained.
- The upload handler creates PostgreSQL upload/video records before uploading the file to Blob Storage, then marks the upload published or failed. Blob Storage and PostgreSQL are separate services, so a failed operation can still require reconciliation.
- Test signup/login, creator upload, video listing/streaming, comments, ratings, views, search, and AI queue processing before deploying.
