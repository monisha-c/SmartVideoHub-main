# SmartVideoHub

A cloud-based video-sharing platform built with **Next.js**, **Python
Azure Functions**, **Azure Cosmos DB**, and **Azure Blob Storage**.
SmartVideoHub provides separate experiences for consumers and creators,
supporting video discovery, uploads, streaming, comments, and ratings.

## Table of contents

-   [Project overview](#project-overview)
-   [Key features](#key-features)
-   [Technology stack](#technology-stack)
-   [Architecture](#architecture)
-   [Repository structure](#repository-structure)
-   [Getting started](#getting-started)
-   [Configuration and secrets](#configuration-and-secrets)
-   [User roles and security](#user-roles-and-security)
-   [Azure deployment](#azure-deployment)
-   [Monitoring and future
    enhancements](#monitoring-and-future-enhancements)
-   [Documentation](#documentation)

## Project overview

SmartVideoHub is a video-sharing web application designed around two
user roles:

-   **Consumers** can register, sign in, discover videos, watch content,
    and interact through comments and ratings.
-   **Creators** access a protected creator area where they can upload
    and manage their video content and view creator-focused information.

Creator accounts are intended to be provisioned through a
controlled/manual enrolment process rather than public creator
self-registration.

The application uses Azure services to separate application logic,
structured metadata, and video file storage.

## Key features

### Consumer features

-   Consumer registration and login.
-   Browse the available video catalogue.
-   Search across video metadata, including title, publisher, producer,
    genre, and age rating.
-   Open a video watch page and stream video content.
-   View video details, view counts, and rating information.
-   Add comments and submit ratings.

### Creator features

-   Authenticated creator access.
-   Creator dashboard.
-   Upload videos with descriptive metadata.
-   View creator video listings.
-   Creator analytics and account/settings interface.

### Platform capabilities

-   JWT-based authentication for protected API requests.
-   Password hashing with bcrypt.
-   Role-based access control for creator and consumer functionality.
-   Azure Blob Storage for video files.
-   Time-limited Shared Access Signature (SAS) URLs for controlled video
    access.
-   Azure Cosmos DB for application records.

> **Optional integrations:** AI-assisted video descriptions using Azure
> OpenAI and telemetry through Azure Monitor/Application Insights depend
> on the relevant service configuration and deployment. Enable and
> configure these integrations before treating them as active features.

## Technology stack

  Layer                     Technology
  ------------------------- --------------------------------------
  Frontend                  Next.js, React
  Backend                   Python, Azure Functions
  Database                  Azure Cosmos DB
  Video storage             Azure Blob Storage
  Authentication            JWT, bcrypt
  Cloud platform            Microsoft Azure
  Optional AI integration   Azure OpenAI
  Optional monitoring       Azure Monitor / Application Insights

## Architecture

``` text
                         ┌────────────────────────┐
                         │       End users        │
                         │   Consumers / Creators │
                         └───────────┬────────────┘
                                     │
                                     ▼
                         ┌────────────────────────┐
                         │     Next.js frontend   │
                         │   Browse / Upload /    │
                         │   Watch / Dashboard    │
                         └───────────┬────────────┘
                                     │ HTTPS API requests
                                     ▼
                         ┌────────────────────────┐
                         │   Python Azure         │
                         │   Functions API        │
                         │ Auth / Videos /        │
                         │ Comments / Ratings     │
                         └───────┬────────┬───────┘
                                 │        │
                       Metadata  │        │ Video files
                                 ▼        ▼
                       ┌─────────────┐  ┌─────────────────┐
                       │ Azure       │  │ Azure Blob      │
                       │ Cosmos DB   │  │ Storage         │
                       │ users/videos│  │ Video content   │
                       └─────────────┘  └─────────────────┘
```

The frontend communicates with the backend through HTTP APIs. The
backend handles authentication, authorisation, application logic, and
access to Azure data and storage services. Video metadata and user
records are stored in Cosmos DB, while the actual video files are stored
in Blob Storage.

## Repository structure

The repository is organised into separate frontend and backend
applications. The exact filenames may vary depending on the current
implementation.

``` text
SmartVideoHub/
├── frontend/
│   ├── src/
│   │   └── app/
│   ├── public/
│   ├── package.json
│   └── README.md
│
├── backend/
│   ├── function_app.py
│   ├── requirements.txt
│   ├── host.json
│   └── README.md
│
├── .gitignore
└── README.md
```

## Getting started

You will need:

-   Node.js and npm (compatible with the frontend's Next.js version).
-   Python 3.12 (or the version configured for the backend).
-   Azure Functions Core Tools v4.
-   Access to the Azure resources used by the application, or suitable
    local development configuration.

### 1. Clone the repository

``` bash
git clone https://github.com/YOUR_USERNAME/SmartVideoHub.git
cd SmartVideoHub
```

Replace `YOUR_USERNAME` with the GitHub account or organisation that
owns the repository.

### 2. Configure and run the backend

Open a terminal in the backend directory:

``` bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows PowerShell, activate the environment with:

``` powershell
.venv\Scripts\Activate.ps1
```

Create a local `local.settings.json` using the setting names expected by
the backend. Add the required Cosmos DB, Blob Storage, JWT, and any
enabled integration settings. Do not commit this file.

Start the Functions host:

``` bash
func start
```

### 3. Configure and run the frontend

Open another terminal in the frontend directory:

``` bash
cd frontend
npm install
```

Configure the frontend's backend API base URL using the environment
variable expected by the application. Check the frontend
configuration/API client code for the exact variable name.

Start the Next.js development server:

``` bash
npm run dev
```

Open the local address shown in the terminal (commonly
`http://localhost:3000`).

To create a production build:

``` bash
npm run build
```

Use `npm run` to check which scripts are available in the frontend's
`package.json`.

## Configuration and secrets

Do not commit credentials or environment-specific configuration to
GitHub.

Keep the following out of source control:

-   `.env` files containing real values.
-   `local.settings.json`.
-   Azure Cosmos DB keys or connection strings.
-   Azure Storage account keys or connection strings.
-   JWT signing secrets.
-   Azure OpenAI keys.
-   SAS tokens and other access tokens.

If environment templates are included, use placeholders only (for
example, `.env.example` and `local.settings.example.json`). Never put
secrets in variables prefixed with `NEXT_PUBLIC_`, because those values
can be exposed to browser users.

If a credential has ever been committed or exposed, rotate it; adding it
to `.gitignore` does not remove it from Git history.

## User roles and security

-   Consumer and creator experiences are separated by role.
-   Protected API routes should validate the JWT bearer token.
-   Creator-only operations must check the user's role on the backend.
-   Passwords should be stored as bcrypt hashes, not plaintext.
-   The creator identity associated with an upload should be taken from
    the authenticated user identity, not a hardcoded ID.
-   Frontend route guards and hidden navigation improve the user
    experience but do not replace backend authorisation.

## Azure deployment

The backend is designed to run as an Azure Function App and use Azure
Cosmos DB and Azure Blob Storage.

For deployment:

1.  Create or select the required Azure resources.
2.  Configure the Function App application settings with the backend's
    required configuration values.
3.  Deploy the Python Functions project using the Azure Functions
    deployment workflow or Azure tooling configured for the project.
4.  Configure the frontend's API base URL to point to the deployed
    backend.
5.  Deploy the Next.js frontend using the hosting approach selected for
    the project.
6.  Verify authentication, video upload, playback, comments, and ratings
    in the deployed environment.

Do not include real connection strings, keys, or tokens in deployment
documentation or Git commits.

## Monitoring and future enhancements

Potential enhancements include:

-   Configure Application Insights and Azure Monitor for request
    telemetry, exceptions, dependency tracking, and custom application
    events.
-   Complete and validate Azure OpenAI integration for generating video
    descriptions.
-   Add a content delivery layer such as Azure Front Door or Azure CDN
    to improve video delivery at scale.
-   Add automated tests and a CI/CD workflow.

These are configuration or extension areas; their availability depends
on implementation and deployment in the target Azure environment.

## Documentation

-   [Frontend documentation](frontend/README.md)
-   [Backend documentation](backend/README.md)

See the individual README files for component-specific setup and
implementation notes.

------------------------------------------------------------------------

**SmartVideoHub** --- a cloud-based video-sharing application built with
Microsoft Azure.
