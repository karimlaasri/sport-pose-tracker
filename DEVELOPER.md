# Developer Handbook

This document gives a practical overview of how the Sport-Pose-Tracker codebase is organized and how the main data flow works.

## Application Structure

The project is split into a frontend and a backend.

```text
backend/
  src/server.ts             Express API

frontend/
  src/App.tsx               central orchestration component
  src/AuthGate.tsx          Supabase login/signup/logout wrapper
  src/TrackerView.tsx       live camera, consent, recording UI
  src/ArchiveView.tsx       saved sessions, playback, export
  src/usePoseModel.ts       MoveNet model loading
  src/usePoseTracking.ts    pose detection loop, overlay, sampling
  src/useRecording.ts       MediaRecorder, upload, database inserts
  src/poseMath.ts           deterministic angle/keypoint helper functions
  src/types.ts              shared TypeScript types
  src/SimpleAngleChart.tsx  SVG angle chart
```

## Frontend Responsibilities

The frontend owns the user-facing workflow:

1. authenticate the user with Supabase Auth
2. require consent before camera/recording
3. start the webcam stream
4. load MoveNet in the browser
5. detect body keypoints frame by frame
6. calculate joint angles
7. record the camera stream as WebM
8. collect timestamped pose samples
9. upload video and insert metadata/samples into Supabase
10. load saved sessions in the archive
11. replay video with saved overlay and chart

`App.tsx` keeps the shared state and refs that are needed by the hooks and views. This is why camera refs, detector refs, recording refs, and sample refs are initialized there and passed down.

## Pose Model Loading

`usePoseModel.ts` loads TensorFlow.js with the WebGL backend and creates a MoveNet detector:

- `tf.setBackend("webgl")`
- `tf.ready()`
- `poseDetection.createDetector(...)`

When the detector is ready, the UI can show that pose tracking is available.

## Pose Tracking and Angle Calculation

`usePoseTracking.ts` runs the detection loop while the camera is active. It reads frames from the video element, estimates poses, draws the overlay on the canvas, and updates the live angle values.

The deterministic math is kept in `poseMath.ts`:

- `angleDeg(a, b, c)` calculates the angle ABC in degrees
- `isGood(k)` checks whether a keypoint has enough confidence
- `ptOrNull(k)` converts a usable keypoint into the internal point format

Keeping this logic separate makes it easier to test with Jest.

## Recording and Saving

`useRecording.ts` handles the recording flow.

During recording:

- `MediaRecorder` collects video chunks from the camera stream
- the pose tracking hook collects `AngleSample` objects
- each sample contains `t_ms`, joint angles, and saved keypoints

When recording stops:

1. the video chunks are combined into a WebM Blob
2. the backend is called to create a signed upload URL
3. the video is uploaded to Supabase Storage
4. one row is inserted into `sessions`
5. many rows are inserted into `samples`

Samples are inserted in chunks to avoid sending a very large request at once.

## Backend Responsibilities

The backend is intentionally small. It provides:

- `GET /api/health`
- `POST /api/getUploadUrl`

The upload URL endpoint validates the user's Supabase access token and creates a signed upload URL for the `videos` bucket. This keeps the Supabase service role key on the backend only.

## Database Model

The application uses two main tables:

### `sessions`

Stores one row per recorded training session.

Important fields:

- `session_id`
- `created_at`
- `sport`
- `fps_target`
- `consent_accepted`
- `duration_ms`
- `video_path`
- `user_id`

### `samples`

Stores timestamped pose data for each session.

Important fields:

- `session_id`
- `t_ms`
- `left_knee`, `right_knee`
- `left_hip`, `right_hip`
- `left_shoulder`, `right_shoulder`
- `kps`
- `user_id`

`samples.session_id` references `sessions.session_id`, so samples belong to a recording session.

## Archive Playback

`ArchiveView.tsx` loads previous sessions and their samples from Supabase. It obtains a signed video URL, plays the stored recording, and draws the saved keypoints back onto a canvas during playback.

The angle chart is rendered by `SimpleAngleChart.tsx` using SVG. This avoids adding another charting dependency and keeps the chart simple enough for the project scope.

## Testing Strategy

Automated tests focus on parts that are stable and deterministic:

- Jest tests for `poseMath.ts`
- Cypress smoke test for browser startup
- production build check
- Docker Compose build and runtime check

The following parts were tested manually because they depend on browser permissions, webcam hardware, timing, and external services:

- camera access
- MediaRecorder video recording
- MoveNet inference during live video
- Supabase upload and database inserts
- archive video playback with overlay

## Deployment Notes

The Docker setup contains:

- `Dockerfile.backend` for the Express API
- `Dockerfile.frontend` for the Vite build and Nginx runtime
- `docker-compose.yml` to run both services together
- `frontend/nginx.conf` for SPA fallback and `/api` proxying

For a public deployment, HTTPS should be added through a reverse proxy such as Nginx with Let's Encrypt.

## Known Limitations

- The current implementation focuses on a squat-style flow and does not yet provide multiple sport-specific analysis modes.
- The frontend bundle is relatively large because TensorFlow.js and MoveNet are loaded in the browser.
- Some browser APIs used by the app, especially camera access and `MediaRecorder`, behave differently across devices and browsers.
- The database schema includes authenticated RLS policies and additional development-time anonymous policies. The anonymous policies should be removed or restricted before a production deployment.
- CI/CD deployment automation can be expanded beyond the current documented build/test process.
