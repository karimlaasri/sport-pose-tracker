# Sport-Pose-Tracker

Sport-Pose-Tracker is a Progressive Web App for recording a training movement, detecting body keypoints directly in the browser, calculating joint angles, and saving the resulting video and pose data for later review.

The official project title is **Sport-Pose-Tracker**.  
Inside the application, the shorter name **Pose Tracker** is used.

## Project Status

The main implementation is complete and was tested locally in development mode and with the Docker/Nginx setup.

The current version includes:

- user authentication with Supabase Auth
- consent handling before camera recording
- camera start and stop in the browser
- live pose detection with TensorFlow.js MoveNet
- canvas overlay for detected keypoints
- knee, hip, and shoulder angle calculation
- WebM video recording with the browser `MediaRecorder` API
- session and sample storage in Supabase
- signed upload URL endpoint in the Express backend
- archive view for saved sessions
- playback with pose overlay and angle chart
- JSON, CSV, and video export from the archive
- PWA manifest and service worker
- Docker-based frontend/backend setup with Nginx proxying `/api` requests to the backend

Some parts are documented as future production hardening, especially stricter production database policies, HTTPS deployment, and extended CI/CD automation.

## Architecture Overview

The application is divided into three main parts:

1. **Frontend**
   - React + Vite + TypeScript PWA
   - Handles camera access, recording, pose detection, angle calculation, and archive playback

2. **Backend**
   - Small Express API
   - Provides health checking and signed upload URL generation for video uploads

3. **Supabase**
   - Authentication
   - PostgreSQL tables for session metadata and pose samples
   - Storage bucket for recorded videos

```mermaid
flowchart TD
    A[User in Browser] --> B[React PWA]

    B --> C[Camera Stream]
    C --> D[TensorFlow.js MoveNet]
    D --> E[Detected Keypoints]
    E --> F[Angle Calculation]
    F --> G[Pose Samples]

    B --> H[MediaRecorder]
    H --> I[Recorded WebM Video]

    B --> J[Express Backend]
    J --> K[Signed Upload URL]

    I --> L[Supabase Storage]
    G --> M[Supabase PostgreSQL]
    B --> M

    L --> N[Archive Playback]
    M --> N
    N --> O[Video Replay with Pose Overlay and Angle Chart]
```

During a recording, the browser reads the webcam stream and runs MoveNet locally with TensorFlow.js. The detected keypoints are used to calculate knee, hip, and shoulder angles. At the same time, the video is recorded with the browser `MediaRecorder` API.

After the recording stops, the frontend requests a signed upload URL from the Express backend, uploads the video to Supabase Storage, and stores the session metadata and angle samples in Supabase PostgreSQL. The archive view later loads both the saved video and the stored samples to replay the session with pose overlay and an angle chart.

## Repository Structure

```text
sport-pose-tracker/
├── backend/                 # Express backend API
├── frontend/                # React + TypeScript + Vite PWA
│   ├── src/                 # frontend source code
│   ├── cypress/             # Cypress E2E tests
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

| Area | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| PWA | vite-plugin-pwa, service worker, web manifest |
| Pose detection | TensorFlow.js, `@tensorflow-models/pose-detection`, MoveNet |
| Recording | Browser `MediaRecorder`, WebM |
| Backend | Node.js, Express, TypeScript |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Storage | Supabase Storage |
| Deployment | Docker, Docker Compose, Nginx |
| Testing | Jest, Cypress |

## Main Features

### Live Tracking

The frontend loads MoveNet in the browser and uses the webcam stream to detect human pose keypoints. These keypoints are drawn on a canvas overlay and are also used to calculate selected joint angles.

The currently calculated angles are:

- left and right knee
- left and right hip
- left and right shoulder

### Recording

A recording session contains two connected parts:

- the recorded WebM video
- timestamped pose samples containing angles and keypoints

The video is recorded with the browser `MediaRecorder` API. The pose samples are collected during the same session so that they can later be replayed together with the video.

### Persistence

The backend provides a signed upload URL endpoint. This allows the frontend to upload the recorded video directly to Supabase Storage.

Session metadata is stored in the `sessions` table. Pose samples are stored in the `samples` table.

### Archive and Playback

Saved sessions can be opened from the archive view. The archive loads the stored video and the related pose samples. During playback, the application redraws the saved keypoints as an overlay and shows an angle chart for the recorded movement.

### Export

The archive provides export options for saved recordings and pose data.

Supported exports include:

- video file
- JSON pose data
- CSV angle timeline

## Quick Start

Detailed setup instructions are available in [INSTALLATION.md](INSTALLATION.md).

### Backend

```bash
cd backend
npm install
npm run dev
```

The backend runs on:

```text
http://localhost:4000
```

Health check:

```text
http://localhost:4000/api/health
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on:

