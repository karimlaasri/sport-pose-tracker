# Testing Report – Sport-Pose-Tracker

This report summarizes the tests that were run for the current project version.

## Automated Unit Tests

Jest is used for unit testing the deterministic pose-math logic. This part of the application can be tested independently from camera permissions, browser APIs, TensorFlow.js inference, and external services.

Tested module:

- `frontend/src/poseMath.ts`

Covered functionality:

- angle calculation for a 90° joint angle
- angle calculation for a 180° straight-line angle
- handling of invalid zero-length vectors
- keypoint confidence validation
- conversion of valid and invalid keypoints into 2D points

Command:

```bash
cd frontend
npm test
```

Result:

- Test Suites: 1 passed
- Tests: 7 passed

## Coverage

Command:

```bash
cd frontend
npm run test:coverage
```

Coverage result for `poseMath.ts`:

- Statements: 100%
- Branches: 93.33%
- Functions: 100%
- Lines: 100%

The coverage number above refers to the tested deterministic module `poseMath.ts`. It is not presented as full-project coverage for every browser and service integration file.

## End-to-End Test

Cypress is used for a browser smoke test. The test verifies that the application starts and renders the main interface.

Test file:

- `frontend/cypress/e2e/app.cy.ts`

Command:

```bash
cd frontend
npm run test:e2e
```

Result:

- Specs: 1 passed
- Tests: 1 passed

## Production Build Test

Command:

```bash
cd frontend
npm run build
```

Result:

- The frontend production build completed successfully.
- The PWA service worker was generated.

The build produced a bundle-size warning because TensorFlow.js and MoveNet are included in the browser application. This warning did not block the production build.

## Backend Health Check

Command:

```bash
cd backend
npm run dev
curl http://localhost:4000/api/health
```

Result:

```json
{"ok":true,"message":"Backend is running"}
```

## Docker Compose Test

Commands:

```bash
docker compose build
docker compose up -d
curl http://localhost:8080/api/health
```

Result:

- The frontend image was built successfully.
- The backend image was built successfully.
- The frontend container ran on port `8080`.
- The backend container ran on port `4000`.
- The Nginx proxy forwarded `/api/health` correctly to the backend.

## Manual Functional Test

The application was manually tested through the Docker/Nginx frontend at:

```text
http://localhost:8080
```

Verified flow:

- application loads correctly
- authentication works
- consent flow works
- camera starts
- recording can be started and stopped
- session is saved
- archive loads saved sessions
- playback works
- pose overlay and angle chart work

## Notes on Test Scope

The hardware-dependent and browser-dependent parts of the project were validated manually. This includes camera access, `MediaRecorder`, TensorFlow.js inference, Supabase upload, and archive video playback. These parts are difficult to test reliably in a short automated test without extensive mocking of browser APIs and external services.
