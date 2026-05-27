# Sport-Pose-Tracker

Progressive Web App for recording a training movement, detecting body keypoints in the browser, calculating joint angles, and saving the resulting video and pose data for later review.

The official project title is **Sport-Pose-Tracker**. The application interface uses the shorter name **Pose Tracker**.

## Project Status

The main implementation is complete and was tested locally in development mode and through the Docker/Nginx setup.

Implemented functionality includes:

- user authentication with Supabase Auth
- consent handling before camera recording
- camera start/stop in the browser
- live pose detection with TensorFlow.js MoveNet
- canvas overlay for detected keypoints
- knee, hip, and shoulder angle calculation
- WebM video recording with `MediaRecorder`
- session and sample storage in Supabase
- signed video upload URL endpoint in the Express backend
- archive view for saved sessions
- playback with pose overlay and angle chart
- JSON/CSV/video export from the archive
- PWA manifest and service worker
- Docker-based frontend/backend deployment with Nginx proxying `/api` to the backend

Some areas are intentionally documented as future production hardening, especially stricter database policies and full deployment automation.

## Architecture Overview

```text
Browser / React PWA
        |
        | camera stream + user interaction
        v
TensorFlow.js MoveNet pose detection
        |
        | keypoints
        v
Angle calculation + sampling
        |
        | samples + recorded video
        v
Express backend: /api/getUploadUrl
        |
        | signed upload URL
        v
Supabase Storage + PostgreSQL
        |
        v
Archive playback with overlay and chart
```

## Repository Structure

```text
sport-pose-tracker/
├── backend/                 # Express API for health check and signed upload URLs
├── frontend/                # React + TypeScript + Vite PWA
│   ├── src/                 # application source code
│   ├── cypress/             # Cypress E2E smoke test
│   └── nginx.conf           # Nginx config for SPA fallback and API proxy
├── Dockerfile.backend
├── Dockerfile.frontend
├── docker-compose.yml
├── README.md
├── INSTALLATION.md
├── API.md
├── DEVELOPER.md
├── TESTING.md
└── CI_CD.md
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| PWA | vite-plugin-pwa, service worker, web manifest |
| Pose detection | TensorFlow.js, `@tensorflow-models/pose-detection`, MoveNet |
| Recording | Browser `MediaRecorder`, WebM |
| Backend | Node.js, Express, TypeScript |
| Storage/database | Supabase Auth, PostgreSQL, Supabase Storage |
| Deployment | Docker, Docker Compose, Nginx |
| Testing | Jest, Cypress |

## Main Features

### Live Tracking

The frontend loads MoveNet in the browser and uses the webcam stream to detect human pose keypoints. The detected keypoints are drawn on a canvas overlay and used to calculate knee, hip, and shoulder angles.

### Recording and Persistence

A recording session creates a video file and a set of timestamped angle/keypoint samples. The backend generates a signed upload URL so that the video can be uploaded to Supabase Storage. Session metadata is stored in the `sessions` table, while pose samples are stored in the `samples` table.

### Archive and Playback

Saved sessions can be reviewed in the archive view. The stored video is loaded through a signed URL, and the saved pose samples are used to draw the overlay again during playback. A simple angle chart shows knee angles over time.

## Quick Start

For detailed setup instructions, see [INSTALLATION.md](INSTALLATION.md).

Local development uses two services:

```bash
cd backend
npm install
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

The Vite frontend runs on:

```text
http://localhost:5173
```

The backend health endpoint runs on:

```text
http://localhost:4000/api/health
```

## Docker Usage

The Docker setup builds the backend and serves the frontend through Nginx.

```bash
docker compose build
docker compose up -d
```

The containerized application is available at:

```text
http://localhost:8080
```

The Nginx proxy forwards API requests to the backend:

```text
http://localhost:8080/api/health
```

Stop the containers with:

```bash
docker compose down
```

## Testing

A detailed test report is available in [TESTING.md](TESTING.md).

Common commands:

```bash
cd frontend
npm test
npm run test:coverage
npm run test:e2e
npm run build
```

The automated tests currently cover the deterministic pose-math module and a Cypress browser smoke test. Camera access, recording, upload, archive playback, and overlay behavior were additionally verified manually because they depend on browser permissions, device behavior, and external services.

## API

The backend API is documented in [API.md](API.md).

Implemented endpoints:

- `GET /api/health`
- `POST /api/getUploadUrl`

## Developer Notes

The implementation details and main data flow are documented in [DEVELOPER.md](DEVELOPER.md).

## Security and Privacy Notes

The application requires user consent before recording. Supabase Auth is used to identify users, and video data is uploaded directly to Supabase Storage instead of being permanently stored on the VPS/backend server.

Row Level Security is enabled in the database schema for `sessions` and `samples`, with authenticated user-specific policies. The current development schema also contains anonymous policies that were useful while building and testing the application. Before using the application as a production system with real external users, those anonymous policies should be removed or restricted.

## Known Limitations and Future Work

- Automated coverage focuses on the deterministic pose-math module; hardware/browser-dependent behavior is tested manually.
- TensorFlow.js and MoveNet increase the frontend bundle size.
- The project currently focuses on one sport flow (`squat`). More sport types could be added later.
- CI/CD deployment automation is documented as a project extension and can be expanded further.
- Production hardening should include stricter database policies, HTTPS deployment, and more complete end-to-end tests with mocked browser APIs.