```text
http://localhost:5173
```

## Environment Variables

Environment variables are not committed to the repository.

The frontend requires Supabase configuration, for example:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

The backend requires its own environment configuration for creating signed upload URLs.

Example files can be provided as `.env.example` files. Real `.env` files should stay local and must not be pushed to Git.

## Docker Usage

The project can also be started with Docker Compose.

```bash
docker compose build
docker compose up -d
```

The containerized frontend is available at:

```text
http://localhost:8080
```

The Nginx container serves the built frontend and forwards API requests to the backend.

Example health check through the frontend/Nginx container:

```text
http://localhost:8080/api/health
```

Stop the containers with:

```bash
docker compose down
```

## API

The backend API is documented in [API.md](API.md).

Implemented endpoints:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Checks whether the backend is running |
| POST | `/api/getUploadUrl` | Creates a signed upload URL for a recorded video |

## Database Overview

The application uses two main database tables:

| Table | Purpose |
|---|---|
| `sessions` | Stores metadata for each recording session |
| `samples` | Stores timestamped angle and keypoint samples for a session |

A session contains general information such as date, sport type, consent flag, duration, user, and video path.

A sample contains the timestamp of the measurement, calculated joint angles, and the detected keypoints for that moment.

## Testing

A detailed test overview is available in [TESTING.md](TESTING.md).

Common frontend commands:

```bash
cd frontend
npm test
npm run test:coverage
npm run test:e2e
npm run build
```

The automated tests currently focus on deterministic frontend logic and a Cypress smoke test. Camera access, recording, upload, archive playback, and overlay synchronization were also tested manually because they depend on browser permissions, device behavior, video timing, and external services.

## Documentation

Additional documentation files:

| File | Content |
|---|---|
| [INSTALLATION.md](INSTALLATION.md) | Local setup, Docker setup, and deployment notes |
| [API.md](API.md) | Backend endpoint documentation |
| [DEVELOPER.md](DEVELOPER.md) | Code structure and implementation notes |
| [TESTING.md](TESTING.md) | Test strategy and test commands |
| [CI_CD.md](CI_CD.md) | CI/CD notes and future deployment automation |

## Security and Privacy Notes

The application asks for user consent before recording. The consent flag is saved together with the session metadata.

Videos are uploaded to Supabase Storage instead of being permanently stored on the backend server. The backend only creates a signed upload URL.

Supabase Auth is used to identify users. Row Level Security is enabled for the database tables. Before using the project as a real production system with external users, the database policies should be reviewed and restricted for a production environment.

Environment variables such as Supabase URLs and API keys must not be committed to the repository.

## Known Limitations and Future Work

- The current version focuses on one sport flow, mainly squat-style movement analysis.
- More sport types could be added later.
- TensorFlow.js and MoveNet increase the frontend bundle size.
- Some browser and camera behavior must be tested manually because it depends on the device.
- Production deployment should include HTTPS, stricter database policies, and more complete deployment automation.
- CI/CD can be extended with a full build, test, image publish, and server deployment pipeline.

## Submission Notes

The project is intended as a practical implementation of a browser-based pose tracking system. The main focus is the complete data flow from camera recording, through browser-based pose analysis, to persistent storage and archive playback.

## Quellen und verwendete Ressourcen

Für die Umsetzung des Projekts wurden die offiziellen Dokumentationen der eingesetzten Technologien verwendet:

- React: https://react.dev/
- Vite: https://vite.dev/guide/
- TypeScript: https://www.typescriptlang.org/docs/
- TensorFlow.js / MoveNet Pose Detection: https://github.com/tensorflow/tfjs-models/tree/master/pose-detection
- Supabase Docs: https://supabase.com/docs
- Node.js: https://nodejs.org/en/docs
- Express: https://expressjs.com/
- MediaRecorder API: https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder
- Progressive Web Apps: https://web.dev/explore/progressive-web-apps
- Vite PWA Plugin: https://vite-pwa-org.netlify.app/
- Docker: https://docs.docker.com/
- Docker Compose: https://docs.docker.com/compose/
- Nginx: https://nginx.org/en/docs/
- Let’s Encrypt / Certbot: https://certbot.eff.org/
- Jest: https://jestjs.io/docs/getting-started
- Cypress: https://docs.cypress.io/

App-Icon:
- Movement icons created by Flat Icons - Flaticon: https://www.flaticon.com/free-icons/movement

KI-Hinweis:
KI wurde unterstützend als Hilfsmittel für Debugging, Strukturierung der Dokumentation und Verständnisfragen verwendet. Die Verantwortung für die technische Umsetzung, die Tests und die finalen Projektentscheidungen liegt beim Verfasser.