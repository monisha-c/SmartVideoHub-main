# SmartVideoHub -- Frontend

The SmartVideoHub frontend is a Next.js web application for consumers
and creators to discover, upload, and watch videos.

## Overview

The frontend communicates with the SmartVideoHub Python Azure Functions
API. It provides role-based experiences for consumers and creators.

## Main capabilities

### Consumer experience

-   Create a consumer account and sign in.
-   Browse the available video catalogue.
-   Search videos using multiple metadata fields, including title,
    publisher, producer, genre, and age rating.
-   Open a video watch page and stream the video.
-   View video information, view counts, and average ratings.
-   Submit ratings and comments.

### Creator experience

-   Access creator-only pages after authentication.
-   View the creator dashboard and video list.
-   Upload videos with metadata.
-   Access creator analytics and settings pages.

Creator enrolment is managed separately; public creator
self-registration is not part of the intended workflow.

## Technology

-   Next.js
-   React
-   JavaScript or TypeScript, depending on the implementation
-   CSS / the styling framework configured in this project
-   HTTP communication with the Python Azure Functions backend

## Project structure

The exact structure may vary as the application develops. The main
application code is under `src/app`.

``` text
frontend/
├── src/
│   └── app/
│       ├── (creator)/       # Creator route group, if used
│       ├── user/            # Consumer experience
│       ├── watch/           # Video watch experience
│       └── ...
├── public/
├── package.json
└── README.md
```

## Prerequisites

-   Node.js version supported by the installed Next.js version
-   npm (or the package manager used by this project)
-   The SmartVideoHub backend running locally or deployed to Azure

## Setup

1.  Open a terminal in the frontend directory.

2.  Install dependencies:

    ``` bash
    npm install
    ```

3.  Configure the backend API base URL using the environment variable
    expected by the frontend code. For a Next.js browser-side
    environment variable, the name normally needs the `NEXT_PUBLIC_`
    prefix. Check the API client/configuration file in this repository
    for the exact variable name.

4.  Start the development server:

    ``` bash
    npm run dev
    ```

5.  Open the local URL printed by Next.js (commonly
    `http://localhost:3000`).

## Available scripts

Run `npm run` to see the scripts defined in `package.json`. Common
Next.js scripts include:

``` bash
npm run dev
npm run build
npm run start
npm run lint
```

Only use scripts that are actually defined in this project's
`package.json`.

## Backend integration

The frontend calls the Python Azure Functions API for authentication,
video metadata, uploads, streaming URLs, comments, and ratings.
Authenticated requests should include the JWT bearer token where
required.

Do not hardcode API keys, passwords, JWT secrets, Azure Storage keys, or
other credentials in frontend source code. Values exposed to browser
code (including `NEXT_PUBLIC_` variables) are public and must never
contain secrets.

## Security and configuration

-   Keep local environment files out of Git.
-   Commit a safe `.env.example` containing variable names and
    placeholder values only, if useful.
-   Never commit real credentials, tokens, connection strings, or SAS
    tokens.
-   Validate role permissions in the backend as well as hiding or
    showing frontend navigation; frontend checks alone are not security
    controls.

## Build

``` bash
npm run build
```

## Notes

This README describes the intended frontend responsibilities. Confirm
the exact environment variable names, scripts, and folder names against
the current source before relying on them.
