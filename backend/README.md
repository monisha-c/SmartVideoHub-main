# SmartVideoHub -- Backend

The SmartVideoHub backend is a Python Azure Functions application that
exposes APIs for authentication and video-sharing functionality.

## Overview

The backend supports the Next.js frontend and integrates with Azure
services for data storage and video files.

## Main capabilities

-   Consumer registration and login.
-   Password hashing and verification using bcrypt.
-   JWT-based authentication.
-   Role-based access for creators and consumers.
-   Video metadata listing and retrieval.
-   Creator video upload.
-   Secure video streaming using time-limited Azure Blob Storage SAS
    URLs.
-   Video comments and ratings.
-   Video view counts and rating summaries.
-   Creator-specific video retrieval, where implemented and enabled in
    the API.

Creator accounts are intended to be enrolled manually rather than
through public creator registration.

## Technology and Azure services

-   Python
-   Azure Functions
-   Azure Cosmos DB for user and video records
-   Azure Blob Storage for video files
-   JWT for API authentication
-   bcrypt for password hashing
-   Azure OpenAI for AI-assisted video descriptions, if the integration
    is configured in the deployed environment
-   Application Insights / Azure Monitor for telemetry, if configured

## Data organisation

The application is designed around two Cosmos DB containers:

-   `users` -- account details and role information.
-   `videos` -- video metadata, storage references, comments, ratings,
    and view information.

Video binary files are stored in Azure Blob Storage rather than inside
Cosmos DB documents.

## Prerequisites

-   Python 3.12 (or the version configured for this Functions project)
-   Azure Functions Core Tools v4
-   An Azure subscription and the required Azure resources for cloud
    execution
-   The Python dependencies listed in `requirements.txt`

## Local setup

1.  Open a terminal in the backend directory.

2.  Create and activate a virtual environment:

    ``` bash
    python3 -m venv .venv
    source .venv/bin/activate
    ```

    On Windows PowerShell:

    ``` powershell
    py -m venv .venv
    .venv\Scripts\Activate.ps1
    ```

3.  Install dependencies:

    ``` bash
    pip install -r requirements.txt
    ```

4.  Create a local `local.settings.json` using the structure required by
    this Functions project. Supply the necessary Azure Cosmos DB, Blob
    Storage, JWT, and other configuration values locally.

5.  Start the Functions host:

    ``` bash
    func start
    ```

Use the actual setting names and values expected by the backend source
code. Do not commit `local.settings.json`.

## API areas

The API includes routes for the following areas (check the function
route decorators for the exact HTTP methods and paths):

  -----------------------------------------------------------------------
  Area                                Purpose
  ----------------------------------- -----------------------------------
  Authentication                      Consumer signup and login

  Videos                              List and retrieve video metadata

  Upload                              Upload a video and its metadata

  Streaming                           Generate/access a secure video
                                      stream URL

  Comments                            Retrieve and add comments

  Ratings                             Submit ratings and retrieve rating
                                      summaries

  Creator                             Retrieve videos belonging to the
                                      authenticated creator, if
                                      implemented
  -----------------------------------------------------------------------

## Authentication and authorisation

-   Passwords should be stored as bcrypt hashes, never as plaintext.
-   Successful login returns a JWT used by the frontend for
    authenticated API requests.
-   Protected endpoints should validate the bearer token.
-   Creator-only operations must verify the user's role on the backend.
-   The creator ID recorded against an upload should come from the
    authenticated identity, not a hardcoded user ID.

## Configuration and secrets

Keep secrets in local configuration or an appropriate Azure application
setting / secret store. Do not commit:

-   `local.settings.json`
-   Cosmos DB keys or connection strings
-   Azure Storage connection strings or account keys
-   JWT signing secrets
-   Azure OpenAI keys
-   SAS tokens

For GitHub, provide a safe example configuration file with placeholder
values only. Rotate any credential that has accidentally been committed.

## Deployment

Deploy the Functions application using Azure Functions Core Tools or the
Azure deployment workflow configured for this project. Configure the
required application settings in Azure before starting the deployed
Function App.

## Monitoring

If Application Insights is connected, use it to inspect function
executions, exceptions, dependencies, and custom application events.
Confirm the Application Insights connection/configuration before
describing monitoring as active.

## Notes

This README documents the architecture and intended API
responsibilities. Confirm exact function route names, environment
setting names, and optional integrations against the current backend
code before deployment.
