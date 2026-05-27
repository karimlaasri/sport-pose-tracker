# Installation and Operation Guide

This guide describes how to run the Sport-Pose-Tracker locally and with Docker Compose.

## Prerequisites

Install the following tools before running the project:

- Node.js 20 or newer
- npm
- Docker Desktop or Docker Engine with Docker Compose v2
- a modern browser with webcam support, preferably Chrome or Edge
- a Supabase project with Auth, PostgreSQL tables, and a Storage bucket for videos

## Environment Configuration

The application uses Supabase from both the frontend and backend.

Create the frontend environment file from the example:

```bash
cd frontend
cp .env.example .env
```

Required frontend variables:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Create the backend environment file from the example:

```bash
cd backend
cp .env.example .env
```

Required backend variables:

```env
PORT=4000
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

The backend service role key is only used on the server side to create signed upload URLs. It must not be exposed in the frontend.

## Supabase Setup

The project expects:

- Supabase Auth enabled
- a Storage bucket named `videos`
- a `sessions` table for recording metadata
- a `samples` table for timestamped pose/angle samples

The exported database schema is stored separately as `schema-latest.sql` when needed.

## Local Development

The application consists of two services:

- the Express backend API
- the React + TypeScript frontend built with Vite

Start both services in separate terminal sessions.

### Backend

```bash
cd backend
npm install
npm run dev
```

The backend listens on:

```text
http://localhost:4000
```

Health check:

```bash
curl http://localhost:4000/api/health
```

Expected response:

```json
{"ok":true,"message":"Backend is running"}
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite serves the frontend on:

```text
http://localhost:5173
```

The Vite development server proxies `/api` requests to the backend on port `4000`.

## Production Build Check

Frontend production build:

```bash
cd frontend
npm run build
```

Backend TypeScript build:

```bash
cd backend
npm run build
```

## Docker Compose Setup

The Docker setup builds two images:

- `sport-pose-tracker-backend`
- `sport-pose-tracker-frontend`

The frontend container serves the built React app through Nginx. Nginx also forwards `/api` requests to the backend container.

Build and start the containers:

```bash
docker compose build
docker compose up -d
```

The application is available at:

```text
http://localhost:8080
```

Backend through Nginx proxy:

```bash
curl http://localhost:8080/api/health
```

Backend directly:

```bash
curl http://localhost:4000/api/health
```

Stop the containers:

```bash
docker compose down
```

## Operational Notes

- Camera access requires a browser context that allows webcam permissions.
- For real deployment, the application should be served over HTTPS.
- Supabase keys should be configured as environment variables on the target system, not hard-coded in the source code.
- The frontend bundle is large because TensorFlow.js and MoveNet run directly in the browser.
